const assert = require('node:assert/strict');
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');

const appPath = require('node:path').join(__dirname, '..', 'js', 'app.js');
const revisionPath = require('node:path').join(__dirname, '..', 'js', 'revision-v5.js');
let source = fs.readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest={seed,scoreMustahik,classifyMustahik,validateMustahikIncome,allocationMoney,allocationRice,WORKBOOK_BASELINE,createWorkbookStage,workbookStageModal,mustahikModal,metrics,navigateRef:navigate,dbRef:()=>db,loginRef:login,html:()=>elements.app.innerHTML,modalHtml:()=>elements["modal-root"].innerHTML};\nrender();\n})();'
);

source += '\n' + fs.readFileSync(require('node:path').join(__dirname, '..', 'js', 'domains', 'tenant-territories.js'), 'utf8') + '\n;\n' + fs.readFileSync(require('node:path').join(__dirname, '..', 'js', 'domains', 'transaction-calculator.js'), 'utf8') + '\n;\n' + fs.readFileSync(require('node:path').join(__dirname, '..', 'js', 'presentation', 'territory-forms.js'), 'utf8') + '\n;\n' + fs.readFileSync(revisionPath, 'utf8');

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.get(key) || null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

const localStorage = new MemoryStorage();
const sessionStorage = new MemoryStorage();
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' } };
const documentListeners = {};
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '' }); },
  addEventListener(type, listener) { (documentListeners[type] ||= []).push(listener); },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return { style: {}, click() {}, remove() {} }; }
};
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener() {}, scrollTo() {}, open() { return null; }
};
const context = {
  window, document, elements, localStorage, sessionStorage,
  console, Date, Math, JSON, Map, Set, Blob: function Blob() {}, URL: {},
  FormData: function FormData() {}, setInterval() {}, clearInterval() {},
  Intl, Number, String, Object, Array, RegExp, Error, Promise, setTimeout() { return 0; }, clearTimeout() {}
};
vm.createContext(context);
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 5000 });
const app = window.__SiZisNurTest;
app.bridge = window.__SiZisNurBridge;
const db = app.dbRef();
// Keep the seed operational workspace empty; this permission/rendering scenario
// owns its minimal active-period and transaction fixtures.
db.periods.push({ id: 'PR-WORKBOOK-ROLE-TEST', tenantId: 'TN-ANNUR', name: 'Periode uji role', status: 'aktif', openedAt: '2026-11-01' });
db.transactions.push({ id: 'TR-WORKBOOK-ROLE-TEST', tenantId: 'TN-ANNUR', periodId: 'PR-WORKBOOK-ROLE-TEST', serial: 'ROLE-0001', personId: 'PS-01', jiwa: 1, lines: [{ category: 'Zakat Fitrah', type: 'uang', value: 45000 }], status: 'paid', createdAt: '2026-11-01T08:00:00Z', handledBy: 'US-AML' });
db.deposits.push({ id: 'ST-WORKBOOK-ROLE-TEST', tenantId: 'TN-ANNUR', periodId: 'PR-WORKBOOK-ROLE-TEST', amilId: 'US-AML', transactionIds: ['TR-WORKBOOK-ROLE-TEST'], declaredMoney: 45000, declaredRice: 0, actualMoney: 45000, actualRice: 0, status: 'menunggu', createdAt: '2026-11-01T09:00:00Z' });

assert.equal(db.version, 5, 'database schema must be V5');
assert.deepEqual(Array.from(app.bridge.ROLES), ['Admin', 'Muzakki', 'Operator', 'Amil', 'Bendahara', 'Relawan', 'Pengurus'], 'the revised actor matrix must contain exactly seven roles');
assert.equal(window.__SiZisNurAuditHash('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'audit checksum must use SHA-256');
app.loginRef('US-PTG');
app.bridge.aud('TEST_AUDIT', 'uji integritas rantai');
assert.equal(window.__SiZisNurAuditVerify().valid, true, 'audit chain must verify after append');
const auditLatest = db.audit.find(x => x.tenantId === 'TN-ANNUR');
const auditDetail = auditLatest.detail; auditLatest.detail += ' diubah';
assert.equal(window.__SiZisNurAuditVerify().valid, false, 'audit chain must detect edited details');
auditLatest.detail = auditDetail;
assert.equal(window.__SiZisNurAuditVerify().valid, true, 'audit chain must verify after restoring original record');
assert.equal(db.mustahiks.filter(x => x.tenantId === 'TN-ANNUR').length, 129);
assert.equal(app.WORKBOOK_BASELINE.operators.reduce((n,x)=>n+x.jiwa,0), 3114);
assert.equal(app.WORKBOOK_BASELINE.operators.reduce((n,x)=>n+x.money,0), 175_240_500);
assert.equal(app.WORKBOOK_BASELINE.operators.reduce((n,x)=>n+x.blankos,0), 980);
assert.equal(app.WORKBOOK_BASELINE.receipts.riceZakat + app.WORKBOOK_BASELINE.receipts.riceInfaq, 1954.1);
assert.equal(app.WORKBOOK_BASELINE.incentives, undefined, 'workbook incentive calculations are no longer part of the active system baseline');
assert.equal(app.bridge.PAGES.incentives, undefined, 'incentive navigation must be removed');
assert.equal(app.bridge.can('incentives'), false, 'no role can access the retired incentive page');
const asnafCounts = Object.fromEntries(['FAKIR','MISKIN','MUALAF','CUKUP LAYAK'].map(k => [k, db.mustahiks.filter(x => (x.finalStatus || x.asnaf) === k).length]));
assert.deepEqual(asnafCounts, { FAKIR: 21, MISKIN: 103, MUALAF: 5, 'CUKUP LAYAK': 0 });

// Workbook scoring: factor weights and the 4–5 juta default branch.
assert.equal(app.scoreMustahik({ region: '', housing: 'Milik sendiri', marital: 'Menikah', incomeBand: 'NOL', dependents: 1 }), 175);
assert.equal(app.scoreMustahik({ region: 'NON RW 10', housing: 'Menumpang', marital: 'Tidak menikah', incomeBand: '<1 JUTA', dependents: 2 }), 280);
assert.equal(app.scoreMustahik({ region: 'VPA / RW 10', housing: 'Kontrakan', marital: 'Menikah', incomeBand: '4-5 JUTA', dependents: 3 }), 275);
assert.equal(app.scoreMustahik({ region: 'VPA / RW 10', housing: 'Kost', marital: 'Cerai mati', incomeBand: '>5 JUTA', dependents: '4 ATAU LEBIH' }), 400);
assert.equal(app.scoreMustahik({ region: 'VPA / RW 10', housing: 'Kost', marital: 'Cerai mati', incomeBand: '>5 JUTA', dependents: 4 }), 300, 'numeric 4 follows formula default 0; only literal 4 ATAU LEBIH receives 100');

// Formula thresholds stay intact; score-based Fakir/Miskin takes precedence over Q.
assert.equal(app.classifyMustahik(0, false).finalStatus, '');
assert.equal(app.classifyMustahik(240, false).finalStatus, 'CUKUP LAYAK');
assert.equal(app.classifyMustahik(241, false).finalStatus, 'MISKIN');
assert.equal(app.classifyMustahik(360, false).finalStatus, 'MISKIN');
assert.equal(app.classifyMustahik(361, false).finalStatus, 'FAKIR');
assert.equal(app.classifyMustahik(195, true).finalStatus, 'MUALAF');
assert.equal(app.classifyMustahik(300, true).finalStatus, 'MISKIN');
assert.equal(app.classifyMustahik(400, true).finalStatus, 'FAKIR');
assert.equal(app.classifyMustahik(380, true).finalStatus, 'FAKIR', 'the score-based FAKIR result has priority even when Q is selected');

// Q is eligible only when the score path returns CUKUP LAYAK, for all six choices.
for (const route of ['MUALAF', 'IBNU SABIL', 'FISABILILLAH', 'GHARIMIN', 'RIQAB', 'AMIL']) {
  assert.equal(app.classifyMustahik(195, route).finalStatus, route, `${route} should be selected when P is CUKUP LAYAK`);
  assert.equal(app.classifyMustahik(300, route).finalStatus, 'MISKIN', `${route} must retain the P=MISKIN branch`);
  assert.equal(app.classifyMustahik(380, route).finalStatus, 'FAKIR', `${route} must not override P=FAKIR`);
}

// The optional nominal must remain inside the selected monthly-income band.
assert.equal(app.validateMustahikIncome('', '2-3 JUTA').valid, true, 'the extra nominal is optional');
assert.equal(app.validateMustahikIncome('2.000.000', '2-3 JUTA').valid, true);
assert.equal(app.validateMustahikIncome('2.999.999', '2-3 JUTA').valid, true);
assert.equal(app.validateMustahikIncome('4.000.000', '2-3 JUTA').valid, false, '4 million cannot be saved under 2–3 million');
assert.equal(app.validateMustahikIncome('4.000.000', '4-5 JUTA').valid, true);
assert.equal(app.validateMustahikIncome('5.000.000', '4-5 JUTA').valid, true);
assert.equal(app.validateMustahikIncome('5.000.001', '>5 JUTA').valid, true);
assert.equal(app.validateMustahikIncome('0', 'NOL').valid, true);
assert.equal(app.validateMustahikIncome('500.000', '').valid, false, 'a nominal requires a selected L band');
assert.equal(app.validateMustahikIncome('999999999999999999999999999', '>5 JUTA').valid, false, 'unbounded numeric strings must not be persisted as an unsafe rupiah value');

// Modal forms autosave values and choices, restore them on reopen, and never persist passwords.
const draftForm = {
  dataset: { form: 'draft-regression', id: 'MS-DRAFT-1' },
  elements: [
    { name: 'fullName', type: 'text', value: 'Nama Draft' },
    { name: 'route', type: 'radio', value: 'AMIL', checked: true },
    { name: 'consent', type: 'checkbox', value: 'yes', checked: true },
    { name: 'password', type: 'password', value: 'not-to-save' },
  ],
  closest(selector) { return selector === '.modal' ? {} : null; },
  querySelector() { return null; },
};
assert.equal(app.bridge.saveModalDraft(draftForm), true);
draftForm.elements[0].value = '';
draftForm.elements[1].checked = false;
draftForm.elements[2].checked = false;
draftForm.elements[3].value = '';
assert.equal(app.bridge.restoreModalDraft(draftForm), true);
assert.equal(draftForm.elements[0].value, 'Nama Draft');
assert.equal(draftForm.elements[1].checked, true);
assert.equal(draftForm.elements[2].checked, true);
assert.equal(draftForm.elements[3].value, '', 'password fields are not restored from modal drafts');
assert.equal(app.bridge.clearModalDraft(draftForm), true);
draftForm.elements[0].value = 'Form baru';
assert.equal(app.bridge.restoreModalDraft(draftForm), false, 'successful submit can clear the saved draft');
const appSourceForModal = fs.readFileSync(appPath, 'utf8');
assert.ok(appSourceForModal.includes("case'close-modal-bg':break;"), 'clicking the backdrop must not close the modal');
assert.ok(appSourceForModal.includes('saveModalDraft(form)'), 'modal changes should autosave drafts for all currently active form modules');
assert.ok(!appSourceForModal.includes('legacyLines'), 'retired V3 transaction-line drafts must not remain in the active modal draft flow');
assert.ok(appSourceForModal.includes('sharedLines'), 'V5 shared transaction calculator rows must be persisted as part of the modal draft');
assert.ok(fs.readFileSync(revisionPath, 'utf8').includes('__SIZISNUR_RESTORE_TRANSACTION_LINES'), 'shared transaction calculator rows must be reconstructed before restoring their fields');
assert.ok(appSourceForModal.includes("window.addEventListener('pagehide',()=>saveModalDrafts())"), 'leaving the page should flush the active modal draft');

// The revised role matrix is enforced by page access and all role pages render.
app.loginRef('US-PTG');
for (const page of ['workbook', 'mustahik', 'tenant', 'users', 'periods', 'settings']) {
  app.navigateRef(page);
  assert.ok(!app.html().includes('Kesalahan tampilan'), `${page} page should render for Admin`);
}
assert.ok(app.html().length > 0);
assert.ok(app.bridge.can('mustahik'));
assert.ok(!app.bridge.can('allocation'), 'Admin does not own allocation approval or treasury actions');
assert.ok(!app.bridge.can('incentives'), 'Admin cannot access an incentive module that has been removed');
app.navigateRef('schedule');
assert.ok(app.html().includes('Pelacakan Shift Amil'), 'Admin can access automatic Amil shift tracking');
app.navigateRef('workbook');
assert.ok(app.html().includes('175.240.500'));
assert.ok(app.html().includes('753,04'));
assert.ok(app.html().includes('row 16'));
assert.deepEqual(JSON.parse(JSON.stringify(app.WORKBOOK_BASELINE.mustahik.formulaRecalc)), { fakir: 21, miskin: 102, cukupLayak: 1, mualaf: 5, mismatchRow: 16 });

app.loginRef('US-BEN');
assert.ok(!app.bridge.can('incentives'), 'Bendahara cannot access the removed incentive feature');
assert.ok(!app.bridge.can('schedule'), 'Bendahara does not access shift tracking');
for (const page of ['workbook', 'allocation', 'reports', 'deposits', 'ledger', 'distribution', 'corrections', 'audit']) {
  app.navigateRef(page);
  assert.ok(!app.html().includes('Kesalahan tampilan'), `${page} page should render for Bendahara`);
}
app.navigateRef('allocation');
assert.ok(app.html().includes('Rencana alokasi'));
assert.ok(app.bridge.can('ledger'));
assert.ok(!app.bridge.can('users'));
app.workbookStageModal(2);
assert.ok(app.modalHtml().includes('workbook-stage-allocation'));
assert.ok(app.modalHtml().includes('37.500'));
assert.ok(app.modalHtml().includes('13,04'));

for (const [uid, allowed, denied] of [
  ['US-PGR', ['dashboard','workbook','allocation','reports','audit','transactions','deposits','ledger','corrections','schedule'], ['users','mustahik','settings','muzakki','incentives']],
  ['US-AML', ['dashboard','transactions','schedule','muzakki','corrections','amil-guide','help'], ['allocation','deposits','users','incentives']],
  ['US-OPR', ['dashboard','transactions','muzakki','corrections','help'], ['allocation','deposits','users','amil-guide']],
  ['US-REL', ['dashboard','distribution','help'], ['transactions','allocation','deposits']],
  ['US-MZK', ['my-zis','help'], ['dashboard','transactions','deposits','allocation']],
]) {
  app.loginRef(uid);
  for (const page of allowed) {
    app.navigateRef(page);
    assert.ok(!app.html().includes('Kesalahan tampilan'), `${uid} ${page} should render`);
    assert.ok(app.bridge.can(page), `${uid} should be permitted to ${page}`);
    if (uid === 'US-PGR' && page === 'transactions') {
      assert.ok(app.html().includes('Baca laporan'), 'Pengurus can read transaction records');
      assert.ok(!app.html().includes('data-v5-action=\"receipt-open\"'), 'Pengurus cannot open or act on a transaction receipt');
      assert.ok(!app.html().includes('data-v5-action=\"correction-new\"'), 'Pengurus cannot request transaction corrections');
    }
    if (uid === 'US-PGR' && page === 'deposits') {
      assert.ok(app.html().includes('Read-only'), 'Pengurus sees cash handovers as read-only');
      assert.ok(!app.html().includes('data-v5-action=\"deposit-create\"'), 'Pengurus cannot create a handover');
      assert.ok(!app.html().includes('data-v5-action=\"deposit-stage1-open\"'), 'Pengurus cannot reconcile physical cash');
    }
    if (uid === 'US-PGR' && page === 'corrections') {
      assert.ok(!app.html().includes('data-v5-action=\"correction-review-open\"'), 'Pengurus cannot decide a correction');
    }
  }
  for (const page of denied) assert.ok(!app.bridge.can(page), `${uid} must not be permitted to ${page}`);
}
app.loginRef('US-T2');
assert.ok(!app.bridge.can('workbook'), 'Lembaga B must not access An-Nur workbook');
app.loginRef('US-PTG');
app.mustahikModal(null);
assert.ok(app.modalHtml().includes('incomeBand'));
assert.ok(app.modalHtml().includes('Jalur Asnaf lain (kolom Q)'));
for (const route of ['MUALAF', 'IBNU SABIL', 'FISABILILLAH', 'GHARIMIN', 'RIQAB', 'AMIL']) assert.ok(app.modalHtml().includes(`value=\"${route}\"`), `survey Q should offer ${route}`);
assert.ok(app.modalHtml().includes('ID Pendaftaran'), 'the survey form exposes its generated registration ID');
assert.match(app.modalHtml(), /name="registrationId"[^>]*readonly/, 'the registration ID field is read-only');
assert.ok(!app.modalHtml().includes('name="domicileStatus"'), 'administrative domicile is not independently editable in the mustahik survey');
assert.ok(!app.modalHtml().includes('name="rwId"'));
assert.ok(!app.modalHtml().includes('name="rtId"'));
assert.ok(app.modalHtml().includes('data-mustahik-domicile="status"'));
assert.ok(app.modalHtml().includes('mustahik-income-guide'));
app.navigateRef('mustahik');
assert.ok(app.html().includes('mustahik-detail-v5'), 'the mustahik directory exposes Detail as its table action');
assert.ok(!app.html().includes('data-v5-action="mustahik-edit-v5"'), 'direct editing is removed from the directory table');
const detailTarget = db.mustahiks.find((item) => item.tenantId === 'TN-ANNUR');
function clickV5Action(action, id) {
  const target = { dataset: { v5Action: action, id }, closest(selector) { return selector === '[data-v5-action]' ? this : null; } };
  const event = { target, preventDefault() {}, stopPropagation() {} };
  for (const listener of documentListeners.click || []) listener(event);
}
clickV5Action('mustahik-detail-v5', detailTarget.id);
assert.ok(app.modalHtml().includes('Detail survei calon mustahik'), 'Detail opens the selected survey');
assert.ok(app.modalHtml().includes('readonly-value'), 'survey detail uses read-only values');
assert.ok(!app.modalHtml().includes('data-form="mustahik"'), 'the Detail modal does not expose editable survey inputs');
assert.ok(app.modalHtml().includes('mustahik-edit-confirm-v5'), 'Edit survei is available from inside Detail');
clickV5Action('mustahik-edit-confirm-v5', detailTarget.id);
assert.ok(app.modalHtml().includes('Konfirmasi edit survei'), 'entering edit mode requires a confirmation step');
clickV5Action('mustahik-edit-v5', detailTarget.id);
assert.ok(app.modalHtml().includes('data-form="mustahik"'), 'the confirmed action opens the editable survey form');

// Approved corrections are overlays and never mutate the original transaction totals.
app.loginRef('US-BEN');
const correctionTarget = db.transactions.find((x) => x.tenantId === 'TN-ANNUR');
if (correctionTarget) {
  const beforeCorrection = app.bridge.transactionTotals(correctionTarget);
  const savedLineItems = correctionTarget.lines.map((x) => ({ ...x }));
  db.corrections.push({ id: 'CR-TEST-OVERLAY', tenantId: correctionTarget.tenantId, transactionId: correctionTarget.id, status: 'disetujui', deltaMoney: 1234, deltaRice: 0.25 });
  const afterCorrection = app.bridge.transactionTotals(correctionTarget);
  assert.equal(afterCorrection.money, beforeCorrection.money + 1234, 'approved money correction is reflected as an overlay');
  assert.equal(afterCorrection.rice, beforeCorrection.rice + 0.25, 'approved rice correction is reflected as an overlay');
  assert.deepEqual(correctionTarget.lines.map((x) => ({ ...x })), savedLineItems, 'source transaction lines remain unchanged');
  db.corrections.pop();
}

// Exact two-stage workbook allocation and aggregate totals.
app.createWorkbookStage(1, 'Tahap 1 Test', 'uji');
app.createWorkbookStage(2, 'Tahap 2 Test', 'uji');
const plans = db.allocations.filter(x => x.source === 'workbook-1447');
const stage1 = plans.find(x => x.stage === 1);
const stage2 = plans.find(x => x.stage === 2);
assert.equal(app.allocationMoney(stage1), 71_900_000);
assert.equal(app.allocationRice(stage1), 685);
assert.equal(app.allocationMoney(stage2), 76_387_500);
assert.equal(app.allocationRice(stage2), 1_197.6);
assert.equal(stage2.balanceMoney, 37_500);
assert.equal(stage2.balanceRicePackages, 13.04);
stage1.status = 'disetujui';
stage2.status = 'disetujui';
assert.equal(app.allocationMoney(stage1) + app.allocationMoney(stage2), 148_287_500);
assert.equal(app.allocationRice(stage1) + app.allocationRice(stage2), 1_882.6);
assert.equal(app.metrics().allocatedWorkbook, 148_287_500);
assert.equal(app.metrics().allocatedLedger, 0);
assert.throws(() => app.createWorkbookStage(1, 'Duplikat', 'uji'), /sudah ada/);

console.log('PASS — seed 129 mustahik sintetis (21/103/5)');
console.log('PASS — skor, ambang klasifikasi, enam jalur Asnaf lain, dan draft modal mengikuti aturan yang diminta');
console.log('PASS — matriks tujuh role, pembatasan Pengurus read-only dan halaman operasional ter-render');
console.log('PASS — koreksi terkendali menjadi overlay tanpa menimpa transaksi sumber');
console.log('PASS — Tahap 1 dan Tahap 2 cocok dengan total Rp148.287.500 dan 1.882,6 kg');
console.log('PASS — saldo tahap 2 tetap terpisah dan agregat dua tahap cocok dengan baseline workbook');
