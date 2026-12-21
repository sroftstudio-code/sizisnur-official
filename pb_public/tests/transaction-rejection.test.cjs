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
  scrollTo() {}, open() { return null }, confirm() { return true },
}
const context = {
  window, document, elements, localStorage, sessionStorage,
  navigator: { onLine: true, userAgent: 'transaction-rejection-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob,
  URL: { createObjectURL() { return 'blob:test' }, revokeObjectURL() {} },
  FormData: function FormData(form) {
    const fields = form?.fields || {}
    this.entries = function* entries() { yield* Object.entries(fields) }
  },
  TextEncoder, Uint8Array, DataView,
  setInterval() { return 1 }, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 10000 })

const bridge = window.__SiZisNurBridge
const app = window.__SiZisNurTest
const db = bridge.db
db.periods.push({ id: 'PR-1447', tenantId: 'TN-ANNUR', name: 'Ramadan 1447 H', status: 'aktif', openedAt: '2026-03-05' })
const future = (minutes = 90) => new Date(Date.now() + minutes * 60 * 1000).toISOString()
const recent = (minutes = 5) => new Date(Date.now() - minutes * 60 * 1000).toISOString()

function addPending(id, fields = {}) {
  const tx = {
    id, tenantId: 'TN-ANNUR', periodId: 'PR-1447', serial: `SN-${id}`,
    personId: 'PS-04', status: 'pending', source: 'counter', sourceLabel: 'Konter (OP)',
    recordedBy: 'US-OPR', operatorId: 'US-OPR', createdAt: recent(), expiresAt: future(),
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

async function submitCounterTransaction(fields) {
  const form = {
    dataset: { v5Form: 'operator-transaction', defaultFitrahCount: '1', syncFitrahCount: 'no' },
    fields,
    matches(selector) { return selector === 'form' },
    querySelector() { return null },
    closest(selector) {
      if (selector === 'form[data-v5-form]' || selector === 'form') return this
      if (selector === '.modal') return {}
      return null
    },
  }
  const event = { target: form, preventDefault() {}, stopPropagation() {} }
  for (const listener of documentListeners.submit || []) await listener(event)
}

async function submitReject(id, reason = 'Nominal salah saat input konter') {
  const form = {
    dataset: { v5Form: 'transaction-reject', id },
    fields: { reason, confirmReject: 'yes' },
    closest(selector) {
      if (selector === 'form[data-v5-form]') return this
      if (selector === '.modal') return {}
      return null
    },
  }
  const event = { target: form, preventDefault() {}, stopPropagation() {} }
  for (const listener of documentListeners.submit || []) await listener(event)
}

function currentActorTransactionIds() {
  return Array.from(bridge.scoped('transactions'), (tx) => tx.id)
}
function html() { return app.html() }

;(async () => {
  // Operator may reject only their own Pending transaction, and only before Amil/shift/deposit processing.
  const operatorPending = addPending('TX-REJECT-OP')
  const otherOperatorPending = addPending('TX-OTHER-OP', { personId: 'PS-06', recordedBy: 'US-AML2', operatorId: 'US-AML2', sourceLabel: 'Konter (AK)' })
  const paid = addPending('TX-PAID-GUARD', { personId: 'PS-02', status: 'paid', handledBy: 'US-AML', verifiedBy: 'US-AML', verifiedAt: recent(3), shiftId: 'SH-PAID' })
  const pendingInShift = addPending('TX-SHIFT-GUARD', { personId: 'PS-03', shiftId: 'SH-OPEN' })
  const pendingInDeposit = addPending('TX-DEPOSIT-GUARD', { personId: 'PS-05', shiftId: null })
  db.deposits.push({ id: 'ST-REJECT-GUARD', tenantId: 'TN-ANNUR', periodId: 'PR-1447', transactionIds: [pendingInDeposit.id], status: 'menunggu' })

  bridge.login('US-OPR')
  bridge.navigate('transactions')
  assert.ok(html().includes(operatorPending.serial), 'Operator sees their own Pending transaction')
  assert.ok(!html().includes(otherOperatorPending.serial), 'Operator does not see another actor\'s transaction')
  assert.ok(html().includes(`data-v5-action="transaction-reject-open" data-id="${operatorPending.id}"`), 'eligible Pending row exposes the rejection action')
  assert.ok(!html().includes(`data-v5-action="transaction-reject-open" data-id="${paid.id}"`), 'Paid transaction cannot be rejected')
  assert.ok(!html().includes(`data-v5-action="transaction-reject-open" data-id="${pendingInShift.id}"`), 'transaction assigned to a shift cannot be rejected')
  assert.ok(!html().includes(`data-v5-action="transaction-reject-open" data-id="${pendingInDeposit.id}"`), 'transaction linked to a deposit cannot be rejected')

  await clickV5('transaction-reject-open', operatorPending.id)
  assert.ok(app.modalHtml().includes('Alasan penolakan (wajib)'), 'rejection modal requires a reason')
  assert.ok(app.modalHtml().includes('QR transaksi ini langsung tidak berlaku'), 'modal explains the QR is deactivated')
  assert.ok(app.modalHtml().includes('confirmReject'), 'modal requires an explicit confirmation checkbox')
  const receivedBeforeReject = bridge.metrics().received
  await submitReject(operatorPending.id)

  assert.equal(operatorPending.status, 'ditolak')
  assert.ok(operatorPending.rejectedAt)
  assert.equal(operatorPending.rejectedBy, 'US-OPR')
  assert.equal(operatorPending.rejectedByRole, 'Operator')
  assert.equal(operatorPending.rejectionReason, 'Nominal salah saat input konter')
  assert.ok(db.audit.some((entry) => entry.type === 'TRANSAKSI_DITOLAK' && entry.detail.includes(operatorPending.serial)), 'rejection is audited')
  assert.ok(db.syncQueue.some((entry) => entry.type === 'transaction.rejected_by_staff' && entry.payload.transactionId === operatorPending.id), 'rejection is queued for synchronization')
  assert.ok(db.notifications.some((entry) => entry.subject === 'Transaksi ditolak oleh petugas' && entry.message.includes(operatorPending.serial)), 'local notice informs the payer')
  assert.ok(!bridge.metrics().t.some((tx) => tx.id === operatorPending.id), 'rejected transaction is removed from the active metrics set')
  assert.equal(bridge.metrics().received, receivedBeforeReject - 100000, 'rejected transaction is excluded from receipt totals')
  const rejectedReceipt = window.__SIZISNUR_RECEIPT_MARKUP(operatorPending)
  assert.ok(rejectedReceipt.includes('CATATAN TRANSAKSI DITOLAK'), 'digital receipt clearly labels the rejection')
  assert.ok(rejectedReceipt.includes(operatorPending.rejectionReason), 'digital receipt preserves the rejection reason')
  assert.ok(rejectedReceipt.includes('tidak berlaku'), 'digital receipt identifies the QR as inactive')

  // The same person can immediately start a corrected counter transaction because ditolak is inactive.
  await submitCounterTransaction({
    personId: 'PS-04', name: 'Fatimah', phone: '080000000104', email: '',
    address: 'VPA RT 04, Batam',
    'lines[0][category]': 'Infak/Sedekah', 'lines[0][type]': 'uang', 'lines[0][value]': '25000', 'lines[0][jiwa]': '1',
  })
  const replacement = db.transactions.find((tx) => tx.personId === 'PS-04' && tx.id !== operatorPending.id && tx.status === 'pending')
  assert.ok(replacement, 'counter can create a corrected replacement for the same person after rejection')

  // Amil can reject a cross-source Pending transaction discovered through explicit QR/serial lookup.
  const publicPending = addPending('TX-REJECT-PUBLIC', {
    personId: 'PS-01', recordedBy: null, operatorId: null, source: 'public-intake',
    sourceLabel: 'Publik (ID)',
  })
  bridge.login('US-AML')
  bridge.navigate('transactions')
  document.getElementById('amil-scan-token').value = publicPending.serial
  await clickV5('amil-scan')
  assert.ok(document.getElementById('amil-scan-result').innerHTML.includes('Transaksi ditemukan'), 'Amil can locate a Pending transaction from the public intake channel')
  assert.ok(document.getElementById('amil-scan-result').innerHTML.includes('transaction-reject-open'), 'scan result offers rejection as well as verification')
  await clickV5('transaction-reject-open', publicPending.id)
  await submitReject(publicPending.id, 'Identitas tidak sesuai dengan pembayar')
  assert.equal(publicPending.status, 'ditolak')
  assert.equal(publicPending.rejectedBy, 'US-AML')
  assert.ok(currentActorTransactionIds().includes(publicPending.id), 'the rejecting Amil retains scoped visibility of the transaction')
  assert.equal(paid.status, 'paid', 'rejection does not modify a transaction already verified by Amil')

  // Reject status remains an inactive terminal record, while other tenants and paid records remain untouched.
  assert.ok(!bridge.metrics().t.some((tx) => tx.id === publicPending.id))
  assert.ok(db.transactions.includes(operatorPending) && db.transactions.includes(publicPending), 'rejection archives records instead of deleting them')

  // An expired Pending transaction is expired by the normal TTL rule, not rejected.
  const expiredPending = addPending('TX-EXPIRED-GUARD', { personId: 'PS-06', createdAt: recent(180), expiresAt: recent(60) })
  bridge.login('US-OPR')
  await clickV5('transaction-reject-open', expiredPending.id)
  assert.equal(expiredPending.status, 'expired', 'expired transactions follow the existing expiry path')
  assert.ok(!app.modalHtml().includes('Alasan penolakan (wajib)'), 'expired transactions do not open the rejection form')

  console.log('transaction-rejection.test.cjs: all assertions passed')
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
