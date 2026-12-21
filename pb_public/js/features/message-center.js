/*
 * SiZisNur user message channels — local evaluation surface.
 * Reads the existing notification queue and verification challenges; it does
 * not send through email/WhatsApp providers or replace their business flows.
 */
(function () {
  'use strict'

  const A = window.__SiZisNurBridge
  if (!A) return

  const ui = { channel: 'email', contactId: '', messageId: '' }
  const TRANSIENT_KEY = 'sizisnur_transient_verifications_v1'
  function loadTransient() {
    try { return JSON.parse(sessionStorage.getItem(TRANSIENT_KEY) || '[]') } catch { return [] }
  }
  function saveTransient(list) {
    try { sessionStorage.setItem(TRANSIENT_KEY, JSON.stringify(list)) } catch {}
  }
  const transientVerifications = loadTransient()
  const CHANNELS = Object.freeze({
    email: { label: 'Email', icon: '✉', color: 'email' },
    whatsapp: { label: 'WhatsApp', icon: '◉', color: 'whatsapp' },
  })

  function database() { return A.db }
  function esc(value) { return A.e(value == null ? '' : String(value)) }
  function stamp(value) {
    const date = new Date(value || '')
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  }
  function normalize(value, channel) {
    const raw = String(value || '').trim()
    return channel === 'email' ? raw.toLowerCase() : raw.replace(/\D/g, '')
  }
  function initials(value) {
    return String(value || 'SN').trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'SN'
  }
  function accountLabel(account) {
    return A.displayName?.(account) || account?.name || account?.email || account?.phone || 'Pengguna demo'
  }
  function contacts() {
    const result = []
    const byId = new Map()
    const byDestination = new Map()
    const add = (input) => {
      const email = String(input.email || '').trim()
      const phone = String(input.phone || '').trim()
      if (!email && !phone) return null
      const id = String(input.id || `contact:${result.length}`)
      const contact = byId.get(id) || {
        id, name: input.name || 'Pengguna demo', role: input.role || 'Pengguna',
        email: '', phone: '', photoUrl: '', userId: input.userId || null, personIds: [],
        tenantIds: [], scope: input.scope || 'tenant', source: input.source || 'contact',
      }
      contact.email ||= email
      contact.phone ||= phone
      contact.photoUrl ||= String(input.photoUrl || '').trim()
      contact.name = input.name || contact.name
      contact.role = input.role || contact.role
      contact.userId ||= input.userId || null
      if (input.personId && !contact.personIds.includes(input.personId)) contact.personIds.push(input.personId)
      if (input.tenantId && !contact.tenantIds.includes(input.tenantId)) contact.tenantIds.push(input.tenantId)
      if (input.scope === 'platform') contact.scope = 'platform'
      byId.set(id, contact)
      if (email) byDestination.set(`email:${normalize(email, 'email')}`, contact)
      if (phone) byDestination.set(`whatsapp:${normalize(phone, 'whatsapp')}`, contact)
      if (!result.includes(contact)) result.push(contact)
      return contact
    }

    ;(database().users || []).filter((item) => item.active !== false).forEach((user) => {
      const memberships = (database().muzakkiMemberships || []).filter((item) => item.userId === user.id)
      const person = memberships.map((membership) => (database().persons || []).find((item) => item.id === membership.personId && item.tenantId === membership.tenantId)).find(Boolean)
      add({
        id: `user:${user.id}`, userId: user.id, name: accountLabel(user), role: user.role,
        email: user.email || person?.email, phone: user.phone || person?.phone,
        photoUrl: user.photoUrl || person?.photoUrl || '', // Tambahkan ini
        personId: user.personId || person?.id, tenantId: user.tenantId || person?.tenantId,
      })
      const contact = byId.get(`user:${user.id}`)
      memberships.forEach((membership) => {
        if (!contact.personIds.includes(membership.personId)) contact.personIds.push(membership.personId)
        if (!contact.tenantIds.includes(membership.tenantId)) contact.tenantIds.push(membership.tenantId)
      })
    })

    ;(database().platformAdmins || []).filter((item) => item.active !== false).forEach((user) => {
      add({ id: `platform:${user.id}`, userId: user.id, name: accountLabel(user), role: 'Admin SiZisNur', email: user.email, phone: user.phone, photoUrl: user.photoUrl || '', scope: 'platform' })
    })

    ;(database().persons || []).forEach((person) => {
      const linkedMembership = (database().muzakkiMemberships || []).find((item) => item.tenantId === person.tenantId && item.personId === person.id)
      const linkedUser = linkedMembership && (database().users || []).find((item) => item.id === linkedMembership.userId)
      if (linkedUser) {
        const existing = byId.get(`user:${linkedUser.id}`)
        if (existing) {
          if (!existing.email) existing.email = String(person.email || '')
          if (!existing.phone) existing.phone = String(person.phone || '')
          if (!existing.personIds.includes(person.id)) existing.personIds.push(person.id)
          if (!existing.tenantIds.includes(person.tenantId)) existing.tenantIds.push(person.tenantId)
          if (person.email) byDestination.set(`email:${normalize(person.email, 'email')}`, existing)
          if (person.phone) byDestination.set(`whatsapp:${normalize(person.phone, 'whatsapp')}`, existing)
        }
        return
      }
      add({ id: `person:${person.id}`, name: A.displayName?.(person, person.name) || person.name || 'Penerima layanan', role: person.type || 'Kontak lembaga', email: person.email, phone: person.phone, photoUrl: person.photoUrl || '', personId: person.id, tenantId: person.tenantId, source: 'person' })
    })

    transientVerifications.forEach((item) => {
      const key = `${item.channel}:${normalize(item.destination, item.channel)}`
      if (!byDestination.has(key)) {
        add({ id: `verification:${key}`, name: item.recipientName || 'Kontak verifikasi sementara', role: 'Verifikasi aktif', email: item.channel === 'email' ? item.destination : '', phone: item.channel === 'whatsapp' ? item.destination : '', source: 'verification' })
      }
    })

    // Only expose contacts that actually appear in an existing system notification,
    // an authentication challenge, or a live verification message.
    return result.filter((item) => (item.email || item.phone) && hasInboxEntries(item))
      .sort((left, right) => left.name.localeCompare(right.name, 'id'))
  }
  function selectedContact() {
    const list = contacts()
    let chosen = list.find((item) => item.id === ui.contactId)
    if (!chosen) {
      chosen = list.find((item) => ui.channel === 'email' ? item.email : item.phone) || list[0] || null
      ui.contactId = chosen?.id || ''
    }
    if (chosen && !(ui.channel === 'email' ? chosen.email : chosen.phone)) {
      ui.channel = chosen.email ? 'email' : 'whatsapp'
    }
    return chosen
  }
  function matchesContact(contact, channel, destination, accountId, personId, tenantId) {
    if (!contact) return false
    if (accountId && contact.userId && accountId === contact.userId) return true
    if (personId && contact.personIds.includes(personId)) return true
    if (tenantId && contact.tenantIds.length && !contact.tenantIds.includes(tenantId) && !(contact.scope === 'platform')) {
      // A shared/global account may still be reached by its exact, independently listed contact.
      const ownDestination = channel === 'email' ? contact.email : contact.phone
      return normalize(ownDestination, channel) === normalize(destination, channel)
    }
    const ownDestination = channel === 'email' ? contact.email : contact.phone
    return Boolean(ownDestination && normalize(ownDestination, channel) === normalize(destination, channel))
  }
  function hasInboxEntries(contact) {
    const notificationMatch = (database().notifications || []).some((item) =>
      ['email', 'whatsapp'].includes(item.channel)
      && matchesContact(contact, item.channel, item.destination, item.accountId, item.personId, item.tenantId))
    if (notificationMatch) return true
    const challengeMatch = (database().authOtpChallenges || []).some((item) =>
      ['email', 'whatsapp'].includes(item.channel)
      && matchesContact(contact, item.channel, item.destination, item.userId, null, item.tenantId))
    if (challengeMatch) return true
    const transientMatch = transientVerifications.some((item) =>
      matchesContact(contact, item.channel, item.destination, null, null, null))
    if (transientMatch) return true
    return (database().mustahikWaHandshakes || []).some((item) =>
      item.status !== 'expired' && item.status !== 'cancelled'
      && matchesContact(contact, 'whatsapp', item.destination, null, item.personId, item.tenantId))
  }
  function hasActiveAuthFlow(challengeId) {
    const flow = A.state.authFlow
    return Boolean(flow && (flow.challengeIds || []).includes(challengeId))
  }
  function activeTransient(challengeId) {
    return transientVerifications.find((item) => item.challengeId === challengeId) || null
  }
  function getMessages(contact, channel) {
    if (!contact) return []
    if (channel === 'whatsapp') window.__SIZISNUR_NOTIFICATION_CENTER?.processScheduledWhatsApp?.()
    const messages = []
    ;(database().notifications || []).forEach((item) => {
      if (item.channel !== channel) return
      if (channel === 'whatsapp' && ['menunggu', 'terjadwal'].includes(item.status) && item.scheduledAt && new Date(item.scheduledAt).getTime() > Date.now()) return
      if (!matchesContact(contact, channel, item.destination, item.accountId, item.personId, item.tenantId)) return
      const simulation = item.simulation || {}
      messages.push({
        id: `notification:${item.id}`, kind: 'notification', record: item,
        subject: item.subject || item.eventLabel || 'Pesan dari SiZisNur', body: item.message || 'Isi pesan belum tersedia.',
        createdAt: item.createdAt || item.date, channel, readAt: simulation.readAt || null,
        replies: Array.isArray(simulation.replies) ? simulation.replies : [],
        inboxMode: simulation.inboxMode || (channel === 'whatsapp' && item.consent === false ? 'blocked-consent' : 'available'),
        queueStatus: item.status || 'menunggu', eventLabel: item.eventLabel || item.eventType || 'Notifikasi sistem',
        attachmentLabel: item.metadata?.attachmentLabel || '', referenceLabel: item.metadata?.referenceLabel || item.sourceRef || '',
        cardImageMarkup: item.metadata?.cardImageMarkup || item.cardImageMarkup || '',
        receiptMarkup: item.metadata?.receiptMarkup || item.receiptMarkup || '',
        receiptAttachment: item.metadata?.receiptAttachment || item.receiptAttachment || null,
        attachments: Array.isArray(item.attachments) ? item.attachments : [],
      })
    })

    const challenges = (database().authOtpChallenges || []).filter((item) => item.channel === channel
      && matchesContact(contact, channel, item.destination, item.userId, null, item.tenantId))
    challenges.forEach((challenge) => {
      const transient = activeTransient(challenge.id)
      const waPreview = channel === 'whatsapp' ? window.__SIZISNUR_WA_MAGIC_LINK?.getSimulationMessage?.(challenge.id) : null
      messages.push({
        id: `challenge:${challenge.id}`, kind: 'verification', record: challenge, challenge,
        subject: channel === 'email' ? 'Kode OTP verifikasi SiZisNur' : (challenge.verificationMode === 'reverse-otp-oob-simulation' ? 'Verifikasi akun · Reverse OTP' : 'Verifikasi WhatsApp SiZisNur'),
        body: channel === 'email'
          ? 'Gunakan kode enam digit untuk menyelesaikan proses verifikasi akun.'
          : challenge.verificationMode === 'reverse-otp-oob-simulation'
            ? 'Kirim kode dari halaman verifikasi akun melalui chat WhatsApp ini. Pesan harus berasal dari nomor yang sedang diverifikasi.'
            : 'Alur verifikasi WhatsApp lama; mulai ulang verifikasi untuk menggunakan Reverse OTP.',
        code: challenge.code || transient?.code || '', reverseOtp: challenge.verificationMode === 'reverse-otp-oob-simulation' || Boolean(transient?.reverseOtp), magicLink: transient?.magicLink || waPreview?.magic_link || '',
        token: transient?.token || waPreview?.token || '', onVerify: transient?.onVerify, onConfirm: transient?.onConfirm,
        createdAt: challenge.createdAt, channel, readAt: challenge.mailboxReadAt || transient?.readAt || null,
        replies: Array.isArray(challenge.mailboxReplies) ? challenge.mailboxReplies : (transient?.replies || []),
        systemReplies: Array.isArray(challenge.mailboxSystemReplies) ? challenge.mailboxSystemReplies : (transient?.systemReplies || []),
        status: challenge.status, purpose: challenge.purpose, expiresAt: challenge.expiresAt,
        available: challenge.status === 'active' && Date.now() <= new Date(challenge.expiresAt || 0).getTime(),
        flowAvailable: hasActiveAuthFlow(challenge.id),
      })
    })

    transientVerifications.forEach((item) => {
      if (item.channel !== channel || !matchesContact(contact, channel, item.destination, null, null, null)) return
      if (item.challengeId && challenges.some((challenge) => challenge.id === item.challengeId)) return
      messages.push({
        id: `transient:${item.id}`, kind: 'verification', transient: item,
        subject: channel === 'email' ? 'Kode OTP verifikasi SiZisNur' : (item.reverseOtp ? 'Verifikasi akun · Reverse OTP' : 'Verifikasi WhatsApp SiZisNur'),
        body: channel === 'email' ? 'Gunakan kode enam digit untuk menyelesaikan proses verifikasi.' : item.reverseOtp
          ? 'Kirim kode dari halaman verifikasi akun melalui chat WhatsApp ini. Pesan harus berasal dari nomor yang sedang diverifikasi.'
          : 'Alur verifikasi WhatsApp lama; mulai ulang verifikasi untuk menggunakan Reverse OTP.',
        code: item.code || '', reverseOtp: Boolean(item.reverseOtp), magicLink: item.magicLink || '', token: item.token || '',
        onVerify: item.onVerify, onConfirm: item.onConfirm, createdAt: item.createdAt,
        channel, readAt: item.readAt || null, replies: item.replies || [], systemReplies: item.systemReplies || [],
        status: item.verifiedAt ? 'verified' : 'active', purpose: item.purpose,
        expiresAt: item.expiresAt, available: !item.verifiedAt && Date.now() <= new Date(item.expiresAt || 0).getTime(),
        flowAvailable: Boolean(item.onVerify || item.onConfirm || window.__SIZISNUR_PUBLIC_INTAKE?.getSession?.()),
      })
    })

    if (channel === 'whatsapp') {
      ;(database().mustahikWaHandshakes || []).forEach((handshake) => {
        if (!matchesContact(contact, channel, handshake.destination, null, handshake.personId, handshake.tenantId)) return
        if (['expired', 'cancelled'].includes(handshake.status)) return
        messages.push({
          id: `mustahik-handshake:${handshake.id}`, kind: 'mustahik-handshake', handshake,
          subject: `Konfirmasi Kartu Mustahik · ${handshake.registrationId || handshake.mustahikId}`,
          body: window.__SIZISNUR_MUSTAHIK_WA?.conversationIntro?.(handshake) || 'Percakapan verifikasi Kartu Mustahik.',
          createdAt: handshake.createdAt, channel, readAt: handshake.readAt || null,
          replies: Array.isArray(handshake.userMessages) ? handshake.userMessages : [],
          systemReplies: Array.isArray(handshake.systemMessages) ? handshake.systemMessages : [],
          status: handshake.status, available: !['verified', 'declined', 'locked'].includes(handshake.status),
          inboxMode: 'available', queueStatus: handshake.deliveryStatus || 'menunggu-interaksi',
        })
      })
    }

    return messages.sort((left, right) => new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime())
  }
  function markRead(message) {
    if (!message || message.inboxMode === 'blocked-consent') return
    const wasUnread = !message.readAt
    const readAt = message.readAt || new Date().toISOString()
    message.readAt = readAt
    if (message.kind === 'notification') {
      const record = message.record
      record.simulation ||= { inboxMode: 'available', receivedAt: record.createdAt || record.date || readAt, replies: [] }
      record.simulation.readAt = readAt
    } else if (message.challenge) {
      message.challenge.mailboxReadAt = readAt
    } else if (message.transient) {
      message.transient.readAt = readAt
    } else if (message.handshake) {
      message.handshake.readAt = readAt
    }
    if (wasUnread) A.persist()
  }
  function findMessage(id) {
    const contact = selectedContact()
    return getMessages(contact, ui.channel).find((item) => item.id === id) || null
  }
  function sendReply(id, body) {
    const message = findMessage(id)
    const content = String(body || '').trim()
    if (!message) throw new Error('Pesan tidak lagi tersedia pada kotak demo ini.')
    if (message.inboxMode === 'blocked-consent') throw new Error('Balasan belum dapat dikirim karena persetujuan notifikasi WhatsApp belum tercatat.')
    if (!content) throw new Error('Tulis balasan terlebih dahulu.')
    if (content.length > 1000) throw new Error('Balasan maksimal 1.000 karakter.')
    const contact = selectedContact()
    if (message.handshake) {
      const handler = window.__SIZISNUR_MUSTAHIK_WA?.handleUserReply
      if (typeof handler !== 'function') throw new Error('Modul handshake WhatsApp Mustahik belum tersedia.')
      return handler(message.handshake.id, content, contact)
    }
    const reply = { id: A.id('MR'), senderName: contact?.name || 'Pengguna demo', senderAccountId: contact?.userId || null, body: content, sentAt: new Date().toISOString(), direction: 'user-to-system', status: 'diterima-simulasi' }
    if (message.kind === 'notification') {
      const record = message.record
      record.simulation ||= { inboxMode: 'available', receivedAt: record.createdAt || record.date || reply.sentAt, readAt: message.readAt || reply.sentAt, replies: [] }
      record.simulation.replies ||= []
      record.simulation.replies.push(reply)
    } else if (message.challenge) {
      message.challenge.mailboxReplies ||= []
      message.challenge.mailboxReplies.push(reply)
    } else if (message.transient) {
      message.transient.replies ||= []
      message.transient.replies.push(reply)
    }
    A.persist()
    return reply
  }
  async function actOnVerification(id, action, payload = {}) {
    const message = findMessage(id)
    if (!message || message.kind !== 'verification') throw new Error('Pesan verifikasi tidak ditemukan.')
    if (!message.available) throw new Error('Challenge verifikasi sudah selesai atau kedaluwarsa. Mulai ulang proses verifikasi.')
    if (!message.flowAvailable) throw new Error('Sesi proses verifikasi asal tidak sedang aktif pada tab ini. Kembali ke alur login/registrasi dan ulangi verifikasi untuk mengaktifkannya.')
    if (action === 'verify-email') {
      const suppliedCode = String(payload.code || '').trim()
      if (!/^\d{6}$/.test(suppliedCode)) throw new Error('Masukkan kode OTP enam digit dari pesan email.')
      const callback = message.onVerify
      if (typeof callback === 'function') await callback({ code: suppliedCode })
      else if (message.challenge && window.__SIZISNUR_AUTH?.completeOtpFlow) await window.__SIZISNUR_AUTH.completeOtpFlow({ otp: suppliedCode })
      else throw new Error('Langkah verifikasi OTP asal tidak tersedia.')
      if (message.challenge) { message.challenge.mailboxVerifiedAt = new Date().toISOString(); A.persist() }
      if (message.transient) message.transient.verifiedAt = new Date().toISOString()
      return true
    }
    if (action === 'verify-whatsapp') {
      if (!message.reverseOtp) throw new Error('Percakapan ini bukan challenge reverse OTP.')
      const supplied = String(payload.code || '').trim()
      if (!/^\d{6}$/.test(supplied)) throw new Error('Masukkan kode reverse OTP enam digit dari halaman verifikasi.')
      const contact = selectedContact()
      const expectedDestination = normalize(message.challenge?.destination || message.transient?.destination || '', 'whatsapp')
      const senderDestination = normalize(contact?.phone || '', 'whatsapp')
      if (!senderDestination || senderDestination !== expectedDestination) throw new Error('Nomor pengirim chat tidak cocok dengan nomor WhatsApp yang sedang diverifikasi.')
      if (message.challenge && window.__SIZISNUR_AUTH?.completeOtpFlow) {
        await window.__SIZISNUR_AUTH.completeOtpFlow({ reverseOtp: supplied, senderDestination: contact.phone })
      } else if (typeof message.onVerify === 'function') {
        await message.onVerify({ reverseOtp: supplied, code: supplied, senderDestination: contact.phone })
      } else if (window.__SIZISNUR_PUBLIC_INTAKE?.getSession?.()) {
        const pubSession = window.__SIZISNUR_PUBLIC_INTAKE.getSession()
        const pubCtx = window.__SIZISNUR_PUBLIC_INTAKE.currentPublicContext()
        window.__SIZISNUR_PUBLIC_INTAKE.verifyIdentityOtp({ data: { reverseOtp: supplied, senderDestination: contact.phone } }, pubSession, pubCtx)
      } else {
        throw new Error('State machine reverse OTP asal tidak tersedia.')
      }
      const reply = { id: A.id('MR'), senderName: contact?.name || 'Pengguna', body: supplied, sentAt: new Date().toISOString(), direction: 'user-to-system', status: 'diterima-simulasi' }
      if (message.challenge) {
        message.challenge.mailboxReplies ||= []
        message.challenge.mailboxReplies.push(reply)
        message.challenge.mailboxSystemReplies ||= []
        message.challenge.mailboxSystemReplies.push({ id: A.id('MR'), senderName: 'SiZisNur · Bot verifikasi', body: 'Nomor pengirim dan kode cocok. Verifikasi akun berhasil.', sentAt: new Date().toISOString(), direction: 'system-to-user' })
        message.challenge.mailboxVerifiedAt = new Date().toISOString()
      }
      if (message.transient) {
        message.transient.replies ||= []
        message.transient.replies.push(reply)
        message.transient.systemReplies ||= []
        message.transient.systemReplies.push({ id: A.id('MR'), senderName: 'SiZisNur · Bot verifikasi', body: 'Nomor pengirim dan kode cocok. Verifikasi akun berhasil.', sentAt: new Date().toISOString(), direction: 'system-to-user' })
        message.transient.verifiedAt = new Date().toISOString()
      }
      A.persist()
      return true
    }
    if (action === 'open-whatsapp') {
      const transient = message.transient || activeTransient(message.challenge?.id)
      if (transient?.onConfirm) {
        ui.messageId = id
        ui.linkOpened = true
        return 'confirmation-ready'
      }
      const challenge = message.challenge
      if (challenge && window.__SIZISNUR_AUTH?.openWhatsAppMagicLinkMessage) {
        window.__SIZISNUR_AUTH.openWhatsAppMagicLinkMessage(challenge)
        return 'modal-opened'
      }
      throw new Error('Aksi tautan verifikasi lama tidak tersedia. Mulai ulang proses dengan Reverse OTP.')
    }
    if (action === 'confirm-whatsapp') {
      const transient = message.transient || activeTransient(message.challenge?.id)
      const callback = message.onConfirm || transient?.onConfirm
      if (typeof callback !== 'function') throw new Error('Aksi konfirmasi verifikasi lama tidak tersedia.')
      await callback({ token: message.token, method: 'POST' })
      if (message.challenge) { message.challenge.mailboxVerifiedAt = new Date().toISOString(); A.persist() }
      if (transient) transient.verifiedAt = new Date().toISOString()
      ui.linkOpened = false
      return true
    }
    return false
  }
  function recordVerificationMessage(input = {}) {
    const channel = input.channel === 'whatsapp' ? 'whatsapp' : 'email'
    const destination = String(input.destination || '').trim()
    if (!destination) return null
    const challengeId = String(input.challengeId || '')
    const existing = transientVerifications.find((item) => challengeId && item.challengeId === challengeId)
    const item = existing || { id: A.id('MSG'), replies: [] }
    Object.assign(item, {
      channel, destination, challengeId, purpose: input.purpose || 'Verifikasi kontak',
      recipientName: input.recipientName || '', code: input.code || '', reverseOtp: Boolean(input.reverseOtp), magicLink: input.magicLink || '',
      token: input.token || '', onVerify: input.onVerify, onConfirm: input.onConfirm,
      createdAt: input.createdAt || new Date().toISOString(), expiresAt: input.expiresAt || new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    })
    if (!existing) transientVerifications.unshift(item)
    while (transientVerifications.length > 50) transientVerifications.pop()
    saveTransient(transientVerifications)
    return item.id
  }
  function markVerificationCompleted(challengeId) {
    const item = activeTransient(challengeId)
    if (item) item.verifiedAt = new Date().toISOString()
    const challenge = (database().authOtpChallenges || []).find((record) => record.id === challengeId)
    if (challenge) challenge.mailboxVerifiedAt = new Date().toISOString()
    saveTransient(transientVerifications)
    A.persist()
  }
  function messageTimeLabel(message) { return stamp(message.createdAt) }
  function messagePreview(message) {
    if (message.kind === 'verification') return message.channel === 'email' ? 'Kode OTP · Verifikasi akun' : (message.reverseOtp ? 'Reverse OTP · Pesan masuk pengguna' : 'Verifikasi WhatsApp · kompatibilitas lama')
    if (message.kind === 'mustahik-handshake') return 'Persetujuan awal · YA / TIDAK · kode Admin'
    return String(message.body || '').replace(/\s+/g, ' ').slice(0, 94)
  }
  function messageStatusLabel(message) {
    if (message.kind === 'mustahik-handshake') return ({
      'waiting-start': 'Menunggu pesan awal pengguna', 'waiting-consent': 'Menunggu YA / TIDAK',
      'waiting-code': 'Menunggu kode admin', verified: 'Terverifikasi', declined: 'Ditolak penerima',
      locked: 'Terkunci', expired: 'Kedaluwarsa',
    })[message.status] || 'Percakapan simulasi'
    if (message.kind === 'verification') {
      if (message.status === 'verified' || message.transient?.verifiedAt) return 'Terverifikasi'
      if (!message.available) return 'Kedaluwarsa / selesai'
      return 'Menunggu tindakan pengguna'
    }
    if (message.inboxMode === 'blocked-consent') return 'Menunggu persetujuan'
    if (message.queueStatus === 'terjadwal') return 'Inbox demo · antrean terjadwal'
    if (message.queueStatus === 'menunggu-persetujuan') return 'Menunggu persetujuan'
    if (message.queueStatus === 'sedang-mengirim') return 'Inbox demo · antrean diproses'
    if (['gagal', 'dibatalkan'].includes(message.queueStatus)) return message.queueStatus === 'gagal' ? 'Antrean gagal' : 'Dibatalkan'
    if (message.queueStatus === 'terkirim' || message.queueStatus === 'simulasi-terkirim') return `Inbox demo · status antrean ${message.queueStatus}`
    return `Inbox demo · antrean ${message.queueStatus || 'menunggu'}`
  }
  function renderChannelTabs(contact) {
    return Object.keys(CHANNELS).map((channel) => {
      const count = getMessages(contact, channel).filter((message) => !message.readAt).length
      const disabled = !(channel === 'email' ? contact?.email : contact?.phone)
      return `<button type="button" class="mc-channel-tab ${ui.channel === channel ? 'active' : ''} ${channel}" data-message-action="channel" data-channel="${channel}" ${disabled ? 'disabled' : ''}><span>${CHANNELS[channel].icon}</span><span>${CHANNELS[channel].label}</span><small>${count}</small></button>`
    }).join('')
  }
  function renderMessageRows(messages, selectedId) {
    if (!messages.length) return '<div class="mc-empty-list"><span>✉</span><b>Belum ada pesan di kanal ini</b><p>Pesan muncul ketika alur sistem membuat Email OTP, challenge Reverse OTP, percakapan handshake kartu, struk, kartu, atau pengingat untuk kontak terpilih.</p></div>'
    return messages.map((message) => `<button type="button" class="mc-message-row ${selectedId === message.id ? 'selected' : ''} ${message.readAt ? '' : 'unread'}" data-message-action="open-message" data-message-id="${esc(message.id)}">
      <span class="mc-message-avatar ${message.channel}">${message.kind === 'verification' ? (message.channel === 'email' ? '✓' : '↗') : 'SN'}</span>
      <span class="mc-message-row-copy"><span class="mc-message-row-top"><b>${esc(message.kind === 'verification' ? 'SiZisNur · Verifikasi' : 'SiZisNur')}</b><time>${esc(messageTimeLabel(message))}</time></span><strong>${esc(message.subject)}</strong><small>${esc(messagePreview(message))}</small></span>
      ${message.readAt ? '' : '<i class="mc-unread-dot" aria-label="Belum dibaca"></i>'}
    </button>`).join('')
  }
  function renderReplies(message) {
    const entries = [...(message.replies || []), ...(message.systemReplies || [])].sort((a, b) => new Date(a.sentAt || 0).getTime() - new Date(b.sentAt || 0).getTime())
    if (!entries.length) return ''
    return `<div class="mc-replies">${entries.map((reply) => `<div class="mc-reply-bubble ${reply.direction === 'system-to-user' ? 'incoming' : 'outgoing'}"><div><b>${esc(reply.senderName || 'Pengguna')}</b><time>${esc(stamp(reply.sentAt))}</time></div><p>${esc(reply.body || '')}</p>${reply.linkToken ? `<button type="button" class="btn sm primary" data-message-action="open-mustahik-link" data-session-id="${esc(reply.sessionId || '')}">Buka tautan verifikasi</button>` : ''}<small>${reply.direction === 'system-to-user' ? 'Balasan sistem simulasi' : 'Pesan pengguna · simulasi lokal'}</small></div>`).join('')}</div>`
  }
  function renderReplyForm(message, disabled = false) {
    if (disabled) return '<div class="alert light">Balasan dinonaktifkan karena pesan belum tersedia pada simulasi kanal.</div>'
    return `<form class="mc-reply-form" data-message-reply="${esc(message.id)}"><label for="mc-reply-${esc(message.id)}">Balas ke sistem SiZisNur</label><textarea id="mc-reply-${esc(message.id)}" name="reply" maxlength="1000" rows="3" placeholder="Tulis balasan atau konfirmasi penerimaan pesan…" required></textarea><div><small>Balasan dicatat lokal dan terlihat pada monitoring Notifikasi Admin.</small><button type="submit" class="btn primary sm">Kirim balasan ↗</button></div></form>`
  }
  function renderVerificationMessage(message) {
    const active = message.available && message.flowAvailable
    if (message.channel === 'email') {
      const code = message.available && message.code ? `<div class="mc-otp-code"><small>KODE OTP SIMULASI</small><strong>${esc(message.code)}</strong><button type="button" class="btn sm" data-message-action="copy-code" data-message-id="${esc(message.id)}">Salin kode</button></div>` : '<div class="alert light">Kode sudah tidak aktif atau telah digunakan. Mulai ulang proses verifikasi untuk mendapatkan kode baru.</div>'
      const verify = active
        ? `<form class="mc-otp-entry" data-message-otp="${esc(message.id)}"><label for="mc-otp-${esc(message.id)}">Masukkan kode OTP untuk diverifikasi</label><div><input id="mc-otp-${esc(message.id)}" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" minlength="6" placeholder="6 digit kode OTP" aria-label="Masukkan enam digit kode OTP" required><button type="submit" class="btn primary">Verifikasi OTP</button></div><small>Kode akan diperiksa oleh proses autentikasi asli, termasuk batas percobaan dan kedaluwarsa.</small></form>`
        : `<div class="alert light">Sesi verifikasi asal tidak aktif pada tab ini atau challenge telah selesai. Ulangi proses melalui Login / Registrasi untuk mengaktifkannya.</div>`
      return `<div class="mc-mail-message"><div class="mc-sender-line"><span class="mc-sender-avatar">SN</span><div><b>SiZisNur · Sistem Verifikasi</b><small>Kepada: ${esc(message.record?.destination || message.transient?.destination || selectedContact()?.email || '')}</small></div><time>${esc(messageTimeLabel(message))}</time></div><h2>${esc(message.subject)}</h2><p>Assalamu'alaikum,</p><p>${esc(message.body)}</p>${code}<p class="mc-message-footnote">Kode berlaku 5 menit, maksimal 5 percobaan, dan dibatasi jumlah kirim ulang sesuai state machine autentikasi.</p>${verify}${renderReplies(message)}${renderReplyForm(message)}</div>`
    }
    if (message.reverseOtp) {
      const reverseForm = active
        ? `<form class="mc-reply-form mc-reverse-otp-form" data-message-reverse-otp="${esc(message.id)}"><label for="mc-reverse-${esc(message.id)}">Kirim kode reverse OTP dari halaman verifikasi</label><div class="mc-inline-entry"><input id="mc-reverse-${esc(message.id)}" name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off" placeholder="6 digit kode" required><button type="submit" class="btn primary">Kirim ke SiZisNur ↗</button></div><small>Pesan diproses sebagai pesan masuk dari ${esc(selectedContact()?.phone || 'nomor kontak terpilih')}. Kode tidak ditampilkan di chat.</small></form>`
        : '<div class="alert light">Challenge tidak aktif atau sesi asal telah selesai.</div>'
      return `<div class="mc-wa-thread"><div class="mc-wa-day">${esc(messageTimeLabel(message))}</div><div class="mc-wa-bubble incoming"><small>SiZisNur · Bot verifikasi</small><p>${esc(message.body)}</p><div class="mc-wa-actions">${reverseForm}</div><time>${esc(messageTimeLabel(message))}</time></div>${renderReplies(message)}</div>`
    }
    const linkReady = Boolean(message.magicLink && message.token)
    const opened = Boolean(ui.linkOpened && ui.messageId === message.id)
    const linkControls = active && linkReady
      ? opened
        ? `<div class="mc-link-confirm"><b>Halaman konfirmasi tautan terbuka</b><p>Token belum digunakan. Konfirmasi hanya diproses setelah tindakan pengguna ini.</p><button type="button" class="btn primary" data-message-action="confirm-whatsapp" data-message-id="${esc(message.id)}">Konfirmasi verifikasi lama</button></div>`
        : `<button type="button" class="btn primary" data-message-action="open-whatsapp" data-message-id="${esc(message.id)}">Buka tautan verifikasi</button>`
      : `<button type="button" class="btn" disabled>${message.available ? 'Tautan tidak tersedia pada tab ini' : 'Tautan kedaluwarsa / telah dipakai'}</button>`
    return `<div class="mc-wa-thread"><div class="mc-wa-day">${esc(messageTimeLabel(message))}</div><div class="mc-wa-bubble incoming"><small>SiZisNur · Sistem Verifikasi</small><p>${esc(message.body)}</p>${linkReady ? '<div class="mc-link-preview"><b>🔗 Tautan verifikasi sekali pakai</b><small>Token disimpan sebagai bagian dari sesi simulasi lokal.</small></div>' : ''}<div class="mc-wa-actions">${linkControls}</div><time>${esc(messageTimeLabel(message))}</time></div>${renderReplies(message)}${renderReplyForm(message)}</div>`
  }
  function renderNotificationMessage(message) {
    const blocked = message.inboxMode === 'blocked-consent'
    const queueStatus = messageStatusLabel(message)
    const attachment = !blocked && message.attachmentLabel ? `<div class="mc-attachment"><span>▧</span><div><b>${esc(message.attachmentLabel)}</b><small>${esc(message.referenceLabel || 'Lampiran dari data sistem')}</small></div></div>` : ''
    const cardPreview = !blocked && message.cardImageMarkup ? `<div class="mc-card-preview">${message.cardImageMarkup}</div>` : ''
    const receipt = !blocked && message.receiptMarkup && message.receiptAttachment
      ? `<section class="mc-receipt-attachment"><div class="mc-receipt-attachment-head"><div><b>Struk transaksi digital</b><small>Termasuk QR verifikasi yang terikat pada transaksi ${esc(message.receiptAttachment.serial || message.referenceLabel || '')}.</small></div><span class="mc-attachment-badge">PDF / PNG</span></div><div class="mc-receipt-document">${message.receiptMarkup}</div><div class="mc-receipt-actions"><button type="button" class="btn sm primary" data-message-action="download-receipt-png" data-message-id="${esc(message.id)}">Unduh struk + QR (PNG)</button><button type="button" class="btn sm" data-message-action="print-receipt-pdf" data-message-id="${esc(message.id)}">Cetak / Simpan PDF</button></div><small class="mc-receipt-note">QR pada lampiran sama dengan QR transaksi SiZisNur. Jika transaksi dibatalkan atau kedaluwarsa kemudian, sistem verifikasi tetap menolak token tersebut.</small></section>`
      : ''
    const blockedMessage = 'Pesan dan lampirannya belum tersedia pada simulasi WhatsApp karena persetujuan transaksional belum tercatat.'
    const replyDisabled = blocked || ['gagal', 'dibatalkan'].includes(message.queueStatus)
    // Tambahkan percabangan khusus untuk kanal WhatsApp
    if (message.channel === 'whatsapp') {
      return `<div class="mc-wa-thread">
        <div class="mc-wa-day">${esc(messageTimeLabel(message))}</div>
        <div class="mc-wa-bubble incoming">
          <small>SiZisNur · ${esc(message.eventLabel)}</small>
          <p class="mc-message-body" style="white-space: pre-line;">${esc(blocked ? blockedMessage : message.body)}</p>
          ${attachment}
          ${cardPreview}
          ${receipt}
          <time>${esc(messageTimeLabel(message))}</time>
        </div>
        ${renderReplies(message)}
        ${renderReplyForm(message, replyDisabled)}
      </div>`
    }
    // Tampilan default untuk kanal Email
    return `<div class="mc-mail-message"><div class="mc-sender-line"><span class="mc-sender-avatar">SN</span><div><b>SiZisNur · Sistem</b><small>Kepada: ${esc(message.record.destination || '')}</small></div><time>${esc(messageTimeLabel(message))}</time></div><div class="mc-message-status"><span>${esc(queueStatus)}</span><span>${esc(message.eventLabel)}</span></div><h2>${esc(message.subject)}</h2><p class="mc-message-body">${esc(blocked ? blockedMessage : message.body)}</p>${attachment}${cardPreview}${receipt}${renderReplies(message)}${renderReplyForm(message, replyDisabled)}</div>`
  }
  function renderReader(message, contact) {
    if (!message) return '<div class="mc-reader-empty"><span>✉</span><b>Pilih pesan untuk dibaca</b><p>Isi pesan dan riwayat balasan akan tampil di sini.</p></div>'
    const content = message.kind === 'verification' ? renderVerificationMessage(message)
      : message.kind === 'mustahik-handshake' ? (window.__SIZISNUR_MUSTAHIK_WA?.renderUserThread?.(message.handshake, contact) || '<div class="alert light">Percakapan Kartu Mustahik belum tersedia.</div>')
        : renderNotificationMessage(message)
    const typeLabel = message.kind === 'verification' ? 'PESAN VERIFIKASI' : message.kind === 'mustahik-handshake' ? 'HANDSHAKE KARTU MUSTAHIK' : 'PESAN SISTEM'
    const verifyClass = message.kind === 'verification' || message.kind === 'mustahik-handshake'
    return `<header class="mc-reader-head"><div><small>${typeLabel}</small><h1>${esc(message.subject)}</h1></div><span class="mc-status-pill ${verifyClass ? 'verify' : message.inboxMode === 'blocked-consent' ? 'blocked' : 'available'}">${esc(messageStatusLabel(message))}</span></header><div class="mc-reader-content" data-message-contact-name="${esc(contact?.name || '')}">${content}</div>`
  }
  function renderPage() {
    const allContacts = contacts()
    const contact = selectedContact()
    if (!contact) {
      return `<main class="mc-page"><header class="mc-topbar"><a class="mc-brand" href="/"><img src="assets/sizisnur-logo-mark.png" alt=""><b>SiZisNur</b><small>Kanal Pesan Demo</small></a><button class="btn" data-message-action="back-demo">Kembali ke Akses Demo</button></header><section class="mc-no-contacts"><span>✉</span><h1>Belum ada kontak demo</h1><p>Tambahkan kontak email atau WhatsApp pada pengguna / person simulasi untuk menampilkan kotak pesan.</p></section></main>`
    }
    const contactOptions = allContacts.filter((item) => item.email || item.phone).map((item) => `<option value="${esc(item.id)}" ${item.id === contact.id ? 'selected' : ''}>${esc(item.name)} · ${esc(item.role)}</option>`).join('')
    let messages = getMessages(contact, ui.channel)
    let selected = messages.find((item) => item.id === ui.messageId) || messages[0] || null
    if (selected) {
      ui.messageId = selected.id
      markRead(selected)
      messages = getMessages(contact, ui.channel)
      selected = messages.find((item) => item.id === selected.id) || selected
    } else ui.messageId = ''
    const unreadCount = messages.filter((item) => !item.readAt).length
    const destination = ui.channel === 'email' ? contact.email : contact.phone
    const queueNotReceived = messages.filter((item) => item.inboxMode === 'blocked-consent').length
    const channelTitle = ui.channel === 'email' ? 'Kotak Masuk' : 'Chat'
    const contextNote = ui.channel === 'email'
      ? 'Tampilan bergaya Gmail untuk simulasi pesan SiZisNur.'
      : 'Tampilan percakapan bergaya WhatsApp untuk simulasi pesan SiZisNur.'
    return `<main class="mc-page mc-${ui.channel}">
      <header class="mc-topbar">
        <a class="mc-brand" href="/" aria-label="SiZisNur"><img src="assets/sizisnur-logo-mark.png" alt=""><b>SiZisNur</b><small>Kanal Pesan Demo</small></a>
        <div class="mc-topbar-note"><span class="mc-live-dot"></span> SIMULASI LOKAL · BUKAN PROVIDER PRODUKSI</div>
        <button type="button" class="btn sm" data-message-action="back-demo">← Akses Demo Langsung</button>
      </header>
      <div class="mc-layout">
        <aside class="mc-sidebar">
          <div class="mc-sidebar-title"><span>AKUN PENERIMA</span> ${A.profileAvatarMarkup ? A.profileAvatarMarkup(contact, 'mc-avatar') : `<span class="mc-avatar">${esc(initials(contact.name))}</span>`}</div>
          <label class="mc-contact-label" for="mc-contact-select">Buka kanal sebagai pengguna</label>
          <select id="mc-contact-select" data-message-contact>${contactOptions}</select>
          <div class="mc-contact-card"><b>${esc(contact.name)}</b><small>${esc(contact.role)}${contact.tenantIds.length ? ` · ${contact.tenantIds.length} lembaga` : ''}</small><span>${esc(destination || 'Kontak tidak tersedia')}</span></div>
          <div class="mc-sidebar-section">KANAL PESAN</div>
          <nav class="mc-channel-nav" aria-label="Kanal pesan">${renderChannelTabs(contact)}</nav>
          <div class="mc-sidebar-section">FOLDER</div>
          <div class="mc-folder-row active"><span>${ui.channel === 'email' ? '▣' : '▤'} ${channelTitle}</span><b>${messages.length}</b></div>
          <div class="mc-folder-row"><span>● Belum dibaca</span><b>${unreadCount}</b></div>
          <div class="mc-sidebar-foot"><b>Catatan evaluasi</b><p>Balasan tersimpan di browser dan disinkronkan ke monitoring Admin. Tidak ada email atau WhatsApp sungguhan yang dikirim.</p></div>
        </aside>
        <section class="mc-list-panel">
          <div class="mc-list-head"><div><small>SIzISNUR · ${ui.channel.toUpperCase()}</small><h1>${channelTitle}</h1><p>${esc(contextNote)}</p></div><span>${messages.length} pesan</span></div>
          ${queueNotReceived ? `<div class="mc-consent-notice">${queueNotReceived} pesan WhatsApp belum masuk karena persetujuan transaksional belum tercatat.</div>` : ''}
          <div class="mc-message-list">${renderMessageRows(messages, selected?.id || '')}</div>
          <div class="mc-list-foot">Data berasal dari antrean dan challenge verifikasi prototype yang sama.</div>
        </section>
        <section class="mc-reader-panel">${renderReader(selected, contact)}</section>
      </div>
      <footer class="mc-footer">SiZisNur · Evaluasi alur notifikasi dan verifikasi · Seluruh interaksi hanya tersimpan lokal.</footer>
    </main>`
  }
  function navigateTo(page, options) {
    if (window.__SIZISNUR_ROUTER?.navigate) return window.__SIZISNUR_ROUTER.navigate(page, options)
    A.state.page = page
    if (page === 'login') A.state.authView = options?.view || 'demo'
    A.render()
    return true
  }
  function copyText(value) {
    const text = String(value || '')
    if (!text) throw new Error('Tidak ada kode untuk disalin.')
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text)
    const input = document.createElement('textarea')
    input.value = text
    input.setAttribute('readonly', '')
    input.style.position = 'fixed'
    input.style.opacity = '0'
    document.body.appendChild(input)
    input.select?.()
    const copied = document.execCommand?.('copy')
    input.remove?.()
    if (!copied) throw new Error('Browser tidak mengizinkan penyalinan kode.')
    return Promise.resolve()
  }
  document.addEventListener('click', async (event) => {
    const open = event.target.closest?.('[data-open-message-center]')
    if (open) {
      event.preventDefault()
      const pubSession = window.__SIZISNUR_PUBLIC_INTAKE?.getSession?.()
      const authFlow = A.state.authFlow
      const targetPhone = pubSession?.otpChallenges?.[0]?.destination || (authFlow?.channel === 'whatsapp' ? findMessage(`challenge:${authFlow.challengeIds?.[0]}`)?.record?.destination : '')
      if (targetPhone) {
        ui.channel = 'whatsapp'
        const matched = contacts().find((c) => normalize(c.phone, 'whatsapp') === normalize(targetPhone, 'whatsapp'))
        if (matched) ui.contactId = matched.id
      }
      navigateTo('message-center')
      return
    }
    const button = event.target.closest?.('[data-message-action]')
    if (!button) return
    event.preventDefault()
    const action = button.dataset.messageAction
    const id = button.dataset.messageId || ''
    try {
      if (action === 'back-demo') { navigateTo('login', { view: 'demo' }); return }
      if (action === 'download-receipt-png' || action === 'print-receipt-pdf') {
        const message = findMessage(id)
        const attachment = message?.kind === 'notification' ? message.receiptAttachment : null
        if (!attachment || message.inboxMode === 'blocked-consent') throw new Error('Lampiran struk belum tersedia pada kanal penerima ini.')
        const actions = window.__SIZISNUR_RECEIPT_ACTIONS
        if (!actions) throw new Error('Fungsi unduh struk belum tersedia. Muat ulang aplikasi lalu buka kembali pesan.')
        const reference = { transactionId: attachment.transactionId, tenantId: attachment.tenantId, personId: attachment.personId }
        if (action === 'download-receipt-png') {
          await actions.downloadPng(reference)
          A.toast('Struk transaksi beserta QR verifikasi diunduh sebagai PNG.', 'success')
        } else {
          actions.printPdf(reference)
          A.toast('Struk transaksi dibuka untuk dicetak atau disimpan sebagai PDF.', 'success')
        }
        return
      }
      if (action === 'channel') {
        ui.channel = button.dataset.channel === 'whatsapp' ? 'whatsapp' : 'email'
        ui.messageId = ''
        A.render()
        return
      }
      if (action === 'open-message') {
        ui.messageId = id
        A.render()
        return
      }
      if (action === 'copy-code') {
        const message = findMessage(id)
        await copyText(message?.code)
        A.toast('Kode OTP disalin dari kotak pesan demo.', 'success')
        return
      }
      if (action === 'verify-whatsapp') {
      if (!message.reverseOtp) throw new Error('Percakapan ini bukan challenge reverse OTP.')
      const supplied = String(payload.code || '').trim()
      if (!/^\d{6}$/.test(supplied)) throw new Error('Masukkan kode reverse OTP enam digit dari halaman verifikasi.')
      const contact = selectedContact()
      const expectedDestination = normalize(message.challenge?.destination || message.transient?.destination || '', 'whatsapp')
      const senderDestination = normalize(contact?.phone || '', 'whatsapp')
      if (!senderDestination || senderDestination !== expectedDestination) throw new Error('Nomor pengirim chat tidak cocok dengan nomor WhatsApp yang sedang diverifikasi.')
      if (message.challenge && window.__SIZISNUR_AUTH?.completeOtpFlow) {
        await window.__SIZISNUR_AUTH.completeOtpFlow({ reverseOtp: supplied, senderDestination: contact.phone })
      } else if (typeof message.onVerify === 'function') {
        await message.onVerify({ reverseOtp: supplied, code: supplied, senderDestination: contact.phone })
      } else if (window.__SIZISNUR_PUBLIC_INTAKE?.getSession?.()) {
        const pubSession = window.__SIZISNUR_PUBLIC_INTAKE.getSession()
        const pubCtx = window.__SIZISNUR_PUBLIC_INTAKE.currentPublicContext()
        window.__SIZISNUR_PUBLIC_INTAKE.verifyIdentityOtp({ data: { reverseOtp: supplied, senderDestination: contact.phone } }, pubSession, pubCtx)
      } else {
        throw new Error('State machine reverse OTP asal tidak tersedia.')
      }
      const reply = { id: A.id('MR'), senderName: contact?.name || 'Pengguna', body: supplied, sentAt: new Date().toISOString(), direction: 'user-to-system', status: 'diterima-simulasi' }
      if (message.challenge) {
        message.challenge.mailboxReplies ||= []
        message.challenge.mailboxReplies.push(reply)
        message.challenge.mailboxSystemReplies ||= []
        message.challenge.mailboxSystemReplies.push({ id: A.id('MR'), senderName: 'SiZisNur · Bot verifikasi', body: 'Nomor pengirim dan kode cocok. Verifikasi akun berhasil.', sentAt: new Date().toISOString(), direction: 'system-to-user' })
        message.challenge.mailboxVerifiedAt = new Date().toISOString()
      }
      if (message.transient) {
        message.transient.replies ||= []
        message.transient.replies.push(reply)
        message.transient.systemReplies ||= []
        message.transient.systemReplies.push({ id: A.id('MR'), senderName: 'SiZisNur · Bot verifikasi', body: 'Nomor pengirim dan kode cocok. Verifikasi akun berhasil.', sentAt: new Date().toISOString(), direction: 'system-to-user' })
        message.transient.verifiedAt = new Date().toISOString()
      }
      A.persist()
      return true
    }
    if (action === 'open-whatsapp') {
        const result = await actOnVerification(id, 'open-whatsapp')
        if (result === 'confirmation-ready') A.render()
        return
      }
      if (action === 'confirm-whatsapp') {
        await actOnVerification(id, 'confirm-whatsapp')
        A.toast('Verifikasi WhatsApp lama diproses melalui callback kompatibilitas.', 'success')
        A.render()
      }
      if (action === 'open-mustahik-link') {
        const sessionId = button.dataset.sessionId || ''
        const handshake = (database().mustahikWaHandshakes || []).find((item) => item.id === sessionId)
        if (!handshake || !handshake.linkToken) throw new Error('Tautan verifikasi sudah tidak tersedia.')
        navigateTo('mustahik-wa-confirm', { token: handshake.linkToken })
      }
    } catch (error) {
      A.toast(error?.message || String(error), 'error')
    }
  })
  document.addEventListener('change', (event) => {
    const select = event.target.closest?.('[data-message-contact]')
    if (!select) return
    ui.contactId = select.value
    ui.messageId = ''
    ui.linkOpened = false
    A.render()
  })
  document.addEventListener('submit', async (event) => {
    const otpForm = event.target.closest?.('form[data-message-otp]')
    if (otpForm) {
      event.preventDefault()
      event.stopImmediatePropagation()
      const id = otpForm.dataset.messageOtp || ''
      const code = new FormData(otpForm).get('otp')
      try {
        await actOnVerification(id, 'verify-email', { code })
        A.toast('OTP diterima dan diproses oleh state machine autentikasi.', 'success')
        A.render()
      } catch (error) {
        A.toast(error?.message || String(error), 'error')
        A.render()
      }
      return
    }
    const reverseForm = event.target.closest?.('form[data-message-reverse-otp]')
    if (reverseForm) {
      event.preventDefault()
      event.stopImmediatePropagation()
      const id = reverseForm.dataset.messageReverseOtp || ''
      const code = new FormData(reverseForm).get('code')
      try {
        await actOnVerification(id, 'verify-whatsapp', { code })
        A.toast('Reverse OTP cocok dengan nomor pengirim. Akun berhasil diverifikasi.', 'success')
        A.render()
      } catch (error) {
        A.toast(error?.message || String(error), 'error')
        A.render()
      }
      return
    }
    const form = event.target.closest?.('form[data-message-reply]')
    if (!form) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const id = form.dataset.messageReply || ''
    const body = new FormData(form).get('reply')
    try {
      sendReply(id, body)
      A.toast('Pesan dikirim pada simulasi percakapan WhatsApp.', 'success')
      A.render()
    } catch (error) {
      A.toast(error?.message || String(error), 'error')
    }
  }, true)

  const previousRender = A.render
  A.set('render', function renderWithMessageCenter(...args) {
    if (A.state.page !== 'message-center') return previousRender.apply(this, args)
    document.body.classList.toggle('dark', window.localStorage?.getItem(A.THEMEKEY || 'sizisnur_theme') === 'dark')
    const root = document.getElementById('app')
    if (root) root.innerHTML = renderPage()
    const modalRoot = document.getElementById('modal-root')
    if (modalRoot) modalRoot.innerHTML = ''
  })

  window.__SIZISNUR_MESSAGE_CENTER = {
    renderPage, contacts, getMessages, sendReply, recordVerificationMessage,
    markVerificationCompleted, actOnVerification,
    get transientVerifications() { return transientVerifications.slice() },
    get selected() { return { contactId: ui.contactId, channel: ui.channel, messageId: ui.messageId } },
    setChannel(channel) { ui.channel = channel === 'whatsapp' ? 'whatsapp' : 'email'; ui.messageId = '' },
    setContact(id) { ui.contactId = id; ui.messageId = '' },
  }
})()
