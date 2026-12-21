const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')

const root = path.resolve(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest={html:()=>elements.app.innerHTML};\nrender();\n})();'
)
for (const file of ['js/domains/tenant-territories.js', 'js/domains/transaction-calculator.js', 'js/presentation/territory-forms.js', 'js/revision-v5.js', 'js/platform-admin.js', 'js/public-portal.js', 'js/prototype-settings.js']) {
  source += `\n;\n${fs.readFileSync(path.join(root, file), 'utf8')}`
}

class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}
const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' }, 'toast-host': { innerHTML: '' } }
const eventListeners = {}
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '' }) },
  addEventListener(type, callback) { (eventListeners[type] ||= []).push(callback) }, querySelector() { return null }, querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {}, set textContent(value) { this._text = value } } },
}
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener() {}, scrollTo() {}, open() { return null },
}
const context = {
  window, document, elements, localStorage, sessionStorage,
  console, Date, Math, JSON, Map, Set, Blob: function Blob() {}, URL: {},
  FormData: function FormData() { this.get = () => '' }, setInterval() {}, clearInterval() {},
  Intl, Number, String, Object, Array, RegExp, Error, Promise, TextEncoder,
  setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 15000 })

const A = window.__SiZisNurBridge
const settings = window.__SIZISNUR_PROTOTYPE_SETTINGS
const rootAccountId = 'PA-SIZISNUR-ROOT'
assert.ok(settings, 'prototype settings module should be loaded')
assert.ok(A.db.platformAdmins.some((item) => item.id === rootAccountId))
assert.equal(A.db.tenants.length, 1, 'Masjid An-Nur is the default one-institution dataset')
assert.equal(A.db.tenants[0].id, 'TN-ANNUR')
assert.equal(A.db.datasetProfile, 'annur-default')
assert.ok((A.db.rules || []).every((rule) => !Object.hasOwn(rule, 'monthlyIncentive') && !Object.hasOwn(rule, 'method')), 'current seed contains no retired incentive settings')
assert.equal(A.db.transactions.length, 0, 'default seed must not preload workspace transactions')
assert.equal(A.db.mustahiks.length, 129)
assert.ok(A.db.users.some((item) => item.tenantId === 'TN-ANNUR' && item.role === 'Admin'), 'default seed retains the institution Admin account')
assert.ok(A.db.users.some((item) => item.tenantId === 'TN-ANNUR' && item.role === 'Muzakki'), 'default seed retains the Muzakki login')
assert.ok(A.db.muzakki.length > 0, 'default seed retains existing Muzakki records')
assert.ok(A.db.accounts.length > 0, 'default seed retains Muzakki account profiles')
for (const key of ['periods', 'transactions', 'deposits', 'allocations', 'distributions', 'schedule', 'notifications', 'notificationCampaigns', 'audit', 'batches', 'shiftSessions', 'corrections', 'journalEntries', 'syncQueue', 'periodReports', 'publicIntakeLinks', 'authOtpChallenges']) {
  assert.deepEqual(Array.from(A.db[key] || []), [], `default ${key} collection should start empty`)
}
assert.equal(A.db.applications.length, 0)
const prototypeSettingsSource = fs.readFileSync(path.join(root, 'js/prototype-settings.js'), 'utf8')
assert.ok(!prototypeSettingsSource.includes('new MutationObserver('), 'settings page must not install a subtree observer that can recursively replace the root DOM')
assert.ok(fs.readFileSync(path.join(root, 'js/platform-admin.js'), 'utf8').includes("if (tab === 'prototype-settings')"), 'prototype settings must be a native platform tab')
const seedMustahiks = A.seed().mustahiks
const seedHash = crypto.createHash('sha256').update(JSON.stringify(seedMustahiks)).digest('hex')
assert.equal(seedHash, '1c2f58be1c78a145049da402198d9e8b1c15c4ca72aa6a36b87b7ed816a19e21', 'Mustahik seed baseline reflects removal of the unused registration number')
assert.ok(seedMustahiks.every((item) => !Object.hasOwn(item, 'registrationNo')), 'new seed records no longer carry an unused registration number')

// Current landing copy lists the seven tenant roles, with platform root kept separate.
A.state.page = 'landing'
A.render()
const landing = window.__SiZisNurTest.html()
assert.ok(landing.includes('Tujuh aktor lembaga, plus satu pengelola platform.'))
for (const role of ['Admin', 'Muzakki', 'Operator', 'Amil', 'Bendahara', 'Relawan', 'Pengurus']) assert.ok(landing.includes(`<span>${role}</span>`))
assert.ok(!landing.includes('Jelajahi enam role'))

// Only the platform root can open or execute the global prototype controls.
A.login('US-ADM', false)
assert.throws(() => settings.resetToDefault({ reload: false }), /hanya tersedia untuk Admin SiZisNur/i, 'tenant Admin must not execute global resets')
A.state.page = 'help'; A.render()
assert.ok(!window.__SiZisNurTest.html().includes('data-action="reset-demo"'), 'tenant admin help must not expose global reset')
A.state.page = 'audit'; A.render()
assert.ok(!window.__SiZisNurTest.html().includes('data-action="reset-demo"'), 'tenant admin audit must not expose global reset')
A.login(rootAccountId, false)
assert.equal(A.state.page, 'platform-admin')
assert.ok(window.__SiZisNurTest.html().includes('data-root-tab="prototype-settings"'), 'root navigation should include prototype settings')
// Exercise the real delegated root-tab navigation, not only direct state mutation.
const clickRootTab = (tabName) => {
  const tab = { dataset: { rootTab: tabName } }
  const event = { target: { closest(selector) { return selector === '[data-root-tab]' ? tab : null } } }
  for (const listener of eventListeners.click || []) listener(event)
}
clickRootTab('prototype-settings')
assert.equal(A.state.platformTab, 'prototype-settings')
let page = window.__SiZisNurTest.html()
assert.ok(page.includes('Pengaturan Prototype'), 'native root navigation should render the settings page immediately')
clickRootTab('overview')
assert.equal(A.state.platformTab, 'overview')
assert.ok(window.__SiZisNurTest.html().includes('Ringkasan'), 'leaving settings should return to overview without a DOM observer')
clickRootTab('prototype-settings')
page = window.__SiZisNurTest.html()
for (const text of ['Pengaturan Prototype', 'Ekspor cadangan lengkap', 'Impor cadangan', 'Reset ke dataset default', 'Hapus semua data simulasi', 'Dataset Multi-Lembaga', 'Dataset Masjid An-Nur', 'Pemeriksaan integritas sederhana']) {
  assert.ok(page.includes(text), `settings page should show ${text}`)
}
assert.ok(page.includes('Reset ke dataset default'))
assert.ok(page.includes('Hapus semua data'))
const clickProtoAction = (action) => {
  const button = { dataset: { protoAction: action } }
  const event = { target: { closest(selector) { return selector === '[data-proto-action]' ? button : null } } }
  for (const listener of eventListeners.click || []) listener(event)
}
clickProtoAction('ask-reset')
assert.ok(window.__SiZisNurTest.html().includes('Ketik <b>RESET DEFAULT</b>'))
clickProtoAction('cancel-confirm')
clickProtoAction('ask-clear')
assert.ok(window.__SiZisNurTest.html().includes('Ketik <b>HAPUS SEMUA</b>'))
clickProtoAction('cancel-confirm')

const liveDb = A.db
A.db.platformAdmins.find((item) => item.id === rootAccountId).passwordAuth = { algorithm: 'PBKDF2-SHA256', salt: 'root-salt', hash: 'root-hash', iterations: 1 }
const rootPasswordAuth = JSON.stringify(A.db.platformAdmins.find((item) => item.id === rootAccountId).passwordAuth)
const oldTransactionCount = liveDb.transactions.length
assert.equal(oldTransactionCount, 0, 'workspace is empty before test-specific records are added')
const baselineMustahikJson = JSON.stringify(liveDb.mustahiks)
assert.equal(settings.integrityReport().issues, 0, 'default seed should have no orphaned transaction/tenant relationships')

// Reset restores current seed, including Mustahik rows, without replacing the DB object.
const resetSummary = settings.resetToDefault({ reload: false })
assert.equal(A.db, liveDb, 'database object reference must remain stable for other modules')
assert.equal(resetSummary.tenants, 1)
assert.equal(resetSummary.mustahiks, 129)
assert.equal(JSON.stringify(A.db.mustahiks), baselineMustahikJson, 'reset must restore the unchanged Mustahik seed')
assert.equal(A.db.users.some((item) => item.id === 'US-REL'), true, 'Relawan is part of the An-Nur dataset, not a globally recreated account')
assert.equal(JSON.stringify(A.db.platformAdmins.find((item) => item.id === rootAccountId).passwordAuth), rootPasswordAuth, 'reset preserves the existing Root credential')
assert.equal(A.db.datasetProfile, 'annur-default')
assert.equal(A.user().id, rootAccountId, 'root session remains active after reset')

// Export and import round-trip restores the complete V5 database.
A.db.transactions.push({ id: 'TR-TEST-ONLY', tenantId: 'TN-ANNUR', periodId: 'PR-1447', serial: 'TEST-001', personId: 'PS-01', lines: [], status: 'tercatat' })
A.persist()
A.db.ruleHistory = [{ id: 'RH-BACKUP-TEST', tenantId: 'TN-ANNUR', version: 1, action: 'baseline', rules: { moneyRate: 45000, weights: { fakir: 50, miskin: 35, mualaf: 15 } } }]
A.db.rules[0].historyId = 'RH-BACKUP-TEST'
A.db.rules[0].version = 1
A.persist()
const exported = settings.backupPayload()
assert.equal(exported.format, 'SIZISNUR-PROTOTYPE-BACKUP')
assert.equal(exported.data.ruleHistory[0].id, 'RH-BACKUP-TEST', 'full backup must include tariff history')
const legacyBackupWithoutRuleHistory = JSON.parse(JSON.stringify(exported.data))
delete legacyBackupWithoutRuleHistory.ruleHistory
assert.deepEqual(Array.from(settings.normalizeImportedDatabase(legacyBackupWithoutRuleHistory).ruleHistory), [], 'older V5 backups initialize the new tariff history collection')
const disabledRootBackup = JSON.parse(JSON.stringify(exported))
disabledRootBackup.data.platformAdmins[0].active = false
disabledRootBackup.data.platformAdmins[0].scope = 'tenant'
disabledRootBackup.data.platformAdmins[0].role = 'Admin'
disabledRootBackup.data.users.push({ id: rootAccountId, tenantId: 'TN-ANNUR', role: 'Admin' })
const safeImported = settings.parseBackup(disabledRootBackup)
const retiredIncentiveBackup = JSON.parse(JSON.stringify(exported.data))
retiredIncentiveBackup.rules[0].monthlyIncentive = 500000
retiredIncentiveBackup.rules[0].method = 'Metode kehadiran lama'
const normalizedRetiredBackup = settings.normalizeImportedDatabase(retiredIncentiveBackup)
assert.ok(normalizedRetiredBackup.rules.every((rule) => !Object.hasOwn(rule, 'monthlyIncentive') && !Object.hasOwn(rule, 'method')), 'legacy incentive rule fields are stripped during backup import')
assert.equal(safeImported.platformAdmins[0].active, true, 'import normalization must preserve root access')
assert.equal(safeImported.platformAdmins[0].scope, 'platform')
assert.ok(!safeImported.users.some((item) => item.id === rootAccountId), 'root account must not be imported into tenant users')
assert.equal(exported.data.transactions.length, oldTransactionCount + 1)
const expectedNormalizedImport = settings.normalizeImportedDatabase(exported.data)
assert.equal(expectedNormalizedImport.transactions.find((item) => item.id === 'TR-TEST-ONLY').status, 'pending', 'legacy Tercatat transaction statuses are migrated to the supported Pending state on import')
assert.equal(expectedNormalizedImport.transactions.find((item) => item.id === 'TR-TEST-ONLY').expiresAt, '1970-01-01T00:00:00.000Z', 'legacy transaction without a timestamp expires immediately rather than remaining actionable indefinitely')
const expectedImported = JSON.stringify(expectedNormalizedImport)
settings.prepareImport(JSON.stringify(exported))
assert.ok(window.__SiZisNurTest.html().includes('KONFIRMASI IMPOR'))
settings.clearAllData({ reload: false })
assert.equal(A.db.tenants.length, 0)
assert.equal(A.db.mustahiks.length, 0)
assert.deepEqual(Array.from(A.db.ruleHistory || []), [], 'clear-all initializes an empty tariff policy history collection')
for (const key of ['accounts','households','muzakkiMemberships','supportTickets','journalEntries','syncQueue','periodReports','areas','rws','rts']) assert.deepEqual(Array.from(A.db[key] || []), [], `${key} should be an empty initialized collection after clear-all`)
assert.equal(A.db.platformAdmins.length, 1)
assert.equal(A.db.platformAdmins[0].id, rootAccountId)
assert.equal(JSON.stringify(A.db.platformAdmins[0].passwordAuth), rootPasswordAuth, 'clear-all preserves Root login credentials')
assert.equal(A.user().id, rootAccountId)
settings.prepareImport(exported)
settings.applyImport({ reload: false })
assert.equal(JSON.stringify(A.db), JSON.stringify(settings.normalizeImportedDatabase(exported.data)), 'import should restore exact database contents after schema normalization')
assert.equal(A.db.transactions.length, oldTransactionCount + 1)
assert.equal(A.db.mustahiks.length, 129)

// Dataset presets are explicit and mutually exclusive. The multi-tenant one
// retains both mosque profiles but no sample workspace records; the default
// dataset contains only Masjid An-Nur and keeps its 129 synthetic Mustahik rows.
const multiSummary = settings.loadDatasetPreset('multi-tenant', { reload: false })
assert.equal(multiSummary.tenants, 2)
assert.equal(multiSummary.applications, 0)
assert.deepEqual(A.db.tenants.map((item) => item.id).sort(), ['TN-ALHIKMAH', 'TN-ANNUR'])
assert.equal(A.db.applications.length, 0, 'the Multi-Lembaga preset starts with no sample application requests')
assert.equal(A.db.datasetProfile, 'multi-tenant')
assert.deepEqual(A.db.periods, [], 'Multi-Lembaga has no active or draft periods')
for (const key of ['transactions', 'deposits', 'allocations', 'distributions', 'schedule', 'notifications', 'notificationCampaigns', 'audit', 'batches', 'shiftSessions', 'corrections', 'journalEntries', 'syncQueue', 'periodReports', 'publicIntakeLinks', 'authOtpChallenges']) {
  assert.deepEqual(Array.from(A.db[key] || []), [], `Multi-Lembaga ${key} collection should be empty`)
}
assert.equal(A.db.mustahiks.length, 129)
assert.equal(A.db.platformAdmins.length, 1)
assert.equal(JSON.stringify(A.db.platformAdmins[0].passwordAuth), rootPasswordAuth)
assert.equal(A.db.accounts.some((item) => item.id === 'ACC-MZK-01'), true, 'multi-tenant demo Muzakki account is rebuilt')
assert.deepEqual(A.db.muzakkiMemberships.map((item) => item.tenantId).sort(), ['TN-ALHIKMAH', 'TN-ANNUR'])
assert.equal(A.db.areas.length, 2, 'both tenants have an administrative master area')
assert.equal(A.db.rws.filter((item) => item.tenantId === 'TN-ALHIKMAH').length, 2)
assert.equal(A.db.rts.filter((item) => item.tenantId === 'TN-ALHIKMAH').length, 15)
const annurSummary = settings.loadDatasetPreset('annur-default', { reload: false })
assert.equal(annurSummary.tenants, 1)
assert.equal(A.db.tenants[0].id, 'TN-ANNUR')
assert.equal(A.db.applications.length, 0)
assert.equal(A.db.datasetProfile, 'annur-default')
assert.deepEqual(A.db.periods, [], 'An-Nur reset has no active or draft periods')
for (const key of ['transactions', 'deposits', 'allocations', 'distributions']) assert.deepEqual(Array.from(A.db[key] || []), [], `An-Nur ${key} collection should be empty`)
assert.equal(A.db.platformAdmins.length, 1)
assert.equal(JSON.stringify(A.db.platformAdmins[0].passwordAuth), rootPasswordAuth)
assert.equal(A.db.accounts.some((item) => item.id === 'ACC-MZK-01'), true, 'Annur dataset restores the personal demo account')
assert.deepEqual(A.db.muzakkiMemberships.map((item) => item.tenantId), ['TN-ANNUR'], 'Annur dataset restores only the An-Nur membership')
assert.equal(A.db.areas.length, 1)
assert.equal(A.db.rws.filter((item) => item.tenantId === 'TN-ANNUR').length, 1)
assert.equal(A.db.rts.filter((item) => item.tenantId === 'TN-ANNUR').length, 6)
assert.throws(() => settings.loadDatasetPreset('unknown', { reload: false }), /Dataset tidak dikenal/)

// Invalid imports must fail before any live data is changed.
const beforeInvalidImport = JSON.stringify(A.db)
assert.throws(() => settings.prepareImport('{not json'), /JSON yang valid/)
assert.throws(() => settings.prepareImport({ version: 4, tenants: [], users: [], persons: [], mustahiks: [], transactions: [] }), /Versi database tidak didukung/)
assert.equal(JSON.stringify(A.db), beforeInvalidImport)

// Clear-all removes all simulated operational collections but preserves the root access account.
const cleared = settings.clearAllData({ reload: false })
assert.deepEqual(JSON.parse(JSON.stringify(cleared)), { tenants: 0, users: 0, transactions: 0, mustahiks: 0, rootAccounts: 1 })
assert.equal(A.db.tenants.length, 0)
assert.equal(A.db.users.length, 0)
assert.equal(A.db.transactions.length, 0)
assert.equal(A.db.mustahiks.length, 0)
assert.deepEqual(Array.from(A.db.ruleHistory || []), [], 'clear-all initializes an empty tariff policy history collection')
for (const key of ['accounts','households','muzakkiMemberships','supportTickets','journalEntries','syncQueue','periodReports','areas','rws','rts']) assert.deepEqual(Array.from(A.db[key] || []), [], `${key} should be an empty initialized collection after clear-all`)
assert.equal(A.db.platformAdmins.length, 1)
assert.equal(A.db.users.length, 0, 'clear-all removes every tenant user, including the orphaned US-REL account')
assert.equal(A.db.datasetProfile, 'empty')
assert.equal(JSON.stringify(A.db.platformAdmins[0].passwordAuth), rootPasswordAuth, 'clear-all retains the current root password hash')
assert.equal(settings.integrityReport().issues, 0, 'empty database must have no orphan references')
assert.equal(A.user().id, rootAccountId)
assert.ok(window.__SiZisNurTest.html().includes('Pengaturan Prototype'), 'root remains in prototype settings after clearing all demo data')

console.log('PASS — halaman pengaturan prototype, ekspor/impor JSON, reset seed, hapus semua data, integritas referensi, sesi root, dan perlindungan dataset Mustahik tervalidasi')
