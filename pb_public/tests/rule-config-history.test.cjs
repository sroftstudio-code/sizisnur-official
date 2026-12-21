const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')

const root = path.join(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8')

class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}

const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' }, 'toast-host': { innerHTML: '' } }
const listeners = {}
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '' }) },
  addEventListener(type, callback) { (listeners[type] ||= []).push(callback) },
  querySelector() { return null },
  querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {} } },
}
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener() {}, scrollTo() {}, open() { return null },
}
const context = {
  window, document, elements, localStorage, sessionStorage, console, Date, Math, JSON, Map, Set,
  Blob: function Blob() {}, URL: {}, FormData: function FormData() { this.entries = () => [] },
  setInterval() {}, clearInterval() {}, Intl, Number, String, Object, Array, RegExp, Error, Promise,
  TextEncoder, setTimeout() { return 0 }, clearTimeout() {}, navigator: { onLine: true, userAgent: 'rule-config-test' },
}
vm.createContext(context)
vm.runInContext(source, context, { timeout: 8000 })
const A = window.__SiZisNurBridge
A.db = A.seedMultiTenant()
A.persist()

function click(action, id = '') {
  const button = { dataset: { action, id }, disabled: false }
  const target = {
    closest(selector) {
      if (selector === '[data-action]') return button
      return null
    },
  }
  for (const listener of listeners.click || []) listener({ target, preventDefault() {} })
}

A.login('US-ADM', false)
A.state.page = 'settings'
A.render()
let html = elements.app.innerHTML
assert.match(html, /Tarif & Konfigurasi Perhitungan/)
assert.match(html, /data-action="rule-history"/, 'history button should be beside the page heading')
assert.match(html, /data-action="edit-rules"/, 'read-only mode should offer Ubah')
assert.match(html, /id="moneyRate"[^>]*disabled/, 'tariff inputs must be disabled on first view')
assert.match(html, /id="source"[^>]*disabled/, 'source textarea must be disabled on first view')
assert.doesNotMatch(html, /Simpan tarif dan parameter lembaga/, 'save button must stay hidden in read-only mode')

const db = A.db
const annurRule = db.rules.find((item) => item.tenantId === 'TN-ANNUR')
const originalMoneyRate = annurRule.moneyRate
click('edit-rules')
html = elements.app.innerHTML
assert.match(html, /id="moneyRate"[^>]*required/, 'edit mode should enable the tariff inputs')
assert.doesNotMatch(html, /id="moneyRate"[^>]*disabled/)
assert.match(html, /Simpan tarif dan parameter lembaga/)
assert.equal(A.state.ruleEditMode, true)

const baseline = A.ruleHistoryForTenant().find((item) => item.id === annurRule.historyId)
assert.ok(baseline, 'first settings visit should preserve the pre-existing policy as baseline history')
assert.equal(baseline.rules.moneyRate, originalMoneyRate)
assert.equal(baseline.rules.regionalSk, '')
assert.ok(baseline.capturedAt, 'baseline should disclose when the legacy configuration snapshot was recorded')

const editedValues = {
  moneyRate: '47000', riceRate: '2.5', fidyahRate: '67000', kafaratMealRate: '32000',
  nisabGoldGram: '85', goldPricePerGram: '1100000', professionNisabMonthly: '7800000',
  zakatRate: '2.5', rounding: '10000', fakir: '50', miskin: '35', mualaf: '15',
  scoreThreshold: '', source: 'Keputusan Pengurus Lembaga 01/2026',
  regionalSk: 'SK Wilayah Kota Batam 02/2026',
}
assert.throws(() => A.requestRuleSave({ ...editedValues, scoreThreshold: '-1' }), /ambang skor/,'negative score threshold must be rejected by domain validation')
A.requestRuleSave(editedValues)
assert.equal(annurRule.moneyRate, originalMoneyRate, 'requesting save must not apply a tariff before confirmation')
assert.equal(A.state.modal.title, 'Konfirmasi Perubahan Tarif & Parameter')
assert.match(A.state.modal.body, /Rp 45\.000/)
assert.match(A.state.modal.body, /Rp 47\.000/)
assert.match(A.state.modal.body, /SK wilayah terbaru/)
assert.ok(A.state.pendingRuleUpdate, 'pending candidate must remain separate from active DB values')

click('cancel-rule-save')
assert.equal(annurRule.moneyRate, originalMoneyRate, 'cancel must leave active tariff unchanged')
assert.equal(A.state.ruleEditMode, true, 'cancel confirmation returns to edit mode')
assert.equal(A.state.pendingRuleUpdate, null)

A.requestRuleSave(editedValues)
click('confirm-rule-save')
assert.equal(annurRule.moneyRate, 47000, 'only final confirmation applies the new tariff')
assert.equal(annurRule.fidyahRate, 67000)
assert.equal(annurRule.regionalSk, editedValues.regionalSk)
assert.equal(annurRule.version, 2)
assert.equal(A.state.ruleEditMode, false, 'successful save returns the screen to read-only')
assert.equal(A.state.pendingRuleUpdate, null)
const firstApplied = A.ruleHistoryForTenant().find((item) => item.id === annurRule.historyId)
assert.equal(firstApplied.action, 'perubahan')
assert.equal(firstApplied.version, 2)
assert.equal(firstApplied.rules.moneyRate, 47000)
assert.equal(baseline.rules.moneyRate, originalMoneyRate, 'earlier baseline record must never be overwritten')

click('rule-history')
assert.equal(A.state.modal.title, 'Riwayat Tarif & Parameter Lembaga')
assert.match(A.state.modal.body, /Versi 2/)
assert.match(A.state.modal.body, /Versi 1/)
assert.match(A.state.modal.body, /tidak dapat direkonstruksi/, 'legacy history limitation must be explicit')
click('rule-history-detail', baseline.id)
assert.match(A.state.modal.title, /Detail Riwayat Tarif/)
assert.match(A.state.modal.body, /Tarif fitrah \/ jiwa/)
click('rule-history-replay', baseline.id)
assert.match(A.state.modal.title, /Konfirmasi Replikasi/)
assert.match(A.state.modal.body, /wajib memperbarui/)
click('confirm-rule-replay', baseline.id)
assert.equal(A.state.ruleEditMode, true)
assert.equal(A.state.ruleReplaySourceId, baseline.id)
assert.equal(A.state.ruleDraft.moneyRate, originalMoneyRate, 'replay should load the old values into a draft')
assert.equal(annurRule.moneyRate, 47000, 'replay must not change the active tariff')

assert.throws(() => A.requestRuleSave({ ...editedValues, moneyRate: '45000', source: baseline.rules.source }), /Sumber\/keputusan aturan dan SK wilayah terbaru wajib sama-sama diperbarui/)
const replayValues = {
  ...editedValues,
  moneyRate: '45000',
  fidyahRate: '65000',
  goldPricePerGram: '1078608.56',
  professionNisabMonthly: '7640144',
  kafaratMealRate: '0',
  source: 'Keputusan baru setelah evaluasi riwayat versi awal',
  regionalSk: 'SK Wilayah Kota Batam terbaru Nomor 03 Tahun 2026',
}
A.requestRuleSave(replayValues)
assert.equal(annurRule.moneyRate, 47000, 'replayed draft is not active before final confirmation')
click('confirm-rule-save')
assert.equal(annurRule.moneyRate, 45000)
assert.equal(annurRule.version, 3)
const replayed = A.ruleHistoryForTenant().find((item) => item.id === annurRule.historyId)
assert.equal(replayed.action, 'replikasi')
assert.equal(replayed.basedOnHistoryId, baseline.id)
assert.equal(replayed.rules.source, replayValues.source)
assert.equal(replayed.rules.regionalSk, replayValues.regionalSk)
assert.equal(baseline.rules.source, '...', 'historical source stays immutable after replay')
assert.equal(baseline.rules.moneyRate, originalMoneyRate, 'historical tariff stays immutable after replay')

// Leaving the tariff screen discards an unapplied edit; re-entry always starts read-only.
click('edit-rules')
A.navigate('dashboard')
assert.equal(A.state.ruleEditMode, false)
assert.equal(A.state.ruleDraft, null)
A.navigate('settings')
assert.match(elements.app.innerHTML, /id="moneyRate"[^>]*disabled/, 'returning to tariff settings must start read-only')
assert.doesNotMatch(elements.app.innerHTML, /Simpan tarif dan parameter lembaga/)

// Rules and their history remain isolated per tenant.
A.login('US-T2', false)
A.state.page = 'settings'
A.render()
assert.equal(A.ruleHistoryForTenant().length, 1)
assert.equal(A.ruleHistoryForTenant()[0].tenantId, 'TN-ALHIKMAH')
assert.notEqual(A.ruleHistoryForTenant()[0].id, baseline.id)
assert.equal(db.rules.find((item) => item.tenantId === 'TN-ALHIKMAH').moneyRate, 50000)

console.log('PASS — konfigurasi tarif read-only, edit eksplisit, konfirmasi perubahan sebelum penerapan, riwayat append-only, detail/replikasi dengan pembaruan sumber & SK wilayah, dan isolasi tenant tervalidasi')
