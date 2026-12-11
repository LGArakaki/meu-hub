const CACHE_NAME = 'meu-hub-v38';
const CDN_CACHE = 'meu-hub-cdn-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './styles.css?v=321',
  './calculations.js',
  './storage.js',
  './backup.js',
  './dashboard.js',
  './ponto.js',
  './financas.js',
  './documentos.js',
  './documentos.js?v=38',
  './app.js',
  './manifest.json',
  './icon.svg'
];
const CDN_ORIGINS = [
  'https://cdn.tailwindcss.com/',
  'https://cdn.jsdelivr.net/',
  'https://unpkg.com/'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== CDN_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (CDN_ORIGINS.some((origin) => event.request.url.startsWith(origin))) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CDN_CACHE).then((c) => c.put(event.request, copy));
        }
        return res;
      }))
    );
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      })
  );
});
