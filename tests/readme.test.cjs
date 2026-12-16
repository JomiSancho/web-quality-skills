'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { render, check } = require('../scripts/readme.cjs');
test('both READMEs match with LF or CRLF line endings', () => {
  const source = fs.readFileSync(path.join(__dirname, '../README.md'), 'utf8');
  const spanish = fs.readFileSync(path.join(__dirname, '../README.es.md'), 'utf8');
  const catalog = require('../docs/i18n/readme.es.json');
  check(source, catalog, spanish);
  check(source.replace(/\r?\n/g, '\r\n'), catalog, spanish);
});

// Exercise the format independently of future changes to the full guide.
const source = [
  '**English** · [Español](README.es.md)',
  '## Resources',
  '[Tests](docs/testing.md) and `PerformanceObserver`',
  '| INP | ≤ 200ms | > 200ms to ≤ 500ms | > 500ms |',
  '```bash', 'npx skills add', '```',
  '```', 'Make this SEO-ready', '```',
].join('\n');
const catalog = {
  '## Resources': '## Recursos',
  '[Tests]({1}) and {2}': '[Pruebas]({1}) y {2}',
  '| INP | {1} | {2} to {3} | {4} |': '| INP | {1} | {2} y {3} | {4} |',
  'Make this SEO-ready': 'Prepara la página para buscadores',
};
const spanish = render(source, catalog);

test('missing, unused and changed translations block publication of stale output', () => {
  assert.throws(() => render(source + '\nNew paragraph', catalog), /needs a translation/);
  assert.throws(() => render(source, {...catalog, obsolete: 'unused'}), /Unused translation/);
  assert.throws(() => check(source, catalog, spanish + 'x'), /stale/);
  const updated = {...catalog, '## Resources': '## Referencias'};
  assert.throws(() => check(source, updated, spanish), /stale/);
  assert.match(render(source, updated), /## Referencias/);
});

test('command, link, inline code and threshold changes reach the mirror together', () => {
  const update = source.replace('npx skills add', 'npx skills add --example')
    .replaceAll('docs/testing.md', 'docs/checks.md')
    .replace('`PerformanceObserver`', '`NewObserver`')
    .replaceAll('≤ 200ms', '≤ 201ms');
  assert.throws(() => check(update, catalog, spanish), /stale/);
  const output = render(update, catalog);
  for (const token of ['npx skills add --example', 'docs/checks.md', '`NewObserver`', '≤ 201ms']) {
    assert.ok(output.includes(token), token);
  }
  assert.doesNotMatch(output, /≤ 200ms/);
});

test('missing, reordered or invented values and damaged tables are rejected', () => {
  const key = '| INP | {1} | {2} to {3} | {4} |';
  for (const value of [
    '| INP | {1} | {2} y {3} | |',
    '| INP | {4} | {2} y {3} | {1} |',
    '| INP | {1} | {2} y {3} | {4} 900ms |',
    '| INP | {1} | {2} y {3} {4} |',
  ]) {
    assert.throws(() => render(source, {...catalog, [key]:value}), /inconsistent/);
  }
});

test('untranslated prompts, lost language links and incomplete fences are detected', () => {
  assert.throws(() => render(source.replace('Make this SEO-ready','New prompt'),catalog), /needs a translation/);
  assert.throws(() => render(source.replace('README.es.md','other.md'),catalog), /language selector/);
  assert.throws(() => render(source + '\n```bash',catalog), /code fences/);
});
