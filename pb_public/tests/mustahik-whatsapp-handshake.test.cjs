const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'js/features/mustahik-whatsapp-handshake.js'), 'utf8')

function createHarness() {
  let sequence = 0
  let persisted = 0
  const user = { id: 'ADMIN-01', name: 'Admin Uji', role: 'Admin', tenantId: 'T-01' }
  const mustahik = { id: 'MS-01', tenantId: 'T-01', personId: 'P-01', registrationId: '2812260001', status: 'terverifikasi', cardIssuedAt: null }
  const person = { id: 'P-01', tenantId: 'T-01', name: 'Warga Uji', phone: '+6281234567890' }
  const database = { mustahiks: [mustahik], persons: [person], mustahikWaHandshakes: [], notifications: [], audit: [] }
  const state = { page: 'mustahik', mustahikWaToken: '' }
  const calls = { modals: [], toasts: [], audits: [], issued: [], navigations: [] }
  const A = {
    db: database,
    state,
    user: () => user,
    tenantId: () => 'T-01',
    id: (prefix) => `${prefix}-${++sequence}`,
    e: (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])),
    persist: () => { persisted += 1 },
    aud: (...args) => calls.audits.push(args),
    modal: (...args) => calls.modals.push(args),
    toast: (...args) => calls.toasts.push(args),
    render: () => {},
    set(name, fn) { if (name === 'render') this.render = fn },
  }
  const messageCenter = {
    channel: 'email', contactId: '',
    setChannel(channel) { this.channel = channel },
    contacts: () => [{ id: 'person:P-01', name: person.name, phone: person.phone, personIds: [person.id] }],
    setContact(id) { this.contactId = id },
  }
  const router = { navigate: (page, options) => calls.navigations.push({ page, options }) }
  const window = {
    __SiZisNurBridge: A,
    __SIZISNUR_MESSAGE_CENTER: messageCenter,
    __SIZISNUR_ROUTER: router,
    __SIZISNUR_MUSTAHIK_CARDS: {
      issue(item, recipient) {
        calls.issued.push({ mustahikId: item.id, personId: recipient.id })
        item.cardIssuedAt = new Date().toISOString()
        const jobs = [
          { tenantId: item.tenantId, personId: recipient.id, eventType: 'mustahik_card', sourceRef: item.id, channel: 'email', status: 'menunggu' },
          { tenantId: item.tenantId, personId: recipient.id, eventType: 'mustahik_card', sourceRef: item.id, channel: 'whatsapp', status: 'terjadwal', scheduledAt: new Date(Date.now() + 1800000).toISOString() },
        ]
        database.notifications.push(...jobs)
        return jobs
      },
    },
    crypto: crypto.webcrypto,
  }
  const listeners = {}
  const document = {
    addEventListener(type, callback) { (listeners[type] ||= []).push(callback) },
    getElementById() { return { innerHTML: '' } },
  }
  const context = { window, document, Date, Math, String, Number, Boolean, Array, Object, Set, Map, Promise, Error, Uint8Array, navigator: { clipboard: null }, console }
  vm.createContext(context)
  vm.runInContext(source, context, { filename: 'mustahik-whatsapp-handshake.js', timeout: 5000 })
  return { api: window.__SIZISNUR_MUSTAHIK_WA, A, database, state, mustahik, person, calls, messageCenter, listeners, persisted: () => persisted, window }
}

test('Mustahik WA uses START, explicit YA consent, separate Admin code, and scheduled outbound after two-factor completion', () => {
  const h = createHarness()
  const session = h.api.start('MS-01')
  assert.equal(session.status, 'waiting-start')
  assert.equal(session.adminCode, null, 'the Admin factor is not generated before the recipient consents')
  assert.equal(h.database.notifications.length, 0, 'creating the session sends no outbound notification')
  assert.match(h.calls.modals[0][1], /Tidak ada pesan WhatsApp outbound/)
  assert.match(h.calls.modals[0][1], /setelah penerima memberikan persetujuan YA/)

  assert.throws(() => h.api.handleUserReply(session.id, 'START', { phone: '081200000000', name: 'Orang Lain' }), /Nomor pengirim tidak cocok/)
  h.api.handleUserReply(session.id, 'Halo', { phone: h.person.phone, name: h.person.name })
  assert.equal(session.status, 'waiting-start', 'unrecognized message does not start the session')
  h.api.handleUserReply(session.id, 'START', { phone: h.person.phone, name: h.person.name })
  assert.equal(session.status, 'waiting-consent')
  assert.ok(session.initialOptInAt)
  assert.match(session.systemMessages.at(-1).body, /Balas YA untuk melanjutkan atau TIDAK untuk menolak/)
  h.api.handleUserReply(session.id, 'YA', { phone: h.person.phone, name: h.person.name })
  assert.equal(session.status, 'waiting-code')
  assert.ok(session.consentAt)
  assert.match(session.adminCode, /^\d{6}$/)
  assert.ok(session.codeExpiresAt)
  assert.equal(session.systemMessages.at(-1).body.includes(session.adminCode), false, 'Admin code is not placed in the WhatsApp conversation')
  assert.ok(session.systemMessages.at(-1).linkToken)
  assert.equal(h.person.mustahikCardWhatsappConsentAt, undefined, 'card-specific consent is not promoted into a deliverable job before second-factor completion')

  assert.throws(() => h.api.confirm(session.linkToken, '000000'), /Kode Admin tidak cocok/)
  assert.equal(session.attempts, 1)
  const token = session.linkToken
  const code = session.adminCode
  h.api.confirm(token, code)
  assert.equal(session.status, 'verified')
  assert.equal(session.adminCode, null)
  assert.equal(session.linkToken, null, 'one-time confirmation token is invalidated')
  assert.ok(session.linkTokenUsedAt)
  assert.equal(h.person.mustahikCardWhatsappConsentAt, session.consentAt)
  assert.equal(h.person.mustahikCardWhatsappConsentRevokedAt, undefined)
  assert.deepEqual(h.calls.issued, [{ mustahikId: 'MS-01', personId: 'P-01' }])
  assert.equal(session.cardQueueStatus, 'terjadwal')
  assert.ok(session.cardScheduledAt)
  assert.match(session.systemMessages.at(-1).body, /belum merupakan konfirmasi pengiriman GOWA/)
  assert.deepEqual(h.calls.navigations.at(-1), { page: 'message-center', options: undefined })
  assert.throws(() => h.api.confirm(token, code), /sudah tidak aktif|telah digunakan/)
  assert.ok(h.persisted() >= 4)
})

test('Mustahik WA TIDAK declines the card channel without issuing a card', () => {
  const h = createHarness()
  const session = h.api.start('MS-01')
  h.api.handleUserReply(session.id, 'START', { phone: h.person.phone, name: h.person.name })
  h.api.handleUserReply(session.id, 'TIDAK', { phone: h.person.phone, name: h.person.name })
  assert.equal(session.status, 'declined')
  assert.equal(session.adminCode, null)
  assert.equal(session.linkToken, null)
  assert.equal(h.database.notifications.length, 0)
  assert.equal(h.calls.issued.length, 0)
  assert.match(session.systemMessages.at(-1).body, /ditolak/)
})

test('Mustahik WA handshake locks after five incorrect Admin codes and expires the one-time token', () => {
  const h = createHarness()
  const session = h.api.start('MS-01')
  h.api.handleUserReply(session.id, 'START', { phone: h.person.phone, name: h.person.name })
  h.api.handleUserReply(session.id, 'YA', { phone: h.person.phone, name: h.person.name })
  const token = session.linkToken
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.throws(() => h.api.confirm(token, '000000'), /Kode Admin tidak cocok|Sesi handshake dikunci/)
  }
  assert.equal(session.status, 'locked')
  assert.equal(session.linkToken, null)
  assert.equal(session.adminCode, null)
  assert.equal(h.calls.issued.length, 0)
})


test('Mustahik can revoke card WhatsApp consent with STOP after verification and cancel a scheduled job', () => {
  const h = createHarness()
  const session = h.api.start('MS-01')
  h.api.handleUserReply(session.id, 'START', { phone: h.person.phone, name: h.person.name })
  h.api.handleUserReply(session.id, 'YA', { phone: h.person.phone, name: h.person.name })
  h.api.confirm(session.linkToken, session.adminCode)

  const emailJob = h.database.notifications.find((item) => item.channel === 'email')
  const whatsappJob = h.database.notifications.find((item) => item.channel === 'whatsapp')
  assert.equal(whatsappJob.status, 'terjadwal')
  assert.equal(emailJob.status, 'menunggu')

  h.api.handleUserReply(session.id, 'STOP', { phone: h.person.phone, name: h.person.name })
  assert.ok(session.consentRevokedAt)
  assert.ok(h.person.mustahikCardWhatsappConsentRevokedAt)
  assert.equal(session.deliveryStatus, 'consent-revoked-cancelled')
  assert.equal(whatsappJob.status, 'dibatalkan', 'pending WhatsApp card job is cancelled before schedule processing')
  assert.equal(emailJob.status, 'menunggu', 'WhatsApp opt-out does not cancel the independent Email channel')
  assert.match(session.systemMessages.at(-1).body, /antrean.*dibatalkan/i)
  assert.throws(() => h.api.handleUserReply(session.id, 'STOP', { phone: h.person.phone, name: h.person.name }), /sudah dicabut/)
})
