const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.join(__dirname, '..')
const scripts = [
  'js/domains/deposits/reconciliation-policy.js',
  'js/infrastructure/repositories/deposit-repository-v5.js',
  'js/application/deposits/sync-after-correction.js',
].map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n;\n')
const window = {}
const context = { window, Math, Number, String, Object, Array, Set, TypeError }
vm.createContext(context)
vm.runInContext(scripts, context)

const policy = window.__SIZISNUR_DEPOSIT_RECONCILIATION_POLICY_FACTORY()
const repositoryFactory = window.__SIZISNUR_DEPOSIT_REPOSITORY_V5_FACTORY
const syncFactory = window.__SIZISNUR_DEPOSIT_CORRECTION_SYNC_FACTORY

assert.equal(policy.amountMatches(100, 100.0009), true, 'values inside the existing 0.001 tolerance still match')
assert.equal(policy.amountMatches(100, 100.0011), false, 'amounts outside the existing tolerance remain different')

const scenarios = [
  { label: 'no physical evidence', actual: {}, bank: {}, status: 'menunggu', stage: 1, transactionStatus: 'disetor' },
  { label: 'physical mismatch', actual: { money: 99, rice: 2 }, bank: {}, status: 'selisih', stage: 1, transactionStatus: 'disetor' },
  { label: 'physical accepted', actual: { money: 100, rice: 2 }, bank: {}, status: 'kas_diterima', stage: 2, transactionStatus: 'kas_diterima' },
  { label: 'bank mismatch', actual: { money: 100, rice: 2 }, bank: { money: 99, rice: 2 }, status: 'selisih_bank', stage: 3, transactionStatus: 'kas_diterima' },
  { label: 'fully verified', actual: { money: 100, rice: 2 }, bank: { money: 100, rice: 2 }, status: 'terverifikasi', stage: 3, transactionStatus: 'terverifikasi' },
]
for (const scenario of scenarios) {
  const result = policy.resolveAfterCorrection({
    expected: { money: 100, rice: 2 },
    actual: scenario.actual,
    bank: scenario.bank,
  })
  assert.deepEqual(
    { status: result.status, stage: result.stage, transactionStatus: result.transactionStatus },
    { status: scenario.status, stage: scenario.stage, transactionStatus: scenario.transactionStatus },
    scenario.label,
  )
}

const deposit = {
  id: 'ST-01', tenantId: 'TN-01', transactionIds: ['TX-02', 'TX-01'],
  declaredMoney: 200, declaredRice: 4,
  actualMoney: 200, actualRice: 4, bankMoney: 200, bankRice: 4,
  status: 'terverifikasi', stage: 3,
}
const tx1 = { id: 'TX-01', tenantId: 'TN-01', status: 'paid', effective: { money: 100, rice: 2 } }
const tx2 = { id: 'TX-02', tenantId: 'TN-01', status: 'disetor', effective: { money: 100, rice: 2 } }
const crossTenant = { id: 'TX-03', tenantId: 'TN-OTHER', status: 'paid', effective: { money: 999, rice: 999 } }
let database = { deposits: [deposit], transactions: [tx1, tx2, crossTenant] }
const repository = repositoryFactory({
  getDatabase: () => database,
  getTransactionIds: (record) => Array.isArray(record.transactionIds) ? record.transactionIds : [],
  getEffectiveTotals: (transaction) => transaction.effective,
})
assert.deepEqual(JSON.parse(JSON.stringify(repository.expectedTotals(deposit))), { money: 200, rice: 4 })
assert.deepEqual(repository.findTransactions(deposit).map((transaction) => transaction.id), ['TX-02', 'TX-01'])
assert.equal(repository.findLinkedToTransaction(tx1).length, 1)
assert.equal(repository.findLinkedToTransaction(crossTenant).length, 0, 'repository lookup remains tenant-bound')

// The repository must follow the current V5 database object after cross-tab replacement.
const replacementDeposit = { id: 'ST-NEW', tenantId: 'TN-01', transactionIds: ['TX-NEW'] }
database = {
  deposits: [replacementDeposit],
  transactions: [{ id: 'TX-NEW', tenantId: 'TN-01', status: 'paid', effective: { money: 75, rice: 0 } }],
}
assert.equal(repository.findLinkedToTransaction({ id: 'TX-NEW', tenantId: 'TN-01' })[0], replacementDeposit)
assert.deepEqual(JSON.parse(JSON.stringify(repository.expectedTotals(replacementDeposit))), { money: 75, rice: 0 })

// Exercise application orchestration against injected V5 repository and side-effect ports.
const applicationDeposit = {
  id: 'ST-APP', tenantId: 'TN-APP', transactionIds: ['TX-APP'],
  declaredMoney: 100, declaredRice: 2,
  actualMoney: 100, actualRice: 2,
  bankMoney: 100, bankRice: 2,
  status: 'terverifikasi', stage: 3,
}
const applicationTransaction = {
  id: 'TX-APP', tenantId: 'TN-APP', status: 'terverifikasi',
  effective: { money: 120, rice: 2.5 },
}
const ignoredTransaction = { id: 'TX-IGNORED', tenantId: 'TN-APP', status: 'expired', effective: { money: 1, rice: 0 } }
const applicationDb = { deposits: [applicationDeposit], transactions: [applicationTransaction, ignoredTransaction] }
const applicationRepository = repositoryFactory({
  getDatabase: () => applicationDb,
  getTransactionIds: (record) => record.transactionIds || [],
  getEffectiveTotals: (transaction) => transaction.effective,
})
let clockTick = 0
const ledgerCalls = []
const auditCalls = []
const application = syncFactory({
  repository: applicationRepository,
  policy,
  now: () => `2026-12-20T00:00:0${clockTick++}.000Z`,
  actorId: () => 'US-BEN',
  ensureLedgerEntry: (record) => ledgerCalls.push(record.id),
  onStatusChange: (event) => auditCalls.push(event),
})
application.syncAfterCorrection(applicationTransaction, { id: 'CR-APP' })
assert.equal(applicationDeposit.declaredMoney, 120)
assert.equal(applicationDeposit.declaredRice, 2.5)
assert.equal(applicationDeposit.status, 'selisih', 'changed expected values reopen physical reconciliation')
assert.equal(applicationDeposit.stage, 1)
assert.equal(applicationTransaction.status, 'disetor')
assert.equal(ignoredTransaction.status, 'expired', 'terminal transaction statuses remain untouched')
assert.equal(applicationDeposit.actualMoney, 100, 'physical evidence is preserved')
assert.equal(applicationDeposit.bankMoney, 100, 'bank evidence is preserved')
assert.equal(applicationDeposit.lastCorrectionId, 'CR-APP')
assert.equal(applicationDeposit.expectedUpdatedBy, 'US-BEN')
assert.equal(applicationDeposit.correctionHistory.length, 1)
assert.deepEqual(JSON.parse(JSON.stringify(applicationDeposit.correctionHistory[0].before)), {
  status: 'terverifikasi', stage: 3,
  declaredMoney: 100, declaredRice: 2,
  actualMoney: 100, actualRice: 2,
  bankMoney: 100, bankRice: 2,
})
assert.equal(ledgerCalls.length, 0, 'a reopened deposit does not post a verified ledger entry')
assert.equal(auditCalls.length, 1)
assert.equal(auditCalls[0].next.status, 'selisih')

console.log('PASS — kebijakan rekonsiliasi murni, repository tenant-scoped/dynamic, dan application sync menjaga bukti serta status V5')
