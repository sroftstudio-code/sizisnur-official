const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const crypto = require('node:crypto')

const root = path.resolve(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest={html:()=>elements.app.innerHTML};\nrender();\nwindow.__SiZisNurBridge.db = window.__SiZisNurBridge.seedMultiTenant();\nwindow.__SiZisNurBridge.persist();\n})();'
)
source += '\n' + fs.readFileSync(path.join(root, 'js/domains/tenant-territories.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'transaction-calculator.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'presentation', 'territory-forms.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')

class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}
const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' } }
const listeners = {}
const document = {
  body: { classList: { toggle() {}, remove() {}, add() {}, contains() { return false } } },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {}, classList: { toggle() {}, add() {}, remove() {}, contains() { return false } } }) },
  querySelector() { return null },
  querySelectorAll() { return [] },
  addEventListener(type, listener) { (listeners[type] ||= []).push(listener) },
  createElement() { return { style: {}, click() {}, remove() {} } },
}
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener() {}, scrollTo() {}, open() { return null },
}
const context = {
  window, document, elements, localStorage, sessionStorage, navigator: { onLine: true, userAgent: 'prototype-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob: function Blob() {},
  URL: {}, FormData: class { constructor(form) { this.data = form.data || {} } entries() { return Object.entries(this.data) } },
  setInterval() { return 1 }, clearInterval() {}, Intl, Number, String, Object, Array, RegExp, Error, Promise,
  setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 8000 })

const bridge = window.__SiZisNurBridge
const app = window.__SiZisNurTest
const committeeAccounts = ['US-ADM', 'US-PGR', 'US-OPR', 'US-AML', 'US-BEN', 'US-REL']

for (const userId of committeeAccounts) {
  bridge.login(userId, false)
  const html = app.html()
  assert.match(html, /MAN-06426 · Perumahan VPA - Marbella 2/, `${userId} should see tenant ID and area in the topbar`)
  assert.match(html, /class="topbar-calendar"/, `${userId} should see the active device clock and Hijri calendar`)
  assert.match(html, /id="topbar-clock-time"/)
  assert.match(html, /id="topbar-clock-hijri"/)
  assert.match(html, /data-action="account-toggle"/)
  assert.match(html, /data-action="theme"/)
  assert.match(html, /data-action="public"/)
  assert.match(html, /data-action="logout"/)
}

bridge.login('US-MZK', false)
bridge.state.page = 'muzakki-services'
bridge.render()
let html = app.html()
assert.match(html, /MAN-06426 · Perumahan VPA - Marbella 2/, 'a linked standalone Muzakki should see the selected tenant context')
assert.match(html, /assets\/masjid-annur\.avif/, 'the included Masjid An-Nur logo should be used for its seeded membership')

const standalone = {
  id: 'US-MZK-TOPBAR-TEST', tenantId: null, name: 'Muzakki Baru', role: 'Muzakki',
  active: true, phone: '081234567890', email: 'baru@example.invalid',
  emailVerifiedAt: null, phoneVerifiedAt: null, accountId: 'ACC-MZK-TOPBAR-TEST',
}
bridge.db.users.push(standalone)
bridge.db.accounts.push({ id: standalone.accountId, userId: standalone.id, displayName: standalone.name, phone: standalone.phone, email: standalone.email, address: 'Alamat contoh' })
bridge.login(standalone.id, false)
html = app.html()
assert.match(html, /Belum terhubung dengan lembaga/, 'an account without membership should not inherit the default tenant')
assert.match(html, /Akun/, 'the compact account chip should remain available without a tenant')

const appSource = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8')
const styles = fs.readFileSync(path.join(root, 'css/ui-enhancements.css'), 'utf8')
const sw = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8')
assert.match(appSource, /new Intl\.DateTimeFormat\(locale,\{day:'numeric',month:'long',year:'numeric'\}\)/)
assert.match(
  styles,
  /@media\s*\(max-width:\s*1285px\)[\s\S]*?\.topbar-desktop-actions\s*(?:,[^{]*)?\{\s*display\s*:\s*none\s*;?\s*\}/,
  'desktop actions collapse at the wide-tablet breakpoint'
)
assert.match(
  styles,
  /@media\s*\(max-width:\s*760px\)[\s\S]*?\.topbar-calendar\s*(?:,[^{]*)?\{\s*display\s*:\s*none\s*;?\s*\}/,
  'the clock and Hijri calendar hide only at the compact breakpoint'
)
assert.match(
  styles,
  /\.account-dropdown\[hidden\]\s*(?:,[^{]*)?\{\s*display\s*:\s*none\s*!important\s*;?\s*\}/
)
assert.match(sw, /sizisnur-shell-20261220-wa-receipt-queue-v1/)
console.log('Topbar tenant context, local Hijri clock, compact account menu and membership logo checks passed.')
