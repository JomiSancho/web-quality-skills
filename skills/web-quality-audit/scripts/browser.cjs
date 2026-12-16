'use strict';
const fs = require('node:fs');
const {createRequire} = require('node:module');
const path = require('node:path');

function tools() {
  const load = process.env.WQS_TOOLS
    ? createRequire(path.resolve(process.env.WQS_TOOLS, 'package.json')) : require;
  try {
    return {chromium: load('@playwright/test').chromium, Axe: load('@axe-core/playwright').default};
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND' || process.env.WQS_TOOLS) throw error;
    // Use the companion skill if it is installed in this Codex profile.
    const home = process.env.CODEX_HOME || path.join(require('node:os').homedir(),'.codex');
    const file = path.join(home,'skills/playwright-axe/scripts/tools.cjs');
    if (!fs.existsSync(file)) throw error;
    const {chromium,AxeBuilder} = require(file);
    return {chromium, Axe:AxeBuilder};
  }
}

function field(p75 = {}) {
  const result = {};
  for (const [key, good] of Object.entries({lcpMs: 2500, inpMs: 200, cls: 0.1})) {
    const n = p75[key];
    result[key] = !Number.isFinite(n) || n < 0 ? 'no-data' : n <= good ? 'pass' : 'fail';
  }
  const values = Object.values(result);
  result.combined = values.includes('fail') ? 'fail' : values.includes('no-data') ? 'no-data' : 'pass';
  return result;
}

async function inspect(page, response, scope) {
  const {Axe} = tools();
  const axe = await new Axe({page}).analyze();
  const dom = await page.evaluate(() => {
    const canonical = [...document.querySelectorAll('link[rel~="canonical" i]')];
    const policy = document.permissionsPolicy || document.featurePolicy;
    const restricted = ['camera','microphone','geolocation'].map(name =>
      policy?.features?.().includes(name) ? !policy.allowsFeature(name) : null);
    const entities = new Set();
    let duplicates = 0, invalid = 0;
    for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const data = JSON.parse(el.textContent);
        for (const item of [data].flatMap(x => Array.isArray(x) ? x : x['@graph'] || [x])) {
          if (!item['@type'] || !item['@id']) continue;
          const key = JSON.stringify([item['@type'],item['@id']]);
          if (entities.has(key)) duplicates++;
          entities.add(key);
        }
      } catch { invalid++; }
    }
    return {
      viewport: !!document.querySelector('meta[name="viewport" i]')?.content.trim(),
      canonicalCount: canonical.length,
      self: canonical.length === 1 && !!canonical[0].getAttribute('href')?.trim() &&
        canonical[0].href === location.href.split('#')[0],
      duplicates, invalid, restricted
    };
  });
  const denied = dom.restricted;
  return {
    statusCode: response?.status() ?? null,
    document: !response ? 'no-data' : response.ok() ? 'pass' : 'fail',
    viewport: dom.viewport ? 'pass' : 'fail',
    axeVersion: axe.testEngine.version,
    axe: axe.violations.length ? 'fail' : axe.passes.length ? 'pass' : 'no-data',
    violations: axe.violations.map(v => ({rule:v.id, nodes:v.nodes.length})),
    manual: 'no-data', incomplete: axe.incomplete.map(v => v.id),
    permissionsHeader: !!response?.headers()['permissions-policy'],
    restrictedFeatures: denied.includes(false) ? 'fail' : denied.includes(null) ? 'no-data' : 'pass',
    seo: scope === 'private' ? 'not-applicable' : {
      canonicalCount: dom.canonicalCount, selfCanonical: dom.self,
      duplicateEntityCandidates: dom.duplicates, invalidJsonLd: dom.invalid
    },
    field: field()
  };
}

async function run(url, scope, label) {
  const origin = new URL(url);
  if (!['public','private'].includes(scope) || !/^[a-z][a-z-]{0,40}$/.test(label) ||
      !['127.0.0.1','[::1]','localhost'].includes(origin.hostname) ||
      !['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password)
    throw Error('Use a loopback URL, public|private and a stable lowercase route alias');
  const browser = await tools().chromium.launch({channel:process.env.WQS_BROWSER || 'chrome'});
  try {
    const rows = [];
    for (const [width, height] of [[390,844],[1280,800]]) {
      const ctx = await browser.newContext({viewport:{width,height}, serviceWorkers:'block'});
      await ctx.route('**/*', route => new URL(route.request().url()).origin === origin.origin
        ? route.continue() : route.abort());
      const page = await ctx.newPage();
      const response = await page.goto(url, {waitUntil:'load', timeout:20000});
      rows.push({width,height, ...await inspect(page,response,scope)});
      await ctx.close();
    }
    return {success:true, scope, label, browser:browser.version(), rows};
  } finally { await browser.close(); }
}

function compare(before, after) {
  const key = x => JSON.stringify([x.browser,x.label,x.scope,x.rows.map(r=>[r.width,r.height,r.axeVersion])]);
  if (key(before) !== key(after)) throw Error('Different browser, scope, route, viewport or Axe version');
  return after.rows.map((r,i) => {
    const old = before.rows[i];
    const counts = row => Object.fromEntries(row.violations.map(v=>[v.rule,v.nodes]));
    const a = counts(old), b = counts(r);
    return {width:r.width, changes:Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])]
      .filter(id => a[id] !== b[id]).map(id => [id, (b[id] || 0) - (a[id] || 0)])),
      seo:[old.seo,r.seo], restrictedFeatures:[old.restrictedFeatures,r.restrictedFeatures],
      document:[old.document,r.document]};
  });
}

module.exports = {run,inspect,field,compare};
if (require.main === module) {
  (async () => {
    const [url,scope,label,baseline] = process.argv.slice(2);
    const result = await run(url,scope,label);
    if (baseline) result.delta = compare(JSON.parse(fs.readFileSync(baseline,'utf8').replace(/^\uFEFF/,'')),result);
    console.log(JSON.stringify(result));
  })().catch(error => {
    const hint = error.code === 'MODULE_NOT_FOUND' ? 'Install dependencies or set WQS_TOOLS'
      : 'Check loopback address, browser, scope, route alias and baseline conditions';
    console.log(JSON.stringify({success:false,status:'no-data',hint}));
    process.exitCode = 1;
  });
}
