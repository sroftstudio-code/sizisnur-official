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
  [
    "const fixtureDb = window.__SiZisNurBridge.db;",
    "fixtureDb.periods.push({id:'PR-1447',tenantId:'TN-ANNUR',name:'Ramadan 1447 H / 2026 M',status:'aktif',openedAt:'2026-03-05'});",
    "fixtureDb.periods.push({id:'PR-1448',tenantId:'TN-ANNUR',name:'Ramadan 1448 H / 2027 M',status:'draf'});",
    "fixtureDb.transactions.push({id:'TR-001',tenantId:'TN-ANNUR',periodId:'PR-1447',serial:'AM-000001',personId:'PS-01',handledBy:'US-AML',jiwa:4,lines:[{category:'Zakat Fitrah',type:'uang',value:180000},{category:'Infak/Sedekah',type:'uang',value:20000}],status:'terverifikasi',createdAt:'2026-03-10T08:00:00Z'});",
    "fixtureDb.transactions.push({id:'TR-002',tenantId:'TN-ANNUR',periodId:'PR-1447',serial:'AM-000002',personId:'PS-02',handledBy:'US-AML',jiwa:3,lines:[{category:'Zakat Fitrah',type:'beras',value:7.5}],status:'terverifikasi',createdAt:'2026-03-10T08:10:00Z'});",
    "fixtureDb.transactions.push({id:'TR-003',tenantId:'TN-ANNUR',periodId:'PR-1447',serial:'AM-000003',personId:'PS-03',handledBy:'US-AML',jiwa:2,lines:[{category:'Zakat Fitrah',type:'uang',value:90000}],status:'tercatat',createdAt:'2026-03-10T09:00:00Z'});",
    "fixtureDb.transactions.push({id:'TR-004',tenantId:'TN-ANNUR',periodId:'PR-1447',serial:'AM-000004',personId:'PS-04',handledBy:'US-AML',jiwa:2,lines:[{category:'Zakat Fitrah',type:'uang',value:45000},{category:'Zakat Fitrah',type:'beras',value:2.5},{category:'Infak/Sedekah',type:'uang',value:10000}],status:'paid',createdAt:'2026-03-10T09:10:00Z'});",
    "fixtureDb.deposits.push({id:'ST-001',tenantId:'TN-ANNUR',periodId:'PR-1447',amilId:'US-AML',transactionIds:['TR-001','TR-002'],declaredMoney:200000,actualMoney:200000,declaredRice:7.5,actualRice:7.5,status:'terverifikasi',createdAt:'2026-03-10T10:00:00Z'});",
    "fixtureDb.allocations.push({id:'AL-001',tenantId:'TN-ANNUR',periodId:'PR-1448',name:'Rencana Uji',status:'disetujui',items:[{mustahikId:'MS-01',money:100000,rice:0}]});",
    "fixtureDb.distributions.push({id:'DS-001',tenantId:'TN-ANNUR',periodId:'PR-1448',allocationId:'AL-001',mustahikId:'MS-01',money:100000,rice:0,status:'tersalurkan',deliveredAt:'2027-03-12T09:00:00Z'});",
    "delete db.transactions.find((x) => x.id === 'TR-003').expiresAt;",
    'window.__SiZisNurTest={navigateRef:navigate,loginRef:login,html:()=>elements.app.innerHTML};',
    'render();',
    '})();',
  ].join('\n')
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
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {} }); },
  addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
  createElement() { return { style: {}, click() {}, remove() {} }; },
};
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener() {}, scrollTo() {}, open() { return null; },
};
const navigator = { onLine: true, userAgent: 'prototype-test' };
const context = {
  window, document, elements, localStorage, sessionStorage, navigator,
  console, Date, Math, JSON, Map, Set,
  Blob: function Blob() {}, URL: {}, FormData: function FormData() {},
  setInterval() {}, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, setTimeout() { return 0; }, clearTimeout() {},
};
vm.createContext(context);
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 5000 });

const app = window.__SiZisNurTest;
const bridge = window.__SiZisNurBridge;
const rowValue = (html, category) => {
  const match = html.match(new RegExp(`data-chart-category="${category}" data-chart-value="([^"]+)"`));
  assert.ok(match, `chart row ${category} should be rendered`);
  return Number(match[1]);
};

app.loginRef('US-PTG');
app.navigateRef('dashboard');
let html = app.html();

assert.ok(html.includes('Total uang diterima tercatat'));
assert.ok(html.includes('Total beras diterima tercatat'));
assert.ok(html.includes('Total Muzakki terdaftar'));
assert.ok(html.includes('Jiwa dibayarkan'));
assert.ok(html.includes('Zakat tersalurkan'));
assert.ok(html.includes('Status Distribusi'), 'distribution status panel should remain visible');
assert.ok(html.includes('Transaksi Terbaru'), 'latest transactions panel should remain visible');
assert.ok(!html.includes('dashboard-category-filter'), 'category dropdown should be removed');
assert.ok(html.includes('dashboard-medium-filter') && html.includes('dashboard-status-filter'));
assert.ok(!html.includes('<option value="tercatat">'), 'retired Tercatat option must not be available in the receipt-status filter');
assert.ok(/<option value="terverifikasi"[^>]*selected/.test(html) && html.includes('<option value="diterima"') && html.includes('<option value="tersalurkan"'), 'Diterima, Terverifikasi, and Tersalurkan receipt statuses must be available');
assert.equal(bridge.db.transactions.find((x) => x.id === 'TR-003').status, 'expired', 'legacy Tercatat records migrate to Pending and expire according to the original creation time plus the 2-hour verification window');
assert.equal(bridge.db.transactions.find((x) => x.id === 'TR-003').expiresAt, '2026-03-10T11:00:00.000Z', 'legacy migration derives the 2-hour QR expiry from the original creation time');
assert.equal(rowValue(html, 'Zakat Fitrah'), 180000, 'default chart shows only transactions reconciled by the Treasurer');
assert.equal(rowValue(html, 'Infak/Sedekah'), 20000);
assert.ok(html.includes('9 jiwa'), 'expired legacy transaction is excluded from active receipt totals');
assert.ok(html.includes('Dana terverifikasi Bendahara'));
assert.ok(html.includes('200.000'), 'verified deposit totals should be shown in distribution status');

bridge.state.filters.dashboardStatus = 'diterima';
app.navigateRef('dashboard');
html = app.html();
assert.ok(/<option value="diterima"[^>]*selected/.test(html), 'Diterima should be selectable as a dashboard chart status');
assert.ok(html.includes('sudah disahkan Amil (Paid)'), 'Diterima should explain the Amil authorization stage');
assert.equal(rowValue(html, 'Zakat Fitrah'), 225000, 'Diterima includes transactions authorized by Amil, including downstream statuses');
assert.equal(rowValue(html, 'Infak/Sedekah'), 30000, 'Diterima aggregates all category details from Amil-authorized transactions');
bridge.state.filters.dashboardMedium = 'beras';
app.navigateRef('dashboard');
html = app.html();
assert.equal(rowValue(html, 'Zakat Fitrah'), 10, 'Diterima supports the same independent rice-medium filter');
bridge.db.transactions.find((x) => x.id === 'TR-004').status = 'disetor';
bridge.state.filters.dashboardMedium = 'uang';
app.navigateRef('dashboard');
html = app.html();
assert.equal(rowValue(html, 'Zakat Fitrah'), 225000, 'Amil-authorized receipts remain in Diterima after moving to Treasurer handover');
bridge.db.transactions.find((x) => x.id === 'TR-004').status = 'kas_diterima';
app.navigateRef('dashboard');
html = app.html();
assert.equal(rowValue(html, 'Zakat Fitrah'), 225000, 'Diterima remains counted during physical cash reconciliation');
bridge.db.transactions.find((x) => x.id === 'TR-004').status = 'terverifikasi';
app.navigateRef('dashboard');
html = app.html();
assert.equal(rowValue(html, 'Zakat Fitrah'), 225000, 'Diterima remains counted after Treasurer reconciliation');

bridge.db.transactions.find((x) => x.id === 'TR-003').status = 'paid';
bridge.state.filters.dashboardStatus = 'terverifikasi';
app.navigateRef('dashboard');
html = app.html();
assert.ok(html.includes('Paid · disahkan Amil'), 'Paid is labelled as Amil authorization');
assert.equal(rowValue(html, 'Zakat Fitrah'), 180000, 'paid transactions without a verified deposit are excluded from the Treasurer-verified graph');
assert.equal(rowValue(html, 'Infak/Sedekah'), 20000);

bridge.db.deposits.find((x) => x.id === 'ST-001').status = 'kas_diterima';
app.navigateRef('dashboard');
html = app.html();
assert.equal(rowValue(html, 'Zakat Fitrah'), 0, 'a transaction no longer appears verified when its deposit minute is not reconciled');
bridge.db.deposits.find((x) => x.id === 'ST-001').status = 'terverifikasi';

bridge.state.filters.dashboardMedium = 'beras';
app.navigateRef('dashboard');
html = app.html();
assert.equal(rowValue(html, 'Zakat Fitrah'), 7.5, 'verified rice is sourced from the same reconciled deposit');

bridge.state.filters.dashboardStatus = 'tersalurkan';
bridge.state.filters.dashboardMedium = 'uang';
bridge.db.periods.find((x) => x.id === 'PR-1447').status = 'draf';
bridge.db.periods.find((x) => x.id === 'PR-1448').status = 'aktif';
app.navigateRef('dashboard');
html = app.html();
assert.equal(rowValue(html, 'Belum dipetakan'), 100000, 'legacy distribution without category detail stays unmapped');
assert.equal(rowValue(html, 'Zakat Fitrah'), 0, 'legacy distribution must not be arbitrarily attributed to fitrah');

const allocationItem = bridge.db.allocations.find((x) => x.id === 'AL-001').items.find((x) => x.mustahikId === 'MS-01');
allocationItem.categoryBreakdown = [{ category: 'Zakat Fitrah', money: 100000, rice: 0 }];
app.navigateRef('dashboard');
html = app.html();
assert.equal(rowValue(html, 'Zakat Fitrah'), 100000, 'explicit, complete category provenance can be mapped');
assert.ok(!html.includes('data-chart-category="Belum dipetakan"'), 'fully mapped distribution has no unmapped remainder');

app.loginRef('US-AML');
app.navigateRef('dashboard');
html = app.html();
assert.ok(html.includes('Alur untuk Amil'));
assert.ok(html.includes('Paid (belum terverifikasi Bendahara)'));
assert.ok(html.includes('Tutup shift'));

app.loginRef('US-BEN');
app.navigateRef('dashboard');
html = app.html();
assert.ok(html.includes('Alur untuk Bendahara'));
assert.ok(html.includes('Cocokkan mutasi rekening dan saldo logistik'));

app.loginRef('US-PGR');
app.navigateRef('dashboard');
html = app.html();
assert.ok(html.includes('Alur untuk Pengurus'));
assert.ok(html.includes('Setujui atau tolak pengajuan alokasi'));

console.log('PASS — ringkasan dashboard, sumber grafik berdasarkan status, filter uang/beras, distribusi belum dipetakan, dan alur per role tervalidasi');
