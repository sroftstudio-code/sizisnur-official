const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'js/features/notification-center.js'), 'utf8')

function createHarness({ now = '2026-12-18T01:00:00.000Z', consent = false } = {}) {
  let sequence = 0
  let persisted = 0
  const listeners = {}
  const database = {
    tenants: [{ id: 'TN-01', name: 'Masjid Contoh', phone: '021-5550101', email: 'layanan@masjid-contoh.test', address: 'Jl. Contoh No. 1, Jakarta' }],
    users: [{ id: 'US-ADM', tenantId: 'TN-01', role: 'Admin', active: true }],
    persons: [{ id: 'PS-01', tenantId: 'TN-01', name: 'Muzakki Uji', email: 'muzakki@example.test', phone: '628123456789', ...(consent ? { whatsappTransactionalConsentAt: now } : {}) }],
    muzakki: [{ id: 'MZ-01', tenantId: 'TN-01', personId: 'PS-01', active: true }],
    muzakkiMemberships: [],
    accounts: [],
    notifications: [],
    notificationCampaigns: [],
    notificationQueueState: {},
    transactions: [],
    periods: [{ id: 'PR-RAMADAN', tenantId: 'TN-01', name: 'Ramadhan Uji', isRamadan: true, status: 'aktif' }],
    rules: [{ tenantId: 'TN-01', hijriDayOffset: 0 }],
  }
  const NativeDate = Date
  let currentMillis = new NativeDate(now).getTime()
  class MockDate extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [currentMillis])) }
    static now() { return currentMillis }
  }
  const A = {
    get db() { return database },
    user: () => database.users[0],
    tenantId: () => 'TN-01',
    activePeriod: () => database.periods[0],
    scoped: (collection) => database[collection].filter((item) => item.tenantId === 'TN-01'),
    person: (id) => database.persons.find((item) => item.id === id) || null,
    displayName: (person, fallback = '—') => person?.name || fallback,
    id: (prefix) => `${prefix}-${++sequence}`,
    now: () => new NativeDate(currentMillis).toISOString(),
    today: () => new NativeDate(currentMillis).toISOString().slice(0, 10),
    e: (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])),
    persist: () => { persisted += 1 },
    aud: () => {},
    toast: () => {},
    render: () => {},
    state: { modal: null },
    modal: (title, body) => { A.state.modal = { title, body } },
    boxhead: (title, description, action) => `<header><h1>${title}</h1><p>${description}</p>${action || ''}</header>`,
    stat: (label, value, detail) => `<article>${label}:${value}:${detail}</article>`,
    table: (headers, rows, empty) => `<table><thead>${headers.join('|')}</thead><tbody>${rows.length ? rows.map((row) => row.join('|')).join('') : empty}</tbody></table>`,
  }
  const windowListeners = {}
  const window = {
    __SiZisNurBridge: A,
    __SIZISNUR_TRANSACTION_QR_TOKEN: (transaction) => `SIZISNUR|${transaction.tenantId}|${transaction.id}|${transaction.serial}`,
    __SIZISNUR_RECEIPT_MARKUP: (transaction) => `<div class=\"receipt-qr\"><svg data-token=\"SIZISNUR|${transaction.tenantId}|${transaction.id}|${transaction.serial}\"></svg></div>`,
    addEventListener(type, listener) { (windowListeners[type] ||= []).push(listener) },
    setInterval() { return 1 },
  }
  const document = {
    visibilityState: 'visible',
    addEventListener(type, listener) { (listeners[type] ||= []).push(listener) },
  }
  const context = { window, document, Intl, Date: MockDate, Math, JSON, Set, Object, Array, Number, String, Error, Promise }
  vm.createContext(context)
  vm.runInContext(source, context, { timeout: 5000 })
  return { A, api: window.__SIZISNUR_NOTIFICATION_CENTER, database, window, listeners, windowListeners, persisted: () => persisted, advance: (milliseconds) => { currentMillis += milliseconds } }
}

function seedPaidTransaction(database, id) {
  const transaction = {
    id, tenantId: 'TN-01', personId: 'PS-01', serial: `SR-${id}`,
    status: 'paid', createdAt: '2026-12-18T00:55:00.000Z',
    lines: [{ category: 'Zakat', type: 'uang', value: 125000 }],
  }
  database.transactions.push(transaction)
  return transaction
}

test('event-driven notifications create separate email and WhatsApp jobs with a contextual footer', () => {
  const { api, database } = createHarness({ consent: true })
  seedPaidTransaction(database, 'TR-001')
  const jobs = api.enqueue({
    tenantId: 'TN-01', personId: 'PS-01', type: 'transaction_receipt', sourceRef: 'TR-001',
    subject: 'Struk transaksi {{transactionSerial}}',
    metadata: { transactionStatus: 'PAID', moneyTotal: 'Rp125.000', riceTotal: '0 kg' },
  })
  assert.equal(jobs.length, 2)
  assert.deepEqual(Array.from(jobs, (item) => item.channel).sort(), ['email', 'whatsapp'])
  assert.ok(jobs.every((item) => item.status === 'menunggu'))
  const wa = jobs.find((item) => item.channel === 'whatsapp')
  const email = jobs.find((item) => item.channel === 'email')
  assert.match(wa.message, /Simpan nomor layanan SiZisNur/)
  assert.match(email.message, /Total uang: Rp125\.000/)
  assert.match(email.message, /Telepon layanan: 021-5550101/)
  assert.match(email.subject, /SR-TR-001/)
  assert.equal(jobs.every((item) => item.attachments.length === 1), true, 'Email and WhatsApp jobs carry the same receipt attachment')
  assert.equal(jobs.every((item) => item.receiptAttachment.includesVerificationQr === true), true)
  assert.equal(jobs.every((item) => item.receiptAttachment.token === `SIZISNUR|TN-01|TR-001|SR-TR-001`), true, 'attachment QR uses the transaction verification token')
  assert.deepEqual(Array.from(email.receiptAttachment.downloadFormats), ['image/png', 'application/pdf'])
  assert.match(email.attachments[0].previewMarkup, /receipt-qr[\s\S]*<svg/)
  assert.equal(database.notifications.length, 2)
  const cardJobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'muzakki_card', sourceRef: 'CARD-PREVIEW', message: 'Kartu telah diterbitkan.', metadata: { attachmentLabel: 'Kartu Muzakki digital', referenceLabel: 'KZM-01', cardImageMarkup: '<article class=\"muzakki-id-card-qr\">QR</article>' } })
  assert.ok(cardJobs.every((item) => item.cardImageMarkup.includes('muzakki-id-card-qr')))
})


test('tenant-specific dynamic templates resolve recipient, transaction and service placeholders per channel', () => {
  const { api, database } = createHarness({ consent: true })
  database.tenants[0].notificationTemplates = {
    fitrah_reminder: {
      subject: 'Pengingat {{recipientName}} · {{tenantName}}',
      body: 'Halo {{recipientName}}, periode {{periodName}} dari {{tenantName}}.',
      footer: 'Layanan {{servicePhone}} · {{serviceEmail}} · {{serviceAddress}}',
      whatsapp: { footer: 'Chat layanan {{servicePhone}} untuk {{recipientName}}.' },
    },
  }
  const jobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'fitrah_reminder', sourceRef: 'FITRAH-TEMPLATE', metadata: { periodName: 'Ramadhan 1448 H' } })
  const email = jobs.find((item) => item.channel === 'email')
  const whatsapp = jobs.find((item) => item.channel === 'whatsapp')
  assert.match(email.subject, /Muzakki Uji · Masjid Contoh/)
  assert.match(email.message, /Halo Muzakki Uji, periode Ramadhan 1448 H dari Masjid Contoh/)
  assert.match(email.message, /Layanan 021-5550101 · layanan@masjid-contoh.test/)
  assert.match(whatsapp.message, /Chat layanan 021-5550101 untuk Muzakki Uji/)
  assert.doesNotMatch(email.message + whatsapp.message, /\{\{[a-zA-Z]/)
})

test('transaction receipt notification fails closed when transaction is unpaid or QR renderer is unavailable', () => {
  const { api, database, window } = createHarness({ consent: true })
  seedPaidTransaction(database, 'TR-UNPAID').status = 'pending'
  assert.deepEqual(Array.from(api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'transaction_receipt', sourceRef: 'TR-UNPAID' })), [])
  seedPaidTransaction(database, 'TR-NO-QR')
  window.__SIZISNUR_RECEIPT_MARKUP = () => '<div>struk tanpa QR</div>'
  assert.deepEqual(Array.from(api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'transaction_receipt', sourceRef: 'TR-NO-QR' })), [])
  assert.equal(database.notifications.length, 0, 'the system must not create a text-only transaction receipt message')
})

test('WhatsApp job waits for explicit notification consent and OTP is not a supported notification type', () => {
  const { api, database } = createHarness({ consent: false })
  const jobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'muzakki_card', sourceRef: 'MZ-01', message: 'Kartu diterbitkan.' })
  assert.equal(jobs.length, 2)
  assert.equal(jobs.find((item) => item.channel === 'whatsapp').status, 'menunggu-persetujuan')
  assert.equal(api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'otp', sourceRef: 'OTP-01', message: 'Rahasia' }).length, 0)
  assert.equal(database.notifications.length, 2)
})

test('Mustahik card requires card-specific WhatsApp consent even when general transactional consent exists', () => {
  const { api, database } = createHarness({ consent: true })
  const jobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'mustahik_card', sourceRef: 'MST-CARD-01', message: 'Kartu Mustahik tersedia.' })
  const whatsapp = jobs.find((item) => item.channel === 'whatsapp')
  assert.equal(whatsapp.status, 'menunggu-persetujuan')
  assert.equal(whatsapp.consent, false)
  assert.match(whatsapp.deliveryNote, /persetujuan WhatsApp khusus/)

  database.persons[0].mustahikCardWhatsappConsentAt = '2026-12-18T01:05:00.000Z'
  api.reconcileConsentQueues('TN-01')
  assert.equal(whatsapp.consent, true)
  assert.ok(['menunggu', 'terjadwal'].includes(whatsapp.status))

  database.persons[0].mustahikCardWhatsappConsentRevokedAt = '2026-12-18T01:10:00.000Z'
  api.reconcileConsentQueues('TN-01')
  assert.equal(whatsapp.status, 'menunggu-persetujuan')
  assert.equal(whatsapp.consent, false)
})

test('explicit Email-only card issuance does not create a WhatsApp job', () => {
  const { api, database } = createHarness({ consent: true })
  const jobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'mustahik_card', sourceRef: 'MST-EMAIL-ONLY', channels: ['email'], message: 'Kartu tersedia melalui Email.' })
  assert.equal(jobs.length, 1)
  assert.equal(jobs[0].channel, 'email')
  assert.equal(database.notifications.some((item) => item.channel === 'whatsapp'), false)
})

test('scheduled WhatsApp jobs become local simulation messages only when their consented time is due', () => {
  const { api, database, advance } = createHarness({ consent: true })
  seedPaidTransaction(database, 'TR-DUE')
  const jobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'transaction_receipt', sourceRef: 'TR-DUE' })
  const whatsapp = jobs.find((item) => item.channel === 'whatsapp')
  database.persons.push({ id: 'PS-02', tenantId: 'TN-01', name: 'Penerima Kedua', email: 'kedua@example.test', phone: '628222222222', whatsappTransactionalConsent: true })
  database.muzakki.push({ id: 'MZ-02', tenantId: 'TN-01', personId: 'PS-02', active: true })
  const secondJobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-02', type: 'muzakki_card', sourceRef: 'CARD-DUE-2', message: 'Kartu terbit.' })
  const secondWa = secondJobs.find((item) => item.channel === 'whatsapp')
  whatsapp.scheduledAt = '2026-12-18T00:59:00.000Z'
  assert.equal(api.processScheduledWhatsApp(), true)
  assert.equal(whatsapp.status, 'simulasi-terkirim')
  assert.equal(secondWa.status, 'terjadwal')
  assert.match(whatsapp.deliveryNote, /batch 1/)
  assert.match(whatsapp.deliveryNote, /bukan konfirmasi provider/)
  assert.equal(api.processScheduledWhatsApp(), false, 'global throttle must prevent a second job in the same 60-second window')
  advance(60 * 1000)
  assert.equal(api.processScheduledWhatsApp(), true, 'the next due job is processed after the fixed global interval')
  assert.equal(secondWa.status, 'simulasi-terkirim')
  assert.equal(database.notifications.filter((item) => item.channel === 'whatsapp').length, 2)
})

test('pending WhatsApp jobs follow explicit tenant membership consent changes', () => {
  const { api, database } = createHarness({ consent: false })
  const jobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'muzakki_card', sourceRef: 'CARD-CONSENT', message: 'Kartu diterbitkan.' })
  seedPaidTransaction(database, 'TR-CONSENT')
  const followUpJobs = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'transaction_receipt', sourceRef: 'TR-CONSENT' })
  const whatsapp = jobs.find((item) => item.channel === 'whatsapp')
  const followUpWhatsApp = followUpJobs.find((item) => item.channel === 'whatsapp')
  const membership = { id: 'MBR-01', tenantId: 'TN-01', personId: 'PS-01', userId: 'US-MZ-01', whatsappTransactionalConsent: false }
  database.muzakkiMemberships.push(membership)
  assert.equal(whatsapp.status, 'menunggu-persetujuan')

  membership.whatsappTransactionalConsent = true
  membership.whatsappTransactionalConsentAt = '2026-12-18T01:05:00.000Z'
  api.reconcileConsentQueues('TN-01')
  assert.equal(whatsapp.status, 'menunggu')
  assert.equal(whatsapp.consent, true)
  assert.ok(whatsapp.scheduledAt)
  assert.equal(followUpWhatsApp.status, 'terjadwal')
  assert.equal(new Date(followUpWhatsApp.scheduledAt).getTime() - new Date(whatsapp.scheduledAt).getTime(), 30 * 60 * 1000, 're-consent rescheduling should preserve the per-recipient gap')

  membership.whatsappTransactionalConsent = false
  delete membership.whatsappTransactionalConsentAt
  membership.whatsappTransactionalConsentRevokedAt = '2026-12-18T01:10:00.000Z'
  api.reconcileConsentQueues('TN-01')
  assert.equal(whatsapp.status, 'menunggu-persetujuan')
  assert.equal(whatsapp.consent, false)
  assert.equal(whatsapp.scheduledAt, null)
})

test('admin verification monitor previews Email OTP and WhatsApp Reverse OTP templates without exposing secrets', () => {
  const { api, database, A } = createHarness()
  database.authOtpChallenges = [{
    id: 'OTP-01', tenantId: 'TN-01', userId: 'US-ADM', purpose: 'account-verification',
    channel: 'email', destination: 'private.user@example.test', code: '123456',
    status: 'active', createdAt: '2026-12-18T01:00:00.000Z',
  }, {
    id: 'OTP-02', tenantId: 'TN-01', userId: 'US-ADM', purpose: 'account-recovery',
    channel: 'whatsapp', destination: '628123456789', reverseCode: '654321', verificationMode: 'reverse-otp-oob-simulation',
    status: 'verified', createdAt: '2026-12-18T01:01:00.000Z',
  }]
  const html = api.renderPage()
  assert.match(html, /Status verifikasi akun \(Email OTP \/ WhatsApp Reverse OTP\)/)
  assert.match(html, /Preview aman/)
  assert.doesNotMatch(html, /123456|654321|magic-secret-token|private\.user@example\.test|628123456789/)
  api.previewVerification('OTP-01')
  assert.match(A.state.modal.body, /KODE OTP DISEMBUNYIKAN/)
  assert.doesNotMatch(A.state.modal.body, /123456|private\.user@example\.test/)
  api.previewVerification('OTP-02')
  assert.match(A.state.modal.body, /KODE REVERSE OTP DISEMBUNYIKAN/)
  assert.doesNotMatch(A.state.modal.body, /654321|magic-secret-token|628123456789/)
})

test('WhatsApp schedule enforces a fixed 30-minute recipient gap and 50-message daily ceiling', () => {
  const { api, database } = createHarness({ consent: true })
  const first = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'muzakki_card', sourceRef: 'CARD-1', message: 'Kartu.' })
  const firstWa = first.find((item) => item.channel === 'whatsapp')
  assert.equal(new Date(firstWa.scheduledAt).toISOString(), new Date(firstWa.createdAt).toISOString())

  seedPaidTransaction(database, 'TR-2')
  const second = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'transaction_receipt', sourceRef: 'TR-2' })
  const secondWa = second.find((item) => item.channel === 'whatsapp')
  assert.equal(new Date(secondWa.scheduledAt).getTime() - new Date(firstWa.scheduledAt).getTime(), 30 * 60 * 1000)
  assert.equal(secondWa.status, 'terjadwal', 'future WhatsApp jobs should be identified as scheduled, not immediately waiting to send')

  const third = api.enqueue({ tenantId: 'TN-01', personId: 'PS-01', type: 'fitrah_reminder', sourceRef: 'FITRAH-3', message: 'Pengingat.' })
  const thirdWa = third.find((item) => item.channel === 'whatsapp')
  assert.equal(new Date(thirdWa.scheduledAt).getTime() - new Date(secondWa.scheduledAt).getTime(), 30 * 60 * 1000)

  // Reserve the remaining slots on the same Jakarta calendar day.
  for (let index = 0; index < 47; index += 1) {
    database.notifications.push({
      id: `NT-SEED-${index}`, tenantId: 'TN-01', personId: `PS-${index + 2}`, channel: 'whatsapp',
      status: 'menunggu', scheduledAt: '2026-12-18T02:00:00.000Z',
    })
  }
  const capped = api.scheduleWhatsApp('TN-01', 'PS-01', '2026-12-18T03:00:00.000Z')
  assert.ok(capped.startsWith('2026-12-19T01:00:00.000Z'), `expected next day at 08:00 Jakarta, got ${capped}`)
})

test('annual Ramadan reminder is idempotent for one tenant and active period', () => {
  const { api, database } = createHarness({ consent: true })
  const first = api.triggerAnnualReminder('manual')
  const second = api.triggerAnnualReminder('manual')
  assert.equal(first.created, true)
  assert.equal(second.created, false)
  assert.equal(database.notificationCampaigns.length, 1)
  assert.equal(database.notificationCampaigns[0].recipientCount, 1)
  assert.equal(database.notifications.length, 2)
})

test('automatic Ramadan reminder triggers on 15 Hijri Ramadan and is one-time', () => {
  const { api, database } = createHarness({ now: '2027-02-22T00:00:00.000Z', consent: true })
  const hijri = api.hijriDateForTenant('TN-01')
  assert.equal(hijri.day, 15)
  assert.equal(hijri.month, 9)
  assert.equal(hijri.year, 1448)
  assert.equal(api.runAutomaticReminderCheck(), true)
  assert.equal(database.notificationCampaigns.length, 1)
  assert.equal(database.notificationCampaigns[0].triggerMode, 'automatic')
  assert.equal(database.notificationCampaigns[0].triggeredBy, 'SYSTEM')
  assert.equal(api.runAutomaticReminderCheck(), false, 'a campaign already created for the current Ramadan period must not be duplicated')
  assert.equal(database.notificationCampaigns.length, 1)
})

test('cleanup removes sent/cancelled after 24 hours and failed after seven days, retaining pending/sending', () => {
  const { api, database } = createHarness({ now: '2026-12-18T01:00:00.000Z' })
  database.notifications.push(
    { id: 'sent-old', tenantId: 'TN-01', status: 'terkirim', sentAt: '2026-12-17T00:00:00.000Z' },
    { id: 'cancel-old', tenantId: 'TN-01', status: 'dibatalkan', cancelledAt: '2026-12-17T00:00:00.000Z' },
    { id: 'failed-old', tenantId: 'TN-01', status: 'gagal', failedAt: '2026-12-10T00:00:00.000Z' },
    { id: 'pending-old', tenantId: 'TN-01', status: 'menunggu', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'sending-old', tenantId: 'TN-01', status: 'sedang-mengirim', createdAt: '2026-01-01T00:00:00.000Z' },
  )
  api.cleanupExpiredNotifications()
  assert.deepEqual(Array.from(database.notifications, (item) => item.id), ['pending-old', 'sending-old'])
})

test('monitoring page has no manual-send action and exposes Ramadan campaign monitoring', () => {
  const { api } = createHarness()
  const html = api.renderPage()
  assert.match(html, /Pusat Notifikasi Otomatis/)
  assert.match(html, /Jalankan pengingat fitrah/)
  assert.match(html, /Preview/)
  assert.doesNotMatch(html, /Tambah notifikasi demo|Kirim notifikasi manual/)
  const revision = fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')
  assert.match(revision, /notifications: \['Admin'\]/, 'the monitor must be Admin-only')
  assert.doesNotMatch(revision, /notifications: \['Admin', 'Amil'\]/, 'Amil must not receive the Admin notification monitor')
})

test('Admin monitor reflects user inbox read state and replies from the shared notification record', () => {
  const { api, database } = createHarness({ consent: true })
  seedPaidTransaction(database, 'TR-INBOX-01')
  const [job] = api.enqueue({
    tenantId: 'TN-01', personId: 'PS-01', type: 'transaction_receipt', sourceRef: 'TR-INBOX-01',
    subject: 'Struk transaksi {{transactionSerial}}',
  }).filter((item) => item.channel === 'email')
  job.simulation.readAt = '2026-12-18T01:05:00.000Z'
  job.simulation.replies.push({ id: 'MR-01', senderName: 'Muzakki Uji', body: 'Struk sudah diterima.', sentAt: '2026-12-18T01:06:00.000Z' })
  const html = api.renderPage()
  assert.match(html, /Inbox demo: Dibaca · 1 balasan/)
  assert.match(html, /Struk transaksi SR-TR-INBOX-01/)
})
