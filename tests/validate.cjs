'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const names = ['accessibility','best-practices','core-web-vitals','performance','seo','web-quality-audit'];
const version = require('../package.json').version;
assert.deepEqual(fs.readdirSync('skills').sort(), names);
for (const file of ['.codex-plugin/plugin.json','.claude-plugin/plugin.json','gemini-extension.json']) {
  assert.equal(JSON.parse(fs.readFileSync(file)).version,version);
}
const read = f => fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const links = file => {
  const markdown = read(file).replace(/```[^]*?```/g,'');
  let count=0;
  for (const [,href] of markdown.matchAll(/\[[^\]\n]*\]\(([^)]+)\)/g)) {
    if (/^[a-z]+:/i.test(href)) continue;
    const [target,fragment] = href.split('#');
    const dest = target ? path.resolve(path.dirname(file),target) : file;
    assert.ok(fs.existsSync(dest),file+' → '+href);
    if (fragment) {
      const ids = read(dest).split('\n').filter(line => /^#+ /.test(line))
        .map(h=>h.replace(/^#+ /,'').toLowerCase().trim().replace(/[^\p{L}\d -]/gu,'').replace(/ /g,'-'));
      assert.ok(ids.includes(fragment),file+' → '+href);
    }
    count++;
  }
  return count;
};
let total = 0;
for (const name of names) {
  const dir = path.join('skills',name);
  const doc = read(path.join(dir,'SKILL.md'));
  assert.ok(doc.split('\n').length <= 500);
  assert.ok(doc.startsWith('---\nname: '+name+'\n'));
  assert.ok(doc.includes('  version: "'+version+'"'));
  execFileSync(process.execPath,['node_modules/skills-ref/dist/cli.js','validate',dir],{stdio:'inherit'});
  for(const entry of fs.readdirSync(dir,{recursive:true}).filter(s=>s.endsWith('.md'))) {
    total+=links(path.join(dir,entry));
  }
}
console.log(names.length+' skills, '+total+' local references and version '+version+' verified.');
