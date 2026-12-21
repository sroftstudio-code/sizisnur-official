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
  'window.__SiZisNurTest = { html: () => elements.app.innerHTML, modalHtml: () => elements["modal-root"].innerHTML, toastHtml: () => elements["toast-host"].innerHTML };\nrender();\n})();'
)
source += '\n' + fs.readFileSync(path.join(root, 'js/domains/tenant-territories.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'transaction-calculator.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'presentation', 'territory-forms.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')

class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}
class MockFormData {
  constructor(form) { this.values = form.values || {} }
  entries() { return Object.entries(this.values)[Symbol.iterator]() }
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
  navigator: { onLine: true, userAgent: 'correction-reconciliation-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob, URL,
  FormData: MockFormData, TextEncoder, Uint8Array, DataView,
  setInterval() { return 1 }, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 10000 })

const bridge = window.__SiZisNurBridge
const db = bridge.db
const app = window.__SiZisNurTest

function addTransaction(id, money, rice) {
  const tx = {
    id, tenantId: 'TN-ANNUR', periodId: 'PR-1447', serial: `S-${id}`,
    personId: 'PS-01', handledBy: 'US-AML', verifiedBy: 'US-AML',
    status: 'paid', createdAt: '2026-12-10T08:00:00.000Z', shiftId: `SH-${id}`,
    lines: [
      ...(money ? [{ category: 'Zakat Fitrah', type: 'uang', value: money }] : []),
      ...(rice ? [{ category: 'Zakat Fitrah', type: 'beras', value: rice }] : []),
    ],
  }
  db.transactions.push(tx)
  return tx
}
function addDeposit(id, tx, money, rice) {
  const deposit = {
    id, tenantId: tx.tenantId, periodId: tx.periodId, amilId: 'US-AML',
    createdBy: 'US-BEN', shiftId: tx.shiftId, transactionIds: [tx.id],
    declaredMoney: money, declaredRice: rice, actualMoney: null, actualRice: null,
    status: 'menunggu', stage: 1, createdAt: '2026-12-10T09:00:00.000Z',
  }
  db.deposits.push(deposit)
  tx.depositId = id
  return deposit
}
function fitrahCorrectionData(money, rice, reason) {
  return {
    category_0: String(money), category_1: String(rice), category_2: '0',
    category_3: '0', category_4: '0', category_5: '0', category_6: '0', reason,
  }
}
async function submitForm(type, id, values = {}) {
  const form = { dataset: { v5Form: type, id }, values, querySelector() { return null } }
  const target = { closest(selector) { return selector === 'form[data-v5-form]' ? form : null } }
  const event = { target, preventDefault() {} }
  for (const listener of documentListeners.submit || []) await listener(event)
}
async function clickV5(key, id = '') {
  const button = { dataset: { v5Action: key, id }, closest(selector) { return selector === '[data-v5-action]' ? button : null } }
  const event = { target: button, preventDefault() {}, stopPropagation() {} }
  for (const listener of documentListeners.click || []) await listener(event)
}
function journalEntries(reference, code) {
  return db.journalEntries.filter((entry) => entry.tenantId === 'TN-ANNUR' && entry.reference === reference && entry.code === code)
}

;(async () => {
  // Approval before stage 1: deposit expectations refresh from the effective correction.
  const txBefore = addTransaction('TX-CORR-BEFORE', 100000, 2)
  const depositBefore = addDeposit('ST-CORR-BEFORE', txBefore, 100000, 2)
  bridge.login('US-AML')
  await submitForm('correction-request', txBefore.id, fitrahCorrectionData(120000, 2.5, 'Kesalahan input saat penerimaan awal'))
  const beforeRequest = db.corrections.find((item) => item.transactionId === txBefore.id && item.status === 'menunggu')
  assert.ok(beforeRequest, 'Amil dapat mengajukan koreksi atas transaksi yang sudah disahkan')
  assert.equal(db.corrections.filter((item) => item.transactionId === txBefore.id && item.status === 'menunggu').length, 1)
  await submitForm('correction-request', txBefore.id, fitrahCorrectionData(125000, 2.5, 'Pengajuan kedua yang harus ditahan'))
  assert.equal(db.corrections.filter((item) => item.transactionId === txBefore.id).length, 1, 'satu transaksi tidak menerima dua pengajuan aktif yang berkonflik')
  assert.ok(app.toastHtml().includes('masih memiliki pengajuan koreksi'), 'duplicate pending request gives a clear explanation')

  bridge.login('US-BEN')
  await submitForm('correction-review', beforeRequest.id, { decision: 'disetujui', note: 'Bukti penerimaan dan rincian telah diperiksa' })
  assert.equal(beforeRequest.status, 'disetujui')
  assert.equal(bridge.transactionTotals(txBefore).money, 120000)
  assert.equal(bridge.transactionTotals(txBefore).rice, 2.5)
  assert.equal(depositBefore.declaredMoney, 120000, 'approval updates the deposit expected money')
  assert.equal(depositBefore.declaredRice, 2.5, 'approval updates the deposit expected rice')
  assert.equal(depositBefore.actualMoney, null, 'approval does not fabricate or overwrite physical cash')
  assert.equal(depositBefore.status, 'menunggu')

  await submitForm('deposit-stage1', depositBefore.id, { actualMoney: '120000', actualRice: '2.5', note: '' })
  assert.equal(depositBefore.status, 'kas_diterima', 'stage 1 validates against the corrected effective amount')
  await submitForm('deposit-stage2', depositBefore.id, { bankMoney: '120000', bankRice: '2.5', bankReference: 'BANK-CORR-1', note: '' })
  assert.equal(depositBefore.status, 'terverifikasi')
  assert.equal(journalEntries(depositBefore.id, 'ZIS-IN').length, 1)
  assert.equal(journalEntries(depositBefore.id, 'ZIS-IN')[0].debit, 100000, 'base journal retains immutable source amount')
  assert.equal(journalEntries(beforeRequest.id, 'ADJ+')[0].debit, 20000, 'approved correction is recorded as a separate delta')
  assert.equal(journalEntries(depositBefore.id, 'ZIS-RICE-IN')[0].debit, 2)
  assert.equal(journalEntries(beforeRequest.id, 'ADJ-RICE+')[0].debit, 0.5)
  bridge.login('US-BEN')
  await clickV5('receipt-open', txBefore.id)
  assert.ok(app.modalHtml().includes('penyesuaian koreksi disetujui'), 'receipt shows the aggregate correction beside the immutable category lines')
  assert.ok(app.modalHtml().includes('Penyesuaian Zakat Fitrah'), 'receipt identifies the source category affected by the correction')

  // Legacy double-posts from the previous implementation are normalized only
  // when the stored base and matching correction journals prove the duplicate.
  const txLegacy = addTransaction('TX-CORR-LEGACY', 90000, 1)
  const legacyDeposit = addDeposit('ST-CORR-LEGACY', txLegacy, 100000, 1.25)
  const legacyCorrection = {
    id: 'CR-CORR-LEGACY', tenantId: 'TN-ANNUR', transactionId: txLegacy.id,
    status: 'disetujui', deltaMoney: 10000, deltaRice: 0.25,
  }
  db.corrections.push(legacyCorrection)
  legacyDeposit.actualMoney = 100000
  legacyDeposit.actualRice = 1.25
  legacyDeposit.status = 'kas_diterima'
  legacyDeposit.stage = 2
  db.journalEntries.push(
    { id: 'JU-LEGACY-BASE-M', tenantId: 'TN-ANNUR', reference: legacyDeposit.id, code: 'ZIS-IN', unit: 'IDR', debit: 100000, credit: 100000 },
    { id: 'JU-LEGACY-BASE-R', tenantId: 'TN-ANNUR', reference: legacyDeposit.id, code: 'ZIS-RICE-IN', unit: 'kg', debit: 1.25, credit: 1.25 },
    { id: 'JU-LEGACY-ADJ-M', tenantId: 'TN-ANNUR', reference: legacyCorrection.id, code: 'ADJ+', unit: 'IDR', debit: 10000, credit: 10000 },
    { id: 'JU-LEGACY-ADJ-R', tenantId: 'TN-ANNUR', reference: legacyCorrection.id, code: 'ADJ-RICE+', unit: 'kg', debit: 0.25, credit: 0.25 },
  )
  await submitForm('deposit-stage2', legacyDeposit.id, { bankMoney: '100000', bankRice: '1.25', bankReference: 'BANK-LEGACY', note: '' })
  assert.equal(legacyDeposit.status, 'terverifikasi')
  assert.equal(journalEntries(legacyDeposit.id, 'ZIS-IN')[0].debit, 90000, 'legacy corrected base is reset to immutable source amount')
  assert.equal(journalEntries(legacyDeposit.id, 'ZIS-RICE-IN')[0].debit, 1, 'legacy corrected rice base is reset to immutable source amount')
  assert.equal(journalEntries(legacyCorrection.id, 'ADJ+')[0].debit, 10000, 'existing correction journal is retained unchanged')
  // A legacy aggregate-only correction is deliberately excluded from the
  // category ledger until the Treasurer maps it from supporting evidence.
  const sourcePolicy = window.__SIZISNUR_FUND_POLICY
  const unpaidTx = addTransaction('TX-CORR-NOT-RECONCILED', 45000, 0)
  unpaidTx.lines = [{ category: 'Kafarat', type: 'uang', value: 45000 }]
  const beforeLegacyMapping = sourcePolicy.sourceCategoryBalances('PR-1447')
  assert.ok(beforeLegacyMapping.unmappedCorrections.some((item) => item.transactionId === txLegacy.id), 'legacy aggregate correction cannot silently enter a category balance')
  assert.equal(beforeLegacyMapping.reconciledTransactions.some((item) => item.id === unpaidTx.id), false, 'transactions without a verified deposit are excluded from available source balances')
  bridge.login('US-BEN')
  await clickV5('correction-category-map-open', txLegacy.id)
  assert.ok(app.modalHtml().includes('Petakan koreksi historis'), 'Treasurer has an explicit legacy category mapping action')
  await submitForm('correction-category-map', txLegacy.id, fitrahCorrectionData(100000, 1.25, 'Pemetaan berdasarkan bukti penerimaan lama'))
  assert.ok(txLegacy.categoryLedgerOverride?.mappedAt, 'legacy mapping stores Treasurer and timestamp metadata')
  assert.equal(sourcePolicy.categoryLedger(txLegacy).mapped, true, 'explicit mapping restores a valid category ledger')
  assert.ok(!sourcePolicy.sourceCategoryBalances('PR-1447').unmappedCorrections.some((item) => item.transactionId === txLegacy.id), 'mapped legacy correction is now included in the category book')

  // A category-only reclassification must move source balances without
  // changing the aggregate receipt total or mixing Fidyah with Kafarat.
  bridge.login('US-BEN')
  const sourceBefore = sourcePolicy.sourceCategoryBalances('PR-1447')
  assert.equal(sourceBefore.unmappedCorrections.length, 0, 'all prior reconciled correction sources are mapped before this scenario')
  assert.equal(sourceBefore.categories.length, 6, 'the source ledger keeps all six categories separate')
  const sourceBaseline = Object.fromEntries(sourceBefore.categories.map((item) => [item.category, item.receivedMoney]))
  const correctionBaseline = Object.fromEntries(sourceBefore.categories.map((item) => [item.category, item.correctionCount]))
  const txMix = {
    id: 'TX-CORR-CATEGORY-MIX', tenantId: 'TN-ANNUR', periodId: 'PR-1447', serial: 'S-TX-CORR-CATEGORY-MIX',
    personId: 'PS-01', handledBy: 'US-AML', verifiedBy: 'US-AML', status: 'paid',
    createdAt: '2026-12-10T08:00:00.000Z', shiftId: 'SH-CORR-CATEGORY-MIX',
    lines: [
      { category: 'Fidyah', type: 'uang', value: 100000 },
      { category: 'Kafarat', type: 'uang', value: 150000 },
    ],
  }
  db.transactions.push(txMix)
  const depositMix = addDeposit('ST-CORR-CATEGORY-MIX', txMix, 250000, 0)
  await submitForm('deposit-stage1', depositMix.id, { actualMoney: '250000', actualRice: '0', note: '' })
  await submitForm('deposit-stage2', depositMix.id, { bankMoney: '250000', bankRice: '0', bankReference: 'BANK-CATEGORY-MIX', note: '' })
  assert.equal(depositMix.status, 'terverifikasi')
  const categoryAllocation = {
    id: 'AL-CORR-CATEGORY-FIDYAH', tenantId: 'TN-ANNUR', periodId: 'PR-1447',
    name: 'Uji komitmen Fidyah sebelum koreksi', source: 'fund-policy-v1', fundCategory: 'Fidyah',
    distributionMode: 'internal', status: 'disetujui', balanceMoney: 0, balanceRiceKg: 0,
    items: [
      { mustahikId: 'MS-01', money: 10000, rice: 0, categoryBreakdown: [{ category: 'Fidyah', type: 'uang', value: 10000 }] },
      { mustahikId: 'MS-03', money: 10000, rice: 0, categoryBreakdown: [{ category: 'Fidyah', type: 'uang', value: 10000 }] },
    ],
  }
  db.allocations.push(categoryAllocation)
  const categoryBatch = {
    id: 'BT-CORR-CATEGORY-FIDYAH', tenantId: 'TN-ANNUR', periodId: 'PR-1447',
    allocationId: categoryAllocation.id, allocationName: categoryAllocation.name,
    fundCategory: 'Fidyah', name: 'Batch uji Fidyah', volunteerId: 'US-REL',
    itemIds: ['MS-01', 'MS-03'], completed: 0, status: 'siap',
  }
  db.batches.push(categoryBatch)

  bridge.login('US-AML')
  await submitForm('correction-request', txMix.id, {
    category_0: '0', category_1: '0', category_2: '80000', category_3: '170000', category_4: '0',
    reason: 'Pemetaan sumber dana dari bukti penerimaan: Fidyah lebih rendah dan Kafarat lebih tinggi',
  })
  const mixRequest = db.corrections.find((item) => item.transactionId === txMix.id && item.status === 'menunggu')
  assert.ok(mixRequest, 'Amil can request a correction with separate Fidyah and Kafarat targets')
  bridge.login('US-BEN')
  await submitForm('correction-review', mixRequest.id, { decision: 'disetujui', note: 'Bukti per kategori telah cocok' })
  assert.equal(mixRequest.status, 'disetujui')
  assert.equal(bridge.transactionTotals(txMix).money, 250000, 'category-only reclassification does not alter the aggregate total')
  const deltasByCategory = Object.fromEntries(mixRequest.categoryDeltas.map((line) => [line.category, line.delta]))
  assert.equal(deltasByCategory.Fidyah, -20000, 'Fidyah receives only its own negative correction delta')
  assert.equal(deltasByCategory.Kafarat, 20000, 'Kafarat receives only its own positive correction delta')
  const sourceAfter = sourcePolicy.sourceCategoryBalances('PR-1447')
  const sourceAfterByCategory = Object.fromEntries(sourceAfter.categories.map((item) => [item.category, item.receivedMoney]))
  assert.equal(sourceAfterByCategory.Fidyah, sourceBaseline.Fidyah + 80000, 'effective Fidyah receipt is reduced to its corrected category total')
  assert.equal(sourceAfterByCategory.Kafarat, sourceBaseline.Kafarat + 170000, 'effective Kafarat receipt is increased in its own category')
  assert.equal(sourceAfterByCategory.Fidyah + sourceAfterByCategory.Kafarat, sourceBaseline.Fidyah + sourceBaseline.Kafarat + 250000, 'category reclassification preserves the combined amount without pooling category balances')
  const sourceAfterRows = Object.fromEntries(sourceAfter.categories.map((item) => [item.category, item]))
  assert.equal(sourceAfterRows.Fidyah.correctionDeltaMoney, -20000, 'the source subledger discloses the negative correction in the reduced category')
  assert.equal(sourceAfterRows.Kafarat.correctionDeltaMoney, 20000, 'the source subledger discloses the positive correction in the increased category')
  assert.equal(sourceAfterRows.Fidyah.correctionCount, correctionBaseline.Fidyah + 1, 'one correction is counted for Fidyah, not multiplied by all aggregate corrections')
  assert.equal(sourceAfterRows.Kafarat.correctionCount, correctionBaseline.Kafarat + 1, 'one correction is counted for Kafarat')
  bridge.login('US-PGR')
  const managerSourceView = sourcePolicy.sourceCategoryBalances('PR-1447')
  assert.equal(managerSourceView.categories.find((item) => item.category === 'Fidyah').receivedMoney, sourceAfterRows.Fidyah.receivedMoney, 'Pengurus sees the same tenant-wide source balance as Bendahara')
  bridge.login('US-BEN')
  assert.ok(categoryAllocation.correctionHold && !categoryAllocation.correctionHold.releasedAt, 'allocation in the reduced Fidyah category is held for review')
  bridge.login('US-REL')
  await clickV5('volunteer-confirm', `${categoryBatch.id}|MS-01`)
  assert.ok(app.toastHtml().includes('ditahan setelah koreksi'), 'a previously approved batch cannot continue while its source category is held')
  bridge.login('US-BEN')
  await submitForm('allocation-correction-hold-review', categoryAllocation.id, { note: 'Bukti sumber dana Fidyah telah diperiksa ulang' })
  assert.ok(categoryAllocation.correctionHold.treasurerReviewedAt, 'Bendahara records the first release review')
  bridge.login('US-PGR')
  await submitForm('allocation-correction-hold-review', categoryAllocation.id, { note: 'Saya menyetujui saldo kategori dan pelepasan penahanan' })
  assert.ok(categoryAllocation.correctionHold.releasedAt, 'Pengurus releases the hold after a distinct Treasurer review and sufficient source balance')
  bridge.login('US-REL')
  await clickV5('volunteer-confirm', `${categoryBatch.id}|MS-01`)
  assert.equal(db.distributions.filter((item) => item.allocationId === categoryAllocation.id && item.mustahikId === 'MS-01').length, 1, 'eligible Fakir can receive Fidyah after hold release')
  await clickV5('volunteer-confirm', `${categoryBatch.id}|MS-03`)
  assert.ok(app.toastHtml().includes('Penerima ini tidak memenuhi syarat'), 'Mualaf remains ineligible to receive Fidyah after correction and release')
  assert.equal(db.distributions.some((item) => item.allocationId === categoryAllocation.id && item.mustahikId === 'MS-03'), false, 'ineligible asnaf is never recorded as receiving Fidyah')

  // Approval after completed reconciliation reopens only the affected controls and preserves evidence.
  const txAfter = addTransaction('TX-CORR-AFTER', 80000, 1.5)
  const depositAfter = addDeposit('ST-CORR-AFTER', txAfter, 80000, 1.5)
  bridge.login('US-BEN')
  await submitForm('deposit-stage1', depositAfter.id, { actualMoney: '80000', actualRice: '1.5', note: '' })
  await submitForm('deposit-stage2', depositAfter.id, { bankMoney: '80000', bankRice: '1.5', bankReference: 'BANK-CORR-2', note: '' })
  assert.equal(depositAfter.status, 'terverifikasi')
  const baseMoneyJournalCount = journalEntries(depositAfter.id, 'ZIS-IN').length
  const baseRiceJournalCount = journalEntries(depositAfter.id, 'ZIS-RICE-IN').length

  bridge.login('US-AML')
  await submitForm('correction-request', txAfter.id, fitrahCorrectionData(70000, 1.25, 'Koreksi bukti penerimaan yang telah diverifikasi'))
  const afterRequest = db.corrections.find((item) => item.transactionId === txAfter.id && item.status === 'menunggu')
  bridge.login('US-BEN')
  await submitForm('correction-review', afterRequest.id, { decision: 'disetujui', note: 'Koreksi cocok dengan bukti asli' })
  assert.equal(depositAfter.declaredMoney, 70000)
  assert.equal(depositAfter.declaredRice, 1.25)
  assert.equal(depositAfter.actualMoney, 80000, 'recorded physical amount is preserved as historical evidence')
  assert.equal(depositAfter.bankMoney, 80000, 'recorded bank amount is preserved as historical evidence')
  assert.equal(depositAfter.bankReference, 'BANK-CORR-2')
  assert.equal(depositAfter.status, 'selisih', 'changed expected amount reopens physical reconciliation')
  assert.equal(depositAfter.stage, 1)
  assert.equal(txAfter.status, 'disetor')

  await submitForm('deposit-stage1', depositAfter.id, { actualMoney: '70000', actualRice: '1.25', note: 'Kas fisik disesuaikan dengan koreksi yang disetujui' })
  assert.equal(depositAfter.status, 'selisih_bank', 'old bank evidence remains and requires stage 2 again')
  assert.equal(depositAfter.stage, 3)
  await submitForm('deposit-stage2', depositAfter.id, { bankMoney: '70000', bankRice: '1.25', bankReference: 'BANK-CORR-2-REV', note: 'Mutasi rekening setelah koreksi' })
  assert.equal(depositAfter.status, 'terverifikasi')
  assert.equal(journalEntries(depositAfter.id, 'ZIS-IN').length, baseMoneyJournalCount, 're-verification never duplicates base money journal')
  assert.equal(journalEntries(depositAfter.id, 'ZIS-RICE-IN').length, baseRiceJournalCount, 're-verification never duplicates base rice journal')
  assert.equal(journalEntries(afterRequest.id, 'ADJ-')[0].debit, 10000)
  assert.equal(journalEntries(afterRequest.id, 'ADJ-RICE-')[0].debit, 0.25)

  // A requester can withdraw only their own pending request; withdrawal has no financial side effect.
  const txCancel = addTransaction('TX-CORR-CANCEL', 55000, 1)
  bridge.login('US-AML')
  await submitForm('correction-request', txCancel.id, fitrahCorrectionData(60000, 1.2, 'Salah pencatatan'))
  const cancelRequest = db.corrections.find((item) => item.transactionId === txCancel.id && item.status === 'menunggu')
  const journalCountBeforeCancel = db.journalEntries.length
  await clickV5('correction-cancel-open', cancelRequest.id)
  assert.ok(app.modalHtml().includes('Alasan pembatalan (wajib)'))
  await submitForm('correction-cancel', cancelRequest.id, { reason: 'Pengajuan dibuat keliru, ditarik sebelum ditinjau' })
  assert.equal(cancelRequest.status, 'dibatalkan')
  assert.equal(bridge.transactionTotals(txCancel).money, 55000)
  assert.equal(bridge.transactionTotals(txCancel).rice, 1)
  assert.equal(db.journalEntries.length, journalCountBeforeCancel, 'cancelling a pending correction does not create a journal')

  // Rejection leaves the effective amount and deposit ledger untouched.
  const txReject = addTransaction('TX-CORR-REJECT', 40000, 0.75)
  bridge.login('US-AML')
  await submitForm('correction-request', txReject.id, fitrahCorrectionData(45000, 1, 'Permintaan yang tidak didukung bukti'))
  const rejectRequest = db.corrections.find((item) => item.transactionId === txReject.id && item.status === 'menunggu')
  bridge.login('US-BEN')
  const journalCountBeforeReject = db.journalEntries.length
  await submitForm('correction-review', rejectRequest.id, { decision: 'ditolak', note: '' })
  assert.equal(rejectRequest.status, 'menunggu', 'rejection without a reason does not resolve the request')
  assert.ok(app.toastHtml().includes('Catatan alasan penolakan Bendahara wajib diisi'))
  await submitForm('correction-review', rejectRequest.id, { decision: 'ditolak', note: 'Bukti pendukung tidak memadai' })
  assert.equal(rejectRequest.status, 'ditolak')
  assert.equal(bridge.transactionTotals(txReject).money, 40000)
  assert.equal(bridge.transactionTotals(txReject).rice, 0.75)
  assert.equal(db.journalEntries.length, journalCountBeforeReject, 'rejected correction does not post financial adjustments')

  // Only the original requester may cancel their pending correction.
  const txOwner = addTransaction('TX-CORR-OWNER', 25000, 0.5)
  bridge.login('US-AML')
  await submitForm('correction-request', txOwner.id, fitrahCorrectionData(26000, 0.6, 'Koreksi minor'))
  const ownerRequest = db.corrections.find((item) => item.transactionId === txOwner.id && item.status === 'menunggu')
  bridge.login('US-AML2')
  await submitForm('correction-cancel', ownerRequest.id, { reason: 'Percobaan pembatalan bukan pemohon' })
  assert.equal(ownerRequest.status, 'menunggu', 'another amil cannot cancel the request')

  console.log('Correction and reconciliation regression checks passed.')
})().catch((error) => { console.error(error); process.exitCode = 1 })
