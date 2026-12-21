/*
 * SiZisNur Notification Center
 * Creates event-driven notification jobs for the existing V5 workflows.
 * This browser-only prototype monitors and previews jobs; reliable delivery
 * requires a server-side queue, provider adapters, and delivery webhooks.
 */
(function () {
  'use strict'

  const A = window.__SiZisNurBridge
  if (!A) return

  const DAY_MS = 24 * 60 * 60 * 1000
  const WHATSAPP_DAILY_LIMIT = 50
  const WHATSAPP_RECIPIENT_GAP_MS = 30 * 60 * 1000
  const WHATSAPP_GLOBAL_GAP_MS = 60 * 1000
  const WHATSAPP_WORKER_BATCH_SIZE = 1
  const WHATSAPP_TIME_ZONE = 'Asia/Jakarta'
  const CANCELABLE_STATUSES = new Set(['menunggu', 'menunggu-persetujuan', 'terjadwal'])
  const FILTER_LABELS = [
    ['all', 'Semua'],
    ['menunggu', 'Menunggu'],
    ['sedang-mengirim', 'Sedang mengirim'],
    ['terkirim', 'Terkirim'],
    ['gagal', 'Gagal'],
    ['dibatalkan', 'Dibatalkan'],
    ['menunggu-persetujuan', 'Perlu persetujuan'],
  ]
  const TYPE_CONFIG = {
    transaction_receipt: { label: 'Struk transaksi + QR verifikasi', whatsapp: true },
    muzakki_card: { label: 'Kartu Muzakki', whatsapp: true },
    mustahik_card: { label: 'Kartu Mustahik', whatsapp: true },
    fitrah_reminder: { label: 'Pengingat zakat fitrah tahunan', whatsapp: true },
  }

  let activeFilter = 'all'
  let lastAutomaticCheckKey = ''
  let processingWhatsApp = false

  function database() { return A.db }
  function esc(value) { return A.e(value == null ? '' : String(value)) }
  function currentTenantId() { return A.tenantId() }
  function currentTime() { return Date.now() }
  function currentIso() { return new Date(currentTime()).toISOString() }
  function tenantName(tenantId) {
    return database().tenants.find((item) => item.id === tenantId)?.name || 'Lembaga'
  }
  function ensureCollections() {
    let changed = false
    if (!Array.isArray(database().notifications)) { database().notifications = []; changed = true }
    if (!Array.isArray(database().notificationCampaigns)) { database().notificationCampaigns = []; changed = true }
    if (!database().notificationQueueState || typeof database().notificationQueueState !== 'object') { database().notificationQueueState = {}; changed = true }
    if (changed) A.persist()
  }
  function isoTime(value) {
    const parsed = value ? new Date(value).getTime() : NaN
    return Number.isFinite(parsed) ? parsed : 0
  }
  function prettyTime(value) {
    const parsed = new Date(value || '')
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('id-ID', {
      timeZone: WHATSAPP_TIME_ZONE,
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  }
  function statusLabel(status) {
    return ({
      menunggu: 'Menunggu',
      terjadwal: 'Terjadwal',
      'menunggu-persetujuan': 'Menunggu persetujuan',
      'sedang-mengirim': 'Sedang mengirim',
      terkirim: 'Terkirim',
      dibatalkan: 'Dibatalkan',
      gagal: 'Gagal',
      'diterima-backend': 'Diterima backend · belum terkirim',
      'simulasi-terkirim': 'Simulasi lokal · belum terkirim',
      simulasi: 'Simulasi lokal · belum terkirim',
      lokal: 'Catatan internal',
      'catatan-internal': 'Catatan internal',
    })[status] || String(status || 'Tidak diketahui')
  }
  function statusClass(status) {
    if (status === 'terkirim') return 'success'
    if (status === 'gagal') return 'danger'
    if (status === 'dibatalkan') return 'muted'
    if (status === 'menunggu-persetujuan') return 'warning'
    if (status === 'sedang-mengirim' || status === 'diterima-backend') return 'info'
    return 'pending'
  }
  function eventLabel(item) {
    return TYPE_CONFIG[item.eventType]?.label || item.eventLabel || (item.channel === 'app' ? 'Catatan aplikasi' : 'Notifikasi lama')
  }
  function getPerson(tenantId, personId) {
    return database().persons.find((item) => item.id === personId && item.tenantId === tenantId) || null
  }
  function linkedAccount(tenantId, personId) {
    const membership = (database().muzakkiMemberships || []).find((item) => item.tenantId === tenantId && item.personId === personId)
    if (!membership) return { membership: null, account: null, user: null }
    const user = (database().users || []).find((item) => item.id === membership.userId && item.tenantId === tenantId) || null
    const account = (database().accounts || []).find((item) => item.userId === membership.userId) || null
    return { membership, account, user }
  }
  function recipientContacts(tenantId, person) {
    const linked = linkedAccount(tenantId, person.id)
    const email = String(person.email || linked.account?.email || linked.user?.email || '').trim()
    const phone = String(person.phone || linked.account?.phone || linked.user?.phone || '').trim()
    const membership = linked.membership
    const whatsappConsent = membership
      ? (membership.whatsappTransactionalConsent === true || Boolean(membership.whatsappTransactionalConsentAt)) && !membership.whatsappTransactionalConsentRevokedAt
      : (person.whatsappTransactionalConsent === true
        || person.notificationPreferences?.whatsappTransactional === true
        || Boolean(person.whatsappTransactionalConsentAt)
        || linked.account?.whatsappTransactionalConsent === true
        || Boolean(linked.account?.whatsappTransactionalConsentAt))
    const mustahikCardWhatsappConsent = Boolean(person.mustahikCardWhatsappConsentAt)
      && !person.mustahikCardWhatsappConsentRevokedAt
    return { email, phone, whatsappConsent, mustahikCardWhatsappConsent, ...linked }
  }
  function datePartsJakarta(date) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: WHATSAPP_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(date)
    return Object.fromEntries(parts.filter((item) => item.type !== 'literal').map((item) => [item.type, item.value]))
  }
  function jakartaDateKey(date) {
    const parts = datePartsJakarta(date)
    return `${parts.year}-${parts.month}-${parts.day}`
  }
  function nextJakartaMorning(date) {
    const parts = datePartsJakarta(date)
    // Jakarta is UTC+7; 01:00Z is 08:00 local time.
    return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1, 1, 0, 0, 0))
  }
  function isCountedWhatsAppJob(item) {
    return item.channel === 'whatsapp' && ['menunggu', 'terjadwal', 'sedang-mengirim', 'terkirim', 'simulasi-terkirim'].includes(item.status)
  }
  function computeWhatsAppSchedule(tenantId, personId, createdAt = currentIso()) {
    const queuedJobs = database().notifications.filter((item) => isCountedWhatsAppJob(item) && item.scheduledAt)
    const tenantJobs = queuedJobs.filter((item) => item.tenantId === tenantId)
    let scheduled = new Date(createdAt)
    const globalSchedules = queuedJobs.map((item) => isoTime(item.scheduledAt)).filter(Boolean)
    if (globalSchedules.length) {
      scheduled = new Date(Math.max(scheduled.getTime(), Math.max(...globalSchedules) + WHATSAPP_GLOBAL_GAP_MS))
    }
    const sameRecipient = tenantJobs
      .filter((item) => item.personId === personId)
      .map((item) => isoTime(item.scheduledAt))
      .filter(Boolean)
    if (sameRecipient.length) {
      const latest = Math.max(...sameRecipient)
      scheduled = new Date(Math.max(scheduled.getTime(), latest + WHATSAPP_RECIPIENT_GAP_MS))
    }
    let guard = 0
    while (guard++ < 370) {
      const targetDay = jakartaDateKey(scheduled)
      const dailyCount = tenantJobs.filter((item) => jakartaDateKey(new Date(item.scheduledAt)) === targetDay).length
      if (dailyCount < WHATSAPP_DAILY_LIMIT) break
      scheduled = nextJakartaMorning(scheduled)
    }
    return scheduled.toISOString()
  }
  function tenantServiceProfile(tenantId) {
    const tenant = database().tenants.find((item) => item.id === tenantId) || {}
    const address = [tenant.address, tenant.daerah, tenant.city, tenant.province, tenant.postalCode]
      .map((value) => String(value || '').trim()).filter(Boolean).join(', ')
    return {
      name: tenant.name || 'Lembaga',
      phone: String(tenant.phone || '').trim(),
      email: String(tenant.email || '').trim(),
      address,
    }
  }
  function templateContext(tenantId, person, metadata = {}) {
    const service = tenantServiceProfile(tenantId)
    const period = (database().periods || []).find((item) => item.id === metadata.periodId && item.tenantId === tenantId)
    return {
      recipientName: A.displayName(person),
      tenantName: service.name,
      transactionSerial: metadata.transactionSerial || metadata.receiptAttachment?.serial || '—',
      transactionId: metadata.receiptAttachment?.transactionId || metadata.transactionId || '—',
      transactionDate: metadata.transactionDate || '—',
      transactionStatus: metadata.transactionStatus || 'Terverifikasi',
      moneyTotal: metadata.moneyTotal || 'Rp0',
      riceTotal: metadata.riceTotal || '0 kg',
      periodName: metadata.periodName || period?.name || 'periode berjalan',
      cardCode: metadata.cardCode || metadata.cardReference || '',
      cardReference: metadata.cardReference || metadata.cardCode || metadata.registrationId || metadata.referenceLabel || '',
      mustahikReference: metadata.registrationId || metadata.referenceLabel || '',
      recipientEmail: String(person.email || '').trim(),
      recipientPhone: String(person.phone || '').trim(),
      servicePhone: service.phone,
      serviceEmail: service.email,
      serviceAddress: service.address,
      serviceContact: [service.phone, service.email].filter(Boolean).join(' · '),
    }
  }
  function interpolateTemplate(value, context) {
    return String(value || '').replace(/\{\{\s*([a-zA-Z][\w.]*)\s*\}\}/g, (_match, key) => {
      const resolved = context[key]
      return resolved == null ? '' : String(resolved)
    }).replace(/[ \t]+\n/g, '\n').trim()
  }
  function defaultMessageTemplate(type) {
    const templates = {
      transaction_receipt: 'Assalamu’alaikum {{recipientName}}.\n\nTerima kasih telah bertransaksi melalui {{tenantName}}. Bukti transaksi {{transactionSerial}} berstatus {{transactionStatus}}.\nTotal uang: {{moneyTotal}}\nTotal beras: {{riceTotal}}\n\nStruk digital beserta QR verifikasi transaksi terlampir pada pesan ini. Tunjukkan QR tersebut kepada Amil bila diperlukan.',
      muzakki_card: 'Assalamu’alaikum {{recipientName}}.\n\nKartu Muzakki digital Anda dari {{tenantName}} (kode {{cardCode}}) tersedia pada lampiran pesan ini. Simpan kartu dan QR untuk membantu identifikasi layanan di lembaga.',
      mustahik_card: 'Assalamu’alaikum {{recipientName}}.\n\nKartu Mustahik digital dari {{tenantName}} untuk pendaftaran {{mustahikReference}} tersedia pada lampiran pesan ini setelah proses persetujuan dan verifikasi selesai.',
      fitrah_reminder: 'Assalamu’alaikum {{recipientName}}.\n\nIni pengingat dari {{tenantName}} bahwa zakat fitrah untuk {{periodName}} dapat mulai dipersiapkan. Silakan periksa ketentuan melalui layanan lembaga.',
    }
    return templates[type] || 'Assalamu’alaikum {{recipientName}}. Informasi layanan {{tenantName}} tersedia melalui SiZisNur.'
  }
  function tenantTemplateConfig(tenantId, type, channel) {
    const tenant = database().tenants.find((item) => item.id === tenantId) || {}
    const allTemplates = tenant.notificationTemplates || {}
    const typeTemplate = allTemplates[type] || {}
    const channelTemplate = typeTemplate[channel] || {}
    return { ...typeTemplate, ...channelTemplate }
  }
  function renderServiceFooter(type, channel, service, context, customFooter = '') {
    const intent = type === 'transaction_receipt'
      ? 'bukti transaksi dan QR verifikasi'
      : type === 'muzakki_card' ? 'kartu Muzakki digital'
        : type === 'mustahik_card' ? 'layanan Kartu Mustahik'
          : type === 'fitrah_reminder' ? 'informasi zakat fitrah' : 'informasi layanan'
    const lines = channel === 'whatsapp'
      ? [`Simpan nomor layanan SiZisNur (${service.name}) agar ${intent} dan informasi layanan berikutnya mudah ditemukan.`]
      : [`Layanan resmi ${service.name} melalui SiZisNur.`, `Informasi ini berkaitan dengan ${intent}.`]
    if (service.phone) lines.push(`Telepon layanan: ${service.phone}`)
    if (service.email) lines.push(`Email layanan: ${service.email}`)
    if (service.address) lines.push(`Alamat: ${service.address}`)
    const fallback = `Informasi layanan\n${lines.join('\n')}`
    return interpolateTemplate(customFooter || fallback, context)
  }
  function renderChannelTemplate({ tenantId, person, type, channel, subject, message, metadata }) {
    const service = tenantServiceProfile(tenantId)
    const context = templateContext(tenantId, person, metadata)
    const template = tenantTemplateConfig(tenantId, type, channel)
    const rawSubject = template.subject || subject || `${TYPE_CONFIG[type]?.label || 'Informasi SiZisNur'} · {{tenantName}}`
    const rawMessage = template.message || template.body || message || defaultMessageTemplate(type)
    const renderedMessage = interpolateTemplate(rawMessage, context)
    const footer = renderServiceFooter(type, channel, service, context, template.footer || '')
    return {
      subject: interpolateTemplate(rawSubject, context),
      message: [renderedMessage, footer].filter(Boolean).join('\n\n'),
      templateVersion: 'v3',
      templateContext: context,
    }
  }
  function transactionReceiptAttachment(tenantId, person, sourceRef) {
    const transaction = (database().transactions || []).find((item) => item.id === sourceRef
      && item.tenantId === tenantId && item.personId === person.id)
    if (!transaction || !['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(String(transaction.status || '').toLowerCase())) return null
    const renderer = window.__SIZISNUR_RECEIPT_MARKUP
    const tokenFactory = window.__SIZISNUR_TRANSACTION_QR_TOKEN
    const receiptMarkup = typeof renderer === 'function' ? renderer(transaction, false) : ''
    const token = typeof tokenFactory === 'function' ? tokenFactory(transaction) : ''
    if (!receiptMarkup || !token || !/receipt-qr[\s\S]*?<svg[\s\S]*?<\/svg>/i.test(receiptMarkup)) return null
    return {
      attachmentLabel: 'Struk transaksi digital + QR verifikasi',
      referenceLabel: transaction.serial || transaction.id,
      receiptMarkup,
      receiptAttachment: {
        kind: 'transaction-receipt',
        transactionId: transaction.id,
        tenantId: transaction.tenantId,
        personId: transaction.personId,
        serial: transaction.serial || transaction.id,
        fileName: `SiZisNur-${transaction.serial || transaction.id}-struk`,
        token,
        format: 'rendered-receipt-with-qr',
        previewMimeType: 'text/html',
        downloadFormats: ['image/png', 'application/pdf'],
        includesVerificationQr: true,
        generatedAt: currentIso(),
        statusAtCreation: transaction.status,
      },
      transactionSerial: transaction.serial || transaction.id,
      transactionDate: transaction.createdAt ? new Date(transaction.createdAt).toLocaleString('id-ID') : '—',
      transactionStatus: String(transaction.status || '').toUpperCase(),
    }
  }
  function buildJob({ tenantId, person, type, channel, subject, message, sourceRef, periodId, campaignId, metadata, createdAt }) {
    const contacts = recipientContacts(tenantId, person)
    const destination = channel === 'email' ? contacts.email : contacts.phone
    if (!destination) return null
    const config = TYPE_CONFIG[type] || { whatsapp: false }
    if (channel === 'whatsapp' && !config.whatsapp) return null
    const timestamp = createdAt || currentIso()
    const consentReady = channel !== 'whatsapp' || (type === 'mustahik_card'
      ? contacts.mustahikCardWhatsappConsent
      : contacts.whatsappConsent)
    const scheduledAt = channel === 'whatsapp' && consentReady
      ? computeWhatsAppSchedule(tenantId, person.id, timestamp)
      : null
    const rendered = renderChannelTemplate({ tenantId, person, type, channel, subject, message, metadata: metadata || {} })
    const receipt = metadata?.receiptAttachment && metadata?.receiptMarkup
      ? [{ ...metadata.receiptAttachment, previewMarkup: metadata.receiptMarkup }]
      : []
    const returnValue = {
      id: A.id('NT'),
      tenantId,
      personId: person.id,
      accountId: contacts.membership?.userId || null,
      channel,
      eventType: type,
      eventLabel: config.label || type,
      sourceRef: sourceRef || null,
      periodId: periodId || null,
      campaignId: campaignId || null,
      subject: rendered.subject,
      message: rendered.message,
      destination,
      status: channel === 'whatsapp' && !consentReady
        ? 'menunggu-persetujuan'
        : channel === 'whatsapp' && isoTime(scheduledAt) > isoTime(timestamp) ? 'terjadwal' : 'menunggu',
      consent: channel === 'whatsapp' ? consentReady : null,
      consentRequired: channel === 'whatsapp',
      scheduledAt,
      createdAt: timestamp,
      date: timestamp,
      updatedAt: timestamp,
      deliveryNote: channel === 'whatsapp' && !consentReady
        ? (type === 'mustahik_card'
          ? 'Belum ada persetujuan WhatsApp khusus untuk pengiriman Kartu Mustahik. Persetujuan data umum atau kategori pesan lain tidak dianggap sebagai izin ini.'
          : 'Belum ada persetujuan khusus untuk notifikasi transaksional WhatsApp. Persetujuan penggunaan data umum tidak dianggap sebagai izin ini.')
        : 'Antrean lokal prototype. Belum ada worker backend atau provider email/WhatsApp aktif.',
      metadata: { ...(metadata || {}), templateContext: rendered.templateContext },
      attachments: receipt,
      cardImageMarkup: metadata?.cardImageMarkup || null,
      receiptMarkup: metadata?.receiptMarkup || null,
      receiptAttachment: metadata?.receiptAttachment || null,
      templateKey: type,
      templateVersion: rendered.templateVersion,
      simulation: {
        inboxMode: channel === 'whatsapp' && !consentReady ? 'blocked-consent' : 'available',
        receivedAt: timestamp, readAt: null, replies: [],
      },
    }
    return returnValue
  }
  function enqueueEvent(input = {}) {
    ensureCollections()
    const tenantId = input.tenantId || currentTenantId()
    const person = getPerson(tenantId, input.personId)
    if (!person) return []
    const type = String(input.type || '')
    const config = TYPE_CONFIG[type]
    if (!config) return []
    const sourceRef = input.sourceRef || null
    const subject = String(input.subject || config.label)
    const metadata = { ...(input.metadata || {}) }
    if (type === 'transaction_receipt') {
      const attachment = transactionReceiptAttachment(tenantId, person, sourceRef)
      // A transaction receipt is never queued as text-only: the user's verification
      // QR must be part of the same attachment shown by Email and WhatsApp.
      if (!attachment) return []
      Object.assign(metadata, attachment)
    }
    if (input.periodId && !metadata.periodId) metadata.periodId = input.periodId
    const message = input.message == null || input.message === '' ? defaultMessageTemplate(type) : String(input.message)
    const jobs = []
    const selectedChannels = Array.isArray(input.channels) && input.channels.length
      ? [...new Set(input.channels.filter((channel) => ['email', 'whatsapp'].includes(channel)))]
      : ['email', 'whatsapp']
    for (const channel of selectedChannels) {
      if (channel === 'whatsapp' && !config.whatsapp) continue
      const duplicate = database().notifications.some((item) => item.tenantId === tenantId
        && item.personId === person.id && item.channel === channel
        && item.eventType === type && item.sourceRef === sourceRef)
      if (duplicate) continue
      const job = buildJob({
        tenantId, person, type, channel, subject, message, sourceRef,
        periodId: input.periodId, campaignId: input.campaignId,
        metadata, createdAt: input.createdAt,
      })
      if (job) {
        database().notifications.push(job)
        jobs.push(job)
      }
    }
    if (jobs.length) A.persist()
    return jobs
  }
  function reconcileConsentQueues(tenantId = currentTenantId()) {
    ensureCollections()
    const candidates = database().notifications.filter((item) => item.tenantId === tenantId
      && item.channel === 'whatsapp' && CANCELABLE_STATUSES.has(item.status)
      && item.eventType && TYPE_CONFIG[item.eventType]?.whatsapp)
    const previousSchedules = new Map(candidates.map((item) => [item.id, item.scheduledAt || null]))
    candidates.forEach((item) => { item.scheduledAt = null })
    candidates.sort((a, b) => isoTime(a.createdAt || a.date) - isoTime(b.createdAt || b.date))
    let changed = false
    for (const item of candidates) {
      const person = getPerson(item.tenantId, item.personId)
      const contacts = person ? recipientContacts(item.tenantId, person) : null
      const consentReady = Boolean(contacts && (item.eventType === 'mustahik_card'
        ? contacts.mustahikCardWhatsappConsent
        : contacts.whatsappConsent))
      const originalSchedule = isoTime(previousSchedules.get(item.id))
      const baseSchedule = new Date(Math.max(currentTime(), originalSchedule, isoTime(item.createdAt || item.date))).toISOString()
      const nextSchedule = consentReady ? computeWhatsAppSchedule(item.tenantId, item.personId, baseSchedule) : null
      const nextStatus = consentReady
        ? (isoTime(nextSchedule) > currentTime() ? 'terjadwal' : 'menunggu')
        : 'menunggu-persetujuan'
      item.simulation ||= { receivedAt: item.createdAt || item.date || currentIso(), readAt: null, replies: [] }
      const inboxMode = consentReady ? 'available' : 'blocked-consent'
      if (item.status !== nextStatus || item.consent !== consentReady || item.scheduledAt !== nextSchedule || item.simulation.inboxMode !== inboxMode) {
        item.status = nextStatus
        item.consent = consentReady
        item.scheduledAt = nextSchedule
        item.simulation.inboxMode = inboxMode
        item.updatedAt = currentIso()
        item.deliveryNote = consentReady
          ? 'Persetujuan WhatsApp transaksional tercatat. Pesan menunggu giliran sesuai batas antrean.'
          : 'Persetujuan khusus notifikasi transaksional WhatsApp belum tersedia atau telah dicabut.'
        changed = true
      }
    }
    if (changed) A.persist()
    return changed
  }
  function processScheduledWhatsApp() {
    ensureCollections()
    if (processingWhatsApp) return false
    const now = currentTime()
    const queueState = database().notificationQueueState
    const lastDispatch = isoTime(queueState.lastWhatsAppDispatchAt)
    if (lastDispatch && now - lastDispatch < WHATSAPP_GLOBAL_GAP_MS) return false
    const dueJobs = database().notifications
      .filter((item) => item.channel === 'whatsapp'
        && ['menunggu', 'terjadwal'].includes(item.status)
        && item.consent === true && item.scheduledAt && isoTime(item.scheduledAt) <= now)
      .sort((left, right) => isoTime(left.scheduledAt) - isoTime(right.scheduledAt)
        || isoTime(left.createdAt || left.date) - isoTime(right.createdAt || right.date))
      .slice(0, WHATSAPP_WORKER_BATCH_SIZE)
    const item = dueJobs[0]
    if (!item) return false
    processingWhatsApp = true
    try {
      const processedAt = new Date(now).toISOString()
      item.simulation ||= { inboxMode: 'available', receivedAt: item.createdAt || processedAt, readAt: null, replies: [] }
      item.simulation.processingStartedAt = processedAt
      item.simulation.processedBy = 'local-throttled-worker'
      item.status = 'simulasi-terkirim'
      item.simulation.inboxMode = 'available'
      item.simulation.receivedAt = processedAt
      item.simulation.availableAt = processedAt
      item.simulation.completedAt = processedAt
      item.updatedAt = processedAt
      item.deliveryNote = `Satu job diproses oleh worker simulasi lokal (batch ${WHATSAPP_WORKER_BATCH_SIZE}) dengan jeda global minimum ${WHATSAPP_GLOBAL_GAP_MS / 1000} detik dan jeda penerima ${WHATSAPP_RECIPIENT_GAP_MS / 60000} menit. Ini bukan konfirmasi provider dan tidak berarti pesan benar-benar terkirim melalui GOWA.`
      queueState.lastWhatsAppDispatchAt = processedAt
      queueState.lastWhatsAppDispatchTenantId = item.tenantId
      queueState.lastWhatsAppDispatchJobId = item.id
      queueState.lastWhatsAppDispatchMode = 'local-simulation'
      A.persist()
      return true
    } finally {
      processingWhatsApp = false
    }
  }
  function cleanupExpiredNotifications() {
    ensureCollections()
    const before = database().notifications.length
    database().notifications = database().notifications.filter((item) => {
      const status = item.status
      const isSentOrCancelled = status === 'terkirim' || status === 'dibatalkan'
      const isFailed = status === 'gagal'
      if (!isSentOrCancelled && !isFailed) return true
      const referenceTime = isoTime(isSentOrCancelled
        ? (item.sentAt || item.cancelledAt || item.updatedAt || item.createdAt || item.date)
        : (item.failedAt || item.updatedAt || item.createdAt || item.date))
      const age = currentTime() - referenceTime
      return age <= (isSentOrCancelled ? DAY_MS : 7 * DAY_MS)
    })
    if (database().notifications.length !== before) A.persist()
  }
  function campaignAlreadyTriggered(tenantId, periodId) {
    return database().notificationCampaigns.some((item) => item.tenantId === tenantId
      && item.periodId === periodId && item.type === 'fitrah-reminder')
  }
  function recipientsForAnnualReminder(tenantId) {
    const ids = new Set()
    for (const item of database().muzakki || []) {
      if (item.tenantId === tenantId && item.active !== false && item.personId) ids.add(item.personId)
    }
    for (const item of database().muzakkiMemberships || []) {
      if (item.tenantId === tenantId && item.status !== 'nonaktif' && item.active !== false && item.personId) ids.add(item.personId)
    }
    for (const item of database().users || []) {
      if (item.tenantId === tenantId && item.role === 'Muzakki' && item.active !== false && item.personId) ids.add(item.personId)
    }
    return [...ids].map((personId) => getPerson(tenantId, personId)).filter(Boolean)
  }
  function triggerAnnualReminder(mode = 'manual') {
    ensureCollections()
    const actor = A.user()
    const tenantId = currentTenantId()
    if (mode === 'manual' && actor?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat memicu pengingat zakat fitrah.')
    const period = A.activePeriod()
    if (!period || period.isRamadan !== true) throw new Error('Pengingat tahunan hanya tersedia pada periode aktif yang diklasifikasikan sebagai Ramadhan.')
    if (campaignAlreadyTriggered(tenantId, period.id)) return { created: false, reason: 'already-triggered' }
    const recipients = recipientsForAnnualReminder(tenantId)
    const campaign = {
      id: A.id('NCP'), tenantId, periodId: period.id, type: 'fitrah-reminder',
      triggerMode: mode, triggeredAt: currentIso(), triggeredBy: mode === 'automatic' ? 'SYSTEM' : actor?.id || 'SYSTEM',
      status: 'dibuat', recipientCount: recipients.length,
      note: 'Satu kampanye per lembaga dan periode Ramadhan.',
    }
    database().notificationCampaigns.push(campaign)
    let jobCount = 0
    recipients.forEach((person) => {
      const jobs = enqueueEvent({
        tenantId, personId: person.id, type: 'fitrah_reminder', sourceRef: campaign.id,
        periodId: period.id, campaignId: campaign.id,
        subject: `Pengingat zakat fitrah · ${period.name}`,
        message: `Assalamu'alaikum ${A.displayName(person)}.\n\nIni pengingat tahunan dari ${tenantName(tenantId)} bahwa zakat fitrah untuk Ramadhan ${period.name} dapat mulai dipersiapkan. Silakan periksa ketentuan, nilai, atau takaran yang ditetapkan lembaga melalui layanan SiZisNur.\n\nTerima kasih.`,
        metadata: { campaignId: campaign.id, periodName: period.name },
      })
      jobCount += jobs.length
    })
    campaign.jobCount = jobCount
    campaign.status = 'antrean-dibuat'
    campaign.completedAt = currentIso()
    A.persist()
    A.aud('NOTIFIKASI_FITRAH', `Pengingat tahunan Ramadhan dipicu (${mode}) · periode ${period.name} · ${recipients.length} penerima · ${jobCount} antrean kanal`)
    return { created: true, campaign, recipientCount: recipients.length, jobCount }
  }
  function hijriDateForTenant(tenantId, date = new Date()) {
    const rule = (database().rules || []).find((item) => item.tenantId === tenantId)
    const offset = Math.max(-2, Math.min(2, Number(rule?.hijriDayOffset ?? -1)))
    const adjusted = new Date(date.getTime() + offset * DAY_MS)
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      timeZone: WHATSAPP_TIME_ZONE, day: 'numeric', month: 'numeric', year: 'numeric',
    })
    const parts = formatter.formatToParts(adjusted)
    const values = Object.fromEntries(parts.filter((item) => item.type !== 'literal').map((item) => [item.type, Number(item.value)]))
    return { day: values.day, month: values.month, year: values.year, offset }
  }
  function runAutomaticReminderCheck() {
    ensureCollections()
    if (!A.user()) return false
    const tenantId = currentTenantId()
    const period = A.activePeriod()
    if (!period || period.isRamadan !== true) return false
    let hijri
    try { hijri = hijriDateForTenant(tenantId) } catch (_) { return false }
    if (hijri.month !== 9 || hijri.day !== 15) return false
    const checkKey = `${tenantId}:${period.id}:${hijri.year}-${hijri.month}-${hijri.day}`
    if (lastAutomaticCheckKey === checkKey || campaignAlreadyTriggered(tenantId, period.id)) return false
    lastAutomaticCheckKey = checkKey
    try {
      const result = triggerAnnualReminder('automatic')
      return result.created === true
    } catch (_) { return false }
  }
  function maskedDestination(value, channel) {
    const text = String(value || '')
    if (channel === 'email') {
      const [name, domain] = text.split('@')
      if (!name || !domain) return '••••'
      return `${name.slice(0, 1)}•••@${domain}`
    }
    const digits = text.replace(/\D/g, '')
    return digits.length > 6 ? `${digits.slice(0, 3)}••••${digits.slice(-3)}` : '••••••'
  }
  function verificationChallenges() {
    return (database().authOtpChallenges || [])
      .filter((item) => item.tenantId === currentTenantId())
      .slice()
      .sort((left, right) => isoTime(right.createdAt) - isoTime(left.createdAt))
  }
  function verificationStatusLabel(status) {
    return ({ active: 'Menunggu verifikasi', verified: 'Terverifikasi', expired: 'Kedaluwarsa', locked: 'Terkunci', cancelled: 'Dibatalkan' })[status] || String(status || 'Tidak diketahui')
  }
  function openVerificationPreview(id) {
    const item = verificationChallenges().find((record) => record.id === id)
    if (!item) return
    const channel = item.channel === 'whatsapp' ? 'WhatsApp' : 'Email'
    const template = item.channel === 'whatsapp'
      ? 'SiZisNur: verifikasi WhatsApp menggunakan Reverse OTP. Buka halaman verifikasi akun, lalu kirim kode enam digit dari halaman tersebut melalui chat ini.\n\n[KODE REVERSE OTP DISEMBUNYIKAN]'
      : 'SiZisNur: gunakan kode verifikasi sekali pakai untuk menyelesaikan proses akun Anda.\n\n[KODE OTP DISEMBUNYIKAN]'
    const user = (database().users || []).find((record) => record.id === item.userId && record.tenantId === currentTenantId())
    const mailboxState = item.mailboxReadAt ? `Dibaca ${prettyTime(item.mailboxReadAt)}` : 'Belum dibuka pengguna'
    const replies = Array.isArray(item.mailboxReplies) ? item.mailboxReplies : []
    const replyMarkup = replies.length ? `<section class="notification-message-preview"><div class="card-top"><h4>Balasan pengguna dari kanal demo</h4><span class="tag">${replies.length} balasan</span></div>${replies.map((reply) => `<p><b>${esc(reply.senderName || 'Pengguna')}</b> · ${esc(prettyTime(reply.sentAt))}<br>${esc(reply.body || '')}</p>`).join('')}</section>` : ''
    A.modal(`Pratinjau verifikasi · ${channel}`, `<div class="notification-preview-meta"><div class="mini-item"><span>Pengguna</span><b>${esc(user?.name || 'Pengguna akun lembaga')}</b></div><div class="mini-item"><span>Tujuan tersamarkan</span><b>${esc(maskedDestination(item.destination, item.channel))}</b></div><div class="mini-item"><span>Tujuan proses</span><b>${esc(item.purpose || 'Verifikasi akun')}</b></div><div class="mini-item"><span>Status challenge</span><b>${esc(verificationStatusLabel(item.status))}</b></div><div class="mini-item"><span>Kanal pesan demo</span><b>${esc(mailboxState)}</b></div><div class="mini-item"><span>Balasan pengguna</span><b>${replies.length}</b></div></div><section class="notification-message-preview"><div class="card-top"><h4>Template pesan (rahasia disamarkan)</h4><span class="tag info">${channel}</span></div><pre>${esc(template)}</pre></section>${replyMarkup}<div class="alert light">Kode OTP, kode Reverse OTP, token sesi, dan data rahasia autentikasi tidak ditampilkan kepada Admin. Status di atas adalah status challenge verifikasi, bukan bukti delivery provider.</div><div class="form-actions"><button type="button" class="btn" data-modal-close>Tutup</button></div>`)
  }
  function verificationRows() {
    return verificationChallenges().map((item) => {
      const user = (database().users || []).find((record) => record.id === item.userId && record.tenantId === currentTenantId())
      const channel = item.channel === 'whatsapp' ? '<span class="notification-channel whatsapp">WhatsApp</span>' : '<span class="notification-channel email">Email</span>'
      const status = `<span class="notification-status ${item.status === 'verified' ? 'success' : item.status === 'locked' ? 'danger' : 'pending'}">${esc(verificationStatusLabel(item.status))}</span><div class="tiny">Inbox demo: ${item.mailboxReadAt ? 'Dibaca' : 'Belum dibuka'} · ${(item.mailboxReplies || []).length} balasan</div>`
      return [
        esc(prettyTime(item.createdAt)),
        `<b>${esc(user?.name || 'Pengguna akun lembaga')}</b><div class="tiny">${esc(maskedDestination(item.destination, item.channel))}</div>`,
        esc(item.purpose || 'Verifikasi akun'),
        channel,
        status,
        `<button type="button" class="btn sm" data-notification-action="verification-preview" data-id="${esc(item.id)}">Preview aman</button>`,
      ]
    })
  }

  function previewMarkup(item) {
    const person = getPerson(item.tenantId, item.personId)
    const metadata = item.metadata || {}
    const attachment = metadata.attachmentLabel
      ? `<div class="notification-attachment"><span>📎</span><div><b>${esc(metadata.attachmentLabel)}</b><small>${esc(metadata.referenceLabel || item.sourceRef || 'Lampiran dari data sistem')}</small></div></div>${metadata.cardImageMarkup ? `<div class="notification-card-attachment">${metadata.cardImageMarkup}</div>` : ''}${metadata.receiptMarkup ? `<div class="notification-card-attachment notification-receipt-attachment">${metadata.receiptMarkup}</div>` : ''}`
      : ''
    const schedule = item.channel === 'whatsapp' && item.scheduledAt
      ? `<div class="mini-item"><span>Jadwal antrean</span><b>${esc(prettyTime(item.scheduledAt))}</b></div>` : ''
    const simulation = item.simulation || {}
    const replies = Array.isArray(simulation.replies) ? simulation.replies : []
    const mailboxState = simulation.inboxMode === 'blocked-consent' ? 'Tidak tersedia · perlu persetujuan WhatsApp' : simulation.readAt ? `Dibaca ${prettyTime(simulation.readAt)}` : 'Tersedia · belum dibuka'
    const replyMarkup = replies.length ? `<section class="notification-message-preview"><div class="card-top"><h4>Balasan pengguna dari kanal demo</h4><span class="tag">${replies.length} balasan</span></div>${replies.map((reply) => `<p><b>${esc(reply.senderName || 'Pengguna')}</b> · ${esc(prettyTime(reply.sentAt))}<br>${esc(reply.body || '')}</p>`).join('')}</section>` : ''
    return `<div class="notification-preview-meta"><div class="mini-item"><span>Penerima</span><b>${esc(A.displayName(person, item.personId || '—'))}</b></div><div class="mini-item"><span>Tujuan</span><b>${esc(item.destination || 'Tidak tersedia')}</b></div><div class="mini-item"><span>Kanal</span><b>${item.channel === 'whatsapp' ? 'WhatsApp' : item.channel === 'email' ? 'Email' : esc(item.channel || 'Internal')}</b></div><div class="mini-item"><span>Status antrean</span><b>${esc(statusLabel(item.status))}</b></div><div class="mini-item"><span>Status inbox demo</span><b>${esc(mailboxState)}</b></div><div class="mini-item"><span>Balasan pengguna</span><b>${replies.length}</b></div>${schedule}</div>${attachment}<section class="notification-message-preview"><div class="card-top"><h4>Isi pesan lengkap</h4><span class="tag info">${esc(eventLabel(item))}</span></div><pre>${esc(item.message || 'Isi pesan belum tersedia pada catatan lama.')}</pre></section>${replyMarkup}<div class="alert light">${esc(item.deliveryNote || 'Status mencerminkan antrean lokal prototype, bukan bukti pesan diterima perangkat.')}</div>`
  }
  function modalButton(label, action, id, variant = '') {
    return `<button type="button" class="btn ${variant}" data-notification-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`
  }
  function openPreview(id) {
    const item = A.scoped('notifications').find((record) => record.id === id)
    if (!item) return
    const canCancel = CANCELABLE_STATUSES.has(item.status)
    const actions = `<div class="form-actions">${canCancel ? modalButton('Batalkan notifikasi', 'cancel-open', item.id, 'danger') : ''}<button type="button" class="btn" data-modal-close>Tutup</button></div>`
    A.modal(`Pratinjau · ${eventLabel(item)}`, `${previewMarkup(item)}${actions}`, true)
  }
  function openCancelConfirmation(id) {
    const item = A.scoped('notifications').find((record) => record.id === id)
    if (!item || !CANCELABLE_STATUSES.has(item.status)) return
    A.modal('Konfirmasi pembatalan notifikasi', `<div class="alert warn"><b>Notifikasi ini akan dibatalkan.</b><p>Pesan tidak akan diteruskan dari antrean lokal setelah status berubah menjadi Dibatalkan. Riwayat pembatalan akan dibersihkan otomatis setelah 24 jam.</p></div><div class="mini-list"><div class="mini-item"><span>Penerima</span><b>${esc(A.displayName(getPerson(item.tenantId, item.personId), item.personId))}</b></div><div class="mini-item"><span>Pesan</span><b>${esc(item.subject)}</b></div><div class="mini-item"><span>Kanal</span><b>${item.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}</b></div></div><div class="form-actions"><button type="button" class="btn" data-modal-close>Kembali</button>${modalButton('Ya, batalkan notifikasi', 'cancel-confirm', item.id, 'danger')}</div>`)
  }
  function cancelNotification(id) {
    const item = A.scoped('notifications').find((record) => record.id === id)
    if (!item || !CANCELABLE_STATUSES.has(item.status)) throw new Error('Notifikasi tidak ditemukan atau sudah mulai diproses sehingga tidak dapat dibatalkan.')
    item.status = 'dibatalkan'
    item.cancelledAt = currentIso()
    item.updatedAt = item.cancelledAt
    item.deliveryNote = 'Dibatalkan oleh Admin lembaga sebelum proses pengiriman dimulai.'
    A.persist()
    A.aud('NOTIFIKASI_DIBATALKAN', `Admin membatalkan ${item.eventType || 'notifikasi'} ${item.id} kepada ${item.destination || item.personId}`)
    A.toast('Notifikasi berhasil dibatalkan.', 'success')
    A.state.modal = null
    A.render()
  }
  function openReminderConfirmation() {
    const actor = A.user()
    if (actor?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat memicu pengingat zakat fitrah.')
    const period = A.activePeriod()
    if (!period || period.isRamadan !== true) throw new Error('Tidak ada periode Ramadhan aktif untuk lembaga ini.')
    if (campaignAlreadyTriggered(currentTenantId(), period.id)) throw new Error('Pengingat zakat fitrah sudah dipicu pada periode Ramadhan ini.')
    const count = recipientsForAnnualReminder(currentTenantId()).length
    A.modal('Jalankan pengingat zakat fitrah tahunan', `<div class="alert light">Sistem akan membuat antrean pengingat otomatis untuk ${count.toLocaleString('id-ID')} Muzakki pada periode <b>${esc(period.name)}</b>. Setiap penerima memakai kanal yang tersedia; WhatsApp tetap menunggu persetujuan khusus dan mengikuti pembatasan antrean.</div><p class="caption">Tindakan ini hanya dapat dijalankan satu kali untuk periode Ramadhan aktif ini. Kampanye tidak dapat dibuat ulang setelah dipicu.</p><div class="form-actions"><button type="button" class="btn" data-modal-close>Batal</button><button type="button" class="btn primary" data-notification-action="reminder-confirm">Buat antrean pengingat</button></div>`)
  }
  function handleAction(event) {
    const button = event.target.closest?.('[data-notification-action]')
    if (!button) return
    const action = button.dataset.notificationAction
    const id = button.dataset.id
    try {
      if (action === 'preview') openPreview(id)
      else if (action === 'cancel-open') openCancelConfirmation(id)
      else if (action === 'cancel-confirm') cancelNotification(id)
      else if (action === 'reminder-open') openReminderConfirmation()
      else if (action === 'reminder-confirm') {
        const result = triggerAnnualReminder('manual')
        A.state.modal = null
        A.toast(result.created ? `Antrean pengingat dibuat untuk ${result.recipientCount} penerima.` : 'Pengingat sudah pernah dipicu untuk periode ini.', result.created ? 'success' : 'warning')
        A.render()
      }
    } catch (error) {
      A.toast(error.message || String(error), 'error')
    }
  }
  function filteredNotifications() {
    const items = A.scoped('notifications').slice().sort((left, right) => isoTime(right.createdAt || right.date) - isoTime(left.createdAt || left.date))
    if (activeFilter === 'all') return items
    if (activeFilter === 'menunggu') return items.filter((item) => ['menunggu', 'terjadwal'].includes(item.status))
    return items.filter((item) => item.status === activeFilter)
  }
  function notificationRows(items) {
    return items.map((item) => {
      const person = getPerson(item.tenantId, item.personId)
      const status = `<span class="notification-status ${statusClass(item.status)}">${esc(statusLabel(item.status))}</span><div class="tiny">Inbox demo: ${item.simulation?.inboxMode === 'blocked-consent' ? 'Menunggu persetujuan' : item.simulation?.readAt ? 'Dibaca' : 'Belum dibuka'} · ${(item.simulation?.replies || []).length} balasan</div>`
      const cancel = CANCELABLE_STATUSES.has(item.status)
        ? `<button type="button" class="btn sm danger" data-notification-action="cancel-open" data-id="${esc(item.id)}">Batalkan</button>` : ''
      return [
        esc(prettyTime(item.createdAt || item.date)),
        `<b>${esc(A.displayName(person, item.personId || '—'))}</b><div class="tiny">${esc(item.destination || 'Tujuan tidak dicatat')}</div>`,
        `<b>${esc(eventLabel(item))}</b><div class="tiny">${esc(item.subject || '—')}</div>`,
        item.channel === 'whatsapp' ? '<span class="notification-channel whatsapp">WhatsApp</span>' : item.channel === 'email' ? '<span class="notification-channel email">Email</span>' : `<span class="notification-channel">${esc(item.channel || 'Internal')}</span>`,
        status,
        `<div class="actions"><button type="button" class="btn sm" data-notification-action="preview" data-id="${esc(item.id)}">Preview</button>${cancel}</div>`,
      ]
    })
  }
  function renderPage() {
    ensureCollections()
    reconcileConsentQueues(currentTenantId())
    processScheduledWhatsApp()
    cleanupExpiredNotifications()
    runAutomaticReminderCheck()
    const actor = A.user()
    if (actor?.role !== 'Admin') return '<section class="card"><h3>Akses terbatas</h3><p>Monitoring notifikasi hanya tersedia untuk Admin lembaga.</p></section>'
    const items = filteredNotifications()
    const scopedItems = A.scoped('notifications')
    const count = (status) => status === 'menunggu'
      ? scopedItems.filter((item) => ['menunggu', 'terjadwal'].includes(item.status)).length
      : scopedItems.filter((item) => item.status === status).length
    const period = A.activePeriod()
    const campaignExists = Boolean(period && campaignAlreadyTriggered(currentTenantId(), period.id))
    const reminderAvailable = Boolean(period?.isRamadan === true && !campaignExists)
    const filterButtons = FILTER_LABELS.map(([value, label]) => `<button type="button" class="notification-filter ${activeFilter === value ? 'active' : ''}" data-notification-filter="${value}">${label}${value === 'all' ? ` (${scopedItems.length})` : ` (${count(value)})`}</button>`).join('')
    const reminderButton = reminderAvailable
      ? '<button type="button" class="btn primary" data-notification-action="reminder-open">Jalankan pengingat fitrah</button>'
      : `<button type="button" class="btn" disabled>${campaignExists ? 'Pengingat periode ini sudah dipicu' : 'Pengingat tersedia pada periode Ramadhan aktif'}</button>`
    const verificationDataRows = verificationRows()
    const campaignRows = (database().notificationCampaigns || []).filter((item) => item.tenantId === currentTenantId()).slice().sort((a, b) => isoTime(b.triggeredAt) - isoTime(a.triggeredAt)).map((item) => [
      esc(prettyTime(item.triggeredAt)), esc(item.periodId), esc(item.triggerMode === 'automatic' ? 'Otomatis · 15 Ramadhan' : 'Dipicu Admin'), item.recipientCount || 0, item.jobCount || 0,
    ])
    const rows = notificationRows(items)
    return `${A.boxhead('Pusat Notifikasi Otomatis', 'Pantau antrean pesan sistem untuk transaksi, kartu Muzakki/Mustahik, dan pengingat fitrah. Template dirender per penerima dan tenant; struk transaksi dilampirkan beserta QR verifikasi pada Email maupun WhatsApp. Admin hanya dapat melihat, membuka pratinjau, serta membatalkan pesan yang belum mulai dikirim.', reminderButton)}
      <div class="cards notification-stats">
        ${A.stat('Menunggu', count('menunggu'), 'Antrean yang belum diproses', '◷')}
        ${A.stat('Sedang mengirim', count('sedang-mengirim'), 'Proses pengiriman aktif', '↗')}
        ${A.stat('Terkirim', count('terkirim'), 'Dihapus setelah 24 jam', '✓')}
        ${A.stat('Gagal', count('gagal'), 'Dihapus setelah 7 hari', '!')}
      </div>
      <section class="card notification-policy-card"><div class="card-top"><div><h3>Aturan kanal dan antrean</h3><p class="caption">Aturan operasional antrean yang diterapkan pada prototype.</p></div><span class="tag info">2 kanal</span></div>
        <div class="notification-policy-grid"><div><b>Email</b><p>Antrean email mengikuti urutan normal. Status terkirim hanya boleh dicatat setelah provider mengonfirmasi delivery.</p></div><div><b>WhatsApp</b><p>Struk/ucapan terima kasih, kartu Muzakki, kartu Mustahik setelah persetujuan spesifik, dan pengingat tahunan. Persetujuan per tujuan wajib tercatat.</p><p class="caption">Pembatasan tetap: maksimal ${WHATSAPP_DAILY_LIMIT} pesan per hari per lembaga, jeda minimal ${WHATSAPP_RECIPIENT_GAP_MS / 60000} menit untuk penerima yang sama, dan jeda global minimum ${WHATSAPP_GLOBAL_GAP_MS / 1000} detik antar-job. Worker simulasi memproses maksimal ${WHATSAPP_WORKER_BATCH_SIZE} job per siklus. Jadwal bersifat tetap/deterministik; tidak memakai jeda acak atau rotasi isi untuk menyamarkan otomasi.</p></div></div>
        <div class="alert light">OTP email dan reverse OTP WhatsApp dikelola state machine autentikasi yang terpisah dari antrean transaksi. Pengiriman Kartu Mustahik membutuhkan persetujuan khusus kartu setelah percakapan dimulai oleh penerima. Kode Admin dan rahasia verifikasi tidak disalin ke antrean notifikasi.</div>
      </section>
      <section class="card"><div class="card-top"><div><h3>Antrean notifikasi</h3><p class="caption">Setiap baris mewakili satu pesan pada satu kanal. Pilih Preview untuk melihat isi pesan lengkap.</p></div><span class="tag">${items.length} pesan</span></div><div class="notification-filters">${filterButtons}</div><div class="table-wrap">${A.table(['Dibuat', 'Penerima', 'Jenis & subjek', 'Kanal', 'Status', 'Tindakan'], rows, 'Belum ada pesan pada filter ini.')}</div></section>
      <section class="card"><div class="card-top"><div><h3>Status verifikasi akun (Email OTP / WhatsApp Reverse OTP)</h3><p class="caption">Ringkasan challenge akun yang terkait dengan lembaga aktif. Preview hanya menampilkan template; kode Reverse OTP dan token selalu disamarkan.</p></div></div>${A.table(['Dibuat', 'Pengguna & tujuan', 'Proses', 'Kanal', 'Status challenge', 'Pratinjau'], verificationDataRows, 'Belum ada challenge verifikasi akun untuk lembaga ini.')}</section>
      <section class="card"><div class="card-top"><div><h3>Riwayat pemicu pengingat Ramadhan</h3><p class="caption">Pemicu manual maupun otomatis hanya dapat dibuat sekali per periode aktif.</p></div></div>${A.table(['Waktu pemicu', 'ID periode', 'Sumber', 'Penerima', 'Antrean'], campaignRows, 'Belum ada pemicu pengingat Ramadhan.')}</section>
      <div class="alert warn">Batas prototype: data tersimpan di browser lokal. Worker server, provider email, GOWA, webhook delivery, dan scheduler backend belum tersedia, sehingga status antrean tidak boleh dianggap sebagai pesan yang benar-benar terkirim. Pemicu tanggal 15 Ramadhan berjalan saat aplikasi aktif; penjadwalan yang tetap berjalan ketika browser ditutup memerlukan backend/cron.</div>`
  }

  function onFilterClick(event) {
    const button = event.target.closest?.('[data-notification-filter]')
    if (!button) return
    activeFilter = button.dataset.notificationFilter || 'all'
    A.render()
  }
  document.addEventListener('click', handleAction)
  document.addEventListener('click', onFilterClick)
  window.addEventListener?.('focus', () => { cleanupExpiredNotifications(); runAutomaticReminderCheck() })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { cleanupExpiredNotifications(); runAutomaticReminderCheck() }
  })
  window.setInterval?.(() => { processScheduledWhatsApp(); cleanupExpiredNotifications(); runAutomaticReminderCheck() }, 60 * 1000)

  ensureCollections()
  cleanupExpiredNotifications()
  window.__SIZISNUR_NOTIFICATION_CENTER = {
    enqueue: enqueueEvent,
    renderPage,
    triggerAnnualReminder,
    runAutomaticReminderCheck,
    cleanupExpiredNotifications,
    scheduleWhatsApp: computeWhatsAppSchedule,
    processScheduledWhatsApp,
    reconcileConsentQueues,
    whatsappPolicy: { dailyLimit: WHATSAPP_DAILY_LIMIT, recipientGapMinutes: WHATSAPP_RECIPIENT_GAP_MS / 60000, globalGapSeconds: WHATSAPP_GLOBAL_GAP_MS / 1000, workerBatchSize: WHATSAPP_WORKER_BATCH_SIZE },
    previewVerification: openVerificationPreview,
    hijriDateForTenant,
  }
})()
