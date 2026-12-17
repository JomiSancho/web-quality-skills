'use strict';
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const {setTimeout: delay}=require('node:timers/promises');
const {start}=require('./fixture.cjs');
async function run(){
  if(process.platform!=='darwin'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Requires hosted macOS');
  const host=await start();
  const driver=spawn('/usr/bin/safaridriver',['-p','4444'],{stdio:'inherit'});
  let session;
  const failed=[];
  async function wd(route,data,method=data?'POST':'GET'){
    const response=await fetch('http://127.0.0.1:4444'+route,{method,
      headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(90000)});
    const {value}=await response.json();
    if(!response.ok)throw Error(route+' '+value?.message);
    return value;
  }
  const task=(route,data)=>wd('/session/'+session+'/'+route,data);
  const open=path=>task('url',{url:host.url+path});
  const js=(script,...args)=>task('execute/sync',{script,args});
  const asyncJS=script=>task('execute/async',{script,args:[]});
  const state=()=>js('return wqsState()');
  async function element(selector){
    const ref=await task('element',{using:'css selector',value:selector});
    return 'element/'+ref['element-6066-11e4-a52e-4f735466cecf'];
  }
  const click=async selector=>task((await element(selector))+'/click',{});
  const press=async (selector,text)=>task((await element(selector))+'/value',{text,value:[text]});
  async function check(name,callback){
    try{await callback();console.log('PASS',name)}
    catch(e){console.error('FAIL',name,e.message);failed.push(name)}
  }
  async function scan(){
    const result=await asyncJS(`const done=arguments[0],s=document.createElement('script');
      s.src='/axe.js';s.onload=()=>axe.run().then(r=>done({version:axe.version,
      rules:r.violations.map(v=>v.id),incomplete:r.incomplete.map(v=>v.id)}),e=>done({error:String(e)}));
      s.onerror=()=>done({error:'load'});document.head.append(s);`);
    console.log('Axe',JSON.stringify(result));return result.rules;
  }
  try{
    for(let n=0;n<40;n++){
      try{await wd('/status');break}catch{await delay(250)}
    }
    const result=await wd('/session',{capabilities:{alwaysMatch:{browserName:'safari'}}});
    session=result.sessionId;
    console.log('Native Safari',result.capabilities.browserVersion,result.capabilities.platformName);
    assert.equal(result.capabilities.browserName.toLowerCase(),'safari');
    await check('Axe negative control',async()=>{
      await open('/negative');assert.ok((await scan()).includes('label'));
    });
    await open('/');
    await check('Accessible names and structure',async()=>assert.deepEqual(await scan(),[]));
    await check('Password is visibly labelled and supports autofill',async()=>{
      const field=await js(`const input=document.getElementById('password');
        return [input.labels.length,input.labels[0].innerText,input.labels[0].offsetHeight>0,
          input.type,input.autocomplete];`);
      assert.deepEqual(field,[1,'Password',true,'password','current-password']);
    });
    await check('Repeated status updates and urgent alert',async()=>{
      await js('wqsActions.start()');
      for(const key of ['save','save','urgent']){
        await asyncJS('const done=arguments[0];wqsActions.'+key+'().then(()=>done(true))');
        assert.equal((await state()).focus,'save');
      }
      assert.deepEqual(await js('return window.recorded'),['Changes saved','Changes saved','Network unavailable']);
    });
    await check('Manual tabs, keyboard and visibility',async()=>{
      await js('wqsActions.tabs()');
      await press('#tab-1','\uE014');
      assert.equal((await state()).focus,'tab-2');
      assert.equal((await state()).selected,'tab-1');
      await press('#tab-2','\uE007');
      assert.equal((await state()).selected,'tab-2');
      assert.deepEqual((await state()).panels,['panel-2']);
    });
    await check('Two invalid fields and correction',async()=>{
      await click('form button');
      assert.deepEqual((await state()).invalid,['email','name']);
      assert.equal((await state()).focus,'email');
      await js('wqsActions.remaining()');
      assert.deepEqual((await state()).invalid,['name']);
      assert.equal((await state()).focus,'name');
    });
    await check('Corrected alerts clear before the dialog opens', async()=>{
      await js('wqsActions.resolved()');
      const s=await state();
      assert.deepEqual([s.invalid,s.summary,s.urgent,s.polite],[[],'','','']);
    });
    await check('Dialog, Escape and focus restoration',async()=>{
      await click('#open');
      assert.equal((await state()).focus,'cancel');
      await press('#cancel','\uE00C');
      await delay(500);
      console.log('After escape',JSON.stringify(await state()));
      assert.equal((await state()).dialog,false);
      assert.equal((await state()).focus,'open');
    });
    await check('Strict CSP stylesheet on two navigations',async()=>{
      for(const route of ['/style','/cached']){
        await open(route);
        assert.equal(await js("return getComputedStyle(document.body).getPropertyValue('--loaded').trim()"),'yes');
      }
    });
    await check('RUM cookie and referrer isolation with positive control',async()=>{
      await open('/sample');
      for(const key of ['include','omit','sample','sample']){
        const index=host.received.length;
        await js(`if(arguments[0]==='sample'){window.emit()}else{
          fetch('/rum',{method:'POST',credentials:arguments[0],body:'control',referrerPolicy:'no-referrer'})}`,key);
        for(let i=0;i<50 && host.received.length===index;i++)await delay(100);
        assert.equal(host.received.length,index+1);
        console.log('RUM',key,JSON.stringify(host.received[index]));
      }
      assert.deepEqual(host.received.map(x=>x.cookie),[true,false,false,false]);
      assert.deepEqual(host.received.map(x=>x.host.split(':')[0]),['127.0.0.1','127.0.0.1','localhost','localhost']);
      assert.ok(host.received.every(x=>!x.referrer));
    });
    await check('Service worker recovers after 404 and caches only 200',async()=>{
      await open('/asset-test');
      const registered=await asyncJS(`const done=arguments[0];navigator.serviceWorker.register('/worker.js')
          .then(()=>navigator.serviceWorker.ready).then(()=>done(true),e=>done(String(e)))`);
      assert.equal(registered,true);
      await open('/asset-test');
      const data=await asyncJS(`const done=arguments[0]; (async()=>{
        const url='/assets/catalog.4fc018ae.js',codes=[],stored=[];
        for(let i=0;i<3;i++){
          codes.push((await fetch(url,{cache:'no-store'})).status);
          stored.push((await caches.match(url))?.status??null);
        }
        done({control:!!navigator.serviceWorker.controller,codes,stored})
      })().catch(e=>done(String(e)))`);
      console.log('Cache',JSON.stringify(data),host.hits());
      assert.deepEqual(data,{control:true,codes:[404,200,200],stored:[null,200,200]});
      assert.equal(host.hits(),2);
    });
    if(failed.length) throw Error(failed.join(', '));
  }finally{
    if(session)await wd('/session/'+session,undefined,'DELETE').catch(()=>{});
    driver.kill();host.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
