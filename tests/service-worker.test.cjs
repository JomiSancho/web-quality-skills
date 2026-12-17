const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { join } = require('node:path');
const test = require('node:test');
const { chromium } = require('@playwright/test');

const worker = readFileSync(join(__dirname, '../skills/performance/scripts/public-assets.js'), 'utf8');
const asset = '/assets/catalog.4fc018ae.js';
const immutable = 'public, max-age=31536000, immutable';

for (const [status, policy] of [
  [404, 'no-store'],
  [404, immutable],
  [200, 'private'],
  [200, 'no-store'],
  [200, 'public, immutable, no-cache'],
]) {
  test(`service worker retries after ${status} with Cache-Control: ${policy}`, async t => {
    let hits = 0;
    const server = createServer((req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      if (req.url === '/sw.js') {
        res.setHeader('Content-Type', 'text/javascript');
        return res.end(worker);
      }
      if (req.url === asset) {
        const first = ++hits === 1;
        res.writeHead(first ? status : 200, {
          'Content-Type': 'text/javascript',
          'Cache-Control': first ? policy : immutable,
        });
        return res.end('// fixture');
      }
      res.setHeader('Content-Type', 'text/html');
      res.end(req.url === '/load' ? `<script src="${asset}"></script>` : '');
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    const origin = `http://127.0.0.1:${server.address().port}`;
    const browser = await chromium.launch(process.env.WQS_BROWSER==='chromium'?{}:{channel:process.env.WQS_BROWSER||'chrome'});
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.goto(origin);
    await page.evaluate(async () => {
      await caches.open('another-app');
      await caches.open('catalog-public-v1');
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
    });

    // A real script request has destination "script". Verify the worker also handles subresource requests.
    const statuses = [];
    const stored = [];
    for (let i = 0; i < 3; i++) {
      const loaded = page.waitForResponse(origin + asset);
      await page.goto(origin + '/load');
      const response = await loaded;
      // A WebKit response can omit interception metadata. Verify active control,
      // actual Cache Storage entries and server hit counts on every engine.
      assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),true);
      if (browser.browserType().name()!=='webkit') assert.ok(response.fromServiceWorker());
      statuses.push(response.status());
      // The worker can finish writing after the page loads.
      if (i === 1) {
        await page.waitForFunction(async url => !!(await caches.match(url)), asset, { timeout: 5000 });
      }
      stored.push(await page.evaluate(async url => (await caches.match(url))?.status ?? null, asset));
    }

    assert.deepEqual({ statuses, hits, stored }, {
      statuses: [status, 200, 200],
      hits: 2,
      stored: [null, 200, 200],
    });
    assert.ok(await page.evaluate(() => caches.has('another-app')));
    assert.equal(await page.evaluate(() => caches.has('catalog-public-v1')), false);
  });
}
