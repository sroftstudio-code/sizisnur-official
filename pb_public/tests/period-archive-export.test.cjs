const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const { TextEncoder } = require('node:util')

const root = path.join(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest = { html: () => elements.app.innerHTML, modalHtml: () => elements["modal-root"].innerHTML };\nrender();\n})();'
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
const downloads = []
const blobs = []
let objectUrlSequence = 0
const document = {
  body: { classList: createClassList(), appendChild() {} },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {}, value: '' }) },
  addEventListener(type, listener) { (documentListeners[type] ||= []).push(listener) },
  querySelector() { return null },
  querySelectorAll() { return [] },
  createElement(tag) {
    return {
      tagName: tag.toUpperCase(), style: {}, href: '', download: '',
      click() { downloads.push({ name: this.download, href: this.href }) },
      remove() {},
    }
  },
}
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener(type, listener) { (windowListeners[type] ||= []).push(listener) },
  scrollTo() {}, open() { return null },
}
const URLMock = {
  createObjectURL(blob) { blobs.push(blob); return `blob:archive-test-${++objectUrlSequence}` },
  revokeObjectURL() {},
}
const context = {
  window, document, elements, localStorage, sessionStorage,
  navigator: { onLine: true, userAgent: 'period-archive-export-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob, URL: URLMock,
  FormData: function FormData() {}, TextEncoder, Uint8Array, DataView,
  setInterval() { return 1 }, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 12000 })

const bridge = window.__SiZisNurBridge
const db = bridge.db
const app = window.__SiZisNurTest

async function clickV5(key, id = '') {
  const button = { dataset: { v5Action: key, id } }
  button.closest = (selector) => selector === '[data-v5-action]' ? button : null
  const event = { target: button, preventDefault() {}, stopPropagation() {} }
  for (const listener of documentListeners.click || []) await listener(event)
}
function workbookEntries(buffer) {
  const entries = new Map()
  let offset = 0
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18)
    const nameLength = buffer.readUInt16LE(offset + 26)
    const extraLength = buffer.readUInt16LE(offset + 28)
    const nameStart = offset + 30
    const dataStart = nameStart + nameLength + extraLength
    const name = buffer.subarray(nameStart, nameStart + nameLength).toString('utf8')
    entries.set(name, buffer.subarray(dataStart, dataStart + size).toString('utf8'))
    offset = dataStart + size
  }
  return entries
}

;(async () => {
  const periodId = 'PR-ARCHIVE-EXPORT-TEST'
  db.periods.push({
    id: periodId, tenantId: 'TN-ANNUR', name: 'Periode Arsip Uji Ekspor', isRamadan: true,
    status: 'arsip', openedAt: '2026-03-01T00:00:00.000Z', closedAt: '2026-03-30',
  })
  db.periods.push({
    id: 'PR-OTHER-ARCHIVE-TEST', tenantId: 'TN-ALHIKMAH', name: 'Arsip Lembaga Lain',
    status: 'arsip', openedAt: '2026-03-01', closedAt: '2026-03-30',
  })

  db.transactions.push(
    {
      id: 'TX-ARCHIVE-OK', tenantId: 'TN-ANNUR', periodId, serial: 'ARC-0001',
      personId: 'PS-01', handledBy: 'US-AML', shiftId: 'SHIFT-ARCHIVE-OK', status: 'terverifikasi',
      createdAt: '2026-03-05T08:00:00.000Z',
      lines: [
        { category: 'Zakat Fitrah', type: 'uang', value: 180000 },
        { category: 'Infak/Sedekah', type: 'beras', value: 2.5 },
      ],
    },
    {
      id: 'TX-ARCHIVE-LEGACY', tenantId: 'TN-ANNUR', serial: 'ARC-LEGACY-0002',
      personId: 'PS-02', shiftId: 'SHIFT-LEGACY', status: 'terverifikasi',
      createdAt: '2026-03-06T08:00:00.000Z',
      lines: [{ category: 'Zakat Fitrah', type: 'uang', value: 45000 }],
    },
    {
      id: 'TX-ARCHIVE-OTHER-PERIOD', tenantId: 'TN-ANNUR', periodId: 'PR-OTHER-PERIOD',
      serial: 'OTHER-0001', personId: 'PS-02', lines: [], status: 'terverifikasi',
    },
    {
      id: 'TX-ARCHIVE-OTHER-TENANT', tenantId: 'TN-ALHIKMAH', periodId,
      serial: 'OTHER-TENANT-0001', personId: 'PS-T2', lines: [], status: 'terverifikasi',
    },
  )
  db.deposits.push({
    id: 'DEP-ARCHIVE-OK', tenantId: 'TN-ANNUR', periodId, transactionIds: ['TX-ARCHIVE-OK', 'TX-ARCHIVE-LEGACY'],
    actualMoney: 180000, actualRice: 2.5, status: 'terverifikasi', verifiedBy: 'US-BEN',
  })
  db.shiftSessions.push({
    id: 'SHIFT-ARCHIVE-OK', tenantId: 'TN-ANNUR', amilId: 'US-AML',
    openedAt: '2026-03-05T07:30:00.000Z', closedAt: '2026-03-05T09:00:00.000Z', status: 'closed',
  })
  db.shiftSessions.push({
    id: 'SHIFT-LEGACY', tenantId: 'TN-ANNUR', amilId: 'US-AML2',
    openedAt: '2026-02-27T08:00:00.000Z', closedAt: '2026-02-27T09:00:00.000Z', status: 'closed',
  })
  db.allocations.push({
    id: 'AL-ARCHIVE-OK', tenantId: 'TN-ANNUR', periodId, status: 'disetujui',
    name: 'Alokasi Uji', approvedBy: 'US-PGR', items: [{ mustahikId: 'MS-01', money: 100000, rice: 0 }],
  })
  db.distributions.push({
    id: 'DS-ARCHIVE-OK', tenantId: 'TN-ANNUR', periodId, allocationId: 'AL-ARCHIVE-OK',
    mustahikId: 'MS-01', money: 100000, rice: 0, status: 'tersalurkan', deliveredBy: 'US-REL',
  })
  db.corrections.push({
    id: 'COR-ARCHIVE-OK', tenantId: 'TN-ANNUR',
    transactionId: 'TX-ARCHIVE-OK', status: 'disetujui', deltaMoney: 5000,
  })
  db.journalEntries.push({
    id: 'JRN-ARCHIVE-OK', tenantId: 'TN-ANNUR',
    description: 'Jurnal periode arsip uji', reference: 'COR-ARCHIVE-OK', debit: 5000, credit: 0,
  })
  db.allocations.push({
    id: 'AL-ARCHIVE-LEGACY', tenantId: 'TN-ANNUR', name: 'Alokasi legacy terkait batch',
    status: 'disetujui', items: [{ mustahikId: 'MS-ARCHIVE-BATCH', money: 15000, rice: 0 }],
  })
  db.mustahiks.push({
    id: 'MS-ARCHIVE-BATCH', tenantId: 'TN-ANNUR', personId: 'PS-03', status: 'terverifikasi',
    finalStatus: 'MISKIN',
  })
  db.batches.push({
    id: 'BATCH-ARCHIVE-OK', tenantId: 'TN-ANNUR', periodId, allocationId: 'AL-ARCHIVE-LEGACY',
    status: 'selesai', volunteerId: 'US-REL', itemIds: ['MS-ARCHIVE-BATCH'],
  })
  db.distributions.push({
    id: 'DS-ARCHIVE-LEGACY', tenantId: 'TN-ANNUR', batchId: 'BATCH-ARCHIVE-OK',
    allocationId: 'AL-ARCHIVE-LEGACY', mustahikId: 'MS-ARCHIVE-BATCH',
    money: 15000, rice: 0, status: 'tersalurkan',
  })
  db.syncQueue.push({ id: 'SYNC-ARCHIVE-OK', tenantId: 'TN-ANNUR', type: 'transaction.created', payload: { transactionId: 'TX-ARCHIVE-OK' } })
  db.publicIntakeLinks.push({
    id: 'LINK-ARCHIVE-OK', tenantId: 'TN-ANNUR', periodId, token: 'public-link-demo', active: false,
  })
  db.notifications.push(
    { id: 'NT-ARCHIVE-OK', tenantId: 'TN-ANNUR', personId: 'PS-01', date: '2026-03-12', subject: 'Notifikasi dalam periode', status: 'lokal' },
    { id: 'NT-ARCHIVE-OUTSIDE', tenantId: 'TN-ANNUR', personId: 'PS-01', date: '2026-04-12', subject: 'Notifikasi di luar periode', status: 'lokal' },
  )
  db.audit.push({
    id: 'AUD-ARCHIVE-OK', tenantId: 'TN-ANNUR', at: '2026-03-06T12:00:00.000Z', by: 'US-ADM', type: 'TEST', detail: 'Tutup shift SHIFT-ARCHIVE-OK',
  })
  db.audit.push(
    { id: 'AUD-ARCHIVE-WINDOW', tenantId: 'TN-ANNUR', at: '2026-03-30T20:00:00.000Z', by: 'US-ADM', type: 'SETTING', detail: 'Pembaruan pengaturan umum tanpa referensi record periode' },
    { id: 'AUD-ARCHIVE-OUTSIDE', tenantId: 'TN-ANNUR', at: '2026-03-31T00:00:00.000Z', by: 'US-ADM', type: 'SETTING', detail: 'Pembaruan setelah periode ditutup' },
  )
  db.muzakki.push({
    id: 'MZ-ARCHIVE-OK', tenantId: 'TN-ANNUR', personId: 'PS-01', cardCode: 'KZM-ARCHIVE-01', active: true,
  })
  db.muzakkiMemberships.push({
    id: 'MEM-ARCHIVE-OK', tenantId: 'TN-ANNUR', personId: 'PS-01', status: 'aktif',
  })
  db.ruleHistory.push(
    { id: 'RH-ARCHIVE-BASELINE', tenantId: 'TN-ANNUR', version: 1, capturedAt: '2026-02-20T08:00:00.000Z', rules: { moneyRate: 45000, riceRate: 2.5 } },
    { id: 'RH-ARCHIVE-WITHIN', tenantId: 'TN-ANNUR', version: 2, action: 'perubahan', appliedAt: '2026-03-15T08:00:00.000Z', rules: { moneyRate: 50000, riceRate: 2.5 } },
    { id: 'RH-ARCHIVE-AFTER', tenantId: 'TN-ANNUR', version: 3, action: 'perubahan', appliedAt: '2026-04-01T08:00:00.000Z', rules: { moneyRate: 55000, riceRate: 2.5 } },
    { id: 'RH-ARCHIVE-OTHER-TENANT', tenantId: 'TN-ALHIKMAH', version: 1, appliedAt: '2026-03-15T08:00:00.000Z', rules: { moneyRate: 60000 } },
  )
  db.mustahiks.push({
    id: 'MS-ARCHIVE-RELATED', tenantId: 'TN-ANNUR', personId: 'PS-04', status: 'terverifikasi',
    finalStatus: 'FAKIR',
  })
  db.allocations[db.allocations.length - 1].items.push({ mustahikId: 'MS-ARCHIVE-RELATED', money: 25000, rice: 0 })

  bridge.login('US-ADM')
  bridge.state.page = 'periods'
  bridge.render()
  let page = app.html()
  assert.ok(page.includes('Periode Arsip Uji Ekspor'))
  assert.ok(page.includes('data-v5-action="period-archive-export"'), 'archived periods expose the XLSX archive action')
  assert.ok(!page.includes('data-v5-action="period-archive-export" data-id="PR-OTHER-PERIOD"'))
  assert.ok(!page.includes('data-v5-action="period-archive-export" data-id="PR-1447"'), 'active periods do not expose archive export')

  const before = {
    audit: db.audit.length,
    transactions: db.transactions.length,
    periodStatus: db.periods.find((period) => period.id === periodId).status,
  }
  await clickV5('period-archive-export', periodId)
  assert.equal(downloads.length, 1, 'the archived period export triggers a download')
  assert.ok(downloads[0].name.startsWith('SiZisNur-Arsip-PR-ARCHIVE-EXPORT-TEST-'))
  assert.ok(downloads[0].name.endsWith('.xlsx'))

  const bytes = Buffer.from(await blobs[0].arrayBuffer())
  const entries = workbookEntries(bytes)
  assert.ok(entries.has('[Content_Types].xml'))
  assert.ok(entries.has('xl/workbook.xml'))
  assert.ok(entries.has('xl/styles.xml'))
  assert.ok(entries.has('xl/worksheets/sheet1.xml'))
  const workbook = entries.get('xl/workbook.xml')
  assert.ok(workbook.includes('name="Ringkasan"'))
  assert.ok(workbook.includes('name="Penerimaan"'))
  assert.ok(workbook.includes('name="Setoran"'))
  assert.ok(workbook.includes('name="Shift Amil"'))
  assert.ok(workbook.includes('name="Alokasi"'))
  assert.ok(workbook.includes('name="Penyaluran"'))
  assert.ok(workbook.includes('name="Rincian Penerimaan"'))
  assert.ok(workbook.includes('name="Mustahik Terkait"'))
  assert.ok(workbook.includes('name="Muzakki Terkait"'))
  assert.ok(workbook.includes('name="Petugas Terkait"'))
  assert.ok(workbook.includes('name="Riwayat Aturan"'), 'rule history is represented in a separate worksheet')

  const allWorksheetXml = [...entries.entries()]
    .filter(([name]) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .map(([, content]) => content)
    .join('\n')
  assert.ok(allWorksheetXml.includes(periodId))
  assert.ok(allWorksheetXml.includes('Periode Arsip Uji Ekspor ·'), 'archive workbook labels Ramadan periods in the period name')
  assert.ok(allWorksheetXml.includes('Di dalam bulan Ramadhan'), 'archive workbook records the explicit period classification')
  assert.ok(allWorksheetXml.includes('TX-ARCHIVE-OK'))
  assert.ok(allWorksheetXml.includes('TX-ARCHIVE-LEGACY'), 'legacy transactions within period dates are included')
  assert.ok(allWorksheetXml.includes('DEP-ARCHIVE-OK'))
  assert.ok(allWorksheetXml.includes('SHIFT-ARCHIVE-OK'))
  assert.ok(allWorksheetXml.includes('SHIFT-LEGACY'), 'shift records linked by shiftId are included even without periodId')
  assert.ok(allWorksheetXml.includes('COR-ARCHIVE-OK'), 'legacy corrections linked by transactionId are included')
  assert.ok(allWorksheetXml.includes('JRN-ARCHIVE-OK'), 'journal entries linked by their reference ID are included')
  assert.ok(allWorksheetXml.includes('SYNC-ARCHIVE-OK'), 'sync events linked by payload transaction ID are included')
  assert.ok(allWorksheetXml.includes('NT-ARCHIVE-OK'), 'notifications for a related identity in the period window are included')
  assert.ok(!allWorksheetXml.includes('NT-ARCHIVE-OUTSIDE'), 'notifications outside the period window are excluded')
  assert.ok(allWorksheetXml.includes('AUD-ARCHIVE-OK'), 'audit events within the period date range are included')
  assert.ok(allWorksheetXml.includes('AUD-ARCHIVE-WINDOW'), 'audit events through the final archive date are included even without a record reference')
  assert.ok(!allWorksheetXml.includes('AUD-ARCHIVE-OUTSIDE'), 'audit events after the archive date are excluded')
  assert.ok(allWorksheetXml.includes('AL-ARCHIVE-OK'))
  assert.ok(allWorksheetXml.includes('AL-ARCHIVE-LEGACY'), 'legacy allocations referenced by an archived batch are included')
  assert.ok(allWorksheetXml.includes('DS-ARCHIVE-LEGACY'), 'legacy distributions referenced by a batch are included')
  assert.ok(allWorksheetXml.includes('MS-ARCHIVE-BATCH'), 'Mustahik IDs in a batch are resolved')
  assert.ok(allWorksheetXml.includes('MS-ARCHIVE-RELATED'))
  assert.ok(allWorksheetXml.includes('KZM-ARCHIVE-01'))
  assert.ok(allWorksheetXml.includes('RH-ARCHIVE-BASELINE'), 'the last known rule snapshot before the period is included')
  assert.ok(allWorksheetXml.includes('RH-ARCHIVE-WITHIN'), 'rule changes during the period are included')
  assert.ok(!allWorksheetXml.includes('RH-ARCHIVE-AFTER'), 'rule changes after the period are excluded')
  assert.ok(!allWorksheetXml.includes('RH-ARCHIVE-OTHER-TENANT'), 'rule history from another tenant is excluded')
  assert.ok(allWorksheetXml.includes('Zakat Fitrah'))
  assert.ok(!allWorksheetXml.includes('TX-ARCHIVE-OTHER-PERIOD'), 'records from another period are excluded')
  assert.ok(!allWorksheetXml.includes('TX-ARCHIVE-OTHER-TENANT'), 'records from another tenant are excluded')
  assert.ok(!allWorksheetXml.includes('Arsip Lembaga Lain'))

  const dataSheet = entries.get('xl/worksheets/sheet2.xml')
  assert.ok(dataSheet.includes('<autoFilter ref='))
  assert.ok(dataSheet.includes('state="frozen"'), 'data sheets freeze their header row')
  assert.equal(db.audit.length, before.audit, 'exporting an archive does not mutate audit records')
  assert.equal(db.transactions.length, before.transactions, 'exporting an archive does not mutate transactions')
  assert.equal(db.periods.find((period) => period.id === periodId).status, before.periodStatus, 'export leaves the period archived')

  const downloadsBeforeDenied = downloads.length
  await clickV5('period-archive-export', 'PR-1447')
  await clickV5('period-archive-export', 'PR-OTHER-ARCHIVE-TEST')
  assert.equal(downloads.length, downloadsBeforeDenied, 'active periods and periods from another tenant cannot be exported')

  bridge.login('US-AML')
  await clickV5('period-archive-export', periodId)
  assert.equal(downloads.length, downloadsBeforeDenied, 'non-admin tenant roles cannot export period archives')

  console.log('PASS — ekspor XLSX multi-sheet hanya untuk periode arsip, seluruh koleksi periode dan referensi terkait terlingkup tenant, serta tidak mengubah data operasional')
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
