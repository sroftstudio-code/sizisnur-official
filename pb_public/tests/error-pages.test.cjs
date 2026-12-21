const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'error-pages.js'), 'utf8')
const appSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8')
const indexSource = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')
const serviceWorkerSource = fs.readFileSync(path.join(__dirname, '..', 'service-worker.js'), 'utf8')
const stylesheet = fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8')

function createHarness(search = '') {
  const elements = { app: { innerHTML: '' } }
  const documentListeners = {}
  const windowListeners = {}
  const statusNode = { textContent: '' }
  let currentUser = null
  let draftSaveCount = 0
  let logoutCount = 0
  let baseRenderCount = 0
  let reloadCount = 0
  let scrollCount = 0
  let baseRenderFailure = false
  const historyCalls = []
  const localStorage = { getItem: () => 'dark' }
  const navigator = { onLine: true }
  const state = { page: 'landing', modal: { title: 'Draft modal' } }
  const bridge = {
    state,
    THEMEKEY: 'sizisnur_theme',
    session: null,
    user: () => currentUser,
    can: () => true,
    saveModalDrafts: () => { draftSaveCount += 1 },
    logout: () => { logoutCount += 1; currentUser = null; state.page = 'landing'; state.modal = null },
    render: () => { baseRenderCount += 1; if (baseRenderFailure) throw new Error('private runtime detail'); elements.app.innerHTML = `base:${state.page}` },
    set(name, fn) { assert.equal(name, 'render'); this.render = fn },
  }
  const document = {
    body: { classList: createClassList() },
    getElementById: (id) => elements[id] || (elements[id] = { innerHTML: '' }),
    querySelector: (selector) => selector === '[data-error-connection-status]' ? statusNode : null,
    addEventListener(type, listener) { (documentListeners[type] ||= []).push(listener) },
  }
  const window = {
    __SiZisNurBridge: bridge,
    localStorage,
    location: { search, pathname: '/', hash: '', reload() { reloadCount += 1 } },
    history: { state: null, replaceState(...args) { historyCalls.push(args) } },
    addEventListener(type, listener) { (windowListeners[type] ||= []).push(listener) },
    scrollTo() { scrollCount += 1 },
  }
  const context = {
    window, document, navigator, URLSearchParams,
    Object, String, Number, Boolean, Array, RegExp, Error, Promise, Math, JSON,
  }
  vm.createContext(context)
  vm.runInContext(source, context, { timeout: 3000 })
  return {
    bridge, elements, documentListeners, windowListeners, statusNode, window,
    setUser(user) { currentUser = user },
    setOnline(value) { navigator.onLine = value },
    setBaseRenderFailure(value) { baseRenderFailure = value },
    metrics: () => ({ draftSaveCount, logoutCount, baseRenderCount, reloadCount, scrollCount, historyCalls }),
  }
}

const harness = createHarness()
const api = harness.window.__SIZISNUR_ERROR_PAGES
assert.ok(api, 'error page API should be exposed for app/server integration')
assert.deepEqual(Array.from(api.codes), ['400', '401', '403', '404', '429', '500', '503', 'offline'])

const cases = [
  ['400', 'Permintaan belum dapat diproses', 'HTTP 400'],
  ['401', 'Silakan masuk kembali', 'HTTP 401'],
  ['403', 'Anda belum memiliki akses', 'HTTP 403'],
  ['404', 'Sepertinya halaman ini tersesat', 'HTTP 404'],
  ['429', 'Terlalu banyak permintaan', 'HTTP 429'],
  ['500', 'Terjadi kendala pada sistem', 'HTTP 500'],
  ['503', 'Layanan sedang beristirahat', 'HTTP 503'],
  ['offline', 'Tidak ada koneksi internet', 'OFFLINE'],
]
for (const [code, heading, label] of cases) {
  api.show(code)
  assert.equal(harness.bridge.state.page, 'error-page', `${code} should use dedicated error page state`)
  assert.equal(api.current, code)
  assert.ok(harness.elements.app.innerHTML.includes(heading), `${code} heading should render`)
  assert.ok(harness.elements.app.innerHTML.includes(label), `${code} status label should render`)
  assert.ok(harness.elements.app.innerHTML.includes('assets/sizisnur-logo-mark.png'), `${code} should retain SiZisNur branding`)
}

api.show('not-a-status')
assert.equal(api.current, '404', 'unknown error codes should fall back to 404')
assert.ok(harness.elements.app.innerHTML.includes('HTTP 404'))
assert.ok(harness.metrics().draftSaveCount >= cases.length, 'opening an error screen should preserve modal drafts first')

// Offline connection copy reacts to the browser connection events.
api.show('no-connection')
harness.setOnline(false)
harness.windowListeners.offline[0]()
assert.match(harness.statusNode.textContent, /belum terhubung/)
harness.setOnline(true)
harness.windowListeners.online[0]()
assert.match(harness.statusNode.textContent, /terdeteksi kembali/)

// Retry reloads the document without modifying app or transaction state.
const beforeRetry = harness.metrics().reloadCount
const retryEvent = { target: { closest: () => ({ dataset: { errorAction: 'retry' } }) }, preventDefault() {} }
harness.documentListeners.click[0](retryEvent)
assert.equal(harness.metrics().reloadCount, beforeRetry + 1)

// Safe-home navigation returns to the role-aware dashboard when a session exists.
harness.setUser({ id: 'US-ADM', role: 'Admin' })
api.show('403')
const homeEvent = { target: { closest: () => ({ dataset: { errorAction: 'home' } }) }, preventDefault() {} }
harness.documentListeners.click[0](homeEvent)
assert.equal(harness.bridge.state.page, 'dashboard')
assert.ok(harness.metrics().baseRenderCount > 0)

// 401 uses the existing logout hook before returning to the established login route.
harness.setUser({ id: 'US-AML', role: 'Amil' })
api.show('401')
const loginEvent = { target: { closest: () => ({ dataset: { errorAction: 'login' } }) }, preventDefault() {} }
harness.documentListeners.click[0](loginEvent)
assert.equal(harness.metrics().logoutCount, 1)
assert.equal(harness.bridge.state.page, 'login')

// Query preview supports a direct, shareable page preview without changing other URL params.
const queryHarness = createHarness('?error=503&preview=1')
assert.equal(queryHarness.window.__SIZISNUR_ERROR_PAGES.current, '503')
assert.ok(queryHarness.elements.app.innerHTML.includes('HTTP 503'))
const queryHomeEvent = { target: { closest: () => ({ dataset: { errorAction: 'home' } }) }, preventDefault() {} }
queryHarness.documentListeners.click[0](queryHomeEvent)
assert.ok(queryHarness.metrics().historyCalls[0][2].includes('preview=1'))
assert.ok(!queryHarness.metrics().historyCalls[0][2].includes('error='))

// Uncaught browser runtime errors lead to the generic 500 page, never raw exception text.
const runtimeHarness = createHarness()
runtimeHarness.windowListeners.error[0]({ message: 'database password must not leak' })
assert.equal(runtimeHarness.window.__SIZISNUR_ERROR_PAGES.current, '500')
assert.ok(!runtimeHarness.elements.app.innerHTML.includes('database password'))

// Synchronous renderer failures are caught at the final render boundary.
const renderFailureHarness = createHarness()
renderFailureHarness.setBaseRenderFailure(true)
renderFailureHarness.bridge.render()
assert.equal(renderFailureHarness.window.__SIZISNUR_ERROR_PAGES.current, '500')
assert.ok(renderFailureHarness.elements.app.innerHTML.includes('Terjadi kendala pada sistem'))

// Access checks remain authoritative; only denied-access feedback is routed to 401/403.
// The app delegates access denial to the shared error-page API. Keep this
// assertion independent of minification/whitespace and brace formatting.
assert.match(appSource, /function navigate\(page\)/, 'navigation must retain its central access-check entry point')
assert.match(appSource, /page\s*!==\s*['\"]public['\"]\s*&&\s*!can\(page\)/, 'private navigation must still check the current role')
assert.match(appSource, /errorPages\.show\(user\(\)\s*\?\s*403\s*:\s*401\)/, 'denied navigation maps signed-in users to 403 and guests to 401')
assert.match(indexSource, /<script src="js\/error-pages\.js"><\/script>/)
assert.match(serviceWorkerSource, /'\.\/js\/error-pages\.js'/)
assert.match(serviceWorkerSource, /Response\.redirect\(new URL\('\?error=offline', self\.registration\.scope\)/)
assert.ok(fs.existsSync(path.join(__dirname, '..', 'docs', 'ERROR_PAGES.md')))
assert.match(stylesheet, /\.sn-error-page\s*\{/ , 'error page layout styles should exist')
assert.match(stylesheet, /body\.dark \.sn-error-page/, 'error pages must support the saved dark theme')
assert.match(stylesheet, /@media\s*\(max-width:\s*520px\)/, 'error pages need a mobile layout')
assert.match(stylesheet, /prefers-reduced-motion/, 'decorative motion should respect reduced-motion preference')

console.log('PASS — seluruh 8 halaman error, preview query, koneksi online/offline, aksi retry/login/home, pelestarian draft, dan integrasi cache terverifikasi')
