const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const { TextEncoder } = require('node:util')
process.env.TZ = 'Asia/Jakarta'

const root = path.join(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest = { html: () => elements.app.innerHTML, modalHtml: () => elements["modal-root"].innerHTML };\nrender();\n})();',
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
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' }, 'toast-host': { innerHTML: '' } }
const documentListeners = {}
const windowListeners = {}
const document = {
  body: { classList: createClassList(), appendChild() {} },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {}, value: '' }) },
  addEventListener(type, listener) { (documentListeners[type] ||= []).push(listener) },
  querySelector() { return null },
  querySelectorAll() { return [] },
  createElement(tag) { return { tagName: tag.toUpperCase(), style: {}, click() {}, remove() {} } },
}
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener(type, listener) { (windowListeners[type] ||= []).push(listener) },
  scrollTo() {}, open() { return null },
}
const context = {
  window, document, elements, localStorage, sessionStorage,
  navigator: { onLine: true, userAgent: 'transaction-actor-scope-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob,
  URL: { createObjectURL() { return 'blob:test' }, revokeObjectURL() {} },
  FormData: function FormData() {}, TextEncoder, Uint8Array, DataView,
  setInterval() { return 1 }, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 10000 })

const bridge = window.__SiZisNurBridge
const app = window.__SiZisNurTest
const db = bridge.db

// Profile metadata is only used by the presentation preview; actor and transaction IDs stay unchanged.
const operatorProfile = db.users.find((item) => item.id === 'US-OPR')
operatorProfile.name = 'Operator Penguji'
operatorProfile.callName = 'Dika'
operatorProfile.photoUrl = 'https://example.test/operator.jpg'
const amilProfile = db.users.find((item) => item.id === 'US-AML')
amilProfile.name = 'Amil Penguji'
amilProfile.callName = 'Udin'
amilProfile.photoUrl = 'https://example.test/amil.jpg'
const publicPersonProfile = db.persons.find((item) => item.id === 'PS-01' && item.tenantId === 'TN-ANNUR')
if (publicPersonProfile) { publicPersonProfile.callName = 'Pak Deni'; publicPersonProfile.photoUrl = 'https://example.test/public.jpg' }

function addTransaction(id, fields = {}) {
  const tx = {
    id, tenantId: 'TN-ANNUR', periodId: 'PR-1447', serial: id,
    personId: 'PS-01', status: 'paid', createdAt: '2026-12-04T02:00:00.000Z',
    lines: [{ category: 'Zakat Fitrah', type: 'uang', value: 100000 }],
    ...fields,
  }
  db.transactions.push(tx)
  return tx
}
async function clickV5(key, id = '') {
  const button = { dataset: { v5Action: key, id } }
  button.closest = (selector) => selector === '[data-v5-action]' ? button : null
  const event = { target: button, preventDefault() {}, stopPropagation() {} }
  for (const listener of documentListeners.click || []) await listener(event)
}
function idsForCurrentActor() { return Array.from(bridge.scoped('transactions'), (tx) => tx.id).sort() }
function html() { return app.html() }

;(async () => {
// Seed one active period and distinct records for each source/actor path.
db.periods.push({ id: 'PR-1447', tenantId: 'TN-ANNUR', name: 'Ramadan 1447 H', status: 'aktif', openedAt: '2026-03-05' })
const amilInput = addTransaction('TX-AMIL-INPUT', { recordedBy: 'US-AML', operatorId: 'US-AML', source: 'counter', sourceLabel: 'Amil (AK)', status: 'pending' })
const operatorInputAmilApproved = addTransaction('TX-OPERATOR-INPUT', { recordedBy: 'US-OPR', operatorId: 'US-OPR', handledBy: 'US-AML', verifiedBy: 'US-AML', status: 'paid' })
const secondAmilInput = addTransaction('TX-AMIL2-INPUT', { recordedBy: 'US-AML2', operatorId: 'US-AML2', source: 'counter', sourceLabel: 'Amil (AK)', status: 'pending' })
const secondAmilApproved = addTransaction('TX-AMIL2-APPROVED', { handledBy: 'US-AML2', verifiedBy: 'US-AML2', status: 'paid' })
const publicPending = addTransaction('TX-PUBLIC-PENDING', { recordedBy: null, operatorId: null, handledBy: null, verifiedBy: null, source: 'public-intake', sourceLabel: 'Publik (MD)', status: 'pending', expiresAt: '2027-01-01T00:00:00.000Z' })
const bendaharaTx = addTransaction('TX-BENDAHARA-SETORAN', { recordedBy: null, operatorId: null, handledBy: 'US-PTG', status: 'disetor' })
const otherBendaharaTx = addTransaction('TX-BENDAHARA-LAIN', { recordedBy: null, operatorId: null, handledBy: 'US-PTG', status: 'disetor' })
const volunteerTx = addTransaction('TX-RELAWAN-LINKED', { recordedBy: null, operatorId: null, handledBy: null, status: 'paid' })
const unrelatedVolunteerTx = addTransaction('TX-RELAWAN-UNLINKED', { recordedBy: null, operatorId: null, handledBy: null, status: 'paid' })
const otherTenantTx = addTransaction('TX-OTHER-TENANT', { tenantId: 'TN-ALHIKMAH', periodId: 'PR-T2', handledBy: 'US-T2', status: 'paid' })

// Bendahara ownership is attached to the deposit workflow, not guessed from the Amil/source label.
db.users.push({ id: 'US-BEN2', tenantId: 'TN-ANNUR', name: 'Bendahara Kedua', role: 'Bendahara', active: true })
db.deposits.push({ id: 'ST-BEN-OWN', tenantId: 'TN-ANNUR', periodId: 'PR-1447', amilId: 'US-AML', shiftId: 'SH-BEN-OWN', transactionIds: [bendaharaTx.id], createdBy: 'US-BEN', status: 'menunggu', createdAt: '2026-12-04T02:10:00.000Z' })
db.deposits.push({ id: 'ST-BEN-OTHER', tenantId: 'TN-ANNUR', periodId: 'PR-1447', amilId: 'US-AML2', shiftId: 'SH-BEN-OTHER', transactionIds: [otherBendaharaTx.id], createdBy: 'US-BEN2', status: 'menunggu', createdAt: '2026-12-04T02:10:00.000Z' })

// Relawan only sees transaction records with an explicit distribution/batch association.
db.batches.push({ id: 'BT-REL-OWN', tenantId: 'TN-ANNUR', periodId: 'PR-1447', allocationId: 'AL-001', name: 'Batch Relawan 01', volunteerId: 'US-REL', itemIds: ['MS-01'], transactionIds: [volunteerTx.id] })
db.distributions.push({ id: 'DS-REL-OWN', tenantId: 'TN-ANNUR', periodId: 'PR-1447', allocationId: 'AL-001', batchId: 'BT-REL-OWN', mustahikId: 'MS-01', transactionId: volunteerTx.id, deliveredBy: 'US-REL', status: 'tersalurkan' })
db.batches.push({ id: 'BT-REL-OTHER', tenantId: 'TN-ANNUR', periodId: 'PR-1447', allocationId: 'AL-001', name: 'Batch Relawan Lain', volunteerId: 'US-PTG', itemIds: ['MS-02'] })

// Operator: only records entered by the logged-in Operator; Amil approval does not broaden Operator scope.
bridge.login('US-OPR')
assert.deepEqual(idsForCurrentActor(), [operatorInputAmilApproved.id].sort())
bridge.navigate('transactions')
assert.ok(html().includes(operatorInputAmilApproved.serial))
assert.ok(!html().includes(amilInput.serial))
assert.ok(!html().includes(publicPending.serial))
assert.ok(html().includes('Transaksi yang Anda input'))
assert.match(html(), /data-identity-peek-name="Operator Penguji"/, 'the transaction source preview resolves its exact Operator account')
assert.match(html(), /data-identity-peek-call-name="Dika"/, 'the preview carries an optional call-name')
assert.match(html(), /data-identity-peek-role="Operator"/, 'the preview displays the source actor role')
assert.match(html(), /data-identity-peek-photo="https:\/\/example\.test\/operator\.jpg"/, 'the preview carries the configured profile photo URL')
assert.equal(bridge.identityPeekUser('US-T2'), '—', 'identity previews must not resolve a user from another tenant')

// Amil: union of own input and own approval, including transactions first entered by another source.
bridge.login('US-AML')
assert.deepEqual(idsForCurrentActor(), [amilInput.id, operatorInputAmilApproved.id].sort())
bridge.navigate('transactions')
assert.ok(html().includes(amilInput.serial))
assert.ok(html().includes(operatorInputAmilApproved.serial))
assert.ok(!html().includes(secondAmilInput.serial))
assert.ok(!html().includes(publicPending.serial))
assert.ok(html().includes('Transaksi yang Anda input, sahkan, atau tolak'))
assert.match(html(), /data-identity-peek-name="Amil Penguji"/, 'the Amil source preview resolves the exact Amil account')

// A pending public transaction remains discoverable through explicit QR/serial lookup for Amil verification.
db.shiftSessions.push({ id: 'SH-AML-OPEN', tenantId: 'TN-ANNUR', amilId: 'US-AML', openedAt: '2026-12-04T02:00:00.000Z', status: 'open' })
document.getElementById('amil-scan-token').value = publicPending.serial
await clickV5('amil-scan')
assert.ok(document.getElementById('amil-scan-result').innerHTML.includes('Transaksi ditemukan'), 'Amil can explicitly scan a pending transaction outside their normal list')
await clickV5('amil-verify-open', publicPending.id)
assert.ok(app.modalHtml().includes('Verifikasi transaksi'), 'Amil can open the approval flow for an explicitly scanned transaction')

// After approval, the transaction is attributed to that Amil and enters that Amil's visible set.
publicPending.handledBy = 'US-AML'
publicPending.verifiedBy = 'US-AML'
publicPending.status = 'paid'
assert.ok(idsForCurrentActor().includes(publicPending.id))

// A second Amil sees only their input or approval, not the first Amil's activity.
bridge.login('US-AML2')
assert.deepEqual(idsForCurrentActor(), [secondAmilInput.id, secondAmilApproved.id].sort())
bridge.navigate('transactions')
assert.ok(html().includes(secondAmilInput.serial) && html().includes(secondAmilApproved.serial))
assert.ok(!html().includes(amilInput.serial))
assert.ok(!html().includes(operatorInputAmilApproved.serial))

// Bendahara sees only transaction detail associated with their own deposit records.
bridge.login('US-BEN')
assert.deepEqual(idsForCurrentActor(), [bendaharaTx.id].sort())
assert.deepEqual(Array.from(bridge.scoped('deposits'), (deposit) => deposit.id), ['ST-BEN-OWN'])
bridge.navigate('deposits')
assert.ok(html().includes('ST-BEN-OWN'))
assert.ok(!html().includes('ST-BEN-OTHER'))

// The handover work queue intentionally remains cross-actor so a Bendahara can take ownership of a closed shift.
const queuedTx = addTransaction('TX-QUEUE-READY', { handledBy: 'US-AML2', verifiedBy: 'US-AML2', status: 'paid', shiftId: 'SH-QUEUE' })
db.shiftSessions.push({ id: 'SH-QUEUE', tenantId: 'TN-ANNUR', amilId: 'US-AML2', openedAt: '2026-12-04T01:00:00.000Z', status: 'closed', closedAt: '2026-12-04T02:00:00.000Z' })
bridge.navigate('deposits')
assert.ok(html().includes('Menunggu serah terima'))
assert.ok(html().includes('1</strong>') || html().includes('>1<'), 'tenant-wide closed-shift queue remains available to the Bendahara')
assert.ok(!idsForCurrentActor().includes(queuedTx.id), 'queue visibility does not leak the transaction into the Bendahara detail scope')

// A different Bendahara sees only their own deposits and associated transactions.
bridge.login('US-BEN2')
assert.deepEqual(idsForCurrentActor(), [otherBendaharaTx.id].sort())
assert.deepEqual(Array.from(bridge.scoped('deposits'), (deposit) => deposit.id), ['ST-BEN-OTHER'])

// Relawan's future transaction linkage is explicit; unlinked institution transactions remain hidden.
bridge.login('US-REL')
assert.deepEqual(idsForCurrentActor(), [volunteerTx.id].sort())
assert.deepEqual(Array.from(bridge.scoped('batches'), (batch) => batch.id), ['BT-REL-OWN'])
assert.deepEqual(Array.from(bridge.scoped('distributions'), (distribution) => distribution.id), ['DS-REL-OWN'])
assert.ok(!idsForCurrentActor().includes(unrelatedVolunteerTx.id))

// Admin and Pengurus can still see every transaction source in their active institution.
for (const userId of ['US-ADM', 'US-PGR']) {
  bridge.login(userId)
  const visible = idsForCurrentActor()
  for (const tx of db.transactions.filter((item) => item.tenantId === 'TN-ANNUR')) assert.ok(visible.includes(tx.id), `${userId} should see ${tx.id}`)
  assert.ok(!visible.includes(otherTenantTx.id), 'cross-tenant isolation remains in place')
  assert.equal(bridge.can('transactions'), true)
  bridge.navigate('transactions')
  assert.ok(html().includes(publicPending.serial), `${userId} can review public source transactions`)
  assert.ok(html().includes('Semua sumber transaksi pada lembaga aktif'))
  assert.ok(!html().includes('Scan QR transaksi'), 'Admin/Pengurus remain read-only and cannot take over Amil verification')
  assert.ok(!html().includes('Input transaksi konter'), 'Admin/Pengurus remain read-only on the transaction page')
}

// Receipt authorization follows the same actor visibility rule (Muzakki retains the separate membership guard).
bridge.login('US-OPR')
assert.equal(window.__SIZISNUR_TRANSACTION_ACCESS.canView(operatorInputAmilApproved), true)
assert.equal(window.__SIZISNUR_TRANSACTION_ACCESS.canView(amilInput), false)
bridge.login('US-AML')
assert.equal(window.__SIZISNUR_TRANSACTION_ACCESS.canView(publicPending), true)
bridge.login('US-BEN2')
assert.equal(window.__SIZISNUR_TRANSACTION_ACCESS.canView(bendaharaTx), false)

console.log('OK: transaction scope follows input/approval actors; Amil QR intake, Bendahara handover queue, Relawan linkage, Admin/Pengurus global read access, and tenant isolation are covered.')
})().catch((error) => { console.error(error); process.exitCode = 1 })
