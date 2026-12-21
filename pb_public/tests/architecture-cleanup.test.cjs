const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')
const appSource = read('js/app.js')
const territoryDomainSource = read('js/domains/tenant-territories.js')
const transactionCalculatorSource = read('js/domains/transaction-calculator.js')
const territoryFormsSource = read('js/presentation/territory-forms.js')
const depositReconciliationPolicySource = read('js/domains/deposits/reconciliation-policy.js')
const depositRepositorySource = read('js/infrastructure/repositories/deposit-repository-v5.js')
const depositCorrectionSyncSource = read('js/application/deposits/sync-after-correction.js')
const revisionSource = read('js/revision-v5.js')
const settingsSource = read('js/prototype-settings.js')
const platformAdminSource = read('js/platform-admin.js')
const publicPortalSource = read('js/public-portal.js')
const authenticationSource = read('js/authentication.js')
const whatsappMagicLinkSource = read('js/whatsapp-magic-link.js')
const qrImageSource = read('js/qr-image.js')
const serviceWorkerSource = read('service-worker.js')

// Dead helpers and abandoned temporary placeholders must not return.
assert.doesNotMatch(appSource, /function periodName\s*\(/, 'unused periodName helper must stay removed')
assert.doesNotMatch(settingsSource, /function countOf\s*\(/, 'unused countOf helper must stay removed')
assert.doesNotMatch(revisionSource, /openDepositBatchModalIfNeeded|legacyShowReceipt|allCurrent/, 'empty/dead deposit helpers and aliases must stay removed')
const retiredCoreHelpers = ['muzakkiModal', 'moneyLine', 'txModal', 'readLineInputs', 'updateTxPreview', 'depositExpected', 'depositModal', 'updateDepositEstimate', 'depositReview', 'allocGenerator', 'updateAllocPreview', 'allocationDetail', 'distributionModal', 'guided', 'cardModal', 'txHistory', 'showScore', 'showReceipt', 'exportTx', 'reportPrint']
for (const helper of retiredCoreHelpers) assert.doesNotMatch(appSource, new RegExp(`function ${helper}\\s*\\(`), `retired V3 helper ${helper} must remain removed`)
const formDispatcher = appSource.slice(appSource.indexOf("document.addEventListener('submit'"), appSource.indexOf("document.addEventListener('input'"))
for (const legacyForm of ['muzakki', 'transaction', 'tx-cancel', 'deposit-new', 'deposit-review', 'allocation', 'allocation-decide', 'distribution']) assert.doesNotMatch(formDispatcher, new RegExp(`case'${legacyForm}':`), `retired V3 form handler ${legacyForm} must remain removed`)
assert.doesNotMatch(appSource, /legacyLines|data-action="(transaction-new|deposit-new|distribution-new|muzakki-new|show-score)/, 'retired V3 transaction, identity, and orphan workbook controls must not return')
for (const helper of ['flexibleMustahiks', 'makeAllocItems', 'assertAllocationBudget']) assert.doesNotMatch(appSource, new RegExp(`function ${helper}\\s*\\(`), `unused legacy helper ${helper} must remain removed`)
assert.match(revisionSource, /A\.onDatabaseReplace\(/, 'V5 must refresh its database reference when another tab replaces the database')
assert.match(territoryDomainSource, /A\.onDatabaseReplace\(/, 'territory domain must refresh its database reference after cross-tab replacement')
assert.doesNotMatch(territoryDomainSource, /A\.sel\(|querySelector(All)?\(|innerHTML/, 'territory domain must not depend on presentation or DOM APIs')
assert.match(transactionCalculatorSource, /function createTransactionCalculatorDomain\(/, 'transaction calculations must be provided by a dedicated domain service')
assert.doesNotMatch(transactionCalculatorSource, /document\.|querySelector(All)?\(|innerHTML|\bdb\.|\bA\./, 'transaction calculator domain must not depend on DOM, database internals, or the global core bridge')
assert.match(depositReconciliationPolicySource, /function resolveAfterCorrection\(/, 'deposit reconciliation decisions must live in a domain policy')
assert.doesNotMatch(depositReconciliationPolicySource, /document\.|querySelector(All)?\(|innerHTML|localStorage|sessionStorage|\bdb\.|\bA\./, 'deposit domain policy must stay pure and independent from browser/persistence adapters')
assert.match(depositRepositorySource, /function createDepositRepositoryV5\(/, 'V5 persistence access must be isolated behind a repository adapter')
assert.match(depositRepositorySource, /getDatabase\(\)/, 'V5 repository must resolve the replaceable database dynamically')
assert.doesNotMatch(depositRepositorySource, /document\.|querySelector(All)?\(|innerHTML/, 'deposit repository must not own presentation or DOM behavior')
assert.match(depositCorrectionSyncSource, /function createDepositCorrectionSync\(/, 'deposit correction synchronization must be an application service')
assert.doesNotMatch(depositCorrectionSyncSource, /document\.|querySelector(All)?\(|innerHTML|localStorage|sessionStorage/, 'deposit application service must not access UI or browser storage')
assert.match(revisionSource, /__SIZISNUR_DEPOSIT_RECONCILIATION_POLICY_FACTORY/)
assert.match(revisionSource, /__SIZISNUR_DEPOSIT_REPOSITORY_V5_FACTORY/)
assert.match(revisionSource, /__SIZISNUR_DEPOSIT_CORRECTION_SYNC_FACTORY/)
assert.match(transactionCalculatorSource, /getRules,/, 'transaction calculator must receive a narrow policy getter port rather than the entire core bridge')
assert.match(territoryFormsSource, /function mustahikRegionField\(/, 'presentation adapter must own the mustahik region form')
assert.match(territoryFormsSource, /function domicileFieldMarkup\(/, 'presentation adapter must own domicile markup')
assert.match(territoryFormsSource, /function refreshDomicileControls\(/, 'presentation adapter must own domicile DOM synchronization')
assert.doesNotMatch(territoryFormsSource, /\bdb\./, 'presentation adapter must not mutate or own database state')
assert.match(revisionSource, /__SIZISNUR_TERRITORY_FACTORY/, 'V5 composition root must resolve the territory domain explicitly')
assert.match(revisionSource, /__SIZISNUR_TERRITORY_FORMS_FACTORY/, 'V5 composition root must resolve the territory presentation adapter explicitly')
assert.match(revisionSource, /__SIZISNUR_TRANSACTION_CALCULATOR_FACTORY/, 'V5 composition root must inject its transaction calculator domain explicitly')
assert.doesNotMatch(revisionSource, /function (estimateZakat|transactionFormEstimate|transactionPaymentFromData|parseTransactionLineData)\s*\(/, 'transaction calculation implementations must remain outside the V5 composition root')
assert.match(platformAdminSource, /A\.onDatabaseReplace\(refreshDatabaseReference\)/, 'platform console must refresh its database reference')
assert.match(publicPortalSource, /A\.onDatabaseReplace\(/, 'public transparency portal must refresh its database reference')
assert.match(authenticationSource, /A\.onDatabaseReplace\(/, 'authentication flow must refresh its database reference')
assert.match(whatsappMagicLinkSource, /\/api\/auth\/whatsapp\/magic-link\/confirm/, 'WhatsApp Magic Link must use an explicit application confirmation endpoint')
assert.doesNotMatch(whatsappMagicLinkSource, /\/api\/notifications\/whatsapp|sendWhatsAppNotification/, 'the PWA must not expose a manual/general notification sender; a server-side worker owns delivery')
assert.match(whatsappMagicLinkSource, /function retryAfterSeconds\(/, 'the adapter must expose retry_after parsing for request responses')
assert.match(whatsappMagicLinkSource, /data-wa-magic-resend/, 'the adapter must wire the resend countdown to the WhatsApp link button')
assert.doesNotMatch(whatsappMagicLinkSource, /X-Device-Id|Authorization:\s*Basic/i, 'GOWA credentials must stay outside the browser bundle')

// These pages are rendered by V5. app.js retains only a tiny startup fallback,
// while the corresponding live V5 implementations remain registered.
const replacedPages = [
  ['dashboard', 'Ringkasan', 'dashboardV5'],
  ['tenantPage', 'Profil Lembaga', 'tenantPageV5'],
  ['schedulePage', 'Pelacakan Shift Amil', null],
  ['transactionsPage', 'Penerimaan Zakat', 'transactionsPageV5'],
  ['depositsPage', 'Bendahara & Setoran', 'depositsPageV5'],
  ['mustahikPage', 'Mustahik & Survei', 'mustahikPageV5'],
  ['allocationPage', 'Alokasi & Persetujuan', 'allocationPageV5'],
  ['distributionPage', 'Penyaluran Zakat', 'distributionPageV5'],
  ['reportsPage', 'Laporan & Statistik', 'reportsPageV5'],
  ['auditPage', 'Audit & Arsip', 'auditPageV5'],
  ['helpPage', 'Panduan', 'helpPageV5'],
]
for (const [functionName, label, liveFunction] of replacedPages) {
  const fallback = new RegExp(`function ${functionName}\\s*\\(\\)\\s*\\{\\s*return inactivePageFallback\\('${label.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}'\\)\\s*\\}`)
  assert.match(appSource, fallback, `${functionName} should only retain its V5 startup fallback`)
  if (liveFunction) {
    assert.match(revisionSource, new RegExp(`function ${liveFunction}\\s*\\(`), `${liveFunction} must remain as the active implementation`)
  }
}
assert.match(revisionSource, /A\.set\('dashboard',\s*dashboardV5\)/)
assert.match(revisionSource, /A\.set\('tenantPage',\s*tenantPageV5\)/)
assert.match(revisionSource, /A\.set\('transactionsPage',\s*transactionsPageV5\)/)
assert.match(revisionSource, /A\.set\('depositsPage',\s*depositsPageV5\)/)
assert.match(revisionSource, /A\.set\('allocationPage',\s*allocationPageV5\)/)
assert.match(revisionSource, /A\.set\('distributionPage',\s*distributionPageV5\)/)
assert.match(revisionSource, /A\.set\('reportsPage',\s*reportsPageV5\)/)
assert.match(revisionSource, /A\.set\('auditPage',\s*auditPageV5\)/)
assert.match(revisionSource, /A\.set\('helpPage',\s*helpPageV5\)/)

// Check that first-party scripts declared by index.html and shell-cache assets exist.
const indexSource = read('index.html')
const indexScripts = [...indexSource.matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map((match) => match[1])
assert.match(indexSource, /<base href="\/">/, 'deep links must resolve first-party assets from the application root')
assert.equal(indexScripts.at(-1), 'js/router.js', 'client router must load after all existing SPA modules')
const orderedTerritoryModules = ['js/app.js', 'js/domains/tenant-territories.js', 'js/domains/transaction-calculator.js', 'js/presentation/territory-forms.js', 'js/domains/deposits/reconciliation-policy.js', 'js/infrastructure/repositories/deposit-repository-v5.js', 'js/application/deposits/sync-after-correction.js', 'js/revision-v5.js']
const orderedTerritoryIndexes = orderedTerritoryModules.map((script) => indexScripts.indexOf(script))
assert.ok(orderedTerritoryIndexes.every((index) => index >= 0), 'all territory modules must be declared by the shell')
assert.deepEqual(orderedTerritoryIndexes, orderedTerritoryIndexes.map((_, index) => orderedTerritoryIndexes[0] + index), 'territory domain and presentation adapter must load between core and V5 in dependency order')
assert.ok(indexScripts.length > 0, 'index.html should declare the application scripts')
assert.ok(indexScripts.indexOf('js/whatsapp-magic-link.js') >= 0 && indexScripts.indexOf('js/whatsapp-magic-link.js') < indexScripts.indexOf('js/authentication.js'), 'WhatsApp adapter must load before authentication consumes it')
for (const src of indexScripts) assert.ok(fs.existsSync(path.join(root, src)), `index script ${src} must exist`)
const stylesheets = [...indexSource.matchAll(/<link[^>]+href=[\"']([^\"']+\"')[^>]*rel=[\"']stylesheet[\"']/g)].map((match) => match[1])
for (const href of stylesheets) assert.ok(fs.existsSync(path.join(root, href)), `stylesheet ${href} must exist`)
const shellBlock = serviceWorkerSource.match(/const SHELL = \[([\s\S]*?)\n\]/)?.[1] || ''
const shellAssets = [...shellBlock.matchAll(/[\"'](\.\/[^\"']+)[\"']/g)].map((match) => match[1])
assert.ok(shellAssets.length > 0, 'service worker shell should have cached resources')
for (const asset of ['./js/domains/tenant-territories.js', './js/domains/transaction-calculator.js', './js/presentation/territory-forms.js', './js/domains/deposits/reconciliation-policy.js', './js/infrastructure/repositories/deposit-repository-v5.js', './js/application/deposits/sync-after-correction.js', './js/whatsapp-magic-link.js']) assert.ok(shellAssets.includes(asset), `offline shell must cache runtime asset ${asset}`)
assert.match(serviceWorkerSource, /searchParams\.has\('wa_magic_token'\)/, 'Magic Link query URLs must bypass the service worker cache')
for (const asset of shellAssets) assert.ok(fs.existsSync(path.join(root, asset.slice(2))), `service worker resource ${asset} must exist`)
const manifest = JSON.parse(read('manifest.webmanifest'))
for (const item of [...(manifest.icons || []), ...(manifest.screenshots || [])]) assert.ok(fs.existsSync(path.join(root, item.src)), `PWA manifest asset ${item.src} must exist`)
assert.match(qrImageSource, /JSQR_LOCAL_URL\s*=\s*['"]\.\/js\/jsqr\.js['"]/, 'QR image reader must retain its local fallback decoder')
assert.match(serviceWorkerSource, /['"]\.\/js\/jsqr\.js['"]/, 'offline shell must cache the QR fallback decoder')

// Exercise the storage event with two independent tabs. Schema V5 data is accepted;
// a stale V4 payload is ignored so an old tab cannot overwrite the current database.
class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}

const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' }, 'toast-host': { innerHTML: '' } }
const documentListeners = {}
const windowListeners = {}
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', value: '', dataset: {} }) },
  addEventListener(type, listener) { (documentListeners[type] ||= []).push(listener) },
  querySelector() { return null },
  querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {} } },
}
const window = {
  localStorage,
  sessionStorage,
  crypto: crypto.webcrypto,
  addEventListener(type, listener) { (windowListeners[type] ||= []).push(listener) },
  scrollTo() {},
  open() { return null },
}
const context = {
  window, document, elements, localStorage, sessionStorage,
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set,
  Blob: function Blob() {}, URL: {}, FormData: function FormData() { return { entries() { return [] } } },
  setInterval() {}, clearInterval() {}, Intl, Number, String, Object, Array, RegExp, Error, Promise,
  setTimeout() { return 0 }, clearTimeout() {}, navigator: { onLine: true, userAgent: 'architecture-cleanup-test' },
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(`${appSource}\n;\n${territoryDomainSource}\n;\n${transactionCalculatorSource}\n;\n${territoryFormsSource}\n;\n${revisionSource}`, context, { timeout: 12000 })

const A = window.__SiZisNurBridge
assert.ok(A, 'the app bridge should initialize')
assert.ok((windowListeners.storage || []).length > 0, 'storage synchronization listener should be registered')
A.login('US-ADM', false)
let observedReplacement = null
const stopObserving = A.onDatabaseReplace((database) => { observedReplacement = database })
A.state.page = 'tenant'
A.render()

const currentDatabase = JSON.parse(JSON.stringify(A.db))
currentDatabase.tenants[0].name = 'Nama Lembaga dari Tab Lain'
const activeTenantId = A.tenantId()
const syncedRtCount = currentDatabase.rts.filter((item) => item.tenantId === activeTenantId && item.active !== false).length + 1
currentDatabase.rts.push({ id: 'RT-SYNC-ADDED', tenantId: activeTenantId, rwId: currentDatabase.rws.find((item) => item.tenantId === activeTenantId)?.id || '', name: 'RT Sinkronisasi', active: true })
for (const listener of windowListeners.storage) {
  listener({ key: A.DBKEY, newValue: JSON.stringify(currentDatabase) })
}
assert.equal(A.db.tenants[0].name, 'Nama Lembaga dari Tab Lain', 'V5 storage event should refresh the active database')
assert.equal(observedReplacement, A.db, 'all registered modules should be notified about the new database object')
const acceptedDatabaseReference = A.db
assert.ok(elements.app.innerHTML.includes('Nama Lembaga dari Tab Lain'), 'V5 renderer should use the replaced database after cross-tab synchronization')
assert.ok(elements.app.innerHTML.includes(`<div class="mini-item"><span>Jumlah RT</span><b>${syncedRtCount}</b></div>`), 'V5 renderer helpers must refresh their database reference after cross-tab synchronization')

const staleDatabase = JSON.parse(JSON.stringify(A.db))
staleDatabase.version = 4
staleDatabase.tenants[0].name = 'Data Lama yang Tidak Boleh Menimpa'
for (const listener of windowListeners.storage) {
  listener({ key: A.DBKEY, newValue: JSON.stringify(staleDatabase) })
}
assert.equal(A.db.version, 5, 'legacy schema V4 should not replace the current V5 database')
assert.equal(A.db.tenants[0].name, 'Nama Lembaga dari Tab Lain', 'legacy schema V4 must not overwrite current tenant data')
assert.equal(observedReplacement, acceptedDatabaseReference, 'legacy schema V4 must not notify database subscribers')
stopObserving()

console.log('PASS — domain setoran, repository V5, application service, renderer aktif V5, aset shell offline, dan sinkronisasi antar-tab terverifikasi')
