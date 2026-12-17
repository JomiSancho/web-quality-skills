'use strict';
// Run only on a fresh hosted desktop. Never log the desktop or unrelated messages.
const {execFileSync} = require('node:child_process');
const {setTimeout: delay} = require('node:timers/promises');
const {start}=require('./fixture.cjs');
const {nvda,voiceOver}=require('@guidepup/guidepup');
const apple=process.platform==='darwin';
const reader=apple?voiceOver:nvda;
const failures=[];
async function run(){
  if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')
    throw Error('Requires an isolated hosted runner');
  let browser,started=false;
  const host=await start();
  try{
    await reader.start({timeout:60000});
    started=true;
    console.log('Reader',reader.name,reader.version);
    if(apple){
      execFileSync('open',['-a','Safari',host.url+'/reader']);
    }else{
      const {firefox}=require('@playwright/test');
      browser=await firefox.launch({headless:false});
      const page=await browser.newPage();
      await page.goto(host.url+'/reader');
      await page.bringToFront();
    }
    await host.action('state');
    console.log('Browser',host.userAgent());
    await delay(3200);
    // VoiceOver's most recent phrase can outlive an action. Read its own
    // speech history through AppleScript, including changes after the keyup.
    const lastPhrase=()=>execFileSync('/usr/bin/osascript',
      ['-e','tell application "VoiceOver" to return content of last phrase'],
      {encoding:'utf8',timeout:6000}).trim();
    async function check(key,focus,expected){
      const initial=await host.action('state');
      if(!initial.front && apple){
        execFileSync('open',['-a','Safari']);
        await delay(1200);
      }
      await reader.clearSpokenPhraseLog();
      const before=apple?lastPhrase():'';
      await host.action('arm-'+key);
      await reader.press('F2',{capture:!apple,timeout:15000});
      const messages=[];
      if(apple){
        const limit=Date.now()+6500;
        let last=before;
        do {
          await delay(200);
          const next=lastPhrase();
          if(next && next!==last)messages.push(next);
          last=next;
          if(messages.some(p=>expected.test(p)))break;
        } while(Date.now()<limit);
      }else messages.push(...await reader.spokenPhraseLog());
      await delay(450);
      const state=await host.action('state');
      const phrases=messages.filter(p=>
        /save|checkpoint|unavailable|description|reviews|email|name|password|edit details|cancel|tab|invalid|alert|account settings/i.test(p));
      const matched=expected.test(phrases.join(' '));
      const ok=matched && state.triggered===key && state.focus===focus && state.visible==='visible' && state.front;
      console.log(JSON.stringify({key,triggered:state.triggered,focus:state.focus,front:state.front,visible:state.visible,phrases,ok}));
      if(!ok)failures.push(key);
    }
    await check('start','save',/save changes/i);
    await check('save','save',/changes saved/i);
    // A separate control changes the last phrase without touching either
    // production live region or moving focus between identical notifications.
    if(apple)await check('marker','save',/capture checkpoint/i);
    await check('save','save',/changes saved/i);
    await check('urgent','save',/network unavailable/i);
    await check('tabs','tab-1',/description/i);
    await check('reviews','tab-2',/reviews/i);
    await check('errors','email',/email/i);
    await check('remaining','name',/name/i);
    await check('open','cancel',/cancel/i);
    await check('close','open',/edit details/i);
    await check('password','password',/password/i);
    if(failures.length)throw Error('Missing focus or reader evidence for '+failures.join(', '));
    console.log('Passed all 11 reader observations');
  }finally{
    await browser?.close();
    host.close();
    if(started)await reader.stop();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
