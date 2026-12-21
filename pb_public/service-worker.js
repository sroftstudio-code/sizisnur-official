/* Local-first shell cache only. Transaction sync still requires an authenticated API. */
const CACHE_NAME = 'sizisnur-shell-20261220-wa-receipt-queue-v1'
const SHELL = [
  './', './index.html', './manifest.webmanifest', './CHANGELOG.md', './changelog', './changelog/', './changelog/index.html', './changelog/changelog.css', './changelog/changelog.js', './coming-soon', './coming-soon/', './coming-soon/index.html', './coming-soon/coming-soon.css', './coming-soon/coming-soon.js', './css/style.css', './css/public-portal.css', './css/maintenance-page.css', './css/ui-enhancements.css', './css/password-strength.css', './css/notification-center.css', './css/message-center.css',
  './js/app.js', './js/domains/tenant-territories.js', './js/domains/transaction-calculator.js', './js/presentation/territory-forms.js', './js/domains/deposits/reconciliation-policy.js', './js/infrastructure/repositories/deposit-repository-v5.js', './js/application/deposits/sync-after-correction.js', './js/revision-v5.js', './js/features/notification-center.js', './js/features/message-center.js', './js/features/mustahik-whatsapp-handshake.js', './js/platform-admin.js', './js/site-contact.js', './js/public-portal.js', './js/prototype-settings.js', './js/whatsapp-magic-link.js', './js/authentication.js', './js/verification-simulation.js', './js/password-strength.js', './js/identity-validation.js', './js/public-intake.js', './js/site-pages.js', './js/error-pages.js', './js/ui-enhancements.js', './js/router.js', './js/qrcode.js', './js/qr-image.js', './js/jsqr.js',
  './assets/favicon.png', './assets/sizisnur-logo-mark.png', './assets/icon-192.png', './assets/icon-512.png',
  './assets/sizisnur-banner.avif', './assets/yayasan-annur.avif', './assets/masjid-annur.avif',
  './assets/sroftstudio.avif', './assets/sizisnur-brand.avif'
]
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('sizisnur-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  const requestUrl = new URL(request.url)
  // Portal and one-time verification tokens are kept out of the application-shell cache.
  if (requestUrl.searchParams.has('portal') || requestUrl.searchParams.has('wa_magic_token') || requestUrl.searchParams.has('mustahik_wa_token')) {
    event.respondWith(fetch(request).catch(() => Response.redirect(new URL('?error=offline', self.registration.scope).toString(), 302)))
    return
  }
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok && response.type === 'basic') {
      const copy = response.clone()
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
    }
    return response
  }).catch(() => request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
})
