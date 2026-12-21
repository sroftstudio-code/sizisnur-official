const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const errorPageSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'error-pages.js'), 'utf8')
const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'router.js'), 'utf8')

function createRouterHarness(initialUrl = 'https://example.test/', options = {}) {
  let currentHref = initialUrl
  const windowListeners = {}
  const historyCalls = { push: [], replace: [] }
  const scrollCalls = []
  let renderCount = 0
  let errorCode = null
  let publicCameraStops = 0
  let intakeCameraStops = 0
  const savedDraftPages = []
  const pageAccess = options.pageAccess || null
  const location = {
    get href() { return currentHref },
    get origin() { return new URL(currentHref).origin },
    get pathname() { return new URL(currentHref).pathname },
    get search() { return new URL(currentHref).search },
    get hash() { return new URL(currentHref).hash },
  }
  const updateUrl = (value) => { currentHref = new URL(value, currentHref).toString() }
  const history = {
    state: null,
    pushState(state, _title, url) {
      this.state = state
      historyCalls.push.push(String(url))
      updateUrl(url)
    },
    replaceState(state, _title, url) {
      this.state = state
      historyCalls.replace.push(String(url))
      updateUrl(url)
    },
  }
  const window = {
    __SIZISNUR_PUBLIC_PORTAL: { stopCamera() { publicCameraStops += 1 } },
    __SIZISNUR_PUBLIC_INTAKE: { stopCamera() { intakeCameraStops += 1 } },
    location,
    history,
    scrollY: 42,
    __SIZISNUR_ERROR_PAGES: {
      get current() { return errorCode },
      show(code) {
        errorCode = String(code)
        bridge.state.page = 'error-page'
        bridge.state.modal = null
        bridge.render()
      },
    },
    addEventListener(type, listener) { (windowListeners[type] ||= []).push(listener) },
    scrollTo(x, y) { scrollCalls.push([x, y]); this.scrollY = y ?? 0 },
    requestAnimationFrame(callback) { callback() },
  }
  const document = {
    currentScript: { src: options.scriptSrc || 'https://example.test/js/router.js' },
    title: 'SiZisNur',
  }
  const bridge = {
    state: {
      page: options.initialPage || 'landing',
      modal: null,
      authView: 'choose',
      publicIntakeToken: '',
      publicTenantId: null,
      pendingWaMagicLinkToken: options.pendingWaMagicLinkToken || '',
    },
    session: options.session || null,
    user: () => options.user || null,
    can: (page) => pageAccess ? pageAccess.includes(page) : true,
    saveModalDrafts() { savedDraftPages.push(this.state.page) },
    render() { renderCount += 1 },
    set(name, fn) { if (name === 'render') this.render = fn },
  }
  window.__SiZisNurBridge = bridge
  const context = {
    window, document, URL, URLSearchParams, console,
    encodeURIComponent, decodeURIComponent,
  }
  vm.runInNewContext(source, context, { filename: 'router.js' })

  return {
    bridge, window, document, historyCalls, scrollCalls, savedDraftPages,
    get publicCameraStops() { return publicCameraStops },
    get intakeCameraStops() { return intakeCameraStops },
    get renderCount() { return renderCount },
    get url() { return currentHref },
    firePopState(state = history.state) {
      for (const listener of windowListeners.popstate || []) listener({ state })
    },
    setUrl(value, state = null) { updateUrl(value); history.state = state },
  }
}

test('leaves the standalone changelog document outside the SPA route registry', () => {
  const harness = createRouterHarness('https://example.test/')
  assert.equal(harness.window.__SIZISNUR_ROUTER.resolve('https://example.test/changelog/index.html'), null)
  assert.equal(harness.bridge.state.page, 'landing')
  assert.equal(new URL(harness.url).pathname, '/')
})

test('opens the user message simulation as a public direct-link route', () => {
  const harness = createRouterHarness('https://example.test/pesan-demo')
  assert.equal(harness.bridge.state.page, 'message-center')
  assert.equal(new URL(harness.url).pathname, '/pesan-demo')
  assert.equal(harness.window.__SIZISNUR_ROUTER.routes['message-center'].path, '/pesan-demo')
})

test('loads a deep-linked application page without replacing the SPA renderer', () => {
  const harness = createRouterHarness('https://example.test/app/penerimaan-verifikasi', {
    user: { id: 'u1', role: 'Admin' },
  })

  assert.equal(harness.bridge.state.page, 'transactions')
  assert.equal(harness.renderCount, 1)
  assert.equal(harness.historyCalls.push.length, 0)
  assert.equal(typeof harness.bridge.render, 'function')
  assert.equal(harness.window.__SIZISNUR_ROUTER.basePath, '/')
})

test('pushes history only when the active page changes, not for ordinary re-renders', () => {
  const harness = createRouterHarness('https://example.test/app/ringkasan', {
    user: { id: 'u1', role: 'Admin' },
  })

  harness.bridge.state.page = 'reports'
  harness.bridge.render()
  assert.equal(new URL(harness.url).pathname, '/app/laporan-statistik')
  assert.equal(harness.historyCalls.push.length, 1)

  harness.bridge.render() // e.g. a modal, table, or data refresh
  assert.equal(harness.historyCalls.push.length, 1)
})

test('handles browser Back/Forward by restoring the page from the URL', () => {
  const harness = createRouterHarness('https://example.test/app/laporan-statistik', {
    user: { id: 'u1', role: 'Admin' },
  })
  harness.setUrl('https://example.test/app/ringkasan', { __sizisnurRouter: true, scrollY: 125 })
  harness.firePopState({ __sizisnurRouter: true, scrollY: 125 })

  assert.equal(harness.bridge.state.page, 'dashboard')
  assert.equal(harness.historyCalls.push.length, 0)
  assert.deepEqual(harness.scrollCalls.at(-1), [0, 125])
})

test('keeps authentication subviews addressable and restorable', () => {
  const harness = createRouterHarness('https://example.test/masuk?view=demo')
  assert.equal(harness.bridge.state.page, 'login')
  assert.equal(harness.bridge.state.authView, 'demo')

  harness.setUrl('https://example.test/masuk?view=register-muzakki')
  harness.firePopState(null)
  assert.equal(harness.bridge.state.authView, 'register-muzakki')
})

test('recognizes public intake QR tokens independently of the original path', () => {
  const harness = createRouterHarness('https://example.test/app/formulir-publik-admin?portal=demo-token')
  assert.equal(harness.bridge.state.page, 'public-intake')
  assert.equal(harness.bridge.state.publicIntakeToken, 'demo-token')
  assert.equal(new URL(harness.url).pathname, '/formulir-publik')
  assert.equal(new URL(harness.url).searchParams.get('portal'), 'demo-token')
})


test('routes WhatsApp Magic Link GET to a read-only confirmation page and removes token from canonical URL', () => {
  const harness = createRouterHarness('https://example.test/?wa_magic_token=one-time-token')
  assert.equal(harness.bridge.state.page, 'wa-magic-link-confirm')
  assert.equal(harness.bridge.state.pendingWaMagicLinkToken, 'one-time-token')
  assert.equal(new URL(harness.url).pathname, '/konfirmasi-whatsapp')
  assert.equal(new URL(harness.url).searchParams.has('wa_magic_token'), false)
})

test('preserves a token already extracted by the auth adapter before router initialization', () => {
  const harness = createRouterHarness('https://example.test/', {
    initialPage: 'wa-magic-link-confirm',
    pendingWaMagicLinkToken: 'pre-extracted-token',
  })
  assert.equal(harness.bridge.state.page, 'wa-magic-link-confirm')
  assert.equal(harness.bridge.state.pendingWaMagicLinkToken, 'pre-extracted-token')
  assert.equal(new URL(harness.url).pathname, '/konfirmasi-whatsapp')
})

test('supports a direct public tenant detail URL', () => {
  const harness = createRouterHarness('https://example.test/publik/TN-ANNUR')
  assert.equal(harness.bridge.state.page, 'public')
  assert.equal(harness.bridge.state.publicTenantId, 'TN-ANNUR')
})

test('replaces unknown deep links with the managed 404 route', () => {
  const harness = createRouterHarness('https://example.test/app/route-yang-tidak-ada')
  assert.equal(harness.bridge.state.page, 'error-page')
  assert.equal(harness.window.__SIZISNUR_ERROR_PAGES.current, '404')
  assert.equal(new URL(harness.url).pathname, '/error/404')
  assert.equal(harness.historyCalls.push.length, 0)
})

test('enforces existing role access when a protected route is opened directly', () => {
  const harness = createRouterHarness('https://example.test/app/tarif-rumus', {
    user: { id: 'u2', role: 'Amil' },
    pageAccess: ['transactions', 'dashboard'],
  })
  assert.equal(harness.bridge.state.page, 'error-page')
  assert.equal(harness.window.__SIZISNUR_ERROR_PAGES.current, '403')
})

test('maps the existing root entry to a signed-in user default without adding history', () => {
  const harness = createRouterHarness('https://example.test/', {
    initialPage: 'dashboard',
    user: { id: 'u3', role: 'Admin' },
  })
  assert.equal(harness.bridge.state.page, 'dashboard')
  assert.equal(new URL(harness.url).pathname, '/app/ringkasan')
  assert.equal(harness.historyCalls.push.length, 0)
})

test('exposes a small navigation API for programmatic route changes', () => {
  const harness = createRouterHarness('https://example.test/')
  harness.window.__SIZISNUR_ROUTER.navigate('site-contact')
  assert.equal(harness.bridge.state.page, 'site-contact')
  assert.equal(new URL(harness.url).pathname, '/tentang-kami')
  assert.equal(harness.historyCalls.push.length, 1)
})


test('persists modal drafts against the page being left before changing routes', () => {
  const harness = createRouterHarness('https://example.test/app/ringkasan', {
    user: { id: 'u4', role: 'Admin' },
  })
  harness.savedDraftPages.length = 0
  harness.window.__SIZISNUR_ROUTER.navigate('reports')

  assert.deepEqual(harness.savedDraftPages, ['dashboard'])
  assert.equal(harness.bridge.state.page, 'reports')
})


test('keeps route paths unique and supports a configured application base path', () => {
  const harness = createRouterHarness('https://example.test/prototype/app/ringkasan', {
    user: { id: 'u5', role: 'Admin' },
    scriptSrc: 'https://example.test/prototype/js/router.js',
  })
  const paths = Object.values(harness.window.__SIZISNUR_ROUTER.routes).map((route) => route.path)

  assert.equal(new Set(paths).size, paths.length)
  assert.equal(harness.window.__SIZISNUR_ROUTER.basePath, '/prototype/')
  assert.equal(harness.bridge.state.page, 'dashboard')
  harness.window.__SIZISNUR_ROUTER.navigate('reports')
  assert.equal(new URL(harness.url).pathname, '/prototype/app/laporan-statistik')
})


test('does not force a zero scroll position when browser history has no saved scroll value', () => {
  const harness = createRouterHarness('https://example.test/app/laporan-statistik', {
    user: { id: 'u6', role: 'Admin' },
  })
  harness.setUrl('https://example.test/app/ringkasan', { __sizisnurRouter: true, scrollY: null })
  harness.firePopState({ __sizisnurRouter: true, scrollY: null })
  assert.equal(harness.scrollCalls.length, 0)
})


test('releases public intake camera resources when Back/Forward or navigation leaves the form', () => {
  const harness = createRouterHarness('https://example.test/formulir-publik?portal=token-one')
  assert.equal(harness.bridge.state.page, 'public-intake')
  harness.window.__SIZISNUR_ROUTER.navigate('site-contact')
  assert.equal(harness.intakeCameraStops, 1)
})

test('releases public portal camera resources when the active page changes', () => {
  const harness = createRouterHarness('https://example.test/publik')
  harness.bridge.state.page = 'site-contact'
  harness.bridge.render()
  assert.equal(harness.publicCameraStops, 1)
})

test('releases the intake camera when browser history switches to another QR token', () => {
  const harness = createRouterHarness('https://example.test/formulir-publik?portal=token-one')
  harness.setUrl('https://example.test/formulir-publik?portal=token-two', { __sizisnurRouter: true, scrollY: 0 })
  harness.firePopState({ __sizisnurRouter: true, scrollY: 0 })
  assert.equal(harness.intakeCameraStops, 1)
  assert.equal(harness.bridge.state.publicIntakeToken, 'token-two')
})


test('uses the existing error-page state and resolves direct error URLs', () => {
  assert.match(errorPageSource, /const PAGE = 'error-page'/)
  const harness = createRouterHarness('https://example.test/error/503')
  assert.equal(harness.bridge.state.page, 'error-page')
  assert.equal(harness.window.__SIZISNUR_ERROR_PAGES.current, '503')
  assert.equal(new URL(harness.url).pathname, '/error/503')
})

test('routes unauthenticated direct application links to the existing 401 page', () => {
  const harness = createRouterHarness('https://example.test/app/ringkasan')
  assert.equal(harness.bridge.state.page, 'error-page')
  assert.equal(harness.window.__SIZISNUR_ERROR_PAGES.current, '401')
  assert.equal(new URL(harness.url).pathname, '/error/401')
})


test('registers the tenant-scoped maintenance holding page as an SPA route', () => {
  const harness = createRouterHarness('https://example.test/app/pemeliharaan', {
    user: { id: 'u-maintenance', role: 'Muzakki', tenantId: 'TN-ANNUR' },
    pageAccess: ['my-zis'],
  })
  assert.equal(harness.bridge.state.page, 'maintenance')
  assert.equal(new URL(harness.url).pathname, '/app/pemeliharaan')
  assert.equal(harness.window.__SIZISNUR_ROUTER.resolve('https://example.test/coming-soon'), null)
})

test('does not allow a global Muzakki account without tenant context to open the maintenance route directly', () => {
  const harness = createRouterHarness('https://example.test/app/pemeliharaan', {
    user: { id: 'u-global-muzakki', role: 'Muzakki' },
    pageAccess: ['my-zis'],
  })
  assert.equal(harness.bridge.state.page, 'error-page')
  assert.equal(harness.window.__SIZISNUR_ERROR_PAGES.current, '403')
})
