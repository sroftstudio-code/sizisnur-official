/*
 * SiZisNur client-side router.
 *
 * This module deliberately sits above the existing SPA renderer. It maps the
 * established `state.page` values to browser URLs without replacing the
 * application's render pipeline, authentication, role checks, or data rules.
 */
(function () {
  'use strict'

  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing; router must load after app.js')

  const ROUTES = Object.freeze({
    landing: { path: '/', title: 'Beranda' },
    'site-contact': { path: '/tentang-kami', title: 'Tentang & Hubungi Kami' },
    'privacy-policy': { path: '/kebijakan-privasi', title: 'Kebijakan Privasi' },
    public: { path: '/publik', title: 'Portal Publik' },
    'public-intake': { path: '/formulir-publik', title: 'Formulir Zakat Publik' },
    'wa-magic-link-confirm': { path: '/konfirmasi-whatsapp', title: 'Konfirmasi Verifikasi WhatsApp' },
    'message-center': { path: '/pesan-demo', title: 'Kanal Pesan Demo' },
    'mustahik-wa-confirm': { path: '/konfirmasi-kartu-mustahik', title: 'Konfirmasi Kartu Mustahik' },
    login: { path: '/masuk', title: 'Masuk / Coba Demo' },
    'platform-admin': { path: '/platform', title: 'Konsol Admin SiZisNur' },
    maintenance: { path: '/app/pemeliharaan', title: 'Pemeliharaan Layanan' },
    dashboard: { path: '/app/ringkasan', title: 'Ringkasan' },
    account: { path: '/app/akun-keamanan', title: 'Akun & Keamanan' },
    'my-zis': { path: '/app/zakat-saya', title: 'Dashboard Zakat Saya' },
    'muzakki-services': { path: '/app/layanan-mandiri', title: 'Layanan Mandiri' },
    'pay-plan': { path: '/app/rencana-bayar', title: 'Rencana Bayar Zakat' },
    schedule: { path: '/app/shift-amil', title: 'Pelacakan Shift Amil' },
    transactions: { path: '/app/penerimaan-verifikasi', title: 'Penerimaan & Verifikasi' },
    deposits: { path: '/app/serah-terima-rekonsiliasi', title: 'Serah Terima & Rekonsiliasi' },
    ledger: { path: '/app/jurnal-keuangan', title: 'Jurnal & Laporan Keuangan' },
    corrections: { path: '/app/koreksi-terkendali', title: 'Koreksi Terkendali' },
    muzakki: { path: '/app/data-muzakki', title: 'Data Muzakki' },
    mustahik: { path: '/app/mustahik-kelayakan', title: 'Mustahik & Kelayakan' },
    allocation: { path: '/app/alokasi-persetujuan', title: 'Alokasi & Persetujuan' },
    distribution: { path: '/app/batch-penyaluran', title: 'Batch & Penyaluran Lapangan' },
    reports: { path: '/app/laporan-statistik', title: 'Laporan & Statistik' },
    workbook: { path: '/app/acuan-workbook-1447h', title: 'Acuan Workbook 1447H' },
    notifications: { path: '/app/notifikasi', title: 'Notifikasi' },
    'public-intake-manager': { path: '/app/formulir-publik-admin', title: 'Formulir Publik & QR' },
    audit: { path: '/app/audit-arsip', title: 'Audit & Arsip' },
    tenant: { path: '/app/profil-lembaga', title: 'Profil Lembaga' },
    users: { path: '/app/akun-peran', title: 'Akun & Peran' },
    periods: { path: '/app/periode-zakat', title: 'Periode Zakat' },
    settings: { path: '/app/tarif-rumus', title: 'Tarif & Rumus' },
    'amil-guide': { path: '/app/panduan-amil', title: 'Dalil, Ketentuan & Akad' },
    prototype: { path: '/app/evaluasi-prototype', title: 'Evaluasi Prototype' },
    help: { path: '/app/panduan-bantuan', title: 'Panduan & Bantuan' },
  })

  const AUTH_VIEWS = new Set([
    'choose', 'login-muzakki', 'login-panitia', 'register-muzakki',
    'register-institution', 'forgot-password', 'otp', 'reset-password',
    'demo', 'first-password', 'institution-submitted',
  ])
  const ERROR_CODES = new Set(['400', '401', '403', '404', '429', '500', '503', 'offline'])
  const PUBLIC_PAGES = new Set(['landing', 'site-contact', 'privacy-policy', 'public', 'public-intake', 'login', 'wa-magic-link-confirm', 'message-center', 'mustahik-wa-confirm'])
  const PAGE_BY_PATH = new Map(Object.entries(ROUTES).map(([page, route]) => [route.path, page]))
  const ROUTER_STATE_KEY = '__sizisnurRouter'

  function getBasePath() {
    try {
      const scriptUrl = document.currentScript?.src
      if (scriptUrl) {
        const parent = new URL('../', scriptUrl).pathname
        return parent.endsWith('/') ? parent : `${parent}/`
      }
    } catch (_) { /* Fall back to the current origin root. */ }
    return '/'
  }

  const basePath = getBasePath()
  let ready = false
  let rendering = false
  let forcedHistoryMode = null
  let lastRenderedPage = A.state.page || 'landing'
  let lastRenderedIntakeToken = String(A.state.publicIntakeToken || '')

  function currentUrl() {
    return new URL(window.location.href)
  }

  function routeUrl(path, search = '', hash = '') {
    const suffix = path === '/' ? '' : path.replace(/^\//, '')
    const pathname = path === '/' ? basePath : `${basePath}${suffix}`
    return `${pathname}${search}${hash}`
  }

  function appRelativePath(pathname) {
    if (!pathname.startsWith(basePath)) return null
    const relative = `/${pathname.slice(basePath.length)}`
    if (relative === '//') return '/'
    return relative.length > 1 ? relative.replace(/\/+$/, '') : '/'
  }

  function normalizedAuthView(value) {
    return AUTH_VIEWS.has(value) ? value : 'choose'
  }

  function routeFromUrl(url) {
    const params = new URLSearchParams(url.search)
    // The auth module extracts and removes the raw token before routing.
    // Preserve the resulting read-only confirmation state instead of routing
    // the clean root URL back to the landing page.
    if (A.state.page === 'wa-magic-link-confirm' && A.state.pendingWaMagicLinkToken) {
      return { page: 'wa-magic-link-confirm', token: A.state.pendingWaMagicLinkToken }
    }
    if (params.has('wa_magic_token')) return { page: 'wa-magic-link-confirm', token: params.get('wa_magic_token') || '' }
    if (params.has('mustahik_wa_token')) return { page: 'mustahik-wa-confirm', token: params.get('mustahik_wa_token') || '' }
    const relativePath = appRelativePath(url.pathname)
    if (relativePath === null) return null

    if (params.has('error')) {
      const requestedError = String(params.get('error') || '404').toLowerCase()
      return { page: 'error-page', code: ERROR_CODES.has(requestedError) ? requestedError : '404' }
    }

    // A public intake QR URL is authoritative regardless of the path on which
    // the link was originally generated.
    if (params.has('portal')) {
      return { page: 'public-intake', token: params.get('portal') || '' }
    }

    const errorMatch = relativePath.match(/^\/error\/(400|401|403|404|429|500|503|offline)$/)
    if (errorMatch) return { page: 'error-page', code: errorMatch[1] }

    const publicTenantMatch = relativePath.match(/^\/publik\/([^/]+)$/)
    if (publicTenantMatch) {
      let tenantId = ''
      try { tenantId = decodeURIComponent(publicTenantMatch[1]) } catch (_) { tenantId = publicTenantMatch[1] }
      return { page: 'public', tenantId }
    }

    const page = PAGE_BY_PATH.get(relativePath)
    if (!page) return null
    if (page === 'login') return { page, authView: normalizedAuthView(params.get('view') || 'choose') }
    if (page === 'public') return { page, tenantId: params.get('lembaga') || '' }
    return { page }
  }

  function isPlatformUser() {
    const user = A.user?.()
    return A.session?.scope === 'platform' || user?.scope === 'platform'
  }

  function defaultAuthenticatedPage() {
    if (isPlatformUser()) return 'platform-admin'
    const user = A.user?.()
    return user?.role === 'Muzakki' ? 'my-zis' : 'dashboard'
  }

  function stateRoute() {
    const page = A.state.page || 'landing'
    if (page === 'error-page') {
      const code = window.__SIZISNUR_ERROR_PAGES?.current || '404'
      return { key: `error:${code}`, url: routeUrl(`/error/${code}`), title: `Kesalahan ${code}` }
    }

    const route = ROUTES[page]
    if (!route) return null

    let path = route.path
    let search = ''
    if (page === 'public' && A.state.publicTenantId) {
      path = `/publik/${encodeURIComponent(A.state.publicTenantId)}`
    } else if (page === 'login') {
      const params = new URLSearchParams()
      params.set('view', normalizedAuthView(A.state.authView || 'choose'))
      search = `?${params.toString()}`
    } else if (page === 'public-intake') {
      const token = String(A.state.publicIntakeToken || new URLSearchParams(window.location.search).get('portal') || '')
      if (token) search = `?portal=${encodeURIComponent(token)}`
    } else if (page === 'mustahik-wa-confirm') {
      const token = String(A.state.mustahikWaToken || new URLSearchParams(window.location.search).get('mustahik_wa_token') || '')
      if (token) search = `?mustahik_wa_token=${encodeURIComponent(token)}`
    }

    return { key: `${page}${search}`, url: routeUrl(path, search, preserveLandingHash(path)), title: route.title }
  }

  function preserveLandingHash(path) {
    if (path !== '/') return ''
    const url = currentUrl()
    return appRelativePath(url.pathname) === '/' ? url.hash : ''
  }

  function sameAddress(left, right) {
    const a = new URL(left, window.location.origin)
    const b = new URL(right, window.location.origin)
    return a.pathname === b.pathname && a.search === b.search && a.hash === b.hash
  }

  function historyState(extra = {}) {
    const existing = window.history.state
    return {
      ...(existing && typeof existing === 'object' ? existing : {}),
      [ROUTER_STATE_KEY]: true,
      ...extra,
    }
  }

  function writeAddress(destination, mode = 'push') {
    if (!destination || !window.history?.pushState || !window.history?.replaceState) return false
    if (sameAddress(destination, window.location.href)) return false

    try {
      if (mode === 'replace') {
        window.history.replaceState(historyState({ scrollY: window.scrollY || 0 }), '', destination)
      } else {
        // Keep the current entry's position so browser Back can restore it.
        window.history.replaceState(historyState({ scrollY: window.scrollY || 0 }), '', window.location.href)
        // Leave the new entry's scroll position to browser restoration until it is left.
        window.history.pushState(historyState({ scrollY: null }), '', destination)
      }
      return true
    } catch (error) {
      console.warn('SiZisNur router could not update the address bar:', error)
      return false
    }
  }

  function syncAddressAfterRender() {
    const destination = stateRoute()
    if (!destination) return

    const mode = forcedHistoryMode || 'push'
    forcedHistoryMode = null
    const changed = writeAddress(destination.url, mode)
    if (changed && mode === 'push') window.scrollTo?.(0, 0)
    if (!sameAddress(destination.url, window.location.href)) return

    if (destination.title) document.title = `${destination.title} | SiZisNur`
  }

  function showRouteError(code) {
    const errorPages = window.__SIZISNUR_ERROR_PAGES
    if (errorPages?.show) {
      errorPages.show(code)
      return
    }
    A.state.page = 'landing'
    A.state.modal = null
    A.render()
  }

  function applyRoute(route, options = {}) {
    if (!route) {
      showRouteError('404')
      return false
    }

    const isInitial = options.initial === true
    const currentPage = A.state.page
    if (route.page === 'error-page') {
      forcedHistoryMode = options.historyMode || 'replace'
      showRouteError(route.code)
      return true
    }

    if (route.page === 'platform-admin' && !isPlatformUser()) {
      forcedHistoryMode = options.historyMode || 'replace'
      showRouteError(A.user?.() ? '403' : '401')
      return false
    }

    if (route.page === 'login' && A.user?.()) {
      try { A.saveModalDrafts?.() } catch (_) { /* Keep an authenticated redirect from blocking navigation. */ }
      A.state.page = defaultAuthenticatedPage()
      A.state.modal = null
      forcedHistoryMode = options.historyMode || 'replace'
      A.render()
      return true
    }

    if (!PUBLIC_PAGES.has(route.page) && !isPlatformUser()) {
      const user = A.user?.()
      if (!user) {
        forcedHistoryMode = options.historyMode || 'replace'
        showRouteError('401')
        return false
      }
      const hasTenantContext = Boolean(A.tenantId?.() || A.session?.tenantId || user.tenantId)
      // Maintenance is a shared operational holding page for tenant-linked actors,
      // rather than a role-specific business module. Other pages retain A.can().
      const maintenanceRouteAllowed = route.page === 'maintenance' && hasTenantContext
      if (!maintenanceRouteAllowed && !A.can?.(route.page)) {
        forcedHistoryMode = options.historyMode || 'replace'
        showRouteError('403')
        return false
      }
    }

    const pageChanged = currentPage !== route.page
    const authViewChanged = route.page === 'login' &&
      normalizedAuthView(A.state.authView || 'choose') !== normalizedAuthView(route.authView || 'choose')
    const shouldRender = pageChanged || options.forceRender === true || authViewChanged
    if (shouldRender || isInitial) {
      // Save while the previous page and its modal form identities are still active.
      // This mirrors the existing navigate() contract in app.js.
      try { A.saveModalDrafts?.() } catch (_) { /* Route changes must not be blocked by draft persistence. */ }
    }

    if (route.page === 'public-intake') {
      A.state.publicIntakeToken = route.token || ''
    } else if (route.page === 'wa-magic-link-confirm') {
      if (route.token) A.state.pendingWaMagicLinkToken = route.token
    } else if (route.page === 'mustahik-wa-confirm') {
      A.state.mustahikWaToken = route.token || ''
    } else if (route.page !== 'public') {
      A.state.publicTenantId = null
    }

    A.state.page = route.page
    if (route.page === 'login') A.state.authView = route.authView || 'choose'
    if (route.page === 'public') A.state.publicTenantId = route.tenantId || null
    A.state.modal = null

    if (shouldRender || isInitial) {
      forcedHistoryMode = options.historyMode || (isInitial ? 'replace' : null)
      A.render()
    } else {
      const destination = stateRoute()
      if (destination) writeAddress(destination.url, options.historyMode || 'replace')
    }

    return true
  }

  function handlePopState(event) {
    const url = currentUrl()
    const route = routeFromUrl(url)
    const current = stateRoute()
    if (route && current && route.page === A.state.page &&
        (route.page !== 'login' || route.authView === A.state.authView) &&
        (route.page !== 'public' || (route.tenantId || null) === (A.state.publicTenantId || null)) &&
        (route.page !== 'public-intake' || route.token === (A.state.publicIntakeToken || '')) &&
        (route.page !== 'error-page' || route.code === (window.__SIZISNUR_ERROR_PAGES?.current || '404'))) {
      return
    }

    forcedHistoryMode = 'replace'
    applyRoute(route, { historyMode: 'replace', forceRender: true })
    const savedScroll = event?.state?.[ROUTER_STATE_KEY] && Number.isFinite(event.state.scrollY)
      ? Number(event.state.scrollY)
      : null
    if (savedScroll !== null) window.requestAnimationFrame?.(() => window.scrollTo?.(0, savedScroll))
  }

  const originalRender = A.render
  A.set('render', function renderWithClientRouter(...args) {
    if (rendering) return originalRender.apply(this, args)
    rendering = true
    try {
      return originalRender.apply(this, args)
    } finally {
      rendering = false
      const nextPage = A.state.page || 'landing'
      const nextIntakeToken = String(A.state.publicIntakeToken || '')
      if (lastRenderedPage === 'public' && nextPage !== 'public') {
        window.__SIZISNUR_PUBLIC_PORTAL?.stopCamera?.()
      }
      if (lastRenderedPage === 'public-intake' &&
          (nextPage !== 'public-intake' || nextIntakeToken !== lastRenderedIntakeToken)) {
        window.__SIZISNUR_PUBLIC_INTAKE?.stopCamera?.()
      }
      lastRenderedPage = nextPage
      lastRenderedIntakeToken = nextIntakeToken
      if (ready) syncAddressAfterRender()
    }
  })

  window.addEventListener('popstate', handlePopState)

  function navigate(destination, options = {}) {
    const page = ROUTES[destination] ? destination : null
    if (!page) return false
    const route = { page }
    if (page === 'login') route.authView = normalizedAuthView(options.view || 'choose')
    if (page === 'public') route.tenantId = options.tenantId || ''
    if (page === 'mustahik-wa-confirm') route.token = String(options.token || A.state.mustahikWaToken || '')
    const before = stateRoute()?.key || ''
    const success = applyRoute(route, { historyMode: options.replace ? 'replace' : null, forceRender: true })
    return success && before !== (stateRoute()?.key || '')
  }

  function initialize() {
    const url = currentUrl()
    const parsedRoute = routeFromUrl(url)
    const isRootPath = appRelativePath(url.pathname) === '/'
    const hasActiveSession = Boolean(A.user?.())

    // Preserve the original startup landing choice at `/`: an existing session
    // opens its role's default workspace, while a fresh visitor sees the landing.
    let initialRoute = parsedRoute
    if (isRootPath && !url.searchParams.has('portal') && !url.searchParams.has('error') && hasActiveSession) {
      initialRoute = { page: A.state.page || defaultAuthenticatedPage() }
    }

    if (!initialRoute && A.state.page === 'error-page') {
      initialRoute = { page: 'error-page', code: window.__SIZISNUR_ERROR_PAGES?.current || '404' }
    }

    ready = true
    if (initialRoute) {
      applyRoute(initialRoute, { initial: true, historyMode: 'replace', forceRender: true })
    } else {
      forcedHistoryMode = 'replace'
      showRouteError('404')
    }

    // The SPA is hosted from its publish root. Canonicalize legacy root entry
    // URLs for an authenticated session without adding a Back-history step.
    const destination = stateRoute()
    if (destination) writeAddress(destination.url, 'replace')
  }

  window.__SIZISNUR_ROUTER = Object.freeze({
    routes: ROUTES,
    basePath,
    navigate,
    resolve: (value = window.location.href) => routeFromUrl(new URL(value, window.location.href)),
    current: () => ({ page: A.state.page, url: window.location.pathname + window.location.search + window.location.hash }),
  })

  initialize()
})()
