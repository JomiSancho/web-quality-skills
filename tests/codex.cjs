'use strict';
// A successful install is insufficient. Verify the app-server's active documents.
const {spawn} = require('node:child_process');
const readline = require('node:readline');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = 'web-quality-skills:';
const prefix = process.env.WQS_STANDALONE ? '' : plugin;
const cwd = process.env.WQS_STANDALONE || process.cwd();
const names = ['accessibility','best-practices','core-web-vitals','performance','seo','web-quality-audit'];
const read = f => fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
function installedText(file) {
  const text=read(file);
  if (!process.env.WQS_STANDALONE || path.basename(file)!=='SKILL.md') return text;
  // GitHub CLI rewrites YAML and records its source directory.
  const [,header,body]=/^---\n([^]*?)\n---\n\s*([^]*)$/.exec(text);
  const meta=require('js-yaml').load(header);
  delete meta.metadata['local-path'];
  return {meta,body};
}
const cli = process.env.WQS_CODEX_JS;
const command = cli ? process.execPath : process.env.WQS_CODEX || (process.platform==='win32'?'codex.exe':'codex');
const c = spawn(command,[...(cli?[cli]:[]),'app-server','--stdio'],{windowsHide:true,stdio:'pipe',cwd});
const send = (method,params,id) => c.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params,id})+'\n');
const timer = setTimeout(()=>{c.kill();process.exitCode=2},45000);
let done = false;
c.on('exit',()=>{clearTimeout(timer);if(!done)process.exitCode=1});
c.stderr.resume();
readline.createInterface({input:c.stdout}).on('line',line=>{
  const {id,result,error}=JSON.parse(line);
  if(error) throw Error(error.message);
  if(id===1){
    send('initialized',{});
    send('skills/list',{forceReload:true,cwds:[cwd]},2);
  }
  if(id===2) {
    const {skills,errors} = result.data[0];
    const list = skills.filter(s=>s.enabled && (s.name.startsWith(plugin)||names.includes(s.name)));
    assert.deepEqual(errors.filter(e=>JSON.stringify(e).includes('web-quality-skills')),[]);
    assert.deepEqual(list.map(s=>s.name).sort(),names.map(n=>prefix+n));
    if (process.env.WQS_STANDALONE) {
      const root = path.join(cwd,'.agents','skills');
      assert.deepEqual(fs.readdirSync(root).sort(),names);
      for (const skill of list) {
        assert.equal(fs.realpathSync(skill.path),fs.realpathSync(path.join(root,skill.name,'SKILL.md')));
      }
    }
    for (const skill of list) {
      const dir = path.join(__dirname,'../skills',skill.name.slice(prefix.length));
      for (const entry of fs.readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())){
        const file = path.join(entry.parentPath,entry.name);
        const active = path.join(path.dirname(skill.path),path.relative(dir,file));
        if (file.endsWith('.md')) {
          for (const [,href] of read(active).matchAll(/\[[^\]\n]*\]\(([^)]+)\)/g)) {
            if (!/^[a-z]+:/i.test(href)) assert.ok(fs.existsSync(path.resolve(path.dirname(active),href.split('#')[0])),href);
          }
        }
        assert.deepEqual(installedText(active),installedText(file),
          'Installed copy differs for '+skill.name+' / '+entry.name);
      }
    }
    console.log(JSON.stringify({count:list.length,names:list.map(s=>s.name),errors:[]}));
    done = true;
    c.kill();
  }
});
send('initialize',{clientInfo:{name:'quality_skill_check',version:'1.0'},capabilities:{experimentalApi:true}},1);
