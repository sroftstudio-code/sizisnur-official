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
for (const file of ['js/domains/tenant-territories.js', 'js/domains/transaction-calculator.js', 'js/presentation/territory-forms.js', 'js/revision-v5.js', 'js/whatsapp-magic-link.js', 'js/authentication.js', 'js/identity-validation.js']) {
  source += '\n;\n' + fs.readFileSync(path.join(root, file), 'utf8')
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
const listeners = { click: [], submit: [] }
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {}, classList: createClassList() }) },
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
  window, document, elements, localStorage, sessionStorage,
  navigator: { onLine: true, userAgent: 'prototype-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob: function Blob() {}, URL: {}, FormData: MockFormData,
  TextEncoder, btoa, atob, setInterval() {}, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, Uint8Array, setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 10000 })

const bridge = window.__SiZisNurBridge
const auth = window.__SIZISNUR_AUTH
assert.ok(auth)

function submitAuthForm(authForm, data) {
  const form = { dataset: { authForm }, data, querySelector() { return { disabled: false } }, elements: {} }
  const event = {
    target: { closest(selector) { return selector.includes('data-auth-form') ? form : null } },
    preventDefault() {}, stopImmediatePropagation() {},
  }
  return listeners.submit[listeners.submit.length - 1](event)
}
function dispatchAuthAction(name) {
  const action = { dataset: { authAction: name } }
  const event = { target: { closest(selector) { return selector.includes('data-auth-action') ? action : null } }, preventDefault() {} }
  listeners.click[listeners.click.length - 1](event)
}
function dispatchAppAction(name, id = '') {
  const action = { dataset: { action: name, id }, closest() { return null } }
  const event = { target: { closest(selector) { return selector.includes('[data-action]') ? action : null } }, preventDefault() {} }
  listeners.click[0](event)
}

;(async () => {
  await auth.ready

  // Every signed-in account keeps the shared account page and default initials avatar.
  const admin = bridge.db.users.find((item) => item.id === 'US-ADM')
  bridge.login('US-ADM', false)
  bridge.state.page = 'account'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('Foto profil'))
  assert.ok(elements.app.innerHTML.includes('URL foto profil'))
  assert.ok(elements.app.innerHTML.includes('Avatar default menggunakan inisial nama akun.'))
  assert.ok(!admin.photoUrl)

  await submitAuthForm('profile-photo', { photoUrl: 'https://images.example.invalid/profil-admin.webp' })
  assert.equal(admin.photoUrl, 'https://images.example.invalid/profil-admin.webp')
  assert.match(bridge.profileAvatarMarkup(admin), /src="https:\/\/images\.example\.invalid\/profil-admin\.webp"/)
  assert.equal(JSON.parse(localStorage.getItem(bridge.DBKEY)).users.find((item) => item.id === admin.id).photoUrl, admin.photoUrl)

  // Disallowed schemes do not replace a valid URL; removal requires the explicit confirmation action.
  await submitAuthForm('profile-photo', { photoUrl: 'javascript:alert(1)' })
  assert.equal(admin.photoUrl, 'https://images.example.invalid/profil-admin.webp')
  assert.ok(elements['toast-host'].innerHTML.includes('http:// atau https://'))
  dispatchAuthAction('remove-profile-photo')
  assert.ok(bridge.state.modal, 'the remove-photo action opens a confirmation modal')
  dispatchAuthAction('confirm-remove-profile-photo')
  assert.equal(admin.photoUrl, '')
  assert.doesNotMatch(bridge.profileAvatarMarkup(admin), /<img class="avatar-photo"/)
  assert.ok(elements.app.innerHTML.includes('Avatar default menggunakan inisial nama akun.'))

  // A Panitia non-Admin creates a pending request, without losing account access.
  const operator = bridge.db.users.find((item) => item.id === 'US-OPR')
  operator.photoUrl = 'https://images.example.invalid/operator.webp'
  const operatorLinkedAccount = bridge.db.accounts.find((item) => item.userId === operator.id)
  if (operatorLinkedAccount) operatorLinkedAccount.photoUrl = operator.photoUrl
  const originalTransactionCount = bridge.db.transactions.length
  const originalDepositCount = bridge.db.deposits.length
  bridge.login(operator.id, false)
  bridge.state.page = 'account'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('harus disetujui Admin Lembaga yang sama'))
  await submitAuthForm('delete-account-confirm', { currentPassword: 'Demo#2026', confirmPhrase: 'HAPUS AKUN' })
  const operatorRequest = bridge.db.accountDeletionRequests.find((item) => item.userId === operator.id)
  assert.ok(operatorRequest)
  assert.equal(operatorRequest.status, 'menunggu')
  assert.equal(operator.active, true)
  assert.equal(bridge.session.userId, operator.id)
  bridge.state.page = 'account'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('Menunggu persetujuan'))

  // A different tenant cannot see or decide the request.
  bridge.login('US-T2', false)
  bridge.state.page = 'users'
  bridge.render()
  assert.ok(!elements.app.innerHTML.includes(operator.id))
  dispatchAppAction('user-deletion-approve', operatorRequest.id)
  assert.equal(operatorRequest.status, 'menunggu')
  assert.equal(operator.active, true)

  // The same tenant's Admin sees the queue and must confirm the decision a second time.
  bridge.login('US-ADM', false)
  bridge.state.page = 'users'
  bridge.render()
  assert.ok(elements.app.innerHTML.includes('Persetujuan penghapusan akun Panitia'))
  assert.ok(elements.app.innerHTML.includes(operator.id))
  const operatorRowStart = elements.app.innerHTML.indexOf(operator.id)
  const operatorRowEnd = elements.app.innerHTML.indexOf('</tr>', operatorRowStart)
  const operatorRow = elements.app.innerHTML.slice(operatorRowStart, operatorRowEnd)
  assert.ok(operatorRow.includes('hapus menunggu'))
  assert.doesNotMatch(operatorRow, /data-action="user-(edit|toggle)"/, 'Admin cannot modify the account role/status while its deletion request is pending')
  dispatchAppAction('user-deletion-approve', operatorRequest.id)
  assert.ok(bridge.state.modal, 'the Admin decision opens a consequence confirmation')
  assert.ok(bridge.state.modal.body.includes('Catatan transaksi') || elements['modal-root'].innerHTML.includes('Catatan transaksi'))
  dispatchAppAction('confirm-user-deletion', operatorRequest.id)
  assert.equal(operatorRequest.status, 'disetujui')
  assert.equal(operator.active, false)
  assert.equal(operator.deletionStatus, 'deleted')
  assert.equal(operator.photoUrl, '')
  if (operatorLinkedAccount) assert.equal(operatorLinkedAccount.photoUrl, '')
  assert.equal(bridge.db.transactions.length, originalTransactionCount)
  assert.equal(bridge.db.deposits.length, originalDepositCount)
  assert.ok(bridge.db.audit.some((item) => String(item.detail || '').includes(operator.id)))

  // Rejection leaves a separate Panitia account usable and permits a later request.
  const pengurus = bridge.db.users.find((item) => item.id === 'US-PGR')
  bridge.login(pengurus.id, false)
  bridge.state.page = 'account'
  await submitAuthForm('delete-account-confirm', { currentPassword: 'Demo#2026', confirmPhrase: 'HAPUS AKUN' })
  const pengurusRequest = bridge.db.accountDeletionRequests.find((item) => item.userId === pengurus.id)
  bridge.login('US-ADM', false)
  bridge.state.page = 'users'
  dispatchAppAction('user-deletion-reject', pengurusRequest.id)
  assert.ok(bridge.state.modal)
  dispatchAppAction('confirm-user-deletion-reject', pengurusRequest.id)
  assert.equal(pengurusRequest.status, 'ditolak')
  assert.equal(pengurus.active, true)
  assert.equal(pengurus.deletionStatus, undefined)

  // A pending request can be cancelled by its owner and keeps the account active.
  const relawan = bridge.db.users.find((item) => item.id === 'US-REL')
  bridge.login(relawan.id, false)
  bridge.state.page = 'account'
  await submitAuthForm('delete-account-confirm', { currentPassword: 'Demo#2026', confirmPhrase: 'HAPUS AKUN' })
  const relawanRequest = bridge.db.accountDeletionRequests.find((item) => item.userId === relawan.id)
  dispatchAuthAction('cancel-account-deletion')
  assert.ok(bridge.state.modal)
  dispatchAuthAction('confirm-cancel-account-deletion')
  assert.equal(relawanRequest.status, 'dibatalkan')
  assert.equal(relawan.active, true)

  // Admin approval closes every open Amil shift through the existing V5 close hook.
  const amil = bridge.db.users.find((item) => item.id === 'US-AML')
  const openAmilShift = {
    id: 'SH-ACCOUNT-DELETE', tenantId: amil.tenantId, amilId: amil.id,
    openedAt: new Date().toISOString(), status: 'open',
  }
  bridge.db.shiftSessions.push(openAmilShift)
  bridge.login(amil.id, false)
  bridge.state.page = 'account'
  await submitAuthForm('delete-account-confirm', { currentPassword: 'Demo#2026', confirmPhrase: 'HAPUS AKUN' })
  const amilRequest = bridge.db.accountDeletionRequests.find((item) => item.userId === amil.id)
  bridge.login('US-ADM', false)
  bridge.state.page = 'users'
  dispatchAppAction('user-deletion-approve', amilRequest.id)
  dispatchAppAction('confirm-user-deletion', amilRequest.id)
  assert.equal(amil.active, false)
  assert.equal(openAmilShift.status, 'closed')
  assert.ok(['account-switch', 'account-deletion'].includes(openAmilShift.closeReason), 'the existing V5 shift closure may close it on account switch before the Admin decision, or as part of deletion approval')

  // Muzakki deletion disables account access but preserves all tenant-side identity and finance history.
  const muzakki = bridge.db.users.find((item) => item.id === 'US-MZK')
  const membershipSnapshot = bridge.db.muzakkiMemberships.length
  const personSnapshot = bridge.db.persons.length
  const transactionSnapshot = bridge.db.transactions.length
  const account = bridge.db.accounts.find((item) => item.userId === muzakki.id)
  muzakki.photoUrl = 'https://images.example.invalid/muzakki.webp'
  account.photoUrl = muzakki.photoUrl
  bridge.login(muzakki.id, false)
  bridge.state.page = 'account'
  await submitAuthForm('delete-account-confirm', { currentPassword: 'Muzakki#2026', confirmPhrase: 'HAPUS AKUN' })
  assert.equal(muzakki.active, false)
  assert.equal(muzakki.deletionStatus, 'deleted')
  assert.equal(account.active, false)
  assert.equal(muzakki.photoUrl, '')
  assert.equal(account.photoUrl, '')
  assert.equal(bridge.db.muzakkiMemberships.length, membershipSnapshot)
  assert.equal(bridge.db.persons.length, personSnapshot)
  assert.equal(bridge.db.transactions.length, transactionSnapshot)
  assert.equal(bridge.session, null)

  // Admin deletion is direct when another active Admin exists, without using the Panitia approval queue.
  const secondAdmin = bridge.db.users.find((item) => item.id === 'US-PTG')
  secondAdmin.photoUrl = 'https://images.example.invalid/admin-petugas.webp'
  const secondAdminLinkedAccount = bridge.db.accounts.find((item) => item.userId === secondAdmin.id)
  if (secondAdminLinkedAccount) secondAdminLinkedAccount.photoUrl = secondAdmin.photoUrl
  bridge.login(secondAdmin.id, false)
  bridge.state.page = 'account'
  await submitAuthForm('delete-account-confirm', { currentPassword: 'Admin#2026', confirmPhrase: 'HAPUS AKUN' })
  assert.equal(secondAdmin.active, false)
  assert.equal(secondAdmin.deletionStatus, 'deleted')
  assert.equal(secondAdmin.photoUrl, '')
  if (secondAdminLinkedAccount) assert.equal(secondAdminLinkedAccount.photoUrl, '')
  assert.equal(bridge.db.accountDeletionRequests.some((item) => item.userId === secondAdmin.id), false)
  assert.equal(bridge.session, null)

  // The final active Admin of a tenant cannot delete their own account.
  bridge.login('US-ADM', false)
  bridge.state.page = 'account'
  await submitAuthForm('delete-account-confirm', { currentPassword: 'Admin#2026', confirmPhrase: 'HAPUS AKUN' })
  assert.equal(admin.active, true)
  assert.ok(elements['toast-host'].innerHTML.includes('Admin aktif terakhir'))

  // Platform root profile remains available, but root deletion is clearly governed separately.
  const root = bridge.db.platformAdmins.find((item) => item.scope === 'platform')
  bridge.login(root.id, false)
  const rootSettings = auth.accountSettingsMarkup()
  assert.ok(rootSettings.includes('Akun sistem'))
  assert.ok(rootSettings.includes('tidak dapat dihapus melalui menu Akun & Keamanan Lembaga'))
  assert.ok(!rootSettings.includes('data-auth-action="request-account-deletion"'))

  console.log('PASS — URL foto profil, fallback avatar, konfirmasi penghapusan foto, soft-delete Muzakki, antrean Panitia, isolasi tenant, persetujuan/penolakan Admin, preservasi riwayat, dan perlindungan Admin terakhir tervalidasi')
})().catch((error) => { console.error(error); process.exitCode = 1 })
