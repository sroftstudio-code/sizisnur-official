/* SiZisNur verification-message simulator.
 * Email OTP and GOWA Magic Link messages are browser-only previews.
 * No provider request is made unless the configured SiZisNur backend adapter is enabled.
 */
(function () {
  'use strict'

  const EMAIL_DISPLAY_MS = 20000
  let activeHost = null
  let dismissTimer = null

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character])
  }

  function close() {
    if (dismissTimer) window.clearTimeout?.(dismissTimer)
    dismissTimer = null
    if (activeHost?.parentNode) activeHost.parentNode.removeChild(activeHost)
    activeHost = null
  }

  async function copyCode(code) {
    const value = String(code || '')
    if (!/^\d{6}$/.test(value)) throw new Error('Kode demo tidak tersedia untuk disalin.')
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
    } else {
      const input = document.createElement('textarea')
      input.value = value
      input.setAttribute?.('readonly', '')
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select?.()
      const copied = document.execCommand?.('copy')
      input.remove?.()
      if (!copied) throw new Error('Browser tidak mengizinkan penyalinan. Catat kode yang terlihat pada pesan demo.')
    }
    window.__SiZisNurBridge?.toast?.('Kode verifikasi berhasil disalin.', 'success')
  }

  function createDialog(title, content, options = {}) {
    close()
    if (!document.body?.appendChild) return null
    const host = document.createElement('div')
    host.className = 'vs-message-overlay'
    host.innerHTML = `<section class="vs-message-window" role="dialog" aria-modal="true" aria-labelledby="vs-message-title">
      <div class="vs-message-window-head"><span id="vs-message-title">${escapeHtml(title)}</span><button type="button" class="vs-message-close" data-vs-close aria-label="Tutup pesan">×</button></div>
      <div class="vs-message-window-body">${content}</div>
      <div class="vs-message-window-foot"><span>${escapeHtml(options.footer || 'Simulasi lokal · Tidak ada pesan WhatsApp sungguhan yang dikirim.')}</span><button type="button" class="btn ghost sm" data-vs-close>Tutup</button></div>
    </section>`
    document.body.appendChild(host)
    activeHost = host
    host.querySelectorAll?.('[data-vs-close]')?.forEach((button) => button.addEventListener('click', close))
    if (Number(options.autoDismissMs) > 0) {
      dismissTimer = window.setTimeout?.(close, Number(options.autoDismissMs)) || null
    }
    return host
  }

  function showEmailMessage({ destination, code, inboxDestination, challengeId, purpose, recipientName, onVerify }) {
    const contact = escapeHtml(destination || '')
    window.__SIZISNUR_MESSAGE_CENTER?.recordVerificationMessage?.({
      channel: 'email', destination: inboxDestination || destination || '', challengeId: challengeId || '',
      purpose: purpose || 'Verifikasi kontak', recipientName: recipientName || '', code: String(code || ''),
      createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(), onVerify,
    })
    const content = `<div class="vs-message-meta"><span class="vs-message-icon">✉</span><div><b>SiZisNur</b><small>Kepada: ${contact} · pesan simulasi</small></div></div>
      <p class="vs-message-greeting">Halo,</p><p>Gunakan kode berikut untuk menyelesaikan verifikasi akun SiZisNur Anda.</p>
      <div class="vs-code-panel"><span>KODE VERIFIKASI</span><strong>${escapeHtml(code)}</strong><button type="button" class="btn primary" data-vs-copy>Salin kode</button></div>
      <p class="vs-message-foot">Kode berlaku 5 menit. Jangan bagikan kode ini kepada orang lain.</p>`
    const host = createDialog('Kotak pesan · SiZisNur', content, {
      footer: 'Pesan demo ini tertutup otomatis dalam 20 detik.',
      autoDismissMs: EMAIL_DISPLAY_MS,
    })
    host?.querySelector?.('[data-vs-copy]')?.addEventListener('click', () => {
      copyCode(code).catch((error) => window.__SiZisNurBridge?.toast?.(error.message || String(error), 'error'))
    })
    return host
  }

  function showMagicLinkConfirmation({ token, onConfirm }) {
    const content = `<div class="vs-message-meta"><span class="vs-message-icon is-whatsapp">📞</span><div><b>SiZisNur · Konfirmasi Magic Link</b><small>Halaman konfirmasi WhatsApp</small></div></div>
      <p>Tautan berhasil dibuka. Peramban atau bot pratinjau hanya dapat memuat halaman ini.</p>
      <div class="alert light"><b>Belum diverifikasi.</b> Token tidak digunakan hanya karena halaman dibuka melalui GET.</div>
      <p>Tekan tombol berikut untuk mengirim permintaan konfirmasi menggunakan <b>POST</b>.</p>
      <div class="vs-code-panel vs-tap-panel"><span>KONFIRMASI PEMILIK NOMOR</span><button type="button" class="btn primary" data-vs-confirm>Konfirmasi</button></div>`
    const host = createDialog('Halaman Magic Link · SiZisNur', content, {
      footer: 'Token simulasi berlaku 5 menit dan hanya dapat dikonfirmasi satu kali.',
    })
    host?.querySelector?.('[data-vs-confirm]')?.addEventListener('click', (event) => {
      const button = event.currentTarget || event.target
      if (button) {
        button.disabled = true
        button.textContent = 'Mengonfirmasi…'
      }
      Promise.resolve(typeof onConfirm === 'function' ? onConfirm({ token, method: 'POST' }) : null)
        .then(() => close())
        .catch((error) => {
          if (button) {
            button.disabled = false
            button.textContent = 'Konfirmasi'
          }
          window.__SiZisNurBridge?.toast?.(error?.message || String(error), 'error')
        })
    })
    return host
  }

  function showWhatsAppMagicLinkMessage({ destination, inboxDestination, challengeId, purpose, recipientName, magicLink, token, onConfirm }) {
    const contact = escapeHtml(destination || '')
    const safeLink = escapeHtml(magicLink || '')
    const trackedOnConfirm = async (payload) => {
      const result = typeof onConfirm === 'function' ? await onConfirm(payload) : null
      window.__SIZISNUR_MESSAGE_CENTER?.markVerificationCompleted?.(challengeId)
      return result
    }
    window.__SIZISNUR_MESSAGE_CENTER?.recordVerificationMessage?.({
      channel: 'whatsapp', destination: inboxDestination || destination || '', challengeId: challengeId || '',
      purpose: purpose || 'Verifikasi kontak', recipientName: recipientName || '', magicLink: magicLink || '', token: token || '',
      createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(), onConfirm: trackedOnConfirm,
    })
    const content = `<div class="vs-message-meta"><span class="vs-message-icon is-whatsapp">📞</span><div><b>GOWA · WhatsApp SiZisNur</b><small>Magic Link · pesan simulasi</small></div></div>
      <p>Permintaan verifikasi SiZisNur untuk nomor WhatsApp <b>${contact}</b>.</p>
      <p>Gunakan tautan sekali pakai berikut untuk membuka halaman konfirmasi.</p>
      <div class="vs-code-panel"><span>TAUTAN VERIFIKASI</span><code class="vs-magic-link">${safeLink}</code><button type="button" class="btn primary" data-vs-open-link>Buka tautan verifikasi</button></div>
      <p class="vs-message-foot">Membuka tautan hanya menampilkan halaman. Verifikasi baru diproses setelah tombol Konfirmasi ditekan.</p>`
    const host = createDialog('WhatsApp · GOWA Magic Link', content, {
      footer: 'Simulasi lokal · Tidak ada pesan WhatsApp sungguhan yang dikirim.',
    })
    host?.querySelector?.('[data-vs-open-link]')?.addEventListener('click', () => {
      showMagicLinkConfirmation({ token, onConfirm: trackedOnConfirm })
    })
    return host
  }

  window.__SIZISNUR_VERIFICATION_SIMULATION = {
    showEmailMessage,
    showWhatsAppMagicLinkMessage,
    close,
    displayMs: EMAIL_DISPLAY_MS,
  }
})()
