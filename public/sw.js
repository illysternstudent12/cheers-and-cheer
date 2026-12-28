/*
 * Offline support. Pages come from the network first, so a new version shows
 * up at once; hashed files never change, so they come from the cache.
 * API answers and map tiles are never stored here.
 */
const CACHE = 'cheers-v3'
const HOME = new URL('./', self.location).href

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(HOME)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  const ours = url.origin === location.origin
  if (ours && url.pathname.includes('/api/')) return
  // The demo is a separate app that happens to live next door.
  if (ours && /^\/demo(\/|$)/.test(url.pathname)) return

  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then((r) => {
          if (r.ok) {
            const copy = r.clone()
            e.waitUntil(caches.open(CACHE).then((c) => c.put(HOME, copy)))
          }
          return r
        })
        .catch(() => caches.match(HOME).then((r) => r || Response.error())),
    )
    return
  }
  const fixed = (ours && url.pathname.includes('/assets/')) || /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)
  if (!fixed) return
  e.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((r) => {
          // While a new version rolls out, a missing file can answer with the home page: never keep that.
          if (r.ok && !(ours && (r.headers.get('content-type') || '').includes('text/html'))) {
            const copy = r.clone()
            e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)))
          }
          return r
        }),
    ),
  )
})
