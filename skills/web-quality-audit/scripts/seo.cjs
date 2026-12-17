'use strict';

// Split the Link field outside quoted strings and angle brackets.
function headerLinks(value) {
  const links = [];
  let end = '', start = 0;
  for (let i=0; i<=value.length; i++) {
    const ch = value[i];
    if (end) {
      if (ch === '\\' && end === '"') i++;
      else if (ch === end) end = '';
    } else if (ch === '<' || ch === '"') end = ch === '<' ? '>' : '"';
    else if (ch === ',' || i === value.length) {
      const match = /^\s*<([^>]+)>(.*)$/.exec(value.slice(start,i));
      start = i+1;
      if (!match) continue;
      for (const [,name,quoted,token] of match[2].matchAll(/;\s*([^;=\s]+)\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^;\s]+))/g)) {
        if (name.toLowerCase() === 'rel' && /(?:^|\s)canonical(?:\s|$)/i.test(quoted || token || '')) {
          links.push(match[1]);
          break;
        }
      }
    }
  }
  return links;
}

function resolve(value, base) {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value,base);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch { return null; }
}

async function seo(page, response, expected) {
  const current = page.url().split('#')[0];
  const dom = await page.evaluate(()=>{
    const selector = 'link[rel~="canonical" i]';
    const entities = new Set();
    let duplicates = 0, invalid = 0;
    for (const el of document.querySelectorAll('script[type="application/ld+json" i]')) {
      let root;
      try { root = JSON.parse(el.textContent); } catch { invalid++; continue; }
      const stack = [root];
      while (stack.length) {
        const node = stack.pop();
        if (!node || typeof node !== 'object') continue;
        for (const [k,v] of Object.entries(node)) if (k !== '@context' && typeof v === 'object') stack.push(v);
        if (typeof node['@id'] !== 'string' || !node['@id'].trim()) continue;
        const types = [node['@type']].flat().filter(t=>typeof t === 'string').sort();
        if (!types.length) continue;
        let id;
        try { id = new URL(node['@id'],document.baseURI).href; } catch { continue; }
        const key = JSON.stringify([types,id]);
        if (entities.has(key)) duplicates++;
        entities.add(key);
      }
    }
    return {base:document.baseURI,head:[...document.head.querySelectorAll(selector)].map(e=>e.getAttribute('href')),
      body:document.body?.querySelectorAll(selector).length || 0,duplicates,invalid};
  });
  const targets = new Map();
  function declare(source,href,base) {
    const url = resolve(href,base);
    if (!url) return {source,target:'invalid'};
    if (!targets.has(url)) targets.set(url,url===current?'self':'other-'+(targets.size+1));
    return {source,target:targets.get(url)};
  }
  const declarations = [
    ...dom.head.map(href=>declare('head',href,dom.base)),
    ...headerLinks(response?.headers().link || '').map(href=>declare('http',href,response.url()))
  ];
  const valid = targets.size === 1 && !declarations.some(d=>d.target==='invalid');
  const goal = expected==='self' ? current : resolve(expected,current);
  return {canonicalCount:declarations.length,bodyCanonicals:dom.body,declarations,
    selfCanonical:valid && targets.has(current),canonicalConflict:targets.size>1,
    canonicalMatch:!expected?'not-applicable':valid && targets.has(goal) && !dom.body?'pass':'fail',
    duplicateEntityCandidates:dom.duplicates,invalidJsonLd:dom.invalid};
}

// Inspect only pages explicitly supplied by the caller. Never follow discovered links.
async function alternates(pages) {
  if (pages.length<2) throw Error('Provide at least two open pages');
  const issues = new Set(), rows = [];
  for (const {page,response,lang} of pages) {
    if (!response || !response.ok() || response.url()!==page.url().split('#')[0]) issues.add('response');
    if (response?.request().redirectedFrom()) issues.add('redirect');
    const {links,robots} = await page.evaluate(()=>({
      links:[...document.head.querySelectorAll('link[rel~="alternate" i][hreflang]')]
        .map(el=>[el.hreflang.toLowerCase(),el.getAttribute('href')]),
      robots:[...document.head.querySelectorAll('meta[name="robots" i],meta[name="googlebot" i]')].map(e=>e.content)
    }));
    if (robots.concat(response?.headers()['x-robots-tag']||'').some(s=>/\b(?:noindex|none)\b/i.test(s))) issues.add('noindex');
    rows.push({links,lang:lang.toLowerCase(),url:page.url().split('#')[0]});
  }
  for (const row of rows) for (const target of rows) {
    const matches = row.links.filter(([lang])=>lang===target.lang);
    if (matches.length!==1 || resolve(matches[0][1])!==target.url) issues.add(row===target?'self':'return');
  }
  return [...issues];
}

module.exports = {seo,alternates};
