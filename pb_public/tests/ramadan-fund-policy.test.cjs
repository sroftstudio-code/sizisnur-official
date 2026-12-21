const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')

const root = path.resolve(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace('render();\n})();', 'render();\n})();')
source += `\n;\n${fs.readFileSync(path.join(root, 'js/domains/tenant-territories.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'transaction-calculator.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'presentation', 'territory-forms.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')}`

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
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {} }) },
  addEventListener() {}, querySelector() { return null }, querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {} } },
}
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, open() { return null } }
const context = {
  window, document, elements, localStorage, sessionStorage, console, Date, Math, JSON, Map, Set,
  Blob: function Blob() {}, URL: {}, FormData: function FormData() { return { entries() { return [] } } },
  setInterval() {}, clearInterval() {}, Intl, Number, String, Object, Array, RegExp, Error, Promise,
  setTimeout() { return 0 }, clearTimeout() {}, navigator: { onLine: true, userAgent: 'ramadan-fund-policy-test' },
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 12000 })

const A = window.__SiZisNurBridge
const db = A.db
const policy = window.__SIZISNUR_FUND_POLICY
assert.ok(A && policy, 'core bridge and distribution policy should be registered')

db.periods.push(
  { id: 'PR-POLICY-RAMADAN', tenantId: 'TN-ANNUR', name: 'Uji Ramadhan', isRamadan: true, status: 'aktif' },
  { id: 'PR-POLICY-OUTSIDE', tenantId: 'TN-ANNUR', name: 'Uji di luar Ramadhan', isRamadan: false, status: 'draf' },
)

assert.deepEqual(JSON.parse(JSON.stringify(policy.allowedDistributionCategories({ isRamadan: true }))), ['Zakat Fitrah', 'Fidyah', 'Kafarat'])
assert.deepEqual(JSON.parse(JSON.stringify(policy.allowedDistributionCategories({ isRamadan: false }))), ['Fidyah', 'Kafarat'])
assert.deepEqual(JSON.parse(JSON.stringify(policy.allowedDistributionCategories({}))), ['Fidyah', 'Kafarat'], 'a period without a confirmed Ramadhan flag fails closed')

const allAsnaf = ['FAKIR', 'MISKIN', 'AMIL', 'MUALAF', 'RIQAB', 'GHARIMIN', 'FISABILILLAH', 'IBNU SABIL']
assert.deepEqual(JSON.parse(JSON.stringify(policy.eligibleAsnaf('Zakat Fitrah'))).sort(), [...allAsnaf].sort())
for (const asnaf of allAsnaf) assert.equal(policy.allowsRecipient('Zakat Fitrah', asnaf), true, `${asnaf} is eligible for Fitrah`)
for (const category of ['Fidyah', 'Kafarat']) {
  assert.deepEqual(JSON.parse(JSON.stringify(policy.eligibleAsnaf(category))).sort(), ['FAKIR', 'MISKIN'])
  assert.equal(policy.allowsRecipient(category, 'FAKIR'), true)
  assert.equal(policy.allowsRecipient(category, 'MISKIN'), true)
  for (const asnaf of allAsnaf.filter((item) => !['FAKIR', 'MISKIN'].includes(item))) {
    assert.equal(policy.allowsRecipient(category, asnaf), false, `${category} must reject ${asnaf}`)
  }
}
assert.equal(policy.allowsRecipient('Zakat Fitrah', 'CUKUP LAYAK'), false)
assert.equal(policy.allowsRecipient('Fidyah', 'MUALAF'), false)

assert.deepEqual(JSON.parse(JSON.stringify(policy.distributableCategories())), ['Zakat Fitrah', 'Fidyah', 'Kafarat'])
assert.deepEqual(JSON.parse(JSON.stringify(policy.archiveOnlyCategories())), ['Zakat Maal', 'Zakat Profesi', 'Infak/Sedekah'])
assert.equal(policy.allocationHasSupportedFund({ periodId: 'PR-POLICY-RAMADAN', fundCategory: 'Zakat Fitrah', distributionMode: 'internal' }), true)
assert.equal(policy.allocationHasSupportedFund({ periodId: 'PR-POLICY-OUTSIDE', fundCategory: 'Zakat Fitrah', distributionMode: 'internal' }), false)
for (const category of ['Zakat Maal', 'Zakat Profesi', 'Infak/Sedekah']) {
  assert.equal(policy.allocationHasSupportedFund({ periodId: 'PR-POLICY-RAMADAN', fundCategory: category, distributionMode: 'internal' }), false, `${category} is archive-only`)
}
assert.equal(policy.allocationHasSupportedFund({ periodId: 'PR-POLICY-RAMADAN', fundCategory: 'Fidyah' }), false, 'an allocation without explicit internal mode is not accepted')

const rules = db.rules.find((item) => item.tenantId === 'TN-ANNUR')
const payment = window.__SIZISNUR_TRANSACTION_PAYMENT
const formFields = window.__SIZISNUR_TRANSACTION_FORM_FIELDS
const outsideFields = formFields('outside', 1, '65.000', true, false)
const ramadanFields = formFields('ramadan', 1, '45.000', true, true)
assert.equal(outsideFields.includes('value="Zakat Fitrah"'), false, 'Fitrah is absent from transaction forms outside Ramadhan')
assert.equal(ramadanFields.includes('value="Zakat Fitrah"'), true, 'Fitrah appears in Ramadhan transaction forms')
assert.throws(() => payment({
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '45.000',
}, rules, { id: 'PR-POLICY-OUTSIDE', isRamadan: false }), /hanya tersedia pada periode khusus bulan Ramadhan/i)
assert.equal(payment({
  'lines[0][category]': 'Fidyah', 'lines[0][jiwa]': '1', 'lines[0][value]': '65.000',
}, rules, { id: 'PR-POLICY-OUTSIDE', isRamadan: false }).lines[0].category, 'Fidyah')
assert.equal(payment({
  'lines[0][category]': 'Kafarat', 'lines[0][jiwa]': '1', 'lines[0][value]': '300.000', 'lines[0][kafaratType]': 'yamin',
}, rules, { id: 'PR-POLICY-OUTSIDE', isRamadan: false }).lines[0].category, 'Kafarat')

// Only reconciled receipts from the three eligible categories enter internal balances.
db.transactions.push({
  id: 'TR-POLICY-001', tenantId: 'TN-ANNUR', periodId: 'PR-POLICY-RAMADAN', status: 'terverifikasi',
  lines: [
    { category: 'Zakat Fitrah', type: 'uang', value: 100000 },
    { category: 'Zakat Fitrah', type: 'beras', value: 2.5 },
    { category: 'Fidyah', type: 'uang', value: 65000 },
    { category: 'Kafarat', type: 'uang', value: 300000 },
    { category: 'Zakat Maal', type: 'uang', value: 900000 },
    { category: 'Zakat Profesi', type: 'uang', value: 800000 },
    { category: 'Infak/Sedekah', type: 'uang', value: 700000 },
  ],
})
db.deposits.push({
  id: 'DP-POLICY-001', tenantId: 'TN-ANNUR', periodId: 'PR-POLICY-RAMADAN',
  transactionIds: ['TR-POLICY-001'], status: 'terverifikasi',
})
db.allocations.push({
  id: 'AL-POLICY-001', tenantId: 'TN-ANNUR', periodId: 'PR-POLICY-RAMADAN', status: 'disetujui',
  fundCategory: 'Zakat Fitrah', distributionMode: 'internal', items: [{ mustahikId: 'MS-01', money: 25000, rice: 0.5 }],
})
const balances = policy.categoryBalances('PR-POLICY-RAMADAN')
const byCategory = Object.fromEntries(balances.categories.map((item) => [item.category, item]))
assert.deepEqual(Object.keys(byCategory).sort(), ['Fidyah', 'Kafarat', 'Zakat Fitrah'].sort())
assert.equal(byCategory['Zakat Fitrah'].receivedMoney, 100000)
assert.equal(byCategory['Zakat Fitrah'].money, 75000)
assert.equal(byCategory['Zakat Fitrah'].receivedRice, 2.5)
assert.equal(byCategory['Zakat Fitrah'].rice, 2)
assert.equal(byCategory.Fidyah.money, 65000)
assert.equal(byCategory.Kafarat.money, 300000)
assert.equal(balances.unmappedApproved.length, 0)

console.log('ramadan-fund-policy.test.cjs: all assertions passed')
