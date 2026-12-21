/*
 * Mustahik WhatsApp consent + two-factor card handshake.
 * Local prototype only: no GOWA HTTP calls or provider delivery are performed here.
 * Real inbound sender verification and token storage must be implemented server-side.
 */
(function () {
  'use strict'

  const A = window.__SiZisNurBridge
  if (!A) return

  const SESSION_TTL_MS = 24 * 60 * 60 * 1000
  const CODE_TTL_MS = 10 * 60 * 1000
  const MAX_ATTEMPTS = 5

  function db() { return A.db }
  function esc(value) { return A.e(value == null ? '' : String(value)) }
  function now() { return new Date().toISOString() }
  function normalizePhone(value) { return String(value || '').replace(/\D/g, '') }
  function maskPhone(value) {
    const digits = normalizePhone(value)
    return digits.length > 6 ? `${digits.slice(0, 3)}••••${digits.slice(-3)}` : '••••••'
  }
  function activeUser() { return A.user?.() || null }
  function randomBytes(length) {
    const bytes = new Uint8Array(length)
    if (!window.crypto?.getRandomValues) throw new Error('Browser tidak menyediakan Web Crypto. Gunakan browser modern untuk membuat token handshake yang aman.')
    window.crypto.getRandomValues(bytes)
    return bytes
  }
  function createCode() {
    const bytes = randomBytes(4)
    const value = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0
    return String(value % 1000000).padStart(6, '0')
  }
  function createToken() {
    return Array.from(randomBytes(32), (value) => value.toString(16).padStart(2, '0')).join('')
  }
  function sessions() {
    db().mustahikWaHandshakes ||= []
    return db().mustahikWaHandshakes
  }
  function scopedMustahik(id, tenantId) {
    return (db().mustahiks || []).find((item) => item.id === id && item.tenantId === tenantId) || null
  }
  function personFor(mustahik) {
    return (db().persons || []).find((item) => item.id === mustahik?.personId && item.tenantId === mustahik?.tenantId) || null
  }
  function requireAdmin(tenantId) {
    const user = activeUser()
    if (!user || user.role !== 'Admin' || user.scope === 'platform') throw new Error('Hanya Admin lembaga yang dapat mengelola handshake WhatsApp Kartu Mustahik.')
    if (user.tenantId !== tenantId || A.tenantId?.() !== tenantId) throw new Error('Sesi Admin tidak berada pada lembaga pemilik data Mustahik ini.')
    return user
  }
  function formatTime(value) {
    const date = new Date(value || '')
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  }
  function appendSystem(session, body, extra = {}) {
    session.systemMessages ||= []
    const item = {
      id: A.id('WAM'), senderName: 'SiZisNur · Bot simulasi', body,
      sentAt: now(), direction: 'system-to-user', ...extra,
    }
    session.systemMessages.push(item)
    return item
  }
  function appendUser(session, contact, body) {
    session.userMessages ||= []
    const item = {
      id: A.id('WAM'), senderName: contact?.name || 'Pengguna',
      senderPhone: String(contact?.phone || ''), body, sentAt: now(), direction: 'user-to-system',
    }
    session.userMessages.push(item)
    return item
  }
  function conversationIntro(session) {
    if (!session) return 'Percakapan tidak tersedia.'
    if (session.status === 'waiting-start') return 'Percakapan belum dimulai. Tidak ada pesan outbound. Kirim START untuk memulai dari nomor WhatsApp penerima.'
    if (session.status === 'waiting-consent') return 'Konfirmasi persetujuan spesifik Kartu Mustahik. Balas YA atau TIDAK.'
    if (session.status === 'waiting-code') return 'Persetujuan diterima. Buka tautan verifikasi dan masukkan kode yang disampaikan Admin melalui jalur terpisah.'
    if (session.status === 'verified' && session.consentRevokedAt) return 'Handshake selesai; persetujuan WhatsApp telah dicabut. Antrean yang belum diproses dibatalkan.'
    if (session.status === 'verified') return 'Handshake selesai. Kartu telah diterbitkan dan antrean WA mengikuti jadwal terkontrol. Kirim STOP untuk mencabut izin dan membatalkan antrean yang belum diproses.'
    if (session.status === 'declined') return 'Penerima menolak atau menghentikan percakapan. Kartu tidak dikirim melalui WhatsApp.'
    if (session.status === 'locked') return 'Sesi terkunci karena batas percobaan kode tercapai.'
    if (session.status === 'expired') return 'Sesi verifikasi telah kedaluwarsa.'
    return 'Percakapan verifikasi Kartu Mustahik.'
  }
  function existingActive(mustahikId, tenantId) {
    const activeStates = new Set(['waiting-start', 'waiting-consent', 'waiting-code'])
    return sessions().find((item) => item.mustahikId === mustahikId && item.tenantId === tenantId && activeStates.has(item.status) && Date.parse(item.expiresAt || '') > Date.now()) || null
  }
  function adminModalMarkup(session) {
    const mustahik = scopedMustahik(session.mustahikId, session.tenantId)
    const person = personFor(mustahik)
    const codeVisible = session.adminCode && session.status !== 'verified' && session.status !== 'declined' && session.status !== 'locked' && session.status !== 'expired'
    return `<div class="mustahik-wa-admin-panel">
      <div class="alert light"><b>Sesi handshake dibuat.</b> Tidak ada pesan WhatsApp outbound sebelum penerima memulai chat dengan mengirim <b>START</b>. Ini menjaga pola user-initiated dan tidak mengirim pesan tanpa consent awal.</div>
      <div class="grid-form"><div class="field"><label>Penerima</label><div class="readonly-value">${esc(person?.name || session.personId)}</div></div><div class="field"><label>Nomor WhatsApp</label><div class="readonly-value">${esc(maskPhone(session.destination))}</div></div><div class="field"><label>Status percakapan</label><div class="readonly-value">${esc(session.status)}</div></div><div class="field"><label>Batas sesi</label><div class="readonly-value">${esc(formatTime(session.expiresAt))}</div></div></div>
      ${codeVisible ? `<div class="mc-otp-code mustahik-wa-admin-code"><small>KODE HANDSHAKE · KHUSUS ADMIN</small><strong>${esc(session.adminCode)}</strong><button type="button" class="btn sm" data-mustahik-wa-action="copy-code" data-session-id="${esc(session.id)}">Salin kode Admin</button></div>` : session.status === 'waiting-start' || session.status === 'waiting-consent' ? '<div class="alert light">Kode Admin baru dibuat setelah penerima memberikan persetujuan YA.</div>' : '<div class="alert warn">Kode Admin tidak lagi aktif. Buat sesi baru bila penerima perlu mengulang verifikasi.</div>'}
      <div class="alert warn"><b>Faktor kedua:</b> sampaikan kode di atas kepada penerima melalui jalur terpisah yang sudah diverifikasi. Jangan menuliskan kode ini pada chat WhatsApp simulasi. Kode berlaku 10 menit setelah penerima membalas YA dan maksimal 5 kali percobaan.</div>
      <p class="caption">Faktor pertama adalah pesan masuk dari nomor yang cocok dan persetujuan eksplisit YA. Faktor kedua adalah kode sekali pakai yang hanya tampil pada panel Admin.</p>
      <div class="form-actions"><button type="button" class="btn primary" data-mustahik-wa-action="open-chat" data-session-id="${esc(session.id)}">Buka chat pengguna demo →</button><button type="button" class="btn" data-modal-close>Tutup</button></div>
    </div>`
  }
  function openAdminPanel(session) {
    const mustahik = scopedMustahik(session.mustahikId, session.tenantId)
    const person = personFor(mustahik)
    A.modal(`Handshake WhatsApp · ${esc(person?.name || 'Mustahik')}`, adminModalMarkup(session), true)
  }
  function start(mustahikId, tenantId = A.tenantId?.()) {
    const mustahik = scopedMustahik(mustahikId, tenantId)
    if (!mustahik) throw new Error('Data Mustahik tidak ditemukan pada lembaga aktif.')
    requireAdmin(tenantId)
    if (mustahik.status !== 'terverifikasi') throw new Error('Handshake kartu hanya dapat dimulai setelah status survei terverifikasi.')
    if (mustahik.cardIssuedAt) throw new Error('Kartu sudah diterbitkan. Gunakan riwayat notifikasi untuk memeriksa status pengirimannya.')
    const person = personFor(mustahik)
    const destination = String(person?.phone || '').trim()
    if (!/^\d{9,15}$/.test(normalizePhone(destination))) throw new Error('Nomor WhatsApp Mustahik belum valid. Perbarui kontak sebelum memulai handshake.')
    let session = existingActive(mustahik.id, tenantId)
    if (!session) {
      const createdAt = now()
      session = {
        id: A.id('WHS'), tenantId, mustahikId: mustahik.id, personId: person.id,
        registrationId: mustahik.registrationId || mustahik.id,
        destination, status: 'waiting-start', createdAt,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
        adminCode: null, linkToken: createToken(), codeExpiresAt: null,
        attempts: 0, maxAttempts: MAX_ATTEMPTS, consentAt: null,
        userMessages: [], systemMessages: [], readAt: null,
        deliveryStatus: 'menunggu-interaksi', verifiedAt: null, cardDeliveredAt: null,
      }
      sessions().unshift(session)
      A.persist()
      A.aud?.('MUSTAHIK_WA_HANDSHAKE', `Sesi user-initiated Kartu Mustahik ${session.registrationId} dibuat; belum ada outbound WhatsApp.`)
    }
    openAdminPanel(session)
    return session
  }
  function sessionIsLive(session) {
    if (!session || Date.parse(session.expiresAt || '') <= Date.now()
      || (session.status === 'waiting-code' && Date.parse(session.codeExpiresAt || '') <= Date.now())) {
      if (session && !['verified', 'declined', 'locked'].includes(session.status)) {
        session.status = 'expired'
        session.adminCode = null
        session.linkToken = null
        session.codeExpiredAt = now()
        A.persist()
      }
      return false
    }
    return true
  }
  function handleUserReply(sessionId, body, contact) {
    const session = sessions().find((item) => item.id === sessionId)
    if (!session || !sessionIsLive(session)) throw new Error('Sesi handshake tidak ditemukan atau telah kedaluwarsa.')
    const senderPhone = normalizePhone(contact?.phone || '')
    if (!senderPhone || senderPhone !== normalizePhone(session.destination)) throw new Error('Nomor pengirim tidak cocok dengan nomor WhatsApp penerima yang terdaftar.')
    if (session.status === 'declined' || session.status === 'locked' || session.status === 'expired') throw new Error('Sesi handshake sudah selesai dan tidak menerima pesan baru.')
    const content = String(body || '').trim()
    if (content.length > 1000) throw new Error('Pesan maksimal 1.000 karakter.')
    const command = content.trim().toUpperCase().replace(/\s+/g, ' ')
    if (session.status === 'verified') {
      if (command !== 'STOP') throw new Error('Handshake sudah selesai. Ketik STOP untuk mencabut persetujuan WhatsApp dan membatalkan antrean yang belum diproses.')
      if (session.consentRevokedAt) throw new Error('Persetujuan WhatsApp untuk kartu ini sudah dicabut.')
      appendUser(session, contact, content)
      const person = personFor(scopedMustahik(session.mustahikId, session.tenantId))
      if (person) person.mustahikCardWhatsappConsentRevokedAt = now()
      session.consentRevokedAt = now()
      const cancellable = new Set(['menunggu', 'menunggu-persetujuan', 'terjadwal'])
      let cancelled = 0
      ;(db().notifications || []).forEach((job) => {
        if (job.tenantId !== session.tenantId || job.personId !== session.personId
          || job.channel !== 'whatsapp' || job.eventType !== 'mustahik_card'
          || job.sourceRef !== session.mustahikId || !cancellable.has(job.status)) return
        job.status = 'dibatalkan'
        job.cancelledAt = now()
        job.updatedAt = job.cancelledAt
        job.deliveryNote = 'Penerima mencabut persetujuan melalui STOP sebelum jadwal diproses.'
        job.cancellationReason = 'Persetujuan WhatsApp Kartu Mustahik dicabut oleh penerima.'
        cancelled += 1
      })
      session.deliveryStatus = cancelled ? 'consent-revoked-cancelled' : 'consent-revoked'
      appendSystem(session, cancelled
        ? 'Persetujuan WhatsApp telah dicabut. Antrean Kartu Mustahik yang belum diproses dibatalkan. Salinan Email, bila ada, tidak terpengaruh.'
        : 'Persetujuan WhatsApp telah dicabut. Tidak ada antrean WhatsApp tertunda yang dapat dibatalkan; izin ini tidak berlaku untuk pengiriman berikutnya.')
      A.persist()
      A.aud?.('MUSTAHIK_WA_CONSENT_REVOKED', `Penerima mencabut persetujuan WhatsApp Kartu Mustahik ${session.registrationId}; ${cancelled} job tertunda dibatalkan.`)
      return session.userMessages[session.userMessages.length - 1]
    }
    appendUser(session, contact, content)
    if (session.status === 'waiting-start') {
      if (!['START', 'MULAI'].includes(command)) {
        appendSystem(session, 'Untuk memulai percakapan Kartu Mustahik, kirim START. Pesan ini belum memicu pengiriman kartu.')
      } else {
        session.initialOptInAt = now()
        session.status = 'waiting-consent'
        appendSystem(session, `Assalamu'alaikum ${contact?.name || 'Bapak/Ibu'}. Apakah Anda menyetujui verifikasi dan pengiriman Kartu Mustahik ${session.registrationId} melalui WhatsApp? Balas YA untuk melanjutkan atau TIDAK untuk menolak. Persetujuan ini hanya berlaku untuk kartu ini.`)
      }
    } else if (session.status === 'waiting-consent') {
      if (command === 'YA' || command === 'Y') {
        session.consentAt = now()
        session.adminCode = createCode()
        session.status = 'waiting-code'
        session.codeExpiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString()
        const route = `/konfirmasi-kartu-mustahik?mustahik_wa_token=${encodeURIComponent(session.linkToken)}`
        appendSystem(session, `Persetujuan untuk Kartu Mustahik ${session.registrationId} tercatat. Buka tautan verifikasi SiZisNur, lalu masukkan kode yang disampaikan Admin melalui jalur terpisah. Tautan berlaku satu kali dan kode berlaku 10 menit.`, { linkToken: session.linkToken, sessionId: session.id, linkPath: route })
      } else if (command === 'TIDAK' || command === 'NO') {
        session.status = 'declined'
        session.declinedAt = now()
        session.adminCode = null
        session.linkToken = null
        appendSystem(session, 'Baik, permintaan pengiriman Kartu Mustahik melalui WhatsApp ditolak. Tidak ada kartu yang dikirim melalui kanal ini.')
        A.aud?.('MUSTAHIK_WA_CONSENT_DECLINED', `Penerima menolak permintaan WhatsApp Kartu Mustahik ${session.registrationId}.`)
      } else {
        appendSystem(session, 'Balas tepat YA untuk memberi persetujuan khusus pengiriman kartu ini, atau TIDAK untuk menolak.')
      }
    } else if (session.status === 'waiting-code') {
      if (command === 'STOP') {
        session.status = 'declined'
        session.declinedAt = now()
        session.adminCode = null
        session.linkToken = null
        const person = personFor(scopedMustahik(session.mustahikId, session.tenantId))
        if (person) person.mustahikCardWhatsappConsentRevokedAt = now()
        A.aud?.('MUSTAHIK_WA_CONSENT_REVOKED', `Penerima menghentikan handshake Kartu Mustahik ${session.registrationId} sebelum penerbitan.`)
        appendSystem(session, 'Permintaan dihentikan. Persetujuan WhatsApp dicabut; tidak ada pengiriman Kartu Mustahik melalui WhatsApp.')
      } else {
        appendSystem(session, 'Persetujuan sudah tercatat. Gunakan tautan verifikasi dan kode Admin; ketik STOP untuk membatalkan.')
      }
    }
    A.persist()
    return session.userMessages[session.userMessages.length - 1]
  }
  function findByToken(token) {
    const value = String(token || '')
    if (!value) return null
    return sessions().find((item) => item.linkToken === value) || null
  }
  function renderConfirmation(token) {
    const session = findByToken(token)
    if (!session || !sessionIsLive(session) || session.status !== 'waiting-code' || !session.linkToken) {
      return `<main class="mc-page"><section class="card auth-security-flow"><h1>Tautan verifikasi tidak aktif</h1><p>Sesi mungkin sudah digunakan, dibatalkan, atau kedaluwarsa. Kembali ke chat WhatsApp demo dan minta Admin memulai sesi baru.</p><a class="btn" href="/pesan-demo">Kembali ke kanal pesan</a></section></main>`
    }
    if (Date.parse(session.codeExpiresAt || '') <= Date.now()) {
      session.status = 'expired'
      session.adminCode = null
      session.linkToken = null
      A.persist()
      return `<main class="mc-page"><section class="card auth-security-flow"><h1>Kode Admin kedaluwarsa</h1><p>Kode handshake berlaku 10 menit setelah persetujuan YA. Kembali ke chat demo dan minta Admin mengulangi proses.</p><a class="btn" href="/pesan-demo">Kembali ke kanal pesan</a></section></main>`
    }
    return `<main class="mc-page"><header class="mc-topbar"><a class="mc-brand" href="/"><img src="assets/sizisnur-logo-mark.png" alt=""><b>SiZisNur</b><small>Konfirmasi Kartu Mustahik</small></a><span class="mc-topbar-note">SIMULASI LOKAL · BUKAN PROVIDER PRODUKSI</span></header><section class="card auth-security-flow" style="max-width:560px;margin:3rem auto"><span class="eyebrow">TWO-FACTOR HANDSHAKE</span><h1>Konfirmasi Kartu Mustahik</h1><p>Persetujuan WhatsApp untuk kartu ini sudah tercatat dari percakapan user-initiated. Masukkan kode sekali pakai yang disampaikan Admin melalui jalur terpisah.</p><div class="alert light">Kode tidak pernah dikirim di chat WhatsApp dan tidak ditampilkan pada halaman pengguna.</div><form class="auth-form" data-mustahik-wa-verify="${esc(session.linkToken)}"><div class="field"><label for="mustahik-wa-code">Kode verifikasi Admin · 6 digit</label><input id="mustahik-wa-code" name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="one-time-code" placeholder="••••••" required autofocus></div><div class="form-actions"><button type="submit" class="btn primary">Verifikasi & terbitkan kartu</button><a class="btn" href="/pesan-demo">Kembali ke chat</a></div></form><p class="caption">Maksimal ${MAX_ATTEMPTS} percobaan. Kode kedaluwarsa ${esc(formatTime(session.codeExpiresAt))} WIB dan hanya dapat digunakan sekali.</p></section></main>`
  }
  function openUserConversation(session) {
    const center = window.__SIZISNUR_MESSAGE_CENTER
    if (center) {
      center.setChannel('whatsapp')
      const contact = center.contacts().find((item) => item.personIds?.includes(session.personId) || normalizePhone(item.phone) === normalizePhone(session.destination))
      if (contact) center.setContact(contact.id)
    }
    if (window.__SIZISNUR_ROUTER?.navigate) window.__SIZISNUR_ROUTER.navigate('message-center')
    else { A.state.page = 'message-center'; A.render() }
  }
  function confirm(token, code) {
    const session = findByToken(token)
    if (!session || !sessionIsLive(session) || session.status !== 'waiting-code' || !session.linkToken) throw new Error('Tautan verifikasi sudah tidak aktif atau telah digunakan.')
    if (Date.parse(session.codeExpiresAt || '') <= Date.now()) {
      session.status = 'expired'
      session.adminCode = null
      session.linkToken = null
      A.persist()
      throw new Error('Kode Admin sudah kedaluwarsa. Minta Admin membuat sesi baru.')
    }
    const supplied = String(code || '').trim()
    if (!/^\d{6}$/.test(supplied) || supplied !== String(session.adminCode || '')) {
      session.attempts = Number(session.attempts || 0) + 1
      if (session.attempts >= MAX_ATTEMPTS) {
        session.status = 'locked'
        session.adminCode = null
        session.linkToken = null
      }
      A.persist()
      throw new Error(session.status === 'locked' ? 'Batas 5 percobaan tercapai. Sesi handshake dikunci.' : 'Kode Admin tidak cocok. Periksa kembali kode yang disampaikan Admin.')
    }
    const mustahik = scopedMustahik(session.mustahikId, session.tenantId)
    const person = personFor(mustahik)
    if (!mustahik || !person || mustahik.status !== 'terverifikasi') throw new Error('Status Mustahik atau relasi identitas berubah. Hubungi Admin sebelum melanjutkan.')
    if (normalizePhone(person.phone) !== normalizePhone(session.destination)) throw new Error('Nomor WhatsApp pada data identitas berubah. Handshake dibatalkan untuk mencegah salah penerima.')
    person.mustahikCardWhatsappConsentAt = session.consentAt
    delete person.mustahikCardWhatsappConsentRevokedAt
    session.status = 'verified'
    session.verifiedAt = now()
    session.cardIssuedAt = now()
    session.linkTokenUsedAt = now()
    session.adminCode = null
    session.linkToken = null
    const jobs = window.__SIZISNUR_MUSTAHIK_CARDS?.issue?.(mustahik, person) || []
    const waJob = Array.isArray(jobs) ? jobs.find((item) => item.channel === 'whatsapp') : null
    const emailJob = Array.isArray(jobs) ? jobs.find((item) => item.channel === 'email') : null
    session.cardQueueStatus = waJob?.status || 'tidak-dibuat'
    session.cardScheduledAt = waJob?.scheduledAt || null
    appendSystem(session, waJob
      ? `Kode cocok. Kartu diterbitkan. Antrean WhatsApp berstatus ${waJob.status}; jadwal ${formatTime(waJob.scheduledAt)} WIB. Pesan baru akan muncul pada kanal demo saat jadwal tercapai. Ini belum merupakan konfirmasi pengiriman GOWA.`
      : `Kode cocok. Kartu diterbitkan.${emailJob ? ' Salinan Email masuk ke antrean yang tersedia.' : ''} Tidak ada job WhatsApp yang dapat dibuat; periksa status persetujuan dan kontak penerima.`)
    A.aud?.('MUSTAHIK_WA_HANDSHAKE_VERIFIED', `Two-factor handshake Kartu Mustahik ${session.registrationId} berhasil; antrean WA ${session.cardQueueStatus}.`)
    A.persist()
    openUserConversation(session)
    A.toast('Handshake berhasil. Kartu diterbitkan dan antrean mengikuti jadwal terkontrol.', 'success')
    return session
  }
  function renderUserThread(session, contact) {
    if (!session) return '<div class="alert light">Sesi handshake tidak ditemukan.</div>'
    const messages = [...(session.userMessages || []), ...(session.systemMessages || [])]
      .sort((left, right) => new Date(left.sentAt || 0).getTime() - new Date(right.sentAt || 0).getTime())
    const bubbles = messages.map((item) => `<div class="mc-wa-bubble ${item.direction === 'system-to-user' ? 'incoming' : 'outgoing'}"><small>${esc(item.senderName || 'Pengguna')}</small><p>${esc(item.body || '')}</p>${item.linkToken ? `<div class="mc-link-preview"><b>🔗 Tautan verifikasi Kartu Mustahik</b><small>Tautan sekali pakai · kode Admin diminta terpisah.</small></div><button type="button" class="btn sm primary" data-message-action="open-mustahik-link" data-session-id="${esc(item.sessionId || session.id)}">Buka tautan verifikasi</button>` : ''}<time>${esc(formatTime(item.sentAt))}</time></div>`).join('')
    const canReply = (['waiting-start', 'waiting-consent', 'waiting-code'].includes(session.status)
      || (session.status === 'verified' && !session.consentRevokedAt)) && sessionIsLive(session)
    const prompt = session.status === 'waiting-start' ? 'Ketik START untuk memulai percakapan' : session.status === 'waiting-consent' ? 'Balas YA atau TIDAK' : session.status === 'waiting-code' ? 'Tautan dan kode Admin sudah tersedia. Ketik STOP untuk membatalkan.' : session.status === 'verified' ? 'Ketik STOP untuk mencabut persetujuan WhatsApp dan membatalkan antrean yang belum diproses.' : 'Percakapan telah selesai.'
    const reply = canReply
      ? `<form class="mc-reply-form" data-message-reply="mustahik-handshake:${esc(session.id)}"><label for="mc-handshake-${esc(session.id)}">${session.status === 'verified' ? 'Kelola persetujuan pengiriman' : 'Kirim pesan dari nomor WhatsApp penerima'}</label><textarea id="mc-handshake-${esc(session.id)}" name="reply" maxlength="1000" rows="2" placeholder="${esc(prompt)}" required></textarea><div><small>Pengirim simulasi: ${esc(maskPhone(contact?.phone || session.destination))}. Balasan dicek terhadap nomor penerima.</small><button type="submit" class="btn primary sm">${session.status === 'verified' ? 'Kirim STOP ↗' : 'Kirim pesan ↗'}</button></div></form>`
      : `<div class="alert light">${esc(conversationIntro(session))}</div>`
    return `<div class="mc-wa-thread"><div class="mc-wa-day">${esc(formatTime(session.createdAt))}</div><div class="alert light"><b>Simulasi user-initiated.</b> ${esc(conversationIntro(session))}</div>${bubbles}${reply}</div>`
  }
  function handlePageSubmit(event) {
    const form = event.target.closest?.('form[data-mustahik-wa-verify]')
    if (!form) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const token = form.dataset.mustahikWaVerify || ''
    const data = new FormData(form)
    try { confirm(token, data.get('code')) }
    catch (error) { A.toast(error?.message || String(error), 'error'); A.render() }
  }
  document.addEventListener('submit', handlePageSubmit, true)
  document.addEventListener('click', async (event) => {
    const button = event.target.closest?.('[data-mustahik-wa-action]')
    if (!button) return
    event.preventDefault()
    const session = sessions().find((item) => item.id === button.dataset.sessionId)
    if (!session) { A.toast('Sesi handshake tidak ditemukan.', 'error'); return }
    try {
      if (button.dataset.mustahikWaAction === 'open-chat') openUserConversation(session)
      if (button.dataset.mustahikWaAction === 'copy-code') {
        const code = String(session.adminCode || '')
        if (!code) throw new Error('Kode Admin sudah tidak tersedia.')
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(code)
        else throw new Error('Browser tidak menyediakan akses clipboard untuk kode ini.')
        A.toast('Kode Admin disalin. Bagikan melalui jalur terpisah.', 'success')
      }
    } catch (error) { A.toast(error?.message || String(error), 'error') }
  })

  const previousRender = A.render
  A.set('render', function renderMustahikWaPage(...args) {
    if (A.state.page !== 'mustahik-wa-confirm') return previousRender.apply(this, args)
    const root = document.getElementById('app')
    if (root) root.innerHTML = renderConfirmation(A.state.mustahikWaToken || '')
    const modalRoot = document.getElementById('modal-root')
    if (modalRoot) modalRoot.innerHTML = ''
  })

  window.__SIZISNUR_MUSTAHIK_WA = {
    start,
    handleUserReply,
    findByToken,
    confirm,
    renderConfirmation,
    renderUserThread,
    conversationIntro,
    get sessions() { return sessions().slice() },
  }
})()
