/* Public SiZisNur website contact form.
 * Routes public messages into the existing supportTickets collection for Admin SiZisNur.
 * Browser-local prototype only: no backend or email delivery is implied.
 */
(function () {
  'use strict'

  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing')

  const FORM_SELECTOR = 'form[data-site-contact-form]'
  const TOPIC_KIND = {
    umum: 'help',
    kerja_sama: 'feedback',
    teknis: 'bug',
    saran: 'feedback',
    keamanan: 'security',
  }
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  function feedback(form, message, type = 'ok') {
    const host = form.querySelector('[data-site-contact-feedback]')
    if (!host) return
    host.innerHTML = `<div class="alert ${type === 'error' ? 'danger' : 'ok'}">${A.e(message)}</div>`
  }

  function submitPublicContact(event) {
    const form = event.target.closest?.(FORM_SELECTOR)
    if (!form) return
    event.preventDefault()

    try {
      const data = Object.fromEntries(new FormData(form).entries())
      // Quietly discard automated submissions that fill the off-screen honeypot.
      if (String(data.website || '').trim()) {
        form.reset?.()
        feedback(form, 'Terima kasih. Pesan Anda sudah diterima.', 'ok')
        return
      }

      const name = String(data.name || '').trim()
      const email = String(data.email || '').trim().toLowerCase()
      const organization = String(data.organization || '').trim()
      const phone = String(data.phone || '').trim()
      const topic = String(data.topic || 'umum')
      const subject = String(data.subject || '').trim()
      const message = String(data.message || '').trim()

      if (name.length < 2 || name.length > 100) throw new Error('Nama harus berisi 2–100 karakter.')
      if (email.length > 160 || !EMAIL_PATTERN.test(email)) throw new Error('Masukkan alamat email yang valid.')
      if (organization.length > 140) throw new Error('Nama organisasi maksimal 140 karakter.')
      if (phone && (!/^\+?[0-9][0-9\s().-]*$/.test(phone) || phone.replace(/\D/g, '').length < 9 || phone.replace(/\D/g, '').length > 15)) throw new Error('Nomor HP hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit).')
      if (!Object.prototype.hasOwnProperty.call(TOPIC_KIND, topic)) throw new Error('Pilih topik pesan yang tersedia.')
      if (subject.length < 4 || subject.length > 120) throw new Error('Subjek harus berisi 4–120 karakter.')
      if (message.length < 10 || message.length > 5000) throw new Error('Pesan harus berisi 10–5.000 karakter.')
      if (data.consent !== 'yes') throw new Error('Persetujuan penggunaan data kontak wajib dicentang.')

      const db = A.db
      db.supportTickets ||= []
      const createdAt = A.now()
      const ticketId = A.id('SP')
      const ticket = {
        id: ticketId,
        tenantId: null,
        userId: null,
        source: 'public_site',
        sourceLabel: 'Situs publik SiZisNur',
        createdByName: name,
        role: 'Pengunjung website',
        organization,
        contact: [email, phone].filter(Boolean).join(' · '),
        contactEmail: email,
        contactPhone: phone,
        kind: TOPIC_KIND[topic],
        topic,
        priority: topic === 'keamanan' ? 'high' : 'normal',
        subject,
        description: message,
        status: 'baru',
        createdAt,
        updatedAt: createdAt,
        lastMessageAt: createdAt,
        lastMessageBy: name,
        messages: [{
          id: A.id('SM'),
          senderId: null,
          senderName: name,
          senderRole: 'Pengunjung website',
          senderScope: 'public',
          body: message,
          createdAt,
        }],
      }
      db.supportTickets.push(ticket)
      A.persist()
      form.reset?.()
      feedback(form, `Pesan berhasil dicatat. Nomor tiket Anda: ${ticketId}. Admin SiZisNur dapat meninjaunya melalui Konsol Platform → Tiket Bantuan pada browser yang menyimpan data prototype ini.`, 'ok')
      A.toast?.(`Pesan kontak masuk ke tiket ${ticketId}`)
    } catch (error) {
      feedback(form, error?.message || 'Pesan belum dapat dikirim. Periksa kembali isian formulir.', 'error')
    }
  }

  document.addEventListener('submit', submitPublicContact)
  window.__SIZISNUR_SITE_CONTACT = { submitPublicContact }
})()
