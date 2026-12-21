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
  'window.__SiZisNurTest={navigateRef:navigate,loginRef:login,html:()=>elements.app.innerHTML};\nrender();\nwindow.__SiZisNurBridge.db = window.__SiZisNurBridge.seedMultiTenant();\nwindow.__SiZisNurBridge.persist();\n})();'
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
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {} }); },
  addEventListener(type, listener) { (listeners[type] ||= []).push(listener); },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return { style: {}, click() {}, remove() {} }; },
};
class MockFormData {
  constructor(form) { this.data = form.data || {}; }
  entries() { return Object.entries(this.data); }
}
const counterConfirmPrompts = [];
let nextCounterConfirmDecision = true;
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, open() { return null; }, confirm(message) { counterConfirmPrompts.push(String(message)); return nextCounterConfirmDecision; } };
const navigator = { onLine: true, userAgent: 'prototype-test' };
const context = {
  window, document, elements, localStorage, sessionStorage, navigator,
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set,
  Blob: function Blob() {}, URL: {}, FormData: MockFormData,
  setInterval() {}, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, setTimeout() { return 0; }, clearTimeout() {},
};
vm.createContext(context);
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 5000 });

const bridge = window.__SiZisNurBridge;
const app = window.__SiZisNurTest;

function fireClick(action, id = '') {
  const button = { dataset: { v5Action: action, id } };
  const event = { target: { closest(selector) { return selector === '[data-v5-action]' ? button : null; } } };
  for (const listener of listeners.click || []) listener(event);
}
function fireInput(id, value) {
  const field = { id, value, closest() { return null; }, matches() { return false; } };
  for (const listener of listeners.input || []) listener({ target: field });
  return field;
}
function submitForm(formType, data) {
  const form = { dataset: { v5Form: formType }, data };
  const event = {
    target: { closest(selector) { return selector === 'form[data-v5-form]' ? form : null; } },
    preventDefault() {},
  };
  for (const listener of listeners.submit || []) listener(event);
}

// Use a pre-verified account fixture here; the dedicated authentication suite exercises
// the OTP-protected self-registration path, while this suite focuses on tenant membership.
const registered = {
  id: 'US-MZK-COUNTER-TEST', tenantId: null, name: 'Muzakki Pendaftar Mandiri', role: 'Muzakki',
  phone: '081298765432', email: 'muzakki.mandiri@example.invalid', emailVerifiedAt: '2026-12-04T00:00:00.000Z',
  phoneVerifiedAt: '2026-12-04T00:00:00.000Z', active: true, personId: null, accountId: 'ACC-MZK-COUNTER-TEST',
};
bridge.db.users.push(registered);
bridge.db.accounts.push({ id: registered.accountId, userId: registered.id, displayName: registered.name, phone: registered.phone, email: registered.email, address: 'Jl. Contoh Nomor 10, Takokak', consentAt: null });
bridge.login(registered.id, false);
bridge.state.page = 'my-zis';
bridge.render();
assert.equal(registered.role, 'Muzakki');
assert.equal(registered.tenantId, null, 'standalone registration/account state begins without a tenant');
assert.equal(bridge.tenantId(), null);
assert.equal(bridge.state.page, 'my-zis');
assert.ok(app.html().includes('Belum terhubung'));
assert.ok(app.html().includes('Jl. Contoh Nomor 10, Takokak'));
assert.ok(app.html().includes('Pilih lembaga'));

const account = bridge.db.accounts.find((item) => item.userId === registered.id);
assert.equal(account.address, 'Jl. Contoh Nomor 10, Takokak');
assert.equal(account.consentAt, null, 'tenant-specific data consent is requested only when joining a lembaga');

// Newly registered accounts can open the two dedicated pages before joining a tenant.
app.navigateRef('muzakki-services');
assert.ok(app.html().includes('Layanan Mandiri'));
assert.ok(app.html().includes('Profil akun Anda'));
assert.ok(app.html().includes('Pilih lembaga'));
app.navigateRef('pay-plan');
assert.ok(app.html().includes('Rencana Bayar Zakat'));
assert.ok(app.html().includes('Hubungkan akun ke lembaga terlebih dahulu'));
assert.ok(!app.html().includes('data-v5-action="self-tx-new"'));
app.navigateRef('my-zis');

// A walk-in record with the same contact details must not be silently claimed.
const walkIn = {
  id: 'PS-WALKIN-UNVERIFIED', tenantId: 'TN-ALHIKMAH',
  name: 'Data Walk-in Lama', phone: '081298765432',
  email: 'muzakki.mandiri@example.invalid', address: 'Alamat Walk-in',
  domicileStatus: 'non_daerah',
};
bridge.db.persons.push(walkIn);

fireClick('tenant-join');
const joinMarkup = bridge.state.modal.body;
assert.ok(joinMarkup.includes('Pilih lembaga yang ingin diikuti'));
assert.ok(joinMarkup.includes('ID UNIK LEMBAGA'));
assert.ok(joinMarkup.includes('MAN-06426'));
assert.ok(joinMarkup.includes('AH-6482'), 'the institution selector distinguishes the second similar-name institution by its public code');
assert.ok(joinMarkup.includes('Alamat lengkap lembaga'));
assert.ok(joinMarkup.includes('Perumahan VPA - Marbella 2'));
assert.ok(joinMarkup.includes('PETA SIMULASI'));
assert.ok(joinMarkup.includes('Belum ada foto lembaga'));
assert.ok(joinMarkup.includes('Jl. Contoh Nomor 10, Takokak'));
assert.ok(joinMarkup.includes('Daftar dan hubungkan lembaga'));
assert.ok(joinMarkup.includes('name="consent"'));
assert.ok(joinMarkup.includes('required'));

const membershipsBeforeRejectedJoin = bridge.db.muzakkiMemberships.length;
submitForm('join-tenant', {
  tenantId: 'TN-ALHIKMAH',
  domicileStatus: 'non_daerah',
  address: 'Jl. Contoh Nomor 10, Takokak',
});
assert.equal(bridge.db.muzakkiMemberships.length, membershipsBeforeRejectedJoin, 'membership must not be created without institution-specific consent');

submitForm('join-tenant', {
  tenantId: 'TN-ALHIKMAH',
  domicileStatus: 'non_daerah',
  address: 'Jl. Contoh Nomor 10, Takokak',
  consent: 'yes',
});
assert.equal(bridge.db.muzakkiMemberships.length, membershipsBeforeRejectedJoin, 'tenant contact uniqueness rejects a shared phone/email instead of silently claiming another Muzakki record');
assert.ok(!bridge.db.muzakki.some((item) => item.tenantId === 'TN-ALHIKMAH' && item.personId === walkIn.id), 'a legacy walk-in record does not receive the new account membership or card');

// After the old walk-in record is corrected to its own contact, the account can join.
walkIn.phone = '081277773333';
walkIn.email = 'walkin@example.invalid';
submitForm('join-tenant', {
  tenantId: 'TN-ALHIKMAH',
  domicileStatus: 'non_daerah',
  address: 'Jl. Contoh Nomor 10, Takokak',
  consent: 'yes',
});

const membership = bridge.db.muzakkiMemberships.find((item) => item.userId === registered.id);
assert.ok(membership, 'membership is created after the user selects a lembaga');
assert.equal(membership.tenantId, 'TN-ALHIKMAH');
assert.notEqual(membership.personId, walkIn.id, 'unverified walk-in data is not auto-claimed');
const joinedCard = bridge.db.muzakki.find((item) => item.tenantId === 'TN-ALHIKMAH' && item.personId === membership.personId);
assert.ok(joinedCard, 'tenant Muzakki card is created on join');
assert.equal(joinedCard.registrationSource, 'self-service');
assert.ok(joinedCard.deliverySimulationAt, 'first membership prepares a simulated card delivery');
assert.ok(bridge.db.notifications.some((item) => item.personId === membership.personId && item.tenantId === 'TN-ALHIKMAH' && item.status === 'simulasi-terkirim' && item.cardImageMarkup?.includes('muzakki-id-card-qr')), 'simulated contact message contains the QR card image markup');
assert.ok(account.consentAt, 'consent timestamp is recorded after joining the institution');
assert.equal(bridge.tenantId(), 'TN-ALHIKMAH');
assert.equal(bridge.session.tenantId, 'TN-ALHIKMAH');
assert.equal(bridge.state.page, 'my-zis');

console.log('PASS — registrasi Muzakki hanya membuat akun global; lembaga, person, kartu, dan membership baru dibuat setelah dipilih dari dalam akun');

// Institution Admin manages the public profile, full address, map coordinates and photo carousel.
const annur = bridge.db.tenants.find((item) => item.id === 'TN-ANNUR');
const originalPublicCode = annur.publicCode;
bridge.login('US-ADM', false);
app.navigateRef('tenant');
const tenantProfileMarkup = app.html();
assert.ok(tenantProfileMarkup.includes('Kelola Lembaga dan Master Wilayah'));
assert.ok(tenantProfileMarkup.includes('ID Lembaga'));
assert.ok(tenantProfileMarkup.includes(originalPublicCode));
assert.ok(tenantProfileMarkup.includes('galleryUrls'));
assert.ok(tenantProfileMarkup.includes('Latitude (opsional)'));
assert.ok(tenantProfileMarkup.includes('Longitude (opsional)'));
assert.ok(tenantProfileMarkup.includes('Foto lembaga'));

submitForm('tenant-profile', {
  name: 'Masjid An-Nur Utama', daerah: 'Perumahan Contoh', kelurahan: 'Kelurahan Contoh',
  kecamatan: 'Kecamatan Contoh', city: 'Kota Contoh', province: 'Provinsi Contoh', postalCode: '12345',
  phone: '081234567890', email: 'annur@example.invalid', logoUrl: 'https://images.example.invalid/logo-annur.png',
  address: 'Jalan Utama Nomor 10, dekat taman warga', latitude: '-1.12345', longitude: '104.12345',
  galleryUrls: 'https://images.example.invalid/annur-depan.jpg | Tampak depan\nhttps://images.example.invalid/annur-dalam.jpg | Ruang utama',
});
assert.equal(annur.name, 'Masjid An-Nur Utama');
assert.equal(annur.publicCode, originalPublicCode, 'public institution ID remains stable after a name change');
assert.equal(annur.city, 'Kota Contoh');
assert.equal(annur.logoUrl, 'https://images.example.invalid/logo-annur.png', 'tenant logo URL is persisted by the profile form');
assert.equal(Object.hasOwn(annur, 'upzType'), false, 'obsolete UPZ type metadata is not recreated');
assert.equal(Object.hasOwn(annur, 'baznasArea'), false, 'obsolete target-area metadata is not recreated');
assert.equal(annur.latitude, '-1.12345');
assert.deepEqual(JSON.parse(JSON.stringify(annur.gallery)), [
  { url: 'https://images.example.invalid/annur-depan.jpg', caption: 'Tampak depan' },
  { url: 'https://images.example.invalid/annur-dalam.jpg', caption: 'Ruang utama' },
]);

const savedGallery = JSON.stringify(annur.gallery);
submitForm('tenant-profile', {
  name: annur.name, daerah: annur.daerah, city: annur.city, province: annur.province, address: annur.address,
  latitude: '', longitude: '', galleryUrls: 'javascript:alert(1)',
});
assert.equal(JSON.stringify(annur.gallery), savedGallery, 'unsafe gallery URLs are rejected without replacing saved photos');

console.log('PASS — pilihan lembaga menampilkan ID unik, alamat, daerah, peta simulasi dan galeri; Admin dapat mengelola lokasi serta carousel secara aman');


// Counter operator keeps the existing-record / new-record selector and gains search + QR lookup.
if (!bridge.db.periods.some((item) => item.tenantId === 'TN-ANNUR' && item.status === 'aktif')) bridge.db.periods.push({ id: 'PR-CARD-TEST', tenantId: 'TN-ANNUR', name: 'Periode uji kartu', isRamadan: true, status: 'aktif' });
bridge.login('US-OPR', false);
app.navigateRef('transactions');
const nicknameCounterPerson = bridge.db.persons.find((item) => item.tenantId === 'TN-ANNUR');
assert.ok(nicknameCounterPerson, 'counter fixture has a person in the active institution');
const originalCounterCallName = nicknameCounterPerson.callName;
nicknameCounterPerson.callName = 'Panggilan Konter';
fireClick('operator-new');
const counterMarkup = bridge.state.modal.body;
assert.ok(counterMarkup.includes(`${nicknameCounterPerson.name} (Panggilan Konter)`), 'registered identity dropdown displays full name and nickname');
nicknameCounterPerson.callName = originalCounterCallName;
assert.equal(bridge.state.modal.title, 'Input transaksi konter');
assert.ok(counterMarkup.includes('counter-muzakki-search'));
assert.ok(counterMarkup.includes('Nama · No. HP · Email · Kode / ID identitas'));
assert.ok(counterMarkup.includes('counter-muzakki-qr-token'));
assert.ok(counterMarkup.includes('muzakki-camera-start'));
assert.ok(counterMarkup.includes('Input data baru'));
assert.ok(counterMarkup.includes('Identitas terdaftar (opsional)'));
fireInput('counter-muzakki-search', '+62 812-0000-0101');
assert.ok(elements['counter-muzakki-search-results'].innerHTML.includes('Muzakki Pertama'), 'formatted phone searches resolve to the same registered person');
fireInput('counter-muzakki-search', 'muzakki02@sizisnur.test');
assert.ok(elements['counter-muzakki-search-results'].innerHTML.includes('Muzakki Kedua'), 'email search resolves a registered person');

// Phone inputs are sanitized while typing/pasting, and final validation remains strict.
const typedPhone = { id: 'phone-sanitizer-test', type: 'tel', value: '0812ABCD1234', dataset: {}, closest() { return null; }, matches() { return false; } };
for (const listener of listeners.input || []) listener({ target: typedPhone });
assert.equal(typedPhone.value, '08121234', 'alphabetic characters are stripped immediately from every tel input');

// Counter identity inputs may legitimately omit both contacts; provided contacts stay format-checked.
fireClick('operator-person-new');
assert.ok(bridge.state.modal.body.includes('Nomor HP / WhatsApp dan email bersifat opsional'));
submitForm('operator-person', { name: 'Walk-in Tanpa Kontak', phone: '', email: '', address: 'Alamat warga datang langsung', domicileStatus: 'non_daerah' });
const walkInWithoutContact = bridge.db.persons.find((person) => person.tenantId === 'TN-ANNUR' && person.name === 'Walk-in Tanpa Kontak');
assert.ok(walkInWithoutContact, 'counter registration accepts a walk-in person without email or phone');
assert.equal(walkInWithoutContact.phone, '');
assert.equal(walkInWithoutContact.email, '');
const beforeInvalidCounterPerson = bridge.db.persons.length;
submitForm('operator-person', { name: 'Kontak Tidak Valid', phone: '0812ABCD1234', email: '', address: 'Alamat uji', domicileStatus: 'non_daerah' });
assert.equal(bridge.db.persons.length, beforeInvalidCounterPerson, 'alphabetic characters in a phone number reject the counter identity submission');

// Tenant-scoped counter registration and counter transaction both support named or count-only dependents.
fireClick('operator-person-new');
assert.ok(bridge.state.modal.body.includes('Tanggungan keluarga (opsional)'));
assert.ok(bridge.state.modal.body.includes('Isi jumlah saja (privasi nama keluarga)'));
assert.ok(bridge.state.modal.body.indexOf('name=\"domicileStatus\"') < bridge.state.modal.body.indexOf('name=\"address\"'), 'the live counter identity form places the domicile controls before the complete address');
submitForm('operator-person', {
  name: 'Kepala Keluarga Privat', phone: '081290000010', email: 'privat.family@example.invalid',
  address: 'Alamat keluarga privat', domicileStatus: 'non_daerah',
  dependentMode: 'count', dependentCount: '4',
});
const privateFamilyPerson = bridge.db.persons.find((person) => person.tenantId === 'TN-ANNUR' && person.name === 'Kepala Keluarga Privat');
assert.deepEqual(JSON.parse(JSON.stringify(privateFamilyPerson.familyDependents)), { mode: 'count', count: 4, members: [] });

submitForm('operator-transaction', {
  personId: privateFamilyPerson.id, name: privateFamilyPerson.name, phone: privateFamilyPerson.phone,
  email: privateFamilyPerson.email, address: privateFamilyPerson.address, domicileStatus: 'non_daerah',
  dependentMode: 'count', dependentCount: '4',
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '180000',
  note: 'Uji sinkronisasi jumlah privat',
});
const privateFamilyTx = bridge.db.transactions.find((tx) => tx.personId === privateFamilyPerson.id && tx.source === 'counter');
assert.ok(privateFamilyTx, 'counter transaction should be created for the selected registered Muzakki');
assert.equal(privateFamilyTx.jiwa, 4, 'count-only family size becomes the Fitrah transaction jiwa total');
assert.equal(privateFamilyTx.lines.filter((line) => line.category === 'Zakat Fitrah').reduce((total, line) => total + line.quantity, 0), 4);

submitForm('operator-transaction', {
  name: 'Kepala Keluarga Bernama', phone: '081290000011', email: 'named.family@example.invalid',
  address: 'Alamat keluarga bernama', domicileStatus: 'non_daerah',
  dependentMode: 'named',
  'dependentMembers[0][name]': 'Anggota Bernama Satu', 'dependentMembers[0][relationship]': 'Anak',
  'dependentMembers[1][name]': 'Anggota Bernama Dua', 'dependentMembers[1][relationship]': 'Pasangan',
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '90000',
  note: 'Uji sinkronisasi anggota bernama',
});
const namedFamilyPerson = bridge.db.persons.find((person) => person.tenantId === 'TN-ANNUR' && person.name === 'Kepala Keluarga Bernama');
assert.deepEqual(JSON.parse(JSON.stringify(namedFamilyPerson.familyDependents)), {
  mode: 'named', count: 2, members: [
    { name: 'Anggota Bernama Satu', relationship: 'Anak' },
    { name: 'Anggota Bernama Dua', relationship: 'Pasangan' },
  ],
});
const namedFamilyTx = bridge.db.transactions.find((tx) => tx.personId === namedFamilyPerson.id && tx.source === 'counter');
assert.equal(namedFamilyTx.jiwa, 2, 'named dependents become the total Fitrah transaction jiwa');
assert.equal(namedFamilyTx.lines.filter((line) => line.category === 'Zakat Fitrah').reduce((total, line) => total + line.quantity, 0), 2);

// Input Transaksi Konter also allows a new walk-in transaction without any contact channel.
submitForm('operator-transaction', {
  name: 'Pembayar Konter Tanpa Kontak', phone: '', email: '', address: 'Alamat pembayar langsung', domicileStatus: 'non_daerah',
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '45000',
  note: 'Uji walk-in tanpa kontak',
});
const noContactTransaction = bridge.db.transactions.find((tx) => tx.source === 'counter' && bridge.db.persons.find((person) => person.id === tx.personId)?.name === 'Pembayar Konter Tanpa Kontak');
assert.ok(noContactTransaction, 'counter transaction accepts a new walk-in person with no email or phone')
const noContactCard = bridge.db.muzakki.find((item) => item.personId === noContactTransaction.personId && item.tenantId === 'TN-ANNUR')
assert.ok(noContactCard, 'a walk-in Muzakki can still receive a local identity card without any contact channel')
assert.deepEqual(JSON.parse(JSON.stringify(noContactCard.deliverySimulationChannels)), [], 'no external card-delivery channel is fabricated when both contacts are blank')

// A change to an existing registered Muzakki from the counter must be explicitly confirmed.
const registeredCounterPerson = {
  id: 'PS-COUNTER-IDENTITY-CONFIRM', tenantId: 'TN-ANNUR', name: 'Muzakki Data Terdaftar',
  phone: '081299900011', email: 'registered.counter@example.invalid', address: 'Alamat lama',
  domicileStatus: 'non_daerah',
};
bridge.db.persons.push(registeredCounterPerson);
bridge.db.muzakkiMemberships.push({ id: 'MBR-COUNTER-IDENTITY-CONFIRM', userId: 'US-MZK', tenantId: 'TN-ANNUR', personId: registeredCounterPerson.id, joinedAt: '2026-12-01' });
const beforeRegisteredIdentityTx = bridge.db.transactions.length;
const changedCounterIdentity = {
  personId: registeredCounterPerson.id, name: 'Muzakki Data Terdaftar Diperbarui', phone: '081299900012', email: 'registered.updated@example.invalid',
  address: 'Alamat baru', domicileStatus: 'non_daerah',
  'lines[0][category]': 'Infak/Sedekah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '30000',
};
nextCounterConfirmDecision = false;
submitForm('operator-transaction', changedCounterIdentity);
assert.equal(bridge.db.transactions.length, beforeRegisteredIdentityTx, 'declining identity-change confirmation prevents the counter transaction');
assert.equal(registeredCounterPerson.name, 'Muzakki Data Terdaftar', 'declining confirmation leaves registered identity unchanged');
assert.equal(counterConfirmPrompts.length, 1);
assert.match(counterConfirmPrompts[0], /Perubahan data Muzakki terdaftar/);
nextCounterConfirmDecision = true;
submitForm('operator-transaction', changedCounterIdentity);
assert.equal(bridge.db.transactions.length, beforeRegisteredIdentityTx + 1, 'accepting identity-change confirmation allows the counter transaction');
assert.equal(registeredCounterPerson.name, 'Muzakki Data Terdaftar Diperbarui');
assert.equal(registeredCounterPerson.phone, '081299900012');
assert.equal(registeredCounterPerson.email, 'registered.updated@example.invalid');
assert.equal(registeredCounterPerson.address, 'Alamat baru');
assert.equal(counterConfirmPrompts.length, 2, 'confirmation is shown again after the prior attempt was declined');

// Verified Mustahik identities are treated as recipients, not zakat payers.
const counterPolicy = window.__SIZISNUR_COUNTER_TRANSACTION_POLICY;
assert.deepEqual(JSON.parse(JSON.stringify(counterPolicy.allowedCategories('PS-04'))), ['Fidyah', 'Kafarat', 'Infak/Sedekah']);
assert.deepEqual(JSON.parse(JSON.stringify(counterPolicy.allowedCategories('PS-01'))), ['Zakat Fitrah', 'Zakat Maal', 'Zakat Profesi', 'Fidyah', 'Kafarat', 'Infak/Sedekah']);
assert.throws(() => counterPolicy.validateCategories('PS-04', { 'lines[0][category]': 'Zakat Fitrah' }), /terdaftar sebagai Mustahik/);
assert.throws(() => counterPolicy.validateCategories('PS-04', { 'lines[0][category]': 'Zakat Maal' }), /Zakat Fitrah, Zakat Maal, dan Zakat Profesi tidak diperbolehkan/);
assert.throws(() => counterPolicy.validateCategories('PS-04', { 'lines[0][category]': 'Zakat Profesi' }), /Zakat Fitrah, Zakat Maal, dan Zakat Profesi tidak diperbolehkan/);
assert.equal(counterPolicy.validateCategories('PS-04', { 'lines[0][category]': 'Fidyah' }), true);
assert.equal(counterPolicy.payerType({ lines: [{ category: 'Fidyah' }] }), 'mufdi_munfiq');
assert.equal(counterPolicy.payerType({ lines: [{ category: 'Zakat Fitrah' }, { category: 'Infak/Sedekah' }] }), 'muzakki');
assert.equal(counterPolicy.quantitySummary({ lines: [{ quantity: 2, unitLabel: 'hari' }, { quantity: 3, unitLabel: 'kasus' }] }), '2 hari · 3 kasus');
assert.equal(counterPolicy.quantitySummary({ lines: [{ category: 'Infak/Sedekah', quantity: null, unitLabel: '' }], jiwa: 1 }), '—', 'donations do not display a misleading people count');
assert.equal(counterPolicy.fitrahQuantity({ lines: [{ category: 'Fidyah', quantity: 4, unitLabel: 'hari' }], jiwa: 4 }), 0, 'Fidyah days are excluded from Zakat Fitrah headcount');
assert.equal(counterPolicy.fitrahQuantity({ lines: [{ category: 'Zakat Fitrah', quantity: 2, unitLabel: 'jiwa' }, { category: 'Kafarat', quantity: 3, unitLabel: 'kasus' }], jiwa: 5 }), 2, 'only Fitrah line quantities contribute to the headcount');
assert.equal(counterPolicy.fitrahQuantity({ jiwa: 4 }), 4, 'legacy line-less records preserve their historic Fitrah headcount');

const transactionsBeforeMustahik = bridge.db.transactions.length;
submitForm('operator-transaction', {
  personId: 'PS-04', name: 'Fatimah', phone: '080000000104', email: '', address: 'VPA RT 04, Batam', domicileStatus: 'non_daerah',
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '45000',
});
assert.equal(bridge.db.transactions.length, transactionsBeforeMustahik, 'a Mustahik Zakat transaction is rejected before a record is created');
submitForm('operator-transaction', {
  personId: 'PS-04', name: 'Fatimah', phone: '080000000104', email: '', address: 'VPA RT 04, Batam', domicileStatus: 'non_daerah',
  'lines[0][category]': 'Fidyah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '2', 'lines[0][value]': '130000',
  note: 'Uji pembayaran Mustahik',
});
const mustahikPaymentTx = bridge.db.transactions.find((tx) => tx.personId === 'PS-04' && tx.source === 'counter');
assert.ok(mustahikPaymentTx, 'a permitted Fidyah transaction is recorded for a verified Mustahik');
assert.equal(mustahikPaymentTx.payerType, 'mufdi_munfiq');
assert.deepEqual(JSON.parse(JSON.stringify(mustahikPaymentTx.lines.map((line) => line.category))), ['Fidyah']);
assert.equal(mustahikPaymentTx.muzakkiCardId, null, 'a non-zakat Mustahik payment does not issue or attach a Muzakki card');
assert.match(bridge.state.modal.body, /Mufdi\/Munfiq/);
const splitTransactionMarkup = bridge.transactionsPage();
assert.match(splitTransactionMarkup, /Daftar transaksi Muzakki/);
assert.match(splitTransactionMarkup, /Daftar transaksi Mufdi\/Munfiq/);

// Institution Admin's Data Muzakki identity form uses the same optional-contact rule.
bridge.login('US-ADM', false);
app.navigateRef('muzakki');
fireClick('operator-person-new');
submitForm('operator-person', { name: 'Walk-in Tanpa Kontak oleh Admin', phone: '', email: '', address: 'Alamat input Admin', domicileStatus: 'non_daerah' });
const adminWalkIn = bridge.db.persons.find((person) => person.tenantId === 'TN-ANNUR' && person.name === 'Walk-in Tanpa Kontak oleh Admin');
assert.ok(adminWalkIn, 'Admin can create a walk-in identity without phone or email');
assert.equal(adminWalkIn.phone, '');
assert.equal(adminWalkIn.email, '');

// Institution Admin can still issue a QR card for an existing membership migrated without a card row.
bridge.login('US-ADM', false);
bridge.db.persons.push({
  id: 'PS-LEGACY-NOCARD', tenantId: 'TN-ANNUR', name: 'Muzakki Legacy Tanpa Kartu',
  phone: '081299991234', email: 'legacy.nocard@example.invalid', address: 'Alamat uji', domicileStatus: 'non_daerah',
});
bridge.db.muzakkiMemberships.push({
  id: 'MBR-LEGACY-NOCARD', userId: 'US-LEGACY-MZK', tenantId: 'TN-ANNUR',
  personId: 'PS-LEGACY-NOCARD', joinedAt: '2026-12-01', consentAt: '2026-12-01',
});
app.navigateRef('muzakki');
assert.ok(app.html().includes('Muzakki Legacy Tanpa Kartu'));
assert.ok(app.html().includes('Belum ada kartu'));
fireClick('muzakki-card-view', 'PS-LEGACY-NOCARD');
assert.ok(bridge.db.muzakki.some((item) => item.tenantId === 'TN-ANNUR' && item.personId === 'PS-LEGACY-NOCARD'));
assert.ok(bridge.state.modal.body.includes('muzakki-id-card-qr'));
assert.ok(bridge.db.notifications.some((item) => item.personId === 'PS-LEGACY-NOCARD' && item.status === 'simulasi-terkirim'));

console.log('PASS — konter menyediakan pencarian + input QR di samping selector lama; Admin dapat menerbitkan kartu bagi membership legacy yang belum memiliki kartu');
