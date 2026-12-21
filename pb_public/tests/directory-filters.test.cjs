const assert = require('node:assert/strict');
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const appPath = path.join(__dirname, '..', 'js', 'app.js');
const revisionPath = path.join(__dirname, '..', 'js', 'revision-v5.js');
const coreSource = fs.readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');
const revisionSource = fs.readFileSync(revisionPath, 'utf8').replace(/\r\n/g, '\n');
assert.doesNotMatch(coreSource, /function muzakkiPage\s*\(/, 'legacy Muzakki page renderer must stay removed');
assert.doesNotMatch(coreSource, /function muzakkiTable\s*\(/, 'legacy Muzakki table renderer must stay removed');
assert.doesNotMatch(coreSource, /search-muzakki/, 'legacy Muzakki search ID and listener must stay removed');
assert.doesNotMatch(coreSource, /get muzakkiPage|name==='muzakkiPage'/, 'legacy renderer must not remain exposed through the core bridge');
assert.doesNotMatch(revisionSource, /A\.set\('muzakkiPage'/, 'V5 renderer must not be redundantly re-exported through the bridge');
assert.match(revisionSource, /case 'muzakki': return muzakkiPageV5\(\)/, 'V5 must remain the active Muzakki page renderer');
let source = coreSource;
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest={loginRef:login,html:()=>elements.app.innerHTML};\nrender();\n})();'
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
const listeners = {};
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', value: '', dataset: {} }); },
  addEventListener(type, listener) { (listeners[type] ||= []).push(listener); },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return { style: {}, click() {}, remove() {} }; },
};
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, open() { return null; } };
const context = {
  window, document, elements, localStorage, sessionStorage, navigator: { onLine: true, userAgent: 'directory-filter-test' },
  console, Date, Math, JSON, Map, Set, Blob: function Blob() {}, URL: {},
  FormData: function FormData() {}, setInterval() {}, clearInterval() {},
  Intl, Number, String, Object, Array, RegExp, Error, Promise,
  setTimeout() { return 0; }, clearTimeout() {},
};
vm.createContext(context);
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 5000 });

const app = window.__SiZisNurTest;
const bridge = window.__SiZisNurBridge;
const db = bridge.db;
const tenantId = 'TN-ANNUR';
const area = db.areas.find((item) => item.tenantId === tenantId);
const rw = db.rws.find((item) => item.tenantId === tenantId && item.areaId === area.id);
const rts = db.rts.filter((item) => item.tenantId === tenantId && item.rwId === rw.id);
assert.ok(rts.length >= 2, 'fixture needs at least two RT values');

function addPerson(id, name, domicileStatus, rtId = null) {
  const isResident = domicileStatus === 'warga_daerah';
  const rt = isResident ? db.rts.find((item) => item.id === rtId && item.tenantId === tenantId) : null;
  db.persons.push({
    id, tenantId, name, phone: '', email: '', address: `${name} address`,
    domicileStatus,
    areaId: isResident ? area.id : null,
    rwId: isResident ? rw.id : null,
    rtId: rt?.id || null,
  });
  return db.persons[db.persons.length - 1];
}
function fire(type, field) {
  if (typeof field.closest !== 'function') field.closest = () => null;
  if (typeof field.matches !== 'function') field.matches = () => false;
  (listeners[type] || []).forEach((listener) => listener({ target: field }));
}

app.loginRef('US-ADM');

// Muzakki directory: resident / non-resident and tenant RW/RT filters.
const wargaA = addPerson('PS-FILTER-WA', 'Warga Filter A', 'warga_daerah', rts[0].id);
const wargaB = addPerson('PS-FILTER-WB', 'Warga Filter B', 'warga_daerah', rts[1].id);
const nonWarga = addPerson('PS-FILTER-ND', 'Non Daerah Filter', 'non_daerah');
db.muzakki.push(
  { id: 'MZ-FILTER-WA', tenantId, personId: wargaA.id, active: true },
  { id: 'MZ-FILTER-WB', tenantId, personId: wargaB.id, active: true },
  { id: 'MZ-FILTER-ND', tenantId, personId: nonWarga.id, active: true },
);
bridge.state.page = 'muzakki';
bridge.render();
let html = app.html();
assert.match(html, /muzakki-list-domicile-filter/);
assert.match(html, /muzakki-list-rw-filter/);
assert.match(html, /muzakki-list-rt-filter/);
assert.match(html, /muzakki-list-search/);
assert.doesNotMatch(html, /id="search-muzakki"/, 'V5 search must not collide with the legacy app.js search handler');

fire('change', { id: 'muzakki-list-domicile-filter', value: 'warga_daerah' });
html = app.html();
assert.match(html, /Warga Filter A/);
assert.match(html, /Warga Filter B/);
assert.doesNotMatch(html, /Non Daerah Filter/, 'resident filter must exclude non-resident identities');

fire('change', { id: 'muzakki-list-rt-filter', value: rts[0].id });
html = app.html();
assert.match(html, /Warga Filter A/);
assert.doesNotMatch(html, /Warga Filter B/, 'RT filter must narrow by the selected tenant RT');

fire('change', { id: 'muzakki-list-domicile-filter', value: 'non_daerah' });
html = app.html();
assert.match(html, /Non Daerah Filter/);
assert.doesNotMatch(html, /Warga Filter A/);
assert.equal(bridge.state.filters[`muzakkiList:${tenantId}`].rwId, '', 'non-resident selection clears the local RW filter');
assert.equal(bridge.state.filters[`muzakkiList:${tenantId}`].rtId, '', 'non-resident selection clears the local RT filter');

// The search redraws only the table body and keeps the input outside it.
fire('input', { id: 'muzakki-list-search', value: 'Non Daerah Filter' });
html = app.html();
assert.match(html, /Non Daerah Filter/);
assert.match(html, /muzakki-list-search/);

// Mustahik directory: administrative domicile, final asnaf, and verification are independent filters.
const mFakirCalonPerson = addPerson('PS-FILTER-MF', 'Calon Fakir Lokal', 'warga_daerah', rts[0].id);
const mMiskinVerifiedPerson = addPerson('PS-FILTER-MM', 'Miskin Verified Lokal', 'warga_daerah', rts[1].id);
const mMualafVerifiedPerson = addPerson('PS-FILTER-MU', 'Mualaf Verified NonDaerah', 'non_daerah');
db.mustahiks.push(
  { id: 'MS-FILTER-F', tenantId, personId: mFakirCalonPerson.id, finalStatus: 'FAKIR', asnaf: 'FAKIR', status: 'calon', score: 410, region: `AREA_RT|${rts[0].id}` },
  { id: 'MS-FILTER-M', tenantId, personId: mMiskinVerifiedPerson.id, finalStatus: 'MISKIN', asnaf: 'MISKIN', status: 'terverifikasi', score: 310, region: `AREA_RT|${rts[1].id}` },
  { id: 'MS-FILTER-U', tenantId, personId: mMualafVerifiedPerson.id, finalStatus: 'MUALAF', asnaf: 'MUALAF', status: 'terverifikasi', score: 200, region: `NON_AREA|${area.id}`, asnafRoute: 'MUALAF', mualafRoute: true },
);
bridge.state.page = 'mustahik';
bridge.render();
html = app.html();
assert.match(html, /mustahik-list-domicile-filter/);
assert.match(html, /mustahik-list-rw-filter/);
assert.match(html, /mustahik-list-rt-filter/);
assert.match(html, /mustahik-list-asnaf-filter/);
assert.match(html, /mustahik-list-verification-filter/);
assert.match(html, /Status verifikasi/);
assert.match(html, /table-pagination/, 'filtered directories must continue to use the shared pagination renderer');
fire('input', { id: 'mustahik-list-search', value: 'Lokal' });

fire('change', { id: 'mustahik-list-domicile-filter', value: 'warga_daerah' });
html = app.html();
assert.match(html, /Calon Fakir Lokal/);
assert.match(html, /Miskin Verified Lokal/);
assert.doesNotMatch(html, /Mualaf Verified NonDaerah/);

fire('change', { id: 'mustahik-list-rt-filter', value: rts[0].id });
html = app.html();
assert.match(html, /Calon Fakir Lokal/);
assert.doesNotMatch(html, /Miskin Verified Lokal/);

fire('input', { id: 'mustahik-list-search', value: 'Mualaf' });
fire('change', { id: 'mustahik-list-domicile-filter', value: 'non_daerah' });
fire('change', { id: 'mustahik-list-asnaf-filter', value: 'MUALAF' });
fire('change', { id: 'mustahik-list-verification-filter', value: 'terverifikasi' });
html = app.html();
assert.match(html, /Mualaf Verified NonDaerah/);
assert.doesNotMatch(html, /Calon Fakir Lokal/);
assert.doesNotMatch(html, /Miskin Verified Lokal/);

fire('input', { id: 'mustahik-list-search', value: 'Mualaf Verified' });
html = app.html();
assert.match(html, /Mualaf Verified NonDaerah/);
assert.match(html, /mustahik-list-search/);

fire('click', { closest(selector) {
  if (selector !== '[data-v5-action]') return null;
  return { dataset: { v5Action: 'mustahik-list-filter-reset', id: '' } };
} });
html = app.html();
assert.equal(bridge.state.filters[`mustahikList:${tenantId}`].asnaf, 'all');
assert.equal(bridge.state.filters[`mustahikList:${tenantId}`].verification, 'all');
assert.equal(bridge.state.filters[`mustahikList:${tenantId}`].domicile, 'all');

// Add a second tenant to this shared test database and prove rows, master options, and filter state stay isolated.
const tenantB = 'TN-FILTER-OTHER';
const areaB = { id: 'AREA-FILTER-OTHER', tenantId: tenantB, name: 'Kompleks Filter B', active: true };
const rwB = { id: 'RW-FILTER-OTHER-99', tenantId: tenantB, areaId: areaB.id, name: 'RW 99', active: true };
const rtB = { id: 'RT-FILTER-OTHER-99', tenantId: tenantB, rwId: rwB.id, name: 'RT 99', active: true };
bridge.db.tenants.push({ id: tenantB, name: 'Lembaga Filter B', daerah: areaB.name, areaId: areaB.id, status: 'aktif' });
bridge.db.users.push({ id: 'US-FILTER-OTHER', tenantId: tenantB, name: 'Admin Lembaga Filter B', role: 'Admin', active: true });
bridge.db.areas.push(areaB);
bridge.db.rws.push(rwB);
bridge.db.rts.push(rtB);
bridge.db.persons.push({
  id: 'PS-MUZAKKI-T2', tenantId: tenantB, name: 'Muzakki Lembaga Filter B', phone: '', email: '', address: 'Alamat uji',
  domicileStatus: 'warga_daerah', areaId: areaB.id, rwId: rwB.id, rtId: rtB.id,
});
bridge.db.muzakki.push({ id: 'MZ-FILTER-T2', tenantId: tenantB, personId: 'PS-MUZAKKI-T2', active: true, cardCode: 'KZM-FILTER-B-01' });
bridge.persist();
app.loginRef('US-FILTER-OTHER');
assert.equal(bridge.tenantId(), tenantB);
assert.ok(areaB && rwB && rtB, 'second tenant fixture must have its own area, RW, and RT master data');
bridge.state.page = 'muzakki';
bridge.render();
html = app.html();
assert.match(html, /Muzakki Lembaga Filter B/);
assert.doesNotMatch(html, /Warga Filter A|Warga Filter B|Non Daerah Filter/);
assert.match(html, new RegExp(rwB.id));
const annurRwIds = bridge.db.rws.filter((item) => item.tenantId === tenantId).map((item) => item.id);
assert.ok(annurRwIds.every((id) => !html.includes(id)), 'An-Nur RW IDs must not appear in the second tenant filter controls');
assert.equal(bridge.state.filters[`muzakkiList:${tenantId}`].domicile, 'non_daerah', 'An-Nur filter state is retained for that tenant');
assert.equal(bridge.state.filters[`muzakkiList:${tenantB}`].domicile, 'all', 'second tenant starts with its own independent filter state');

const personB = {
  id: 'PS-FILTER-T2', tenantId: tenantB, name: 'Mustahik Lembaga Filter B', phone: '', email: '', address: 'Alamat uji',
  domicileStatus: 'warga_daerah', areaId: areaB.id, rwId: rwB.id, rtId: rtB.id,
};
bridge.db.persons.push(personB);
bridge.db.mustahiks.push({
  id: 'MS-FILTER-T2', tenantId: tenantB, personId: personB.id, finalStatus: 'MISKIN', asnaf: 'MISKIN',
  status: 'calon', score: 300, region: `AREA_RT|${rtB.id}`,
});
bridge.state.page = 'mustahik';
bridge.render();
html = app.html();
assert.match(html, /Mustahik Lembaga Filter B/);
assert.doesNotMatch(html, /Calon Fakir Lokal|Miskin Verified Lokal|Mualaf Verified NonDaerah/);
fire('change', { id: 'mustahik-list-rw-filter', value: rwB.id });
fire('change', { id: 'mustahik-list-rt-filter', value: rtB.id });
fire('change', { id: 'mustahik-list-asnaf-filter', value: 'MISKIN' });
fire('change', { id: 'mustahik-list-verification-filter', value: 'calon' });
html = app.html();
assert.match(html, /Mustahik Lembaga Filter B/);
assert.equal(bridge.state.filters[`mustahikList:${tenantB}`].rwId, rwB.id);
assert.equal(bridge.state.filters[`mustahikList:${tenantB}`].rtId, rtB.id);
assert.equal(bridge.state.filters[`mustahikList:${tenantB}`].asnaf, 'MISKIN');
assert.equal(bridge.state.filters[`mustahikList:${tenantB}`].verification, 'calon');

console.log('PASS — filter domisili/RW/RT per Lembaga untuk Muzakki dan Mustahik, filter asnaf/verifikasi, pencarian, reset, serta isolasi data dan state antar-tenant');
