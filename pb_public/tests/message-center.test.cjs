const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'js/features/message-center.js'), 'utf8')

function createHarness({ users, notifications = [], challenges = [], now = Date.now() } = {}) {
  let sequence = 0
  let persisted = 0
  const listeners = {}
  const database = {
    users: users || [
      { id: 'U-01', name: 'Muzakki Uji', email: 'muzakki@example.test', phone: '+6281234567890', role: 'Muzakki', active: true, tenantId: 'T-01' },
      { id: 'U-02', name: 'Tidak Menerima Pesan', email: 'empty@example.test', phone: '+6281111111111', role: 'Muzakki', active: true, tenantId: 'T-01' },
    ],
    platformAdmins: [], persons: [], muzakkiMemberships: [],
    notifications, authOtpChallenges: challenges,
  }
  const state = { page: 'message-center', authFlow: null }
  const A = {
    get db() { return database },
    state,
    THEMEKEY: 'theme',
    displayName: (item, fallback = '—') => item?.name || fallback,
    e: (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])),
    id: (prefix) => `${prefix}-${++sequence}`,
    persist: () => { persisted += 1 },
    toast: () => {},
    render: () => {},
    set(name, fn) { if (name === 'render') this.render = fn },
  }
  const window = {
    __SiZisNurBridge: A,
    localStorage: { getItem: () => 'light' },
    __SIZISNUR_ROUTER: null,
  }
  const document = {
    body: { classList: { toggle() {} } },
    addEventListener(type, callback) { (listeners[type] ||= []).push(callback) },
    getElementById(id) { return id === 'app' ? { innerHTML: '' } : { innerHTML: '' } },
  }
  const context = { window, document, Date, Math, String, Number, Boolean, Array, Object, Map, Set, Promise, Error, Intl }
  vm.createContext(context)
  vm.runInContext(source, context, { filename: 'message-center.js', timeout: 5000 })
  return { api: window.__SIZISNUR_MESSAGE_CENTER, A, database, state, listeners, window, persisted: () => persisted }
}

test('contact picker only includes actual notification or verification recipients', () => {
  const job = { id: 'N-01', accountId: 'U-01', channel: 'email', destination: 'muzakki@example.test', status: 'menunggu', subject: 'Struk zakat', message: 'Terima kasih.' }
  const harness = createHarness({ notifications: [job] })
  const contacts = harness.api.contacts()
  assert.equal(contacts.length, 1)
  assert.equal(contacts[0].id, 'user:U-01')
  assert.equal(contacts[0].name, 'Muzakki Uji')
})

test('notification inbox read state and user replies sync on the same notification record', () => {
  const job = { id: 'N-01', accountId: 'U-01', channel: 'email', destination: 'muzakki@example.test', tenantId: 'T-01', status: 'menunggu', subject: 'Struk zakat', message: 'Transaksi berhasil.', simulation: { inboxMode: 'available', replies: [] } }
  const harness = createHarness({ notifications: [job] })
  const contact = harness.api.contacts()[0]
  harness.api.setContact(contact.id)
  const message = harness.api.getMessages(contact, 'email').find((item) => item.id === 'notification:N-01')
  assert.ok(message)
  harness.api.renderPage()
  assert.ok(job.simulation.readAt, 'opening inbox marks the notification as read')
  const reply = harness.api.sendReply(message.id, 'Terima kasih, struk sudah diterima.')
  assert.equal(reply.direction, 'user-to-system')
  assert.equal(job.simulation.replies.length, 1)
  assert.equal(job.simulation.replies[0].body, 'Terima kasih, struk sudah diterima.')
  assert.equal(job.status, 'menunggu', 'inbox interaction does not mark provider delivery as sent')
  assert.equal(harness.persisted() >= 2, true)
})

test('WhatsApp job awaiting transactional consent is visible as blocked and cannot receive a reply', () => {
  const job = { id: 'N-WA', accountId: 'U-01', channel: 'whatsapp', destination: '+6281234567890', tenantId: 'T-01', status: 'menunggu-persetujuan', consent: false, subject: 'Kartu Muzakki', message: 'Kartu tersedia.', simulation: { inboxMode: 'blocked-consent', replies: [] } }
  const harness = createHarness({ notifications: [job] })
  const contact = harness.api.contacts()[0]
  harness.api.setChannel('whatsapp')
  harness.api.setContact(contact.id)
  const message = harness.api.getMessages(contact, 'whatsapp').find((item) => item.id === 'notification:N-WA')
  assert.equal(message.inboxMode, 'blocked-consent')
  assert.throws(() => harness.api.sendReply(message.id, 'Sudah diterima.'), /persetujuan/)
  assert.equal(job.simulation.replies.length, 0)
  assert.equal(job.status, 'menunggu-persetujuan')
})

test('Email OTP accepts the user-entered code through the original verification callback', async () => {
  const harness = createHarness()
  const calls = []
  const messageId = harness.api.recordVerificationMessage({
    channel: 'email', destination: 'muzakki@example.test', challengeId: 'CH-EMAIL', code: '123456',
    onVerify: async ({ code }) => { calls.push(code); if (code !== '123456') throw new Error('OTP salah') },
  })
  harness.api.setChannel('email')
  const message = harness.api.getMessages(harness.api.contacts()[0], 'email').find((item) => item.id === `transient:${messageId}`)
  assert.ok(message)
  assert.match(harness.api.renderPage(), /Masukkan kode OTP untuk diverifikasi/)
  await assert.rejects(harness.api.actOnVerification(message.id, 'verify-email', { code: '12' }), /enam digit/)
  await assert.rejects(harness.api.actOnVerification(message.id, 'verify-email', { code: '654321' }), /OTP salah/)
  await harness.api.actOnVerification(message.id, 'verify-email', { code: '123456' })
  assert.deepEqual(calls, ['654321', '123456'])
  assert.ok(harness.api.getMessages(harness.api.contacts()[0], 'email').find((item) => item.id === `transient:${messageId}`).transient.verifiedAt)
})

test('WhatsApp Reverse OTP is received as a user message and validated against the sender contact', async () => {
  const challenge = {
    id: 'CH-WA-REVERSE', userId: 'U-01', tenantId: 'T-01', channel: 'whatsapp',
    destination: '+6281234567890', purpose: 'login', verificationMode: 'reverse-otp-oob-simulation',
    status: 'active', createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 300000).toISOString(),
    reverseCode: '654321', attempts: 0, maxAttempts: 5,
  }
  const harness = createHarness({ challenges: [challenge] })
  const calls = []
  harness.window.__SIZISNUR_AUTH = {
    async completeOtpFlow(input) { calls.push(input); if (input.reverseOtp !== challenge.reverseCode) throw new Error('Kode reverse OTP tidak sesuai') },
  }
  harness.state.authFlow = { challengeIds: [challenge.id] }
  harness.api.setChannel('whatsapp')
  const contact = harness.api.contacts().find((item) => item.id === 'user:U-01')
  harness.api.setContact(contact.id)
  const message = harness.api.getMessages(contact, 'whatsapp').find((item) => item.id === `challenge:${challenge.id}`)
  assert.ok(message?.reverseOtp)
  assert.equal(message.code, '', 'the six-digit secret is not exposed in the inbox')
  assert.match(message.body, /Kirim kode dari halaman verifikasi akun/)
  await assert.rejects(harness.api.actOnVerification(message.id, 'verify-whatsapp', { code: '000000' }), /Kode reverse OTP tidak sesuai/)
  await harness.api.actOnVerification(message.id, 'verify-whatsapp', { code: '654321' })
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ reverseOtp: '000000', senderDestination: contact.phone }, { reverseOtp: '654321', senderDestination: contact.phone }])
  assert.equal(challenge.mailboxReplies.length, 1)
  assert.equal(challenge.mailboxReplies[0].body, '654321')
  assert.match(challenge.mailboxSystemReplies[0].body, /Verifikasi akun berhasil/)
})

test('legacy WhatsApp Magic Link adapter requires explicit confirmation and is not used by new Reverse OTP flow', async () => {
  const harness = createHarness()
  const calls = []
  const messageId = harness.api.recordVerificationMessage({
    channel: 'whatsapp', destination: '+6281234567890', challengeId: 'CH-WA',
    magicLink: 'https://demo.example.test/konfirmasi-whatsapp', token: 'one-time-token',
    onConfirm: async ({ token, method }) => { calls.push({ token, method }) },
  })
  harness.api.setChannel('whatsapp')
  const contact = harness.api.contacts()[0]
  harness.api.setContact(contact.id)
  const message = harness.api.getMessages(contact, 'whatsapp').find((item) => item.id === `transient:${messageId}`)
  const opened = await harness.api.actOnVerification(message.id, 'open-whatsapp')
  assert.equal(opened, 'confirmation-ready')
  assert.equal(calls.length, 0, 'opening the link must not consume the token')
  await harness.api.actOnVerification(message.id, 'confirm-whatsapp')
  assert.deepEqual(calls, [{ token: 'one-time-token', method: 'POST' }])
})

test('verification replies are stored on the challenge record used by Admin preview', () => {
  const challenge = { id: 'CH-01', userId: 'U-01', tenantId: 'T-01', channel: 'email', destination: 'muzakki@example.test', purpose: 'login', status: 'active', createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 300000).toISOString(), code: '123456' }
  const harness = createHarness({ challenges: [challenge] })
  harness.state.authFlow = { challengeIds: ['CH-01'] }
  const contact = harness.api.contacts()[0]
  harness.api.setContact(contact.id)
  const message = harness.api.getMessages(contact, 'email').find((item) => item.id === 'challenge:CH-01')
  harness.api.sendReply(message.id, 'Kode sudah saya terima.')
  harness.api.renderPage()
  assert.equal(challenge.mailboxReplies[0].body, 'Kode sudah saya terima.')
  assert.ok(challenge.mailboxReadAt)
})

test('service worker caches the new channel assets under a versioned shell', () => {
  const worker = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8')
  assert.match(worker, /sizisnur-shell-20261220-wa-receipt-queue-v1/)
  assert.match(worker, /\.\/css\/message-center\.css/)
  assert.match(worker, /\.\/js\/features\/message-center\.js/)
  assert.match(worker, /\.\/js\/features\/mustahik-whatsapp-handshake\.js/)
  assert.match(worker, /mustahik_wa_token/)
})

test('user inbox renders the original system card attachment from the notification job', () => {
  const cardMarkup = '<article class="muzakki-id-card compact">Kartu Muzakki digital</article>'
  const job = {
    id: 'N-CARD', accountId: 'U-01', channel: 'email', destination: 'muzakki@example.test', tenantId: 'T-01',
    status: 'menunggu', subject: 'Kartu Muzakki Contoh', message: 'Kartu digital Anda diterbitkan.',
    metadata: { attachmentLabel: 'Kartu Muzakki digital', referenceLabel: 'KZM-001', cardImageMarkup: cardMarkup },
  }
  const harness = createHarness({ notifications: [job] })
  const html = harness.api.renderPage()
  assert.match(html, /Kartu Muzakki digital/)
  assert.match(html, /KZM-001/)
  assert.match(html, /<article class="muzakki-id-card compact">Kartu Muzakki digital<\/article>/)
})

test('transaction receipt attachments with the authoritative QR are visible in Email and WhatsApp inboxes', () => {
  const receiptMarkup = '<section class="receipt-preview"><div class="receipt-qr"><svg data-qr-token="SIZISNUR|T-01|TX-01|SR-01"></svg></div></section>'
  const receiptAttachment = {
    kind: 'transaction-receipt', transactionId: 'TX-01', tenantId: 'T-01', personId: 'P-01',
    serial: 'SR-01', token: 'SIZISNUR|T-01|TX-01|SR-01', includesVerificationQr: true,
    downloadFormats: ['image/png', 'application/pdf'],
  }
  const jobs = [
    { id: 'N-EMAIL', accountId: 'U-01', personId: 'P-01', tenantId: 'T-01', channel: 'email', destination: 'muzakki@example.test', status: 'menunggu', subject: 'Struk transaksi SR-01', message: 'Struk dan QR terlampir.', metadata: { attachmentLabel: 'Struk transaksi digital + QR verifikasi', receiptMarkup, receiptAttachment }, attachments: [{ ...receiptAttachment, previewMarkup: receiptMarkup }], simulation: { inboxMode: 'available', replies: [] } },
    { id: 'N-WA', accountId: 'U-01', personId: 'P-01', tenantId: 'T-01', channel: 'whatsapp', destination: '+6281234567890', status: 'simulasi-terkirim', consent: true, subject: 'Struk transaksi SR-01', message: 'Struk dan QR terlampir.', metadata: { attachmentLabel: 'Struk transaksi digital + QR verifikasi', receiptMarkup, receiptAttachment }, attachments: [{ ...receiptAttachment, previewMarkup: receiptMarkup }], simulation: { inboxMode: 'available', replies: [] } },
  ]
  const harness = createHarness({ notifications: jobs })
  const contact = harness.api.contacts()[0]
  harness.api.setContact(contact.id)
  const email = harness.api.getMessages(contact, 'email').find((item) => item.id === 'notification:N-EMAIL')
  assert.equal(email.receiptAttachment.token, receiptAttachment.token)
  assert.equal(email.attachments.length, 1)
  let html = harness.api.renderPage()
  assert.match(html, /Unduh struk \+ QR \(PNG\)/)
  assert.match(html, /Cetak \/ Simpan PDF/)
  assert.match(html, /data-qr-token="SIZISNUR\|T-01\|TX-01\|SR-01"/)

  harness.api.setChannel('whatsapp')
  html = harness.api.renderPage()
  assert.match(html, /Struk transaksi digital/)
  assert.match(html, /data-qr-token="SIZISNUR\|T-01\|TX-01\|SR-01"/)
})

test('receipt attachment controls invoke guarded transaction export actions for the correct recipient', async () => {
  const receiptMarkup = '<div class="receipt-qr"><svg></svg></div>'
  const receiptAttachment = { kind: 'transaction-receipt', transactionId: 'TX-99', tenantId: 'T-01', personId: 'P-01', serial: 'SR-99', token: 'SIZISNUR|T-01|TX-99|SR-99', includesVerificationQr: true }
  const job = { id: 'N-99', accountId: 'U-01', personId: 'P-01', tenantId: 'T-01', channel: 'email', destination: 'muzakki@example.test', status: 'menunggu', subject: 'Struk SR-99', message: 'Terlampir.', metadata: { receiptMarkup, receiptAttachment }, simulation: { inboxMode: 'available', replies: [] } }
  const harness = createHarness({ notifications: [job] })
  const calls = []
  harness.window.__SIZISNUR_RECEIPT_ACTIONS = {
    async downloadPng(reference) { calls.push(['png', reference]) },
    printPdf(reference) { calls.push(['pdf', reference]) },
  }
  const click = (action) => {
    const button = { dataset: { messageAction: action, messageId: 'notification:N-99' } }
    const event = { preventDefault() {}, target: { closest(selector) { return selector === '[data-message-action]' ? button : null } } }
    return harness.listeners.click[0](event)
  }
  await click('download-receipt-png')
  await click('print-receipt-pdf')
  assert.equal(JSON.stringify(calls), JSON.stringify([
    ['png', { transactionId: 'TX-99', tenantId: 'T-01', personId: 'P-01' }],
    ['pdf', { transactionId: 'TX-99', tenantId: 'T-01', personId: 'P-01' }],
  ]))
})
