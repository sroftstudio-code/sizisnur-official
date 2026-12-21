/* SiZisNur — Portal Zakat Publik & Pendataan Mandiri.
 * EVALUASI SIMULASI ONLY: data is localStorage-only, OTP is displayed in-browser,
 * and this module MUST NOT be presented as production-grade public intake.
 */
(function () {
  'use strict'
  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing')
  const state = A.state
  const $ = (id) => document.getElementById(id)
  const esc = A.e
  const TERMINAL = new Set(['batal', 'expired', 'kedaluwarsa', 'ditolak'])
  // Hanya status yang belum disahkan sebagai pembayaran yang memblokir rencana baru.
  // Status Paid/disetor/terverifikasi tetap dapat dilihat pada riwayat, tetapi bukan unpaid.
  const UNPAID_STATUSES = new Set(['pending'])
  const CANCELABLE_SOURCES = new Set(['public-intake', 'self-service'])
  const transactionPolicy = window.__SIZISNUR_TRANSACTION_POLICY
  const TRANSACTION_TTL_MS = transactionPolicy?.ttlMs || 2 * 60 * 60 * 1000
  function transactionExpiresAt(createdAt) {
    if (transactionPolicy?.expiresAt) return transactionPolicy.expiresAt(createdAt)
    const createdAtMs = Date.parse(createdAt || '')
    return new Date((Number.isFinite(createdAtMs) ? createdAtMs : 0) + TRANSACTION_TTL_MS).toISOString()
  }
  function transactionExpiryReached(tx) {
    if (transactionPolicy?.isExpired) return transactionPolicy.isExpired(tx)
    const expiryMs = Date.parse(tx?.expiresAt || '')
    return !Number.isFinite(expiryMs) || expiryMs <= Date.now()
  }
  let intakeSession = null
  let selectedManagerLinkId = null
  let publicCardCameraStream = null
  let publicCardCameraLoop = null

  const db = () => A.db
  function ensureCollections() {
    const data = db()
    data.publicIntakeLinks ||= []
    data.audit ||= []
    data.persons ||= []
    data.muzakki ||= []
    data.transactions ||= []
    data.deposits ||= []
    data.notifications ||= []
    return data
  }
  function tenantById(id) { return db().tenants?.find((item) => item.id === id) || null }
  function activePeriod(tenantId) {
    return db().periods?.find((item) => item.tenantId === tenantId && item.status === 'aktif') || null
  }
  function linksForTenant(tenantId) {
    return (db().publicIntakeLinks || []).filter((item) => item.tenantId === tenantId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  }
  function findLink(token) {
    if (!token) return null
    return (db().publicIntakeLinks || []).find((item) => item.token === token) || null
  }
  function createToken() {
    const cryptoApi = window.crypto
    if (!cryptoApi?.getRandomValues) throw new Error('Browser tidak menyediakan pembangkit token acak yang aman. Gunakan browser modern untuk membuat QR simulasi.')
    const bytes = new Uint8Array(24)
    cryptoApi.getRandomValues(bytes)
    return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
  }
  function portalUrl(token) {
    const locationObject = window.location || (typeof location !== 'undefined' ? location : null)
    if (!locationObject?.href) return `?portal=${encodeURIComponent(token)}`
    const url = new URL(locationObject.href)
    const router = window.__SIZISNUR_ROUTER
    if (router?.routes?.['public-intake'] && router.basePath) {
      url.pathname = `${router.basePath}${router.routes['public-intake'].path.replace(/^\//, '')}`
      url.search = ''
    }
    url.searchParams.set('portal', token)
    url.hash = ''
    return url.toString()
  }
  function createLink() {
    const user = A.user()
    if (!user || !['Admin', 'Amil', 'Operator'].includes(user.role) || !user.tenantId) throw new Error('Hanya Admin, Amil, atau Operator lembaga yang dapat menerbitkan tautan publik.')
    const tenantId = A.session?.tenantId || user.tenantId
    const tenant = tenantById(tenantId)
    if (!tenant || tenant.status !== 'aktif') throw new Error('Lembaga tidak aktif atau tidak ditemukan.')
    if (tenant.publicPortalEnabled === false) throw new Error('Portal publik lembaga sedang dinonaktifkan oleh Admin SiZisNur.')
    const period = activePeriod(tenantId)
    if (!period) throw new Error('Belum ada periode zakat aktif. Admin perlu membuka periode sebelum QR formulir diterbitkan.')
    const record = {
      id: A.id('PLI'), tenantId, periodId: period.id, token: createToken(), active: true,
      createdBy: user.id, createdAt: A.now(), revokedAt: null,
      label: `Formulir publik · ${window.__SIZISNUR_PERIOD_LABEL?.(period) || period.name || 'Periode aktif'}`,
      simulationOnly: true,
    }
    ensureCollections().publicIntakeLinks.unshift(record)
    selectedManagerLinkId = record.id
    audit(tenantId, 'PUBLIC_INTAKE_LINK_CREATED', `Tautan formulir publik ${record.id} diterbitkan untuk ${window.__SIZISNUR_PERIOD_LABEL?.(period) || period.name || period.id}`)
    A.persist()
    return record
  }
  function audit(tenantId, type, detail) {
    const data = ensureCollections()
    data.audit.unshift({ id: A.id('AU'), tenantId, at: A.now(), by: 'Portal Zakat Publik (simulasi)', type, detail })
  }
  function revokeLink(linkId) {
    const user = A.user()
    if (!user || !['Admin', 'Amil', 'Operator'].includes(user.role)) throw new Error('Akses pencabutan tautan ditolak.')
    const tenantId = A.session?.tenantId || user.tenantId
    const link = (db().publicIntakeLinks || []).find((item) => item.id === linkId && item.tenantId === tenantId)
    if (!link) throw new Error('Tautan tidak ditemukan pada lembaga ini.')
    if (!link.active) throw new Error('Tautan sudah dicabut.')
    link.active = false
    link.revokedAt = A.now()
    link.revokedBy = user.id
    audit(tenantId, 'PUBLIC_INTAKE_LINK_REVOKED', `Tautan formulir publik ${link.id} dicabut`)
    A.persist()
  }
  function copyText(value) {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value).then(() => A.toast('Tautan disalin.', 'success'))
    const input = document.createElement('textarea')
    input.value = value
    input.style.position = 'fixed'
    input.style.opacity = '0'
    document.body.appendChild(input)
    input.select()
    const copied = document.execCommand?.('copy')
    input.remove()
    if (!copied) throw new Error('Browser tidak mengizinkan penyalinan otomatis. Salin tautan dari kolom yang tersedia.')
    A.toast('Tautan disalin.', 'success')
  }
  function managerView() {
    const user = A.user()
    if (!user || !['Admin', 'Amil', 'Operator'].includes(user.role)) return `<div class="alert danger">Menu ini hanya tersedia bagi Admin, Amil, dan Operator lembaga.</div>`
    const tenantId = A.session?.tenantId || user.tenantId
    const tenant = tenantById(tenantId)
    if (!tenant) return `<div class="alert warn">Akun ini belum terhubung dengan lembaga aktif.</div>`
    const period = activePeriod(tenantId)
    const links = linksForTenant(tenantId)
    const selected = links.find((item) => item.id === selectedManagerLinkId) || links.find((item) => item.active) || links[0] || null
    selectedManagerLinkId = selected?.id || null
    const selectedUrl = selected ? portalUrl(selected.token) : ''
    const qr = selected ? A.qr(selectedUrl) : ''
    const qrCard = selected ? `<section class="card pi-qr-card"><div class="pi-card-heading"><div><h3>QR dan tautan formulir</h3><p>Bagikan kepada warga melalui WhatsApp atau cetak untuk banner/meja pelayanan.</p></div>${selected.active ? '<span class="tag ok">Aktif</span>' : '<span class="tag bad">Dicabut</span>'}</div><div class="pi-qr-layout"><div class="pi-qr-code">${qr}<small>QR FORMULIR PUBLIK</small></div><div class="pi-qr-details"><b>${esc(tenant.name)}</b><span>${esc(window.__SIZISNUR_PERIOD_LABEL?.(period) || period?.name || 'Periode tidak aktif')}</span><label for="pi-selected-url">Alamat tautan demo</label><input id="pi-selected-url" readonly value="${esc(selectedUrl)}"><div class="actions"><button type="button" class="btn sm" data-public-intake-action="copy-link" data-id="${esc(selected.id)}">Salin tautan</button><button type="button" class="btn sm" data-public-intake-action="share-wa" data-id="${esc(selected.id)}">WhatsApp</button><button type="button" class="btn sm" data-public-intake-action="print-banner" data-id="${esc(selected.id)}">Cetak banner</button></div>${selected.active ? `<button type="button" class="btn sm primary" data-public-intake-action="preview" data-id="${esc(selected.id)}">Pratinjau formulir</button>` : ''}<p class="caption">Link dan QR menyimpan token pada database demo lokal. Perangkat berbeda tidak berbagi database pada prototype ini.</p></div></div></section>` : `<section class="card pi-qr-card"><div class="empty">Belum ada tautan publik. Terbitkan satu untuk melihat QR dan pratinjau formulir.</div></section>`
    const rows = links.map((item) => {
      const linkPeriod = db().periods?.find((periodItem) => periodItem.id === item.periodId && periodItem.tenantId === tenantId)
      const isSelected = selected?.id === item.id
      const isActive = item.active && linkPeriod?.status === 'aktif' && tenant.status === 'aktif'
      return `<tr><td><b>${esc(item.label || 'Formulir publik')}</b><div class="tiny mono">${esc(item.id)}</div></td><td>${esc(window.__SIZISNUR_PERIOD_LABEL?.(linkPeriod) || linkPeriod?.name || 'Periode arsip')}</td><td>${esc(new Date(item.createdAt).toLocaleString('id-ID'))}</td><td>${isActive ? '<span class="tag ok">Aktif</span>' : '<span class="tag bad">Tidak aktif</span>'}</td><td><div class="actions"><button type="button" class="btn sm" data-public-intake-action="select-link" data-id="${esc(item.id)}">${isSelected ? 'Dipilih' : 'QR'}</button>${item.active ? `<button type="button" class="btn sm danger" data-public-intake-action="revoke" data-id="${esc(item.id)}">Cabut</button>` : ''}</div></td></tr>`
    }).join('')
    return `${A.boxhead('Formulir Publik & QR Warga', 'Terbitkan tautan khusus lembaga agar warga dapat mengisi identitas dan rencana zakat tanpa akun SiZisNur.', period ? `<button class="btn primary" type="button" data-public-intake-action="create-link">Terbitkan tautan / QR</button>` : '')}
      <section class="card pi-tenant-summary"><div><small>LEMBAGA</small><b>${esc(tenant.name)}</b><span>${esc(tenant.publicCode || tenant.id)} · ${esc(tenant.daerah || 'Daerah belum diatur')}</span></div><div><small>PERIODE</small><b>${esc(window.__SIZISNUR_PERIOD_LABEL?.(period) || period?.name || 'Belum ada periode aktif')}</b><span>${period ? 'Formulir dapat menerima rencana zakat' : 'Aktifkan periode dari menu Periode Zakat terlebih dahulu'}</span></div></section>
      ${!period ? '<div class="alert warn">Belum ada periode zakat aktif. QR formulir belum dapat diterbitkan sampai Admin membuka periode.</div>' : ''}
      <section class="card"><div class="pi-card-heading"><div><h3>Daftar tautan publik</h3><p>Setiap tautan terikat pada satu lembaga dan satu periode ketika diterbitkan.</p></div><span class="tag info">${links.length} tautan</span></div>${links.length ? A.table(['Nama / ID tautan','Periode','Diterbitkan','Status','Aksi'], links.map((item) => { const p = db().periods?.find((x) => x.id === item.periodId && x.tenantId === tenantId); return [ `<b>${esc(item.label || 'Formulir publik')}</b><div class="tiny mono">${esc(item.id)}</div>`, esc(p?.name || 'Periode arsip'), esc(new Date(item.createdAt).toLocaleDateString('id-ID')), item.active && p?.status === 'aktif' ? '<span class="tag ok">Aktif</span>' : '<span class="tag bad">Tidak aktif</span>', `<div class="actions"><button type="button" class="btn sm" data-public-intake-action="select-link" data-id="${esc(item.id)}">Lihat QR</button>${item.active ? `<button type="button" class="btn sm danger" data-public-intake-action="revoke" data-id="${esc(item.id)}">Cabut</button>` : ''}</div>` ] })) : '<div class="empty">Belum ada tautan publik diterbitkan.</div>'}</section>
      ${qrCard}
      <div class="alert light"><b>Petunjuk lapangan:</b> cetak QR pada banner, letakkan di area pelayanan, atau bagikan tautan melalui WhatsApp. Warga mengisi sendiri, lalu menunjukkan QR transaksi kepada Amil untuk pemeriksaan identitas, akad, dan penerimaan fisik. QR formulir berbeda dari QR transaksi.</div>`
  }

  function resetIntake(token) {
    intakeSession = { token, stage: 'identity', identity: null, cardPrefill: null, scannedCardPersonId: null, scannedCardToken: '', cardDelivery: null, otp: null, otpExpiresAt: 0, otpAttempts: 0, otpResends: 0, otpLastSentAt: 0, otpChallenges: [], verifiedUntil: 0, personId: null, transactionIds: [], cancelTxId: null, error: '' }
    return intakeSession
  }
  function sessionFor(token) {
    if (!intakeSession || intakeSession.token !== token) resetIntake(token)
    return intakeSession
  }
  function currentPublicContext() {
    const token = state.publicIntakeToken || queryToken()
    const link = findLink(token)
    if (!link) return { error: 'Tautan formulir tidak ditemukan. Periksa QR atau minta tautan terbaru kepada petugas.', token }
    if (!link.active) return { error: 'Tautan formulir ini telah dicabut oleh pengelola lembaga.', token, link }
    if (link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now()) return { error: 'Tautan formulir telah kedaluwarsa. Minta QR terbaru kepada petugas.', token, link }
    const tenant = tenantById(link.tenantId)
    if (!tenant || tenant.status !== 'aktif' || tenant.publicPortalEnabled === false) return { error: 'Lembaga tidak tersedia atau Portal Publik sedang dinonaktifkan.', token, link }
    const period = activePeriod(link.tenantId)
    if (!period || period.id !== link.periodId) return { error: 'Periode pada tautan ini sudah tidak aktif. Minta tautan baru kepada petugas lembaga.', token, link, tenant }
    return { token, link, tenant, period }
  }
  function queryToken() {
    try {
      const search = (window.location || location).search || ''
      return new URLSearchParams(search).get('portal') || ''
    } catch (_) { return '' }
  }
  function publicHeader(tenant, period) {
    const locationLabel = [tenant.daerah, tenant.kelurahan, tenant.kecamatan, tenant.city, tenant.province].filter(Boolean).join(' · ')
    return `<header class="pi-public-head"><div class="pi-public-brand">${window.__SIZISNUR_TENANT_BRAND_MARKUP ? window.__SIZISNUR_TENANT_BRAND_MARKUP(tenant, 'public') : `<b>${esc(tenant.name)}</b>`}<small>${esc(tenant.publicCode || tenant.id)} · ${esc(locationLabel || 'Wilayah lembaga')}</small></div><span class="tag info">${esc(window.__SIZISNUR_PERIOD_LABEL?.(period) || period.name || 'Periode aktif')}</span></header>`
  }
  function identityForm(ctx, session) {
    const tenantId = ctx.link.tenantId
    const identityDraft = session.identity || session.cardPrefill || null
    let domicilePerson = identityDraft ? {
      domicileStatus: identityDraft.domicileStatus, areaId: identityDraft.areaId,
      rwId: identityDraft.rwId, rtId: identityDraft.rtId,
    } : null
    if (!domicilePerson) {
      const area = db().areas?.find((item) => item.tenantId === tenantId && item.active !== false)
      const rw = area && db().rws?.find((item) => item.tenantId === tenantId && item.areaId === area.id && item.active !== false)
      const rt = rw && db().rts?.find((item) => item.tenantId === tenantId && item.rwId === rw.id && item.active !== false)
      domicilePerson = area && rw && rt ? { domicileStatus: 'warga_daerah', areaId: area.id, rwId: rw.id, rtId: rt.id } : { domicileStatus: 'non_daerah' }
    }
    const domicileFields = window.__SIZISNUR_DOMICILE_FIELDS
      ? window.__SIZISNUR_DOMICILE_FIELDS(domicilePerson, tenantId)
      : '<div class="alert warn">Master wilayah lembaga belum tersedia. Hubungi Admin lembaga.</div>'
    return `<section class="card pi-form-card"><div class="pi-step-label">LANGKAH 1 DARI 3 · IDENTITAS</div><h2>Isi data diri Anda</h2><p>Gunakan satu kontak aktif untuk verifikasi. Nomor yang dimasukkan di sini harus terdaftar pada WhatsApp; SMS tidak didukung.</p><form data-public-intake-form="identity" data-tenant-id="${esc(tenantId)}" data-require-contact="email-or-phone">
      <div class="pi-card-scan"><b>Sudah memiliki Kartu Muzakki lembaga ini?</b><p>Scan QR pada kartu atau tempel token QR untuk mengisi identitas lebih cepat. Verifikasi kontak tetap wajib setelah pemindaian.</p><div class="scan-inline"><input id="pi-card-token" name="cardToken" type="text" autocomplete="off" placeholder="Tempel token QR kartu Muzakki (opsional)"><button type="button" class="btn" data-public-intake-action="lookup-card">Gunakan QR</button><button type="button" class="btn" data-public-intake-action="scan-card">Kamera</button><button type="button" class="btn" data-qr-image-trigger="pi-card-qr-image">Unggah gambar QR</button><input id="pi-card-qr-image" class="qr-image-input" type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-qr-image-scan="public-card" hidden></div><video id="pi-card-camera" class="pi-card-camera" playsinline muted hidden></video>${session.scannedCardPersonId ? '<small class="tag ok">Kartu dikenali. Lanjutkan verifikasi kontak untuk memastikan kontak pemilik kartu.</small>' : ''}</div>
      <div class="grid-form"><div class="field"><label for="pi-name">Nama lengkap *</label><input id="pi-name" name="name" required autocomplete="name" value="${esc(identityDraft?.name || '')}"></div><div class="field"><label for="pi-phone">Nomor WhatsApp (opsional)</label><input id="pi-phone" name="phone" type="tel" inputmode="tel" maxlength="24" pattern="[+]?[0-9][0-9\s().-]{7,22}" data-contact-type="phone" autocomplete="tel" placeholder="08xxxxxxxxxx" value="${esc(identityDraft?.phone || '')}"><small>Pastikan nomor ini sudah terdaftar di WhatsApp. Nomor yang tidak terdaftar WhatsApp tidak dapat diverifikasi.</small></div><div class="field"><label for="pi-email">Email (opsional)</label><input id="pi-email" name="email" type="email" inputmode="email" maxlength="160" data-contact-type="email" autocomplete="email" placeholder="nama@email.com" value="${esc(identityDraft?.email || '')}"></div><div class="full" data-domicile-fields>${domicileFields}</div><div class="field full"><label for="pi-address">Alamat lengkap *</label><textarea id="pi-address" name="address" rows="3" required>${esc(identityDraft?.address || '')}</textarea></div><div class="full">${window.__SIZISNUR_DEPENDENT_FIELDS ? window.__SIZISNUR_DEPENDENT_FIELDS(identityDraft?.familyDependents || null) : ''}</div></div>
      <div class="alert light">Jika email dan WhatsApp sama-sama diisi, Anda akan memilih satu kanal verifikasi pada langkah berikutnya. Kanal lainnya tidak akan dikirimi kode atau permintaan verifikasi. Jika memilih warga daerah, pilih RW dan RT sesuai Master Wilayah yang diatur Admin lembaga. Warga dari luar daerah tidak perlu memilih RW/RT lembaga.</div>
      <label class="check pi-consent"><input type="checkbox" name="consent" value="yes" required> Saya memahami bahwa ini formulir evaluasi simulasi, data disimpan lokal pada browser, dan saya tidak boleh memasukkan data pribadi atau pembayaran nyata.</label><input type="hidden" name="whatsappTransactionalConsent" value="no"><label class="check pi-consent"><input type="checkbox" name="whatsappTransactionalConsent" value="yes" ${identityDraft?.whatsappTransactionalConsent === true ? 'checked' : ''}> Saya bersedia menerima struk transaksi, kartu Muzakki, dan pengingat zakat fitrah melalui WhatsApp dari lembaga ini. Persetujuan opsional dan dapat dicabut melalui layanan lembaga.</label>
      <div class="form-actions"><button type="submit" class="btn primary">Lanjutkan · Pilih verifikasi</button></div></form></section>`
  }
  function maskContact(value, channel) {
    const text = String(value || '')
    if (channel === 'email') { const [name, domain] = text.split('@'); return `${(name || '').slice(0, 2)}•••@${domain || '•••'}` }
    return text.length > 5 ? `${text.slice(0, 3)}••••${text.slice(-3)}` : '••••••'
  }
  function createOtp() {
    if (!window.crypto?.getRandomValues) throw new Error('Browser tidak menyediakan pembangkit OTP simulasi yang memadai. Gunakan browser modern.')
    const bytes = new Uint32Array(1)
    window.crypto.getRandomValues(bytes)
    return String(bytes[0] % 1000000).padStart(6, '0')
  }
  function showPublicOtpMessage(session) {
    const challenge = session?.otpChallenges?.[0]
    if (!challenge) return
    if (challenge.channel === 'email') {
      window.__SIZISNUR_VERIFICATION_SIMULATION?.showEmailMessage?.({
        destination: maskContact(challenge.destination, 'email'),
        inboxDestination: challenge.destination,
        challengeId: challenge.id,
        purpose: 'public-identity-verification',
        recipientName: session.identity?.name || '',
        code: challenge.code,
        onVerify: async ({ code }) => verifyIdentityOtp({ data: { otp: code } }, session, currentPublicContext()),
      })
      return
    }
    // Reverse OTP is intentionally not sent outbound. The code stays on this
    // verification page; the user starts the WhatsApp conversation and sends it.
    window.__SIZISNUR_MESSAGE_CENTER?.recordVerificationMessage?.({
      channel: 'whatsapp',
      destination: challenge.destination,
      challengeId: challenge.id,
      purpose: 'public-identity-verification',
      recipientName: session.identity?.name || '',
      reverseOtp: true,
      expiresAt: new Date(challenge.expiresAt).toISOString(),
      onVerify: async ({ reverseOtp, senderDestination }) => verifyIdentityOtp({
        data: { reverseOtp, senderDestination },
      }, session, currentPublicContext()),
    })
  }

  function startPublicOtp(session, channel) {
    if (!session?.identity || !['email', 'whatsapp'].includes(channel)) throw new Error('Pilihan kanal verifikasi tidak tersedia.')
    const destination = channel === 'email' ? session.identity.email : session.identity.phone
    if (!destination) throw new Error('Kontak untuk kanal yang dipilih tidak tersedia.')
    const nowMs = Date.now()
    const challenge = {
      id: A.id('PWA'), channel, destination, code: channel === 'email' ? createOtp() : null,
      reverseCode: channel === 'whatsapp' ? createOtp() : null,
      verificationMode: channel === 'whatsapp' ? 'reverse-otp-oob-simulation' : 'email-otp-simulation',
      requestPending: false, retryAfterSeconds: 0, retryAfterUntil: 0,
      createdAt: nowMs, expiresAt: nowMs + 5 * 60 * 1000, attempts: 0, resends: 0,
      lastSentAt: nowMs, status: 'active', verifiedAt: null,
    }
    session.identity.otpChannel = channel
    session.otpChallenges = [challenge]
    session.otp = challenge.code
    session.otpExpiresAt = challenge.expiresAt
    session.otpAttempts = 0
    session.otpResends = 0
    session.otpLastSentAt = nowMs
    session.stage = 'otp'
    session.verifiedUntil = 0
    A.render()
    showPublicOtpMessage(session)
    return challenge
  }
  function otpForm(ctx, session) {
    const challenge = session.otpChallenges?.[0]
    if (!challenge) return '<section class="card pi-form-card"><div class="alert warn">Sesi verifikasi tidak ditemukan. Kembali dan mulai ulang.</div><button class="btn" data-public-intake-action="back-identity" type="button">Kembali</button></section>'
    const isEmail = challenge.channel === 'email'
    const contact = maskContact(challenge.destination, challenge.channel)
    const input = isEmail
      ? `<div class="field pi-otp-single-field"><label for="pi-otp-code">Kode verifikasi · ${esc(contact)}</label><input id="pi-otp-code" name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required autofocus></div>`
      : `<div class="pi-magic-link-card pi-reverse-otp-card">
          <span class="channel-icon">◉</span>
          <h3>GOWA · Reverse OTP / Out-of-Band</h3>
          <p>Mulai percakapan dari nomor WhatsApp <b>${esc(contact)}</b>, lalu kirim kode sesi berikut melalui kanal pesan demo yang sudah tersedia.</p>
          <div class="mc-otp-code"><small>KODE REVERSE OTP · RAHASIA SESI</small><strong>${esc(challenge.reverseCode || '••••••')}</strong></div>
          <ol><li>Buka kanal pesan WhatsApp demo.</li><li>Pilih percakapan untuk nomor yang sedang diverifikasi.</li><li>Kirim tepat enam digit kode di atas sebagai pesan masuk.</li></ol>
          <div class="pi-magic-link-actions"><button class="btn primary" type="button" data-open-message-center>Buka kanal pesan WhatsApp demo</button><button class="btn" type="button" data-public-intake-action="resend-otp" ${Number(challenge.resends || 0) >= 3 || Date.now() - Number(challenge.lastSentAt || 0) < 30000 ? 'disabled' : ''}>Kirim ulang kode</button></div>
          <p class="caption">Kode tidak dikirim oleh bot. Tidak ada outbound GOWA untuk memulai verifikasi; ini simulasi pesan masuk dari pengguna.</p>
        </div>`
    const helper = isEmail
      ? '<p>Masukkan kode 6 digit dari pesan email simulasi yang muncul sementara.</p>'
      : '<p>Verifikasi dimulai oleh pengguna melalui pesan WhatsApp pertama. Sistem mencocokkan kode, nomor pengirim, masa berlaku, dan batas percobaan.</p>'
    return `<section class="card pi-form-card pi-otp-focus"><div class="pi-step-label">LANGKAH 2 DARI 3 · VERIFIKASI KONTAK</div><h2>${isEmail ? 'Masukkan kode verifikasi' : 'Verifikasi melalui WhatsApp'}</h2>${helper}<form data-public-intake-form="otp">${input}${isEmail ? '<div class="form-actions"><button type="submit" class="btn primary">Verifikasi</button><button type="button" class="btn" data-public-intake-action="resend-otp">Kirim ulang OTP</button>' : '<div class="form-actions">'}<button type="button" class="btn ghost" data-public-intake-action="back-identity">Batalkan proses</button></div></form><p class="caption">Kode berlaku 5 menit · maksimal 5 percobaan · maksimal 3 kali kirim ulang dengan cooldown 30 detik.</p><p class="caption">Email menggunakan OTP simulasi; WhatsApp menggunakan Reverse OTP. Tanpa backend GOWA aktif, tidak ada pesan sungguhan yang dikirim. SMS tidak didukung.</p>${session.otpAttempts ? `<p class="caption">Percobaan gagal: ${session.otpAttempts}/5.</p>` : ''}</section>`
  }
  function validPhoneInput(value) {
    const raw = String(value || '').trim()
    const digits = raw.replace(/\D/g, '')
    return Boolean(raw && /^\+?[0-9][0-9\s().-]*$/.test(raw) && digits.length >= 9 && digits.length <= 15)
  }
  function normalizePhone(value) {
    let digits = String(value || '').replace(/\D/g, '')
    if (digits.startsWith('62')) digits = `0${digits.slice(2)}`
    else if (digits.startsWith('8')) digits = `0${digits}`
    return digits
  }
  function normalizeEmail(value) { return String(value || '').trim().toLowerCase() }
  function normalizeName(value) { return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ') }
  function identityLookup(tenantId, identity) {
    const persons = db().persons.filter((person) => person.tenantId === tenantId)
    const phone = normalizePhone(identity.phone)
    const email = normalizeEmail(identity.email)
    const primary = identity.otpChannel === 'email'
      ? persons.filter((person) => email && normalizeEmail(person.email) === email)
      : persons.filter((person) => phone && normalizePhone(person.phone) === phone)
    const secondary = identity.otpChannel === 'email'
      ? persons.filter((person) => phone && normalizePhone(person.phone) === phone)
      : persons.filter((person) => email && normalizeEmail(person.email) === email)
    const primaryIds = new Set(primary.map((item) => item.id))
    const secondaryIds = new Set(secondary.map((item) => item.id))
    if (primary.length > 1) return { ambiguous: true, reason: 'Kontak terverifikasi terhubung ke lebih dari satu data warga. Petugas perlu memeriksa identitas secara langsung.' }
    if (primary.length === 1) {
      const found = primary[0]
      if (secondary.length && !secondaryIds.has(found.id)) return { ambiguous: true, reason: 'Nomor WhatsApp dan email mengarah ke data yang berbeda. Hubungi petugas agar data tidak tertukar.' }
      if (normalizeName(found.name) !== normalizeName(identity.name)) return { ambiguous: true, reason: 'Kontak ditemukan, tetapi nama tidak cocok dengan data sebelumnya. Petugas perlu memeriksa identitas sebelum transaksi dilanjutkan.' }
      return { person: found }
    }
    if (secondary.length) return { ambiguous: true, reason: 'Kontak tambahan cocok dengan data lain, tetapi kontak yang diverifikasi belum cocok. Gunakan kontak pemilik data yang benar atau hubungi petugas.' }
    return { person: null }
  }
  function terminal(tx) { return TERMINAL.has(String(tx.status || '').toLowerCase()) }
  function unpaid(tx) { return UNPAID_STATUSES.has(String(tx.status || '').toLowerCase()) }
  function expireIfNeeded(tx) {
    if (!tx || tx.status !== 'pending') return false
    const period = db().periods.find((item) => item.id === tx.periodId && item.tenantId === tx.tenantId)
    const expiredByTime = transactionExpiryReached(tx)
    const expiredByPeriod = period && ['ditutup', 'closed', 'selesai'].includes(String(period.status || '').toLowerCase())
    if (!expiredByTime && !expiredByPeriod) return false
    tx.status = 'expired'
    tx.expiredAt = A.now()
    tx.expiryReason = expiredByTime
      ? 'Batas waktu verifikasi Amil selama 2 jam telah berakhir.'
      : 'Periode zakat telah ditutup.'
    audit(tx.tenantId, 'PUBLIC_INTAKE_TRANSACTION_EXPIRED', `Transaksi ${tx.serial} kedaluwarsa otomatis: ${tx.expiryReason}`)
    A.persist()
    return true
  }
  function activeTransactionsFor(ctx, personId) {
    if (!personId || !ctx?.link) return []
    const records = db().transactions.filter((tx) => tx.tenantId === ctx.link.tenantId && tx.periodId === ctx.link.periodId && tx.personId === personId)
    records.forEach(expireIfNeeded)
    return records.filter(unpaid).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  }
  function hasCommitteeProgress(tx) {
    return Boolean(tx.verifiedAt || tx.verifiedBy || tx.handledBy || tx.operatorId || tx.assignedAmilId || tx.shiftId || tx.depositId
      || db().deposits.some((deposit) => deposit.tenantId === tx.tenantId && Array.isArray(deposit.transactionIds) && deposit.transactionIds.includes(tx.id)))
  }
  function canCancelPublic(tx, personId, tenantId) {
    return Boolean(tx && tx.tenantId === tenantId && tx.personId === personId && CANCELABLE_SOURCES.has(tx.source)
      && tx.status === 'pending' && !hasCommitteeProgress(tx) && !transactionExpiryReached(tx))
  }
  function money(value) { return `Rp ${Math.round(Number(value || 0)).toLocaleString('id-ID')}` }
  function kilos(value) { return `${Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg` }
  function transactionSummary(tx) {
    const tenant = tenantById(tx.tenantId)
    const person = db().persons.find((item) => item.id === tx.personId && item.tenantId === tx.tenantId)
    const totalMoney = (tx.lines || []).filter((line) => line.type === 'uang').reduce((sum, line) => sum + Number(line.value || 0), 0)
    const totalRice = (tx.lines || []).filter((line) => line.type === 'beras').reduce((sum, line) => sum + Number(line.value || 0), 0)
    const canCancel = canCancelPublic(tx, person?.id, tx.tenantId)
    const stateLabel = ({ pending: 'Menunggu verifikasi Amil', paid: 'Disahkan Amil · menunggu proses Bendahara', disetor: 'Diserahkan ke Bendahara', terverifikasi: 'Terverifikasi Bendahara', expired: 'Kedaluwarsa', batal: 'Dibatalkan' })[tx.status] || String(tx.status || '—')
    return `<article class="card pi-transaction-card"><div class="pi-card-heading"><div><small>TRANSAKSI ${esc(tenant?.publicCode || tenant?.id || '')}</small><h3 class="mono">${esc(tx.serial || tx.id)}</h3></div><span class="tag ${tx.status === 'pending' ? 'warn' : ['paid', 'disetor', 'terverifikasi'].includes(tx.status) ? 'ok' : 'bad'}">${esc(stateLabel)}</span></div><div class="pi-tx-facts"><div><small>Nama</small><b>${esc(person ? A.displayName(person) : 'Muzakki')}</b></div><div><small>Tanggal</small><b>${esc(new Date(tx.createdAt).toLocaleString('id-ID'))}</b></div><div><small>Jenis</small><b>${esc((tx.lines || []).map((line) => line.category).join(', '))}</b></div><div><small>Jumlah</small><b>${tx.jiwa || 1} orang / unit</b></div><div><small>Total uang</small><b>${money(totalMoney)}</b></div><div><small>Total beras</small><b>${kilos(totalRice)}</b></div><div><small>Batas verifikasi Amil (2 jam)</small><b>${tx.expiresAt ? esc(new Date(tx.expiresAt).toLocaleString('id-ID')) : '—'}</b></div></div>${tx.status === 'pending' ? '<p class="caption">Segera tunjukkan QR ke meja Amil. Verifikasi harus selesai maksimal 2 jam sejak transaksi dibuat; setelah itu transaksi kedaluwarsa dan QR tidak berlaku.</p>' : ''}<div class="actions"><button type="button" class="btn sm primary" data-public-intake-action="view-receipt" data-id="${esc(tx.id)}">Lihat / unduh bukti dan QR</button>${canCancel ? `<button type="button" class="btn sm danger" data-public-intake-action="start-cancel" data-id="${esc(tx.id)}">Batalkan rencana</button>` : ''}</div>${canCancel ? '<p class="caption">Rencana ini masih Pending dan belum diproses petugas. Pembatalan tersedia setelah konfirmasi dan alasan.</p>' : '<p class="caption">Pembatalan tidak tersedia untuk transaksi yang sudah diproses Amil/panitia, berstatus Paid, atau bukan transaksi mandiri.</p>'}</article>`
  }
  function paymentForm(ctx, session) {
    const rules = db().rules.find((item) => item.tenantId === ctx.link.tenantId) || { moneyRate: 45000, riceRate: 2.5 }
    const currentPerson = session.personId ? db().persons.find((item) => item.id === session.personId && item.tenantId === ctx.link.tenantId) : null
    const familyDependents = session.identity?.familyDependents || currentPerson?.familyDependents || null
    const dependentCount = window.__SIZISNUR_DEPENDENT_COUNT?.(familyDependents) || 1
    const defaultDue = Number(rules.moneyRate || 45000) * dependentCount
    const sharedFields = window.__SIZISNUR_TRANSACTION_FORM_FIELDS
      ? window.__SIZISNUR_TRANSACTION_FORM_FIELDS('public', dependentCount, String(defaultDue), Boolean(familyDependents), ctx.period?.isRamadan === true)
      : '<div class="alert danger">Modul kalkulator transaksi bersama belum dimuat. Muat ulang halaman aplikasi.</div>'
    return `<section class="card pi-form-card"><div class="pi-step-label">LANGKAH 3 DARI 3 · RENCANA ZAKAT</div><h2>Rencana pembayaran zakat</h2><p>Satu kontak pilihan sudah diverifikasi melalui simulasi. Rincian pembayaran menggunakan modul transaksi yang sama dengan input petugas dan Layanan Mandiri.</p><div class="pi-identity-summary"><b>${esc(session.identity.name)}</b><span>${esc(session.identity.phone)} · ${esc(session.identity.domicileStatus === 'non_daerah' ? 'Dari luar daerah' : 'Warga daerah lembaga')}</span><small>${esc(session.identity.address)}</small></div><form data-public-intake-form="transaction" data-tenant-id="${esc(ctx.link.tenantId)}" data-shared-tenant-id="${esc(ctx.link.tenantId)}">
      ${sharedFields}
      <div class="field"><label for="pi-note">Catatan untuk Amil (opsional)</label><textarea id="pi-note" name="note" rows="2"></textarea></div>
      <label class="check"><input type="checkbox" name="confirm" value="yes" required> Saya memahami ini rencana pembayaran berstatus Pending. Pembayaran baru sah setelah diterima, diperiksa, dan disahkan Amil.</label>
      ${window.__SIZISNUR_TRANSACTION_FORM_ACTION ? window.__SIZISNUR_TRANSACTION_FORM_ACTION() : '<div class="form-actions transaction-submit-actions"><button type="submit" class="btn primary">Konfirmasi Zakat</button><p class="caption transaction-submit-note">Tekan tombol ini untuk memproses transaksi dan menerbitkan QR. Tunjukkan QR kepada Amil untuk verifikasi pembayaran; transaksi belum lunas sampai disahkan Amil.</p></div>'}
    </form></section>`
  }
  function renderExistingTransactions(ctx, session) {
    const allForPeriod = session.personId ? db().transactions.filter((tx) => tx.tenantId === ctx.link.tenantId && tx.periodId === ctx.link.periodId && tx.personId === session.personId).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))) : []
    allForPeriod.forEach(expireIfNeeded)
    const records = activeTransactionsFor(ctx, session.personId)
    const previous = allForPeriod.filter((tx) => !unpaid(tx))
    const cancelled = previous.filter(terminal)
    const settled = previous.filter((tx) => !terminal(tx))
    if (session.cancelTxId) {
      const tx = records.find((item) => item.id === session.cancelTxId)
      if (!tx || !canCancelPublic(tx, session.personId, ctx.link.tenantId)) {
        session.cancelTxId = null
      } else return `<section class="card pi-form-card"><div class="pi-step-label">KONFIRMASI PEMBATALAN</div><h2>Batalkan rencana ${esc(tx.serial)}</h2><div class="alert warn">QR lama akan langsung tidak berlaku. Catatan pembatalan tetap tersimpan untuk audit dan tidak menghapus transaksi secara permanen.</div><form data-public-intake-form="cancel" data-id="${esc(tx.id)}"><div class="field"><label for="pi-cancel-reason">Alasan pembatalan *</label><textarea id="pi-cancel-reason" name="reason" rows="3" required minlength="5"></textarea></div><label class="check"><input type="checkbox" name="confirmCancel" value="yes" required> Saya memahami QR transaksi ini akan dinonaktifkan.</label><div class="form-actions"><button type="submit" class="btn danger">Konfirmasi pembatalan</button><button type="button" class="btn" data-public-intake-action="cancel-back">Kembali</button></div></form></section>`
    }
    if (records.length) {
      return `<section class="card pi-form-card"><div class="pi-step-label">TRANSAKSI BELUM DISELESAIKAN</div><h2>Transaksi belum lunas ditemukan</h2><p>Kontak dan nama Anda cocok dengan data lembaga serta periode aktif ini. Selesaikan atau periksa transaksi yang masih menunggu agar tidak terjadi pembayaran ganda.</p>${records.map(transactionSummary).join('')}${previous.length ? `<details class="pi-history"><summary>Riwayat transaksi lainnya (${previous.length})</summary>${previous.map(transactionSummary).join('')}</details>` : ''}</section>`
    }
    const previousNotice = settled.length ? `<details class="pi-history"><summary>Riwayat transaksi yang sudah diproses (${settled.length})</summary>${settled.map(transactionSummary).join('')}</details>` : ''
    const cancelledNotice = cancelled.length ? `<div class="alert light">Ada ${cancelled.length} catatan transaksi batal/kedaluwarsa. Catatan tersebut tetap tersimpan dan tidak menghalangi rencana baru.</div>` : ''
    return `${cancelledNotice}${paymentForm(ctx, session)}${previousNotice}`
  }
  function cardDeliveryPopup(ctx, session) {
    if (!session.cardDelivery || !window.__SIZISNUR_MUZAKKI_CARDS) return ''
    const person = db().persons.find((item) => item.id === session.cardDelivery.personId && item.tenantId === ctx.link.tenantId)
    const card = db().muzakki.find((item) => item.id === session.cardDelivery.cardId && item.tenantId === ctx.link.tenantId)
    if (!person || !card) return ''
    const channels = [person.phone ? `WhatsApp ${esc(person.phone)}` : '', person.email ? `Email ${esc(person.email)}` : ''].filter(Boolean)
    return `<div class="pi-card-delivery-overlay"><section class="pi-card-delivery-dialog" role="dialog" aria-modal="true" aria-label="Simulasi pengiriman Kartu Muzakki"><div class="pi-card-delivery-head"><div><small>PESAN OTOMATIS</small><h2>Kartu Muzakki diterbitkan</h2></div><button type="button" class="btn" data-public-intake-action="card-delivery-dismiss">Tutup</button></div><div class="alert ok"><b>Pendaftaran identitas pada ${esc(ctx.tenant.name)} berhasil.</b><p>Kartu QR ini disiapkan sebagai gambar pada pesan simulasi ke ${channels.join(' dan ') || 'kontak yang tersedia'}.</p><small>Pengiriman WhatsApp / email sungguhan belum aktif pada prototype.</small></div>${window.__SIZISNUR_MUZAKKI_CARDS.markup(person, card)}<div class="form-actions"><button type="button" class="btn primary" data-public-intake-action="card-download-png" data-id="${esc(person.id)}">Unduh kartu PNG</button><button type="button" class="btn" data-public-intake-action="card-download-pdf" data-id="${esc(person.id)}">Cetak / Simpan PDF</button></div><p class="caption">QR hanya berlaku untuk ${esc(ctx.tenant.name)}. Pindai QR tidak menggantikan verifikasi OTP pada formulir publik.</p></section></div>`
  }
  function identityDuplicateStage(ctx, session) {
    const identity = window.__SIZISNUR_IDENTITY
    const matches = identity?.findMatches?.(ctx.link.tenantId, session.identity?.name) || []
    const pageSize = identity?.matchPageSize || 10
    const totalPages = Math.max(1, Math.ceil(matches.length / pageSize))
    const currentPage = Math.min(totalPages, Math.max(1, Number(session.nameMatchPage) || 1))
    const startIndex = (currentPage - 1) * pageSize
    const visibleMatches = matches.slice(startIndex, startIndex + pageSize)
    const callNameDraft = String(session.identityCallNameDraft || '')
    const cards = visibleMatches.map((candidate) => `<article class="identity-match-card"><div class="identity-match-title"><b>${esc(A.displayName ? A.displayName(candidate, candidate.name) : candidate.name)}</b>${candidate.exact ? '<span class="tag warn">Nama sama</span>' : '<span class="tag info">Nama mirip</span>'}</div><div class="identity-match-meta"><span>Kontak: ${esc(identity.maskPhone(candidate.phone))} · ${esc(identity.maskEmail(candidate.email))}</span><span>Alamat: ${esc(identity.maskAddress(candidate.address))}</span></div><button type="button" class="btn sm primary" data-public-intake-action="name-match-same" data-identity-target="${esc(candidate.key)}">Ya, ini orang yang sama</button></article>`).join('')
    const pagination = totalPages > 1 ? `<nav class="identity-match-pagination" aria-label="Navigasi hasil pencocokan nama"><span class="caption">Menampilkan <b>${startIndex + 1}–${startIndex + visibleMatches.length}</b> dari <b>${matches.length}</b> kandidat</span><div class="identity-match-pagination-actions"><button type="button" class="btn sm" data-public-intake-action="name-match-page" data-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''}>Sebelumnya</button><span aria-live="polite">Halaman <b>${currentPage}</b> dari <b>${totalPages}</b></span><button type="button" class="btn sm" data-public-intake-action="name-match-page" data-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''}>Selanjutnya</button></div></nav>` : ''
    return `<section class="card pi-form-card"><div class="pi-step-label">LANGKAH 3 · KONFIRMASI IDENTITAS</div><h2>Nama terdaftar yang sama atau serupa ditemukan</h2><div class="alert warn"><b>Kontak pilihan yang Anda masukkan sudah diverifikasi melalui simulasi.</b><p>Di lembaga ini terdapat nama lengkap yang sama atau mirip. Periksa kontak dan alamat terdaftar yang disamarkan sebelum memilih. OTP ini tidak membuktikan kepemilikan record orang yang sudah terdaftar. Jika memilih orang yang sama, kontak, alamat, dan data keluarga yang sudah terdaftar tidak akan ditimpa dari formulir publik. ${matches.length > pageSize ? `Terdapat ${matches.length} kandidat; ditampilkan ${pageSize} per halaman.` : ''}</p></div>${pagination}<div class="identity-match-list">${cards || '<div class="alert light">Data pembanding tidak lagi tersedia. Ulangi pengisian identitas.</div>'}</div>${pagination}<section class="identity-different"><h3>Orang yang berbeda?</h3><p>Isi nama panggilan / penanda. Nama panggilan harus berbeda hanya dari orang lain dengan nama lengkap yang sama persis di lembaga ini. Nama panggilan yang sama tetap boleh digunakan oleh orang dengan nama lengkap berbeda.</p><div class="field"><label for="pi-identity-callname">Nama panggilan / penanda *</label><input id="pi-identity-callname" data-public-identity-callname maxlength="50" autocomplete="nickname" placeholder="Contoh: Jo / Joko Utara" value="${esc(callNameDraft)}"></div><button type="button" class="btn" data-public-intake-action="name-match-different">Bukan orang yang sama · lanjutkan</button><button type="button" class="btn ghost" data-public-intake-action="back-identity">Ubah data</button></section></section>`
  }
  function finalizePublicIdentity(ctx, session, person = null, callName = '') {
    const dataStore = ensureCollections()
    const identity = session.identity
    const isNewPerson = !person
    if (!person) {
      person = {
        id: A.id('PS'), tenantId: ctx.link.tenantId, name: identity.name, callName,
        phone: identity.phone, email: identity.email, address: identity.address,
        domicileStatus: identity.domicileStatus, areaId: identity.areaId || null,
        rwId: identity.rwId || null, rtId: identity.rtId || null,
        ...(identity.familyDependents ? { familyDependents: identity.familyDependents } : {}),
        ...(identity.whatsappTransactionalConsent ? { whatsappTransactionalConsent: true, whatsappTransactionalConsentAt: A.now() } : {}),
        intakeSource: 'public-intake', registeredAt: A.now(),
      }
      window.__SIZISNUR_MUZAKKI_CARDS?.validateContacts?.(ctx.link.tenantId, person)
      dataStore.persons.push(person)
      audit(ctx.link.tenantId, 'PUBLIC_MUZAKKI_REGISTERED', `Identitas ${person.id} didaftarkan setelah OTP terverifikasi`)
    } else {
      if (identity.whatsappTransactionalConsent && person.whatsappTransactionalConsent !== true) {
        person.whatsappTransactionalConsent = true
        person.whatsappTransactionalConsentAt = A.now()
        delete person.whatsappTransactionalConsentRevokedAt
      }
      // OTP proves access to the submitted contact, not ownership of this existing person record.
      // Keep registered contact, address, and household data unchanged on a public self-claim.
      audit(ctx.link.tenantId, 'PUBLIC_IDENTITY_MATCH_CONFIRMED', `Identitas publik setelah OTP ditautkan ke record ${person.id}; data profil terdaftar dipertahankan`)
    }
    if (isNewPerson && identity.familyDependents && !person.familyDependents) person.familyDependents = identity.familyDependents
    const cards = window.__SIZISNUR_MUZAKKI_CARDS
    if (!cards?.ensure) throw new Error('Modul penerbitan kartu belum tersedia. Muat ulang halaman aplikasi.')
    const issued = cards.ensure(person, 'public-intake')
    if (issued.created) {
      cards.delivery(person, issued.card)
      session.cardDelivery = { tenantId: ctx.link.tenantId, personId: person.id, cardId: issued.card.id, newlyIssued: true }
      audit(ctx.link.tenantId, 'MUZAKKI_CARD_ISSUED', `Kartu ${issued.card.cardCode} diterbitkan dan pesan simulasi disiapkan`)
    } else session.cardDelivery = null
    session.personId = person.id
    session.lookupError = ''
    session.pendingNameMatches = null
    session.verifiedUntil = Date.now() + 10 * 60 * 1000
    session.stage = 'match'
    A.persist()
    A.render()
    return person
  }
  function selectPublicNameMatch(targetKey) {
    const ctx = currentPublicContext()
    if (!ctx.link) throw new Error(ctx.error || 'Tautan tidak tersedia.')
    const session = sessionFor(ctx.token)
    if (session.stage !== 'duplicate-name' || Date.now() > session.verifiedUntil) throw new Error('Sesi verifikasi identitas sudah berakhir. Ulangi OTP.')
    const candidates = window.__SIZISNUR_IDENTITY?.findMatches?.(ctx.link.tenantId, session.identity?.name) || []
    const candidate = candidates.find((item) => item.key === targetKey)
    if (!candidate) throw new Error('Data pembanding sudah berubah. Periksa ulang identitas.')
    const person = window.__SIZISNUR_IDENTITY.ensurePersonForMatch(candidate, ctx.link.tenantId)
    if (!person) throw new Error('Data identitas terdaftar tidak dapat dibuka.')
    finalizePublicIdentity(ctx, session, person)
    A.toast('Identitas berhasil ditautkan ke data terdaftar setelah OTP dan konfirmasi.', 'success')
  }
  function createPublicDistinctPerson(callNameInput = null) {
    const ctx = currentPublicContext()
    if (!ctx.link) throw new Error(ctx.error || 'Tautan tidak tersedia.')
    const session = sessionFor(ctx.token)
    if (session.stage !== 'duplicate-name' || Date.now() > session.verifiedUntil) throw new Error('Sesi verifikasi identitas sudah berakhir. Ulangi OTP.')
    const callName = String(callNameInput ?? document.querySelector('[data-public-identity-callname]')?.value ?? session.identityCallNameDraft ?? '').trim()
    window.__SIZISNUR_IDENTITY?.validateCallName?.(ctx.link.tenantId, session.identity.name, callName)
    finalizePublicIdentity(ctx, session, null, callName)
    A.toast('Identitas baru berhasil didaftarkan dengan nama panggilan unik.', 'success')
  }
  function renderIntake() {
    const ctx = currentPublicContext()
    if (ctx.error) return `<div class="pi-public-shell"><div class="pi-public-card"><div class="pi-logo"><img src="assets/sizisnur-logo-mark.png" alt="SiZisNur"><b>SiZisNur</b></div><div class="alert danger"><b>Formulir tidak dapat dibuka</b><br>${esc(ctx.error)}</div><button type="button" class="btn" data-public-intake-action="back-home">Kembali ke beranda</button></div></div>`
    const session = sessionFor(ctx.token)
    return `<div class="pi-public-shell"><main class="pi-public-card">${publicHeader(ctx.tenant, ctx.period)}<section class="pi-welcome"><span class="eyebrow">LAYANAN PENDATAAN MANDIRI</span><h1>Assalamu'alaikum!</h1><p>Silakan isi data dan rencana zakat untuk <b>${esc(ctx.tenant.name)}</b>. Anda tidak perlu mempunyai akun atau login SiZisNur.</p><div class="pi-mini-facts"><span>${esc(ctx.tenant.daerah || 'Wilayah lembaga')}</span><span>${esc(window.__SIZISNUR_PERIOD_LABEL?.(ctx.period) || ctx.period.name || 'Periode aktif')}</span></div></section>${session.stage === 'identity' ? identityForm(ctx, session) : session.stage === 'otp' ? otpForm(ctx, session) : session.stage === 'duplicate-name' ? identityDuplicateStage(ctx, session) : session.stage === 'match' ? `<section class="pi-verified-banner"><span>✓</span><div><b>Kontak terverifikasi (simulasi)</b><small>Hasil pencarian dibatasi pada lembaga dan periode ini.</small></div></section>${Date.now() > session.verifiedUntil ? `<div class="alert warn">Sesi verifikasi telah berakhir. Ulangi verifikasi kontak sebelum melihat atau mengubah transaksi.</div><button type="button" class="btn primary" data-public-intake-action="back-identity">Verifikasi ulang</button>` : session.lookupError ? `<div class="alert warn"><b>Perlu pemeriksaan petugas</b><br>${esc(session.lookupError)}<p>Untuk mencegah data warga tertukar, formulir transaksi baru dan akses transaksi lama dinonaktifkan sampai identitas diperiksa.</p></div><button type="button" class="btn" data-public-intake-action="back-identity">Periksa kembali data</button>` : renderExistingTransactions(ctx, session)}` : `<section class="card pi-form-card"><h2>Rencana zakat berhasil dicatat</h2><div class="alert ok">Rencana transaksi disimpan dengan status Pending. Ini belum menjadi bukti pembayaran resmi. Tolong datangi amil lembaga dan tunjukkan QR untuk melanjutkan proses pembayaran dan akad.</div>${session.createdTransactionId ? `<button type="button" class="btn primary" data-public-intake-action="view-receipt" data-id="${esc(session.createdTransactionId)}">Lihat / unduh bukti dan QR</button>` : ''}<button type="button" class="btn" data-public-intake-action="restart">Kembali ke awal formulir</button></section>`}${cardDeliveryPopup(ctx, session)}<footer class="pi-public-footer">SiZisNur · Formulir publik lembaga · Evaluasi simulasi, bukan layanan transaksi nyata.</footer><button type="button" class="btn ghost" data-public-intake-action="back-home">Keluar dari formulir</button></main><div id="modal-root"></div></div>`
  }
  function renderReceipt(tx) {
    if (expireIfNeeded(tx)) A.persist()
    const period = db().periods.find((item) => item.id === tx.periodId && item.tenantId === tx.tenantId)
    const inactive = terminal(tx) || transactionExpiryReached(tx) || (period && ['ditutup', 'closed', 'selesai'].includes(String(period.status || '').toLowerCase()))
    const sharedMarkup = window.__SIZISNUR_RECEIPT_MARKUP?.(tx)
    const fallback = `<div class="alert warn">Struk standar belum tersedia. Muat ulang halaman aplikasi untuk memuat modul transaksi bersama.</div>`
    const actions = `${!inactive ? `<div class="form-actions"><button type="button" class="btn primary" data-public-intake-action="print-receipt" data-id="${esc(tx.id)}">Cetak / Simpan PDF</button><button type="button" class="btn" data-public-intake-action="download-receipt-png" data-id="${esc(tx.id)}">Unduh gambar PNG</button></div>` : ''}<div class="form-actions"><button type="button" class="btn" data-modal-close>Tutup</button></div>`
    A.modal(`Bukti transaksi ${tx.serial}`, `${sharedMarkup || fallback}${actions}`, true)
  }
  async function downloadReceiptPng(tx) {
    if (window.__SIZISNUR_DOWNLOAD_RECEIPT_PNG) return window.__SIZISNUR_DOWNLOAD_RECEIPT_PNG(tx)
    if (!window.document?.createElement || !window.URL?.createObjectURL) throw new Error('Fitur unduh gambar tidak didukung browser ini. Gunakan Cetak / Simpan PDF.')
    const canvas = document.createElement('canvas')
    canvas.width = 900; canvas.height = 1260
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas tidak tersedia. Gunakan Cetak / Simpan PDF.')
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#145b43'; ctx.textAlign = 'center'; ctx.font = 'bold 34px Arial'
    ctx.fillText(tenantById(tx.tenantId)?.name || 'SiZisNur', 450, 70)
    ctx.fillStyle = '#222'; ctx.font = '22px Arial'; ctx.fillText(tx.status === 'pending' ? 'STRUK RENCANA ZAKAT' : `STATUS: ${tx.status}`, 450, 116)
    const person = db().persons.find((item) => item.id === tx.personId && item.tenantId === tx.tenantId)
    const totals = (tx.lines || []).reduce((result, line) => { if (line.type === 'beras') result.rice += Number(line.value || 0); else result.money += Number(line.value || 0); return result }, { money: 0, rice: 0 })
    const rows = [['Nomor transaksi', tx.serial], ['Muzakki', A.displayName(person, 'Muzakki')], ['Kategori', (tx.lines || []).map((line) => line.category).join(', ')], ['Uang', money(totals.money)], ['Beras', kilos(totals.rice)], ['Status', tx.status]]
    ctx.textAlign = 'left'; ctx.fillStyle = '#222'; ctx.font = '24px Arial'
    let y = 190
    rows.forEach(([label, value]) => { ctx.fillText(label, 70, y); ctx.textAlign = 'right'; ctx.fillText(String(value), 830, y); ctx.textAlign = 'left'; y += 62 })
    if (!terminal(tx) && !transactionExpiryReached(tx)) {
      const token = `SIZISNUR|${tx.tenantId}|${tx.id}|${tx.serial}`
      const svg = A.qr(token).match(/<svg[\s\S]*?<\/svg>/i)?.[0]
      if (svg) {
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
        try { const image = new Image(); await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url }); ctx.drawImage(image, 320, y + 30, 260, 260) } finally { URL.revokeObjectURL(url) }
      }
    }
    ctx.textAlign = 'center'; ctx.font = '18px Arial'; ctx.fillText('SIMULASI — bukan bukti pembayaran resmi', 450, 1195)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('Gambar bukti gagal dibuat.')
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `SiZisNur-${tx.serial}.png`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function findPublicTransaction(txId, session) {
    const ctx = currentPublicContext()
    if (!ctx.link || !session?.personId) return null
    return db().transactions.find((tx) => tx.id === txId && tx.tenantId === ctx.link.tenantId && tx.personId === session.personId) || null
  }
  function applyPublicCardToken(token, ctx, session) {
    const cards = window.__SIZISNUR_MUZAKKI_CARDS
    if (!cards?.lookup) throw new Error('Modul kartu Muzakki belum dimuat. Muat ulang halaman aplikasi.')
    const match = cards.lookup(token, ctx.link.tenantId)
    const person = match.person
    session.scannedCardPersonId = person.id
    session.scannedCardToken = String(token).trim()
    session.cardPrefill = {
      name: person.name || '', phone: person.phone || '', email: person.email || '', address: person.address || '',
      domicileStatus: person.domicileStatus || 'non_daerah', areaId: person.areaId || '', rwId: person.rwId || '', rtId: person.rtId || '',
      familyDependents: person.familyDependents || null, otpChannel: 'whatsapp',
    }
    A.toast(`Kartu ${match.card.cardCode} dikenali. OTP tetap wajib diverifikasi.`, 'success')
    A.render()
    return match
  }
  function stopPublicCardCamera() {
    if (publicCardCameraLoop) window.clearInterval(publicCardCameraLoop)
    publicCardCameraLoop = null
    if (publicCardCameraStream) publicCardCameraStream.getTracks().forEach((track) => track.stop())
    publicCardCameraStream = null
    const video = $('pi-card-camera')
    if (video) { video.pause(); video.srcObject = null; video.hidden = true }
  }
  async function startPublicCardCamera(ctx, session) {
    const video = $('pi-card-camera')
    if (!video) throw new Error('Elemen kamera kartu tidak tersedia')
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Browser tidak mendukung kamera. Tempel token QR secara manual.')
    if (!('BarcodeDetector' in window)) throw new Error('Pemindai QR native belum didukung browser ini. Tempel token QR secara manual.')
    publicCardCameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    video.srcObject = publicCardCameraStream; video.hidden = false; await video.play()
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
    publicCardCameraLoop = window.setInterval(async () => {
      try {
        const codes = await detector.detect(video)
        if (codes.length) {
          const input = $('pi-card-token'); if (input) input.value = codes[0].rawValue
          stopPublicCardCamera()
          applyPublicCardToken(codes[0].rawValue, ctx, session)
        }
      } catch (error) { stopPublicCardCamera(); A.toast(error.message || 'QR kartu tidak dapat dibaca.', 'error') }
    }, 450)
  }
  function beginIdentity(form, session, ctx) {
    const data = form?.data || Object.fromEntries(new FormData(form).entries())
    const name = String(data.name || '').trim()
    const phone = String(data.phone || '').trim()
    const email = String(data.email || '').trim()
    const address = String(data.address || '').trim()
    if (!name || !address || (!phone && !email)) throw new Error('Nama, alamat, dan minimal satu kontak aktif (email atau WhatsApp) wajib diisi.')
    if (data.consent !== 'yes') throw new Error('Konfirmasi bahwa Anda memahami batas simulasi wajib dicentang.')
    if (phone && !validPhoneInput(phone)) throw new Error('Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit). Pastikan nomor terdaftar pada WhatsApp.')
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Format email belum valid.')
    if (session.scannedCardPersonId) {
      const cards = window.__SIZISNUR_MUZAKKI_CARDS
      const cardMatch = cards?.lookup?.(session.scannedCardToken, ctx.link.tenantId)
      const cardPerson = cardMatch?.person
      if (!cardPerson || cardPerson.id !== session.scannedCardPersonId) throw new Error('Kartu tidak lagi valid pada lembaga ini. Pindai ulang kartu yang benar.')
      if (normalizeName(name) !== normalizeName(cardPerson.name)) throw new Error('Nama harus sesuai dengan data pada kartu. Perubahan identitas perlu dibantu petugas lembaga.')
      if (phone && normalizePhone(phone) !== normalizePhone(cardPerson.phone)) throw new Error('Nomor WhatsApp tidak sesuai dengan kartu Muzakki. Hubungi petugas untuk memperbarui kontak.')
      if (email && normalizeEmail(email) !== normalizeEmail(cardPerson.email)) throw new Error('Email tidak sesuai dengan kartu Muzakki. Hubungi petugas untuk memperbarui kontak.')
    }
    if (!window.__SIZISNUR_SAVE_DOMICILE) throw new Error('Modul Master Wilayah belum tersedia. Muat ulang halaman aplikasi.')
    const domicile = window.__SIZISNUR_SAVE_DOMICILE({}, data, ctx.link.tenantId)
    const submittedFamily = window.__SIZISNUR_PARSE_DEPENDENTS?.(data) || null
    const previousFamily = session.identity?.familyDependents || session.cardPrefill?.familyDependents || null
    session.identity = { name, phone, email, address, ...domicile, familyDependents: submittedFamily || previousFamily, whatsappTransactionalConsent: data.whatsappTransactionalConsent === 'yes', otpChannel: null }
    session.otpChallenges = []
    session.otp = null
    session.otpAttempts = 0
    session.otpResends = 0
    session.otpLastSentAt = 0
    session.verifiedUntil = 0
    const channels = [ ...(email ? ['email'] : []), ...(phone ? ['whatsapp'] : []) ]
    if (channels.length === 1) { startPublicOtp(session, channels[0]); return }
    const options = channels.map((channel) => {
      const destination = channel === 'email' ? email : phone
      const label = channel === 'email' ? 'Gunakan email' : 'Gunakan WhatsApp'
      const helper = channel === 'email' ? 'Kode 6 digit melalui pesan email simulasi.' : 'Reverse OTP · pengguna memulai chat dan mengirim kode sesi.'
      return `<button type="button" class="otp-channel-option" data-public-intake-action="choose-otp-channel" data-channel="${channel}"><span class="channel-icon">${channel === 'email' ? '✉' : '📞'}</span><span><b>${label}</b><small>${esc(maskContact(destination, channel))} · ${helper}</small></span></button>`
    }).join('')
    A.modal('Pilih satu kanal verifikasi', `<div class="auth-oauth-sim"><p>Email dan WhatsApp sama-sama tersedia. Pilih <b>satu saja</b> untuk verifikasi identitas ini. Kanal yang tidak dipilih tidak akan menerima kode atau permintaan.</p><div class="otp-channel-choice">${options}</div><div class="form-actions"><button type="button" class="btn ghost" data-public-intake-action="cancel-otp-choice">Batalkan proses</button></div></div>`)
  }
  function verifyIdentityOtp(form, session, ctx) {
    const data = form?.data || Object.fromEntries(new FormData(form).entries())
    const challenge = session.otpChallenges?.[0] || {
      channel: session.identity?.otpChannel === 'email' ? 'email' : 'whatsapp', code: session.otp,
      expiresAt: session.otpExpiresAt, attempts: session.otpAttempts, status: 'active',
    }
    if (!challenge || !session.identity) throw new Error('Sesi verifikasi tidak ditemukan. Ulangi pengisian identitas.')
    if (challenge.status !== 'active') throw new Error(challenge.status === 'locked' ? 'Batas percobaan verifikasi tercapai. Silakan mulai ulang formulir.' : 'Sesi verifikasi tidak lagi aktif. Kirim ulang atau mulai ulang formulir.')
    if (Date.now() > Number(challenge.expiresAt || 0)) {
      challenge.status = 'expired'; challenge.code = null; challenge.reverseCode = null
      window.__SIZISNUR_VERIFICATION_SIMULATION?.close?.()
      window.__SIZISNUR_MESSAGE_CENTER?.markVerificationCompleted?.(challenge.id)
      A.render()
      throw new Error('Sesi verifikasi sudah kedaluwarsa. Kirim ulang permintaan untuk melanjutkan.')
    }
    const normalizeSender = (value) => {
      let digits = String(value || '').replace(/\D/g, '')
      if (digits.startsWith('62')) digits = `0${digits.slice(2)}`
      else if (digits.startsWith('8')) digits = `0${digits}`
      return digits
    }
    const senderMatches = challenge.channel !== 'whatsapp' || normalizeSender(data.senderDestination) === normalizeSender(challenge.destination)
    const verified = challenge.channel === 'whatsapp'
      ? senderMatches && /^\d{6}$/.test(String(data.reverseOtp || '').trim()) && String(data.reverseOtp).trim() === String(challenge.reverseCode || '')
      : String(data.otp || '').trim() === String(challenge.code || '')
    if (!verified) {
      challenge.attempts = Number(challenge.attempts || 0) + 1
      session.otpAttempts = challenge.attempts
      if (challenge.attempts >= 5) { challenge.status = 'locked'; challenge.code = null; challenge.reverseCode = null }
      A.render()
      throw new Error(challenge.status === 'locked'
        ? 'Batas 5 percobaan verifikasi tercapai. Mulai ulang formulir.'
        : challenge.channel === 'email'
          ? 'Kode verifikasi email tidak sesuai. Periksa kembali pesan demo.'
          : !senderMatches
            ? 'Nomor pengirim chat tidak cocok dengan nomor WhatsApp yang didaftarkan.'
            : 'Kode Reverse OTP tidak sesuai. Kirim kode enam digit yang tampil pada halaman verifikasi.')
    }
    challenge.status = 'verified'
    challenge.verifiedAt = A.now()
    challenge.code = null
    challenge.reverseCode = null
    window.__SIZISNUR_VERIFICATION_SIMULATION?.close?.()
    window.__SIZISNUR_MESSAGE_CENTER?.markVerificationCompleted?.(challenge.id)
    const lookup = identityLookup(ctx.link.tenantId, session.identity)
    if (lookup.ambiguous) { session.stage = 'match'; session.lookupError = lookup.reason; session.personId = null; session.verifiedUntil = Date.now() + 10 * 60 * 1000; A.render(); return }
    if (session.scannedCardPersonId && lookup.person?.id !== session.scannedCardPersonId) {
      session.stage = 'match'; session.lookupError = 'Kontak terverifikasi tidak cocok dengan kartu yang dipindai. Pastikan nomor WhatsApp pemilik kartu yang diverifikasi.'; session.personId = null; session.verifiedUntil = Date.now() + 10 * 60 * 1000; A.render(); return
    }
    const identity = window.__SIZISNUR_IDENTITY
    const nameMatches = identity?.findMatches?.(ctx.link.tenantId, session.identity.name) || []
    const lookupPersonId = lookup.person?.id || null
    const otherNameMatches = nameMatches.filter((item) => !(item.kind === 'person' && item.id === lookupPersonId))
    const matchedNameRecord = nameMatches.find((item) => item.kind === 'person' && item.id === lookupPersonId)
    const normalizePhone = (value) => String(value || '').replace(/\D/g, '').replace(/^0/, '62')
    const normalizeAddress = (value) => String(value || '').trim().toLocaleLowerCase('id-ID').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    const submittedDiffersFromMatched = Boolean(matchedNameRecord && (
      normalizePhone(session.identity.phone) !== normalizePhone(matchedNameRecord.phone) ||
      String(session.identity.email || '').trim().toLowerCase() !== String(matchedNameRecord.email || '').trim().toLowerCase() ||
      normalizeAddress(session.identity.address) !== normalizeAddress(matchedNameRecord.address)
    ))
    const needsChoice = otherNameMatches.length > 0 || submittedDiffersFromMatched || (!lookup.person && nameMatches.length > 0)
    if (needsChoice) {
      session.pendingNameMatches = nameMatches.map((item) => item.key)
      session.nameMatchPage = 1
      session.identityCallNameDraft = ''
      session.stage = 'duplicate-name'
      session.verifiedUntil = Date.now() + 10 * 60 * 1000
      A.render()
      return
    }
    finalizePublicIdentity(ctx, session, lookup.person || null, '', false)
  }
  function transactionData(form) { return Object.fromEntries(new FormData(form).entries()) }
  function createPublicTransaction(form, ctx, session, preparedData = null) {
    if (!session.personId && !session.identity) throw new Error('Identitas belum diverifikasi. Ulangi proses OTP.')
    if (Date.now() > session.verifiedUntil) throw new Error('Sesi verifikasi sudah berakhir. Silakan verifikasi kontak kembali.')
    const data = preparedData || transactionData(form)
    if (data.confirm !== 'yes') throw new Error('Konfirmasi bahwa transaksi masih Pending wajib dicentang.')
    const period = activePeriod(ctx.link.tenantId)
    if (!period || period.id !== ctx.link.periodId) throw new Error('Periode sudah tidak aktif. Minta tautan terbaru kepada petugas.')
    let person = session.personId ? db().persons.find((item) => item.id === session.personId && item.tenantId === ctx.link.tenantId) : null
    if (session.personId && !person) throw new Error('Data identitas tidak ditemukan. Hubungi petugas lembaga.')
    if (person) db().transactions.filter((tx) => tx.tenantId === ctx.link.tenantId && tx.periodId === period.id && tx.personId === person.id).forEach(expireIfNeeded)
    const duplicate = person ? db().transactions.find((tx) => tx.tenantId === ctx.link.tenantId && tx.periodId === period.id && tx.personId === person.id && unpaid(tx)) : null
    if (duplicate) throw new Error(`Transaksi aktif ${duplicate.serial} sudah ditemukan. Buka bukti transaksi sebelumnya.`)
    const rules = db().rules.find((item) => item.tenantId === ctx.link.tenantId)
    if (!rules) throw new Error('Tarif lembaga belum tersedia. Hubungi Admin lembaga.')
    const familyDependents = session.identity?.familyDependents || person?.familyDependents || null
    const dependentCount = window.__SIZISNUR_DEPENDENT_COUNT?.(familyDependents) || 1
    if (familyDependents) window.__SIZISNUR_SYNC_FITRAH_DATA?.(data, dependentCount)
    const payment = window.__SIZISNUR_TRANSACTION_PAYMENT?.(data, rules, period)
    if (!payment?.lines?.length) throw new Error('Kalkulator transaksi belum tersedia. Muat ulang halaman aplikasi.')
    const units = payment.jiwa
    const dataStore = ensureCollections()
    if (!person) {
      person = { id: A.id('PS'), tenantId: ctx.link.tenantId, name: session.identity.name, phone: session.identity.phone, email: session.identity.email, address: session.identity.address, domicileStatus: session.identity.domicileStatus, areaId: session.identity.areaId || null, rwId: session.identity.rwId || null, rtId: session.identity.rtId || null, ...(familyDependents ? { familyDependents } : {}), ...(session.identity.whatsappTransactionalConsent ? { whatsappTransactionalConsent: true, whatsappTransactionalConsentAt: A.now() } : {}), intakeSource: 'public-intake' }
      window.__SIZISNUR_MUZAKKI_CARDS?.validateContacts?.(ctx.link.tenantId, person)
      dataStore.persons.push(person)
    }
    const cardIssue = window.__SIZISNUR_MUZAKKI_CARDS?.ensure?.(person, 'public-intake')
    if (cardIssue?.created) {
      window.__SIZISNUR_MUZAKKI_CARDS.delivery(person, cardIssue.card)
      session.cardDelivery = { tenantId: ctx.link.tenantId, personId: person.id, cardId: cardIssue.card.id, newlyIssued: true }
    }
    const sequence = dataStore.transactions.filter((item) => item.tenantId === ctx.link.tenantId).length + 1
    const serial = `PU-${String(sequence).padStart(6, '0')}`
    const createdAt = A.now()
    const tx = {
      id: A.id('TR'), tenantId: ctx.link.tenantId, periodId: period.id, serial, personId: person.id,
      recordedBy: null, handledBy: null, operatorId: null, assignedAmilId: null, jiwa: units,
      lines: payment.lines, paymentEstimate: { due: payment.estimate.dueMoney, dueRice: payment.estimate.dueRice, paid: payment.paidMoney, paidRice: payment.paidRice, excessAllocated: payment.excessAllocatedMoney, excessAllocatedRice: payment.excessAllocatedRice, method: 'shared-multi-line-calculator', breakdown: payment.breakdown },
      source: 'public-intake', sourceLabel: window.__SIZISNUR_TRANSACTION_SOURCE_LABEL?.({ source: 'public-intake', tenantId: ctx.link.tenantId, personId: person.id }) || 'Publik (—)', publicIntakeLinkId: ctx.link.id, contactVerifiedChannel: session.identity.otpChannel,
      contactVerifiedAt: createdAt, createdAt, expiresAt: transactionExpiresAt(createdAt),
      status: 'pending', note: String(data.note || '').trim(),
    }
    dataStore.transactions.push(tx)
    dataStore.notifications.push?.({ id: A.id('NT'), tenantId: ctx.link.tenantId, personId: person.id, channel: 'prototype-local', status: 'lokal', date: A.today(), subject: `Rencana zakat ${serial}`, message: `Rencana zakat tersimpan melalui formulir publik ${tenantById(ctx.link.tenantId)?.name || ''}. Segera tunjukkan QR ke meja Amil; verifikasi harus selesai maksimal 2 jam sejak dibuat, yaitu ${new Date(tx.expiresAt).toLocaleString('id-ID')}.`  })
    audit(ctx.link.tenantId, 'PUBLIC_INTAKE_TRANSACTION_CREATED', `Rencana transaksi publik ${serial} dibuat; status Pending`)
    A.persist()
    session.personId = person.id
    session.createdTransactionId = tx.id
    session.stage = 'created'
    return tx
  }
  function cancelPublicTransaction(form, ctx, session) {
    if (Date.now() > session.verifiedUntil) throw new Error('Sesi verifikasi kontak sudah berakhir. Lakukan verifikasi ulang.')
    const txId = form.dataset.id
    const tx = findPublicTransaction(txId, session)
    if (!tx || !canCancelPublic(tx, session.personId, ctx.link.tenantId)) throw new Error('Transaksi tidak memenuhi syarat pembatalan. Hanya rencana mandiri yang masih Pending dan belum diproses petugas yang dapat dibatalkan.')
    const data = Object.fromEntries(new FormData(form).entries())
    const reason = String(data.reason || '').trim()
    if (reason.length < 5 || data.confirmCancel !== 'yes') throw new Error('Alasan minimal 5 karakter dan konfirmasi pembatalan wajib diisi.')
    tx.status = 'batal'
    tx.cancelReason = reason
    tx.cancelledAt = A.now()
    tx.cancelledBy = 'Pemilik kontak terverifikasi · Portal Publik Simulasi'
    tx.cancelledVia = 'public-intake'
    audit(ctx.link.tenantId, 'PUBLIC_INTAKE_TRANSACTION_CANCELLED', `Transaksi ${tx.serial} dibatalkan oleh kontak terverifikasi; alasan: ${reason}`)
    A.persist()
    session.cancelTxId = null
    A.toast('Rencana transaksi dibatalkan. QR lama tidak berlaku.', 'success')
    A.render()
  }
  function printBanner(link) {
    const tenant = tenantById(link.tenantId)
    const period = db().periods.find((item) => item.id === link.periodId && item.tenantId === link.tenantId)
    const url = portalUrl(link.token)
    const qr = A.qr(url)
    const brand = window.__SIZISNUR_TENANT_BRAND_MARKUP ? window.__SIZISNUR_TENANT_BRAND_MARKUP(tenant, 'banner') : `<h2>${esc(tenant?.name || 'Lembaga')}</h2>`
    const html = `<style>.tenant-brand-lockup{display:flex;align-items:center;justify-content:center;gap:14px}.tenant-brand-tenant-slot{position:relative;display:grid;place-items:center;flex:0 0 64px;width:64px;height:64px;overflow:hidden;border:1px solid #d9e6de;border-radius:12px;background:#fff}.tenant-brand-tenant-logo{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff}.tenant-brand-monogram{font-weight:900;color:#145b43}.tenant-brand-copy{display:block;min-width:0;text-align:left}.tenant-brand-name{font-size:23px;font-weight:800;color:#173b30}.tenant-brand-id{font-size:11px;color:#60756a}.sizisnur-watermarked{position:relative;isolation:isolate;overflow:hidden}.sizisnur-watermarked:before{content:"";position:absolute;z-index:0;inset:0;background:url("assets/sizisnur-logo-mark.png") center 58%/260px 260px no-repeat;opacity:.04;pointer-events:none}.sizisnur-watermarked>*{position:relative;z-index:1}</style><main class="sizisnur-watermarked" style="max-width:760px;margin:25px auto;padding:28px;text-align:center;font-family:Arial,sans-serif;border:4px solid #0b7a4b;border-radius:22px"><small style="letter-spacing:2px;color:#0b7a4b">LAYANAN DIGITAL ZAKAT · SIZISNUR</small><div style="margin:16px auto">${brand}</div><h1 style="font-size:36px;margin:14px 0">Formulir Zakat Mandiri</h1><p>${esc(window.__SIZISNUR_PERIOD_LABEL?.(period) || period?.name || 'Periode zakat')}</p><div style="width:300px;margin:25px auto">${qr}</div><h2>PINDAI QR UNTUK MENGISI DATA</h2><p>Isi identitas dan rencana zakat dari HP Anda. Tidak perlu membuat akun SiZisNur.</p><p style="word-break:break-all">${esc(url)}</p></main>`
    A.printWindow(`Banner Formulir Zakat ${tenant?.name || ''}`, html, false)
  }
  function managerAction(event, button) {
    const action = button.dataset.publicIntakeAction
    const user = A.user()
    const tenantId = user ? (A.session?.tenantId || user.tenantId) : null
    const link = (db().publicIntakeLinks || []).find((item) => item.id === button.dataset.id && item.tenantId === tenantId)
    if (action === 'create-link') {
      const created = createLink(); A.render(); A.toast('Tautan publik dan QR formulir berhasil diterbitkan (simulasi).', 'success'); return
    }
    if (['select-link', 'copy-link', 'share-wa', 'print-banner', 'revoke', 'preview'].includes(action) && !link) throw new Error('Tautan tidak ditemukan pada lembaga aktif.')
    if (action === 'select-link') { selectedManagerLinkId = link.id; A.render(); return }
    if (action === 'copy-link') { copyText(portalUrl(link.token)); return }
    if (action === 'share-wa') { const text = `Assalamu'alaikum. Silakan isi data dan rencana zakat melalui formulir publik ${tenantById(link.tenantId)?.name || 'lembaga'}: ${portalUrl(link.token)}\n\nCatatan: hanya gunakan tautan resmi SiZisNur atau hubungi kontak resmi lembaga.`; window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer'); return }
    if (action === 'print-banner') { printBanner(link); return }
    if (action === 'revoke') { if (!window.confirm('Cabut tautan publik ini? QR lama akan langsung tidak dapat digunakan pada simulasi.')) return; revokeLink(link.id); A.render(); A.toast('Tautan berhasil dicabut.', 'success'); return }
    if (action === 'preview') { state.publicIntakeToken = link.token; state.page = 'public-intake'; intakeSession = null; A.render(); return }
  }
  async function publicAction(button) {
    const action = button.dataset.publicIntakeAction
    const ctx = currentPublicContext()
    const session = ctx.link ? sessionFor(ctx.token) : null
    if (action === 'back-home') { stopPublicCardCamera(); state.page = A.user() ? (A.user().scope === 'platform' ? 'platform-admin' : 'dashboard') : 'landing'; state.publicIntakeToken = null; state.modal = null; A.render(); return }
    if (action === 'back-identity') { stopPublicCardCamera(); window.__SIZISNUR_VERIFICATION_SIMULATION?.close?.(); state.modal = null; if (session) { session.stage = 'identity'; session.otp = null; session.otpChallenges = []; session.verifiedUntil = 0; session.pendingNameMatches = null; session.nameMatchPage = 1; session.identityCallNameDraft = '' }; A.render(); return }
    if (action === 'name-match-page') {
      if (!session || session.stage !== 'duplicate-name' || Date.now() > session.verifiedUntil) throw new Error('Sesi verifikasi identitas sudah berakhir. Ulangi OTP.')
      const matches = window.__SIZISNUR_IDENTITY?.findMatches?.(ctx.link.tenantId, session.identity?.name) || []
      const pageSize = window.__SIZISNUR_IDENTITY?.matchPageSize || 10
      const totalPages = Math.max(1, Math.ceil(matches.length / pageSize))
      const requestedPage = Number(button.dataset.page)
      if (!Number.isFinite(requestedPage)) throw new Error('Halaman hasil pencocokan tidak valid.')
      session.identityCallNameDraft = String(document.querySelector('[data-public-identity-callname]')?.value || session.identityCallNameDraft || '')
      session.nameMatchPage = Math.min(totalPages, Math.max(1, requestedPage))
      A.render(); return
    }
    if (action === 'name-match-same') { selectPublicNameMatch(button.dataset.identityTarget); return }
    if (action === 'name-match-different') { createPublicDistinctPerson(); return }
    if (action === 'lookup-card') { const token = $('pi-card-token')?.value || ''; applyPublicCardToken(token, ctx, session); return }
    if (action === 'scan-card') { startPublicCardCamera(ctx, session).catch((error) => A.toast(error.message || String(error), 'error')); return }
    if (action === 'card-delivery-dismiss') { session.cardDelivery = null; A.render(); return }
    if (action === 'card-download-png') { window.__SIZISNUR_MUZAKKI_CARDS?.download?.(button.dataset.id, ctx.link.tenantId).catch((error) => A.toast(error.message || String(error), 'error')); return }
    if (action === 'card-download-pdf') { window.__SIZISNUR_MUZAKKI_CARDS?.print?.(button.dataset.id, ctx.link.tenantId); return }
    if (action === 'choose-otp-channel') {
      if (session?.stage !== 'identity' || !session.identity) throw new Error('Pilihan kanal verifikasi sudah tidak berlaku.')
      state.modal = null
      startPublicOtp(session, button.dataset.channel)
      return
    }
    if (action === 'cancel-otp-choice') {
      state.modal = null
      if (session) { session.otpChallenges = []; session.otp = null; session.stage = 'identity' }
      A.render(); return
    }
    if (action === 'resend-otp') {
      if (!session?.identity || !session.otpChallenges?.length) throw new Error('Isi identitas dan pilih kanal verifikasi terlebih dahulu.')
      const challenge = session.otpChallenges[0]
      const nowMs = Date.now()
      if (Number(challenge.resends || session.otpResends || 0) >= 3) throw new Error('Batas kirim ulang tercapai. Mulai ulang formulir untuk meminta verifikasi baru.')
      if (nowMs - Number(challenge.lastSentAt || session.otpLastSentAt || 0) < 30 * 1000) throw new Error('Tunggu 30 detik sebelum meminta kode baru.')
      challenge.code = challenge.channel === 'email' ? createOtp() : null
      challenge.reverseCode = challenge.channel === 'whatsapp' ? createOtp() : null
      challenge.createdAt = nowMs; challenge.expiresAt = nowMs + 5 * 60 * 1000
      challenge.attempts = 0; challenge.resends = Number(challenge.resends || 0) + 1
      challenge.lastSentAt = nowMs; challenge.status = 'active'; challenge.verifiedAt = null
      session.otp = challenge.code; session.otpExpiresAt = challenge.expiresAt
      session.otpAttempts = 0; session.otpResends = challenge.resends; session.otpLastSentAt = nowMs
      A.render(); showPublicOtpMessage(session)
      A.toast(challenge.channel === 'email' ? 'Pesan email simulasi baru ditampilkan.' : 'Kode Reverse OTP baru dibuat. Kirim melalui kanal WhatsApp demo.', 'success')
      return
    }
    if (action === 'restart') { if (ctx.link) resetIntake(ctx.token); A.render(); return }
    if (action === 'cancel-back') { if (session) session.cancelTxId = null; A.render(); return }
    if (action === 'start-cancel') { if (!session || !session.personId || !Number.isFinite(session.verifiedUntil) || Date.now() > session.verifiedUntil) throw new Error('Sesi verifikasi telah berakhir. Ulangi verifikasi kontak.'); const tx = findPublicTransaction(button.dataset.id, session); if (!tx || !canCancelPublic(tx, session.personId, ctx.link.tenantId)) throw new Error('Transaksi ini tidak dapat dibatalkan oleh Portal Publik.'); session.cancelTxId = tx.id; A.render(); return }
    if (action === 'view-receipt' || action === 'print-receipt' || action === 'download-receipt-png') {
      if (!session || Date.now() > session.verifiedUntil) throw new Error('Sesi verifikasi telah berakhir. Verifikasi kontak terlebih dahulu.')
      const tx = findPublicTransaction(button.dataset.id, session)
      if (!tx) throw new Error('Bukti transaksi tidak ditemukan atau bukan milik kontak terverifikasi.')
      if (action === 'view-receipt') { renderReceipt(tx); return }
      if (action === 'print-receipt') { A.printWindow(`Bukti ${tx.serial}`, `<div class="receipt">${renderReceiptPrint(tx)}</div>`, false); return }
      downloadReceiptPng(tx).catch((error) => A.toast(error.message || 'Gagal mengunduh bukti.', 'error'))
    }
  }
  function renderReceiptPrint(tx) {
    if (window.__SIZISNUR_RECEIPT_PRINT_HTML) return window.__SIZISNUR_RECEIPT_PRINT_HTML(tx)
    return `<div class="alert warn">Modul cetak struk bersama belum dimuat. Muat ulang halaman aplikasi.</div>`
  }


  async function onClick(event) {
    const button = event.target.closest?.('[data-public-intake-action]')
    if (!button) return
    event.preventDefault()
    try {
      if (state.page === 'public-intake-manager') managerAction(event, button)
      else await publicAction(button)
    } catch (error) { A.toast(error.message || String(error), 'error') }
  }
  async function onChange(event) {
    const fileInput = event.target
    if (fileInput?.dataset?.qrImageScan !== 'public-card' || !fileInput.files?.[0]) return
    try {
      stopPublicCardCamera()
      const ctx = currentPublicContext()
      if (!ctx.link) throw new Error(ctx.error || 'Tautan formulir tidak tersedia.')
      const session = sessionFor(ctx.token)
      const token = await window.SiZisNurQRImage.decode(fileInput.files[0])
      const tokenInput = $('pi-card-token')
      if (tokenInput) tokenInput.value = token
      // Keep the existing tenant-bound card lookup and mandatory OTP flow.
      applyPublicCardToken(token, ctx, session)
    } catch (error) {
      A.toast(error.message || 'Gambar QR kartu tidak dapat dibaca.', 'error')
    } finally {
      fileInput.value = ''
    }
  }

  function onSubmit(event) {
    const form = event.target.closest?.('[data-public-intake-form]')
    if (!form) return
    event.preventDefault()
    const ctx = currentPublicContext()
    if (!ctx.link) return A.toast(ctx.error || 'Tautan tidak tersedia.', 'error')
    const session = sessionFor(ctx.token)
    try {
      if (form.dataset.publicIntakeForm === 'identity') beginIdentity(form, session, ctx)
      else if (form.dataset.publicIntakeForm === 'otp') verifyIdentityOtp(form, session, ctx)
      else if (form.dataset.publicIntakeForm === 'transaction') {
        const payload = transactionData(form)
        const identityPerson = session.personId ? db().persons.find((item) => item.id === session.personId && item.tenantId === ctx.link.tenantId) : null
        const familyDependents = session.identity?.familyDependents || identityPerson?.familyDependents || null
        if (familyDependents) {
          const dependentCount = window.__SIZISNUR_DEPENDENT_COUNT?.(familyDependents) || 1
          window.__SIZISNUR_SYNC_FITRAH_DATA?.(payload, dependentCount)
        }
        const rules = db().rules.find((item) => item.tenantId === ctx.link.tenantId)
        if (!rules) throw new Error('Tarif lembaga belum tersedia. Hubungi Admin lembaga.')
        // Validate uniqueness and minimum obligations before asking to redirect any excess.
        const payment = window.__SIZISNUR_TRANSACTION_PAYMENT?.(payload, rules, ctx.period)
        if (!payment?.lines?.length) throw new Error('Kalkulator transaksi belum tersedia. Muat ulang halaman aplikasi.')
        if (window.__SIZISNUR_MAY_CONFIRM_TRANSACTION_EXCESS?.(form, payload)) return
        const tx = createPublicTransaction(form, ctx, session, payload)
        form.dataset.excessDecision = ''
        A.toast(`Rencana ${tx.serial} tersimpan sebagai Pending.`, 'success')
        A.render()
        renderReceipt(tx)
      } else if (form.dataset.publicIntakeForm === 'cancel') cancelPublicTransaction(form, ctx, session)
    } catch (error) { A.toast(error.message || String(error), 'error') }
  }

  // Manager UI route is included in the tenant role navigation.
  window.__SIZISNUR_PUBLIC_INTAKE_MANAGER_VIEW = managerView
  window.__SIZISNUR_PUBLIC_INTAKE = {
    createLink, revokeLink, findLink, portalUrl, currentPublicContext, identityLookup,
    activeTransactionsFor, canCancelPublic, createOtp, stopCamera: stopPublicCardCamera, getSession: () => intakeSession, showPublicOtpMessage,
    createPublicTransaction, cancelPublicTransaction, applyPublicCardToken, verifyIdentityOtp, beginIdentity, startPublicOtp, selectPublicNameMatch, createPublicDistinctPerson,
  }
  document.addEventListener('click', onClick)
  document.addEventListener('change', onChange)
  document.addEventListener('submit', onSubmit)
  window.addEventListener('pagehide', stopPublicCardCamera)

  const previousRender = A.render
  A.set('render', function renderWithPublicIntake() {
    if (state.page === 'public-intake') {
      const root = $('app')
      if (root) {
        root.innerHTML = renderIntake()
        const sharedForm = root.querySelector?.('[data-shared-transaction="yes"]')
        if (sharedForm) window.__SIZISNUR_UPDATE_TRANSACTION_FORM?.(sharedForm)
      }
      const modalRoot = $('modal-root')
      if (modalRoot) modalRoot.innerHTML = ''
      return
    }
    return previousRender()
  })

  const tokenFromUrl = queryToken()
  if (tokenFromUrl) {
    state.publicIntakeToken = tokenFromUrl
    state.page = 'public-intake'
    state.modal = null
    A.render()
  } else if (state.page === 'public-intake-manager') {
    A.render()
  }
})()
