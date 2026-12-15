// KRIVÉ offline service worker.
// Pages: network first, but fall back to the cache if the network is slow (3s) or offline.
// Static assets: cache first. Food photos: cache first in their own cache.
const CACHE = 'krives-v2'
const IMG = 'krives-img-v1'
const KEEP = [CACHE, IMG]
const BASE = '/krive-app/app/'
const CORE = ['', 'food/search/', 'cravings/', 'meal-plans/', 'more/']

async function precache() {
  const cache = await caches.open(CACHE)
  const assets = new Set()
  await Promise.all(CORE.map(async (p) => {
    try {
      const res = await fetch(BASE + p)
      if (!res.ok) return
      const copy = res.clone()
      const html = await res.text()
      await cache.put(BASE + p, copy)
      for (const m of html.matchAll(/\/krive-app\/app\/_next\/static\/[^"'\\\s)]+\.(?:js|css)/g)) assets.add(m[0])
    } catch (e) { /* offline: skip */ }
  }))
  await Promise.all([...assets].map(async (u) => {
    try { if (!(await cache.match(u))) await cache.add(u) } catch (e) { /* ignore */ }
  }))
}

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(precache().catch(() => {}))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Food photos: cache first, so repeat visits are instant.
  if (url.hostname === 'images.unsplash.com') {
    e.respondWith(
      caches.open(IMG).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
        c.put(req, res.clone()).catch(() => {})
        return res
      })))
    )
    return
  }

  // Only handle our own files; let external APIs go straight to the network
  if (url.origin !== self.location.origin) return

  const isStatic = url.pathname.includes('/_next/static/') || /\.(png|jpg|svg|webp|woff2?|ico)$/.test(url.pathname)
  if (isStatic) {
    e.respondWith(
      caches.open(CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) c.put(req, res.clone()).catch(() => {})
        return res
      })))
    )
    return
  }

  // Pages and data: network first, but don't make the user wait more than 3s if we have a copy.
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const net = fetch(req).then((res) => {
      if (res.ok) cache.put(req, res.clone()).catch(() => {})
      return res
    })
    net.catch(() => {})
    try {
      return await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3000))])
    } catch (err) {
      const hit = (await cache.match(req)) || (req.mode === 'navigate' ? await cache.match(self.registration.scope) : null)
      if (hit) return hit
      return net.catch(() => Response.error())
    }
  })())
})
