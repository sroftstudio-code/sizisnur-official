const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')

const root = path.resolve(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest={html:()=>elements.app.innerHTML,modalHtml:()=>elements["modal-root"].innerHTML};\nrender();\n})();'
)
for (const file of ['js/domains/tenant-territories.js', 'js/domains/transaction-calculator.js', 'js/presentation/territory-forms.js', 'js/revision-v5.js', 'js/platform-admin.js', 'js/prototype-settings.js']) {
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
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '' }) },
  addEventListener(type, callback) { (listeners[type] ||= []).push(callback) },
  querySelector() { return null },
  querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {}, set textContent(value) { this._text = value } } },
}
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener() {}, scrollTo() {}, open() { return null },
}
const context = {
  window, document, elements, localStorage, sessionStorage,
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob: function Blob() {}, URL: {},
  FormData: function FormData() { this.get = () => '' }, TextEncoder, Uint8Array,
  setInterval() { return 1 }, clearInterval() {}, Intl, Number, String, Object, Array, RegExp, Error, Promise,
  setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 15000 })

const bridge = window.__SiZisNurBridge
const app = window.__SiZisNurTest

function eventFor({ action, rootAction, protoAction } = {}) {
  const button = { dataset: { action, rootAction, protoAction } }
  return {
    target: {
      closest(selector) {
        if (selector === '[data-action]' && action) return button
        if (selector === '[data-root-action]' && rootAction) return button
        if (selector === '[data-proto-action]' && protoAction) return button
        return null
      },
    },
    preventDefault() {},
    stopImmediatePropagation() {},
  }
}
async function dispatch(attribute, value) {
  const event = eventFor({ [attribute]: value })
  for (const listener of listeners.click || []) await listener(event)
}
async function clickAction(value) { await dispatch('action', value) }
async function clickRootAction(value) { await dispatch('rootAction', value) }
async function clickProtoAction(value) { await dispatch('protoAction', value) }

function assertConfirmationOpen(actorLabel) {
  assert.ok(app.modalHtml().includes('Konfirmasi logout'), `${actorLabel}: dialog konfirmasi harus tampil`)
  assert.ok(app.modalHtml().includes('Apakah Anda yakin ingin keluar dari akun?'), `${actorLabel}: pertanyaan konfirmasi harus jelas`)
  assert.ok(app.modalHtml().includes('data-action="cancel-logout"'), `${actorLabel}: tersedia aksi membatalkan`)
  assert.ok(app.modalHtml().includes('data-action="confirm-logout"'), `${actorLabel}: tersedia aksi melanjutkan logout`)
}

;(async () => {
  const tenantRoles = [
    ['US-ADM', 'Admin'], ['US-MZK', 'Muzakki'], ['US-OPR', 'Operator'],
    ['US-AML', 'Amil'], ['US-BEN', 'Bendahara'], ['US-REL', 'Relawan'], ['US-PGR', 'Pengurus'],
  ]
  for (const [userId, role] of tenantRoles) {
    bridge.login(userId)
    assert.equal(bridge.user()?.role, role, `${role} account must be available in the seed`)
    assert.match(app.html(), /data-action="logout"/, `${role}: topbar and/or account dropdown exposes logout`)

    let amilShift = null
    if (role === 'Amil') {
      amilShift = {
        id: 'SH-LOGOUT-CONFIRM', tenantId: bridge.user().tenantId, amilId: userId,
        openedAt: '2026-12-13T08:00:00.000Z', status: 'open', closedAt: null,
      }
      bridge.db.shiftSessions.push(amilShift)
    }

    await clickAction('logout')
    assertConfirmationOpen(role)
    assert.ok(bridge.session, `${role}: opening the dialog must not end the session`)
    if (amilShift) assert.equal(amilShift.status, 'open', 'Amil shift remains open until the user confirms logout')

    await clickAction('cancel-logout')
    assert.equal(bridge.session.userId, userId, `${role}: cancel keeps the signed-in account`)
    assert.equal(bridge.state.modal, null, `${role}: cancel closes the confirmation dialog`)
    if (amilShift) assert.equal(amilShift.status, 'open', 'cancelling logout must not close the Amil shift')

    await clickAction('logout')
    assertConfirmationOpen(role)
    await clickAction('confirm-logout')
    assert.equal(bridge.session, null, `${role}: confirmed logout ends the session`)
    assert.equal(bridge.state.page, 'landing', `${role}: confirmed logout returns to the existing landing flow`)
    if (amilShift) {
      assert.equal(amilShift.status, 'closed', 'confirmed logout closes the Amil shift')
      assert.equal(amilShift.closeReason, 'logout', 'the existing shift-close reason is preserved')
    }
  }

  // The separate Admin SiZisNur root actor uses the root-console action, not the tenant topbar action.
  const rootId = bridge.db.platformAdmins.find((item) => item.role === 'Admin SiZisNur')?.id
  assert.ok(rootId, 'the separate platform root account is seeded')
  bridge.login(rootId)
  assert.match(app.html(), /data-root-action="logout"/, 'root console exposes its own logout control')
  await clickRootAction('logout')
  assertConfirmationOpen('Admin SiZisNur root topbar')
  assert.equal(bridge.session.userId, rootId, 'root topbar confirmation does not immediately end the session')
  await clickAction('cancel-logout')
  assert.equal(bridge.session.userId, rootId, 'root can cancel the logout confirmation')

  // The second root logout entrypoint inside Prototype Settings uses the same shared dialog.
  bridge.state.platformTab = 'prototype-settings'
  bridge.render()
  assert.match(app.html(), /data-proto-action="logout"/, 'Prototype Settings exposes its root-session logout control')
  await clickProtoAction('logout')
  assertConfirmationOpen('Admin SiZisNur Prototype Settings')
  await clickAction('confirm-logout')
  assert.equal(bridge.session, null, 'root logout from Prototype Settings ends only after confirmation')

  // The restricted-tenant screen also exposes an explicit logout button and must use the confirmation.
  bridge.db.platformSettings.maintenanceMode = true
  bridge.login('US-ADM')
  bridge.render()
  assert.match(app.html(), /sn-maintenance-page[\s\S]*data-action="logout"/, 'tenant maintenance page exposes logout')
  await clickAction('logout')
  assertConfirmationOpen('restricted tenant access')
  assert.ok(bridge.session, 'restricted-screen confirmation must not immediately end the session')
  await clickAction('cancel-logout')
  assert.ok(bridge.session, 'restricted-screen cancellation retains the current session')
  bridge.db.platformSettings.maintenanceMode = false

  // Programmatic logout remains immediate for session expiry and access-control recovery.
  bridge.logout()
  assert.equal(bridge.session, null, 'programmatic logout retains its immediate behavior')
  assert.equal(bridge.state.modal, null, 'programmatic logout does not open a confirmation dialog')

  const appSource = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8')
  const platformSource = fs.readFileSync(path.join(root, 'js/platform-admin.js'), 'utf8')
  const settingsSource = fs.readFileSync(path.join(root, 'js/prototype-settings.js'), 'utf8')
  assert.match(appSource, /case'logout':requestLogout\(\);break;/, 'tenant logout controls must request confirmation')
  assert.match(platformSource, /case 'logout': A\.requestLogout\(\); break/, 'root console logout must request confirmation')
  assert.match(settingsSource, /case 'logout': A\.requestLogout\(\); break/, 'prototype settings logout must request confirmation')

  console.log('PASS — konfirmasi logout untuk tujuh role lembaga, Admin SiZisNur/root, dropdown akun, Pengaturan Prototype, layar akses terbatas, pembatalan, konfirmasi, dan logout programatik.')
})().catch((error) => { console.error(error); process.exitCode = 1 })
