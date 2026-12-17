'use strict';
const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {chromium} = require('@playwright/test');
const {inspect,run,compare,alternates,permissions} = require('../skills/web-quality-audit/scripts/browser.cjs');

const account = {screen:'account',state:'authorized',dataset:'demo',conditions:'cold',role:'owner'};
const mark = (screen,state) => '<main data-wqs-screen="'+screen+'" data-wqs-state="'+state+'"><h1>Fixture</h1></main>';
let browser, base;
const server = createServer((req,res)=>{
  const path = req.url.split('?')[0];
  const redirects = {'/private':'/login?token=redacted-secret','/alias':'/account','/es-redirect':'/es'};
  if (redirects[path]) return res.writeHead(302,{Location:redirects[path]}).end();
  res.setHeader('content-type','text/html');
  const link = target => '<link rel="canonical" href="'+target+'">';
  const links = {'/header':'<./style>; rel=preload; title="a,b", </header>; rel="canonical"',
    '/conflict':'</secret-path>; rel=canonical','/both':'</both>; rel="canonical"'};
  if (links[path]) res.setHeader('Link',links[path]);
  if (path==='/denied') res.statusCode=403;
  if (path==='/account') res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(self)');
  if (path==='/blocked') res.setHeader('X-Robots-Tag','noindex');
  const guest = mark('login','guest'), authorized = mark('account','authorized');
  const graph = {'@graph':[{'@type':'Product','@id':'#item',name:'A'},
    {'@id':base+path+'#item','@type':['Product'],description:'B'},
    {'@id':'#else','@type':'Product'}]};
  const head = {'/conflict':link(path),'/both':link(path),'/duplicate':link('/category'),
    '/category/page/2/':link(path),'/noindex':'<meta name="robots" content="noindex">'};
  const body = {'/login':guest,'/denied':mark('account','denied'),'/account':authorized,
    '/slow':'<script>setTimeout(()=>document.body.innerHTML='+JSON.stringify(authorized)+',100)</script>',
    '/overflow':'<div style="width:640px">Wide</div>',
    '/body':link(path),'/category':'<a href="/category/page/2/">Next</a>',
    '/category/page/2/':'<a href="/category">Back</a>',
    '/graph':'<script type="application/ld+json">'+JSON.stringify(graph)+'</script>',
    '/array':'<script type="application/ld+json">'+JSON.stringify([graph])+'</script>'};
  res.end('<!doctype html><html lang="en"><title>Control</title><meta name="viewport" content="width=device-width">'+
    (head[path]||'')+'<body>'+(body[path]||'<h1>Demo</h1>'));
});
before(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch(process.env.WQS_BROWSER==='chromium'?{}:{channel:process.env.WQS_BROWSER||'chrome'});
});
after(async()=>{await browser?.close();server.close()});
async function open(t){
  const ctx=await browser.newContext();
  t.after(()=>ctx.close());
  const page=await ctx.newPage();
  const visit=async(path,config={},scope='private')=>inspect(page,await page.goto(base+path),scope,config);
  return {page,visit};
}

test('Laravel fixture distinguishes login, explicit denial, delayed mount and legitimate redirects',async t=>{
  const {visit}=await open(t);
  const lost=await visit('/private',{...account,timeoutMs:150});
  assert.equal(lost.document,'no-data');
  assert.equal(lost.http,'pass');
  assert.equal(lost.redirected,true);
  assert.equal(lost.axe,'no-data');
  assert.equal(lost.marker,'fail');
  assert.doesNotMatch(JSON.stringify(lost),/secret|login|127\.0\.0/);
  assert.equal((await visit('/account')).document,'no-data');
  assert.equal((await visit('/private',{screen:'login',state:'guest'})).journey,'pass');
  const denied=await visit('/denied',{screen:'account',state:'denied'});
  assert.equal(denied.statusCode,403);
  assert.equal(denied.http,'fail');
  assert.equal(denied.journey,'pass');
  assert.equal((await visit('/denied',{...account,timeoutMs:100})).journey,'no-data');
  for(const path of ['/alias','/slow']){
    const row=await visit(path,account);
    assert.deepEqual([row.ready,row.marker,row.document,row.journey],Array(4).fill('pass'));
    assert.equal(row.redirected,path==='/alias');
  }
});

test('Configured policy can allow a map without requiring camera access',async t=>{
  const {visit,page}=await open(t);
  const policy={camera:false,microphone:false,geolocation:true};
  const row=await visit('/account',{...account,policy});
  assert.equal(row.permissionsHeader,true);
  const supported=await page.evaluate(()=>!!(document.permissionsPolicy||document.featurePolicy));
  if (supported) {
    assert.equal(row.restrictedFeatures,'pass');
    assert.deepEqual(row.permissions.geolocation,{expected:true,observed:true,status:'pass'});
  } else {
    assert.equal(row.restrictedFeatures,'no-data');
    for (const [feature,expected] of Object.entries(policy)) {
      assert.deepEqual(row.permissions[feature],{expected,observed:null,status:'no-data'});
    }
  }
  assert.equal(permissions({camera:null},{camera:false}).camera.status,'no-data');
  assert.equal(permissions({camera:true},{}).camera.status,'not-applicable');
});

test('WordPress category and page two keep distinct targets and crawlable return links',async t=>{
  const {page,visit}=await open(t);
  await page.goto(base+'/category');
  const response=page.waitForNavigation();
  await page.getByText('Next').click();
  const row=await inspect(page,await response,'public');
  assert.equal(row.seo.selfCanonical,true);
  await page.getByText('Back').click();
  assert.equal(page.url(),base+'/category');
  for(const path of ['/array','/graph']){
    assert.equal((await visit(path,{},'public')).seo.duplicateEntityCandidates,1);
  }
});

test('Canonical declarations retain their source without disclosing a target',async t=>{
  const {visit}=await open(t);
  const seo=async(path,config)=> (await visit(path,config,'public')).seo;
  const body=await seo('/body');
  assert.deepEqual([body.canonicalCount,body.selfCanonical,body.bodyCanonicals],[0,false,1]);
  const header=await seo('/header');
  assert.equal(header.selfCanonical,true);
  assert.deepEqual(header.declarations,[{source:'http',target:'self'}]);
  const mixed=await seo('/conflict');
  assert.equal(mixed.canonicalConflict,true);
  assert.equal(mixed.declarations.length,2);
  assert.doesNotMatch(JSON.stringify(mixed),/secret-path|127\.0\.0/);
  assert.equal((await seo('/both')).canonicalConflict,false);
  assert.equal((await seo('/duplicate',{canonical:'/category'})).canonicalMatch,'pass');
  assert.equal((await seo('/duplicate',{canonical:'self'})).canonicalMatch,'fail');
});

test('Reciprocal language links need a self link, return, indexability and direct targets',async t=>{
  const {page}=await open(t);
  const pair=async (target='/es',remove='')=>{
    const docs=[];
    const second=await page.context().newPage();
    for(const [lang,path,tab] of [['en','/en',page],['es',target,second]]){
      const response=await tab.goto(base+path);
      await tab.evaluate(({lang,target,remove})=>{
        for(const [code,href] of [['es',target],['en','/en']]){
          if (remove===lang+code) continue;
          const el=document.createElement('link');
          Object.assign(el,{rel:'alternate',hreflang:code,href:location.origin+href});
          document.head.append(el);
        }
      },{lang,target,remove});
      docs.push({page:tab,response,lang});
    }
    try{return await alternates(docs)}finally{await second.close()}
  };
  assert.deepEqual(await pair(),[]);
  for(const [route,omit,issue] of [['/es','eses','self'],['/es','esen','return'],
    ['/es-redirect','','redirect'],['/blocked','','noindex'],['/noindex','','noindex']]){
    assert.ok((await pair(route,omit)).includes(issue),issue);
  }
});

test('Compare matching evidence, flag sign-off and reject different contexts',async()=>{
  const report=await run(base+'/account','private','account',account);
  assert.equal(report.schemaVersion,2);
  assert.deepEqual(report.rows.map(r=>r.width),[320,390,1280]);
  // Model a transition from a known value even when this browser lacks policy inspection.
  report.rows[0].permissions.camera={expected:false,observed:false,status:'pass'};
  const edited=structuredClone(report);
  const row=edited.rows[0];
  row.viewport='fail';
  row.incomplete.push('extra');
  row.manual='pass';
  row.statusCode=201;
  row.permissions.camera.status='fail';
  const delta=compare(report,edited)[0];
  assert.deepEqual(delta.viewport,['pass','fail']);
  assert.deepEqual(delta.statusCode,[200,201]);
  assert.ok(delta.incomplete[1].includes('extra'));
  assert.ok(delta.review.includes('incomplete'));
  assert.ok(delta.review.includes('permissions'));
  row.permissions.camera.observed=null;
  assert.ok(compare(report,edited)[0].lostEvidence.includes('camera'));
  assert.deepEqual(delta.manual,['no-data','pass']);
  report.rows[0].violations=[{rule:'button-name',nodes:2}];
  Object.assign(row,{journey:'no-data',document:'no-data',violations:[],axe:'no-data'});
  const lost=compare(report,edited)[0];
  assert.deepEqual(lost.changes,{});
  assert.ok(lost.lostEvidence.includes('axe'));
  for(const key of ['dataset','conditions','role','screen','state']){
    assert.throws(()=>compare(report,{...report,[key]:'different'}));
  }
  assert.throws(()=>compare(report,{...report,schemaVersion:1}));
  await assert.rejects(run(base,'private','account',{dataset:'/?secret'}));
});

test('Narrow horizontal overflow needs review before a reflow conclusion',async t=>{
  const {page,visit}=await open(t);
  await page.setViewportSize({width:320,height:800});
  const wide=await visit('/overflow',{},'public');
  assert.equal(wide.horizontalOverflow,true);
  assert.equal(wide.reflow,'no-data');
  assert.equal((await visit('/en',{},'public')).reflow,'pass');
});

test('The CLI reads a local config and reports missing access without leaking the redirect',async t=>{
  const fs=require('node:fs');
  const path=require('node:path');
  const {promisify}=require('node:util');
  const execute=promisify(require('node:child_process').execFile);
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'audit-'));
  const config=path.join(dir,'options.json');
  t.after(()=>{fs.unlinkSync(config);fs.rmdirSync(dir)});
  const call=()=>execute(process.execPath,['skills/web-quality-audit/scripts/browser.cjs',
    base+'/private','private','account'],{env:{...process.env,WQS_AUDIT_CONFIG:config},timeout:30000});
  fs.writeFileSync(config,JSON.stringify({...account,timeoutMs:100}));
  const {stdout}=await call();
  const report=JSON.parse(stdout);
  assert.equal(report.rows.length,3);
  assert.ok(report.rows.every(row=>row.redirected && row.document==='no-data' && row.axe==='no-data'));
  assert.doesNotMatch(stdout,/secret|login|127\.0\.0|token/);
  fs.writeFileSync(config,JSON.stringify({unknown:'redacted-secret'}));
  await assert.rejects(call(),error=>{
    assert.equal(error.code,1);
    assert.equal(JSON.parse(error.stdout).success,false);
    assert.doesNotMatch(error.stdout+error.stderr,/secret/);
    return true;
  });
});
