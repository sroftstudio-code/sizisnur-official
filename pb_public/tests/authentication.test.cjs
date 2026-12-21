const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const { TextEncoder } = require('node:util')

const root = path.join(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8')
source = source.replace('render();\n})();', 'window.__SiZisNurTest = { html: () => elements.app.innerHTML };\nrender();\n})();')
source += '\n;\n' + fs.readFileSync(path.join(root, 'js/domains/tenant-territories.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'domains', 'transaction-calculator.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'presentation', 'territory-forms.js'), 'utf8') + '\n;\n' + fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')
source += '\n;\n' + fs.readFileSync(path.join(root, 'js/whatsapp-magic-link.js'), 'utf8')
source += '\n;\n' + fs.readFileSync(path.join(root, 'js/authentication.js'), 'utf8')
source += '\n;\n' + fs.readFileSync(path.join(root, 'js/identity-validation.js'), 'utf8')

class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}
const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' }, 'toast-host': { innerHTML: '' } }
const listeners = { click: [], submit: [] }
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {} }) },
  addEventListener(type, listener) { (listeners[type] ||= []).push(listener) },
  querySelector() { return null }, querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {} } },
}
class MockFormData {
  constructor(form) { this.data = form.data || {} }
  entries() { return Object.entries(this.data) }
}
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, open() { return null } }
const context = {
  window, document, elements, localStorage, sessionStorage, navigator: { onLine: true, userAgent: 'prototype-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob: function Blob() {}, URL: {}, FormData: MockFormData,
  TextEncoder, btoa, atob, setInterval() {}, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, Uint8Array, setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 10000 })

const bridge = window.__SiZisNurBridge
const auth = window.__SIZISNUR_AUTH
assert.ok(auth, 'authentication module is loaded')

function submitAuthForm(authForm, data, extra = {}) {
  const form = {
    dataset: { authForm, ...extra }, data,
    querySelector() { return { disabled: false } },
    elements: {},
  }
  const event = {
    target: { closest(selector) { return selector.includes('data-auth-form') ? form : null } },
    preventDefault() {}, stopImmediatePropagation() {},
  }
  const listener = listeners.submit[listeners.submit.length - 1]
  return listener(event)
}
function assertRejected(promise, pattern) { return assert.rejects(promise, pattern) }

async function completeOtpFlow(preferredChannel = 'email') {
  if (!bridge.state.authFlow && bridge.state.authPendingOtpFlow) {
    const available = bridge.state.authPendingOtpFlow.channels.map((item) => item.channel)
    auth.chooseOtpChannel(available.includes(preferredChannel) ? preferredChannel : available[0])
  }
  const challenges = auth.getOtpChallenges()
  assert.equal(challenges.length, 1, 'exactly one channel challenge must exist for an active verification flow')
  const challenge = challenges[0]
  let data
  if (challenge.channel === 'whatsapp') {
    assert.match(challenge.verificationMode, /reverse-otp-oob/)
    assert.match(challenge.reverseCode, /^\d{6}$/)
    await assertRejected(auth.completeOtpFlow({ reverseOtp: challenge.reverseCode, senderDestination: '081200000000' }), /Nomor pengirim WhatsApp tidak cocok/)
    data = { reverseOtp: challenge.reverseCode, senderDestination: challenge.destination }
  } else data = { otp: challenge.code }
  await submitAuthForm('verify-otp', data)
}

;(async () => {
  await auth.ready
  assert.ok(bridge.db.users.every((user) => user.passwordAuth?.algorithm === 'PBKDF2-SHA256'))
  assert.equal(auth.validateStrongPassword('GoodPassword#2026'), true)
  assert.equal(auth.validateStrongPassword('short#A1'), false)
  assert.equal(auth.validateStrongPassword('alllowercase#2026'), false)
  assert.equal(auth.validateStrongPassword('ALLUPPERCASE#2026'), false)
  assert.equal(auth.validateStrongPassword('NoDigitsPassword!'), false)
  assert.equal(auth.validateStrongPassword('NoSymbolPassword2026'), false)

  const seedMuzakki = bridge.db.users.find((user) => user.email === 'muzakki01@sizisnur.test')
  const seedAdmin = bridge.db.users.find((user) => user.email === 'admin.annur@sizisnur.test')
  assert.equal(await auth.verifyPassword('Muzakki#2026', seedMuzakki.passwordAuth), true)
  assert.ok(seedMuzakki.phone, 'seed accounts expose the required phone contact')
  assert.equal(await auth.verifyPassword('wrong-password', seedMuzakki.passwordAuth), false)
  assert.equal(await auth.verifyPassword('Admin#2026', seedAdmin.passwordAuth), true)

  bridge.state.page = 'login'
  bridge.state.authView = 'choose'
  bridge.render()
  let html = elements.app.innerHTML
  assert.ok(html.includes('Login sebagai Muzakki'))
  assert.ok(html.includes('Login sebagai Panitia'))
  assert.ok(html.includes('Akses Demo Langsung'))
  assert.ok(!html.includes('data-auth-demo='), 'quick demo account tiles must not appear in the normal login choice screen')
  bridge.state.authView = 'demo'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('Admin SiZisNur'), 'the separate demo access screen still includes the root platform account')
  assert.ok(elements.app.innerHTML.includes('Pengelola platform') && elements.app.innerHTML.includes('role-root'), 'root demo access is clearly distinguished from tenant accounts')
  bridge.state.authView = 'choose'
  bridge.state.page = 'landing'
  bridge.render()
  assert.ok(!elements.app.innerHTML.includes('data-action=\"tenant-apply\"'), 'landing page does not expose a direct institution registration form')
  assert.ok(elements.app.innerHTML.includes('Login / ajukan lembaga melalui jalur Panitia'))
  assert.ok(elements.app.innerHTML.includes('Satu platform untuk banyak lembaga'))
  assert.ok(!elements.app.innerHTML.includes('Dari An-Nur VPA, untuk kebutuhan yang lebih luas'))
  bridge.state.page = 'login'
  bridge.state.authView = 'choose'
  bridge.render()
  bridge.state.authView = 'login-panitia'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('data-auth-view="register-institution"'), 'institution registration is entered from the Panitia login flow')
  const institutionEntry = {
    target: { closest(selector) { return selector.includes('data-auth-view') ? { dataset: { authView: 'register-institution' } } : null } },
    preventDefault() {},
  }
  listeners.click[listeners.click.length - 1](institutionEntry)
  assert.equal(bridge.state.authView, 'register-institution', 'institution application opens from the dedicated Panitia registration link')

  bridge.state.authView = 'login-muzakki'
  bridge.render()
  html = elements.app.innerHTML
  assert.ok(html.includes('Email, Nomor WhatsApp, atau Username'))
  assert.ok(html.includes('autocomplete="current-password"'))
  assert.ok(html.includes('Tidak punya akun?'))
  assert.ok(html.includes('data-auth-social="Google"'))
  assert.ok(html.includes('data-auth-social="Facebook"'))
  assert.ok(html.includes('data-auth-social="Microsoft"'))
  assert.ok(!html.includes('data-auth-social="Apple"'))
  await assertRejected(auth.authenticate('admin.annur@sizisnur.test', 'Admin#2026', 'muzakki'), /tidak sesuai/)
  await assertRejected(auth.authenticate('muzakki01@sizisnur.test', 'Muzakki#2026', 'panitia'), /tidak sesuai/)

  bridge.state.authView = 'register-muzakki'
  bridge.render()
  html = elements.app.innerHTML
  assert.ok(html.includes('Nama lengkap'))
  assert.ok(html.includes('Nomor WhatsApp'))
  assert.ok(html.includes('Alamat lengkap'))
  assert.ok(html.includes('Buat password'))

  const beforeUsers = bridge.db.users.length
  const beforeAccounts = bridge.db.accounts.length
  await submitAuthForm('register-muzakki', {
    name: 'Muzakki Uji Login', phone: '081299991111', email: 'muzakki.auth@example.invalid',
    address: 'Alamat Uji Login, Batam', password: 'MuzakkiStrong#2026!', passwordConfirm: 'MuzakkiStrong#2026!',
  })
  assert.equal(bridge.state.authPendingOtpFlow.purpose, 'register-muzakki', 'two available contacts require a one-channel choice before OTP')
  assert.equal(auth.getOtpChallenges().length, 0, 'no challenge is issued before the user chooses a channel')
  assert.deepEqual(Array.from(bridge.state.authPendingOtpFlow.channels.map((item) => item.channel)).sort(), ['email', 'whatsapp'])
  auth.chooseOtpChannel('email')
  assert.equal(Array.from(auth.getOtpChallenges(), (item) => item.channel).join(','), 'email', 'only the selected email channel gets a challenge')
  await completeOtpFlow('email')
  const registered = bridge.db.users.find((user) => user.email === 'muzakki.auth@example.invalid')
  assert.ok(registered)
  assert.equal(registered.role, 'Muzakki')
  assert.ok(registered.emailVerifiedAt, 'email is marked verified only after OTP')
  assert.equal(registered.phoneVerifiedAt, null, 'the unselected WhatsApp contact is not verified in the same flow')
  assert.equal(registered.tenantId, null)
  assert.equal(bridge.db.users.length, beforeUsers + 1)
  assert.equal(bridge.db.accounts.length, beforeAccounts + 1)
  assert.equal(bridge.db.persons.some((person) => person.email === registered.email), false)
  assert.equal(bridge.db.muzakkiMemberships.some((membership) => membership.userId === registered.id), false)
  assert.equal(await auth.verifyPassword('MuzakkiStrong#2026!', registered.passwordAuth), true)
  assert.equal(bridge.session.userId, registered.id)

  // Self-registration requires one valid contact, not both. OTP is issued only for populated channels.
  assert.ok(!html.includes('name="phone" type="tel" required'), 'Muzakki phone is optional at registration');
  assert.ok(!html.includes('name="email" type="email" required'), 'Muzakki email is optional at registration');
  const beforeSingleContactUsers = bridge.db.users.length;
  await submitAuthForm('register-muzakki', {
    name: 'Muzakki Hanya Nomor', phone: '081299991121', email: '', address: 'Alamat Phone Only',
    password: 'PhoneOnlyStrong#2026!', passwordConfirm: 'PhoneOnlyStrong#2026!',
  });
  assert.equal(auth.getOtpChallenges().map((item) => item.channel).join(','), 'whatsapp');
  await completeOtpFlow();
  const phoneOnly = bridge.db.users.find((item) => item.phone === '081299991121');
  assert.ok(phoneOnly && phoneOnly.phoneVerifiedAt, 'phone-only registration succeeds after phone OTP');
  assert.equal(phoneOnly.email, '');
  assert.equal(bridge.db.users.length, beforeSingleContactUsers + 1);

  await submitAuthForm('register-muzakki', {
    name: 'Muzakki Hanya Email', phone: '', email: 'email.only@example.invalid', address: 'Alamat Email Only',
    password: 'EmailOnlyStrong#2026!', passwordConfirm: 'EmailOnlyStrong#2026!',
  });
  assert.equal(auth.getOtpChallenges().map((item) => item.channel).join(','), 'email');
  await completeOtpFlow();
  const emailOnly = bridge.db.users.find((item) => item.email === 'email.only@example.invalid');
  assert.ok(emailOnly && emailOnly.emailVerifiedAt, 'email-only registration succeeds after email OTP');
  assert.equal(emailOnly.phone, '');

  const beforeInvalidRegistration = bridge.db.users.length;
  await submitAuthForm('register-muzakki', {
    name: 'Muzakki Kontak Salah', phone: '0812ABCD1234', email: '', address: 'Alamat Invalid',
    password: 'InvalidContact#1', passwordConfirm: 'InvalidContact#1',
  });
  assert.equal(bridge.db.users.length, beforeInvalidRegistration, 'alphabetic characters are rejected in phone-only account registration');
  await assertRejected(auth.authenticate('0812ABCD1234', 'PhoneOnlyStrong#2026!', 'muzakki'), /nomor WhatsApp/);

  bridge.logout()
  bridge.state.page = 'login'
  bridge.state.authView = 'login-muzakki'
  bridge.render()
  await auth.authenticate('muzakki.auth@example.invalid', 'MuzakkiStrong#2026!', 'muzakki')
  assert.equal(bridge.session.userId, registered.id)
  bridge.logout()
  await auth.authenticate('081299991111', 'MuzakkiStrong#2026!', 'muzakki')
  assert.equal(bridge.session.userId, registered.id, 'Muzakki can sign in using the phone saved on the account identity')

  bridge.logout()
  bridge.state.page = 'login'
  bridge.state.authView = 'login-panitia'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('Akun Panitia tidak dapat dibuat sendiri'))
  assert.ok(elements.app.innerHTML.includes('name="accountRole"'), 'Panitia login asks which role to enter')
  assert.ok(elements.app.innerHTML.includes('Daftarkan lembaga di sini'))

  bridge.login('US-ADM', false)
  bridge.state.page = 'users'
  bridge.render()
  html = elements.app.innerHTML
  assert.ok(html.includes('Nomor WhatsApp'), 'account management table includes phone')
  assert.ok(html.includes('Kontak belum') || html.includes('nomor WhatsApp'), 'contact requirement is disclosed')
  bridge.state.page = 'prototype'
  bridge.render()
  html = elements.app.innerHTML
  assert.equal((html.match(/class="decision-card"/g) || []).length, 10, 'Evaluation Prototype has 10 distinct decision cards after removing the unconfirmed external-integration item')
  bridge.state.page = 'dashboard'
  bridge.render()
  const userForm = {
    dataset: { id: '', form: 'user' },
    data: { name: 'Petugas Login Test', email: 'petugas.auth@example.invalid', phone: '081299998001', callName: '', role: 'Operator', password: 'PetugasTest#1', passwordConfirm: 'PetugasTest#1' },
    querySelector() { return { disabled: false } },
  }
  const userEvent = {
    target: { closest(selector) { return selector.includes('data-form="user"') ? userForm : null } },
    preventDefault() {}, stopImmediatePropagation() {},
  }
  const authSubmit = listeners.submit[listeners.submit.length - 1]
  await authSubmit(userEvent)
  const staff = bridge.db.users.find((user) => user.email === 'petugas.auth@example.invalid')
  assert.ok(staff)
  assert.equal(staff.tenantId, 'TN-ANNUR')
  assert.equal(staff.role, 'Operator')
  assert.equal(staff.phone, '081299998001')
  assert.equal(await auth.verifyPassword('PetugasTest#1', staff.passwordAuth), true)
  await auth.authenticate('petugas.auth@example.invalid', 'PetugasTest#1', 'panitia', 'Operator')
  assert.equal(bridge.state.authPendingOtpFlow.purpose, 'login', 'new staff contact verification is required on first login')
  await completeOtpFlow()
  assert.ok(staff.emailVerifiedAt, 'email was selected for the initial staff login verification')
  assert.equal(staff.phoneVerifiedAt, null, 'unselected WhatsApp is not verified in the same login flow')
  assert.equal(bridge.session.userId, staff.id)
  await auth.authenticate('081299998001', 'PetugasTest#1', 'panitia', 'Operator')
  assert.equal(bridge.state.authFlow, null, 'one verified contact is sufficient for subsequent login')
  assert.equal(staff.phoneVerifiedAt, null, 'the other contact remains unverified until the user chooses to verify it')
  assert.equal(bridge.session.userId, staff.id, 'Panitia can sign in using the normalized WhatsApp number after one contact has been verified')
  auth.startOtpFlow({ purpose: 'account-verify', user: staff, channels: auth.contactChannels(staff, true), origin: 'account' })
  assert.equal(Array.from(auth.getOtpChallenges(), (item) => item.channel).join(','), 'whatsapp', 'the optional remaining contact can be verified separately')
  await completeOtpFlow('whatsapp')
  assert.ok(staff.phoneVerifiedAt, 'optional WhatsApp verification can be completed from account security')

  // PocketBase OAuth2 is simulated locally: linking and provider login do not create OTP challenges.
  const socialBefore = staff.socialAccounts?.length || 0
  auth.completeOAuthSimulation('Google', 'link', staff.id)
  assert.equal(staff.socialAccounts.length, socialBefore + 1)
  assert.equal(staff.socialAccounts.at(-1).mode, 'pocketbase-oauth2-simulation')
  assert.equal(auth.getOtpChallenges().length, 0, 'OAuth linking does not issue an OTP challenge')
  bridge.logout()
  auth.completeOAuthSimulation('Google', 'login', staff.id)
  assert.equal(bridge.session.userId, staff.id, 'a linked account can sign in through the simulated OAuth2 flow')
  assert.ok(elements.app.innerHTML.includes('Akun tertaut') || bridge.state.page !== 'login')

  // The same person may hold another role with the same email and phone.
  bridge.login('US-ADM', false)
  const amilForm = {
    dataset: { id: '', form: 'user' },
    data: { name: 'Petugas Login Test', email: 'petugas.auth@example.invalid', phone: '081299998001', callName: '', role: 'Amil', password: 'PetugasTest#2', passwordConfirm: 'PetugasTest#2' },
    querySelector() { return { disabled: false } },
  }
  const makeSubmitEvent = (form) => ({
    target: { closest(selector) { return selector.includes('data-form="user"') ? form : null } },
    preventDefault() {}, stopImmediatePropagation() {},
  })
  await authSubmit(makeSubmitEvent(amilForm))
  const sameContactAmil = bridge.db.users.find((user) => user.email === 'petugas.auth@example.invalid' && user.role === 'Amil')
  assert.ok(sameContactAmil, 'same contacts are allowed in a different role')
  assert.equal(sameContactAmil.phone, staff.phone)
  await auth.authenticate('petugas.auth@example.invalid', 'PetugasTest#2', 'panitia', 'Amil')
  assert.equal(bridge.state.authFlow.purpose, 'login')
  await completeOtpFlow()
  assert.equal(bridge.session.userId, sameContactAmil.id, 'role selection resolves the account with shared contacts')

  // Email and mobile are each unique within one role and one institution.
  bridge.login('US-ADM', false)
  const beforeDuplicate = bridge.db.users.length
  const duplicateEmailForm = {
    dataset: { id: '', form: 'user' },
    data: { name: 'Petugas Duplikat Email', email: 'petugas.auth@example.invalid', phone: '081299998099', callName: '', role: 'Operator', password: 'DuplicateStrong#2026!A', passwordConfirm: 'DuplicateStrong#2026!A' },
    querySelector() { return { disabled: false } },
  }
  await authSubmit(makeSubmitEvent(duplicateEmailForm))
  assert.equal(bridge.db.users.length, beforeDuplicate, 'duplicate email in the same role is rejected')
  assert.ok(elements['toast-host'].innerHTML.includes('email tersebut sudah terdaftar'))

  const duplicatePhoneForm = {
    dataset: { id: '', form: 'user' },
    data: { name: 'Petugas Duplikat HP', email: 'petugas.hp@example.invalid', phone: '+62 812-9999-8001', callName: '', role: 'Operator', password: 'DuplicateStrong#2026!B', passwordConfirm: 'DuplicateStrong#2026!B' },
    querySelector() { return { disabled: false } },
  }
  await authSubmit(makeSubmitEvent(duplicatePhoneForm))
  assert.equal(bridge.db.users.length, beforeDuplicate, 'duplicate normalized phone in the same role is rejected')
  assert.ok(elements['toast-host'].innerHTML.includes('nomor WhatsApp tersebut sudah terdaftar'))

  // A matching full name is not used as a uniqueness key, but a call-name is required for different people.
  const sameNameNoCallName = {
    dataset: { id: '', form: 'user' },
    data: { name: 'Petugas Login Test', email: 'petugas.lain@example.invalid', phone: '081299998002', callName: '', role: 'Operator', password: 'AnotherStrong#2026!A', passwordConfirm: 'AnotherStrong#2026!A' },
    querySelector() { return { disabled: false } },
  }
  await authSubmit(makeSubmitEvent(sameNameNoCallName))
  assert.equal(bridge.db.users.length, beforeDuplicate, 'same name alone is not enough to create an indistinguishable contact record')
  assert.ok(elements['toast-host'].innerHTML.includes('Nama panggilan / penanda'))

  sameNameNoCallName.data.callName = 'Asyraf Kedua'
  await authSubmit(makeSubmitEvent(sameNameNoCallName))
  const sameNameDifferentPerson = bridge.db.users.find((user) => user.email === 'petugas.lain@example.invalid')
  assert.ok(sameNameDifferentPerson, 'different people with the same full name can be saved with a call-name')
  assert.equal(sameNameDifferentPerson.callName, 'Asyraf Kedua')

  bridge.logout()
  bridge.db.platformSettings.publicRegistrationOpen = true
  bridge.state.page = 'login'
  bridge.state.authView = 'register-institution'
  const applicationEmail = 'pengurus.lembaga@example.invalid'
  const usersBeforeApplication = bridge.db.users.length
  await submitAuthForm('register-institution', {
    name: 'Lembaga Uji Auth', contact: 'Penanggung Jawab Uji', email: applicationEmail,
    phone: '081200000099', address: 'Alamat Uji Auth', terms: 'on',
  })
  assert.equal(bridge.state.authPendingOtpFlow.purpose, 'institution-application')
  await completeOtpFlow('email')
  const application = bridge.db.applications.find((item) => item.email === applicationEmail)
  assert.ok(application)
  assert.equal(application.status, 'menunggu')
  assert.equal(bridge.db.users.length, usersBeforeApplication, 'pengajuan lembaga tidak membuat akun Panitia sebelum disetujui')

  window.__SIZISNUR_PLATFORM_ADMIN = {
    rootUser: () => true,
    makeTenant(data) {
      const tenant = { id: 'TN-AUTH-APPROVED', name: data.name, status: data.status || 'aktif' }
      bridge.db.tenants.push(tenant)
      bridge.db.users.push({ id: 'US-AUTH-APPROVED-ADMIN', tenantId: tenant.id, name: data.adminName, email: data.adminEmail, phone: data.adminPhone, role: 'Admin', active: true })
      return tenant
    },
    writeRootAudit() {},
  }
  await submitAuthForm(null, {
    decision: 'disetujui', note: 'Data simulasi telah diperiksa.',
    adminName: 'Admin Lembaga Uji', adminEmail: applicationEmail, adminPhone: '081200000099',
  }, { rootForm: 'application-review', id: application.id })
  const initialAdmin = bridge.db.users.find((user) => user.email === applicationEmail)
  assert.ok(initialAdmin)
  assert.equal(initialAdmin.role, 'Admin')
  assert.equal(initialAdmin.phone, '081200000099')
  assert.equal(initialAdmin.mustChangePassword, true)
  assert.equal(application.status, 'disetujui')
  const initialAdminPassword = elements['modal-root'].innerHTML.match(/Password sementara<\/span><b class=\"mono\">([^<]+)<\/b>/)?.[1]
  assert.ok(initialAdminPassword, 'password sementara Admin awal ditampilkan sekali setelah persetujuan')
  await auth.authenticate(applicationEmail, initialAdminPassword, 'panitia')
  assert.equal(bridge.state.authView, 'first-password')
  await submitAuthForm('first-password', { password: 'AdminUjiBaru#1', passwordConfirm: 'AdminUjiBaru#1' })
  assert.equal(initialAdmin.mustChangePassword, false)
  bridge.logout()
  bridge.state.page = 'login'
  bridge.state.authView = 'login-panitia'
  await auth.authenticate(applicationEmail, 'AdminUjiBaru#1', 'panitia')
  if (bridge.state.authPendingOtpFlow) await completeOtpFlow('whatsapp')
  else if (bridge.state.authFlow) await completeOtpFlow('whatsapp')
  assert.equal(bridge.session.userId, initialAdmin.id)

  // Login-screen password recovery verifies one selected available contact before replacing the hash.
  bridge.logout()
  bridge.state.page = 'login'
  bridge.state.authView = 'login-muzakki'
  await submitAuthForm('forgot-password', { identifier: registered.email }, { role: 'muzakki' })
  assert.equal(bridge.state.authFlow.purpose, 'password-reset')
  await completeOtpFlow()
  assert.equal(bridge.state.authView, 'reset-password')
  await submitAuthForm('reset-password', { password: 'MuzakkiRecovered#2', passwordConfirm: 'MuzakkiRecovered#2' })
  assert.equal(await auth.verifyPassword('MuzakkiRecovered#2', registered.passwordAuth), true)
  assert.equal(bridge.state.authView, 'login-muzakki')

  // Account & Security exists for all tenant roles and contact edits are committed only after OTP.
  await auth.authenticate(registered.email, 'MuzakkiRecovered#2', 'muzakki')
  bridge.state.page = 'account'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('Profil dan kontak akun'))
  assert.ok(elements.app.innerHTML.includes('Keamanan password'))
  await submitAuthForm('account-profile', {
    name: 'Muzakki Uji Diperbarui', username: registered.username, email: 'muzakki.updated@example.invalid', phone: '081299991112', address: 'Jl. Alamat Baru No. 12, Batam',
  })
  assert.equal(bridge.state.authFlow.purpose, 'profile-update')
  await completeOtpFlow()
  assert.equal(registered.email, 'muzakki.updated@example.invalid')
  assert.equal(registered.phone, '081299991112')
  assert.equal(registered.emailVerifiedAt, null, 'new email remains unverified until a separate contact-verification step')
  assert.equal(registered.phoneVerifiedAt, null, 'new phone remains unverified until a separate contact-verification step')
  assert.equal(registered.address, 'Jl. Alamat Baru No. 12, Batam')
  assert.equal(registered.username, registered.username)
  const registeredAccount = bridge.db.accounts.find((item) => item.userId === registered.id)
  assert.equal(registeredAccount.email, registered.email)
  assert.equal(registeredAccount.phone, registered.phone)

  await submitAuthForm('account-profile', {
    name: registered.name, username: registered.username, email: registered.email, phone: '', address: registered.address,
  })
  assert.equal(bridge.state.authFlow.purpose, 'profile-update', 'removing a contact also requires OTP to the currently registered contact');
  await completeOtpFlow()
  assert.equal(registered.phone, '', 'Muzakki account may keep email and clear phone after verification');
  assert.equal(registeredAccount.phone, '', 'cleared phone is mirrored to the linked account profile');
  assert.equal(registered.phoneVerifiedAt, null, 'cleared phone has no verification timestamp')

  await submitAuthForm('change-password', {
    currentPassword: 'MuzakkiRecovered#2', password: 'MuzakkiChanged#3', passwordConfirm: 'MuzakkiChanged#3',
  })
  assert.equal(bridge.state.authFlow.purpose, 'password-change')
  await completeOtpFlow()
  assert.equal(await auth.verifyPassword('MuzakkiChanged#3', registered.passwordAuth), true)

  // Forgot-password is reachable from Account & Security without leaving the signed-in account area.
  const dispatchAuthAction = (name) => {
    const action = { dataset: { authAction: name } }
    const event = { target: { closest(selector) { return selector.includes('data-auth-action') ? action : null } }, preventDefault() {} }
    listeners.click[listeners.click.length - 1](event)
  }
  dispatchAuthAction('forgot-from-account')
  assert.equal(bridge.state.authFlow.purpose, 'password-reset')
  assert.equal(bridge.state.authFlow.origin, 'account')
  await completeOtpFlow()
  await submitAuthForm('reset-password', { password: 'MuzakkiAccountReset#4', passwordConfirm: 'MuzakkiAccountReset#4' })
  assert.equal(await auth.verifyPassword('MuzakkiAccountReset#4', registered.passwordAuth), true)
  assert.equal(bridge.state.page, 'account', 'account-origin recovery stays in Account & Security')

  // Panitia recovery requires a role selection and resets the selected tenant-role account only.
  bridge.logout()
  bridge.state.page = 'login'
  bridge.state.authView = 'forgot-password'
  bridge.state.authRecoveryRole = 'panitia'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('recovery-account-role'))
  await submitAuthForm('forgot-password', { identifier: seedAdmin.email, accountRole: 'Admin' }, { role: 'panitia' })
  assert.equal(bridge.state.authFlow.userId, seedAdmin.id)
  await completeOtpFlow()
  await submitAuthForm('reset-password', { password: 'AdminRecovered#7', passwordConfirm: 'AdminRecovered#7' })
  assert.equal(await auth.verifyPassword('AdminRecovered#7', seedAdmin.passwordAuth), true)
  assert.ok(seedAdmin.emailVerifiedAt, 'successful account recovery verifies the selected email contact')

  assert.ok(bridge.db.authOtpChallenges.length >= 8, 'OTP challenge metadata is retained for local audit/debugging')

  // OTP hardening: five failures lock a challenge; expired codes are rejected; resend has cooldown and a hard cap.
  auth.startOtpFlow({ purpose: 'account-verify', user: registered, channels: [{ channel: 'email', destination: registered.email }], origin: 'account' })
  let securityChallenge = auth.getOtpChallenges()[0]
  const wrongCode = securityChallenge.code === '000000' ? '000001' : '000000'
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await assertRejected(auth.completeOtpFlow({ otp_email: wrongCode }), attempt === 4 ? /Batas 5 percobaan/ : /tidak sesuai/)
  }
  assert.equal(securityChallenge.status, 'locked')
  assert.equal(securityChallenge.code, null)

  auth.startOtpFlow({ purpose: 'account-verify', user: registered, channels: [{ channel: 'email', destination: registered.email }], origin: 'account' })
  securityChallenge = auth.getOtpChallenges()[0]
  securityChallenge.expiresAt = new Date(Date.now() - 1000).toISOString()
  await assertRejected(auth.completeOtpFlow({ otp_email: securityChallenge.code }), /kedaluwarsa/)
  assert.equal(securityChallenge.status, 'expired')
  assert.equal(securityChallenge.code, null)

  auth.startOtpFlow({ purpose: 'account-verify', user: registered, channels: [{ channel: 'email', destination: registered.email }], origin: 'account' })
  securityChallenge = auth.getOtpChallenges()[0]
  const firstDemoCode = securityChallenge.code
  assert.throws(() => auth.resendOtpFlow(), /Tunggu 30 detik/, 'resend inside the 30-second cooldown is rejected')
  assert.equal(securityChallenge.resends, 0)
  assert.equal(securityChallenge.code, firstDemoCode)
  for (let resend = 1; resend <= 3; resend += 1) {
    securityChallenge.lastSentAt = new Date(Date.now() - 31_000).toISOString()
    auth.resendOtpFlow()
    assert.equal(securityChallenge.resends, resend)
  }
  securityChallenge.lastSentAt = new Date(Date.now() - 31_000).toISOString()
  assert.throws(() => auth.resendOtpFlow(), /Batas kirim ulang/, 'a fourth resend is rejected')
  assert.equal(securityChallenge.resends, 3)

  // Account & Security is available to every tenant role, and root uses the same component in its own console.
  bridge.state.authFlow = null
  bridge.state.authView = 'choose'
  for (const account of bridge.db.users.filter((item) => item.active)) {
    bridge.login(account.id, false)
    bridge.state.page = 'account'
    assert.equal(bridge.can('account'), true, `Akun & Keamanan is accessible to ${account.role}`)
    bridge.render()
    assert.ok(elements.app.innerHTML.includes('Keamanan password'), `password controls render for ${account.role}`)
    assert.ok(elements.app.innerHTML.includes('Lupa password?'), `recovery shortcut renders for ${account.role}`)
  }
  const root = bridge.db.platformAdmins.find((item) => item.active)
  bridge.login(root.id, false)
  assert.ok(auth.accountSettingsMarkup().includes('Keamanan password'), 'root account uses the shared security settings component')
  assert.ok(auth.accountSettingsMarkup().includes('Lupa password?'), 'root account has password recovery in its settings')

  // Reverse OTP is user-initiated: resend only regenerates the page code and never calls GOWA outbound.
  const waClient = window.__SIZISNUR_WA_MAGIC_LINK
  const originalRequestMagicLink = waClient.requestMagicLink
  let outboundRequests = 0
  waClient.requestMagicLink = async () => { outboundRequests += 1; throw new Error('outbound request must not be called') }
  bridge.state.page = 'login'
  bridge.state.authView = 'login-muzakki'
  auth.startOtpFlow({ purpose: 'account-verify', user: seedMuzakki, channels: [{ channel: 'whatsapp', destination: seedMuzakki.phone }], origin: 'account' })
  const waChallenge = auth.getOtpChallenges()[0]
  const firstReverseCode = waChallenge.reverseCode
  waChallenge.lastSentAt = new Date(Date.now() - 31_000).toISOString()
  await auth.resendOtpFlow()
  assert.match(waChallenge.reverseCode, /^\d{6}$/)
  assert.notEqual(waChallenge.reverseCode, firstReverseCode, 'resend rotates the session-bound reverse code')
  assert.equal(waChallenge.resends, 1)
  assert.equal(outboundRequests, 0, 'reverse OTP never calls outbound GOWA Magic Link request')
  await assertRejected(auth.completeOtpFlow({ reverseOtp: '000000', senderDestination: waChallenge.destination }), /Kode reverse OTP tidak sesuai/)
  await auth.completeOtpFlow({ reverseOtp: waChallenge.reverseCode, senderDestination: waChallenge.destination })
  assert.equal(waChallenge.status, 'verified', 'matching code and originating WhatsApp number verify the account')
  waClient.requestMagicLink = originalRequestMagicLink

  // A 200 response without the explicit verified:true marker must not pass the confirmation screen.
  const originalConfirmMagicLink = waClient.confirmMagicLink
  const dispatchConfirmMagicLink = async () => {
    const action = { dataset: { authAction: 'confirm-wa-magic-link' } }
    const event = { target: { closest(selector) { return selector.includes('data-auth-action') ? action : null } }, preventDefault() {} }
    await listeners.click[listeners.click.length - 1](event)
  }
  bridge.state.page = 'wa-magic-link-confirm'
  bridge.state.pendingWaMagicLinkToken = 'token-without-verified-flag'
  bridge.state.waMagicLinkConfirmed = false
  waClient.confirmMagicLink = async () => ({ status: 200, data: { message: 'accepted but no verification marker' } })
  await dispatchConfirmMagicLink()
  assert.equal(bridge.state.waMagicLinkConfirmed, false, 'HTTP 200 without verified:true is not sufficient')
  assert.equal(bridge.state.pendingWaMagicLinkToken, 'token-without-verified-flag')
  waClient.confirmMagicLink = async () => ({ status: 200, data: { verified: true } })
  await dispatchConfirmMagicLink()
  assert.equal(bridge.state.waMagicLinkConfirmed, true)
  assert.equal(bridge.state.pendingWaMagicLinkToken, '')
  waClient.confirmMagicLink = originalConfirmMagicLink

  // The PWA adapter is deliberately limited to authentication Magic Links.
  assert.equal(waClient.sendWhatsAppNotification, undefined, 'the browser adapter must not expose an Admin-driven notification sender')
  const appSource = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8')
  assert.doesNotMatch(appSource, /data-form=[\"']notification[\"']|Kirim notifikasi manual|Tambah notifikasi demo/i, 'the core UI must not provide a manual notification composer')

  console.log('PASS — login Muzakki/Panitia terpisah, hash password, OTP pada kontak terisi dan registrasi email-only/phone-only, lupa password, halaman Akun & Keamanan seluruh role dan root, profil dan ubah password akun, pengajuan lembaga, OTP lockout/kedaluwarsa/cooldown/batas kirim ulang, Reverse OTP user-initiated, pencocokan nomor pengirim, batas percobaan dan penerbitan ulang tanpa outbound GOWA, kompatibilitas route Magic Link lama, akun Panitia oleh Admin, Admin awal setelah persetujuan, penggantian password awal, dan Akses Demo terpisah tervalidasi')
})().catch((error) => { console.error(error); process.exitCode = 1 })
