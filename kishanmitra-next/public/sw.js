const CACHE_NAME = 'krishimitra-shell-v6';
const APP_SHELL = [
  '/',
  '/offline',
  '/detect',
  '/dashboard',
  '/decision',
  '/weather',
  '/mandi',
  '/crop-calendar',
  '/farm-economics',
  '/farmer-support',
  '/chatbot',
  '/manifest.json',
  '/branding/logo-transparent.png',
  '/branding/logo-icon.png',
  '/branding/logo-on-dark.png',
  '/branding/icon-192.png',
];

function shouldBypassCache(url) {
  if (url.origin !== self.location.origin) return true;
  if (url.pathname.startsWith('/api/')) return true;
  if (/\/(health|classes|thresholds|validate-leaf|predict)(\/|$)/i.test(url.pathname)) return true;
  if (url.hostname.endsWith('onrender.com') || url.hostname.endsWith('data.gov.in')) return true;
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(
            (k) =>
              k !== CACHE_NAME &&
              !k.startsWith('krishimitra-offline-ai') &&
              !k.startsWith('krishimitra-tflite')
          )
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (shouldBypassCache(url)) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
          return res;
        })
        .catch(async () => (await caches.match(event.request)) || (await caches.match('/offline')))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
          }
          return res;
        })
    )
  );
});
