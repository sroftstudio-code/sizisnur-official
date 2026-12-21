const assert = require('node:assert/strict');
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const appPath = path.join(__dirname, '..', 'js', 'app.js');
const revisionPath = path.join(__dirname, '..', 'js', 'revision-v5.js');
let appSource = fs.readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');
appSource = appSource.replace(
  'render();\n})();',
  'window.__SiZisNurTest={mustahikModal,modalHtml:()=>elements["modal-root"].innerHTML,html:()=>elements.app.innerHTML,loginRef:login,navigateRef:navigate};\nrender();\n})();'
);
appSource += '\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'tenant-territories.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'transaction-calculator.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'presentation', 'territory-forms.js'), 'utf8') + '\n;\n' + fs.readFileSync(revisionPath, 'utf8');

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
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', value: '' }); },
  addEventListener(type, listener) { (documentListeners[type] ||= []).push(listener); },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return { style: {}, click() {}, remove() {} }; },
};
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener() {}, scrollTo() {}, open() { return null; }, setTimeout,
};
const context = {
  window, document, elements, localStorage, sessionStorage,
  console, Date, Math, JSON, Map, Set, Blob: function Blob() {}, URL: {},
  FormData: function FormData() {}, setInterval() {}, clearInterval() {},
  Intl, Number, String, Object, Array, RegExp, Error, Promise,
  setTimeout() { return 0; }, clearTimeout() {},
};
vm.createContext(context);
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(appSource, context, { timeout: 8000 });
const app = window.__SiZisNurTest;
const bridge = window.__SiZisNurBridge;
const ids = window.__SIZISNUR_MUSTAHIK_IDS;
const cards = window.__SIZISNUR_MUSTAHIK_CARDS;
const db = bridge.db;

function clickV5Action(action, id = '') {
  const target = {
    dataset: { v5Action: action, id },
    closest(selector) { return selector === '[data-v5-action]' ? this : null; },
  };
  const event = { target, preventDefault() {}, stopPropagation() {} };
  for (const listener of documentListeners.click || []) listener(event);
}

// New and legacy Mustahik records all receive tenant-scoped IDs with DDMMYY + sequence.
for (const tenantId of new Set(db.mustahiks.map((item) => item.tenantId))) {
  const records = db.mustahiks.filter((item) => item.tenantId === tenantId);
  const registrationIds = records.map((item) => item.registrationId);
  assert.ok(registrationIds.every((value) => /^\d{10,}$/.test(value)), 'all seeded/legacy Mustahik records should receive a numeric registration ID');
  assert.equal(new Set(registrationIds).size, registrationIds.length, 'registration IDs should be unique within a tenant');
}

const prior = { id: 'MS-REG-PRIOR', tenantId: 'TN-ANNUR', registrationId: '0301250042', createdAt: '2025-01-03T10:00:00.000Z' };
const first = { id: 'MS-REG-FIRST', tenantId: 'TN-ANNUR', createdAt: '2025-01-03T11:00:00.000Z' };
const secondOtherTenant = { id: 'MS-REG-OTHER-TENANT', tenantId: 'TN-ALHIKMAH', createdAt: '2025-01-03T12:00:00.000Z' };
db.mustahiks.push(prior, first, secondOtherTenant);
assert.equal(ids.ensure(first, first.createdAt), true);
assert.equal(first.registrationId, '0301250043', 'same tenant and day should continue the sequence after the maximum existing suffix');
assert.equal(first.registrationDate, '2025-01-03');
assert.equal(ids.ensure(secondOtherTenant, secondOtherTenant.createdAt), true);
assert.equal(secondOtherTenant.registrationId, '0301250001', 'sequence is scoped to the tenant, not shared between institutions');
assert.equal(ids.ensure(first, '2025-01-04'), false, 'editing an existing record must preserve its original registration ID');
assert.equal(first.registrationId, '0301250043');
const duplicate = { id: 'MS-REG-DUPLICATE', tenantId: 'TN-ANNUR', registrationId: first.registrationId, createdAt: '2025-01-03T13:00:00.000Z' };
db.mustahiks.push(duplicate);
assert.equal(ids.ensure(duplicate, duplicate.createdAt), true, 'duplicate imported IDs must be reissued');
assert.equal(duplicate.registrationId, '0301250044');

// The survey exposes a read-only field. Save logic generates the ID and does not trust form data.
app.loginRef('US-PTG');
app.mustahikModal(null);
assert.match(app.modalHtml(), /name="registrationId"[^>]*value="\d{10,}"[^>]*readonly/, 'the form previews a system-generated numeric ID in a read-only field');
assert.ok(app.modalHtml().includes('Format DDMMYY + nomor urut empat digit'));
const coreSource = fs.readFileSync(appPath, 'utf8');
assert.ok(coreSource.includes('ensureMustahikRegistrationId(m,m.createdAt)'), 'the submit path asks the system to ensure an ID');
assert.ok(!/m\.registrationId\s*=\s*d\.registrationId/.test(coreSource), 'a submitted registrationId value must never be copied into the record');

// Verified Mustahik cards carry the tenant, internal record ID, and registration ID.
const mustahik = db.mustahiks.find((item) => item.id === 'MS-02' && item.tenantId === 'TN-ANNUR');
const person = db.persons.find((item) => item.id === mustahik.personId && item.tenantId === 'TN-ANNUR');
assert.ok(mustahik && person);
assert.equal(mustahik.status, 'terverifikasi');
const cardToken = cards.token(mustahik);
assert.equal(cardToken, `SIZISNUR|MUSTAHIK|TN-ANNUR|MS-02|${mustahik.registrationId}`);
const cardData = cards.lookup(mustahik.id);
assert.equal(cardData.mustahik, mustahik);
assert.equal(cardData.person, person);
const cardMarkup = cards.markup(mustahik, person);
assert.ok(cardMarkup.includes(mustahik.registrationId));
assert.ok(cardMarkup.includes('KUPON PENERIMAAN ZAKAT'));
const unverified = { ...mustahik, id: 'MS-UNVERIFIED', status: 'calon', registrationId: '0301250099' };
db.mustahiks.push(unverified);
assert.throws(() => cards.lookup(unverified.id), /hanya dapat diterbitkan setelah survei terverifikasi/i);
db.mustahiks.pop();
const auditBeforePreview = db.audit.filter((item) => item.type === 'MUSTAHIK_KARTU').length;
cards.show(mustahik.id);
assert.ok(app.modalHtml().includes('Unduh kartu PNG'));
assert.ok(app.modalHtml().includes('Cetak / Simpan PDF'));
assert.equal(mustahik.cardIssuedAt || null, null, 'opening or downloading a preview does not issue the card');
assert.equal(db.audit.filter((item) => item.type === 'MUSTAHIK_KARTU').length, auditBeforePreview, 'preview does not create a card-issuance audit');

// Survey verification remains independent from card issuance and any notification queue.
const autoCardPerson = { ...person, id: 'P-MUSTAHIK-AUTO-CARD', tenantId: 'TN-ANNUR', phone: '081299998877' };
db.persons.push(autoCardPerson);
const autoCardMustahik = {
  ...mustahik,
  id: 'MS-AUTO-CARD-VERIFY',
  personId: autoCardPerson.id,
  registrationId: '0301250199',
  status: 'calon',
  cardIssuedAt: null,
  cardIssuedBy: null,
};
db.mustahiks.push(autoCardMustahik);
const queuedMustahikNotifications = [];
window.__SIZISNUR_NOTIFICATION_CENTER = { enqueue: (item) => { queuedMustahikNotifications.push(item); return [item] } };
clickV5Action('mustahik-verify-v5', autoCardMustahik.id);
assert.equal(autoCardMustahik.status, 'terverifikasi');
assert.equal(autoCardMustahik.cardIssuedAt || null, null, 'survey verification must not issue a card automatically');
assert.equal(queuedMustahikNotifications.length, 0, 'survey verification must not enqueue email or WhatsApp notification');
cards.show(autoCardMustahik.id);
assert.equal(queuedMustahikNotifications.length, 0, 'opening the preview must remain side-effect free');
clickV5Action('mustahik-card-issue-v5', autoCardMustahik.id);
assert.ok(autoCardMustahik.cardIssuedAt, 'explicit Email/local issuance creates card metadata');
assert.equal(queuedMustahikNotifications.length, 1, 'explicit Email/local issuance creates one notification event');
assert.equal(queuedMustahikNotifications[0].type, 'mustahik_card');
assert.equal(queuedMustahikNotifications[0].sourceRef, autoCardMustahik.id);
assert.deepEqual(JSON.parse(JSON.stringify(queuedMustahikNotifications[0].channels)), ['email'], 'the fallback issuance route is explicitly Email-only and does not create a blocked WhatsApp job');
delete window.__SIZISNUR_NOTIFICATION_CENTER;

// Relawan scanning is still constrained to tenant + assigned batch and never auto-confirms receipt.
db.periods.push({ id: 'PR-1448', tenantId: 'TN-ANNUR', name: 'Ramadhan 1448 H', isRamadan: true, status: 'draf' });
db.batches ||= [];
const allocation = {
  id: 'AL-MUSTAHIK-CARD-TEST', tenantId: 'TN-ANNUR', periodId: 'PR-1448',
  name: 'Alokasi uji Kartu Mustahik', status: 'disetujui', fundCategory: 'Zakat Fitrah', distributionMode: 'internal',
  items: [{ mustahikId: mustahik.id, money: 50000, rice: 2.5 }],
};
db.allocations.push(allocation);
const batch = {
  id: 'BT-MUSTAHIK-CARD-TEST', tenantId: 'TN-ANNUR', periodId: allocation.periodId,
  allocationId: allocation.id, volunteerId: 'US-REL', itemIds: [mustahik.id],
  completed: 0, status: 'aktif', name: 'Batch uji Kartu Mustahik',
};
db.batches.push(batch);
app.loginRef('US-REL');
app.navigateRef('distribution');
document.getElementById('volunteer-batch').value = batch.id;
document.getElementById('volunteer-scan-token').value = cardToken;
document.getElementById('volunteer-result').innerHTML = '';
clickV5Action('volunteer-lookup');
assert.ok(document.getElementById('volunteer-result').innerHTML.includes('Kartu Mustahik cocok'), 'valid card should resolve to the assigned beneficiary');
assert.ok(document.getElementById('volunteer-result').innerHTML.includes(mustahik.registrationId));
assert.ok(document.getElementById('volunteer-result').innerHTML.includes('volunteer-confirm'), 'scan only presents a confirmation action');
assert.equal(db.distributions.some((item) => item.batchId === batch.id && item.mustahikId === mustahik.id), false, 'scanning alone must not create a distribution');

// A forged registration suffix and a QR from another tenant are rejected.
document.getElementById('volunteer-scan-token').value = `SIZISNUR|MUSTAHIK|TN-ANNUR|${mustahik.id}|9999999999`;
clickV5Action('volunteer-lookup');
assert.ok(document.getElementById('volunteer-result').innerHTML.includes('ID Pendaftaran pada QR tidak cocok'));
document.getElementById('volunteer-scan-token').value = `SIZISNUR|MUSTAHIK|TN-ALHIKMAH|${mustahik.id}|${mustahik.registrationId}`;
clickV5Action('volunteer-lookup');
assert.ok(document.getElementById('volunteer-result').innerHTML.includes('bukan dari lembaga yang sedang aktif'));

// A valid card cannot bypass the volunteer's assigned recipient list.
const unassignedBatch = { ...batch, id: 'BT-UNASSIGNED-TEST', itemIds: [], completed: 0 };
db.batches.push(unassignedBatch);
document.getElementById('volunteer-batch').value = unassignedBatch.id;
document.getElementById('volunteer-scan-token').value = cardToken;
clickV5Action('volunteer-lookup');
assert.ok(document.getElementById('volunteer-result').innerHTML.includes('tidak terdaftar dalam batch ini'));

// Assigned Relawan must explicitly confirm once; repeated scans are blocked afterwards.
document.getElementById('volunteer-batch').value = batch.id;
document.getElementById('volunteer-scan-token').value = cardToken;
clickV5Action('volunteer-lookup');
clickV5Action('volunteer-confirm', `${batch.id}|${mustahik.id}`);
assert.equal(db.distributions.filter((item) => item.allocationId === allocation.id && item.mustahikId === mustahik.id).length, 1, 'explicit confirmation creates one distribution record');
document.getElementById('volunteer-scan-token').value = cardToken;
clickV5Action('volunteer-lookup');
assert.ok(document.getElementById('volunteer-result').innerHTML.includes('sudah tercatat'), 'the same beneficiary cannot be processed twice');

// V5 database restore/import runs ID migration again and preserves valid IDs.
const restored = JSON.parse(JSON.stringify(db));
const legacyRestored = restored.mustahiks.find((item) => item.id === 'MS-RESTORED-LEGACY') || {
  id: 'MS-RESTORED-LEGACY', tenantId: 'TN-ANNUR', personId: person.id,
  createdAt: '2025-02-04T07:30:00.000Z', status: 'calon',
};
if (!restored.mustahiks.some((item) => item.id === legacyRestored.id)) restored.mustahiks.push(legacyRestored);
const preservedId = restored.mustahiks.find((item) => item.id === mustahik.id).registrationId;
bridge.db = restored;
const migratedRestored = bridge.db.mustahiks.find((item) => item.id === 'MS-RESTORED-LEGACY');
assert.match(migratedRestored.registrationId, /^040225\d{4}$/);
assert.equal(bridge.db.mustahiks.find((item) => item.id === mustahik.id).registrationId, preservedId);

console.log('Mustahik registration ID and card tests passed.');
