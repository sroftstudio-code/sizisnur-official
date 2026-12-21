const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')

const root = path.resolve(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace('render();\n})();', 'window.__SiZisNurTest={navigateRef:navigate,loginRef:login,html:()=>elements.app.innerHTML};\nrender();\nwindow.__SiZisNurBridge.db = window.__SiZisNurBridge.seedMultiTenant();\nwindow.__SiZisNurBridge.persist();\n})();')
source += '\n;\n' + fs.readFileSync(path.join(root, 'js/domains/tenant-territories.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'transaction-calculator.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'presentation', 'territory-forms.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')
source += '\n;\n' + fs.readFileSync(path.join(root, 'js/platform-admin.js'), 'utf8')
source += '\n;\n' + fs.readFileSync(path.join(root, 'js/public-portal.js'), 'utf8')
source += '\n;\n' + fs.readFileSync(path.join(root, 'js/public-intake.js'), 'utf8')

class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}
const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' } }
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', hidden: false }) },
  addEventListener() {}, querySelector() { return null }, querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {} } },
}
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, open() { return null }, clearTimeout() {}, setTimeout() { return 0 } }
const context = {
  window, document, elements, localStorage, sessionStorage, console, Date, Math, JSON, Map, Set,
  Blob: function Blob() {}, URL: {}, FormData: function FormData() {}, setInterval() {}, clearInterval() {},
  Intl, Number, String, Object, Array, RegExp, Error, Promise, setTimeout() { return 0 }, clearTimeout() {},
  navigator: {}, location: { protocol: 'file:' },
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 15000 })

const app = window.__SiZisNurTest
const A = window.__SiZisNurBridge
const db = A.db
const brand = window.__SIZISNUR_TENANT_BRAND_MARKUP
const normalize = window.__SIZISNUR_NORMALIZE_TENANT_LOGO_URL
assert.equal(typeof brand, 'function')
assert.equal(typeof normalize, 'function')

const annur = db.tenants.find((tenant) => tenant.id === 'TN-ANNUR')
const alhikmah = db.tenants.find((tenant) => tenant.id === 'TN-ALHIKMAH')
annur.logoUrl = 'https://cdn.example.invalid/annur.png'
alhikmah.logoUrl = 'https://cdn.example.invalid/alhikmah.svg'
const annurBrand = brand(annur, 'receipt')
const alhikmahBrand = brand(alhikmah, 'receipt')
assert.ok(annurBrand.includes('https://cdn.example.invalid/annur.png'))
assert.ok(annurBrand.includes('Masjid An-Nur'))
assert.doesNotMatch(annurBrand, /tenant-brand-platform|assets\/sizisnur-logo-mark\.png/, 'platform logo should not compete with the tenant foreground mark')
assert.ok(!annurBrand.includes('alhikmah.svg'), 'tenant A must not render tenant B logo')
assert.ok(alhikmahBrand.includes('https://cdn.example.invalid/alhikmah.svg'))
assert.ok(!alhikmahBrand.includes('annur.png'), 'tenant B must not render tenant A logo')
assert.doesNotMatch(alhikmahBrand, /tenant-brand-platform/, 'tenant identity must keep one foreground logo')
const revisionSource = fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')
const styleSource = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8')
assert.match(revisionSource, /drawPlatformWatermarkCanvas/, 'PNG exports should add the low-opacity platform watermark')
assert.match(revisionSource, /drawQrCanvas/, 'card and receipt PNG exports should preserve the centered QR brand mark')
assert.match(styleSource, /\.pi-public-card::before/, 'public intake should use a subtle platform watermark background')
assert.match(styleSource, /\.muzakki-id-card\.sizisnur-watermarked::before/, 'Muzakki card should keep the platform logo in the background')

assert.equal(normalize(' https://cdn.example.invalid/logo.png '), 'https://cdn.example.invalid/logo.png')
assert.equal(normalize(''), '')
assert.throws(() => normalize('javascript:alert(1)'), /http:\/\/ atau https:\/\//)
assert.throws(() => normalize('/local/logo.png'), /http:\/\/ atau https:\/\//)

// Legacy fields are removed on boot, not re-seeded into current tenant records.
assert.ok(db.tenants.every((tenant) => !Object.hasOwn(tenant, 'upzType')))
assert.ok(db.tenants.every((tenant) => !Object.hasOwn(tenant, 'baznasArea')))

// Admin profile includes URL input, preview and no obsolete fields.
app.loginRef('US-PTG')
app.navigateRef('tenant')
let html = app.html()
assert.ok(html.includes('URL logo lembaga'))
assert.ok(html.includes('name="logoUrl"'))
assert.ok(html.includes('tenant-brand-profile'))
assert.ok(html.includes('server gambar harus mengizinkan CORS'), 'profile should explain the browser CORS requirement for PNG logo exports')
assert.ok(!html.includes('Jenis UPZ'))
assert.ok(!html.includes('Wilayah BAZNAS tujuan'))

// Notification listings include the active institution's lockup.
db.notifications.push({ id: 'NT-BRAND-TEST', tenantId: 'TN-ANNUR', personId: 'PS-01', channel: 'prototype-local', status: 'simulasi', date: '2026-12-06', subject: 'Uji identitas lembaga' })
app.navigateRef('notifications')
html = app.html()
assert.ok(html.includes('annur.png'))
assert.doesNotMatch(html, /tenant-brand-platform/, 'notification identity should not repeat the platform logo beside the tenant logo')

// Report is a general internal report: legacy package labels and integration actions are absent.
app.loginRef('US-PGR')
app.navigateRef('reports')
html = app.html()
assert.ok(html.includes('Laporan Periode dan Statistik'))
assert.ok(html.includes('Unduh CSV'))
assert.ok(html.includes('Unduh XLSX'))
assert.ok(!/UPZ|BAZNAS/i.test(html))

// Shared tenant header carries the right logo after switching tenant context.
A.set('tenantId', () => 'TN-ANNUR')
A.render()
assert.ok(app.html().includes('annur.png'))
A.set('tenantId', () => 'TN-ALHIKMAH')
A.render()
assert.ok(app.html().includes('alhikmah.svg'))
assert.ok(!app.html().includes('annur.png'))

// Public portal cards reuse the same tenant-specific brand component.
A.state.page = 'public'
A.render()
assert.ok(app.html().includes('annur.png'))
assert.ok(app.html().includes('alhikmah.svg'))

console.log('PASS — logo lembaga tervalidasi dan tenant-scoped, metadata UPZ lama dibersihkan, profil admin dan laporan umum')
