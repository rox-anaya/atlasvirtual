const CACHE_NAME = 'atlas-virtual-v10';
const urlsToCache = [
  '/',
  '/index.html',
  '/apply.html',
  '/manifest.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
  );
  self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);

  // Never cache API calls, admin routes, or mutations
  if (
    req.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/admin')
  ) {
    event.respondWith(fetch(req));
    return;
  }

  const isHtml = req.mode === 'navigate' || url.pathname.endsWith('.html');
  const isCodeAsset = url.pathname.endsWith('.css') || url.pathname.endsWith('.js');

  // Network-first for HTML, CSS, and JS so deploys apply immediately
  if (isHtml || isCodeAsset) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || (isHtml ? caches.match('/index.html') : null)))
    );
    return;
  }

  // Cache-first with network fallback for images/media/manifest
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});
