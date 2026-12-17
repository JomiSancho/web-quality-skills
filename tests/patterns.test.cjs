'use strict';
const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('@playwright/test');
const Axe = require('@axe-core/playwright').default;
const {spawnSync} = require('node:child_process');
const {createServer} = require('node:http');
const read = f=>fs.readFileSync('skills/'+f+'.md','utf8').replace(/\r\n/g,'\n');
const code = (src,heading,lang='html')=>src.split('## '+heading)[1].split('```'+lang)[1].split('```')[0];
const a11y = read('accessibility/SKILL');
const patterns = read('accessibility/references/A11Y-PATTERNS');
const widgets = read('accessibility/references/INTERACTION');
const perf = read('performance/SKILL');
const best = read('best-practices/SKILL');
let browser,origin,requests=0;
const server=createServer((req,res)=>{
  if(req.url==='/styles.css'){
    requests++;
    res.writeHead(200,{'Content-Type':'text/css','Cache-Control':'public,max-age=3600'});
    return res.end('body{--loaded: yes}');
  }
  res.setHeader('Content-Security-Policy',"script-src 'self'; style-src 'self'");
  res.setHeader('Content-Type','text/html');
  const css = perf.split('**Defer non-critical CSS')[1].split('```html')[1].split('```')[0];
  res.end('<!doctype html><title>Fixture</title>'+css+'<body>Ready');
});
before(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch(process.env.WQS_BROWSER==='chromium'?{}:{channel:process.env.WQS_BROWSER||'chrome'});
});
after(async()=>{await browser?.close();server.close()});
async function open(t,html='',options={}){
  const ctx=await browser.newContext(options);
  t.after(()=>ctx.close());
  const page=await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.setContent('<!doctype html><html lang="en"><title>Control</title><body>'+html);
  return page;
}
const focus = page=>page.evaluate(()=>document.activeElement.id);

test('Two invalid fields, summary, focus transfer and recovery',async t=>{
  const page=await open(t,code(patterns,'Error handling'));
  await page.evaluate(()=>document.querySelector('form').addEventListener('submit',e=>e.preventDefault()));
  for(const [id,count] of [['email',2],['name',1],['',0]]){
    await page.click('button');
    assert.equal(await page.locator('[aria-invalid=true]').count(),count);
    const summary=await page.textContent('#error-summary');
    if (!id) {assert.equal(summary,'');break;}
    assert.equal(await focus(page),id);
    assert.ok(summary.includes(count===2?'Email, Name':'Name'));
    if(count===1)assert.doesNotMatch(summary,/Email/);
    assert.equal(await page.getAttribute('#'+id,'aria-describedby'),id+'-error');
    assert.ok(await page.textContent('#'+id+'-error'));
    await page.fill('#'+id,id==='email'?'test@example.org':'Test');
  }
});

test('Corrected fields clear only their own stale feedback before the next submit',async t=>{
  const page=await open(t,code(patterns,'Error handling'));
  await page.click('#contact button');
  await page.fill('#email','invalid');
  assert.equal(await page.textContent('#error-summary'),'Check Email, Name.');
  await page.fill('#email','valid@example.org');
  assert.equal(await page.textContent('#email-error'),'');
  assert.equal(await page.textContent('#error-summary'),'Check Name.');
  assert.equal(await page.getAttribute('#name','aria-invalid'),'true');
  await page.fill('#name','Example');
  assert.equal(await page.textContent('#error-summary'),'');
  assert.equal(await page.locator('[aria-invalid=true]').count(),0);
  assert.equal(await focus(page),'name');
});

test('Repeated live updates and urgent alert preserve focus',async t=>{
  const page=await open(t,'<button id="save">Save</button>'+code(widgets,'Live regions and notifications')+
    '<script>'+code(widgets,'Live regions and notifications','javascript')+'</script>');
  await page.focus('#save');
  const messages=await page.evaluate(async()=>{
    const delivered=[];
    const observer=new MutationObserver(records=>{
      for(const r of records)for(const child of r.addedNodes)delivered.push(child.textContent);
    });
    observer.observe(document.body,{childList:true,subtree:true});
    await showNotification('Saved');
    await showNotification('Saved');
    await showNotification('Retry','assertive');
    return delivered;
  });
  assert.deepEqual(messages,['Saved','Saved','Retry']);
  assert.equal(await page.textContent('[role=alert]'),'Retry');
  assert.equal(await focus(page),'save');
});

function notificationPage(t) {
  return open(t,code(widgets,'Live regions and notifications')+
    '<script>'+code(widgets,'Live regions and notifications','javascript')+'</script>');
}
test('An urgent message can interrupt a pending polite repeat without reordering it',async t=>{
  const page=await notificationPage(t);
  const events=await page.evaluate(async()=>{
    const seen=[];
    new MutationObserver(records=>{
      for (const {addedNodes} of records)for(const node of addedNodes)seen.push(node.textContent);
    }).observe(document.body,{subtree:true,childList:true});
    await showNotification('Saved');
    const repeat=showNotification('Saved');
    const next=showNotification('Next');
    await showNotification('Offline','assertive');
    await Promise.all([repeat,next]);
    return seen;
  });
  assert.deepEqual(events,['Saved','Offline','Saved','Next']);
});

test('Clearing a region cancels old repeats without wiping a newer message',async t=>{
  const page=await notificationPage(t);
  const result=await page.evaluate(async()=>{
    await showNotification('Offline','assertive');
    const repeat=showNotification('Offline','assertive');
    const pending=showNotification('Old','assertive');
    await Promise.resolve();
    const empty=document.getElementById('assertive-announcer').textContent;
    clearNotification('assertive');
    await Promise.all([repeat,pending,showNotification('Current','assertive')]);
    return [empty,document.getElementById('assertive-announcer').textContent];
  });
  assert.deepEqual(result,['','Current']);
});

test('Manual tabs wrap, select, expose one panel and leave via Tab',async t=>{
  const page=await open(t,code(widgets,'ARIA tabs'));
  await page.focus('#tab-1');
  for(const [key,focused,selected] of [['ArrowRight',2,1],['ArrowRight',1,1],['ArrowLeft',2,1],
    ['Enter',2,2],['Home',1,2],['Space',1,1],['End',2,1]]){
    await page.keyboard.press(key);
    assert.equal(await focus(page),'tab-'+focused);
    assert.equal(await page.getAttribute('#tab-'+focused,'tabindex'),'0');
    assert.equal(await page.getAttribute('[aria-selected=true]','id'),'tab-'+selected);
    assert.equal(await page.locator('[role=tab]:not([tabindex="-1"])').count(),1);
    assert.equal(await page.locator('[role=tabpanel]:visible').count(),1);
    assert.equal(await page.getAttribute('[role=tabpanel]:visible','id'),'panel-'+selected);
  }
  await page.keyboard.press('Tab');
  assert.equal(await focus(page),'panel-1');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await focus(page),'tab-1');
  await page.click('#tab-2');
  await page.waitForSelector('#tab-2[aria-selected=true]');
  await page.waitForFunction(()=>document.activeElement.id==='tab-2');
  await page.keyboard.press('Tab');
  assert.equal(await focus(page),'panel-2');
});

test('Reactivating a selected tab does not repeat the selection event',async t=>{
  const page=await open(t,code(widgets,'ARIA tabs'));
  await page.focus('#tab-1');
  await page.evaluate(()=>{
    window.changes=[];
    new MutationObserver(records=>changes.push(...records.map(r=>r.target.id)))
      .observe(document.body,{subtree:true,attributeFilter:['aria-selected']});
  });
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(()=>changes),['tab-1','tab-2']);
  assert.equal(await focus(page),'tab-2');
});

test('A pending tab focus change never reclaims focus from the next control',async t=>{
  const page=await open(t,code(widgets,'ARIA tabs')+'<button id="outside">Continue</button>');
  await page.focus('#tab-1');
  await page.evaluate(async()=>{
    document.getElementById('tab-2').click();
    document.getElementById('outside').focus();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  });
  assert.equal(await focus(page),'outside');
  assert.equal(await page.getAttribute('#tab-2','aria-selected'),'true');
  assert.equal(await page.getAttribute('#tab-2','tabindex'),'0');
});

test('Authentication includes a visible password label and accepts paste',async t=>{
  const page=await open(t,code(a11y,'Accessible authentication'));
  const axe=await new Axe({page}).withRules(['label']).analyze();
  assert.deepEqual(axe.violations.map(v=>v.id),[]);
  assert.equal(await page.getAttribute('#password','autocomplete'),'current-password');
  assert.equal(await page.locator('label[for=password]').isVisible(),true);
  // Browser editing commands avoid overwriting the user's system clipboard.
  const allowed=await page.getByLabel('Password',{exact:true}).evaluate(el=>{
    el.focus();
    const event=new ClipboardEvent('paste',{cancelable:true,bubbles:true});
    return el.dispatchEvent(event) && document.execCommand('insertText',false,'test pass') && el.value==='test pass';
  });
  assert.ok(allowed);
});

test('320px reflow, spacing, forced colors and sticky focus clearance',async t=>{
  const page=await open(t,'<header>Header</header><main>'+code(patterns,'Error handling')+'</main>',
    {viewport:{width:320,height:480},forcedColors:'active'});
  await page.addStyleTag({content:code(a11y,'Focus visible','css')+code(a11y,'Focus not obscured','css')+
    'header{position:sticky;top:0;height:72px;background:Canvas}main{padding-block:600px}'+
    code(widgets,'Reflow and visibility','css')+'input{max-width:100%;box-sizing:border-box}'});
  await page.keyboard.press('Tab');
  await page.evaluate(()=>document.activeElement.scrollIntoView());
  const checks=await page.evaluate(()=>{
    const el=document.activeElement;
    return [matchMedia('(forced-colors: active)').matches,el.id==='email',
      el.getBoundingClientRect().top>=document.querySelector('header').getBoundingClientRect().bottom,
      getComputedStyle(el).outlineStyle!=='none',document.documentElement.scrollWidth<=320];
  });
  assert.deepEqual(checks,[true,true,true,true,true]);
});

test('JavaScript examples parse independently as modules',()=>{
  const broken=[];
  for(const dir of ['performance','best-practices']){
    for(const file of fs.readdirSync('skills/'+dir,{recursive:true}).filter(name=>name.endsWith('.md'))){
      const src=read(dir+'/'+file.slice(0,-3));
      for(const block of src.matchAll(/^```(?:javascript|js)\n([^]*?)^```/gm)){
        const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:block[1],encoding:'utf8'});
        if(result.status!==0)broken.push(dir+'/'+file+':'+src.slice(0,block.index).split('\n').length);
      }
    }
  }
  assert.deepEqual(broken,[]);
});

test('Delegation resolves one owned control for nested and keyboard activation',async t=>{
  const page=await open(t,'<div id="list"><button class="item" id="a">One<span>Icon</span></button>'+
    '<button class="item" disabled>Disabled</button><button>Other</button></div><button class="item">Outside</button>');
  await page.addScriptTag({content:'const calls=[]; const container=document.querySelector("#list");'+
    'function handleClick(item){calls.push(item.id)}\n'+code(best,'Efficient event handlers','javascript')});
  await page.locator('#a').click({position:{x:6,y:6}});
  await page.click('span');
  await page.press('#a','Enter');
  await page.press('#a','Space');
  await page.locator(':disabled').dispatchEvent('click');
  await page.getByText('Other').click();
  await page.getByText('Outside').click();
  assert.deepEqual(await page.evaluate(()=>calls),['a','a','a','a']);
});

test('Error reports allow only event classes with an affirmative decision',async t=>{
  const page=await open(t);
  await page.addScriptTag({content:'const sent=[]; window.errorTracker={captureException:e=>sent.push(e),'+
    'report:e=>sent.push(e)};\n'+code(best,'Global error handler','javascript')});
  const events=await page.evaluate(()=>{
    for(const allowed of [undefined,true,false]){
      if(allowed!==undefined)window.rumAllowed=()=>allowed;
      dispatchEvent(new ErrorEvent('error',{message:'private',error:'https://example.test/private?id=1'}));
      dispatchEvent(new PromiseRejectionEvent('unhandledrejection',{promise:Promise.resolve(),reason:'private'}));
    }
    return sent;
  });
  assert.deepEqual(events,[{kind:'error'},{kind:'unhandledrejection'}]);
});

for(const javaScriptEnabled of [true,false]){
  test('Computed CSS under strict CSP, cold and warm cache, JS '+javaScriptEnabled,async t=>{
    const page=await open(t,'',{javaScriptEnabled});
    const initial=requests;
    for(const suffix of ['/first','/again']){
      const response=await page.goto(origin+suffix);
      assert.match(response.headers()['content-security-policy'],/script-src 'self'/);
      assert.equal(await page.evaluate(()=>getComputedStyle(document.body).getPropertyValue('--loaded').trim()),'yes');
    }
    assert.equal(requests-initial,1);
  });
}

test('A click-only widget ignores scrolling, honors consent and loads once',async t=>{
  const page=await open(t,'<div style="height:1800px"></div>'+code(perf,'Facade pattern'));
  await page.route('https://widget.example.com/**',r=>r.fulfill({contentType:'text/javascript',body:'window.loaded=true'}));
  await page.addScriptTag({content:code(perf,'Facade pattern','javascript')});
  const scripts=page.locator('script[src*="widget.example.com"]');
  await page.locator('button').scrollIntoViewIfNeeded();
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  assert.equal(await scripts.count(),0);
  await page.click('button');
  assert.equal(await scripts.count(),0);
  await page.evaluate(()=>window.widgetAllowed=()=>true);
  await page.press('button','Enter');
  await page.waitForFunction(()=>window.loaded);
  await page.click('button');
  assert.equal(await scripts.count(),1);
});
