const assert = require('node:assert/strict');
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const appPath = path.join(__dirname, '..', 'js', 'app.js');
const revisionPath = path.join(__dirname, '..', 'js', 'revision-v5.js');
let source = fs.readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest={mustahikModal,scoreMustahik,navigateRef:navigate,loginRef:login,html:()=>elements.app.innerHTML,modalHtml:()=>elements["modal-root"].innerHTML};\nrender();\nwindow.__SiZisNurBridge.db = window.__SiZisNurBridge.seedMultiTenant();\nwindow.__SiZisNurBridge.persist();\n})();'
);
source += '\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'tenant-territories.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'transaction-calculator.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'presentation', 'territory-forms.js'), 'utf8') + '\n;\n' + fs.readFileSync(revisionPath, 'utf8');

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.get(key) || null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}
const localStorage = new MemoryStorage();
const sessionStorage = new MemoryStorage();
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' } };
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '' }); },
  addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
  createElement() { return { style: {}, click() {}, remove() {} }; },
};
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, open() { return null; } };
const context = {
  window, document, elements, localStorage, sessionStorage, console, Date, Math, JSON, Map, Set,
  Blob: function Blob() {}, URL: {}, FormData: function FormData() {}, setInterval() {}, clearInterval() {},
  Intl, Number, String, Object, Array, RegExp, Error, Promise, setTimeout() { return 0; }, clearTimeout() {},
};
vm.createContext(context);
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 5000 });
const app = window.__SiZisNurTest;
const bridge = window.__SiZisNurBridge;
const db = bridge.db;

// Master data examples and lembaga-specific foreign-key boundaries.
const annurArea = db.areas.find((x) => x.tenantId === 'TN-ANNUR');
const alhikmahArea = db.areas.find((x) => x.tenantId === 'TN-ALHIKMAH');
assert.equal(annurArea.name, 'Perumahan VPA - Marbella 2');
assert.equal(alhikmahArea.name, 'Kompleks Buana Citra');

// Column H is now a tenant-scoped master reference rather than a hard-coded NON RW 10 label.
assert.ok(db.mustahiks.filter((x) => x.tenantId === 'TN-ANNUR').every((x) => String(x.region).startsWith('AREA_RT|')),
  'unambiguous legacy VPA RT03 values should migrate to the An-Nur RT primary key');
const annurRtForScore = db.rts.find((x) => x.tenantId === 'TN-ANNUR');
const alhikmahRtForScore = db.rts.find((x) => x.tenantId === 'TN-ALHIKMAH');
assert.equal(window.__SIZISNUR_SCORE_MUSTAHIK_REGION('', 'TN-ANNUR'), 0);
assert.equal(window.__SIZISNUR_SCORE_MUSTAHIK_REGION(`NON_AREA|${annurArea.id}`, 'TN-ANNUR'), 50);
assert.equal(window.__SIZISNUR_SCORE_MUSTAHIK_REGION(`AREA_RT|${annurRtForScore.id}`, 'TN-ANNUR'), 100);
assert.equal(window.__SIZISNUR_SCORE_MUSTAHIK_REGION(`NON_AREA|${annurArea.id}`, 'TN-ALHIKMAH'), 0,
  'a Daerah ID from another tenant must not be accepted');
assert.equal(window.__SIZISNUR_SCORE_MUSTAHIK_REGION(`AREA_RT|${alhikmahRtForScore.id}`, 'TN-ANNUR'), 0,
  'an RT ID from another tenant must not be accepted');
const annurAssessmentField = window.__SIZISNUR_MUSTAHIK_REGION_FIELD({ region: '' }, 'TN-ANNUR');
assert.ok(annurAssessmentField.includes(`NON_AREA|${annurArea.id}`));
assert.ok(annurAssessmentField.includes(`AREA_RT|${annurRtForScore.id}`));
assert.ok(annurAssessmentField.includes('Non-Perumahan VPA - Marbella 2'));
assert.ok(!annurAssessmentField.includes('Kompleks Buana Citra'));
const alhikmahAssessmentField = window.__SIZISNUR_MUSTAHIK_REGION_FIELD({ region: '' }, 'TN-ALHIKMAH');
assert.ok(alhikmahAssessmentField.includes(`NON_AREA|${alhikmahArea.id}`));
assert.ok(alhikmahAssessmentField.includes('Non-Kompleks Buana Citra'));
assert.ok(!alhikmahAssessmentField.includes('Perumahan VPA - Marbella 2'));
const annurRws = db.rws.filter((x) => x.tenantId === 'TN-ANNUR');
const alhikmahRws = db.rws.filter((x) => x.tenantId === 'TN-ALHIKMAH');
assert.equal(annurRws.length, 1);
assert.equal(annurRws[0].name, 'RW 10');
assert.equal(db.rts.filter((x) => x.tenantId === 'TN-ANNUR' && x.rwId === annurRws[0].id).length, 6);
assert.equal(alhikmahRws.length, 2);
assert.equal(JSON.stringify(alhikmahRws.map((rw) => db.rts.filter((x) => x.tenantId === 'TN-ALHIKMAH' && x.rwId === rw.id).length).sort((a, b) => a - b)), '[5,10]');
assert.ok(db.rws.every((rw) => db.areas.some((area) => area.id === rw.areaId && area.tenantId === rw.tenantId)));
assert.ok(db.rts.every((rt) => db.rws.some((rw) => rw.id === rt.rwId && rw.tenantId === rt.tenantId)));

// The existing identities migrate to references, while the master IDs remain scoped per lembaga.
const annurPerson = db.persons.find((x) => x.id === 'PS-01');
const alhikmahPerson = db.persons.find((x) => x.id === 'PS-T2');
assert.ok(annurPerson, 'Annur demo person should exist');
assert.ok(alhikmahPerson, 'Al-Hikmah demo person should exist');
assert.equal(annurPerson.domicileStatus, 'warga_daerah');
assert.equal(annurPerson.areaId, annurArea.id);
assert.equal(db.rws.find((x) => x.id === annurPerson.rwId).name, 'RW 10');
assert.equal(alhikmahPerson.domicileStatus, 'non_daerah');
assert.equal(alhikmahPerson.areaId, null);

// Form fields are dropdowns backed by lembaga master data; free-typed RT is absent.
const annurForm = window.__SIZISNUR_DOMICILE_FIELDS(null, 'TN-ANNUR');
assert.ok(annurForm.includes('Warga Perumahan VPA - Marbella 2'));
assert.ok(annurForm.includes('Non-Perumahan VPA - Marbella 2'));
assert.ok(annurForm.includes('name="rwId"'));
assert.ok(annurForm.includes('name="rtId"'));
assert.ok(!annurForm.includes('name="rt"'));

// Dynamic RW -> RT filtering follows the selected Lembaga's Master Wilayah.
const refreshDomicile = window.__SIZISNUR_REFRESH_DOMICILE;
const alhikmahRw1 = alhikmahRws[0];
const alhikmahRw2 = alhikmahRws[1];
const rtForRw1 = db.rts.find((item) => item.tenantId === 'TN-ALHIKMAH' && item.rwId === alhikmahRw1.id);
const rtForRw2 = db.rts.find((item) => item.tenantId === 'TN-ALHIKMAH' && item.rwId === alhikmahRw2.id);
const domicileNodes = {
  detail: { hidden: false },
  label: { textContent: '' },
  rw: { value: alhikmahRw1.id, innerHTML: '', required: false, disabled: false },
  rt: { value: rtForRw1.id, innerHTML: '', required: false, disabled: false },
};
const domicileForm = {
  dataset: { tenantId: 'TN-ALHIKMAH' },
  elements: {
    domicileStatus: { value: 'warga_daerah' },
    rwId: domicileNodes.rw,
    rtId: domicileNodes.rt,
  },
  querySelector(selector) {
    if (selector === '[data-domicile-detail]') return domicileNodes.detail;
    if (selector === '[data-domicile-area-label]') return domicileNodes.label;
    return null;
  },
};
refreshDomicile(domicileForm);
assert.equal(domicileNodes.detail.hidden, false);
assert.equal(domicileNodes.rw.disabled, false);
assert.equal(domicileNodes.rt.disabled, false);
assert.ok(domicileNodes.rt.innerHTML.includes(rtForRw1.id));
assert.ok(!domicileNodes.rt.innerHTML.includes(rtForRw2.id));
domicileNodes.rw.value = alhikmahRw2.id;
refreshDomicile(domicileForm, { rwId: alhikmahRw2.id });
assert.ok(domicileNodes.rt.innerHTML.includes(rtForRw2.id));
assert.ok(!domicileNodes.rt.innerHTML.includes(rtForRw1.id));
assert.equal(domicileNodes.rt.value, rtForRw2.id, 'changing RW selects an RT belonging to the new RW');
domicileForm.elements.domicileStatus.value = 'non_daerah';
refreshDomicile(domicileForm);
assert.equal(domicileNodes.detail.hidden, true);
assert.equal(domicileNodes.rw.disabled, true);
assert.equal(domicileNodes.rt.disabled, true);
assert.equal(domicileNodes.rw.required, false);
assert.equal(domicileNodes.rt.required, false);
assert.match(domicileNodes.label.textContent, /Non-Kompleks Buana Citra/);
const annurRt = db.rts.find((x) => x.tenantId === 'TN-ANNUR');
const annurPersonTest = { id: 'PS-TERRITORY-TEST', tenantId: 'TN-ANNUR' };
window.__SIZISNUR_SAVE_DOMICILE(annurPersonTest, { domicileStatus: 'warga_daerah', rwId: annurRws[0].id, rtId: annurRt.id }, 'TN-ANNUR');
assert.deepEqual(
  { status: annurPersonTest.domicileStatus, areaId: annurPersonTest.areaId, rwId: annurPersonTest.rwId, rtId: annurPersonTest.rtId },
  { status: 'warga_daerah', areaId: annurArea.id, rwId: annurRws[0].id, rtId: annurRt.id }
);
window.__SIZISNUR_SAVE_DOMICILE(annurPersonTest, { domicileStatus: 'non_daerah' }, 'TN-ANNUR');
assert.equal(annurPersonTest.domicileStatus, 'non_daerah');
assert.equal(annurPersonTest.areaId, null);
assert.equal(annurPersonTest.rwId, null);
assert.equal(annurPersonTest.rtId, null);
assert.throws(
  () => window.__SIZISNUR_SAVE_DOMICILE(annurPersonTest, {
    domicileStatus: 'warga_daerah', rwId: alhikmahRws[0].id,
    rtId: db.rts.find((x) => x.tenantId === 'TN-ALHIKMAH').id,
  }, 'TN-ANNUR'),
  /Pilih RW dan RT yang valid/
);

// Mustahik column H is now the single source for score geography and administrative domicile.
const sampleMustahik = db.mustahiks.find((x) => x.tenantId === 'TN-ANNUR');
const samplePerson = db.persons.find((x) => x.id === sampleMustahik.personId);
const regionBeforeSync = sampleMustahik.region;
const infoResident = window.__SIZISNUR_MUSTAHIK_DOMICILE_INFO(`AREA_RT|${annurRt.id}`, 'TN-ANNUR');
assert.equal(infoResident.valid, true);
assert.equal(infoResident.statusLabel, `Warga ${annurArea.name}`);
assert.equal(infoResident.rwLabel, annurRws[0].name);
assert.equal(infoResident.rtLabel, annurRt.name);
window.__SIZISNUR_SYNC_MUSTAHIK_DOMICILE(samplePerson, `AREA_RT|${annurRt.id}`, 'TN-ANNUR');
assert.deepEqual(
  { status: samplePerson.domicileStatus, areaId: samplePerson.areaId, rwId: samplePerson.rwId, rtId: samplePerson.rtId },
  { status: 'warga_daerah', areaId: annurArea.id, rwId: annurRws[0].id, rtId: annurRt.id }
);
const infoNonArea = window.__SIZISNUR_MUSTAHIK_DOMICILE_INFO(`NON_AREA|${annurArea.id}`, 'TN-ANNUR');
assert.equal(infoNonArea.status, 'non_daerah');
window.__SIZISNUR_SYNC_MUSTAHIK_DOMICILE(samplePerson, `NON_AREA|${annurArea.id}`, 'TN-ANNUR');
assert.equal(samplePerson.domicileStatus, 'non_daerah');
assert.equal(samplePerson.areaId, null);
assert.equal(samplePerson.rwId, null);
assert.equal(samplePerson.rtId, null);
assert.equal(sampleMustahik.region, regionBeforeSync, 'syncing the derived person fields does not rewrite column H');
assert.equal(window.__SIZISNUR_MUSTAHIK_DOMICILE_INFO(`AREA_RT|${db.rts.find((x) => x.tenantId === 'TN-ALHIKMAH').id}`, 'TN-ANNUR').valid, false,
  'cross-tenant RT references cannot be synced into An-Nur');

// The active V5 Muzakki and Mustahik forms place domicile choices before the address.
app.loginRef('US-PTG');
app.mustahikModal(null);
let modal = app.modalHtml();
assert.ok(modal.includes('Wilayah penilaian (kolom H)'));
assert.ok(modal.includes('Jalur Asnaf lain (kolom Q)'));
for (const route of ['IBNU SABIL', 'FISABILILLAH', 'GHARIMIN', 'RIQAB', 'AMIL']) assert.ok(modal.includes(route));
assert.ok(modal.includes('data-mustahik-domicile="status"'));
assert.ok(modal.includes('data-mustahik-domicile="rw"'));
assert.ok(modal.includes('data-mustahik-domicile="rt"'));
assert.ok(!modal.includes('name="domicileStatus"'));
assert.ok(!modal.includes('name="rwId"'));
assert.ok(!modal.includes('name="rtId"'));
app.mustahikModal(sampleMustahik);
modal = app.modalHtml();
assert.match(modal, /data-mustahik-domicile="status">Warga Perumahan VPA - Marbella 2<\/div>/);
assert.match(modal, /data-mustahik-domicile="rw">RW 10<\/div>/);
assert.match(modal, /data-mustahik-domicile="rt">RT 03<\/div>/);
assert.ok(!modal.includes('[object Object]'), 'the synchronized labels show territory names rather than object values');

// Lembaga admin pages and recaps render the hierarchy for the selected tenant.
app.navigateRef('tenant');
assert.ok(app.html().includes('Master wilayah administratif'));
assert.ok(app.html().includes('Perumahan VPA - Marbella 2'));
assert.ok(app.html().includes('RW 10'));
assert.ok(app.html().includes('RT 06'));
assert.ok(app.html().includes('Rekap identitas Daerah / RW / RT'));
assert.ok(app.html().includes('Mustahik'));
app.navigateRef('mustahik');
assert.ok(app.html().includes('Rekap Mustahik per Daerah / RW / RT'));
assert.ok(app.html().includes('Wilayah penilaian (kolom H)'));
app.navigateRef('muzakki');
assert.ok(app.html().includes('Rekap Muzakki per Daerah / RW / RT'));
app.loginRef('US-OPR');
app.navigateRef('muzakki');
assert.ok(app.html().includes('Rekap Muzakki per Daerah / RW / RT'));
assert.ok(app.html().includes('Tingkat'));
app.loginRef('US-PGR');
app.navigateRef('reports');
assert.ok(app.html().includes('Rekap identitas per Daerah / RW / RT'));
assert.ok(app.html().includes('Tingkat'));

app.loginRef('US-PTG');
bridge.set('tenantId', () => 'TN-ALHIKMAH');
app.navigateRef('tenant');
assert.ok(app.html().includes('Kompleks Buana Citra'));
assert.ok(app.html().includes('RW 1'));
assert.ok(app.html().includes('RW 2'));
assert.ok(app.html().includes('RT 10'));
const alForm = window.__SIZISNUR_DOMICILE_FIELDS(null, 'TN-ALHIKMAH');
assert.ok(alForm.includes('Warga Kompleks Buana Citra'));
db.tenants.push({ id: 'TN-NEW', name: 'Lembaga Uji', status: 'aktif' });
const newTenantForm = window.__SIZISNUR_DOMICILE_FIELDS(null, 'TN-NEW');
assert.ok(newTenantForm.includes('Warga Lembaga Uji'));
assert.ok(db.areas.some((x) => x.tenantId === 'TN-NEW' && x.name === 'Lembaga Uji'));
assert.ok(db.rws.filter((x) => x.tenantId === 'TN-ALHIKMAH').every((x) => x.areaId === alhikmahArea.id));

console.log('PASS — master Daerah/RW/RT per tenant, H score 0/50/100 dengan validasi ID, opsi asnaf, formulir dan rekap hierarkis');
