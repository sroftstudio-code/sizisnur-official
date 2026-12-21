;
/* SiZisNur authentication-flow prototype.
   Passwords are PBKDF2-hashed in browser storage for realistic UX testing.
   This is not production authentication: there is no trusted server/session boundary. */
(function () {
  'use strict'
  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing')

  const state = A.state
  let db = A.db
  A.onDatabaseReplace((nextDatabase) => { if (nextDatabase?.version === 5) db = nextDatabase })
  const encoder = new TextEncoder()
  const ITERATIONS = 100000
  const AUTH_ALGORITHM = 'PBKDF2-SHA256'
  const $ = (id) => document.getElementById(id)
  const esc = A.e
  const fmtEmail = (value) => String(value || '').trim().toLowerCase()
  const fmtPhone = (value) => {
    const digits = String(value || '').replace(/\D/g, '')
    if (!digits) return ''
    if (digits.startsWith('0')) return `62${digits.slice(1)}`
    if (digits.startsWith('8')) return `62${digits}`
    return digits
  }
  const validPhoneInput = (value) => {
    const raw = String(value || '').trim()
    const digits = raw.replace(/\D/g, '')
    return Boolean(raw && /^\+?[0-9][0-9\s().-]*$/.test(raw) && digits.length >= 9 && digits.length <= 15)
  }
  const validEmailInput = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fmtEmail(value))
  const fmtName = (value) => String(value || '').trim().toLocaleLowerCase('id-ID').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ')
  const passwordRules = 'minimal 12 karakter, huruf besar, huruf kecil, angka, dan simbol'
  function validateStrongPassword(value) {
    const password = String(value || '')
    return password.length >= 12 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)
  }

  function base64(bytes) {
    let binary = ''
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
    return btoa(binary)
  }
  function fromBase64(value) {
    return Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
  }
  function cryptoApi() {
    const api = window.crypto
    if (!api?.subtle || !api?.getRandomValues) throw new Error('Browser belum menyediakan Web Crypto. Gunakan browser modern melalui HTTPS, localhost, atau akses Demo Langsung.')
    return api
  }
  async function hashPassword(password) {
    const raw = String(password || '')
    if (raw.length < 8) throw new Error('Password hash input tidak valid.')
    const api = cryptoApi()
    const salt = new Uint8Array(16)
    api.getRandomValues(salt)
    const key = await api.subtle.importKey('raw', encoder.encode(raw), 'PBKDF2', false, ['deriveBits'])
    const derived = await api.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, key, 256)
    return { algorithm: AUTH_ALGORITHM, iterations: ITERATIONS, salt: base64(salt), hash: base64(new Uint8Array(derived)) }
  }
  async function verifyPassword(password, credential) {
    if (!credential || credential.algorithm !== AUTH_ALGORITHM || !credential.salt || !credential.hash) return false
    const api = cryptoApi()
    const salt = fromBase64(credential.salt)
    const key = await api.subtle.importKey('raw', encoder.encode(String(password || '')), 'PBKDF2', false, ['deriveBits'])
    const derived = new Uint8Array(await api.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: Number(credential.iterations) || ITERATIONS, hash: 'SHA-256' }, key, 256))
    const expected = fromBase64(credential.hash)
    if (derived.length !== expected.length) return false
    let difference = 0
    for (let i = 0; i < derived.length; i += 1) difference |= derived[i] ^ expected[i]
    return difference === 0
  }
  function defaultPassword(user) {
    if (user.scope === 'platform' || user.role === 'Admin SiZisNur') return 'Root#2026'
    if (user.role === 'Muzakki') return 'Muzakki#2026'
    if (user.role === 'Admin') return 'Admin#2026'
    return 'Demo#2026'
  }
  async function initializeCredentials() {
    db.accounts ||= []
    db.applications ||= []
    const accounts = [...(db.users || []), ...(db.platformAdmins || [])]
    let changed = false
    const takenUsernames = new Set(accounts.map((user) => fmtName(user.username)).filter(Boolean))
    for (const user of accounts) {
      if (!user.username) {
        const source = String(user.email || user.id || 'pengguna').split('@')[0]
        let base = source.toLocaleLowerCase('id-ID').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9._-]/g, '').slice(0, 22) || 'pengguna'
        let candidate = base
        let suffix = 1
        while (takenUsernames.has(fmtName(candidate))) { candidate = `${base.slice(0, 18)}${suffix++}` }
        user.username = candidate
        takenUsernames.add(fmtName(candidate))
        changed = true
      }
      if (!user.passwordAuth) {
        user.passwordAuth = await hashPassword(defaultPassword(user))
        user.mustChangePassword = false
        user.passwordProvision = 'prototype-default'
        changed = true
      }
    }
    if (changed) A.persist()
    return true
  }
  const authReady = initializeCredentials()
  window.__SIZISNUR_AUTH_READY = authReady

  function temporaryPassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'
    let generated = ''
    do {
      const bytes = new Uint8Array(20)
      cryptoApi().getRandomValues(bytes)
      generated = Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('')
    } while (!validateStrongPassword(generated))
    return generated
  }

  // OTP is intentionally browser-local and visible only to exercise the UX in this prototype.
  // A production implementation must generate, deliver, and validate challenges server-side.
  const OTP_TTL_MS = 5 * 60 * 1000
  const OTP_MAX_ATTEMPTS = 5
  const OTP_RESEND_COOLDOWN_MS = 30 * 1000
  const OTP_MAX_RESENDS = 3
  function waMagicLinkClient() {
    const client = window.__SIZISNUR_WA_MAGIC_LINK
    if (!client) throw new Error('Modul WhatsApp Magic Link belum dimuat. Muat ulang aplikasi.')
    return client
  }
  function retryAfterSeconds(challenge) {
    return Math.max(0, Math.ceil((Number(challenge?.retryAfterUntil || 0) - Date.now()) / 1000))
  }
  async function sendWhatsAppMagicLink(challenge, isResend = false) {
    if (!challenge || challenge.channel !== 'whatsapp') throw new Error('Challenge WhatsApp tidak tersedia.')
    if (challenge.requestPending) throw new Error('Permintaan Magic Link sedang diproses.')
    if (retryAfterSeconds(challenge) > 0) throw new Error(`Tunggu ${retryAfterSeconds(challenge)} detik sebelum meminta link WhatsApp baru.`)
    if (isResend && challenge.resends >= OTP_MAX_RESENDS) throw new Error('Batas kirim ulang link WhatsApp tercapai. Mulai ulang proses atau coba kembali nanti.')
    const client = waMagicLinkClient()
    challenge.requestPending = true
    A.persist()
    A.render()
    try {
      const result = await Promise.resolve(client.requestMagicLink({
        challengeId: challenge.id,
        destination: challenge.destination,
        purpose: challenge.purpose || state.authFlow?.purpose || 'account-verification',
        tenantId: challenge.tenantId || null,
      }))
      const retryAfter = client.retryAfterSeconds(result)
      if (retryAfter === null) throw new Error('Respons API Magic Link tidak menyertakan retry_after (detik).')
      challenge.requestPending = false
      challenge.retryAfterSeconds = retryAfter
      challenge.retryAfterUntil = Date.now() + retryAfter * 1000
      challenge.lastSentAt = new Date().toISOString()
      if (result.status === 200) {
        challenge.linkRequests = Number(challenge.linkRequests || 0) + 1
        if (isResend) challenge.resends += 1
        challenge.createdAt = challenge.createdAt || new Date().toISOString()
        challenge.expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString()
        challenge.attempts = 0
        challenge.status = 'active'
        A.persist()
        A.render()
        client.startCountdown(retryAfter)
        const preview = result.data?.simulation
        if (preview?.magic_link && preview?.token) {
          window.__SIZISNUR_VERIFICATION_SIMULATION?.showWhatsAppMagicLinkMessage?.({
            destination: maskContact(challenge.destination, 'whatsapp'),
            inboxDestination: challenge.destination,
            challengeId: challenge.id,
            purpose: challenge.purpose,
            magicLink: preview.magic_link,
            token: preview.token,
            onConfirm: async ({ token }) => {
              const confirmation = await client.confirmMagicLink({ token, challengeId: challenge.id })
              if (confirmation.status !== 200 || confirmation.data?.verified !== true) {
                throw new Error(confirmation.data?.message || 'Konfirmasi Magic Link gagal.')
              }
              await completeOtpFlow({ magicLinkConfirmed: true })
            },
          })
        }
        A.toast(result.data?.message || 'Link verifikasi WhatsApp berhasil diminta.', 'success')
        return result
      }
      if (result.status === 429) {
        A.persist()
        A.render()
        client.startCountdown(retryAfter)
        A.toast(result.data?.message || `Tunggu ${retryAfter} detik sebelum mengirim ulang Link WA.`, 'warning')
        return result
      }
      throw new Error(result.data?.message || `Permintaan Magic Link gagal (HTTP ${result.status || 'tidak diketahui'}).`)
    } catch (error) {
      challenge.requestPending = false
      A.persist()
      A.render()
      throw error
    }
  }
  function openWhatsAppMagicLinkMessage(challenge) {
    if (!challenge || challenge.channel !== 'whatsapp') return
    const preview = waMagicLinkClient().getSimulationMessage?.(challenge.id)
    if (!preview?.magic_link || !preview?.token) {
      A.toast('Pesan simulasi tidak lagi tersedia. Kirim ulang Link WA setelah cooldown berakhir.', 'warning')
      return
    }
    window.__SIZISNUR_VERIFICATION_SIMULATION?.showWhatsAppMagicLinkMessage?.({
      destination: maskContact(challenge.destination, 'whatsapp'),
      inboxDestination: challenge.destination,
      challengeId: challenge.id,
      purpose: challenge.purpose,
      magicLink: preview.magic_link,
      token: preview.token,
      onConfirm: async ({ token }) => {
        const confirmation = await waMagicLinkClient().confirmMagicLink({ token, challengeId: challenge.id })
        if (confirmation.status !== 200 || confirmation.data?.verified !== true) {
          throw new Error(confirmation.data?.message || 'Konfirmasi Magic Link gagal.')
        }
        await completeOtpFlow({ magicLinkConfirmed: true })
      },
    })
  }
  function createOtpCode() {
    const bytes = new Uint32Array(1)
    cryptoApi().getRandomValues(bytes)
    return String(bytes[0] % 1000000).padStart(6, '0')
  }
  function maskContact(value, channel) {
    const text = String(value || '')
    if (channel === 'email') {
      const [name, domain] = text.split('@')
      return `${(name || '').slice(0, 2)}•••@${domain || '•••'}`
    }
    return text.length > 5 ? `${text.slice(0, 3)}••••${text.slice(-3)}` : '••••••'
  }
  function contactChannels(user, onlyUnverified = false, overrides = {}) {
    const email = fmtEmail(overrides.email ?? user?.email)
    const phone = String(overrides.phone ?? user?.phone ?? '').trim()
    const channels = []
    if (email && validEmailInput(email) && (!onlyUnverified || !user?.emailVerifiedAt || email !== fmtEmail(user?.email))) {
      channels.push({ channel: 'email', destination: email })
    }
    if (phone && validPhoneInput(phone) && /^\d{9,15}$/.test(fmtPhone(phone)) && (!onlyUnverified || !user?.phoneVerifiedAt || fmtPhone(phone) !== fmtPhone(user?.phone))) {
      channels.push({ channel: 'whatsapp', destination: phone })
    }
    return channels
  }
  function verificationContactField(channel) { return channel === 'whatsapp' || channel === 'phone' ? 'phone' : 'email' }
  function channelLabel(channel) { return channel === 'email' ? 'email' : 'WhatsApp' }
  function channelDescription(channel) {
    return channel === 'email'
      ? 'Kode 6 digit akan muncul dalam pesan email simulasi.'
      : 'Reverse OTP · pengguna memulai chat WhatsApp dan mengirim kode dari halaman verifikasi.'
  }
  function otpStore() {
    db.authOtpChallenges ||= []
    const cutoff = Date.now() - 24 * 60 * 60 * 1000
    db.authOtpChallenges = db.authOtpChallenges.filter((item) => Date.parse(item.createdAt || '') >= cutoff)
    return db.authOtpChallenges
  }
  function issueOtpChallenge(flow, channelInfo) {
    const nowMs = Date.now()
    const challenge = {
      id: A.id('OTP'), flowId: flow.id, userId: flow.userId || null, purpose: flow.purpose,
      channel: channelInfo.channel, destination: channelInfo.destination,
      tenantId: flow.userId ? (allAccounts().find((item) => item.id === flow.userId)?.tenantId || null) : null,
      code: channelInfo.channel === 'email' ? createOtpCode() : null,
      reverseCode: channelInfo.channel === 'whatsapp' ? createOtpCode() : null,
      requestPending: false, retryAfterSeconds: 0, retryAfterUntil: 0, linkRequests: 0,
      verificationMode: channelInfo.channel === 'whatsapp' ? 'reverse-otp-oob-simulation' : 'email-otp-simulation',
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + OTP_TTL_MS).toISOString(), attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS, resends: 0, lastSentAt: new Date(nowMs).toISOString(), status: 'active', verifiedAt: null,
    }
    otpStore().push(challenge)
    return challenge
  }
  function showOtpSimulationMessage(challenge) {
    if (!challenge) return
    if (challenge.channel === 'email') {
      window.__SIZISNUR_VERIFICATION_SIMULATION?.showEmailMessage?.({
        destination: maskContact(challenge.destination, 'email'), inboxDestination: challenge.destination,
        challengeId: challenge.id, purpose: challenge.purpose, code: challenge.code,
        onVerify: async ({ code }) => completeOtpFlow({ otp: code }),
      })
      return
    }
    // WhatsApp reverse-OTP is inbound: do not create an outbound WA job.
    // The same user-side chat simulator receives the user's VERIF message.
    window.__SIZISNUR_MESSAGE_CENTER?.recordVerificationMessage?.({
      channel: 'whatsapp', destination: challenge.destination, challengeId: challenge.id,
      purpose: challenge.purpose, recipientName: allAccounts().find((item) => item.id === challenge.userId)?.name || '',
      reverseOtp: true, expiresAt: challenge.expiresAt,
    })
  }
  function activateOtpFlow(options, selectedChannel) {
    const flow = {
      id: A.id('FLOW'), purpose: options.purpose, userId: options.user?.id || null,
      role: options.role, origin: options.origin, data: options.data || {},
      challengeIds: [], channel: selectedChannel.channel, startedAt: A.now(),
    }
    const challenge = issueOtpChallenge(flow, selectedChannel)
    flow.challengeIds = [challenge.id]
    state.authFlow = flow
    state.authPendingOtpFlow = null
    state.authView = 'otp'
    A.persist()
    A.render()
    showOtpSimulationMessage(challenge)
    return flow
  }
  function startOtpFlow(options = {}) {
    const normalizedChannels = (options.channels || []).filter((item) => item?.destination && ['email', 'phone', 'whatsapp'].includes(item.channel))
      .map((item) => ({ ...item, channel: item.channel === 'phone' ? 'whatsapp' : item.channel }))
    if (!normalizedChannels.length) throw new Error('Akun tidak memiliki email atau nomor WhatsApp valid untuk menerima verifikasi. Hubungi Admin lembaga.')
    if (normalizedChannels.length === 1) return activateOtpFlow(options, normalizedChannels[0])
    state.authPendingOtpFlow = { ...options, channels: normalizedChannels }
    const choices = normalizedChannels.map((item) => {
      const channel = item.channel
      const icon = channel === 'email' ? '✉' : '📞'
      const destination = maskContact(item.destination, channel)
      return `<button type="button" class="otp-channel-option" data-auth-action="otp-channel-${channel}"><span class="channel-icon">${icon}</span><span><b>${channel === 'email' ? 'Kirim ke Email' : 'Verifikasi lewat WhatsApp'}</b><small>${esc(destination)} · ${esc(channelDescription(channel))}</small></span></button>`
    }).join('')
    A.modal('Pilih satu kanal verifikasi', `<div class="auth-oauth-sim"><p>Anda mengisi email dan nomor WhatsApp. Pilih <b>satu saja</b> untuk proses verifikasi ini. Kanal lainnya tidak akan mengirim kode atau permintaan verifikasi.</p><div class="otp-channel-choice">${choices}</div><div class="form-actions"><button type="button" class="btn ghost" data-auth-action="otp-choice-cancel">Batalkan proses</button></div></div>`)
    return null
  }
  function chooseOtpChannel(channel) {
    const pending = state.authPendingOtpFlow
    if (!pending) throw new Error('Pilihan kanal verifikasi sudah tidak berlaku. Mulai kembali prosesnya.')
    const selected = pending.channels.find((item) => item.channel === channel)
    if (!selected) throw new Error('Kanal verifikasi tidak tersedia pada proses ini.')
    state.modal = null
    return activateOtpFlow(pending, selected)
  }
  function findFlowChallenges(flow = state.authFlow) {
    if (!flow) return []
    const store = otpStore()
    return (flow.challengeIds || []).map((id) => store.find((item) => item.id === id)).filter(Boolean)
  }
  async function resendOtpFlow() {
    const flow = state.authFlow
    if (!flow) throw new Error('Sesi verifikasi tidak ditemukan. Mulai kembali prosesnya.')
    const pending = findFlowChallenges(flow).filter((item) => item.status !== 'verified')
    if (!pending.length) throw new Error('Semua kanal sudah diverifikasi.')
    const challenge = pending[0]
    const nowMs = Date.now()
    if (challenge.resends >= OTP_MAX_RESENDS) throw new Error('Batas kirim ulang OTP tercapai. Mulai ulang proses atau coba kembali nanti.')
    if (nowMs - Date.parse(challenge.lastSentAt || challenge.createdAt) < OTP_RESEND_COOLDOWN_MS) throw new Error('Tunggu 30 detik sebelum meminta OTP baru.')
    if (challenge.channel === 'whatsapp') challenge.reverseCode = createOtpCode()
    else challenge.code = createOtpCode()
    challenge.createdAt = new Date(nowMs).toISOString()
    challenge.expiresAt = new Date(nowMs + OTP_TTL_MS).toISOString()
    challenge.lastSentAt = challenge.createdAt
    challenge.attempts = 0
    challenge.resends += 1
    challenge.status = 'active'
    A.persist()
    A.render()
    showOtpSimulationMessage(challenge)
    A.toast(challenge.channel === 'whatsapp' ? 'Kode reverse OTP baru dibuat. Kirim dari chat WhatsApp demo.' : 'Pesan email demo baru ditampilkan.', 'success')
  }
  function auditSecurity(type, detail, user = A.user()) {
    if (user?.scope === 'platform') {
      db.platformAudit ||= []
      db.platformAudit.unshift({ id: A.id('PAU'), at: A.now(), actorId: user.id, actorName: A.displayName(user), type, detail })
    } else if (user) {
      A.aud('AUTH_SECURITY', `${type}: ${detail}`)
    }
  }
  function normalizeProfilePhotoUrl(value) {
    const url = String(value || '').trim()
    if (!url) return ''
    if (url.length > 2048 || !/^https?:\/\/[^\s<>"']+$/i.test(url)) {
      throw new Error('URL foto profil harus berupa tautan gambar http:// atau https:// yang valid (maksimal 2.048 karakter).')
    }
    return url
  }
  function setProfilePhoto(user, url) {
    user.photoUrl = url
    const account = db.accounts?.find((item) => item.userId === user.id)
    if (account) account.photoUrl = url
    auditSecurity('PROFILE_PHOTO_UPDATED', url ? `Foto profil akun ${user.id} diperbarui menggunakan URL eksternal.` : `Foto profil akun ${user.id} dihapus dan avatar default dipulihkan.`, user)
    A.persist()
    state.modal = null
    A.render()
    A.toast(url ? 'Foto profil berhasil diperbarui.' : 'Foto profil dihapus. Avatar default dipulihkan.', 'success')
  }
  function saveProfilePhoto(data) {
    const user = A.user()
    if (!user) throw new Error('Sesi akun tidak ditemukan.')
    setProfilePhoto(user, normalizeProfilePhotoUrl(data.photoUrl))
  }
  function pendingAccountDeletion(user) {
    return (db.accountDeletionRequests || []).find((item) => item.userId === user.id && item.tenantId === user.tenantId && item.status === 'menunggu') || null
  }
  function isStaffNeedingApproval(user) {
    return user?.scope !== 'platform' && ['Operator', 'Amil', 'Bendahara', 'Relawan', 'Pengurus'].includes(user?.role)
  }
  function accountDeletionMarkup(user) {
    if (user.scope === 'platform') {
      return `<section class="card account-delete-card"><div class="card-top"><div><h2>Penghapusan akun</h2><p class="caption">Akun platform memiliki tata kelola terpisah dari akun Lembaga.</p></div><span class="tag info">Akun sistem</span></div><p>Akun Admin SiZisNur tidak dapat dihapus melalui menu Akun & Keamanan Lembaga. Perubahan status akun sistem harus mengikuti prosedur administrasi platform agar akses lintas Lembaga tidak terputus.</p></section>`
    }
    const pending = isStaffNeedingApproval(user) ? pendingAccountDeletion(user) : null
    const isAdmin = user.role === 'Admin' && user.scope !== 'platform'
    const detail = isStaffNeedingApproval(user)
      ? 'Karena akun ini merupakan akun Panitia non-Admin, permintaan harus disetujui Admin Lembaga yang sama. Akun tetap aktif sampai Admin mengambil keputusan.'
      : isAdmin
        ? 'Penghapusan Admin Lembaga dilakukan langsung setelah konfirmasi. Sistem akan menolak tindakan ini bila Anda merupakan Admin aktif terakhir pada Lembaga.'
        : 'Penghapusan akun Muzakki berlaku untuk akun global dan seluruh Lembaga yang terhubung. Anda tidak dapat lagi masuk atau menggunakan layanan mandiri.'
    const impacts = isStaffNeedingApproval(user)
      ? 'Setelah disetujui, akses login dinonaktifkan dan URL foto profil dihapus. Data transaksi, serah terima, penugasan, shift, distribusi, dan audit yang pernah dibuat tetap disimpan sebagai riwayat Lembaga.'
      : isAdmin
        ? 'Akun Anda dinonaktifkan, URL foto profil dihapus, dan sesi saat ini diakhiri. Lembaga, pengguna lain, transaksi, dan arsipnya tetap ada.'
        : 'Akses login dan layanan mandiri dinonaktifkan serta URL foto profil dihapus pada akun ini. Membership, kartu Muzakki, identitas person, transaksi ZIS, dan catatan historis tetap dipertahankan agar riwayat pada setiap Lembaga tidak terputus.'
    if (pending) {
      return `<section class="card account-delete-card"><div class="card-top"><div><h2>Penghapusan akun</h2><p class="caption">Permintaan Anda sedang menunggu keputusan Admin Lembaga.</p></div><span class="tag warn">Menunggu persetujuan</span></div><div class="alert light">Diajukan ${esc(new Date(pending.requestedAt || Date.now()).toLocaleString('id-ID'))}. Akun masih aktif hingga permintaan disetujui atau ditolak. Karena belum ada backend, antrean hanya tersimpan di browser prototype ini dan tidak mengirim notifikasi server.</div><div class="form-actions"><button type="button" class="btn" data-auth-action="cancel-account-deletion">Batalkan permintaan</button></div></section>`
    }
    return `<section class="card account-delete-card"><div class="card-top"><div><h2>Hapus akun</h2><p class="caption">Tindakan penting yang memengaruhi akses akun dan data yang terhubung.</p></div><span class="tag bad">Tindakan sensitif</span></div><p>${esc(detail)}</p><div class="alert warn"><b>Data yang terdampak</b><p>${esc(impacts)}</p><p>Catatan keuangan dan audit tidak dihapus otomatis. Pada prototype ini data disimpan di browser (localStorage), bukan diajukan ke server atau diproses sebagai penghapusan produksi.</p></div><div class="form-actions"><button type="button" class="btn danger" data-auth-action="request-account-deletion">Lanjutkan penghapusan akun</button></div></section>`
  }
  async function confirmAccountDeletion(data) {
    const user = A.user()
    if (!user || user.scope === 'platform') throw new Error('Akun ini tidak dapat dihapus melalui menu Akun & Keamanan lembaga.')
    if (!await verifyPassword(data.currentPassword, user.passwordAuth)) throw new Error('Password saat ini tidak sesuai. Penghapusan akun dibatalkan.')
    if (String(data.confirmPhrase || '').trim() !== 'HAPUS AKUN') throw new Error('Ketik HAPUS AKUN pada kolom konfirmasi agar tindakan dapat dilanjutkan.')
    const requestedAt = A.now()
    if (isStaffNeedingApproval(user)) {
      if (pendingAccountDeletion(user)) throw new Error('Permintaan penghapusan akun Anda sudah menunggu keputusan Admin Lembaga.')
      const hasAdmin = db.users.some((item) => item.tenantId === user.tenantId && item.role === 'Admin' && item.active)
      if (!hasAdmin) throw new Error('Tidak ada Admin aktif pada Lembaga ini untuk menyetujui permintaan. Hubungi Admin SiZisNur.')
      db.accountDeletionRequests ||= []
      db.accountDeletionRequests.push({
        id: A.id('ADR'), tenantId: user.tenantId, userId: user.id, userName: A.displayName(user), role: user.role,
        requestedBy: user.id, requestedAt, status: 'menunggu',
      })
      user.deletionRequestedAt = requestedAt
      auditSecurity('ACCOUNT_DELETION_REQUESTED', `Pengguna ${user.id} mengajukan penghapusan akun; menunggu persetujuan Admin Lembaga ${user.tenantId}.`, user)
      A.persist()
      state.modal = null
      A.render()
      A.toast('Permintaan penghapusan dicatat pada antrean Admin Lembaga di prototype lokal. Akun tetap aktif sampai ada keputusan.', 'success')
      return
    }
    if (user.role === 'Admin') {
      const otherAdmins = db.users.filter((item) => item.tenantId === user.tenantId && item.role === 'Admin' && item.active && item.id !== user.id)
      if (!otherAdmins.length) throw new Error('Akun ini adalah Admin aktif terakhir. Tambahkan atau aktifkan Admin Lembaga lain sebelum menghapus akun ini.')
    }
    auditSecurity('ACCOUNT_DELETED', `Pengguna ${user.id} mengonfirmasi penghapusan akun. Akses dinonaktifkan; riwayat operasional tetap dipertahankan.`, user)
    user.active = false
    user.deletionStatus = 'deleted'
    user.photoUrl = ''
    user.deletedAt = requestedAt
    user.deletedBy = user.id
    const linkedAccount = db.accounts?.find((item) => item.userId === user.id)
    if (linkedAccount) linkedAccount.photoUrl = ''
    if (user.role === 'Muzakki' && linkedAccount) {
      linkedAccount.active = false
      linkedAccount.deletedAt = requestedAt
    }
    A.persist()
    state.modal = null
    A.logout()
    A.toast('Akun dinonaktifkan. Anda telah keluar dari SiZisNur.', 'success')
  }
  function cancelAccountDeletion() {
    const user = A.user()
    if (!user || !isStaffNeedingApproval(user)) throw new Error('Tidak ada permintaan penghapusan Panitia yang dapat dibatalkan.')
    const request = pendingAccountDeletion(user)
    if (!request) throw new Error('Permintaan penghapusan tidak ditemukan atau sudah diputuskan.')
    request.status = 'dibatalkan'
    request.cancelledAt = A.now()
    user.deletionRequestedAt = null
    auditSecurity('ACCOUNT_DELETION_CANCELLED', `Pengguna ${user.id} membatalkan permintaan penghapusan akun ${request.id}.`, user)
    A.persist()
    A.render()
    A.toast('Permintaan penghapusan dibatalkan. Akun tetap aktif.', 'success')
  }
  async function applyVerifiedProfile(user, data, challenges) {
    const name = String(data.name || '').trim()
    const username = String(data.username || '').trim().toLowerCase()
    const email = fmtEmail(data.email)
    const phone = String(data.phone || '').trim()
    const address = String(data.address || '').trim()
    const isMuzakki = user.role === 'Muzakki'
    if (!name || !address || !username || (isMuzakki ? (!email && !phone) : !email)) throw new Error(isMuzakki ? 'Username, nama lengkap, alamat lengkap, dan minimal satu kontak aktif wajib diisi.' : 'Username, nama lengkap, email, dan alamat lengkap wajib diisi.')
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error('Username harus 3–30 karakter dan hanya berisi huruf, angka, titik, garis bawah, atau tanda hubung.')
    if (allAccounts().some((item) => item.id !== user.id && fmtName(item.username) === fmtName(username))) throw new Error('Username sudah digunakan akun lain. Pilih username yang berbeda.')
    if (email && !validEmailInput(email)) throw new Error('Format email belum valid.')
    if (phone && !validPhoneInput(phone)) throw new Error('Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit). Pastikan nomor terdaftar di WhatsApp.')
    if (!isMuzakki && user.scope !== 'platform' && !phone) throw new Error('Nomor WhatsApp wajib diisi untuk akun panitia.')
    const emailOwner = email && allAccounts().find((item) => item.id !== user.id && fmtEmail(item.email) === email && (user.scope === 'platform' || item.scope === 'platform' || (user.role === 'Muzakki' ? item.role === 'Muzakki' : item.tenantId === user.tenantId && item.role === user.role)))
    if (emailOwner) throw new Error('Email sudah digunakan oleh akun lain pada cakupan yang sama.')
    if (phone) {
      const phoneOwner = allAccounts().find((item) => item.id !== user.id && fmtPhone(item.phone) === fmtPhone(phone) && (user.scope === 'platform' || item.scope === 'platform' || (user.role === 'Muzakki' ? item.role === 'Muzakki' : item.tenantId === user.tenantId && item.role === user.role)))
      if (phoneOwner) throw new Error('Nomor WhatsApp sudah digunakan oleh akun lain pada cakupan yang sama.')
    }
    const oldEmail = fmtEmail(user.email)
    const oldPhone = fmtPhone(user.phone)
    user.name = name
    user.username = String(data.username || user.username || '').trim().toLowerCase()
    user.email = email
    user.phone = phone
    user.address = String(data.address || user.address || '').trim()
    const verifiedAt = Object.fromEntries(challenges.map((item) => [verificationContactField(item.channel), item.verifiedAt || A.now()]))
    user.emailVerifiedAt = oldEmail === email ? user.emailVerifiedAt || null : verifiedAt.email || null
    user.phoneVerifiedAt = oldPhone === fmtPhone(phone) ? user.phoneVerifiedAt || null : verifiedAt.phone || null
    if (user.role === 'Muzakki') {
      const account = db.accounts.find((item) => item.userId === user.id)
      if (account) Object.assign(account, { displayName: name, username: user.username, email, phone, address: user.address })
      const memberships = db.muzakkiMemberships.filter((item) => item.userId === user.id)
      memberships.forEach((membership) => {
        const person = db.persons.find((item) => item.id === membership.personId && item.tenantId === membership.tenantId)
        if (person) Object.assign(person, { name, email, phone, address: user.address, callName: data.callNameByPerson?.[person.id] || person.callName || '' })
      })
    } else if (user.scope !== 'platform' && user.tenantId) {
      if (data.personId) user.personId = data.personId
      if (data.callName !== undefined) user.callName = data.callName
      const person = user.personId && db.persons.find((item) => item.id === user.personId && item.tenantId === user.tenantId)
      if (person) Object.assign(person, { name, email, phone, address: user.address, callName: user.callName || person.callName || '' })
    }
    auditSecurity('ACCOUNT_PROFILE_UPDATED', `Profil dan kontak akun ${user.id} diperbarui; kanal kontak yang berubah telah diverifikasi.`, user)
    A.persist()
  }
  function otpFlowMarkup() {
    const flow = state.authFlow
    const challenges = findFlowChallenges(flow)
    const title = flow?.purpose === 'login' ? 'Verifikasi kontak sebelum masuk' :
      flow?.purpose === 'password-reset' ? 'Verifikasi pemulihan password' :
      flow?.purpose === 'password-change' ? 'Konfirmasi perubahan password' :
      flow?.purpose === 'profile-update' ? 'Verifikasi perubahan profil dan kontak' :
      flow?.purpose === 'account-verify' ? 'Verifikasi kontak akun' : 'Verifikasi kontak'
    const challenge = challenges[0]
    
    // Tampilan baru ketika sesi verifikasi tidak ditemukan
    if (!challenge) {
      const isLoginScreen = state.page === 'login' && !A.user()
      const backButton = isLoginScreen
        ? `<button type="button" class="btn primary" data-auth-view="choose">← Kembali ke halaman masuk</button>`
        : `<button type="button" class="btn primary" data-auth-action="otp-cancel">← Kembali ke pengaturan akun</button>`

      const emptyState = `
        <div style="min-height: ${isLoginScreen ? '100vh' : '55vh'}; display: flex; align-items: center; justify-content: center; padding: 1.5rem;">
          <section class="card" style="max-width: 440px; width: 100%; text-align: center; padding: 2.25rem 1.75rem; margin: auto;">
            <div style="width: 56px; height: 56px; border-radius: 50%; background: rgba(245, 158, 11, 0.12); color: #d97706; display: flex; align-items: center; justify-content: center; font-size: 1.65rem; margin: 0 auto 1.25rem;">
              ⚠
            </div>
            <h2 style="margin: 0 0 0.5rem; font-size: 1.25rem;">Sesi Verifikasi Tidak Ditemukan</h2>
            <p class="caption" style="margin: 0 0 1.5rem; line-height: 1.5;">
              Sesi verifikasi Anda mungkin sudah kedaluwarsa, dibatalkan, atau halaman dimuat ulang. Silakan mulai kembali proses yang membutuhkan verifikasi.
            </p>
            <div class="form-actions" style="justify-content: center; margin-top: 0;">
              ${backButton}
            </div>
          </section>
        </div>`

      return isLoginScreen ? `${emptyState}<div id="modal-root"></div>` : emptyState
    }

    const isEmail = challenge.channel === 'email'
    const contact = maskContact(challenge.destination, isEmail ? 'email' : 'whatsapp')
    const input = isEmail
      ? `<div class="field"><label for="auth-otp-code">Kode verifikasi · ${esc(contact)}</label><input id="auth-otp-code" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required autofocus></div>`
      : `<div class="auth-reverse-otp"><span class="channel-icon">◉</span><h3>GOWA · Reverse OTP / Out-of-Band</h3><p>Kode ini dibuat untuk sesi ini dan hanya berlaku 5 menit. Mulai chat dari nomor WhatsApp yang sedang diverifikasi, lalu kirim kode ini ke akun resmi SiZisNur melalui kanal pesan demo.</p><div class="mc-otp-code"><small>KODE REVERSE OTP · RAHASIA SESI</small><strong>${esc(challenge.reverseCode || '••••••')}</strong></div><ol><li>Tekan <b>Buka chat WhatsApp demo</b>.</li><li>Pilih percakapan akun Anda dan kirim tepat 6 digit kode di atas.</li><li>Sistem mencocokkan kode, nomor pengirim, masa berlaku, dan batas percobaan.</li></ol><p class="caption">Kode hanya ditampilkan di halaman verifikasi, bukan dikirim oleh bot. Ini simulasi pesan masuk; tidak ada pesan outbound GOWA yang dikirim.</p></div>`
    const heading = isEmail ? 'Periksa pesan email simulasi' : 'Mulai verifikasi dari WhatsApp'
    const detail = isEmail
      ? 'Kode 6 digit muncul pada pesan email simulasi dan dapat disalin melalui kanal pesan.'
      : 'Kode ditampilkan pada halaman verifikasi; pengguna memulai chat dan mengirim kode dari nomor yang sedang diverifikasi.'
    const topCardStyle = !isEmail 
      ? 'style="background-color: #ecfdf5; border: 1px solid #a7f3d0;"' 
      : '';
    const topIconStyle = !isEmail 
      ? 'style="background-color: #d1fae5; color: #059669;"' 
      : '';
    const body = `<section class="auth-otp-focus">
      <div class="auth-otp-channel-card" ${topCardStyle}> <span class="channel-icon" ${topIconStyle}>${isEmail ? '✉' : '📞'}</span> <h3>${heading}</h3> <p>${detail}</p> <p>Tujuan: <b>${esc(contact)}</b></p> </div>
      <form class="auth-form" data-auth-form="verify-otp">${input}${isEmail ? `<div class="auth-otp-actions"><button class="btn primary" type="submit">Verifikasi</button><button class="btn" type="button" data-auth-action="otp-resend">Kirim ulang kode</button>` : `<div class="auth-otp-actions"><button class="btn primary" type="button" data-open-message-center>Buka chat WhatsApp demo →</button><button class="btn" type="button" data-auth-action="otp-resend">Buat kode baru</button>`}<button class="btn ghost" type="button" data-auth-action="otp-cancel">Batalkan proses</button></div></form>
      <p class="caption" style="text-align:center">Kode berlaku 5 menit · maksimal 5 percobaan · maksimal 3 kali penerbitan ulang.</p>
      <p class="caption" style="text-align:center"><button type="button" class="auth-link" data-open-message-center>Periksa kanal pesan Email / WhatsApp demo</button></p>
      <p class="caption" style="text-align:center">Email tetap menggunakan OTP email simulasi. WhatsApp menggunakan pesan masuk user-initiated. GOWA produksi memerlukan webhook backend untuk memverifikasi sender ID; prototype ini memeriksa nomor kontak lokal. SMS tidak didukung.</p>
    </section>`
    if (state.page === 'login' && !A.user()) return authShell(title, 'Verifikasi diperlukan untuk memastikan kontak aktif yang didaftarkan benar-benar dikuasai pemilik akun.', body)
    return `<section class="card auth-security-flow"><h2>${title}</h2><p>Verifikasi diperlukan untuk melanjutkan proses ini.</p>${body}</section>`
  }
  function resetPasswordMarkup() {
    const body = `<form class="auth-form" data-auth-form="reset-password"><div class="field"><label>Password baru</label><input name="password" type="password" minlength="12" autocomplete="new-password" required></div><div class="field"><label>Ulangi password baru</label><input name="passwordConfirm" type="password" minlength="12" autocomplete="new-password" required></div><div class="form-actions"><button type="submit" class="btn primary">Simpan password baru</button></div></form>`
    if (state.page === 'login' && !A.user()) return authShell('Buat password baru', 'Kode OTP sudah diverifikasi. Buat password baru untuk akun Anda.', body)
    return `<section class="card"><h2>Buat password baru</h2><p>Kode OTP sudah diverifikasi. Buat password baru untuk akun Anda.</p>${body}</section>`
  }
  function magicLinkConfirmMarkup() {
    const confirmed = Boolean(state.waMagicLinkConfirmed)
    const body = confirmed
      ? '<div class="alert ok"><b>Konfirmasi berhasil.</b><p>Permintaan POST diterima. Anda dapat kembali ke aplikasi asal.</p></div>'
      : '<div class="alert light">Halaman ini hanya ditampilkan saat tautan dibuka (GET). Token belum diverifikasi dan belum ditandai terpakai.</div><div class="form-actions"><button type="button" class="btn primary" data-auth-action="confirm-wa-magic-link">Konfirmasi</button></div>'
    return authShell('Konfirmasi verifikasi WhatsApp', 'Periksa konteks permintaan Anda. Verifikasi hanya dilakukan setelah menekan tombol Konfirmasi.',
      `${body}<p class="caption">Bot pratinjau WhatsApp yang hanya memuat halaman tidak akan menghabiskan token.</p>`)
  }
  function accountSettingsMarkup() {
    const user = A.user()
    if (!user) return '<div class="alert warn">Akun tidak ditemukan.</div>'
    if (state.authFlow && state.authFlow.origin === 'account') return otpFlowMarkup()
    if (state.authView === 'reset-password' && state.authResetOrigin === 'account') return resetPasswordMarkup()
    const account = db.accounts.find((item) => item.userId === user.id)
    const emailVerified = Boolean(user.emailVerifiedAt)
    const phoneVerified = Boolean(user.phoneVerifiedAt)
    const currentPhotoUrl = (() => { try { return normalizeProfilePhotoUrl(user.photoUrl) } catch (_) { return '' } })()
    const socialProviders = ['Google', 'Facebook', 'Microsoft']
    const linkedProviders = user.socialAccounts || []
    const socialMarkup = socialProviders.map((provider) => {
      const linked = linkedProviders.find((item) => item.provider === provider)
      return `<div class="mini-item"><div class="provider-info"><b class="provider-brand"><iconify-icon icon="${provider === 'Google' ? 'logos:google-icon' : provider === 'Facebook' ? 'logos:facebook' : 'logos:microsoft-icon'}" aria-hidden="true"></iconify-icon>${provider}</b><span class="status-badge ${linked ? 'is-linked' : 'is-unlinked'}">${linked   ? `✓ Tertaut · ${esc(new Date(linked.linkedAt || Date.now()).toLocaleDateString('id-ID'))}`   : 'Belum ditautkan'}</span></div><button type="button" class="btn sm" data-auth-link-provider="${provider}" ${linked ? 'disabled' : ''}>${linked ? 'Tertaut' : 'Hubungkan'}</button></div>`;
    }).join('')
    return `<section class="card profile-photo-card"><div class="card-top"><div><h2>Foto profil</h2><p class="caption">Gunakan URL gambar publik. Prototype tidak mengunggah atau menyimpan file gambar ke server.</p></div><span class="tag info">URL gambar</span></div><div class="profile-photo-layout"><div class="profile-photo-preview">${A.profileAvatarMarkup(user, 'profile-photo-avatar')}<div><b>Pratinjau foto profil</b><small>${currentPhotoUrl ? 'Foto saat ini digunakan sebagai avatar.' : 'Avatar default menggunakan inisial nama akun.'}</small></div></div><form data-auth-form="profile-photo" class="profile-photo-form"><div class="field"><label for="profile-photo-url">URL foto profil</label><input id="profile-photo-url" name="photoUrl" type="url" maxlength="2048" inputmode="url" autocomplete="url" placeholder="https://contoh.com/foto-profil.jpg" value="${esc(currentPhotoUrl)}"></div><p class="caption">Tautan harus dapat diakses melalui browser dan menggunakan http:// atau https://. Rekomendasi: gunakan URL langsung ke gambar JPG, PNG, WEBP, atau AVIF.</p><div class="form-actions"><button type="submit" class="btn primary">Simpan foto profil</button>${currentPhotoUrl ? '<button type="button" class="btn danger" data-auth-action="remove-profile-photo">Hapus foto</button>' : ''}</div></form></div></section>
      <section class="card"><div class="card-top"><div><h2>Profil dan kontak akun</h2><p class="caption">Setiap perubahan username, nama lengkap, kontak, atau alamat wajib dikonfirmasi melalui satu kanal terpilih pada kontak akun yang sudah terdaftar.</p></div><span class="tag info">${esc(user.role || 'Admin SiZisNur')}</span></div>
      <form data-auth-form="account-profile" ${user.role === 'Muzakki' ? 'data-require-contact="email-or-phone"' : ''}><div class="grid-form">${A.fld('Username *','username',user.username || '','text','required minlength="3" maxlength="30" pattern="[A-Za-z0-9._-]{3,30}" autocomplete="username"')}${A.fld('Nama lengkap *','name',user.name || account?.displayName || '','text','required autocomplete="name"')}${A.fld('Email akun'+(user.role === 'Muzakki' ? ' (opsional)' : ' *'),'email',user.email || account?.email || '','email',user.role === 'Muzakki' ? 'autocomplete="email"' : 'required autocomplete="email"')}${A.fld('Nomor WhatsApp'+(user.scope === 'platform' || user.role === 'Muzakki' ? ' (opsional)' : ' *'),'phone',user.phone || account?.phone || '','tel',user.scope === 'platform' || user.role === 'Muzakki' ? 'autocomplete="tel" placeholder="08xxxxxxxxxx"' : 'required autocomplete="tel" placeholder="08xxxxxxxxxx"')}${A.textarea('Alamat lengkap *','address',user.address || account?.address || '')}</div><div class="alert light">Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung (3–30 karakter) dan harus unik secara global. Minimal satu kontak aktif (email atau nomor WhatsApp) wajib tersedia bagi Muzakki. Email dan nomor WhatsApp wajib diisi bagi Panitia. Nomor untuk verifikasi harus terdaftar di WhatsApp; SMS tidak didukung.</div><div class="form-actions"><button class="btn primary" type="submit">Simpan profil · verifikasi</button></div></form>
      <h3>Status verifikasi kontak</h3><div class="mini-list"><div class="mini-item"><span>Email · ${esc(maskContact(user.email, 'email'))}</span><b>${emailVerified ? '<span class="tag ok">Terverifikasi</span>' : '<span class="tag warn">Belum diverifikasi</span>'}</b></div><div class="mini-item"><span>WhatsApp · ${esc(maskContact(user.phone, 'whatsapp'))}</span><b>${user.phone ? (phoneVerified ? '<span class="tag ok">Terverifikasi</span>' : '<span class="tag warn">Belum diverifikasi</span>') : '<span class="tag muted">Belum diisi</span>'}</b></div></div>
      ${((user.email && !emailVerified) || (user.phone && !phoneVerified)) ? '<div class="form-actions"><button type="button" class="btn" data-auth-action="verify-account-contacts">Verifikasi kontak sekarang</button></div>' : ''}</section>
      <section class="card"><h2>Akun tertaut & login cepat</h2><p class="caption">Tautkan akun Google, Facebook, atau Microsoft melalui simulasi persetujuan OAuth2 PocketBase.</p><div class="mini-list">${socialMarkup}</div><div class="alert warn">OAuth2 PocketBase masih simulasi lokal: tidak ada redirect provider, token, endpoint, atau autentikasi PocketBase yang dipanggil.</div></section>
      <section class="card"><h2>Keamanan password</h2><p class="caption">Perubahan password memerlukan password saat ini dan verifikasi melalui satu kanal kontak yang dipilih.</p><form data-auth-form="change-password"><div class="grid-form">${A.fld('Password saat ini *','currentPassword','','password','required autocomplete="current-password"')}${A.fld('Password baru *','password','','password','required minlength="12" autocomplete="new-password"')}${A.fld('Ulangi password baru *','passwordConfirm','','password','required minlength="12" autocomplete="new-password"')}</div><div class="form-actions"><button class="btn primary" type="submit">Ubah password</button><button class="btn ghost" type="button" data-auth-action="forgot-from-account">Lupa password?</button></div></form></section>
      <div class="alert light">SiZisNur masih berupa prototype browser. OTP demo terlihat pada layar dan data tersimpan di perangkat ini; jangan gunakan data atau password pribadi yang sebenarnya.</div>
      ${accountDeletionMarkup(user)}`
  }
  function authShell(title, description, body) {
    return `<div class="auth auth-v2">
      <section class="auth-art">
        <div class="login-brand"><img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><strong>SiZis<span>Nur</span></strong></div>
        <div class="eyebrow">LAYANAN DIGITAL ZAKAT · PROTOTYPE V5</div>
        <h1>Amanah zakat,<br><em>lebih tertata.</em></h1>
        <p>Ruang layanan mandiri Muzakki dan ruang kerja Panitia dipisahkan agar setiap pengguna masuk melalui jalur yang sesuai dengan perannya.</p>
        <div class="pill">Simulasi autentikasi · Browser lokal</div>
        <div class="login-hero-list">
          <div>✓ Muzakki membuat akun pribadi secara mandiri.</div>
          <div>✓ Akun Panitia dibuat oleh Admin lembaga.</div>
          <div>✓ Lembaga baru harus melalui proses pengajuan dan persetujuan.</div>
        </div>
      </section>
      <section class="auth-main"><div class="auth-box">
        <button type="button" class="login-back" data-action="back-home">← Kembali ke beranda</button>
        <span class="tag info">AKSES SiZisNur</span><h2>${title}</h2><p>${description}</p>
        ${body}
        <div class="auth-footnote">Prototype ini menyimpan akun dan hash password di browser perangkat ini. Belum terhubung ke server autentikasi atau penyimpanan lintas perangkat. OAuth2, OTP email, dan Reverse OTP WhatsApp tetap simulasi lokal; produksi memerlukan webhook backend GOWA yang memvalidasi sender metadata. Status akun dan alur bisnis pada prototype tetap tersimpan di browser, bukan autentikasi produksi. Jangan gunakan password penting.</div>
      </div></section>
    </div><div id="modal-root"></div>`
  }
  function socialButtons() {
    return `<div class="auth-divider"><span>atau masuk dengan</span></div>
      <div class="auth-social-grid">
        <button type="button" class="auth-social" data-auth-social="Google"><iconify-icon icon="logos:google-icon" aria-hidden="true"></iconify-icon>Google</button>
        <button type="button" class="auth-social" data-auth-social="Facebook"><iconify-icon icon="logos:facebook" aria-hidden="true"></iconify-icon>Facebook</button>
        <button type="button" class="auth-social" data-auth-social="Microsoft"><iconify-icon icon="logos:microsoft-icon" aria-hidden="true"></iconify-icon>Microsoft</button>
      </div><p class="caption">Google, Facebook, dan Microsoft menggunakan simulasi persetujuan OAuth2 PocketBase. Tidak ada login provider atau koneksi PocketBase sungguhan.</p>`
  }
  function loginMarkup(role) {
    const isMuzakki = role === 'muzakki'
    const label = isMuzakki ? 'Muzakki' : 'Panitia'
    return authShell(`Login sebagai ${label}`, isMuzakki
      ? 'Masuk melalui password atau simulasi OAuth2 Google, Facebook, atau Microsoft untuk melihat dashboard zakat, layanan mandiri, dan rencana pembayaran.'
      : 'Masuk ke ruang kerja lembaga melalui password atau simulasi OAuth2 Google, Facebook, atau Microsoft.',
    `<button type="button" class="btn sm ghost" data-auth-view="choose">← Ganti jenis login</button>
      <form class="auth-form" data-auth-form="login" data-role="${role}">
        ${!isMuzakki ? `<div class="field"><label for="auth-account-role">Peran Panitia</label><select id="auth-account-role" name="accountRole" required><option value="">Pilih role akun</option>${A.ROLES.filter((item) => item !== 'Muzakki').map((item) => `<option value="${esc(item)}">${esc(item)}</option>`).join('')}</select></div>` : ''}
        <div class="field"><label for="auth-identifier">Email, Nomor WhatsApp, atau Username</label><input id="auth-identifier" name="identifier" type="text" data-contact-mode="email-or-phone" placeholder="${isMuzakki ? 'email, nomor WhatsApp, atau username' : 'email, nomor WhatsApp, atau username panitia'}" autocomplete="username" required></div>
        <div class="field"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" placeholder="Masukkan password" autocomplete="current-password" required></div>
        <label class="check auth-remember"><input type="checkbox" name="remember"> Ingat saya di perangkat ini</label>
        <div class="form-actions"><button class="btn primary auth-submit" type="submit">Login sebagai ${label}</button></div>
      </form><p class="auth-register-link"><button type="button" data-auth-view="forgot-password" data-auth-role="${role}">Lupa password?</button></p>${socialButtons()}
      ${isMuzakki
        ? `<p class="auth-register-link">Tidak punya akun? <button type="button" data-auth-view="register-muzakki">Daftar di sini</button></p>`
        : `<div class="alert light">Akun Panitia tidak dapat dibuat sendiri. Admin lembaga membuat akun petugas melalui menu <b>Akun & Peran</b>. Belum memiliki lembaga? Ajukan lembaga terlebih dahulu.</div><p class="auth-register-link">Ingin mendaftarkan lembaga? <button type="button" data-auth-view="register-institution">Daftarkan lembaga di sini</button></p>`}
      <p class="caption"><button type="button" class="auth-link" data-auth-view="demo">Akses Demo Langsung per akun / role</button></p>`)
  }
  function forgotPasswordMarkup() {
    const role = state.authRecoveryRole || 'muzakki'
    const isPanitia = role === 'panitia'
    return authShell('Lupa password', 'Masukkan email atau nomor WhatsApp yang terdaftar. Akun Panitia harus memilih role agar akun yang tepat dapat ditemukan.',
      `<button type="button" class="btn sm ghost" data-auth-view="${isPanitia ? 'login-panitia' : 'login-muzakki'}">← Kembali ke login</button>
      <form class="auth-form" data-auth-form="forgot-password" data-role="${role}">
        ${isPanitia ? `<div class="field"><label for="recovery-account-role">Peran Panitia</label><select id="recovery-account-role" name="accountRole" required><option value="">Pilih role akun</option>${A.ROLES.filter((item) => item !== 'Muzakki').map((item) => `<option value="${esc(item)}">${esc(item)}</option>`).join('')}</select></div>` : ''}
        <div class="field"><label>Email atau Nomor WhatsApp</label><input name="identifier" type="text" data-contact-mode="email-or-phone" autocomplete="username" required placeholder="nama@email.com atau nomor WhatsApp"></div>
        <div class="form-actions"><button class="btn primary" type="submit">Lanjutkan verifikasi OTP</button></div>
      </form><div class="alert light">Untuk keamanan, pemulihan password harus membuktikan penguasaan kontak akun melalui OTP. Pada simulasi, kode tampil di browser dan tidak benar-benar dikirim.</div>`)
  }
  function demoMarkup() {
    const roleOrder = { Admin: 1, Pengurus: 2, Bendahara: 3, Amil: 4, Operator: 5, Relawan: 6, Muzakki: 7 }
    const roleClass = (role) => `role-${String(role || 'muzakki').toLowerCase().replace(/[^a-z]/g, '')}`
    const sortUsers = (list) => list.slice().sort((a, b) =>
      (roleOrder[a.role] || 99) - (roleOrder[b.role] || 99) || String(a.name).localeCompare(String(b.name))
    )

    const makeTile = (user, isRoot = false) => {
      const contact = [user.email, user.phone].filter(Boolean).join(' · ') || user.id
      const avatar = A.profileAvatarMarkup(user)
      const badgeLabel = isRoot ? 'Root' : user.role
      const badgeStyle = isRoot ? 'role-root' : roleClass(user.role)
      return `<button type="button" class="auth-demo-tile ${isRoot ? 'auth-demo-root' : ''}" data-auth-demo="${esc(user.id)}">
        ${avatar}
        <span class="auth-demo-tile-body">
          <span class="auth-demo-tile-top">
            <b title="${esc(A.displayName(user))}">${esc(A.displayName(user))}</b>
            <span class="demo-role-badge ${badgeStyle}">${esc(badgeLabel)}</span>
          </span>
          <small title="${esc(contact)}">${esc(contact)}</small>
        </span>
      </button>`
    }

    const activeUsers = (db.users || []).filter((user) => user.active)

    // 1. Kelompokkan akun per Lembaga
    const tenantSections = (db.tenants || []).map((tenant) => {
      const memberUserIds = new Set(
        (db.muzakkiMemberships || []).filter((m) => m.tenantId === tenant.id).map((m) => m.userId)
      )
      const usersInTenant = sortUsers(
        activeUsers.filter((u) =>
          (u.role !== 'Muzakki' && u.tenantId === tenant.id) ||
          (u.role === 'Muzakki' && (memberUserIds.has(u.id) || u.tenantId === tenant.id))
        )
      )
      if (!usersInTenant.length) return ''
      return `<section class="demo-tenant-group">
        <div class="demo-tenant-group-head">
          <div>
            <h4>🏛 ${esc(tenant.name)}</h4>
            <small>${esc(tenant.publicCode || tenant.id)} · ${usersInTenant.length} akun demo</small>
          </div>
          <span class="tag ok">Lembaga</span>
        </div>
        <div class="auth-demo-grid">${usersInTenant.map((u) => makeTile(u, false)).join('')}</div>
      </section>`
    }).join('')

    // 2. Kelompokkan Muzakki yang belum terhubung lembaga mana pun
    const linkedMuzakkiIds = new Set((db.muzakkiMemberships || []).map((m) => m.userId))
    const unlinkedMuzakki = sortUsers(
      activeUsers.filter((u) => u.role === 'Muzakki' && !linkedMuzakkiIds.has(u.id) && !u.tenantId)
    )
    const unlinkedSection = unlinkedMuzakki.length ? `<section class="demo-tenant-group">
      <div class="demo-tenant-group-head">
        <div>
          <h4>👤 Muzakki Mandiri (Belum Terhubung Lembaga)</h4>
          <small>Untuk menguji alur pendaftaran keanggotaan ke lembaga · ${unlinkedMuzakki.length} akun</small>
        </div>
        <span class="tag info">Akun Global</span>
      </div>
      <div class="auth-demo-grid">${unlinkedMuzakki.map((u) => makeTile(u, false)).join('')}</div>
    </section>` : ''

    // 3. Pengelola Platform (Root)
    const rootTiles = (db.platformAdmins || []).filter((user) => user.active).map((u) => makeTile(u, true)).join('')

    return authShell('Akses Demo Langsung', 'Pilih akun contoh untuk langsung membuka dashboard sesuai role. Halaman ini terpisah dari simulasi login email dan password.',
      `<button type="button" class="btn sm ghost" data-auth-view="choose">← Kembali ke pilihan akses</button>
      <div class="alert warn">Akses ini melewati form login hanya untuk demonstrasi dan pengujian antarmuka. Jangan gunakan sebagai mekanisme akses produksi.</div>
      <section class="auth-demo-mailbox"><div><span class="auth-demo-mailbox-icon">✉</span><div><b>Kanal pesan pengguna · Simulasi</b><p>Buka kotak Email atau WhatsApp untuk meninjau Email OTP, WhatsApp Reverse OTP, struk transaksi, kartu, dan pesan sistem sesuai kontak demo.</p></div></div><button type="button" class="btn primary" data-open-message-center>Buka kanal pesan demo →</button></section>
      <h3 class="auth-section-heading">Akun pengguna lembaga</h3>
      ${tenantSections || unlinkedSection ? `${tenantSections}${unlinkedSection}` : '<p class="empty">Belum ada akun demo.</p>'}
      <h3 class="auth-section-heading">Pengelola platform</h3>
      <div class="auth-demo-grid">${rootTiles || '<p class="empty">Belum ada akun platform.</p>'}</div>`)
  }
  function registerMuzakkiMarkup() {
    return authShell('Daftar akun Muzakki', 'Buat akun pribadi terlebih dahulu. Pemilihan dan pendaftaran lembaga dilakukan setelah berhasil login.',
      `<button type="button" class="btn sm ghost" data-auth-view="login-muzakki">← Kembali ke login Muzakki</button>
      <form class="auth-form" data-auth-form="register-muzakki" data-require-contact="email-or-phone">
        <div class="grid-form">
          ${A.fld('Nama lengkap *','name','','text','required autocomplete="name"')}
          ${A.fld('Nomor WhatsApp (opsional)','phone','','tel','autocomplete="tel"')}
          ${A.fld('Email (opsional)','email','','email','autocomplete="email"')}
          ${A.textarea('Alamat lengkap *','address','').replace('<textarea ', '<textarea required ')}
          ${A.fld('Buat password *','password','','password','required minlength="12" autocomplete="new-password"')}
          ${A.fld('Ulangi password *','passwordConfirm','','password','required minlength="12" autocomplete="new-password"')}
        </div>
        <div class="alert light">Email dan nomor WhatsApp tidak harus diisi keduanya. Minimal satu kontak pribadi yang aktif dan valid wajib diisi. Jika keduanya tersedia, pilih satu kanal verifikasi sebelum melanjutkan. Nomor harus terdaftar di WhatsApp; SMS tidak didukung.</div>
        <div class="form-actions"><button class="btn primary auth-submit" type="submit">Buat akun Muzakki</button></div>
      </form>`)
  }
  function registerInstitutionMarkup() {
    return authShell('Pendaftaran Lembaga', 'Formulir ini mengajukan lembaga baru, bukan membuat akun Panitia. Akun Admin awal baru disiapkan setelah pengajuan ditinjau dan disetujui Admin SiZisNur.',
      `<button type="button" class="btn sm ghost" data-auth-view="login-panitia">← Kembali ke login Panitia</button>
      <form class="auth-form" data-auth-form="register-institution">
        <div class="grid-form">
          ${A.fld('Nama masjid / lembaga *','name','','text','required')}
          ${A.fld('Nama penanggung jawab *','contact','','text','required')}
          ${A.fld('Email penanggung jawab *','email','','email','required')}
          ${A.fld('Nomor WhatsApp penanggung jawab *','phone','','tel','required autocomplete="tel"')}
          ${A.textarea('Alamat lengkap lembaga *','address','').replace('<textarea ', '<textarea required ')}
        </div>
        <label class="check auth-terms"><input type="checkbox" name="terms" required> Saya memahami bahwa ini adalah pengajuan lembaga dan harus melalui proses peninjauan.</label>
        <div class="alert light">Setelah disetujui, sistem membuat satu akun Admin awal untuk lembaga tersebut. Nomor kontak wajib terdaftar di WhatsApp; SMS tidak didukung untuk verifikasi. Akun Amil, Operator, Bendahara, Relawan, dan Pengurus dibuat oleh Admin lembaga melalui menu Akun & Peran.</div>
        <div class="form-actions"><button class="btn primary auth-submit" type="submit">Kirim pengajuan lembaga</button></div>
      </form>`)
  }
  function firstPasswordMarkup() {
    return authShell('Buat password baru', 'Akun Admin lembaga ini baru saja diaktifkan. Ganti password sementara sebelum masuk ke ruang kerja lembaga.',
      `<form class="auth-form" data-auth-form="first-password">
        <div class="field"><label>Password baru</label><input name="password" type="password" minlength="12" autocomplete="new-password" required></div>
        <div class="field"><label>Ulangi password baru</label><input name="passwordConfirm" type="password" minlength="12" autocomplete="new-password" required></div>
        <div class="form-actions"><button class="btn primary auth-submit" type="submit">Simpan password dan lanjutkan</button></div>
      </form>`)
  }
  function institutionSubmittedMarkup() {
    return authShell('Pengajuan lembaga terkirim', 'Pengajuan telah disimpan dalam prototype dan menunggu peninjauan Admin SiZisNur.',
      `<div class="alert light"><b>Pengajuan berhasil dicatat.</b><br>ID pengajuan: <span class="mono">${esc(state.lastInstitutionApplicationId || '—')}</span><br>Belum ada akun Panitia yang dibuat. Akun Admin awal akan disiapkan jika pengajuan disetujui.</div>
      <div class="form-actions"><button class="btn primary" type="button" data-auth-view="login-panitia">Kembali ke login Panitia</button></div>`)
  }
  function chooseMarkup() {
    return authShell('Selamat datang di SiZisNur', 'Pilih jalur masuk sesuai kebutuhan Anda. Form login dan pendaftaran untuk Muzakki serta Panitia memiliki proses berbeda.',
      `<div class="auth-choice-grid">
        <button type="button" class="auth-choice" data-auth-view="login-muzakki"><span class="auth-choice-icon">👤︎</span><b>Login sebagai Muzakki</b><small>Akun pribadi, layanan mandiri, dan pembayaran zakat.</small><strong>Masuk sebagai Muzakki →</strong></button>
        <button type="button" class="auth-choice" data-auth-view="login-panitia"><span class="auth-choice-icon">🕌</span><b>Login sebagai Panitia</b><small>Ruang kerja Admin, Amil, Operator, Bendahara, Relawan, dan Pengurus.</small><strong>Masuk sebagai Panitia →</strong></button>
      </div>
      <div class="auth-demo-separate"><div><b>Perlu menguji role tanpa simulasi login?</b><p>Akses demo langsung disediakan di halaman terpisah dan tidak digabung dengan form login.</p></div><button type="button" class="btn" data-auth-view="demo">Akses Demo Langsung</button></div>
      <div class="auth-public-links"><button type="button" class="btn sm ghost" data-action="public">Portal publik</button></div>`)
  }
  function authMarkup() {
    const view = state.authView || 'choose'
    if (view === 'login-muzakki') return loginMarkup('muzakki')
    if (view === 'login-panitia') return loginMarkup('panitia')
    if (view === 'register-muzakki') return registerMuzakkiMarkup()
    if (view === 'register-institution') return registerInstitutionMarkup()
    if (view === 'forgot-password') return forgotPasswordMarkup()
    if (view === 'otp') return otpFlowMarkup()
    if (view === 'reset-password') return resetPasswordMarkup()
    if (view === 'demo') return demoMarkup()
    if (view === 'first-password') return firstPasswordMarkup()
    if (view === 'institution-submitted') return institutionSubmittedMarkup()
    return chooseMarkup()
  }

  function restoreAuthMagicLinkCountdown() {
    const challenge = findFlowChallenges()[0]
    const remaining = retryAfterSeconds(challenge)
    if (challenge?.channel === 'whatsapp' && remaining > 0) waMagicLinkClient().startCountdown(remaining)
  }

  const previousRender = A.render
  A.set('render', function renderWithAuthFlow() {
    if (state.page === 'wa-magic-link-confirm') {
      const root = $('app')
      if (root) root.innerHTML = magicLinkConfirmMarkup()
      const modalRoot = $('modal-root')
      if (modalRoot) modalRoot.innerHTML = ''
      return
    }
    if (state.page === 'login' && !A.user()) {
      document.body.classList.toggle('dark', window.localStorage?.getItem('sizisnur_theme') === 'dark')
      const root = $('app')
      if (root) root.innerHTML = authMarkup()
      const modalRoot = $('modal-root')
      if (modalRoot) modalRoot.innerHTML = ''
      restoreAuthMagicLinkCountdown()
      return
    }
    const result = previousRender()
    restoreAuthMagicLinkCountdown()
    return result
  })

  function switchView(view) {
    state.authFlow = null
    state.authPendingOtpFlow = null
    window.__SIZISNUR_VERIFICATION_SIMULATION?.close?.()
    state.page = 'login'
    state.authView = view
    state.modal = null
    A.render()
    window.scrollTo?.(0, 0)
  }
  function allAccounts() { return [...(db.users || []), ...(db.platformAdmins || [])] }
  function findAccounts(identifier) {
    const key = fmtEmail(identifier)
    const phoneKey = /[a-z]/i.test(String(identifier || '')) || String(identifier || '').includes('@') ? '' : fmtPhone(identifier)
    return allAccounts().filter((user) => {
      const accountPhone = user.phone || db.accounts?.find((account) => account.userId === user.id)?.phone
      return fmtEmail(user.email) === key ||
        fmtEmail(user.username) === key ||
        String(user.id || '').toLowerCase() === key ||
        (!!phoneKey && !!fmtPhone(accountPhone) && fmtPhone(accountPhone) === phoneKey)
    })
  }
  function finishLogin(account, remember = false, role = account.role === 'Muzakki' ? 'muzakki' : 'panitia') {
    state.authFlow = null
    state.pendingAuthUserId = null
    if (account.mustChangePassword) {
      state.pendingAuthUserId = account.id
      switchView('first-password')
      A.toast('Password sementara benar. Silakan buat password baru.', 'success')
      return
    }
    state.authView = 'choose'
    A.login(account.id, remember)
    A.toast(`Login ${role === 'muzakki' ? 'Muzakki' : 'Panitia'} berhasil.`, 'success')
  }
  function finalizeMuzakkiRegistration(data, challenges) {
    const verified = Object.fromEntries(challenges.map((item) => [verificationContactField(item.channel), item.verifiedAt || A.now()]))
    const name = String(data.name || '').trim()
    const phone = String(data.phone || '').trim()
    const email = fmtEmail(data.email)
    const address = String(data.address || '').trim()
    const credentialPromise = hashPassword(data.password)
    return credentialPromise.then((credential) => {
      const userId = A.id('US')
      const accountId = A.id('ACC')
      const usernameBase = String(email || phone || userId).split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 22) || `muzakki${userId.slice(-4).toLowerCase()}`
      let defaultUsername = usernameBase, usernameSuffix = 1
      while (allAccounts().some((item) => fmtName(item.username) === fmtName(defaultUsername))) defaultUsername = `${usernameBase.slice(0, 26)}${usernameSuffix++}`
      const user = { id: userId, tenantId: null, name, username: defaultUsername, address, role: 'Muzakki', email, phone, emailVerifiedAt: verified.email || null, phoneVerifiedAt: verified.phone || null, active: true, personId: null, accountId, passwordAuth: credential, mustChangePassword: false, createdAt: A.now() }
      db.users.push(user)
      db.accounts.push({ id: accountId, userId, displayName: name, username: defaultUsername, phone, email, address, consentAt: null, createdAt: A.now() })
      A.aud('MUZAKKI_REGISTER', `Akun Muzakki mandiri ${userId} dibuat setelah verifikasi kontak yang didaftarkan`)
      A.persist()
      state.authFlow = null
      state.authView = 'choose'
      A.login(userId, false)
      A.toast('Akun Muzakki berhasil dibuat setelah satu kanal pilihan diverifikasi. Silakan pilih lembaga pada menu Layanan Mandiri.', 'success')
    })
  }
  function finalizeInstitutionApplication(data, challenges) {
    const verified = Object.fromEntries(challenges.map((item) => [verificationContactField(item.channel), item.verifiedAt || A.now()]))
    const applicationId = A.id('APP')
    db.applications.push({
      id: applicationId, name: data.name, contact: data.contact, email: fmtEmail(data.email), phone: data.phone,
      address: data.address, status: 'menunggu', createdAt: A.today(),
      emailVerifiedAt: verified.email || null, phoneVerifiedAt: verified.phone || null,
      note: 'Menunggu peninjauan Admin SiZisNur; satu kanal kontak pemohon telah diverifikasi melalui simulasi.',
    })
    state.lastInstitutionApplicationId = applicationId
    state.authFlow = null
    state.authView = 'institution-submitted'
    A.persist()
    A.render()
    A.toast('Pengajuan lembaga berhasil dikirim setelah satu kanal kontak diverifikasi.', 'success')
  }
  async function completeOtpFlow(formData = {}) {
    const flow = state.authFlow
    if (!flow) throw new Error('Sesi verifikasi tidak ditemukan. Mulai kembali prosesnya.')
    const challenges = findFlowChallenges(flow)
    if (!challenges.length) throw new Error('Kode OTP tidak ditemukan. Buat ulang proses verifikasi.')
    const challenge = challenges[0]
    if (challenge.status === 'verified') return
    if (challenge.status !== 'active') {
      A.render()
      throw new Error('Sesi verifikasi tidak lagi aktif. Minta verifikasi baru atau mulai ulang proses.')
    }
    if (Date.now() > Date.parse(challenge.expiresAt || '')) {
      challenge.status = 'expired'
      challenge.code = null
      A.persist()
      A.render()
      throw new Error('Sesi verifikasi sudah kedaluwarsa. Kirim ulang permintaan untuk melanjutkan.')
    }
    if (challenge.channel === 'whatsapp') {
      const supplied = String(formData.reverseOtp || formData.code || '').trim().toUpperCase()
      const sender = fmtPhone(formData.senderDestination || '')
      const destination = fmtPhone(challenge.destination || '')
      if (!sender || sender !== destination) {
        challenge.attempts += 1
        if (challenge.attempts >= challenge.maxAttempts) { challenge.status = 'locked'; challenge.reverseCode = null }
        A.persist()
        A.render()
        throw new Error(challenge.status === 'locked' ? 'Batas 5 percobaan verifikasi tercapai. Mulai ulang proses.' : 'Nomor pengirim WhatsApp tidak cocok dengan nomor yang sedang diverifikasi.')
      }
      if (!/^\d{6}$/.test(supplied) || supplied !== String(challenge.reverseCode || '')) {
        challenge.attempts += 1
        if (challenge.attempts >= challenge.maxAttempts) { challenge.status = 'locked'; challenge.reverseCode = null }
        A.persist()
        A.render()
        throw new Error(challenge.status === 'locked' ? 'Batas 5 percobaan verifikasi tercapai. Mulai ulang proses.' : 'Kode reverse OTP tidak sesuai. Periksa kembali kode pada halaman verifikasi.')
      }
    } else {
      const supplied = String(formData.otp || formData.otp_email || '').trim()
      if (supplied !== challenge.code) {
        challenge.attempts += 1
        if (challenge.attempts >= challenge.maxAttempts) { challenge.status = 'locked'; challenge.code = null }
        A.persist()
        A.render()
        throw new Error(challenge.status === 'locked' ? 'Batas 5 percobaan verifikasi tercapai. Mulai ulang proses.' : 'Kode verifikasi email tidak sesuai. Periksa kembali pesan demo.')
      }
    }
    challenge.status = 'verified'
    challenge.verifiedAt = A.now()
    challenge.code = null
    challenge.reverseCode = null
    window.__SIZISNUR_VERIFICATION_SIMULATION?.close?.()
    window.__SIZISNUR_MESSAGE_CENTER?.markVerificationCompleted?.(challenge.id)
    A.persist()
    if (challenges.some((item) => item.status !== 'verified')) {
      A.render()
      return
    }
    const verifiedAt = Object.fromEntries(challenges.map((item) => [verificationContactField(item.channel), item.verifiedAt || A.now()]))
    const user = flow.userId ? allAccounts().find((item) => item.id === flow.userId) : null
    if (flow.purpose === 'register-muzakki') {
      await finalizeMuzakkiRegistration(flow.data, challenges)
      return
    }
    if (flow.purpose === 'institution-application') {
      finalizeInstitutionApplication(flow.data, challenges)
      return
    }
    if (flow.purpose === 'login' || flow.purpose === 'social-login') {
      if (!user || user.active === false) throw new Error('Akun tidak lagi aktif. Silakan hubungi Admin.')
      if (flow.purpose === 'login') {
        if (verifiedAt.email) user.emailVerifiedAt = verifiedAt.email
        if (verifiedAt.phone) user.phoneVerifiedAt = verifiedAt.phone
        auditSecurity('LOGIN_CONTACT_VERIFIED', `Kontak akun ${user.id} diverifikasi sebelum login.`, user)
      } else {
        const provider = String(flow.data.provider || 'provider sosial')
        auditSecurity('SOCIAL_LOGIN_MFA', `Login simulasi ${provider} dilanjutkan melalui OAuth2 PocketBase simulasi.`, user)
      }
      A.persist()
      const remember = Boolean(flow.data.remember)
      const role = flow.role || (user.role === 'Muzakki' ? 'muzakki' : 'panitia')
      finishLogin(user, remember, role)
      return
    }
    if (flow.purpose === 'social-link') {
      if (!user || A.user()?.id !== user.id) throw new Error('Sesi akun berubah. Ulangi proses menautkan akun.')
      const provider = String(flow.data.provider || '')
      if (!['Google', 'Facebook', 'Microsoft'].includes(provider)) throw new Error('Provider tidak dikenal.')
      user.socialAccounts ||= []
      if (!user.socialAccounts.some((item) => item.provider === provider)) user.socialAccounts.push({ provider, providerUserId: `prototype:${provider.toLowerCase()}:${user.id}`, linkedAt: A.now(), verifiedAt: A.now(), mode: 'pocketbase-oauth2-simulation' })
      auditSecurity('SOCIAL_ACCOUNT_LINKED', `Akun ${provider} ditautkan melalui simulasi OAuth2 PocketBase ke akun ${user.id}.`, user)
      A.persist()
      state.authFlow = null
      A.render()
      A.toast(`Akun ${provider} ditandai tertaut pada simulasi prototype.`, 'success')
      return
    }
    if (flow.purpose === 'password-reset') {
      if (!user || user.active === false) throw new Error('Akun tidak lagi aktif.')
      if (verifiedAt.email) user.emailVerifiedAt = verifiedAt.email
      if (verifiedAt.phone) user.phoneVerifiedAt = verifiedAt.phone
      auditSecurity('PASSWORD_RECOVERY_CONTACT_VERIFIED', `Kontak akun ${user.id} diverifikasi untuk pemulihan password.`, user)
      A.persist()
      state.authResetUserId = user.id
      state.authResetOrigin = flow.origin
      state.authResetRole = flow.role
      state.authFlow = null
      state.authView = 'reset-password'
      A.render()
      return
    }
    if (flow.purpose === 'password-change') {
      if (!user || user.active === false) throw new Error('Akun tidak lagi aktif.')
      if (verifiedAt.email) user.emailVerifiedAt = verifiedAt.email
      if (verifiedAt.phone) user.phoneVerifiedAt = verifiedAt.phone
      user.passwordAuth = await hashPassword(flow.data.password)
      user.mustChangePassword = false
      user.passwordProvision = 'changed-after-otp-verification'
      auditSecurity('PASSWORD_CHANGED', `Password akun ${user.id} diubah setelah verifikasi OTP.`, user)
      state.authFlow = null
      state.authView = 'choose'
      A.persist()
      A.render()
      A.toast('Password berhasil diperbarui setelah OTP diverifikasi.', 'success')
      return
    }
    if (flow.purpose === 'profile-update') {
      if (!user || A.user()?.id !== user.id) throw new Error('Sesi akun berubah. Ulangi pembaruan profil.')
      await applyVerifiedProfile(user, flow.data, challenges)
      state.authFlow = null
      state.authView = 'choose'
      A.render()
      A.toast('Profil tersimpan dan kontak berhasil diverifikasi.', 'success')
      return
    }
    if (flow.purpose === 'account-verify') {
      if (!user) throw new Error('Akun tidak lagi tersedia.')
      if (verifiedAt.email) user.emailVerifiedAt = verifiedAt.email
      if (verifiedAt.phone) user.phoneVerifiedAt = verifiedAt.phone
      auditSecurity('ACCOUNT_CONTACT_VERIFIED', `Kontak akun ${user.id} diverifikasi dari pengaturan akun.`, user)
      state.authFlow = null
      A.persist()
      A.render()
      A.toast('Verifikasi kontak akun berhasil.', 'success')
    }
  }
  async function authenticate(identifier, password, role, accountRole = '') {
    await initializeCredentials()
    const loginValue = String(identifier || '').trim()
    const validIdentifier = loginValue.includes('@') ? validEmailInput(loginValue) : validPhoneInput(loginValue) || /^[A-Za-z0-9._-]{3,30}$/.test(loginValue)
    if (!validIdentifier) throw new Error('Masukkan email, nomor WhatsApp (9–15 digit), atau username yang valid.')
    let candidates = findAccounts(loginValue).filter((account) => account.active !== false)
    if (role === 'muzakki') {
      candidates = candidates.filter((account) => account.role === 'Muzakki')
    } else if (role === 'panitia') {
      candidates = candidates.filter((account) => !!account.tenantId && account.scope !== 'platform' && account.role !== 'Muzakki')
      if (accountRole) candidates = candidates.filter((account) => account.role === accountRole)
    }
    candidates = candidates.filter((account) => account.scope !== 'platform' && account.role !== 'Admin SiZisNur')
    const authenticated = []
    for (const account of candidates) {
      if (await verifyPassword(password, account.passwordAuth)) authenticated.push(account)
    }
    if (!authenticated.length) throw new Error('Email/nomor WhatsApp atau password tidak sesuai, atau akun tidak aktif.')
    if (authenticated.length > 1) {
      throw new Error('Kontak ini cocok dengan lebih dari satu akun. Pilih role yang tepat atau minta Admin memastikan data akun.')
    }
    const account = authenticated[0]
    const missingChannels = contactChannels(account, true)
    const hasVerifiedContact = Boolean(account.emailVerifiedAt || account.phoneVerifiedAt)
    if (missingChannels.length && !hasVerifiedContact) {
      startOtpFlow({
        purpose: 'login', user: account, channels: missingChannels, role,
        data: { remember: !!document.querySelector('[data-auth-form="login"] [name="remember"]')?.checked }, origin: 'login',
      })
      A.toast('Password benar. Pilih satu kanal verifikasi untuk melanjutkan login.', 'success')
      return
    }
    finishLogin(account, !!document.querySelector('[data-auth-form="login"] [name="remember"]')?.checked, role)
  }
  async function registerMuzakki(data) {
    const name = String(data.name || '').trim()
    const phone = String(data.phone || '').trim()
    const email = fmtEmail(data.email)
    const address = String(data.address || '').trim()
    const password = String(data.password || '')
    if (!name || (!phone && !email) || !address) throw new Error('Nama, alamat, dan minimal satu kontak aktif (email atau WhatsApp) wajib diisi.')
    if (email && !validEmailInput(email)) throw new Error('Format email belum valid.')
    if (phone && !validPhoneInput(phone)) throw new Error('Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit). Pastikan nomor terdaftar di WhatsApp.')
    if (!validateStrongPassword(password)) throw new Error(`Password belum memenuhi ketentuan: ${passwordRules}.`)
    if (password !== String(data.passwordConfirm || '')) throw new Error('Konfirmasi password tidak sama.')
    const phoneKey = fmtPhone(phone)
    if (db.accounts.some((account) => (email && fmtEmail(account.email) === email) || (phoneKey && fmtPhone(account.phone) === phoneKey)) || db.users.some((user) => user.role === 'Muzakki' && ((email && fmtEmail(user.email) === email) || (phoneKey && fmtPhone(user.phone || db.accounts.find((account) => account.userId === user.id)?.phone) === phoneKey)))) {
      throw new Error('Nomor WhatsApp atau email sudah digunakan oleh akun Muzakki. Silakan login dengan akun yang sudah ada.')
    }
    const channels = []
    if (email) channels.push({ channel: 'email', destination: email })
    if (phone) channels.push({ channel: 'whatsapp', destination: phone })
    startOtpFlow({ purpose: 'register-muzakki', channels, data, role: 'muzakki', origin: 'login' })
    A.toast('Pilih satu kanal untuk menerima verifikasi simulasi sebelum akun dibuat.', 'success')
  }
  async function submitInstitutionApplication(data) {
    const name = String(data.name || '').trim()
    const contact = String(data.contact || '').trim()
    const email = fmtEmail(data.email)
    const phone = String(data.phone || '').trim()
    const address = String(data.address || '').trim()
    if (!db.platformSettings?.publicRegistrationOpen) throw new Error('Pendaftaran lembaga sedang ditutup oleh Admin SiZisNur.')
    if (!name || !contact || !email || !phone || !address) throw new Error('Nama lembaga, penanggung jawab, email, nomor WhatsApp, dan alamat wajib diisi.')
    if (!validEmailInput(email)) throw new Error('Format email belum valid.')
    if (!validPhoneInput(phone)) throw new Error('Nomor WhatsApp penanggung jawab hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit). Pastikan nomor terdaftar di WhatsApp.')
    if (data.terms !== 'on' && data.terms !== 'yes') throw new Error('Persetujuan pengajuan lembaga wajib dicentang.')
    if (db.platformAdmins.some((user) => fmtEmail(user.email) === email)) throw new Error('Email tersebut digunakan oleh akun Admin SiZisNur.')
    if (db.applications.some((item) => item.status === 'menunggu' && fmtEmail(item.email) === email)) throw new Error('Masih ada pengajuan lembaga yang menunggu dengan email ini.')
    startOtpFlow({ purpose: 'institution-application', channels: [{ channel: 'email', destination: email }, { channel: 'whatsapp', destination: phone }], data: { name, contact, email, phone, address }, role: 'panitia', origin: 'login' })
    A.toast('Pilih satu kanal untuk verifikasi pengajuan lembaga.', 'success')
  }
  async function beginPasswordRecovery(identifier, role, accountRole = '', origin = 'login') {
    const recoveryValue = String(identifier || '').trim()
    if (recoveryValue.includes('@') ? !validEmailInput(recoveryValue) : !validPhoneInput(recoveryValue)) throw new Error('Masukkan email dengan format yang benar atau nomor WhatsApp yang hanya berisi angka (9–15 digit).')
    let candidates = findAccounts(recoveryValue).filter((account) => account.active !== false)
    if (role === 'muzakki') candidates = candidates.filter((account) => account.role === 'Muzakki')
    else if (role === 'panitia') {
      candidates = candidates.filter((account) => !!account.tenantId && account.scope !== 'platform' && account.role !== 'Muzakki')
      if (accountRole) candidates = candidates.filter((account) => account.role === accountRole)
    }
    if (candidates.length !== 1) throw new Error('Akun tidak ditemukan atau kontak cocok dengan lebih dari satu akun. Periksa identifier dan role yang dipilih.')
    const user = candidates[0]
    const channels = contactChannels(user, false)
    startOtpFlow({ purpose: 'password-reset', user, channels, role, origin, data: {} })
    A.toast('OTP pemulihan dibuat pada kontak akun yang terdaftar.', 'success')
  }
  async function updateAccountProfile(data) {
    const user = A.user()
    if (!user) throw new Error('Sesi akun tidak ditemukan.')
    const name = String(data.name || '').trim()
    const username = String(data.username || '').trim().toLowerCase()
    const email = fmtEmail(data.email)
    const phone = String(data.phone || '').trim()
    const address = String(data.address || '').trim()
    const isMuzakki = user.role === 'Muzakki'
    if (!name || !address || !username || (isMuzakki ? (!email && !phone) : !email)) throw new Error(isMuzakki ? 'Username, nama, alamat, dan minimal satu kontak aktif (email atau WhatsApp) wajib diisi.' : 'Username, nama, email, dan alamat lengkap wajib diisi.')
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error('Username harus 3–30 karakter dan hanya berisi huruf, angka, titik, garis bawah, atau tanda hubung.')
    if (allAccounts().some((item) => item.id !== user.id && fmtName(item.username) === fmtName(username))) throw new Error('Username sudah digunakan akun lain. Pilih username yang berbeda.')
    if (email && !validEmailInput(email)) throw new Error('Format email belum valid.')
    if (phone && !validPhoneInput(phone)) throw new Error('Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit). Pastikan nomor terdaftar di WhatsApp.')
    if (!isMuzakki && user.scope !== 'platform' && !phone) throw new Error('Nomor WhatsApp wajib diisi untuk akun panitia.')
    const channels = contactChannels(user, false, { email, phone })
    if (!channels.length) throw new Error('Akun belum memiliki email atau nomor WhatsApp valid untuk autentikasi. Hubungi Admin atau dukungan SiZisNur sebelum mengubah profil.')
    const identity = window.__SIZISNUR_IDENTITY
    const callNameByPerson = {}
    let profileCallName = user.callName || ''
    let profilePersonId = user.personId || null
    if (name !== String(user.name || '').trim() && identity) {
      if (user.role === 'Muzakki') {
        const memberships = (db.muzakkiMemberships || []).filter((item) => item.userId === user.id)
        for (const membership of memberships) {
          const person = db.persons.find((item) => item.id === membership.personId && item.tenantId === membership.tenantId)
          if (!person) continue
          const decision = await identity.resolve(membership.tenantId, name, { excludePersonId: person.id, excludeUserId: user.id })
          if (decision.cancelled) return
          if (decision.same && decision.person?.id !== person.id) throw new Error('Ditemukan record identitas lain yang Anda tandai sebagai orang yang sama. Penggabungan otomatis dinonaktifkan agar riwayat transaksi dan kartu tidak berpindah tanpa pemeriksaan Admin lembaga.')
          if (!decision.same && decision.callName) callNameByPerson[person.id] = decision.callName
        }
      } else if (user.tenantId && user.scope !== 'platform') {
        const decision = await identity.resolve(user.tenantId, name, { excludePersonId: user.personId, excludeUserId: user.id })
        if (decision.cancelled) return
        if (decision.same && decision.person) {
          if (user.personId && decision.person.id !== user.personId) throw new Error('Nama tersebut cocok dengan record identitas lain. Penggabungan otomatis dinonaktifkan agar riwayat operasional tidak berpindah tanpa pemeriksaan Admin lembaga.')
          profilePersonId = decision.person.id
        } else if (decision.callName) profileCallName = decision.callName
      }
    }
    startOtpFlow({ purpose: 'profile-update', user, channels, data: { name, username, email, phone, address, callNameByPerson, callName: profileCallName, personId: profilePersonId }, origin: 'account' })
    A.toast('Pilih satu kanal verifikasi simulasi sebelum perubahan profil disimpan.', 'success')
  }
  async function changeAccountPassword(data) {
    const user = A.user()
    if (!user) throw new Error('Sesi akun tidak ditemukan.')
    if (!await verifyPassword(data.currentPassword, user.passwordAuth)) throw new Error('Password saat ini tidak sesuai.')
    const password = String(data.password || '')
    if (!validateStrongPassword(password)) throw new Error(`Password baru belum memenuhi ketentuan: ${passwordRules}.`)
    if (password !== String(data.passwordConfirm || '')) throw new Error('Konfirmasi password baru tidak sama.')
    startOtpFlow({ purpose: 'password-change', user, channels: contactChannels(user, false), data: { password }, origin: 'account' })
    A.toast('Pilih satu kanal verifikasi sebelum password dapat diubah.', 'success')
  }
  async function changeFirstPassword(data) {
    const user = db.users.find((item) => item.id === state.pendingAuthUserId && item.active)
    if (!user || !user.mustChangePassword) throw new Error('Sesi penggantian password tidak tersedia. Silakan login kembali.')
    const password = String(data.password || '')
    if (!validateStrongPassword(password)) throw new Error(`Password baru belum memenuhi ketentuan: ${passwordRules}.`)
    if (password !== String(data.passwordConfirm || '')) throw new Error('Konfirmasi password tidak sama.')
    user.passwordAuth = await hashPassword(password)
    user.mustChangePassword = false
    user.passwordProvision = 'changed-by-user'
    A.persist()
    const id = user.id
    state.pendingAuthUserId = null
    A.login(id, false)
    A.toast('Password berhasil diperbarui dan Anda sudah masuk.', 'success')
  }
  async function savePanitiaAccount(form, data) {
    const current = A.user()
    if (current?.role !== 'Admin' || current.scope === 'platform') throw new Error('Hanya Admin lembaga yang dapat membuat dan mengelola akun Panitia.')
    const tenantId = A.tenantId()
    const id = form.dataset.id || ''
    let user = id ? db.users.find((item) => item.id === id && item.tenantId === tenantId) : null
    if (id && (!user || user.role === 'Muzakki')) throw new Error('Akun Panitia tidak ditemukan.')
    const name = String(data.name || '').trim()
    let callName = String(data.callName || '').trim()
    const email = fmtEmail(data.email)
    const phone = String(data.phone || '').trim()
    const phoneKey = fmtPhone(phone)
    const role = String(data.role || '')
    const allowedRoles = A.ROLES.filter((item) => item !== 'Muzakki')
    if (!name || !email || !phone || !allowedRoles.includes(role)) throw new Error('Nama lengkap, email, nomor WhatsApp, dan role Panitia wajib diisi.')
    if (!validEmailInput(email)) throw new Error('Format email belum valid.')
    if (!validPhoneInput(phone)) throw new Error('Nomor WhatsApp hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit). Pastikan nomor terdaftar di WhatsApp.')
    if (!/^\d{9,15}$/.test(phoneKey)) throw new Error('Nomor WhatsApp belum valid. Gunakan nomor yang terdaftar di WhatsApp.')
    if (db.platformAdmins.some((item) => fmtEmail(item.email) === email || (phoneKey && fmtPhone(item.phone) === phoneKey))) throw new Error('Kontak tersebut digunakan oleh akun Admin SiZisNur.')
    const duplicate = db.users.find((item) => item.id !== id && item.tenantId === tenantId && item.role === role && (fmtEmail(item.email) === email || (phoneKey && fmtPhone(item.phone) === phoneKey)))
    if (duplicate) {
      const matched = fmtEmail(duplicate.email) === email ? 'email' : 'nomor WhatsApp'
      throw new Error(`Akun ${role} dengan ${matched} tersebut sudah terdaftar pada Lembaga ini. Satu kontak tidak boleh digandakan dalam role yang sama.`)
    }
    let personId = user?.personId || null
    const identity = window.__SIZISNUR_IDENTITY
    if (identity) {
      const decision = await identity.resolve(tenantId, name, { excludeUserId: user?.id, excludePersonId: personId })
      if (decision.cancelled) return
      if (decision.same) { personId = decision.person?.id || personId; if (!callName) { /* use the established identity's display marker */ } }
      else if (decision.callName) {
        identity.validateCallName(tenantId, name, decision.callName, { excludeUserId: user?.id, excludePersonId: personId })
        callName = decision.callName
      }
    } else {
      const sameName = db.users.filter((item) => item.id !== id && item.tenantId === tenantId && item.role !== 'Muzakki' && fmtName(item.name) === fmtName(name))
      const sameNameDifferentPerson = sameName.some((item) => fmtEmail(item.email) !== email || fmtPhone(item.phone) !== phoneKey)
      if (sameNameDifferentPerson && (!callName || fmtName(callName) === fmtName(name))) throw new Error('Nama lengkap ini sudah dipakai pengguna lain. Isi Nama panggilan / penanda yang berbeda.')
      if (sameNameDifferentPerson && sameName.some((item) => fmtName(item.callName) === fmtName(callName))) throw new Error('Nama panggilan sudah digunakan oleh nama lengkap yang sama.')
    }
    const password = String(data.password || '')
    const confirm = String(data.passwordConfirm || '')
    if (!user && !validateStrongPassword(password)) throw new Error(`Password awal wajib memenuhi ketentuan: ${passwordRules}.`)
    if (password && !validateStrongPassword(password)) throw new Error(`Password harus memenuhi ketentuan: ${passwordRules}.`)
    if (password && password !== confirm) throw new Error('Konfirmasi password tidak sama.')
    const credential = password ? await hashPassword(password) : null
    const isNew = !user
    if (!user) user = { id: A.id('US'), tenantId, active: true, createdAt: A.now() }
    const contactChanged = fmtEmail(user.email) !== email || fmtPhone(user.phone) !== phoneKey
    const existingCandidate = identity && personId ? db.persons.find((item) => item.id === personId && item.tenantId === tenantId) : null
    if (identity && existingCandidate && !callName) callName = existingCandidate.callName || ''
    const usernameBase = user.username || (email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 22) || `panitia${String(user.id).slice(-4).toLowerCase()}`)
    let defaultUsername = usernameBase
    let usernameSuffix = 1
    while (allAccounts().some((item) => item.id !== user.id && fmtName(item.username) === fmtName(defaultUsername))) defaultUsername = `${usernameBase.slice(0, 26)}${usernameSuffix++}`
    Object.assign(user, { name, callName, email, phone, role, active: true, username: defaultUsername, ...(personId ? { personId } : {}) })
    if (contactChanged) {
      user.emailVerifiedAt = null
      user.phoneVerifiedAt = null
    }
    if (credential) {
      user.passwordAuth = credential
      user.mustChangePassword = false
      user.passwordProvision = 'created-by-tenant-admin'
    }
    if (isNew) db.users.push(user)
    A.aud('USER', `${id ? 'Perbarui' : 'Buat'} akun ${role}: ${name}`)
    A.persist()
    state.modal = null
    A.render()
    A.toast(id ? 'Akun Panitia berhasil diperbarui.' : 'Akun Panitia berhasil dibuat. Bagikan kredensial secara aman.', 'success')
  }
  function showInitialAdminCredentials(applicationName, adminEmail, password) {
    A.modal('Pengajuan disetujui · Akun Admin awal dibuat', `<div class="alert light">Lembaga <b>${esc(applicationName)}</b> berhasil dibuat dalam prototype. Satu akun Admin awal telah disiapkan.</div>
      <div class="mini-list"><div class="mini-item"><span>Username / Email</span><b>${esc(adminEmail)}</b></div><div class="mini-item"><span>Password sementara</span><b class="mono">${esc(password)}</b></div></div>
      <div class="alert warn">Salin dan sampaikan kredensial ini kepada penanggung jawab melalui jalur yang aman. Password hanya ditampilkan pada konfirmasi ini. Saat login pertama, Admin diwajibkan mengganti password.</div>
      <div class="form-actions"><button type="button" class="btn primary" data-auth-close-modal>Mengerti</button></div>`)
  }
  async function reviewInstitutionApplication(form, data) {
    const platform = window.__SIZISNUR_PLATFORM_ADMIN
    if (!platform?.rootUser?.()) throw new Error('Hanya Admin SiZisNur yang dapat meninjau pengajuan lembaga.')
    const application = db.applications.find((item) => item.id === form.dataset.id && item.status === 'menunggu')
    if (!application) throw new Error('Pengajuan tidak ditemukan atau sudah ditinjau.')
    if (!String(data.note || '').trim()) throw new Error('Catatan peninjauan wajib diisi.')
    if (data.decision === 'ditolak') {
      application.status = 'ditolak'
      application.note = String(data.note).trim()
      application.reviewedAt = A.now()
      platform.writeRootAudit('APPLICATION_REVIEW', `Pengajuan ${application.name}: ditolak.`)
      A.persist(); state.modal = null; A.render(); A.toast(`Pengajuan ${application.name} ditolak.`)
      return
    }
    const adminName = String(data.adminName || application.contact || '').trim()
    const adminEmail = fmtEmail(data.adminEmail || application.email)
    const adminPhone = String(data.adminPhone || application.phone || '').trim()
    if (!adminName || !adminEmail || !adminPhone) throw new Error('Nama, email, dan nomor WhatsApp Admin awal wajib diisi.')
    if (!validEmailInput(adminEmail)) throw new Error('Format email Admin awal belum valid.')
    if (!validPhoneInput(adminPhone)) throw new Error('Nomor WhatsApp Admin awal hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit).')
    if (db.platformAdmins.some((item) => fmtEmail(item.email) === adminEmail)) throw new Error('Email Admin awal digunakan akun Admin SiZisNur.')
    const password = temporaryPassword()
    const credential = await hashPassword(password)
    const tenant = platform.makeTenant({
      name: application.name, email: application.email, phone: application.phone || '', address: application.address,
      daerah: application.daerah || '', kelurahan: application.kelurahan || '', kecamatan: application.kecamatan || '', city: application.city || '', province: application.province || '',
      adminName, adminEmail, adminPhone, status: db.platformSettings?.defaultTenantStatus || 'aktif',
    })
    const admin = db.users.find((item) => item.tenantId === tenant.id && item.role === 'Admin' && fmtEmail(item.email) === adminEmail)
    if (!admin) throw new Error('Akun Admin awal gagal dibuat.')
    admin.passwordAuth = credential
    admin.mustChangePassword = true
    admin.passwordProvision = 'temporary-after-application-approval'
    admin.emailVerifiedAt = application.emailVerifiedAt || null
    admin.phoneVerifiedAt = application.phoneVerifiedAt || null
    application.tenantId = tenant.id
    application.adminEmail = adminEmail
    application.status = 'disetujui'
    application.note = String(data.note).trim()
    application.reviewedAt = A.now()
    platform.writeRootAudit('APPLICATION_REVIEW', `Pengajuan ${application.name}: disetujui dan Admin awal ${adminEmail} dibuat.`)
    A.persist()
    state.modal = null
    A.render()
    showInitialAdminCredentials(application.name, adminEmail, password)
  }
  async function createTenantFromRootForm(form, data) {
    const platform = window.__SIZISNUR_PLATFORM_ADMIN
    if (!platform?.rootUser?.()) throw new Error('Hanya Admin SiZisNur yang dapat membuat lembaga.')
    const password = String(data.adminPassword || '')
    if (!validateStrongPassword(password) || password !== String(data.adminPasswordConfirm || '')) throw new Error(`Password Admin awal harus memenuhi ketentuan (${passwordRules}) dan konfirmasinya harus sama.`)
    const credential = await hashPassword(password)
    const tenant = platform.makeTenant({ ...data, status: db.platformSettings?.defaultTenantStatus || 'aktif' })
    const adminEmail = fmtEmail(data.adminEmail)
    const admin = db.users.find((item) => item.tenantId === tenant.id && fmtEmail(item.email) === adminEmail)
    if (!admin) throw new Error('Akun Admin awal tidak ditemukan setelah lembaga dibuat.')
    admin.passwordAuth = credential
    admin.mustChangePassword = false
    admin.passwordProvision = 'created-by-platform-admin'
    A.persist()
    state.modal = null
    state.platformTab = 'tenants'
    state.selectedPlatformTenant = tenant.id
    A.render()
    A.toast(`Lembaga ${tenant.name} dan akun Admin awal berhasil dibuat.`)
  }
  const SOCIAL_PROVIDERS = ['Google', 'Facebook', 'Microsoft']
  function showOAuthConsent(provider, mode, account = null) {
    if (!SOCIAL_PROVIDERS.includes(provider)) throw new Error('Provider OAuth2 tidak dikenal.')
    const isLink = mode === 'link'
    const accountName = account ? A.displayName(account) : A.displayName(A.user())
    const description = isLink
      ? `Simulasi persetujuan OAuth2 PocketBase untuk menautkan akun ${provider} ke profil SiZisNur ${accountName}.`
      : `Simulasi persetujuan OAuth2 PocketBase untuk masuk ke SiZisNur sebagai ${accountName}.`
    A.modal(`${provider} · OAuth2 simulasi`, `<div class="auth-oauth-sim"><div class="auth-oauth-provider"><b>${esc(provider)}</b><span>OAuth2 melalui PocketBase · simulasi</span></div><p>${esc(description)}</p><div class="alert light">Layar persetujuan ini hanya meniru alur provider. Tidak ada redirect ke Google/Facebook/Microsoft, token OAuth, endpoint, SDK, atau server PocketBase yang digunakan.</div><div class="auth-oauth-consent"><b>Informasi demo yang disimulasikan</b><span>Identitas akun provider</span><span>Alamat email akun</span><span>Konfirmasi hubungan akun SiZisNur</span></div><div class="form-actions"><button type="button" class="btn primary" data-auth-oauth-confirm="${isLink ? 'link' : 'login'}" data-provider="${esc(provider)}" ${account ? `data-account-id="${esc(account.id)}"` : ''}>${isLink ? 'Setujui dan tautkan' : 'Setujui dan masuk'}</button><button type="button" class="btn ghost" data-auth-close-modal>Batal</button></div></div>`)
  }
  function completeOAuthSimulation(provider, mode, accountId = '') {
    if (!SOCIAL_PROVIDERS.includes(provider)) throw new Error('Provider OAuth2 tidak dikenal.')
    if (mode === 'link') {
      const user = A.user()
      if (!user) throw new Error('Sesi akun tidak ditemukan.')
      user.socialAccounts ||= []
      if (user.socialAccounts.some((item) => item.provider === provider)) throw new Error(`Akun ${provider} sudah ditautkan.`)
      user.socialAccounts.push({
        provider,
        providerUserId: `pocketbase-oauth2-simulation:${provider.toLowerCase()}:${user.id}`,
        linkedAt: A.now(), verifiedAt: A.now(), mode: 'pocketbase-oauth2-simulation',
      })
      auditSecurity('SOCIAL_ACCOUNT_LINKED', `Akun ${provider} ditautkan melalui simulasi OAuth2 PocketBase ke akun ${user.id}.`, user)
      state.modal = null; A.persist(); A.render()
      A.toast(`Akun ${provider} berhasil ditautkan pada simulasi OAuth2.`, 'success')
      return
    }
    const account = allAccounts().find((item) => item.id === accountId && item.active !== false && (item.socialAccounts || []).some((link) => link.provider === provider))
    if (!account) throw new Error('Akun lokal yang tertaut ke provider tidak ditemukan atau tidak aktif.')
    auditSecurity('SOCIAL_LOGIN', `Login ${provider} diselesaikan melalui simulasi OAuth2 PocketBase.`, account)
    state.modal = null
    A.persist()
    finishLogin(account, false, account.role === 'Muzakki' ? 'muzakki' : 'panitia')
  }

  document.addEventListener('click', (event) => {
    const go = event.target.closest('[data-action="go-login"], [data-action="back-login"]')
    if (go && !A.user()) state.authView = 'choose'
  }, true)
  document.addEventListener('click', async (event) => {
    const view = event.target.closest('[data-auth-view]')
    if (view) {
      event.preventDefault()
      if (view.dataset.authView === 'forgot-password') state.authRecoveryRole = view.dataset.authRole || 'muzakki'
      switchView(view.dataset.authView)
      return
    }
    const action = event.target.closest('[data-auth-action]')
    if (action) {
      event.preventDefault()
      const key = action.dataset.authAction
      try {
        if (key === 'otp-resend') await resendOtpFlow()
        else if (key === 'confirm-wa-magic-link') {
          const token = String(state.pendingWaMagicLinkToken || '')
          if (!token) throw new Error('Token Magic Link tidak ditemukan. Buka kembali tautan verifikasi terbaru.')
          const result = await Promise.resolve(waMagicLinkClient().confirmMagicLink({ token }))
          if (result.status !== 200 || result.data?.verified !== true) throw new Error(result.data?.message || 'Konfirmasi Magic Link gagal.')
          state.pendingWaMagicLinkToken = ''
          state.waMagicLinkConfirmed = true
          A.render()
          A.toast('Magic Link berhasil dikonfirmasi melalui POST.', 'success')
        }
        else if (key === 'otp-channel-email' || key === 'otp-channel-whatsapp') chooseOtpChannel(key.endsWith('email') ? 'email' : 'whatsapp')
        else if (key === 'otp-choice-cancel') { state.authPendingOtpFlow = null; state.modal = null; A.render() }
        else if (key === 'otp-cancel') {
          const origin = state.authFlow?.origin || 'login'
          const role = state.authFlow?.role || 'muzakki'
          state.authFlow = null
          state.authPendingOtpFlow = null
          window.__SIZISNUR_VERIFICATION_SIMULATION?.close?.()
          state.authView = 'choose'
          if (origin === 'login') state.page = 'login'
          else state.authView = 'choose'
          A.render()
          if (origin === 'login') switchView(role === 'panitia' ? 'login-panitia' : 'login-muzakki')
        } else if (key === 'verify-account-contacts') {
          const user = A.user()
          const channels = contactChannels(user, true)
          if (!channels.length) throw new Error('Semua kontak akun yang tersedia sudah diverifikasi.')
          startOtpFlow({ purpose: 'account-verify', user, channels, origin: 'account' })
        } else if (key === 'forgot-from-account') {
          const user = A.user()
          startOtpFlow({ purpose: 'password-reset', user, channels: contactChannels(user, false), role: user?.role === 'Muzakki' ? 'muzakki' : 'panitia', origin: 'account' })
          A.toast('Pilih satu kanal kontak untuk verifikasi pemulihan password.', 'success')
        } else if (key === 'remove-profile-photo') {
          A.modal('Hapus foto profil', `<div class="alert warn">Foto profil yang tersimpan akan dihapus dari akun ini. Avatar akan kembali menampilkan inisial nama seperti sebelumnya.</div><div class="form-actions"><button type="button" class="btn" data-auth-action="cancel-profile-photo-removal">Batal</button><button type="button" class="btn danger" data-auth-action="confirm-remove-profile-photo">Ya, hapus foto</button></div>`)
        } else if (key === 'cancel-profile-photo-removal') {
          state.modal = null; A.render()
        } else if (key === 'confirm-remove-profile-photo') {
          const user = A.user()
          if (!user) throw new Error('Sesi akun tidak ditemukan.')
          setProfilePhoto(user, '')
        } else if (key === 'request-account-deletion') {
          const user = A.user()
          if (!user || user.scope === 'platform') throw new Error('Penghapusan akun tidak tersedia pada konteks ini.')
          const impact = isStaffNeedingApproval(user)
            ? 'Permintaan akan dikirim kepada Admin Lembaga ini. Akun tetap aktif sampai Admin menyetujui atau menolak permintaan. Setelah disetujui, akses login dinonaktifkan; catatan transaksi, shift, setoran, distribusi, dan audit tetap disimpan.'
            : user.role === 'Admin'
              ? 'Akun Admin ini akan langsung dinonaktifkan, URL foto profil dihapus, dan sesi akan diakhiri. Lembaga beserta data operasionalnya tidak dihapus. Penghapusan ditolak bila tidak ada Admin aktif lain.'
              : 'Akun Muzakki akan dinonaktifkan untuk semua Lembaga yang terhubung dan URL foto profil dihapus. Membership, kartu, identitas person, transaksi, dan riwayat ZIS tetap disimpan oleh Lembaga sebagai catatan historis.'
          A.modal('Konfirmasi penghapusan akun', `<form data-auth-form="delete-account-confirm"><div class="alert warn"><b>Periksa dampak sebelum melanjutkan</b><p>${esc(impact)}</p><p>Tindakan ini tidak menghapus data operasional lembaga maupun catatan audit. Prototype hanya menyimpan status di browser lokal dan tidak mengirim permintaan ke server.</p></div><div class="field"><label for="delete-account-password">Password saat ini</label><input id="delete-account-password" name="currentPassword" type="password" autocomplete="current-password" required></div><div class="field"><label for="delete-account-phrase">Ketik HAPUS AKUN untuk mengonfirmasi</label><input id="delete-account-phrase" name="confirmPhrase" type="text" autocomplete="off" pattern="HAPUS AKUN" required></div><div class="form-actions"><button type="button" class="btn" data-auth-action="cancel-account-deletion-confirm">Batal</button><button type="submit" class="btn danger">Konfirmasi penghapusan</button></div></form>`, true)
        } else if (key === 'cancel-account-deletion-confirm') {
          state.modal = null; A.render()
        } else if (key === 'cancel-account-deletion') {
          A.modal('Batalkan permintaan penghapusan?', `<div class="alert light">Permintaan akan ditandai dibatalkan dan akun Anda tetap aktif seperti biasa.</div><div class="form-actions"><button type="button" class="btn" data-auth-action="cancel-account-deletion-confirmation">Kembali</button><button type="button" class="btn danger" data-auth-action="confirm-cancel-account-deletion">Ya, batalkan permintaan</button></div>`)
        } else if (key === 'cancel-account-deletion-confirmation') {
          state.modal = null; A.render()
        } else if (key === 'confirm-cancel-account-deletion') {
          state.modal = null
          cancelAccountDeletion()
        }
      } catch (error) { A.toast(error.message || String(error), 'error') }
      return
    }
    const demo = event.target.closest('[data-auth-demo]')
    if (demo) { event.preventDefault(); state.authFlow = null; A.login(demo.dataset.authDemo, false); return }
    const oauthConfirm = event.target.closest('[data-auth-oauth-confirm]')
    if (oauthConfirm) {
      event.preventDefault()
      try { completeOAuthSimulation(oauthConfirm.dataset.provider, oauthConfirm.dataset.authOauthConfirm, oauthConfirm.dataset.accountId || '') }
      catch (error) { A.toast(error.message || String(error), 'error') }
      return
    }
    const socialLink = event.target.closest('[data-auth-link-provider]')
    if (socialLink) {
      event.preventDefault()
      try {
        const user = A.user()
        const provider = socialLink.dataset.authLinkProvider
        if (!user) throw new Error('Sesi akun tidak ditemukan.')
        if ((user.socialAccounts || []).some((item) => item.provider === provider)) throw new Error(`Akun ${provider} sudah ditautkan.`)
        showOAuthConsent(provider, 'link', user)
      } catch (error) { A.toast(error.message || String(error), 'error') }
      return
    }
    const socialSelect = event.target.closest('[data-auth-social-select]')
    if (socialSelect) {
      event.preventDefault()
      try {
        const account = allAccounts().find((item) => item.id === socialSelect.dataset.authSocialSelect && item.active !== false)
        const provider = socialSelect.dataset.provider || ''
        if (!account || !(account.socialAccounts || []).some((item) => item.provider === provider)) throw new Error('Tautan akun provider tidak ditemukan.')
        showOAuthConsent(provider, 'login', account)
      } catch (error) { A.toast(error.message || String(error), 'error') }
      return
    }
    const social = event.target.closest('[data-auth-social]')
    if (social) {
      event.preventDefault()
      const provider = social.dataset.authSocial
      const linked = allAccounts().filter((account) => account.active !== false && (account.socialAccounts || []).some((item) => item.provider === provider))
      if (!linked.length) { A.toast(`Belum ada akun ${provider} yang ditautkan. Masuk dengan email/username dan password, lalu tautkan provider dari Akun & Keamanan.`, 'error'); return }
      A.modal(`Login dengan ${provider}`, `<div class="auth-oauth-sim"><p>Pilih akun SiZisNur yang sudah ditautkan ke ${esc(provider)} melalui simulasi OAuth2 PocketBase.</p><div class="auth-demo-grid">${linked.map((account) => `<button type="button" class="auth-demo-tile" data-auth-social-select="${esc(account.id)}" data-provider="${esc(provider)}"><b>${esc(A.displayName(account))}</b><span>${esc(account.username || account.email || account.id)} · ${esc(account.role)}</span></button>`).join('')}</div><button type="button" class="btn ghost" data-auth-close-modal>Batal</button></div>`)
      return
    }
    const close = event.target.closest('[data-auth-close-modal]')
    if (close) { A.saveModalDrafts?.(); state.authPendingOtpFlow = null; state.modal = null; A.render(); return }
  })
  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('form[data-auth-form], form[data-form="user"], form[data-root-form="application-review"], form[data-root-form="tenant-create"]')
    if (!form) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const data = Object.fromEntries(new FormData(form).entries())
    const submit = form.querySelector('button[type="submit"]')
    if (submit) submit.disabled = true
    try {
      if (form.dataset.authForm === 'login') await authenticate(data.identifier, data.password, form.dataset.role, data.accountRole || '')
      else if (form.dataset.authForm === 'register-muzakki') await registerMuzakki(data)
      else if (form.dataset.authForm === 'register-institution') await submitInstitutionApplication(data)
      else if (form.dataset.authForm === 'first-password') await changeFirstPassword(data)
      else if (form.dataset.authForm === 'verify-otp') await completeOtpFlow(data)
      else if (form.dataset.authForm === 'forgot-password') await beginPasswordRecovery(data.identifier, form.dataset.role, data.accountRole || '', 'login')
      else if (form.dataset.authForm === 'reset-password') {
        const user = allAccounts().find((item) => item.id === state.authResetUserId && item.active !== false)
        if (!user) throw new Error('Sesi pemulihan tidak ditemukan. Mulai ulang dari halaman login atau pengaturan akun.')
        const password = String(data.password || '')
        if (!validateStrongPassword(password)) throw new Error(`Password baru belum memenuhi ketentuan: ${passwordRules}.`)
        if (password !== String(data.passwordConfirm || '')) throw new Error('Konfirmasi password tidak sama.')
        user.passwordAuth = await hashPassword(password)
        user.mustChangePassword = false
        user.passwordProvision = 'password-recovered-after-otp'
        auditSecurity('PASSWORD_RECOVERED', `Password akun ${user.id} dipulihkan setelah verifikasi OTP.`, user)
        const origin = state.authResetOrigin || 'login'
        const role = state.authResetRole || (user.role === 'Muzakki' ? 'muzakki' : 'panitia')
        state.authResetUserId = null; state.authResetOrigin = null; state.authResetRole = null
        state.authView = origin === 'account' ? 'choose' : (role === 'panitia' ? 'login-panitia' : 'login-muzakki')
        if (origin !== 'account') state.page = 'login'
        A.persist(); A.render(); A.toast('Password berhasil diatur ulang. Silakan login menggunakan password baru.', 'success')
      }
      else if (form.dataset.authForm === 'account-profile') await updateAccountProfile(data)
      else if (form.dataset.authForm === 'profile-photo') saveProfilePhoto(data)
      else if (form.dataset.authForm === 'delete-account-confirm') await confirmAccountDeletion(data)
      else if (form.dataset.authForm === 'change-password') await changeAccountPassword(data)
      else if (form.dataset.form === 'user') await savePanitiaAccount(form, data)
      else if (form.dataset.rootForm === 'application-review') await reviewInstitutionApplication(form, data)
      else if (form.dataset.rootForm === 'tenant-create') await createTenantFromRootForm(form, data)
      A.clearModalDraft?.(form)
    } catch (error) {
      A.toast(error.message || String(error), 'error')
      if (submit) submit.disabled = false
    }
  }, true)

  window.__SIZISNUR_AUTH = {
    hashPassword, verifyPassword, validateStrongPassword, authenticate, authMarkup, initializeCredentials,
    accountSettingsMarkup, contactChannels, startOtpFlow, chooseOtpChannel, completeOtpFlow, resendOtpFlow, completeOAuthSimulation, getOtpChallenges: () => findFlowChallenges(),
    get ready() { return authReady }, defaultPassword,
  }
  const pendingMagicToken = window.__SIZISNUR_WA_MAGIC_LINK?.readPendingTokenFromUrl?.()
  if (pendingMagicToken) {
    state.pendingWaMagicLinkToken = pendingMagicToken
    state.waMagicLinkConfirmed = false
    state.page = 'wa-magic-link-confirm'
    state.authFlow = null
    state.authPendingOtpFlow = null
  }
  A.persist()
  if (pendingMagicToken) A.render()
})()
