/* KRIVÉ launch splash: shared-element transition.
   The logo and name appear centred; the logo then flies into its place in the
   page header (the same <img>, moved with the Web Animations API) while the
   cream screen fades away. Runs once per app launch (tab session), never blocks
   the app, and falls back to a plain fade where there is no header logo or
   the visitor prefers reduced motion. */
(function () {
  'use strict'
  var KEY = 'krive-splash-v1'
  try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1') } catch (e) { return }
  if (!window.Element || !Element.prototype.animate) return

  var root = document.documentElement
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches
  // Folder this script is served from: /krive-app/app/ on the website, / inside the Android app.
  var BASE = '/'
  try { BASE = new URL('.', document.currentScript.src).pathname } catch (e) {}
  var LOGO = BASE + 'logo-mark.png'

  var css =
    '#ks{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
    'gap:16px;color:#343434;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;' +
    'padding:env(safe-area-inset-top) 24px env(safe-area-inset-bottom);touch-action:manipulation}' +
    '#ks .ks-logo{width:112px;height:auto;display:block;will-change:transform,opacity;transform-origin:0 0}' +
    '#ks .ks-name{font-size:26px;font-weight:800;letter-spacing:.28em;margin-right:-.28em;line-height:1;will-change:transform,opacity}' +
    '#ks .ks-tag{font-size:13px;line-height:20px;color:#6f6a68;text-align:center;max-width:260px;will-change:opacity}' +
    '#ks .ks-bg{position:absolute;inset:0;background:#FAF8F4;z-index:-1}'
  var style = document.createElement('style')
  style.textContent = css
  root.appendChild(style)

  var el = document.createElement('div')
  el.id = 'ks'
  el.setAttribute('role', 'img')
  el.setAttribute('aria-label', 'KRIVÉ')
  el.innerHTML =
    '<div class="ks-bg"></div>' +
    '<img class="ks-logo" alt="" width="234" height="224" src="' + LOGO + '" decoding="async">' +
    '<div class="ks-name" aria-hidden="true">KRIVÉ</div>' +
    '<div class="ks-tag" aria-hidden="true">Eat well, crave happy, care together.</div>'
  root.appendChild(el)

  var logo = el.querySelector('.ks-logo')
  var nameEl = el.querySelector('.ks-name')
  var tag = el.querySelector('.ks-tag')
  var bg = el.querySelector('.ks-bg')
  var done = false
  var target = null
  var EASE_OUT = 'cubic-bezier(.16,1,.3,1)'

  function finish() {
    if (done) return
    done = true
    if (target) { target.style.visibility = ''; target.style.opacity = '' }
    if (el.parentNode) el.parentNode.removeChild(el)
    if (style.parentNode) style.parentNode.removeChild(style)
  }

  // Hard stop: the splash must never trap the app.
  var failsafe = setTimeout(finish, 3500)
  el.addEventListener('click', function () { clearTimeout(failsafe); finish() })

  function findTarget() {
    var list = document.querySelectorAll('img[src*="logo-mark"]')
    for (var i = 0; i < list.length; i++) {
      var im = list[i]
      if (im.closest && im.closest('#ks')) continue
      var r = im.getBoundingClientRect()
      if (r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth) return im
    }
    return null
  }

  function fade(ms) {
    var a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' })
    a.onfinish = finish
  }

  function fly() {
    if (done) return
    target = findTarget()
    if (!target || reduce) { fade(reduce ? 200 : 320); return }
    var from = logo.getBoundingClientRect()
    var to = target.getBoundingClientRect()
    // Hide the real logo until the flying copy lands on it.
    target.style.visibility = 'hidden'
    // Flying element: scale and move from its centred box to the header box.
    var sx = to.width / from.width
    var sy = to.height / from.height
    var dx = to.left - from.left
    var dy = to.top - from.top
    var D = 640
    var move = logo.animate(
      [{ transform: 'translate(0,0) scale(1,1)' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')' }],
      { duration: D, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'forwards' })
    nameEl.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-6px)' }], { duration: 260, easing: 'ease-out', fill: 'forwards' })
    tag.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' })
    // The cream screen lets go slightly after the logo starts moving, so the app is revealed under it.
    bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 160, easing: 'ease-out', fill: 'forwards' })
    move.onfinish = function () {
      if (target) target.style.visibility = ''
      // Real logo is now visible exactly under the copy; remove the overlay.
      finish()
    }
  }

  function start() {
    if (done) return
    if (reduce) { setTimeout(fly, 500); return }
    logo.animate(
      [{ opacity: 0, transform: 'scale(.82)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 520, easing: EASE_OUT, fill: 'both' })
    nameEl.animate(
      [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 520, delay: 180, easing: EASE_OUT, fill: 'both' })
    tag.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, delay: 380, easing: 'ease-out', fill: 'both' })
    // Hold the brand moment, then hand over to the app.
    setTimeout(function () {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fly, { once: true })
      else fly()
    }, 1300)
  }

  if (logo.complete) start()
  else { logo.addEventListener('load', start, { once: true }); logo.addEventListener('error', start, { once: true }) }
})()
