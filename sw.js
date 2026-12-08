const cacheName = 'sovren-label-3';
const assets = ['./', './index.html', './app.css?v=3', './app.js?v=3', './qr.js',
  './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
const addresses = new Set(assets.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => event.waitUntil((async () => {
  const requests = assets.map(path => new Request(new URL(path, self.registration.scope), {
    cache: 'reload', credentials: 'same-origin', redirect: 'error'
  }));
  const cache = await caches.open(cacheName);
  await cache.addAll(requests);
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith('sovren-label-') && name !== cacheName)
    .map(name => caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.hash = '';
  if (request.mode === 'navigate' && (url.href === self.registration.scope ||
      url.href === new URL('./index.html', self.registration.scope).href)) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(new URL('./index.html', self.registration.scope)))
      .then(hit => hit || fetch(request)));
    return;
  }
  if (!addresses.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(cache => cache.match(url)).then(hit => hit || fetch(request)));
});
