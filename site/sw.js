/**
 * Keeps one copy of the page for use without a connection. The network always comes first,
 * so a corrected link reaches the reader as soon as they are online.
 * The build fills in the version and the file list.
 */
const CACHE = 'signout-everywhere-__VERSION__';
const FILES = ['__FILES__'];

const worker = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));

worker.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => worker.skipWaiting()),
  );
});

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('signout-everywhere-') && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => worker.clients.claim()),
  );
});

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(request).catch(async () => {
      const saved = await caches.match(request, { ignoreSearch: true });
      return saved ?? Response.error();
    }),
  );
});
