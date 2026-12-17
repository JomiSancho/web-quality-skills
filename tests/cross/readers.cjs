'use strict';
// Run only on a fresh hosted desktop. Never log the desktop or unrelated messages.
const {execFileSync,execFile} = require('node:child_process');
const runFile = require('node:util').promisify(execFile);
const {setTimeout: delay} = require('node:timers/promises');
const {start}=require('./fixture.cjs');
const {nvda,voiceOver}=require('@guidepup/guidepup');
const apple=process.platform==='darwin';
const reader=apple?voiceOver:nvda;
const failures=[];
// Autofill help can replace a short field label before the key command returns.
// Collect distinct phrases starting before the key on this isolated test Mac.
async function fieldSpeech(){
  const source = `
    set changes to ""
    tell application "VoiceOver"
      set priorText to content of last phrase
      repeat 150 times
        delay 0.04
        set nextText to content of last phrase
        if nextText is not priorText and nextText is not "" then
          set changes to changes & nextText & linefeed
        end if
        set priorText to nextText
      end repeat
    end tell
    return changes`;
  const {stdout}=await runFile('/usr/bin/osascript',['-e',source],{timeout:20000});
  return stdout.trim().split(/\r?\n/).filter(Boolean);
}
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
    let count=0;
    async function check(key,focus,expected,{tab=false,describe=false,forbidden}={}){
      if(apple)await delay(1450);
      const initial=await host.action('state');
      if(!initial.front && apple){
        execFileSync('open',['-a','Safari']);
        await delay(1200);
      }
      await reader.clearSpokenPhraseLog();
      const before=apple?lastPhrase():'';
      if(!tab && !describe)await host.action('arm-'+key);
      const capture=apple && focus==='password'?fieldSpeech().catch(e=>({error:e})):null;
      if(capture)await delay(400);
      if(describe){
        await reader.perform(reader.commanderCommands.DESCRIBE_ITEM_WITH_KEYBOARD_FOCUS,{capture:false});
        await delay(800);
        await reader.perform(reader.commanderCommands.DESCRIBE_ITEM_IN_VOICEOVER_CURSOR,{capture:false});
      }
      else await reader.press(tab?'Tab':'F2',{capture:!apple,timeout:15000});
      if(tab){
        const afterTab=await host.action('state');
        if(afterTab.focus!==focus || !afterTab.front)throw Error('Tab did not reach the secure field');
        await delay(1200);
        // Dismiss Safari's autofill popup without entering any text or leaving the field.
        await reader.press('Escape',{capture:false});
      }
      const messages=[];
      if(capture){
        const result=await capture;
        if(result.error)throw result.error;
        messages.push(...result);
      }else if(apple){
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
      // The fixture uses an empty password field. No credentials are entered.
      const phrases=messages.filter(p=>
        /save|checkpoint|draft|secure|protected|text field|blank|unavailable|description|reviews|email|name|password|edit details|cancel|tab|invalid|alert|account settings/i.test(p));
      const speech=phrases.join(' ');
      const matched=expected.test(speech) && !forbidden?.test(speech);
      const selected=key!=='reviews' || (state.selected===focus && state.panels.join()==='panel-2');
      const ok=matched && selected && (tab||describe||state.triggered===key) && state.focus===focus && state.visible==='visible' && state.front;
      console.log(JSON.stringify({key,changedPhrases:messages.length,triggered:state.triggered,focus:state.focus,front:state.front,visible:state.visible,phrases,ok}));
      count++;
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
    await check('reviews','tab-2',/reviews[^.]*selected/i,{forbidden:/reviews[^.]*selected.*reviews[^.]*selected/i});
    await check('errors','email',/email/i);
    await check('remaining','name',/name/i);
    const resolved=await host.action('resolved');
    if(resolved.invalid.length || resolved.urgent || resolved.summary)throw Error('Stale alert before dialog');
    await check('open','cancel',/cancel/i);
    await check('close','open',/edit details/i,{forbidden:/network unavailable|check name/i});
    if(apple){
      await check('password-tab-and-dismiss-autofill','password',/secure (?:edit text|text field)/i,{tab:true});
      await check('describe-password','password',/\bpassword secure (?:edit text|text field).*keyboard focus/i,{describe:true});
    }else await check('password','password',/password.*protected/i);
    if(failures.length)throw Error('Missing focus or reader evidence for '+failures.join(', '));
    console.log('Passed all',count,'reader observations');
  }finally{
    await browser?.close();
    host.close();
    if(started)await reader.stop();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
