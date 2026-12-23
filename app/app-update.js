/* KRIVÉ update check.
   An installed web app that is only resumed from the background never reloads, so it can keep running an old
   version for days. This script asks the server for the current page when the app is opened or resumed, compares
   the script and stylesheet files it lists with the ones this page is running, and if any are new it offers an
   "Update" button. If the app has been in the background for a long time it just updates itself.
   It also recovers once from a stale page that points at a file that no longer exists. */
(function () {
  'use strict'
  if (!window.fetch || !window.DOMParser) return
  var STALE_MS = 30 * 60 * 1000     // away this long -> update without asking
  var EVERY_MS = 10 * 60 * 1000     // while the app is open
  var MIN_GAP = 60 * 1000           // never check more often than this
  var hiddenAt = 0, lastCheck = 0, shown = false, busy = false

  function files(doc) {
    var out = {}
    var list = doc.querySelectorAll('script[src],link[href]')
    for (var i = 0; i < list.length; i++) {
      var u = list[i].getAttribute('src') || list[i].getAttribute('href') || ''
      var k = u.indexOf('/_next/static/')
      if (k >= 0 && /\.(js|css)$/.test(u)) out[u.slice(k)] = 1
    }
    return out
  }

  // The page loader deletes script tags once they have run, so the DOM is not a record of what is running.
  // The browser's own list of loaded files is. Keep a running union of both.
  var loaded = {}
  try { if (performance.setResourceTimingBufferSize) performance.setResourceTimingBufferSize(1500) } catch (e) {}
  function snap() {
    var k
    try {
      var rs = performance.getEntriesByType('resource')
      for (var i = 0; i < rs.length; i++) {
        k = rs[i].name.indexOf('/_next/static/')
        if (k >= 0 && /\.(js|css)(\?|$)/.test(rs[i].name)) loaded[rs[i].name.slice(k).replace(/\?.*$/, '')] = 1
      }
    } catch (e) {}
    var d = files(document)
    for (k in d) loaded[k] = 1
    return loaded
  }
  document.addEventListener('DOMContentLoaded', snap)
  window.addEventListener('load', snap)
  snap()

  function reload() {
    try { sessionStorage.removeItem('krive-reload-once') } catch (e) {}
    location.reload()
  }

  function toast() {
    if (shown || document.getElementById('krive-update')) return
    shown = true
    var d = document.createElement('div')
    d.id = 'krive-update'
    d.setAttribute('role', 'status')
    d.setAttribute('aria-live', 'polite')
    d.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(112px + env(safe-area-inset-bottom));max-width:488px;margin:0 auto;z-index:2147482000;display:flex;align-items:center;gap:8px;padding:8px 8px 8px 16px;border-radius:9999px;background:#343434;color:#fff;font:600 14px/20px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.28)'
    var t = document.createElement('span')
    t.style.flex = '1'
    t.textContent = 'A new version is ready'
    var b = document.createElement('button')
    b.type = 'button'
    b.textContent = 'Update'
    b.style.cssText = 'min-height:48px;padding:0 24px;border:0;border-radius:9999px;background:rgb(var(--kad,201 110 137));color:#fff;font:inherit;cursor:pointer'
    b.addEventListener('click', reload)
    var x = document.createElement('button')
    x.type = 'button'
    x.setAttribute('aria-label', 'Later')
    x.textContent = '\u00d7'
    x.style.cssText = 'min-width:48px;min-height:48px;border:0;border-radius:9999px;background:transparent;color:#fff;font-size:22px;cursor:pointer'
    x.addEventListener('click', function () { d.remove() })
    d.appendChild(t); d.appendChild(b); d.appendChild(x)
    document.body.appendChild(d)
  }

  function check(force) {
    var now = Date.now()
    if (busy || (!force && now - lastCheck < MIN_GAP)) return
    if (navigator.onLine === false) return
    busy = true; lastCheck = now
    var away = hiddenAt ? now - hiddenAt : 0
    // The query string makes the service worker go straight to the network (see sw.js).
    fetch(location.pathname + '?__krive_check=1', { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : '' })
      .then(function (html) {
        if (!html) return
        var fresh = files(new DOMParser().parseFromString(html, 'text/html'))
        var mine = snap()
        var fk = Object.keys(fresh)
        if (!fk.length) return
        for (var i = 0; i < fk.length; i++) {
          if (!mine[fk[i]]) {
            if (away >= STALE_MS) reload(); else toast()
            return
          }
        }
      })
      .catch(function () {})
      .then(function () { busy = false })
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return }
    check(false)
    hiddenAt = 0
  })
  window.addEventListener('online', function () { check(false) })
  window.addEventListener('pageshow', function (e) { if (e.persisted) check(false) })
  setInterval(function () { if (document.visibilityState === 'visible') check(false) }, EVERY_MS)
  setTimeout(function () { check(true) }, 3000)

  // A stale page can ask for a script that was deleted by a newer deploy: reload once to get the new page.
  window.addEventListener('error', function (e) {
    var t = e && e.target
    if (t && t.tagName === 'SCRIPT' && /\/_next\/static\//.test(t.src || '')) {
      try { if (sessionStorage.getItem('krive-reload-once')) return; sessionStorage.setItem('krive-reload-once', '1') } catch (x) { return }
      location.reload()
    }
  }, true)
})()
