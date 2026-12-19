/* Solstice service worker (sign-in edition).
   Caches ONLY the sign-in shell: page, config.js, auth.js, manifest, icons. Never caches lexicon, Today or any other content:
   content comes from Supabase (cross-origin, not touched here) after an approved sign-in and lives in memory only.
   Activating this worker deletes every older Solstice cache, including old caches that held data files. */
const VERSION = 'cc-public-2.2.0-35f2d2b6';
const SHELL = ['./', 'index.html', 'config.js', 'auth.js', 'manifest.webmanifest',
  'icons/favicon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('cc-') === 0 && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheable(url) {
  const p = url.pathname.replace(/^.*\//, '');
  return p === '' || SHELL.some((s) => s.replace(/^\.\//, '') === p || url.pathname.endsWith('/' + s));
}

// Network first (so sign-in code is always current), cached shell when offline. Anything else same-origin passes through uncached.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Map tiles (OpenStreetMap, USGS The National Map, OpenTopoMap) and every other cross-origin request are never intercepted or
  // cached here: the browser's normal HTTP cache follows each provider's own headers, and nothing is prefetched for offline use.
  if (url.origin !== self.location.origin) return;
  if (!cacheable(url) && req.mode !== 'navigate') return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await fetch(req, { cache: 'no-store' });
      if (res && res.ok && res.type === 'basic' && cacheable(url)) cache.put(req, res.clone());
      return res;
    } catch (e) {
      const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('index.html') : null);
      if (hit) return hit;
      throw e;
    }
  })());
});
