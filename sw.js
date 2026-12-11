// ARABCAPS offline cache. Bump VERSION to force clients to refresh the cached libraries.
const VERSION = 'arabcaps-v2';
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js'
];
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.add(new Request('./', { cache: 'reload' })).catch(() => {});
    await c.add(new Request('./index.html', { cache: 'reload' })).catch(() => {});
    for (const f of ['./manifest.json']) { await c.add(new Request(f, { cache: 'reload' })).catch(() => {}); }
    await Promise.all(LIBS.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {}))));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const isLib = LIBS.includes(req.url);
  const isFont = FONTS.includes(url.hostname);
  if (url.origin === self.location.origin) {
    // page: network first (so uploads show up), cache fallback when offline
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      try {
        const r = await fetch(req);
        if (r && r.ok) c.put(req, r.clone());
        return r;
      } catch (err) {
        return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? (await c.match('./index.html')) || (await c.match('./')) : undefined) || Response.error();
      }
    })());
  } else if (isLib || isFont) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = await c.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }
      catch (err) { return Response.error(); }
    })());
  }
});
