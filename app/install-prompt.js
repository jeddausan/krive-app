/* KRIVÉ install button for Android browsers.
   Shows a floating "Install app" button on every page until the app is installed. It disappears when the page is
   running as the installed app (or inside the packaged Android app), or once the browser reports the install.
   If the browser offers its install prompt the button opens it; otherwise it shows the menu steps. */
(function () {
  'use strict'
  var UA = navigator.userAgent || ''
  if (!/Android/i.test(UA)) return                         // iPhone, desktop: nothing to show
  if (window.Capacitor || /; wv\)/.test(UA)) return        // packaged Android app / embedded web view

  var KEY = 'krive-installed-v1'
  var deferred = null, btn = null, sheet = null, checked = false

  function standalone() {
    try {
      return (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: minimal-ui)').matches)) ||
        navigator.standalone === true || /[?&]source=pwa/.test(location.search) || document.referrer.indexOf('android-app://') === 0
    } catch (e) { return false }
  }
  function flagged() { try { return localStorage.getItem(KEY) === '1' } catch (e) { return false } }
  function setFlag(v) { try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY) } catch (e) {} }

  function remove() {
    if (btn && btn.parentNode) btn.parentNode.removeChild(btn)
    if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet)
    btn = sheet = null
  }

  function closeSheet() { if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet); sheet = null }

  function openSheet() {
    if (sheet) return
    sheet = document.createElement('div')
    sheet.setAttribute('role', 'dialog')
    sheet.setAttribute('aria-modal', 'true')
    sheet.setAttribute('aria-label', 'Install KRIVÉ')
    sheet.style.cssText = 'position:fixed;inset:0;z-index:2147482500;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.45)'
    sheet.innerHTML =
      '<div style="width:100%;max-width:520px;background:#FAF8F4;color:#343434;border-radius:24px 24px 0 0;padding:24px 16px calc(24px + env(safe-area-inset-bottom));font:500 15px/22px system-ui,-apple-system,Roboto,sans-serif">' +
      '<h2 style="margin:0 0 8px;font:700 20px/28px system-ui,-apple-system,Roboto,sans-serif">Install KRIVÉ</h2>' +
      '<p style="margin:0 0 16px;color:#6f6a68">Add KRIVÉ to your home screen so it opens like an app, full screen, and updates itself.</p>' +
      '<ol style="margin:0 0 24px;padding-left:24px;list-style:decimal">' +
      '<li style="margin-bottom:8px">Open your browser menu (<b>⋮</b> or <b>≡</b>).</li>' +
      '<li style="margin-bottom:8px">Tap <b>Install app</b> or <b>Add to Home screen</b>.</li>' +
      '<li>Tap <b>Install</b>, then open KRIVÉ from your home screen.</li></ol>' +
      '<button type="button" data-close style="width:100%;min-height:48px;border:0;border-radius:9999px;background:rgb(var(--kad,201 110 137));color:#fff;font:700 16px system-ui,-apple-system,Roboto,sans-serif;cursor:pointer">Got it</button></div>'
    sheet.addEventListener('click', function (e) { if (e.target === sheet || (e.target && e.target.hasAttribute && e.target.hasAttribute('data-close'))) closeSheet() })
    document.documentElement.appendChild(sheet)
    var c = sheet.querySelector('[data-close]'); if (c && c.focus) c.focus()
  }

  function onTap() {
    if (deferred) {
      var d = deferred
      deferred = null
      try {
        d.prompt()
        if (d.userChoice && d.userChoice.then) d.userChoice.then(function (r) {
          if (r && r.outcome === 'accepted') { setFlag(true); remove() }
        })
      } catch (e) { openSheet() }
      return
    }
    openSheet()
  }

  function show() {
    if (btn || standalone()) return
    btn = document.createElement('button')
    btn.type = 'button'
    btn.id = 'krive-install'
    btn.setAttribute('aria-label', 'Install KRIVÉ app')
    btn.style.cssText = 'position:fixed;left:16px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:2147481000;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;border:0;border-radius:9999px;background:rgb(var(--kad,201 110 137));color:#fff;font:700 14px/20px system-ui,-apple-system,Roboto,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;-webkit-tap-highlight-color:transparent'
    btn.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M5 20h14"/></svg><span>Install app</span>'
    btn.addEventListener('click', onTap)
    document.documentElement.appendChild(btn)
  }

  // The browser says the app is installed -> never show it again on this phone.
  window.addEventListener('appinstalled', function () { deferred = null; setFlag(true); remove() })
  // Keep the browser's own prompt for our button instead of letting it show a mini bar.
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault()
    deferred = e
    // If the browser offers installation, the app is not installed (it may have been removed since).
    setFlag(false)
    if (checked) show()
  })

  function decide() {
    checked = true
    if (standalone()) { setFlag(true); return }
    var gi = navigator.getInstalledRelatedApps
    if (typeof gi === 'function') {
      gi.call(navigator).then(function (apps) {
        if (apps && apps.length) { setFlag(true); return }
        setFlag(false); show()
      }, function () { if (!flagged()) show() })
    } else if (!flagged()) show()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decide)
  else decide()
})()
