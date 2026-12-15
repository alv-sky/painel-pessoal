/*
 * Makes the panel installable and keeps its hashed asset files so they open fast.
 * Pages and data always come from the computer (a page is never cached: when the session ends the server answers with
 * the sign-in page, and that must never replace the panel).
 */
const CACHE = 'painel-assets-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith('/assets/')) return
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((hit) =>
        hit || fetch(req).then((res) => {
          if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) cache.put(req, res.clone())
          return res
        }),
      ),
    ),
  )
})
