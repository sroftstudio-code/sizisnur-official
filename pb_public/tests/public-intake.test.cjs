const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const { createBrowserPrintMock } = require('./helpers/browser-print.cjs')
const { TextEncoder, TextDecoder } = require('node:util')
const btoa = (value) => Buffer.from(value, 'binary').toString('base64')
const atob = (value) => Buffer.from(value, 'base64').toString('binary')

const root = path.resolve(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8')
source = source.replace('render();\n})();', 'window.__SiZisNurTest={html:()=>elements.app.innerHTML};\nrender();\n})();')
for (const file of ['js/qrcode.js', 'js/domains/tenant-territories.js', 'js/domains/transaction-calculator.js', 'js/presentation/territory-forms.js', 'js/revision-v5.js', 'js/whatsapp-magic-link.js', 'js/authentication.js', 'js/identity-validation.js', 'js/public-intake.js']) {
  source += `\n;\n${fs.readFileSync(path.join(root, file), 'utf8')}`
}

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
const printMock = createBrowserPrintMock()
const printedDocuments = printMock.printDocuments
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', hidden: false, dataset: {} }) },
  addEventListener(type, listener) { (listeners[type] ||= []).push(listener) },
  querySelector() { return null }, querySelectorAll() { return [] },
  createElement(tag) { return { tagName: tag.toUpperCase(), style: {}, dataset: {}, click() {}, remove() {}, select() {}, setAttribute() {}, getContext() { return null } } },
  execCommand() { return true },
}
class MockFormData {
  constructor(form) { this.data = form.data || {} }
  entries() { return Object.entries(this.data) }
}
const location = { href: 'https://demo.sizisnur.invalid/index.html?welcome=1', origin: 'https://demo.sizisnur.invalid', search: '?welcome=1', protocol: 'https:' }
const messageCenterRecords = []
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, location, URL: printMock.URL, addEventListener() {}, scrollTo() {}, open: (...args) => printMock.open(...args), confirm() { return true }, __SIZISNUR_MESSAGE_CENTER: { recordVerificationMessage(input) { const existing = messageCenterRecords.find((item) => item.challengeId === input.challengeId); if (existing) Object.assign(existing, input); else messageCenterRecords.unshift(input); return input.challengeId }, markVerificationCompleted(id) { const item = messageCenterRecords.find((entry) => entry.challengeId === id); if (item) item.verifiedAt = new Date().toISOString() }, get records() { return messageCenterRecords } } }
const context = {
  window, document, elements, localStorage, sessionStorage, location, navigator: { clipboard: null },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, URL: printMock.URL, Blob: printMock.Blob, FormData: MockFormData,
  Intl, Number, String, Object, Array, RegExp, Error, Promise, Uint8Array, Uint32Array, TextEncoder, TextDecoder, btoa, atob,
  setTimeout() { return 0 }, clearTimeout() {}, setInterval() {}, clearInterval() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 15000 })

const A = window.__SiZisNurBridge
const portal = window.__SIZISNUR_PUBLIC_INTAKE
assert.ok(portal, 'public intake module should register')
A.db.periods.push({ id: 'PR-1447', tenantId: 'TN-ANNUR', name: 'Periode Uji Publik', isRamadan: true, status: 'aktif', openedAt: '2026-03-05' })

function setUser(id) {
  A.session = { userId: id, remember: false, lastActive: Date.now(), scope: 'tenant' }
}
function fireSubmit(form) {
  const event = {
    target: { closest(selector) { return selector.includes('data-public-intake-form') ? form : null } },
    preventDefault() {},
  }
  for (const listener of listeners.submit || []) listener(event)
}
function newForm(formName, data, extra = {}) {
  return { dataset: { publicIntakeForm: formName, ...extra }, data, elements: {}, querySelector() { return null } }
}

async function verifyPublicWhatsApp(session, ctx) {
  const challenge = session.otpChallenges?.[0]
  assert.ok(challenge && challenge.channel === 'whatsapp', 'a WhatsApp reverse OTP challenge must exist')
  assert.match(challenge.reverseCode, /^\d{6}$/, 'reverse OTP is generated and shown on the verification page')
  const thread = window.__SIZISNUR_MESSAGE_CENTER.records.find((item) => item.challengeId === challenge.id)
  assert.ok(thread?.reverseOtp, 'the existing WhatsApp message channel receives a reverse OTP thread')
  assert.equal(thread.code, undefined, 'the reverse OTP secret is not exposed in the message inbox')
  await assert.rejects(
    thread.onVerify({ reverseOtp: challenge.reverseCode, senderDestination: '081200000000' }),
    /Nomor pengirim chat tidak cocok/,
    'the sender phone must match the phone submitted on the intake form',
  )
  await thread.onVerify({ reverseOtp: challenge.reverseCode, senderDestination: challenge.destination })
}

;(async () => {
// Only the intended tenant roles may manage public form links.
setUser('US-ADM')
assert.equal(A.can('public-intake-manager'), true)
let link = portal.createLink()
assert.ok(link.token.length >= 48, 'public link must use a high-entropy opaque token')
assert.equal(link.tenantId, 'TN-ANNUR')
assert.equal(link.periodId, 'PR-1447')
assert.equal(portal.findLink(link.token).id, link.id)
assert.ok(portal.portalUrl(link.token).includes(`portal=${link.token}`))
A.state.page = 'public-intake-manager'
A.render()
assert.ok(elements.app.innerHTML.includes('Formulir Publik & QR Warga'))
assert.ok(elements.app.innerHTML.includes('Cetak banner'))
A.db.tenants.find((item) => item.id === 'TN-ANNUR').logoUrl = 'https://images.example.invalid/banner-tenant-logo.png'
const bannerButton = { dataset: { publicIntakeAction: 'print-banner', id: link.id } }
const bannerClick = { target: { closest(selector) { return selector === '[data-public-intake-action]' ? bannerButton : null } }, preventDefault() {} }
for (const listener of listeners.click || []) listener(bannerClick)
assert.equal(printedDocuments.length, 1, 'printing the QR banner opens a print document')
assert.ok(printedDocuments[0].includes('banner-tenant-logo.png'), 'QR banner includes the matching institution logo')
assert.ok(printedDocuments[0].includes('assets/sizisnur-logo-mark.png'), 'QR banner uses the SiZisNur mark in the center of its QR')
assert.match(printedDocuments[0], /opacity:\s*\.045|opacity:\s*\.04/, 'QR banner uses the SiZisNur mark as a subtle background watermark')
setUser('US-OPR')
assert.equal(A.can('public-intake-manager'), true, 'Operator may manage tenant links')
setUser('US-AML')
assert.equal(A.can('public-intake-manager'), true, 'Amil may manage tenant links')
setUser('US-BEN')
assert.equal(A.can('public-intake-manager'), false, 'Bendahara must not manage public intake links')
assert.throws(() => portal.createLink(), /Hanya Admin, Amil, atau Operator/i)

// A public link can be opened without an authenticated tenant user.
A.session = null
A.state.publicIntakeToken = link.token
A.db.tenants.find((item) => item.id === 'TN-ANNUR').logoUrl = 'https://images.example.invalid/public-form-logo.png'
A.state.page = 'public-intake'
A.render()
assert.ok(elements.app.innerHTML.includes('Isi data diri Anda'))
assert.ok(elements.app.innerHTML.includes('public-form-logo.png'), 'public form header shows the tenant logo URL')
assert.doesNotMatch(elements.app.innerHTML, /tenant-brand-platform/, 'public form header should not place a second platform logo beside the institution')
assert.match(fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8'), /pi-public-card::before/, 'public form uses the platform mark as a low-opacity watermark')
assert.ok(elements.app.innerHTML.includes('Tanggungan keluarga (opsional)'), 'public identity form should expose optional family dependent fields')
assert.ok(elements.app.innerHTML.includes('jumlah saja (privasi nama keluarga)'), 'public form should offer count-only input for privacy')
assert.ok(elements.app.innerHTML.includes('data-require-contact="email-or-phone"'), 'public form enforces one contact as a minimum')
assert.ok(elements.app.innerHTML.includes('Nomor WhatsApp (opsional)'))
assert.ok(elements.app.innerHTML.includes('whatsappTransactionalConsent'), 'public intake offers separate optional WhatsApp transactional consent')
assert.ok(elements.app.innerHTML.includes('Nomor yang dimasukkan di sini harus terdaftar pada WhatsApp'))
assert.ok(elements.app.innerHTML.includes('Email (opsional)'))
assert.ok(elements.app.innerHTML.includes('pi-card-token') && elements.app.innerHTML.includes('data-public-intake-action=\"scan-card\"'), 'public identity form offers QR card scan and manual token entry')
assert.ok(!elements.app.innerHTML.includes('Muzakki Pertama'), 'private tenant records must not be exposed before OTP')

// Submit identity using the selected RW/RT from the institution's Master Wilayah.
const annurArea = A.db.areas.find((item) => item.tenantId === 'TN-ANNUR' && item.active !== false)
const annurRw = A.db.rws.find((item) => item.tenantId === 'TN-ANNUR' && item.areaId === annurArea?.id && item.active !== false)
const annurRt = A.db.rts.find((item) => item.tenantId === 'TN-ANNUR' && item.rwId === annurRw?.id && item.active !== false)
assert.ok(annurArea && annurRw && annurRt, 'default institution should provide a valid Master Wilayah hierarchy')
const publicContext = portal.currentPublicContext()
const identity = newForm('identity', {
  name: 'Warga Uji Publik', phone: '081299998877', email: 'warga.uji@example.invalid',
  address: 'Alamat simulasi, RT 01', domicileStatus: 'warga_daerah', areaId: annurArea.id, rwId: annurRw.id, rtId: annurRt.id,
  dependentMode: 'named',
  'dependentMembers[0][name]': 'Anggota Uji Satu', 'dependentMembers[0][relationship]': 'Anak',
  'dependentMembers[1][name]': 'Anggota Uji Dua', 'dependentMembers[1][relationship]': 'Pasangan',
  'dependentMembers[2][name]': 'Anggota Uji Tiga', 'dependentMembers[2][relationship]': 'Orang tua',
  otpChannel: 'whatsapp', consent: 'yes',
})
fireSubmit(identity)
let session = portal.getSession()
assert.equal(session.stage, 'identity', 'two supplied contacts are presented for channel choice before issuing an OTP')
assert.equal(session.otpChallenges.length, 0, 'no email or WhatsApp challenge is created before selection')
assert.ok(elements['modal-root'].innerHTML.includes('Pilih satu kanal verifikasi'))
portal.startPublicOtp(session, 'whatsapp')
assert.equal(session.stage, 'otp')
assert.equal(session.otpChallenges.length, 1, 'public intake creates exactly one challenge for the selected contact')
assert.equal(session.otpChallenges[0].channel, 'whatsapp')
assert.equal(session.otpChallenges[0].code, null, 'WhatsApp flow does not reuse the email OTP field')
assert.match(session.otpChallenges[0].verificationMode, /reverse-otp-oob/)
assert.ok(elements.app.innerHTML.includes('GOWA · Reverse OTP / Out-of-Band'))
assert.ok(elements.app.innerHTML.includes('data-open-message-center'), 'public intake reuses the existing WhatsApp message-channel simulator')
assert.ok(elements.app.innerHTML.includes(session.otpChallenges[0].reverseCode), 'reverse OTP is shown on the verification page')
assert.ok(!elements.app.innerHTML.includes('data-public-intake-action="send-wa-link"'), 'public intake no longer starts outbound Magic Link delivery')
await verifyPublicWhatsApp(session, publicContext)
session = portal.getSession()
assert.equal(session.stage, 'match')
assert.equal(session.otpChallenges.length, 1)
assert.equal(session.otpChallenges[0].status, 'verified', 'the selected WhatsApp challenge alone is verified')
assert.ok(session.personId, 'new identity is registered only after successful OTP verification')
const publicPerson = A.db.persons.find((person) => person.id === session.personId && person.tenantId === 'TN-ANNUR')
assert.ok(publicPerson, 'public OTP verification creates a tenant-scoped Muzakki identity before transaction entry')
assert.deepEqual(JSON.parse(JSON.stringify(publicPerson.familyDependents)), {
  mode: 'named', count: 3, members: [
    { name: 'Anggota Uji Satu', relationship: 'Anak' },
    { name: 'Anggota Uji Dua', relationship: 'Pasangan' },
    { name: 'Anggota Uji Tiga', relationship: 'Orang tua' },
  ],
}, 'named dependents are saved as part of the tenant-scoped registered Muzakki identity')
const publicCard = A.db.muzakki.find((item) => item.personId === publicPerson.id && item.tenantId === 'TN-ANNUR')
assert.ok(publicCard, 'first public registration automatically issues an institution card after OTP')
assert.equal(publicCard.registrationSource, 'public-intake')
assert.ok(session.cardDelivery?.cardId === publicCard.id, 'new public card opens a delivery simulation state')
const cardNotice = A.db.notifications.find((item) => item.personId === publicPerson.id && item.status === 'simulasi-terkirim' && item.cardImageMarkup?.includes('muzakki-id-card-qr'))
assert.ok(cardNotice, 'public registration creates a simulated message containing the QR card image')
assert.ok(cardNotice.cardImageMarkup.includes('public-form-logo.png'), 'notification card image includes the matching institution logo')
assert.match(cardNotice.cardImageMarkup, /<image[^>]+assets\/sizisnur-logo-mark\.png/, 'notification card image uses the platform mark in the center of its QR')
assert.doesNotMatch(cardNotice.cardImageMarkup, /tenant-brand-platform/, 'notification card keeps only the institution as the foreground brand')
assert.ok(elements.app.innerHTML.includes('pi-card-delivery-overlay'), 'public card delivery simulation appears as an in-browser popup')

// Public identity accepts either contact independently, but verifies only the selected channel.
assert.throws(() => portal.beginIdentity(newForm('identity', {
  name: 'Tanpa Kontak', phone: '', email: '', address: 'Alamat uji', domicileStatus: 'non_daerah', consent: 'yes',
}), session, publicContext), /minimal satu kontak aktif/i, 'public form rejects an identity without either contact')
assert.throws(() => portal.beginIdentity(newForm('identity', {
  name: 'Nomor Tidak Valid', phone: '0812ABCD1234', email: '', address: 'Alamat uji', domicileStatus: 'non_daerah', consent: 'yes',
}), session, publicContext), /Nomor WhatsApp/i, 'public form rejects alphabetic characters in WhatsApp numbers')

session.stage = 'identity'; session.identity = null; session.cardPrefill = null; session.cardDelivery = null
session.scannedCardPersonId = null; session.scannedCardToken = null
portal.beginIdentity(newForm('identity', {
  name: 'Warga Publik Email Saja', phone: '', email: 'email.only.public@example.invalid', address: 'Alamat email saja',
  domicileStatus: 'non_daerah', otpChannel: 'whatsapp', consent: 'yes',
}), session, publicContext)
assert.equal(session.identity.otpChannel, 'email', 'email-only identity automatically uses email as the OTP channel')
assert.equal(session.otpChallenges.length, 1)
assert.equal(session.otpChallenges[0].channel, 'email')
portal.verifyIdentityOtp(newForm('otp', { otp: session.otpChallenges[0].code }), session, publicContext)
assert.equal(session.stage, 'match')
const emailOnlyPerson = A.db.persons.find((person) => person.id === session.personId)
assert.ok(emailOnlyPerson && emailOnlyPerson.email === 'email.only.public@example.invalid' && emailOnlyPerson.phone === '')

session.stage = 'identity'; session.identity = null; session.cardPrefill = null; session.cardDelivery = null
portal.beginIdentity(newForm('identity', {
  name: 'Warga Publik Nomor Saja', phone: '081299997711', email: '', address: 'Alamat nomor saja',
  domicileStatus: 'non_daerah', otpChannel: 'email', consent: 'yes',
}), session, publicContext)
assert.equal(session.identity.otpChannel, 'whatsapp', 'phone-only identity automatically uses WhatsApp OTP')
assert.equal(session.otpChallenges.length, 1)
assert.equal(session.otpChallenges[0].channel, 'whatsapp')
assert.equal(session.otpChallenges[0].code, null, 'WhatsApp does not use the email OTP field')
assert.match(session.otpChallenges[0].reverseCode, /^\d{6}$/, 'phone-only identity receives a Reverse OTP challenge')
await verifyPublicWhatsApp(session, publicContext)
assert.equal(session.stage, 'match')
const phoneOnlyPerson = A.db.persons.find((person) => person.id === session.personId)
assert.ok(phoneOnlyPerson && phoneOnlyPerson.phone === '081299997711' && phoneOnlyPerson.email === '')

// A returning member can scan their institution card in the public form, but OTP remains mandatory.
const publicCardToken = window.__SIZISNUR_MUZAKKI_CARDS.token(publicCard)
session.stage = 'identity'; session.identity = null; session.cardPrefill = null; session.cardDelivery = null
session.scannedCardPersonId = null; session.scannedCardToken = null
portal.applyPublicCardToken(publicCardToken, publicContext, session)
assert.equal(session.scannedCardPersonId, publicPerson.id)
assert.ok(elements.app.innerHTML.includes('Verifikasi kontak tetap wajib'), 'scanning a card does not bypass public contact verification')
portal.beginIdentity(newForm('identity', {
  name: publicPerson.name, phone: publicPerson.phone, email: publicPerson.email, address: publicPerson.address,
  domicileStatus: publicPerson.domicileStatus, areaId: publicPerson.areaId, rwId: publicPerson.rwId, rtId: publicPerson.rtId,
  otpChannel: 'whatsapp', consent: 'yes',
}), session, publicContext)
assert.equal(session.stage, 'identity', 'card scan still requires an explicit verification-channel choice')
assert.equal(session.otpChallenges.length, 0, 'card scan does not issue both contact challenges')
portal.startPublicOtp(session, 'whatsapp')
assert.equal(session.stage, 'otp')
assert.equal(session.otpChallenges.length, 1)
await verifyPublicWhatsApp(session, publicContext)
assert.equal(session.stage, 'match')
assert.equal(session.personId, publicPerson.id, 'verified card holder is matched to the same tenant identity')
assert.throws(() => window.__SIZISNUR_MUZAKKI_CARDS.lookup(publicCardToken, 'TN-ALHIKMAH'), /lembaga lain/i, 'a card QR is rejected by another institution')
assert.ok(elements.app.innerHTML.includes('Rencana pembayaran zakat'))
assert.ok(elements.app.innerHTML.includes('Batas verifikasi Amil: 2 jam'), 'public transaction form must clearly show the two-hour Amil deadline')
assert.ok(elements.app.innerHTML.includes('meja Amil'), 'public transaction form must instruct the Muzakki to present the QR at the Amil desk')
assert.ok(elements.app.innerHTML.includes('lines[0][category]'), 'public form uses the same indexed multi-line calculator as other channels')
assert.ok(elements.app.innerHTML.includes('Tambah rincian jenis pembayaran'), 'public form supports additional payment lines')
assert.equal((elements.app.innerHTML.match(/>Konfirmasi Zakat<\/button>/g) || []).length, 1, 'public transaction form uses the unified button label');
assert.ok(elements.app.innerHTML.includes('Tekan tombol ini untuk memproses transaksi dan menerbitkan QR'), 'public transaction form explains what the button does');
assert.ok(elements.app.innerHTML.includes('transaksi belum lunas sampai disahkan Amil'), 'public transaction form clarifies that an Amil must still approve payment');

const txForm = newForm('transaction', {
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '2', 'lines[0][value]': '90.000',
  'lines[1][category]': 'Zakat Fitrah', 'lines[1][type]': 'beras', 'lines[1][jiwa]': '1', 'lines[1][value]': '2,5',
  'lines[2][category]': 'Fidyah', 'lines[2][type]': 'uang', 'lines[2][jiwa]': '2', 'lines[2][value]': '130.000',
  confirm: 'yes', note: 'Uji transaksi publik multi-jenis dan multi-media',
})
fireSubmit(txForm)
const tx = A.db.transactions.find((item) => item.source === 'public-intake' && item.personId === session.personId)
assert.ok(tx, 'public transaction must be created')
assert.equal(tx.tenantId, 'TN-ANNUR')
assert.equal(tx.periodId, 'PR-1447')
assert.equal(tx.status, 'pending')
assert.equal(tx.jiwa, 3, 'sum of all Fitrah media lines must stay synchronized with the three named dependents')
assert.match(tx.serial, /^PU-\d{6}$/)
assert.match(tx.sourceLabel, /^Publik \([A-Z]+\)$/)
assert.ok(tx.expiresAt)
assert.equal(Date.parse(tx.expiresAt) - Date.parse(tx.createdAt), 2 * 60 * 60 * 1000, 'public intake transaction must expire exactly two hours after it was created')
assert.ok(A.db.notifications.some((item) => item.subject === `Rencana zakat ${tx.serial}` && item.message.includes('maksimal 2 jam') && item.message.includes('meja Amil')), 'public transaction notification must state the deadline and Amil desk instruction')
assert.equal(A.db.persons.find((person) => person.id === tx.personId).phone, '081299998877')
assert.equal(A.db.persons.find((person) => person.id === tx.personId).rwId, annurRw.id, 'public form stores RW from the institution master')
assert.equal(A.db.persons.find((person) => person.id === tx.personId).rtId, annurRt.id, 'public form stores RT from the institution master')
assert.equal(tx.lines.length, 3, 'one public transaction can contain multiple zakat types and payment media')
assert.equal(tx.paymentEstimate.paid, 220000)
assert.equal(tx.paymentEstimate.paidRice, 2.5)
assert.deepEqual(JSON.parse(JSON.stringify(tx.lines)), [
  { category: 'Zakat Fitrah', type: 'uang', value: 90000, quantity: 2, unitLabel: 'jiwa', assetsValue: 0 },
  { category: 'Zakat Fitrah', type: 'beras', value: 2.5, quantity: 1, unitLabel: 'jiwa', assetsValue: 0 },
  { category: 'Fidyah', type: 'uang', value: 130000, quantity: 2, unitLabel: 'hari', assetsValue: 0 },
])
assert.equal(A.db.muzakki.some((item) => item.personId === tx.personId && item.tenantId === 'TN-ANNUR'), true)

const privateCountFamily = window.__SIZISNUR_PARSE_DEPENDENTS({ dependentMode: 'count', dependentCount: '4' })
assert.deepEqual(JSON.parse(JSON.stringify(privateCountFamily)), { mode: 'count', count: 4, members: [] }, 'count-only mode stores no family member names')
const privateCountLines = {
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][jiwa]': '1',
  'lines[1][category]': 'Zakat Fitrah', 'lines[1][jiwa]': '1',
}
window.__SIZISNUR_SYNC_FITRAH_DATA(privateCountLines, privateCountFamily.count)
assert.equal(Number(privateCountLines['lines[0][jiwa]']) + Number(privateCountLines['lines[1][jiwa]']), 4, 'count-only dependents synchronize to the total across mixed Fitrah lines')
assert.throws(() => window.__SIZISNUR_SYNC_FITRAH_DATA({ 'lines[0][category]': 'Zakat Fitrah', 'lines[1][category]': 'Zakat Fitrah' }, 1), /melebihi jumlah jiwa/i, 'system should reject more Fitrah media lines than the dependent count')
assert.ok(A.db.audit.some((item) => item.type === 'PUBLIC_INTAKE_TRANSACTION_CREATED'))
assert.ok(elements['modal-root'].innerHTML.includes('STRUK RENCANA ZAKAT'))
assert.ok(elements['modal-root'].innerHTML.includes(`Publik (${publicPerson.name.split(/\s+/).map((part) => part[0]).join('').toUpperCase()})`), 'public receipt displays the source type with Muzakki initials')
assert.ok(elements['modal-root'].innerHTML.includes('Zakat Fitrah · Beras'), 'public receipt uses shared receipt layout for mixed media')
assert.ok(elements['modal-root'].innerHTML.includes('Fidyah · Uang'), 'public receipt lists every line item')
assert.ok(elements['modal-root'].innerHTML.includes('2 jiwa'), 'public receipt includes quantity/unit for mixed transaction detail')
assert.ok(elements['modal-root'].innerHTML.includes('2 hari'), 'public receipt includes Fidyah day count')
assert.ok(typeof window.__SIZISNUR_RECEIPT_PRINT_HTML === 'function' && window.__SIZISNUR_RECEIPT_PRINT_HTML(tx).includes('receipt-preview'), 'public receipt printing uses common receipt renderer')

// Public form invokes the same excess-payment confirmation gate as Muzakki and counter forms.
let excessPrompted = false
const originalExcessGate = window.__SIZISNUR_MAY_CONFIRM_TRANSACTION_EXCESS
window.__SIZISNUR_MAY_CONFIRM_TRANSACTION_EXCESS = (form, data) => {
  excessPrompted = true
  assert.equal(data['lines[0][category]'], 'Zakat Fitrah')
  assert.equal(data['lines[0][value]'], '150.000')
  return true
}
const excessForm = newForm('transaction', {
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '150.000',
  confirm: 'yes',
})
fireSubmit(excessForm)
assert.equal(excessPrompted, true, 'public form checks for excess-payment confirmation before saving')
window.__SIZISNUR_MAY_CONFIRM_TRANSACTION_EXCESS = originalExcessGate

// An unpaid transaction is rediscovered after contact verification and blocks another submission.
const ctx = portal.currentPublicContext()
assert.equal(portal.activeTransactionsFor(ctx, tx.personId).length, 1)
assert.equal(portal.canCancelPublic(tx, tx.personId, 'TN-ANNUR'), true)
session.stage = 'match'
session.verifiedUntil = Date.now() + 600000
A.render()
assert.ok(elements.app.innerHTML.includes('Transaksi belum lunas ditemukan'))
assert.ok(elements.app.innerHTML.includes(tx.serial))
assert.ok(elements.app.innerHTML.includes('Batalkan rencana'))

// Cancellation requires a reason, retains the record and invalidates the old QR.
portal.cancelPublicTransaction({ dataset: { id: tx.id }, data: { reason: 'Salah memilih nominal', confirmCancel: 'yes' } }, ctx, session)
assert.equal(tx.status, 'batal')
assert.equal(tx.cancelReason, 'Salah memilih nominal')
assert.ok(tx.cancelledAt)
assert.ok(A.db.audit.some((item) => item.type === 'PUBLIC_INTAKE_TRANSACTION_CANCELLED'))
assert.equal(portal.canCancelPublic(tx, session.personId, 'TN-ANNUR'), false)

// Transactions that have been accepted/processed by staff cannot be cancelled. Paid/history does not block a new plan.
const paidTx = { id: 'TR-PAID-PI', tenantId: 'TN-ANNUR', periodId: 'PR-1447', personId: session.personId, source: 'public-intake', status: 'paid', serial: 'PU-PAID', lines: [], createdAt: A.now() }
const processingCreatedAt = A.now()
const processingTx = { id: 'TR-PROC-PI', tenantId: 'TN-ANNUR', periodId: 'PR-1447', personId: session.personId, source: 'public-intake', status: 'pending', operatorId: 'US-OPR', serial: 'PU-PROC', lines: [], createdAt: processingCreatedAt, expiresAt: new Date(Date.parse(processingCreatedAt) + 2 * 60 * 60 * 1000).toISOString() }
A.db.transactions.push(paidTx, processingTx)
assert.equal(portal.canCancelPublic(paidTx, session.personId, 'TN-ANNUR'), false)
assert.equal(portal.canCancelPublic(processingTx, session.personId, 'TN-ANNUR'), false)
assert.equal(portal.activeTransactionsFor(ctx, session.personId).length, 1, 'processed Pending transaction cannot be cancelled but still blocks duplicate entry')
processingTx.status = 'paid'
assert.equal(portal.activeTransactionsFor(ctx, session.personId).length, 0, 'Paid transactions no longer block a new plan')
A.render()
assert.ok(elements.app.innerHTML.includes('Rencana pembayaran zakat'), 'a completed Paid transaction does not block the new intake form')
assert.ok(elements.app.innerHTML.includes('Riwayat transaksi yang sudah diproses'))

// Strict tenant isolation: an An-Nur identity does not match another institution's person record.
const alHikmahLookup = portal.identityLookup('TN-ALHIKMAH', { name: 'Warga Uji Publik', phone: '081299998877', email: '', otpChannel: 'whatsapp' })
assert.equal(alHikmahLookup.person, null)
const hiddenCrossTenantTx = { id: 'TR-CROSS', tenantId: 'TN-ALHIKMAH', periodId: 'PR-T2', personId: session.personId, status: 'pending', source: 'public-intake' }
A.db.transactions.push(hiddenCrossTenantTx)
assert.ok(!portal.activeTransactionsFor(ctx, session.personId).some((item) => item.id === hiddenCrossTenantTx.id))

// Public identity duplicate-name review runs after OTP and even when contact/address differ.
const knownDuplicate = {
  id: 'PS-PUBLIC-DUPLICATE-1', tenantId: 'TN-ANNUR', name: 'Warga Duplikasi Publik', callName: 'Jo',
  phone: '081200001000', email: 'dupe.known@example.invalid',
  address: 'Jl. Rahasia Nomor 889, RT 09, RW 02, Yogyakarta',
}
A.db.persons.push(knownDuplicate)
A.db.persons.push(...Array.from({ length: 12 }, (_, index) => ({
  id: `PS-PUBLIC-DUPLICATE-PAGE-${index + 1}`, tenantId: 'TN-ANNUR', name: knownDuplicate.name,
  callName: `Warga ${index + 1}`, phone: `081200002${String(index).padStart(3, '0')}`,
  email: `warga.${index + 1}@example.invalid`, address: `Alamat uji ${index + 1}`,
})))
// A contact match does not bypass the name confirmation when the submitted address differs.
session.stage = 'identity'; session.identity = null; session.otpChallenges = []; session.cardPrefill = null; session.scannedCardPersonId = null; session.scannedCardToken = null
portal.beginIdentity(newForm('identity', {
  name: knownDuplicate.name, phone: knownDuplicate.phone, email: knownDuplicate.email,
  address: 'Jl. Pindah Rumah Nomor 22, RT 06', domicileStatus: 'non_daerah', otpChannel: 'whatsapp', consent: 'yes',
}), session, ctx)
assert.equal(session.stage, 'identity', 'duplicate-name review still waits for one contact channel to be selected')
portal.startPublicOtp(session, 'whatsapp')
await verifyPublicWhatsApp(session, ctx)
assert.equal(session.stage, 'duplicate-name', 'same contact with a changed address must still prompt for identity confirmation')
assert.equal((elements.app.innerHTML.match(/class=\"identity-match-card\"/g) || []).length, 10, 'public identity matching shows only 10 candidates per page')
assert.ok(elements.app.innerHTML.includes('Halaman <b>1</b> dari <b>2</b>'), 'public identity matching exposes the current page and total pages')
assert.ok(elements.app.innerHTML.includes('Warga 1'), 'public identity candidates include the nickname in parentheses')
const publicPageButton = { dataset: { publicIntakeAction: 'name-match-page', page: '2' } }
const publicPageEvent = { target: { closest: () => publicPageButton }, preventDefault() {} }
const publicClickListener = (listeners.click || []).at(-1)
publicClickListener(publicPageEvent)
assert.equal((elements.app.innerHTML.match(/class=\"identity-match-card\"/g) || []).length, 3, 'public identity matching shows only the remaining candidates on the last page')
assert.ok(elements.app.innerHTML.includes('Halaman <b>2</b> dari <b>2</b>'), 'public identity matching navigates to page two')
portal.selectPublicNameMatch(`p:${knownDuplicate.id}`)
assert.equal(knownDuplicate.address, 'Jl. Rahasia Nomor 889, RT 09, RW 02, Yogyakarta', 'public OTP and same-name confirmation must not overwrite a registered address')

session.stage = 'identity'; session.identity = null; session.otpChallenges = []; session.cardPrefill = null; session.scannedCardPersonId = null; session.scannedCardToken = null
portal.beginIdentity(newForm('identity', {
  name: knownDuplicate.name, phone: '081200001001', email: 'dupe.new.one@example.invalid',
  address: 'Jl. Alamat Pengaju Nomor 17, RT 04', domicileStatus: 'non_daerah', otpChannel: 'whatsapp', consent: 'yes',
}), session, ctx)
assert.equal(session.stage, 'identity')
portal.startPublicOtp(session, 'whatsapp')
assert.equal(session.otpChallenges.length, 1)
await verifyPublicWhatsApp(session, ctx)
assert.equal(session.stage, 'duplicate-name', 'same full name prompts after OTP even when address and contacts do not match any registered person')
assert.ok(elements.app.innerHTML.includes('Nama terdaftar yang sama atau serupa ditemukan'))
assert.ok(elements.app.innerHTML.includes(knownDuplicate.name))
assert.ok(!elements.app.innerHTML.includes(knownDuplicate.address), 'registered full address must be partially masked in duplicate review')
assert.throws(() => portal.createPublicDistinctPerson('Jo'), /sudah dipakai/i, 'same full name cannot reuse an existing person’s nickname')
portal.createPublicDistinctPerson('Joko Baru')
const newlyDistinct = A.db.persons.find((item) => item.id === session.personId)
assert.ok(newlyDistinct && newlyDistinct.id !== knownDuplicate.id)
assert.equal(newlyDistinct.callName, 'Joko Baru')
assert.equal(session.stage, 'match')

// A returning public applicant can explicitly confirm the matched record as the same person.
session.stage = 'identity'; session.identity = null; session.otpChallenges = []; session.cardPrefill = null; session.scannedCardPersonId = null; session.scannedCardToken = null
portal.beginIdentity(newForm('identity', {
  name: knownDuplicate.name, phone: '081200001002', email: 'dupe.new.two@example.invalid',
  address: 'Jl. Alamat Pengaju Nomor 18, RT 05', domicileStatus: 'non_daerah', otpChannel: 'whatsapp', consent: 'yes',
}), session, ctx)
assert.equal(session.stage, 'identity')
portal.startPublicOtp(session, 'whatsapp')
assert.equal(session.otpChallenges.length, 1)
await verifyPublicWhatsApp(session, ctx)
assert.equal(session.stage, 'duplicate-name')
portal.selectPublicNameMatch(`p:${knownDuplicate.id}`)
assert.equal(session.personId, knownDuplicate.id, 'same-person confirmation links to the selected person record rather than creating another one')
assert.equal(knownDuplicate.phone, '081200001000', 'a public self-claim cannot overwrite the registered phone without proving ownership of that record')
assert.equal(knownDuplicate.email, 'dupe.known@example.invalid', 'a public self-claim cannot overwrite the registered email')
assert.equal(knownDuplicate.address, 'Jl. Rahasia Nomor 889, RT 09, RW 02, Yogyakarta', 'a public self-claim cannot overwrite the registered address')

// Revoke a public link and ensure it can no longer open the form.
setUser('US-ADM')
const secondLink = portal.createLink()
portal.revokeLink(secondLink.id)
A.state.publicIntakeToken = secondLink.token
assert.match(portal.currentPublicContext().error, /telah dicabut/i)

await Promise.resolve(window.__SIZISNUR_AUTH?.ready)
console.log('PASS — Portal Zakat Publik: tautan tenant, verifikasi email dan WhatsApp Reverse OTP (user-initiated chat simulation), scan QR kartu tanpa melewati verifikasi, kartu otomatis dan simulasi pesan, domisili RW/RT, transaksi multi-jenis/media, konfirmasi kelebihan, struk bersama, privasi, pembatalan, dan pencabutan tautan')
})().catch((error) => { console.error(error); process.exitCode = 1 })
