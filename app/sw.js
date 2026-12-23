// KRIVÉ offline service worker.
// Pages: network first, but fall back to the cache if the network is slow (3s) or offline.
// Static assets: cache first. Food photos: cache first in their own cache.
const CACHE = 'krives-v2'
const IMG = 'krives-img-v1'
const DIGEST = 'krive-digest-v1'
const KEEP = [CACHE, IMG, DIGEST]
// Folder the service worker controls: /krive-app/app/ on the website.
const BASE = new URL(self.registration.scope).pathname
const DKEY = BASE + '__digest.json'
const CORE = ['', 'food/search/', 'cravings/', 'meal-plans/', 'more/', 'splash.js', 'app-update.js', 'install-prompt.js']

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
      for (const m of html.matchAll(new RegExp(BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '_next/static/[^"\'\\\\\\s)]+\\.(?:js|css)', 'g'))) assets.add(m[0])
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

  // The in-app update check asks for the live page and must never get a saved copy.
  if (url.searchParams.has('__krive_check')) return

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
    // no-cache = always revalidate with the server, so a new deploy shows up on the next visit (GitHub Pages sends max-age=600)
    const net = fetch(req, { cache: 'no-cache' }).then((res) => {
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

// ---- Weekly pregnancy digest notification (Periodic Background Sync, Android Chrome) ----
const D_STAGES = [[1, 6, "The very beginning"], [7, 9, "Organs begin to form"], [10, 12, "Fingers, toes and kidneys"], [13, 15, "Hair, faces and strong bones"], [16, 19, "Hearing and first flutters"], [20, 23, "Sleep, wake and a waxy coat"], [24, 27, "Lungs are developing"], [28, 31, "Third trimester begins"], [32, 34, "Getting ready"], [35, 37, "Nearly there"], [38, 42, "Ready to meet you"]]
const D_SIZES = {"4": ["poppy seed", "buto ng poppy"], "5": ["sesame seed", "linga"], "6": ["lentil", "lentehas"], "7": ["blueberry", "blueberry"], "8": ["raspberry", "raspberry"], "9": ["grape", "ubas"], "10": ["calamansi", "calamansi"], "11": ["fig", "igos"], "12": ["lime", "dayap"], "13": ["peach", "peach"], "14": ["lemon", "lemon"], "15": ["apple", "mansanas"], "16": ["avocado", "abokado"], "17": ["pear", "peras"], "18": ["sweet potato", "kamote"], "19": ["mango", "mangga"], "20": ["banana", "saging"], "21": ["carrot", "karot"], "22": ["papaya", "papaya"], "23": ["grapefruit", "suha"], "24": ["ear of corn", "mais"], "25": ["cauliflower", "cauliflower"], "26": ["head of lettuce", "letsugas"], "27": ["broccoli", "broccoli"], "28": ["eggplant", "talong"], "29": ["butternut squash", "kalabasa"], "30": ["cabbage", "repolyo"], "31": ["coconut", "buko"], "32": ["jicama", "singkamas"], "33": ["pineapple", "pinya"], "34": ["cantaloupe", "melon"], "35": ["honeydew melon", "honeydew"], "36": ["large papaya", "malaking papaya"], "37": ["winter melon", "kundol"], "38": ["leek bundle", "leeks"], "39": ["small pumpkin", "maliit na kalabasa"], "40": ["watermelon", "pakwan"]}

async function digestCheck() {
  try {
    if (self.Notification && Notification.permission !== 'granted') return
    const cache = await caches.open(DIGEST)
    const hit = await cache.match(DKEY)
    if (!hit) return
    const d = await hit.json()
    if (!d || !d.on || !d.lmp) return
    const days = Math.floor((Date.now() - new Date(d.lmp).getTime()) / 864e5)
    if (!(days >= 0)) return
    const week = Math.min(42, Math.floor(days / 7))
    if (week < 4 || d.notified === week) return
    const done = () => { d.notified = week; return cache.put(DKEY, new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } })) }
    if (Number(d.seen) === week) { await done(); return } // already read this week's digest in the app
    const st = D_STAGES.find((s) => week >= s[0] && week <= s[1])
    const sz = D_SIZES[Math.min(40, week)]
    const size = sz ? (d.fil ? sz[1] : sz[0]) : ''
    const body = (st ? st[2] + '. ' : '') + (size ? (d.fil ? 'Kasinglaki ng ' + size + '. ' : 'Baby is about the size of ' + (/^[aeiou]/i.test(size) ? 'an ' : 'a ') + size + '. ') : '') + 'Tap to read this week\u2019s tips.'
    await self.registration.showNotification('KRIV\u00c9 \u00b7 ' + (d.fil ? 'Linggo ' : 'Week ') + week + ' digest', {
      body, tag: 'krive-digest', icon: BASE + 'logo-mark.png', badge: BASE + 'logo-mark.png', data: { url: BASE },
    })
    await done() // only mark the week as notified once the notification was actually shown
  } catch (e) { /* ignore */ }
}

self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'krive-digest') e.waitUntil(digestCheck())
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = (e.notification.data && e.notification.data.url) || BASE
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.indexOf(BASE) !== -1 && 'focus' in c) return c.focus() }
    return self.clients.openWindow(url)
  }))
})
