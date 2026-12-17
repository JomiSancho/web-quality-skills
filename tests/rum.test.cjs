const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { join } = require('node:path');
const { test, before, after } = require('node:test');
const vm = require('node:vm');
const { chromium } = require('@playwright/test');

const guide = readFileSync(join(__dirname, '../skills/performance/references/RUM.md'), 'utf8');
const example = guide.split('```javascript')[1].split('```')[0];
const received = [];

test('Unconfigured, malformed, same-host or insecure destinations cannot register observers', () => {
  for (const endpoint of [null,'/rum','broken','http://metrics.example.net/rum',
    'https://app.example.org:8443/rum','https://user@metrics.example.net/rum',
    'https://metrics.example.net/rum?owner=untrusted','https://metrics.example.net/rum#query']) {
    const source=example.replace(/^import .*$/m,'')
      .replace('const collector = null;', 'const collector = '+JSON.stringify(endpoint)+';');
    const fail=()=>assert.fail('Unexpected collection for '+endpoint);
    vm.runInNewContext(source+'\nsendToRum({name:"LCP",value:100});',{
      URL,location:{hostname:'app.example.org'},window:{APP_ROUTE_NAME:'catalog',rumAllowed:()=>true},
      onCLS:fail,onLCP:fail,onINP:fail,fetch:fail
    });
  }
});

// Run the guide's module with a deterministic metric and real browser requests.
const server = createServer(async (req, res) => {
  if (req.url === '/rum') {
    let body = '';
    for await (const chunk of req) body += chunk;
    received.push({ body, headers: req.headers });
    res.setHeader('Access-Control-Allow-Origin',origin);
    return res.writeHead(204).end();
  }
  if (req.url === '/vitals.js') {
    res.setHeader('Content-Type', 'text/javascript');
    return res.end(`
      export function onCLS() {}
      export function onINP() {}
      export function onLCP(report) {
        window.emit = () => report({name: 'LCP', value: 1200, rating: 'good', id: 'metric-id'});
      }`);
  }
  res.setHeader('Content-Type', 'text/html');
  res.end(`<script type="importmap">{"imports":{"web-vitals":"/vitals.js"}}</script>
    <script type="module">${example.replace('const collector = null;', 'const collector = '+JSON.stringify(collector)+';')}</script>`);
});

let browser, origin, collector;
before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  collector = origin.replace('127.0.0.1','localhost')+'/rum';
  browser = await chromium.launch(process.env.WQS_BROWSER==='chromium'?{}:{channel:process.env.WQS_BROWSER||'chrome'});
});
after(async () => {
  await browser?.close();
  server.close();
});

async function visit(t, id, route = 'campaign', allowed = true) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => page.close());
  await page.addInitScript(({ route, allowed }) => {
    window.APP_ROUTE_NAME = route;
    if (allowed !== null) window.rumAllowed = () => allowed;
    document.cookie = 'session=fixture; Path=/';
  }, { route, allowed });
  await page.goto(`${origin}/campaigns/${id}?q=sample-query`);
  assert.deepEqual(errors, []);
  return page;
}

async function collect(t, id) {
  const page = await visit(t, id);
  const sent = page.waitForResponse(collector, { timeout: 5000 });
  await page.evaluate(() => window.emit());
  await sent;
  return received.at(-1);
}

test('two campaign IDs share a template without sending either path', async t => {
  const a = await collect(t, 'item-101');
  const b = await collect(t, 'item-202');
  assert.doesNotMatch(a.body + b.body, /item-101|item-202|sample-query/);
  for (const { body } of [a, b]) {
    const metric = JSON.parse(body);
    assert.equal(metric.route, '/campaign/:campaign');
    assert.equal(metric.value, 1200);
  }
});

test('the endpoint receives neither a Referer nor a cookie', async t => {
  const page=await visit(t,'item-303');
  await page.evaluate(()=>fetch('/rum',{method:'POST',credentials:'include',body:'control'}));
  assert.match(received.at(-1).headers.cookie,/session=fixture/);
  for(let i=0;i<2;i++){
    const sent=page.waitForResponse(collector,{timeout:5000});
    await page.evaluate(()=>window.emit());
    assert.equal((await sent).status(),204);
    const {referer,cookie,host}=received.at(-1).headers;
    assert.equal(host,new URL(collector).host);
    assert.deepEqual({referer,cookie},{referer:undefined,cookie:undefined});
  }
});

for (const [scenario, route, allowed] of [
  ['unknown route', 'unknown', true],
  ['missing decision', 'campaign', null],
  ['denied', 'campaign', false],
  ['revoked', 'campaign', true],
]) {
  test(`no report when collection is blocked: ${scenario}`, async t => {
    const page = await visit(t, 'item-404', route, allowed);
    // Count attempts synchronously so a blocked report needs no sleep or timeout.
    const attempts = await page.evaluate(revoke => {
      if (revoke) window.rumAllowed = () => false;
      let calls = 0;
      navigator.sendBeacon = () => { calls++; return true; };
      window.fetch = async () => { calls++; };
      window.emit?.();
      return calls;
    }, scenario === 'revoked');
    assert.equal(attempts, 0);
  });
}

test('A later route cannot claim or discard the initial document metric', async t=>{
  for (const next of ['catalog','campaign','unknown']) {
    const page=await visit(t,'first','catalog');
    const sent=page.waitForResponse(collector,{timeout:5000});
    await page.evaluate(route=>{window.APP_ROUTE_NAME=route; window.emit()},next);
    await sent;
    assert.deepEqual(JSON.parse(received.at(-1).body),{name:'LCP',value:1200,rating:'good',route:'/catalog'});
  }
});
