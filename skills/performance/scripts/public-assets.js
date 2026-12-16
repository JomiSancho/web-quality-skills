// Example for an app that owns this prefix. Generate paths and version at build time.
const prefix = 'catalog-public-';
const current = prefix + 'v2';
const assets = new Set(['/assets/catalog.4fc018ae.js', '/assets/main.4fc018ae.css']);

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== current)
    .map(key => caches.delete(key)))));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      !assets.has(url.pathname) || url.search || request.mode === 'navigate' ||
      request.headers.has('authorization') || request.headers.has('range')) return;
  event.respondWith(publicAsset(request));
});

async function publicAsset(request) {
  // Only for public, content-addressed assets. Never send cookies or referrers.
  const key = new Request(request.url, {credentials: 'omit', referrerPolicy: 'no-referrer'});
  const cache = await caches.open(current).catch(() => null);
  const hit = await cache?.match(key).catch(() => null);
  if (hit) return hit;

  // Bypass the HTTP cache too. A server may set a long max-age on a transient 404.
  const response = await fetch(key, {cache: 'no-store'});
  const directives = (response.headers.get('cache-control') || '').toLowerCase()
    .split(',').map(d => d.trim().split('=')[0].trim());
  const type = (response.headers.get('content-type') || '').split(';')[0].trim();
  const expectedType = key.url.endsWith('.css') ? type === 'text/css'
    : ['text/javascript', 'application/javascript'].includes(type);
  if (cache && response.status === 200 && expectedType && !response.redirected &&
      !response.headers.has('vary') && directives.includes('public') &&
      directives.includes('immutable') &&
      !directives.some(d => ['private', 'no-store', 'no-cache'].includes(d))) {
    // A storage failure must not discard a good network response.
    await cache.put(key, response.clone()).catch(() => {});
  }
  return response;
}
