/*
 * SiZisNur error pages.
 * Presentation and navigation only: this module does not change authentication,
 * authorization rules, transaction data, or the local synchronization queue.
 */
(function () {
  'use strict'

  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing')

  const PAGE = 'error-page'
  const definitions = Object.freeze({
    '400': {
      code: '400', label: 'HTTP 400', eyebrow: 'PERMINTAAN TIDAK VALID',
      title: 'Permintaan belum dapat diproses',
      description: 'Informasi yang dikirim belum dapat dipahami oleh sistem. Periksa kembali data atau tautan yang digunakan, lalu coba lagi.',
      note: 'Tidak ada perubahan data yang dilakukan oleh halaman ini.',
      icon: 'request', primary: { label: 'Kembali', action: 'back' }, secondary: { label: 'Ke beranda', action: 'home' },
    },
    '401': {
      code: '401', label: 'HTTP 401', eyebrow: 'AUTENTIKASI DIPERLUKAN',
      title: 'Silakan masuk kembali',
      description: 'Sesi Anda belum aktif atau sudah berakhir. Masuk kembali untuk melanjutkan ke layanan SiZisNur.',
      note: 'Setelah masuk, Anda akan diarahkan kembali ke ruang aplikasi yang tersedia.',
      icon: 'lock', primary: { label: 'Masuk kembali', action: 'login' }, secondary: { label: 'Ke beranda', action: 'home' },
    },
    '403': {
      code: '403', label: 'HTTP 403', eyebrow: 'AKSES DIBATASI',
      title: 'Anda belum memiliki akses',
      description: 'Akun yang digunakan tidak memiliki izin untuk membuka halaman atau layanan ini. Hak akses tetap mengikuti peran yang ditetapkan.',
      note: 'Coba gunakan akun dengan peran yang sesuai atau kembali ke halaman yang dapat Anda akses.',
      icon: 'shield', primary: { label: 'Kembali ke halaman aman', action: 'home' }, secondary: { label: 'Halaman sebelumnya', action: 'back' },
    },
    '404': {
      code: '404', label: 'HTTP 404', eyebrow: 'HALAMAN TIDAK DITEMUKAN',
      title: 'Sepertinya halaman ini tersesat',
      description: 'Tautan yang Anda buka mungkin sudah berubah, tidak tersedia, atau alamatnya salah.',
      note: 'Mari kembali ke halaman SiZisNur yang dapat dibuka.',
      icon: 'search', primary: { label: 'Kembali ke beranda', action: 'home' }, secondary: { label: 'Halaman sebelumnya', action: 'back' },
    },
    '429': {
      code: '429', label: 'HTTP 429', eyebrow: 'BATAS PERMINTAAN TERCAPAI',
      title: 'Terlalu banyak permintaan',
      description: 'Permintaan dilakukan terlalu cepat dalam rentang waktu tertentu. Beri jeda sebelum mencoba kembali agar layanan tetap stabil.',
      note: 'Jangan mengirim ulang transaksi atau formulir berulang kali.',
      icon: 'clock', primary: { label: 'Kembali', action: 'back' }, secondary: { label: 'Ke beranda', action: 'home' },
    },
    '500': {
      code: '500', label: 'HTTP 500', eyebrow: 'GANGGUAN INTERNAL',
      title: 'Terjadi kendala pada sistem',
      description: 'Sistem mengalami gangguan saat memproses halaman ini. Tim teknis perlu memeriksa penyebabnya.',
      note: 'Informasi teknis internal tidak ditampilkan di halaman ini.',
      icon: 'server', primary: { label: 'Coba lagi', action: 'retry' }, secondary: { label: 'Ke beranda', action: 'home' },
    },
    '503': {
      code: '503', label: 'HTTP 503', eyebrow: 'LAYANAN SEMENTARA TIDAK TERSEDIA',
      title: 'Layanan sedang beristirahat',
      description: 'Layanan yang dibutuhkan belum dapat dijangkau. Kondisi ini dapat terjadi saat pemeliharaan atau ketika layanan sedang sibuk.',
      note: 'Coba kembali beberapa saat lagi. Aktivitas lokal yang tersedia tetap mengikuti kemampuan prototype.',
      icon: 'maintenance', primary: { label: 'Coba lagi', action: 'retry' }, secondary: { label: 'Buka beranda', action: 'home' },
    },
    offline: {
      code: '—', label: 'OFFLINE', eyebrow: 'KONEKSI TERPUTUS',
      title: 'Tidak ada koneksi internet',
      description: 'Perangkat sedang tidak terhubung ke internet. Periksa Wi-Fi atau data seluler, kemudian coba sambungkan kembali.',
      note: 'Data yang belum tersimpan atau belum tersinkron mungkin masih perlu dikirim saat koneksi pulih.',
      icon: 'wifi', primary: { label: 'Coba sambungkan ulang', action: 'retry' }, secondary: { label: 'Buka beranda offline', action: 'home' },
    },
  })

  const iconMarkup = (name) => {
    const icons = {
      request: 'mdi:file-alert-outline',
      lock: 'mdi:lock-outline',
      shield: 'mdi:shield-check-outline',
      search: 'mdi:magnify',
      clock: 'mdi:clock-alert-outline',
      server: 'mdi:server-outline',
      maintenance: 'mdi:wrench-outline',
      wifi: 'mdi:wifi-off',
    }
    const icon = icons[name] || icons.server
    return `<iconify-icon icon="${icon}" data-fallback="●" aria-hidden="true" focusable="false"></iconify-icon>`
  }

  let activeError = null
  let lastSafePage = A.state.page && A.state.page !== PAGE ? A.state.page : 'landing'

  function normalizeCode(value) {
    const code = String(value ?? '500').trim().toLowerCase()
    if (['offline', 'no-connection', 'no_connection', 'noconnection', 'connection'].includes(code)) return 'offline'
    return Object.prototype.hasOwnProperty.call(definitions, code) ? code : '404'
  }

  function connectionMessage(recovered = false) {
    if (navigator.onLine === false) return 'Perangkat belum terhubung ke internet. Periksa jaringan Anda.'
    return recovered
      ? 'Koneksi internet terdeteksi kembali. Anda dapat mencoba memuat layanan.'
      : 'Perangkat terhubung ke internet. Bila layanan belum tersedia, coba muat ulang.'
  }

  function errorMarkup(code) {
    const item = definitions[code]
    const isOffline = code === 'offline'
    return `<div class="sn-error-page${isOffline ? ' is-offline' : ''}">
      <header class="sn-error-header">
        <a class="sn-error-brand" href="#beranda" data-error-action="home" aria-label="SiZisNur — kembali ke beranda">
          <img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur" width="44" height="44">
          <span><b>SiZis<span>Nur</span></b><small>Sistem Informasi Zakat, Infak &amp; Sedekah</small></span>
        </a>
        <span class="sn-error-header-note"><i></i> Pusat bantuan SiZisNur</span>
      </header>
      <main class="sn-error-main" aria-labelledby="sn-error-title">
        <div class="sn-error-art" aria-hidden="true">
          <div class="sn-error-orbit sn-error-orbit-a"></div><div class="sn-error-orbit sn-error-orbit-b"></div>
          <div class="sn-error-art-core"><div class="sn-error-icon">${iconMarkup(item.icon)}</div><strong>${item.code}</strong><span>${item.label}</span></div>
          <span class="sn-error-spark sn-error-spark-a"></span><span class="sn-error-spark sn-error-spark-b"></span><span class="sn-error-spark sn-error-spark-c"></span>
          <span class="sn-error-art-word">SiZisNur</span>
        </div>
        <section class="sn-error-copy">
          <span class="sn-error-eyebrow"><i></i>${item.eyebrow}</span>
          <h1 id="sn-error-title">${item.title}</h1>
          <p class="sn-error-description">${item.description}</p>
          <div class="sn-error-note">${iconMarkup(isOffline ? 'wifi' : 'request')}<span>${item.note}</span></div>
          ${isOffline ? `<p class="sn-error-connectivity" data-error-connection-status aria-live="polite">${connectionMessage()}</p>` : ''}
          <div class="sn-error-actions">
            <button type="button" class="sn-error-button primary" data-error-action="${item.primary.action}">${item.primary.label}<span aria-hidden="true">${item.primary.action === 'retry' ? '↻' : '→'}</span></button>
            <button type="button" class="sn-error-button secondary" data-error-action="${item.secondary.action}">${item.secondary.label}</button>
          </div>
          <p class="sn-error-footnote">Butuh bantuan? <a href="mailto:sizisnur.official@gmail.com">Hubungi dukungan SiZisNur</a></p>
        </section>
      </main>
      <footer class="sn-error-footer"><span>© 2026 SiZisNur · Prototype dalam pengembangan</span><span>Dirancang untuk layanan ZIS yang tertata dan amanah</span></footer>
    </div>`
  }

  function cleanErrorQuery() {
    try {
      if (!window.history?.replaceState || !window.location?.search) return
      const params = new URLSearchParams(window.location.search)
      if (!params.has('error')) return
      params.delete('error')
      const query = params.toString()
      const target = `${window.location.pathname || '/'}${query ? `?${query}` : ''}${window.location.hash || ''}`
      window.history.replaceState(window.history.state || null, '', target)
    } catch (_) {
      // URL cleanup is best-effort; it must never block navigation away from an error.
    }
  }

  function render() {
    if (A.state.page !== PAGE) return
    let theme = 'light'
    try { theme = window.localStorage?.getItem(A.THEMEKEY || 'sizisnur_theme') || 'light' } catch (_) {}
    document.body.classList.toggle('dark', theme === 'dark')
    const root = document.getElementById('app')
    if (root) root.innerHTML = errorMarkup(activeError || '404')
  }

  function show(status) {
    const code = normalizeCode(status)
    if (A.state.page !== PAGE) lastSafePage = A.state.page || 'landing'
    try { A.saveModalDrafts?.() } catch (_) { /* A draft save must not suppress the error screen. */ }
    activeError = code
    A.state.modal = null
    A.state.page = PAGE
    A.render()
    window.scrollTo?.(0, 0)
    return true
  }

  function goToSafeHome() {
    const user = A.user?.()
    const isPlatformSession = A.session?.scope === 'platform' || user?.scope === 'platform'
    let destination = isPlatformSession ? 'platform-admin' : (user ? 'dashboard' : 'landing')
    if (destination === 'dashboard' && A.can && !A.can('dashboard')) destination = 'landing'
    if (destination === 'platform-admin' && !isPlatformSession) destination = 'landing'
    A.state.page = destination
    A.state.modal = null
    activeError = null
    cleanErrorQuery()
    A.render()
    window.scrollTo?.(0, 0)
  }

  function goToPreviousSafePage() {
    const destination = lastSafePage && lastSafePage !== PAGE ? lastSafePage : 'landing'
    if (destination === 'login' && A.user?.()) return goToSafeHome()
    A.state.page = destination
    A.state.modal = null
    activeError = null
    cleanErrorQuery()
    A.render()
    window.scrollTo?.(0, 0)
  }

  function goToLogin() {
    // A 401 means the current authenticated context must be re-established.
    // Calling the existing logout hook also preserves its established shift-close behavior.
    if (A.user?.()) A.logout?.()
    A.state.page = 'login'
    A.state.modal = null
    activeError = null
    cleanErrorQuery()
    A.render()
    window.scrollTo?.(0, 0)
  }

  function handleAction(action) {
    if (action === 'home') return goToSafeHome()
    if (action === 'back') return goToPreviousSafePage()
    if (action === 'login') return goToLogin()
    if (action === 'retry') return window.location?.reload?.()
  }

  const baseRender = A.render
  A.set('render', function renderWithErrorPages() {
    if (A.state.page === PAGE) return render()
    lastSafePage = A.state.page || lastSafePage
    try {
      return baseRender()
    } catch (error) {
      console.error('SiZisNur render failure', error)
      return show('500')
    }
  })

  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-error-action]')
    if (!button) return
    event.preventDefault()
    handleAction(button.dataset.errorAction)
  })

  function refreshConnectionMessage(recovered = false) {
    if (A.state.page !== PAGE || activeError !== 'offline') return
    const status = document.querySelector('[data-error-connection-status]')
    if (status) status.textContent = connectionMessage(recovered)
  }
  window.addEventListener('online', () => refreshConnectionMessage(true))
  window.addEventListener('offline', () => refreshConnectionMessage(false))

  // Uncaught runtime exceptions get a safe, non-technical 500 page. Deliberately
  // do not expose exception messages or stack traces to end users.
  window.addEventListener('error', () => {
    if (A.state.page !== PAGE) show('500')
  })

  window.__SIZISNUR_ERROR_PAGES = Object.freeze({
    show,
    get current() { return activeError },
    get codes() { return Object.freeze(Object.keys(definitions)) },
  })

  let requestedError = null
  try { requestedError = new URLSearchParams(window.location?.search || '').get('error') } catch (_) {}
  if (requestedError) show(requestedError)
})()
