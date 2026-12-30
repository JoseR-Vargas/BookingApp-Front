// Service worker of the panel (spec 37) and, since spec 50, of the client app of each business too: both are
// registered from the same file. It does ONE thing: when the person opens the panel with no connection
// it shows `offline.html` instead of the browser's error page. It is also what makes the app installable.
//
// It keeps NOTHING else: no API answer, no booking, no client, no page of the panel. A phone that is lost or
// shared never holds the data of a business, and an old version of the panel can never stay behind.
const OFFLINE_CACHE = 'offline-v1';
const OFFLINE_PAGE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(OFFLINE_CACHE).then((cache) => cache.addAll([OFFLINE_PAGE])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== OFFLINE_CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Only the opening of a page of the panel; everything else goes to the network as if there were no worker.
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  if (new URL(request.url).pathname.startsWith('/api/')) return;
  event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_PAGE)));
});
