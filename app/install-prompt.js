/* KRIVÉ download button for Android browsers.
   Shows a floating "Download app" button on every page that downloads the real Android app (the APK on the newest
   release). It is hidden inside the packaged app and when the page already runs as an installed web app. */
(function () {
  'use strict'
  var UA = navigator.userAgent || ''
  if (!/Android/i.test(UA)) return                         // iPhone, desktop: nothing to show
  if (window.Capacitor || /; wv\)/.test(UA)) return        // packaged Android app / embedded web view

  // Same address as APK_URL in lib/app-update.ts.
  var APK = 'https://github.com/jeddausan/krive-app/releases/latest/download/KRIVE.apk'

  function standalone() {
    try {
      return (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: minimal-ui)').matches)) ||
        /[?&]source=pwa/.test(location.search) || document.referrer.indexOf('android-app://') === 0
    } catch (e) { return false }
  }

  function show() {
    if (document.getElementById('krive-install') || standalone()) return
    var a = document.createElement('a')
    a.id = 'krive-install'
    a.href = APK
    a.setAttribute('aria-label', 'Download the KRIVÉ app')
    a.style.cssText = 'position:fixed;left:16px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:2147481000;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;border-radius:9999px;background:rgb(var(--kad,201 110 137));color:#fff;font:700 14px/20px system-ui,-apple-system,Roboto,sans-serif;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.25);-webkit-tap-highlight-color:transparent'
    a.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M5 20h14"/></svg><span>Download app</span>'
    document.documentElement.appendChild(a)
  }

  // Stop the browser offering to add the website as well, so there is only one offer.
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault() })

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show)
  else show()
})()
