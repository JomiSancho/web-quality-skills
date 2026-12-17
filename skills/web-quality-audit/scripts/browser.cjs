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

const {field,assess} = require('./field.cjs');
const {seo,alternates} = require('./seo.cjs');
const features = ['camera','microphone','geolocation'];
const alias = /^[a-z][a-z0-9-]{0,40}$/;
function settings(input = {}) {
  const {screen=null,state=null,dataset='default',role='default',conditions='default',
    policy={},timeoutMs=3000,canonical=null,...unknown} = input;
  if (Object.keys(unknown).length || [dataset,role,conditions,...(screen===null?[]:[screen])]
      .some(x=>typeof x !== 'string' || !alias.test(x)) ||
      (state!==null && (!screen || !['guest','authorized','denied'].includes(state))) ||
      !Number.isInteger(timeoutMs) || timeoutMs<1 || timeoutMs>20000 ||
      !policy || typeof policy!=='object' || Array.isArray(policy) ||
      Object.entries(policy).some(([k,v])=>!features.includes(k) || typeof v!=='boolean') ||
      (canonical!==null && (typeof canonical!=='string' || !canonical.trim())))
    throw Error('Invalid audit settings');
  return {screen,state,dataset,role,conditions,policy,timeoutMs,canonical};
}

function permissions(values,policy) {
  return Object.fromEntries(features.map(name=>{
    const expected = policy[name] ?? null, observed = values[name] ?? null;
    const status = expected===null?'not-applicable':observed===null?'no-data':observed===expected?'pass':'fail';
    return [name,{expected,observed,status}];
  }));
}

async function identity(page,response,scope,{screen,state,timeoutMs}) {
  const statusCode = response?.status() ?? null;
  const redirected = !!response?.request().redirectedFrom();
  const http = !response?'no-data':response.ok()?'pass':'fail';
  let marker = 'no-data', ready = 'no-data', stateMatch = 'not-applicable';
  if (screen) {
    const selector = '[data-wqs-screen="'+screen+'"]';
    const target = page.locator(selector);
    const final = state?page.locator(selector+'[data-wqs-state="'+state+'"]'):target;
    try {
      await final.waitFor({state:'visible',timeout:timeoutMs});
      ready = 'pass';
    } catch (e) { if (e.name!=='TimeoutError') throw e; }
    marker = await target.count()===1 && await target.isVisible()?'pass':'fail';
    if (state) stateMatch = await final.isVisible()?'pass':'fail';
  }
  const expectedResponse = state==='denied' ? statusCode===403 :
    http==='pass' || (state==='guest' && statusCode===401);
  const verified = ready==='pass' && marker==='pass' && stateMatch!=='fail' && (scope==='public' || !!state);
  const journey = !verified?'no-data':expectedResponse?'pass':'fail';
  // A direct public response can be inspected without claiming a verified journey.
  const direct = scope==='public' && !screen && !redirected && response?.url()===page.url().split('#')[0];
  const document = direct?http:journey;
  return {statusCode,http,redirected,marker,stateMatch,ready,journey,document};
}

async function inspect(page, response, scope, input) {
  if (!['public','private'].includes(scope)) throw Error('Invalid scope');
  const config = settings(input);
  const status = await identity(page,response,scope,config);
  const row = {...status,manual:'no-data',field:field(),permissionsHeader:response?
    !!response.headers()['permissions-policy']:null,permissions:permissions({},config.policy),
    restrictedFeatures:'no-data',viewport:'no-data',reflow:'no-data',horizontalOverflow:null,axeVersion:null,
    axe:'no-data',violations:[],incomplete:[],seo:scope==='private'?'not-applicable':'no-data'};
  if (status.document!=='pass') return row;
  const {Axe} = tools();
  const axe = await new Axe({page}).analyze();
  const dom = await page.evaluate(features=>{
    const policy = document.permissionsPolicy || document.featurePolicy;
    const values = Object.fromEntries(features.map(name=>[name,
      policy?.features?.().includes(name) && policy.allowsFeature ? policy.allowsFeature(name) : null]));
    return {viewport:!!document.head.querySelector('meta[name="viewport" i]')?.content.trim(),
      narrow:innerWidth===320,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,values};
  },features);
  const observed = permissions(dom.values,config.policy);
  const statuses = Object.values(observed).map(v=>v.status);
  const restrictedFeatures = statuses.includes('fail')?'fail':statuses.includes('no-data')?'no-data':
    statuses.includes('pass')?'pass':'not-applicable';
  return {...row,viewport:dom.viewport?'pass':'fail',
    reflow:!dom.narrow?'not-applicable':dom.overflow?'no-data':'pass',
    horizontalOverflow:dom.overflow,
    axeVersion:axe.testEngine.version,
    axe:axe.violations.length?'fail':axe.passes.length?'pass':'no-data',
    violations:axe.violations.map(v=>({rule:v.id,nodes:v.nodes.length})),
    incomplete:axe.incomplete.map(v=>v.id).sort(),permissions:observed,restrictedFeatures,
    seo:scope==='private'?'not-applicable':await seo(page,response,config.canonical)};
}

async function run(url, scope, label, input) {
  const origin = new URL(url);
  const config = settings(input);
  if (!['public','private'].includes(scope) || typeof label!=='string' || !alias.test(label) ||
      !['127.0.0.1','[::1]','localhost'].includes(origin.hostname) ||
      !['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password)
    throw Error('Use a loopback URL, public|private and a stable lowercase route alias');
  const channel = process.env.WQS_BROWSER || 'chrome';
  const browser = await tools().chromium.launch(channel==='chromium'?{}:{channel});
  try {
    const rows = [];
    for (const [width, height] of [[320,800],[390,844],[1280,800]]) {
      const ctx = await browser.newContext({viewport:{width,height}, serviceWorkers:'block'});
      try {
        await ctx.route('**/*', route => new URL(route.request().url()).origin === origin.origin
          ? route.continue() : route.abort());
        const page = await ctx.newPage();
        const response = await page.goto(url, {waitUntil:'load', timeout:20000});
        if (new URL(page.url()).origin!==origin.origin) throw Error('Unexpected origin');
        rows.push({width,height, ...await inspect(page,response,scope,config)});
      } finally { await ctx.close(); }
    }
    const {screen,state,dataset,role,conditions,timeoutMs} = config;
    return {schemaVersion:2,success:true,scope,label,screen,state,dataset,role,conditions,timeoutMs,
      channel,browser:browser.version(),rows};
  } finally { await browser.close(); }
}

function compare(before, after) {
  const key = x => JSON.stringify([x.browser,x.channel,x.label,x.scope,x.role,x.screen,x.state,x.dataset,
    x.conditions,x.timeoutMs,x.rows.map(r=>[r.width,r.height])]);
  if (before.schemaVersion!==2 || after.schemaVersion!==2 || key(before)!==key(after))
    throw Error('Different schema, browser, scope, journey, data or conditions');
  return after.rows.map((r,i)=>{
    const old = before.rows[i];
    if (old.axeVersion && r.axeVersion && old.axeVersion!==r.axeVersion) throw Error('Different Axe version');
    const delta = {width:r.width,changes:{},review:[],lostEvidence:[]};
    for (const name of ['statusCode','http','redirected','document','journey','marker','ready','stateMatch',
      'viewport','reflow','horizontalOverflow','axe','violations','incomplete','manual','permissionsHeader','permissions',
      'restrictedFeatures','seo','field']) {
      delta[name]=[old[name],r[name]];
      if (JSON.stringify(old[name])===JSON.stringify(r[name])) continue;
      delta.review.push(name);
      if (r[name]==='no-data' || r[name]===null) delta.lostEvidence.push(name);
    }
    for (const feature of features) {
      const was = old.permissions[feature].observed;
      if (was!==null && r.permissions[feature].observed===null) delta.lostEvidence.push(feature);
    }
    const measured = row=>row.document==='pass' && ['pass','fail'].includes(row.axe);
    if (measured(old) && measured(r)) {
      const counts = row=>Object.fromEntries(row.violations.map(v=>[v.rule,v.nodes]));
      const a=counts(old), b=counts(r);
      for (const id of new Set([...Object.keys(a),...Object.keys(b)])) {
        if (a[id]===b[id]) continue;
        if (r.incomplete.includes(id) || old.incomplete.includes(id)) {
          if (r.incomplete.includes(id)) delta.lostEvidence.push(id);
        } else delta.changes[id]=(b[id]||0)-(a[id]||0);
      }
    }
    return delta;
  });
}

module.exports = {run,inspect,field,assess,compare,permissions,alternates};
if (require.main === module) {
  (async () => {
    const [url,scope,label,baseline] = process.argv.slice(2);
    const config = process.env.WQS_AUDIT_CONFIG;
    const input = config ? JSON.parse(fs.readFileSync(config,'utf8').replace(/^\uFEFF/,'')) : {};
    const result = await run(url,scope,label,input);
    if (baseline) result.delta = compare(JSON.parse(fs.readFileSync(baseline,'utf8').replace(/^\uFEFF/,'')),result);
    console.log(JSON.stringify(result));
  })().catch(error => {
    const hint = error.code === 'MODULE_NOT_FOUND' ? 'Install dependencies or set WQS_TOOLS'
      : 'Check loopback address, browser, scope, route alias and baseline conditions';
    console.log(JSON.stringify({success:false,status:'no-data',hint}));
    process.exitCode = 1;
  });
}
