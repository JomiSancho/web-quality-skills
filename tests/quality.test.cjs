'use strict';
const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const {chromium} = require('@playwright/test');
const {default:Axe} = require('@axe-core/playwright');
const {field,run,compare} = require('../skills/web-quality-audit/scripts/browser.cjs');
const read = file => fs.readFileSync(path.join(__dirname,'../skills',file),'utf8');
const pattern = heading => read('accessibility/references/A11Y-PATTERNS.md')
  .split('## '+heading)[1].split('```html')[1].split('```')[0];
const head = '<!doctype html><html lang="en"><meta charset="UTF-8"><meta name="viewport" content="width=device-width">';
const sample = head + '<title>Control</title><body>';
const policy = 'geolocation=(), microphone=(), camera=()';
const script = '/assets/catalog.4fc018ae.js';
const style = '/assets/main.4fc018ae.css';
let url, browser, hits = 0, privateHits = 0;
const server = http.createServer((req,res) => {
  const u = req.url;
  if (u === '/sw.js') {
    res.setHeader('content-type','application/javascript');
    return res.end(read('performance/scripts/public-assets.js'));
  }
  if (u === script) {
    hits++;
    res.writeHead(hits === 1 ? 404 : 200,{'content-type':'application/javascript',
      'cache-control':'public, max-age=31536000, immutable'});
    return res.end('/* test */');
  }
  if (u === style) {
    privateHits++;
    res.writeHead(200,{'cache-control':'private, no-store', 'content-type':'text/css'});
    return res.end('/* private */');
  }
  if (u === '/strict' || u === '/migration') {
    res.setHeader('Content-Security-Policy',"require-trusted-types-for 'script'; trusted-types app-html default");
  }
  res.setHeader('Content-Type','text/html');
  if (u === '/page/2/') res.setHeader('Permissions-Policy',policy);
  res.end(head+'<title>Control</title>' + (u === '/page/2/' ?
    '<link rel="canonical" href="/page/2/"><body><main><h1>Page 2</h1></main>' :
    '<meta http-equiv="Permissions-Policy" content="'+policy+'"><body><main data-wqs-screen="account" data-wqs-state="authorized"><button></button></main>'));
});

before(async () => {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  url = 'http://127.0.0.1:'+server.address().port;
  browser = await chromium.launch(process.env.WQS_BROWSER==='chromium'?{}:{channel:process.env.WQS_BROWSER || 'chrome'});
});
after(async () => { await browser?.close(); server.close(); });
async function pageFor(t) {
  const context = await browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  return page;
}
function scan(file, exit = 0) {
  const p = spawnSync(process.env.WQS_PYTHON || 'python',
    ['skills/web-quality-audit/scripts/analyze.py',file],{encoding:'utf8'});
  assert.equal(p.status,exit,String(p.error || p.stderr));
  return JSON.parse(p.stdout);
}

const valid = sample+'<img src="logo.png" alt="Logo">';
const cases = {
  valid, quotes:valid.replace('"viewport"',"'viewport'"),
  missing:sample+'<img src="a.png">', data:valid.replace(' alt=', ' data-alt='),
  upper:sample+'<IMG SRC="a.png">', multiline:sample+'<img\n src="a.png"\n>',
  title:valid.replace('Control','  ')
};
for (const [name,html] of Object.entries(cases)) test('Source and DOM / '+name, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'wqs-'));
  const file = path.join(dir,'sample.html');
  fs.writeFileSync(file,html);
  t.after(() => { fs.unlinkSync(file); fs.rmdirSync(dir); });
  const doc = scan(file);
  const page = await pageFor(t);
  await page.setContent(html);
  const result = await new Axe({page}).withRules(['document-title','image-alt']).analyze();
  const expected = ['valid','quotes'].includes(name) ? [] : [name==='title'?'document-title':'image-alt'];
  assert.deepEqual(result.violations.map(v=>v.id),expected);
  assert.equal(doc.issueCount,Number(name==='title'));
  assert.equal(doc.warningCount,Number(expected[0]==='image-alt'));
  assert.equal(doc.status,expected.length?'fail':'pass');
  assert.equal(await page.locator('meta[name=viewport]').count(),1);
});

test('Empty, invalid and truncated input', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'wqs-'));
  const file = path.join(dir,'many.HTM');
  t.after(() => { if(fs.existsSync(file))fs.unlinkSync(file); fs.rmdirSync(dir); });
  assert.equal(scan(dir).status,'no-data');
  assert.equal(scan(file,1).success,false);
  fs.writeFileSync(file,sample+'<img alt=""><!-- <img> -->'+'<img>'.repeat(101));
  const result = scan(dir);
  assert.equal(result.warningCount,101);
  assert.equal(result.warnings.length,100);
  assert.equal(result.truncated,true);
});

test('WCAG AA large text is measured in points',async t=>{
  const page = await pageFor(t);
  await page.setContent(sample+['18px','bold 14px','24px','bold 19px'].map((font,i)=>
    '<p id="s'+i+'" style="background:white;color:#888;font:'+font+' Arial">Example text</p>').join(''));
  const result = await new Axe({page}).withRules(['color-contrast']).analyze();
  assert.deepEqual(result.violations[0].nodes.map(n=>n.target[0]),['#s0','#s1']);
});

test('Native modal, disabled actions, keyboard, fallback and return',async t=>{
  const page = await pageFor(t);
  await page.setContent(sample+pattern('Modal focus trap'));
  const focus = () => page.evaluate(()=>document.activeElement.id);
  const returned = () => page.waitForFunction(()=>!document.querySelector('dialog').open &&
    document.activeElement.id==='open',null,{timeout:2000});
  await page.click('#open');
  assert.equal(await focus(),'cancel');
  for(const [key,id] of [['Tab','finish'],['Shift+Tab','cancel'],['Escape','open']]){
    // On a default macOS desktop, Option-Tab includes buttons.
    const allControls=process.platform==='darwin' && browser.browserType().name()==='webkit';
    await page.keyboard.press(allControls && key.includes('Tab')?'Alt+'+key:key);
    if(key==='Escape')await returned();
    assert.equal(await focus(),id);
  }
  await page.click('#open');
  await page.click('#finish');
  await returned();
  assert.equal(await focus(),'open');
  await page.evaluate(()=>document.querySelectorAll('dialog button').forEach(b=>b.disabled=true));
  await page.click('#open');
  assert.equal(await focus(),'heading');
  await page.keyboard.press('Escape');
  await returned();
  assert.equal(await focus(),'open');
});

test('Submit errors clear when corrected',async t=>{
  const page = await pageFor(t);
  await page.setContent(sample+pattern('Error handling'));
  await page.evaluate(()=>document.querySelector('form').addEventListener('submit',e=>e.preventDefault()));
  await page.fill('#name','Test');
  for (const [value,bad] of [['',true],['wrong',true],['a@example.org',false]]) {
    await page.fill('#email',value);
    await page.click('button');
    assert.equal(await page.getAttribute('#email','aria-invalid'),String(bad));
    assert.equal(Boolean(await page.textContent('#error-summary')),bad);
    if(bad)assert.equal(await page.evaluate(()=>document.activeElement.id),'email');
  }
});

test('Policy header, scope, pagination, missing field data and comparison', async t=>{
  const page=await pageFor(t);
  await page.goto(url);
  const supported=await page.evaluate(()=>!!(document.permissionsPolicy||document.featurePolicy));
  const policy={camera:false,microphone:false,geolocation:false};
  const a = await run(url,'private','account',{screen:'account',state:'authorized',policy});
  const b = await run(url+'/page/2/','public','category',{policy});
  for (const row of a.rows) {
    assert.equal(row.permissionsHeader,false);
    assert.equal(row.restrictedFeatures,supported?'fail':'no-data');
    assert.equal(row.seo,'not-applicable');
    assert.equal(row.field.combined,'no-data');
  }
  for(const row of b.rows){
    assert.equal(row.permissionsHeader,true);
    assert.equal(row.restrictedFeatures,supported?'pass':'no-data');
    assert.equal(row.seo.selfCanonical,true);
  }
  assert.throws(()=>compare(a,b));
  assert.throws(()=>compare(a,{...a,browser:'different'}));
  assert.deepEqual(compare(a,a)[0].changes,{});
  await assert.rejects(run('https://example.org','private','account'));
});

test('Named Trusted Types policy and migration behavior',async t=>{
  const page = await pageFor(t);
  for(const mode of ['strict','migration']){
    await page.goto(url+'/'+mode);
    const success = await page.evaluate(mode=>{
      const el = document.createElement('span');
      const policy = trustedTypes.createPolicy(mode==='strict'?'app-html':'default',{createHTML:()=> 'constant'});
      el.innerHTML = policy.createHTML('test');
      try { el.innerHTML='text'; return el.textContent==='constant'; }
      catch(e) { if(e instanceof TypeError)return false; throw e; }
    },mode);
    assert.equal(success,mode==='migration');
  }
});

test('404 recovers, only public assets persist and other caches survive',async t=>{
  const page = await pageFor(t);
  await page.goto(url);
  await page.evaluate(async()=>{
    await caches.open('catalog-public-v1');
    await caches.open('another-app');
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  const data = await page.evaluate(async ([script,style])=>{
    const codes=[];
    for (const path of [script,script,script,style,style]) codes.push((await fetch(path,{cache:'no-store'})).status);
    const names = await caches.keys();
    const cache = await caches.open('catalog-public-v2');
    return {codes,names,keys:(await cache.keys()).map(k=>new URL(k.url).pathname)};
  },[script,style]);
  assert.deepEqual(data.codes,[404,200,200,200,200]);
  assert.deepEqual(data.names.sort(),['another-app','catalog-public-v2']);
  assert.deepEqual(data.keys,[script]);
  assert.equal(hits,2);
  assert.equal(privateHits,2);
});

test('Inclusive p75 and unknown measurements',()=>{
  const good = {lcpMs:2500,inpMs:200,cls:0.1};
  assert.equal(field(good).combined,'pass');
  for(const key of Object.keys(good)){
    assert.equal(field({...good,[key]:good[key]+0.001}).combined,'fail');
    assert.equal(field({...good,[key]:null}).combined,'no-data');
  }
});

test('RUM uses allowlisted templates, no referrer and consent',()=>{
  const src = read('performance/references/RUM.md').split('```javascript')[1].split('```')[0].replace(/^import .*$/m,'')
    .replace('const collector = null;', "const collector = 'https://metrics.example.net/rum';");
  for(const [route,allow] of [['campaign',true],['campaign',false],['unknown',true]]){
    const events=[];
    const observe = cb=>cb({name:'LCP',value:100,id:'sensitive'});
    vm.runInNewContext(src,{URL,location:{hostname:'app.example.org'},window:{APP_ROUTE_NAME:route,rumAllowed:()=>allow},onCLS:observe,onLCP:observe,onINP:observe,
      fetch:async(_,init)=>events.push(init)});
    assert.equal(events.length,allow && route==='campaign'?3:0);
    for(const ev of events){
      assert.equal(JSON.parse(ev.body).route,'/campaign/:campaign');
      assert.doesNotMatch(ev.body,/sensitive/);
      assert.equal(ev.credentials,'omit');
      assert.equal(ev.referrerPolicy,'no-referrer');
    }
  }
});
