'use strict';
const fs = require('node:fs');
const http = require('node:http');
const {setTimeout: delay} = require('node:timers/promises');
const read = f=>fs.readFileSync('skills/accessibility/'+f+'.md','utf8').replace(/\r\n/g,'\n');
const code = (src,heading,lang='html')=>src.split('## '+heading)[1].split('```'+lang)[1].split('```')[0];
const patterns=read('references/A11Y-PATTERNS');
const widgets=read('references/INTERACTION');
const css=fs.readFileSync('skills/performance/SKILL.md','utf8').split('**Defer non-critical CSS')[1].split('```html')[1].split('```')[0];
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Web quality test</title><style>
    body{font:18px system-ui;max-width:42rem;margin:auto;padding:1rem}
    button,input{font:inherit;max-width:100%;box-sizing:border-box}
    :focus-visible{outline:3px solid currentColor;outline-offset:3px}
  </style></head>
  <body><main><h1>Account settings</h1>
  <button type="button" id="save">Save changes</button>
  <button type="button" id="alert-button">Check connection</button>
  <div id="probe-marker" role="status"></div>
  `+code(widgets,'Live regions and notifications')+
  '<script>'+code(widgets,'Live regions and notifications','javascript')+'</script>'+
  code(widgets,'ARIA tabs')+code(patterns,'Error handling')+
  code(patterns,'Modal focus trap')+code(read('SKILL'),'Accessible authentication')+
  `</main><script src="/actions.js"></script></body></html>`;

function client() {
  const $ = id=>document.getElementById(id);
  let armed, triggered='';
  const state = ()=>({
    triggered,
    focus:document.activeElement.id,
    selected:document.querySelector('[aria-selected=true]').id,
    panels:[...document.querySelectorAll('[role=tabpanel]:not([hidden])')].map(e=>e.id),
    invalid:[...document.querySelectorAll('[aria-invalid=true]')].map(e=>e.id),
    polite:$('polite-announcer').textContent,urgent:$('assertive-announcer').textContent,
    dialog:$('edit').open,visible:document.visibilityState,front:document.hasFocus()
  });
  const clickSave = ()=>showNotification('Changes saved');
  const urgent = ()=>showNotification('Network unavailable','assertive');
  // Diagnostic comparator only. Keep the published helper and DOM node intact.
  const delayedRepeat = text=>new Promise(resolve=>{
    $('polite-announcer').textContent='';
    setTimeout(()=>{ $('polite-announcer').textContent=text; resolve() },350);
  });
  $('save').onclick = clickSave;
  $('alert-button').onclick = urgent;
  $('contact').addEventListener('submit',e=>e.preventDefault());
  const actions = {
    start:()=>$('save').focus(), save:clickSave, urgent,
    marker:()=>{ $('probe-marker').textContent='Capture checkpoint' },
    reset:()=>{ $('probe-marker').textContent='Second checkpoint' },
    different:()=>showNotification('Draft stored'),
    pause:()=>delayedRepeat('Draft stored'),
    checkpoint:()=>{ $('probe-marker').textContent='Timing checkpoint' },
    delayedSave:()=>delayedRepeat('Changes saved'),
    revisit:()=>{ $('probe-marker').textContent='Final checkpoint' },
    again:()=>showNotification('Changes saved'),
    anchor:()=>$('open').focus(),
    tabs:()=>$('tab-1').focus(), reviews:()=>$('tab-2').click(),
    errors:()=>$('contact').requestSubmit(),
    remaining:()=>{ $('email').value='example@example.org'; $('contact').requestSubmit() },
    resolved:()=>{
      $('name').value='Sample';
      $('contact').requestSubmit();
      $('assertive-announcer').textContent='';
      if($('error-summary').textContent)throw Error('The previous form alert is still present');
      $('open').focus();
      $('open').click();
    },
    password:()=>$('password').focus(),
    open:()=>{ $('open').focus(); $('open').click() },
    close:()=>$('cancel').click(), state:()=>{}
  };
  window.wqsState=state;
  window.wqsActions=actions;
  window.recorded=[];
  for(const id of ['polite-announcer','assertive-announcer']){
    const el=$(id);
    new MutationObserver(()=>{if(el.textContent) window.recorded.push(el.textContent)})
      .observe(el,{childList:true});
  }
  if(location.pathname!=='/reader') return;
  // Guidepup captures speech while an input command is running. F2 triggers
  // a fixture action without replacing any widget keyboard handlers.
  document.addEventListener('keydown',async event=>{
    if(event.key!=='F2'||!armed)return;
    event.preventDefault();
    const key=armed;
    armed=null;
    await actions[key]();
    triggered=key;
  });
  async function poll() {
    try {
      const {id,key}=await fetch('/task').then(r=>r.json());
      if(key){
        if(key.startsWith('arm-')){armed=key.slice(4);triggered=''}
        else await actions[key]();
        await fetch('/done',{method:'POST',body:JSON.stringify({id,state:state()})});
      }
    } finally {setTimeout(poll,120)}
  }
  poll();
}

async function start(){
  const axe=fs.readFileSync(require.resolve('axe-core/axe.min.js'));
  const received=[];
  const script=fs.readFileSync('skills/performance/references/RUM.md','utf8')
    .split('```javascript')[1].split('```')[0].replace(/^import .*$/m,'');
  const rum='<script>window.APP_ROUTE_NAME="catalog"; window.rumAllowed=()=>true;'+
    'function onINP(){} function onCLS(){} function onLCP(cb){window.emit=()=>cb({name:"LCP",value:1200})};'+
    script+'</script><title>Local sample</title><body>Local example';
  const sw=fs.readFileSync('skills/performance/scripts/public-assets.js','utf8');
  let hits=0;
  let job={}, completed={}, id=0, ua='';
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    const send=(type,body)=>{res.setHeader('Content-Type',type);res.end(body)};
    switch(req.url){
      case '/worker.js':return send('application/javascript',sw);
      case '/assets/catalog.4fc018ae.js':
        res.statusCode=++hits===1?404:200;
        res.setHeader('Cache-Control','public,max-age=31536000,immutable');
        return send('application/javascript','/* sample */');
      case '/asset-test':return send('text/html','<!doctype html><title>Asset test</title>');
      case '/sample':
        res.setHeader('Set-Cookie','session=fixture; Path=/');
        return send('text/html',rum);
      case '/rum':
        if(req.method!=='POST'){res.writeHead(405);res.end();break}
        for await(const part of req)void part;
        received.push({cookie:!!req.headers.cookie,referrer:!!req.headers.referer});
        res.writeHead(204);res.end();
        break;
      case '/task':
        ua=req.headers['user-agent'];
        send('application/json',JSON.stringify(job));
        job={};
        break;
      case '/done':{
        let body='';
        for await(const part of req)body+=part;
        completed=JSON.parse(body);
        res.end();
        break;
      }
      case '/actions.js':return send('application/javascript','('+client.toString()+')()');
      case '/axe.js':return send('application/javascript',axe);
      case '/styles.css':
        res.setHeader('Cache-Control','public,max-age=3600');
        return send('text/css','body{--loaded: yes}');
      case '/style':
      case '/cached':
        res.setHeader('Content-Security-Policy',"script-src 'self'; style-src 'self'");
        return send('text/html','<!doctype html><title>Styles</title>'+css+'<body>Styles');
      case '/negative':
        return send('text/html','<!doctype html><html lang="en"><title>Control</title><body><main><h1>Control</h1><input type="password"></main></body></html>');
      case '/':
      case '/reader':return send('text/html; charset=utf-8',html);
      default:res.writeHead(404);res.end();
    }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {url:'http://127.0.0.1:'+server.address().port,
    close:()=>{server.close();server.closeAllConnections()},
    userAgent:()=>ua,received,hits:()=>hits,
    async action(key){
      job={id:++id,key};
      for(let n=0;n<200;n++){
        await delay(100);
        if(completed.id===id)return completed.state;
      }
      throw Error('Fixture did not acknowledge '+key);
    }};
}
module.exports={start};
