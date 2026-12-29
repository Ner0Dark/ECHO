// Cache apenas do aplicativo. Nunca armazena /api, sessões ou mídia externa.
const version = 'echo-shell-v2';
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  const response = await fetch('/index.html', { cache: 'reload' });
  if (!response.ok) throw new Error('Falha ao carregar Echo');
  const html = await response.clone().text();
  const files = [...html.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)].map(m => m[1]);
  await cache.addAll([...files, '/icon-192.png', '/icon-512.png', '/manifest.webmanifest']);
  await cache.put('/index.html', response);
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('echo-shell-') && name !== version) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(version);
      try {
        const response = await fetch(req);
        if (!response.ok) throw new Error('offline');
        if (response.headers.get('content-type')?.includes('text/html')) await cache.put('/index.html',response.clone());
        return response;
      } catch { return cache.match('/index.html'); }
    })());
  } else if (url.pathname.startsWith('/assets/') || /^\/(icon-\d+.png|manifest.webmanifest)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(version);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) await cache.put(req,res.clone());
      return res;
    })());
  }
});
