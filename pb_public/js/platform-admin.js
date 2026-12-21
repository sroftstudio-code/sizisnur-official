/* SiZisNur Platform Admin — separate root actor and tenant control plane.
   All capabilities in this file are browser-local prototype behavior, not production authorization. */
(function () {
  'use strict'
  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing')

  let db = A.db
  const state = A.state
  const $ = (id) => document.getElementById(id)
  const esc = A.e
  const money = A.rup
  const date = (value) => value ? new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
  const ROOT_ID = 'PA-SIZISNUR-ROOT'
  const ROOT_ROLE = 'Admin SiZisNur'
  const ROOT_EMAIL = 'root@sizisnur.demo'
  const OPERATIONAL_PAGES = new Set([
    'maintenance', 'dashboard', 'account', 'my-zis', 'muzakki-services', 'pay-plan',
    'schedule', 'transactions', 'deposits', 'ledger', 'corrections', 'muzakki',
    'mustahik', 'allocation', 'distribution', 'reports', 'workbook', 'notifications',
    'public-intake-manager', 'audit', 'tenant', 'users', 'periods', 'settings',
    'amil-guide', 'prototype', 'help',
  ])

  db.platformAdmins ||= []
  db.platformAudit ||= []
  db.supportTickets ||= []
  db.platformSettings ||= {
    platformName: 'SiZisNur',
    supportEmail: 'support@sizisnur.demo',
    publicRegistrationOpen: true,
    maintenanceMode: false,
    maintenanceMessage: 'SiZisNur sedang menjalani pemeliharaan terjadwal. Silakan coba kembali nanti.',
    publicNotice: '',
    defaultTenantStatus: 'aktif',
    updatedAt: null,
    updatedBy: null,
  }
  if (!db.platformAdmins.some((item) => item.id === ROOT_ID)) {
    db.platformAdmins.push({
      id: ROOT_ID,
      name: 'Admin SiZisNur',
      role: ROOT_ROLE,
      email: ROOT_EMAIL,
      scope: 'platform',
      active: true,
      createdAt: '2026-11-14T00:00:00.000Z',
      note: 'Akun demonstrasi terpisah dari seluruh pengguna lembaga.',
    })
    A.persist()
  }
  db.tenants.forEach((tenant) => { tenant.status ||= 'aktif' })

  const baseRender = A.render
  const rootUser = () => A.user()?.scope === 'platform' && A.user()?.role === ROOT_ROLE ? A.user() : null
  const tenantName = (tenantId) => db.tenants.find((item) => item.id === tenantId)?.name || 'Lembaga tidak ditemukan'
  const fmt = (value) => Number(value || 0).toLocaleString('id-ID')
  const badge = (value) => A.tag(value || '—')
  const rootSetting = () => db.platformSettings
  function refreshDatabaseReference() {
    db = A.db
    db.platformAdmins ||= []
    db.platformAudit ||= []
    db.supportTickets ||= []
    db.platformSettings ||= { platformName: 'SiZisNur', supportEmail: 'support@sizisnur.demo', publicRegistrationOpen: true, maintenanceMode: false, maintenanceMessage: 'Sistem sedang dalam pemeliharaan.', publicNotice: '', defaultTenantStatus: 'aktif', updatedAt: null, updatedBy: null }
  }
  A.onDatabaseReplace(refreshDatabaseReference)

  function writeRootAudit(type, detail) {
    const actor = rootUser()
    db.platformAudit.unshift({
      id: A.id('PAU'),
      at: A.now(),
      actorId: actor?.id || ROOT_ID,
      actorName: actor?.name || 'Admin SiZisNur',
      type,
      detail,
    })
    A.persist()
  }

  function tenantMetrics(tenantId) {
    const users = db.users.filter((user) => user.tenantId === tenantId)
    const transactions = db.transactions.filter((item) => item.tenantId === tenantId)
    return {
      users: users.length,
      admins: users.filter((user) => user.role === 'Admin').length,
      transactions: transactions.length,
      pending: transactions.filter((item) => ['pending', 'paid', 'disetor'].includes(item.status)).length,
      verified: transactions.filter((item) => item.status === 'terverifikasi').length,
    }
  }

  function platformOverview() {
    const totalTenants = db.tenants.length
    const activeTenants = db.tenants.filter((item) => item.status === 'aktif').length
    const pendingApplications = db.applications.filter((item) => item.status === 'menunggu').length
    const tenantUsers = db.users.length
    const txCount = db.transactions.length
    const ticketCounts = supportTicketCounts()
    const recent = db.platformAudit.slice(0, 6)
    return `${A.boxhead('Ringkasan Platform', 'Ruang kendali global SiZisNur. Kelola lembaga, akses lembaga, pengajuan lembaga, dan konfigurasi platform tanpa masuk ke data operasional masing-masing lembaga.')}
      <div class="alert light"><b>Lingkup root:</b> Admin SiZisNur mengelola metadata dan status lembaga serta pengaturan platform. Transaksi, tarif zakat, mustahik, dan kas tetap menjadi tanggung jawab Admin serta petugas lembaga masing-masing.</div>
      <div class="cards root-metrics">
        ${A.stat('Lembaga terdaftar', fmt(totalTenants), `${fmt(activeTenants)} aktif`, '▦')}
        ${A.stat('Pengajuan menunggu', fmt(pendingApplications), 'Perlu keputusan platform', '◷')}
        ${A.stat('Akun lembaga', fmt(tenantUsers), 'Tidak termasuk akun root', '♙')}
        ${A.stat('Transaksi tercatat', fmt(txCount), 'Agregat lintas lembaga', '▤')}
      </div>
      <div class="two-col root-overview-grid">
        <section class="card"><div class="card-top"><h3>Lembaga terbaru</h3><button class="btn sm" type="button" data-root-tab="tenants">Semua lembaga</button></div>
          ${A.table(['Lembaga','Status','Pengguna','Transaksi'], db.tenants.slice().reverse().slice(0, 6).map((tenant) => { const m = tenantMetrics(tenant.id); return [`<b>${esc(tenant.name)}</b><div class="tiny mono">ID: ${esc(tenant.publicCode || tenant.id)}</div><div class="tiny">Ref. internal: ${esc(tenant.id)}</div>`, badge(tenant.status), fmt(m.users), fmt(m.transactions)] }))}
        </section>
        <section class="card"><div class="card-top"><h3>Aktivitas root terbaru</h3><button class="btn sm" type="button" data-root-tab="audit">Buka audit</button></div>
          ${recent.length ? `<div class="mini-list">${recent.map((item) => `<div class="mini-item root-audit-item"><span><b>${esc(item.type)}</b><small>${esc(item.detail)}</small></span><small>${date(item.at)}</small></div>`).join('')}</div>` : '<div class="empty">Belum ada aktivitas platform.</div>'}
        </section>
      </div>
      <section class="card"><div class="card-top"><h3>Kontrol cepat</h3><span class="caption">Pengelolaan tingkat platform</span></div><div class="root-quick-actions">
        <button class="btn primary" type="button" data-root-action="tenant-create">＋ Daftarkan lembaga</button>
        <button class="btn" type="button" data-root-tab="applications">Tinjau pengajuan lembaga</button>
        <button class="btn" type="button" data-root-tab="support">Tiket Bantuan (${fmt(ticketCounts.awaitingRoot)})</button>
        <button class="btn" type="button" data-root-tab="settings">Pengaturan sistem</button>
      </div></section>`
  }

  function platformTenants() {
    const rows = db.tenants.map((tenant) => {
      const metrics = tenantMetrics(tenant.id)
      return [
        `<b>${esc(tenant.name)}</b><div class="tiny mono">ID: ${esc(tenant.publicCode || tenant.id)}</div><div class="tiny">Ref. internal: ${esc(tenant.id)}</div><small>${esc(tenant.email || 'Email belum diatur')}</small>`,
        badge(tenant.status),
        badge(tenant.publicPortalEnabled !== false ? 'Tampil publik' : 'Privat'),
        `${fmt(metrics.admins)} Admin / ${fmt(metrics.users)} akun`,
        `${fmt(metrics.transactions)} transaksi`,
        `<div class="actions"><button class="btn sm" type="button" data-root-action="tenant-detail" data-id="${esc(tenant.id)}">Detail</button><button class="btn sm" type="button" data-root-action="tenant-toggle" data-id="${esc(tenant.id)}">${tenant.status === 'aktif' ? 'Tangguhkan' : 'Aktifkan'}</button></div>`,
      ]
    })
    return `${A.boxhead('Lembaga Terdaftar', 'Lihat seluruh lembaga yang menggunakan SiZisNur dan kendalikan status aksesnya.', '<button class="btn primary" type="button" data-root-action="tenant-create">＋ Tambah lembaga</button>')}
      <div class="alert warn">Menangguhkan lembaga akan memblokir sesi pengguna lembaga pada prototype ini. Data operasionalnya tidak dihapus.</div>
      <section class="card">${A.table(['Nama lembaga','Status','Portal publik','Pengguna','Transaksi','Aksi'], rows, 'Belum ada lembaga.')}</section>`
  }

  function tenantDetail(tenantId) {
    const tenant = db.tenants.find((item) => item.id === tenantId)
    if (!tenant) return `${A.boxhead('Detail Lembaga', 'Lembaga tidak ditemukan.')}`
    const metrics = tenantMetrics(tenantId)
    const admins = db.users.filter((user) => user.tenantId === tenantId && user.role === 'Admin')
    const members = db.users.filter((user) => user.tenantId === tenantId)
    return `${A.boxhead('Detail Lembaga', `${esc(tenant.name)} · ${esc(tenant.publicCode || tenant.id)}`,  '<button class="btn sm" type="button" data-root-tab="tenants">← Kembali ke daftar</button>')}
      <div class="cards root-metrics">${A.stat('Akun pengguna', fmt(metrics.users), `${fmt(metrics.admins)} Admin lembaga`, '♙')}${A.stat('Transaksi', fmt(metrics.transactions), `${fmt(metrics.pending)} belum final`, '▤')}${A.stat('Terverifikasi', fmt(metrics.verified), 'Agregat transaksi', '✓')}${A.stat('Status lembaga', tenant.status, 'Kontrol akses lembaga', '◉')}</div>
      <div class="two-col">
        <section class="card"><h3>Profil lembaga</h3><form data-root-form="tenant-save" data-id="${esc(tenant.id)}"><div class="grid-form">
          ${A.fld('Nama lembaga','name',tenant.name,'text','required')}${A.fld('Email lembaga','email',tenant.email || '','email')}
          ${A.fld('Nomor telepon','phone',tenant.phone || '','tel')}${A.fld('Wilayah / daerah','daerah',tenant.daerah || '','text')}
          ${A.fld('Kelurahan / Desa','kelurahan',tenant.kelurahan || '','text')}${A.fld('Kecamatan','kecamatan',tenant.kecamatan || '','text')}
          ${A.fld('Kota / Kabupaten','city',tenant.city || '','text')}${A.fld('Provinsi','province',tenant.province || '','text')}
          ${A.fld('URL logo lembaga','logoUrl',tenant.logoUrl || '','url','placeholder="https://contoh.id/logo-lembaga.png"')}
          ${A.textarea('Alamat','address',tenant.address || '')}
          <label class="check full"><input type="checkbox" name="publicPortalEnabled" value="yes" ${tenant.publicPortalEnabled !== false ? 'checked' : ''}> Tampilkan lembaga pada Portal Publik dan izinkan ringkasan transparansi agregat</label>
        </div><div class="form-actions"><button class="btn primary" type="submit">Simpan profil lembaga</button></div></form>
          <div class="mini-list"><div class="mini-item"><span>ID unik lembaga</span><b class="mono">${esc(tenant.publicCode || tenant.id)}</b></div><div class="mini-item"><span>Status</span>${badge(tenant.status)}</div><div class="mini-item"><span>Jumlah pengguna</span><b>${fmt(metrics.users)}</b></div><div class="mini-item"><span>Admin lembaga</span><b>${fmt(metrics.admins)}</b></div></div>
        </section>
        <section class="card"><h3>Akun Admin lembaga</h3>${admins.length ? A.table(['Nama','Email','Status'], admins.map((user) => [A.identityPeekMarkup(user,A.displayName(user)),esc(user.email),badge(user.active?'aktif':'nonaktif')])) : '<div class="empty">Belum ada Admin lembaga.</div>'}<div class="alert light">Admin lembaga mengelola tarif, periode, akun panitia, dan operasional lembaganya. Admin SiZisNur tidak mengubah keputusan zakat maupun data transaksi.</div></section>
      </div>
      <section class="card"><h3>Ringkasan pengguna lembaga</h3>${A.table(['Nama','Peran','Email','Status'], members.map((user) => [A.identityPeekMarkup(user,A.displayName(user)),badge(user.role),esc(user.email),badge(user.active?'aktif':'nonaktif')]))}</section>`
  }

  function platformApplications() {
    const applications = db.applications.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    return `${A.boxhead('Pengajuan Lembaga', 'Periksa pengajuan lembaga dan putuskan apakah lembaga dapat diaktifkan.', '<button class="btn primary" type="button" data-root-action="tenant-create">＋ Tambah lembaga langsung</button>')}
      <section class="card">${A.table(['Lembaga','Pemohon','Kontak','Tanggal','Status','Aksi'], applications.map((item) => [
        `<b>${esc(item.name)}</b><div class="tiny mono">${esc(item.id)}</div>`, esc(item.contact || '—'), esc(item.email || '—'), esc(item.createdAt || '—'), badge(item.status),
        item.status === 'menunggu' ? `<button class="btn sm primary" type="button" data-root-action="application-review" data-id="${esc(item.id)}">Tinjau</button>` : esc(item.note || '—'),
      ]), 'Belum ada pengajuan.')}</section>
      <div class="alert light">Persetujuan hanya membuat lembaga dan akun Admin awal demo. Validasi legal lembaga, verifikasi rekening, perjanjian layanan, serta aktivasi produksi tetap memerlukan proses di luar prototype.</div>`
  }

  function platformUsers() {
    const rows = db.users.map((user) => [
      `${A.identityPeekMarkup(user,A.displayName(user))}<div class="tiny mono">${esc(user.id)}</div>`, esc(tenantName(user.tenantId)), badge(user.role), esc(user.email || '—'), badge(user.active ? 'aktif' : 'nonaktif'),
      `<button class="btn sm" type="button" data-root-action="user-toggle" data-id="${esc(user.id)}">${user.active ? 'Nonaktifkan' : 'Aktifkan'}</button>`,
    ])
    return `${A.boxhead('Akun Pengguna Lembaga', 'Pantau akun di seluruh lembaga. Akun root dipisahkan dan tidak tercampur dalam daftar pengguna lembaga.')}
      <div class="alert warn">Aksi nonaktifkan akun hanya mengubah status login demo. Tidak menghapus histori aktivitas atau data transaksi.</div>
      <section class="card">${A.table(['Pengguna','Lembaga','Peran','Email','Status','Aksi'], rows, 'Belum ada akun lembaga.')}</section>
      <section class="card"><h3>Akun root terpisah</h3>${A.table(['Nama','Email','Lingkup','Status'], db.platformAdmins.map((user) => [A.identityPeekMarkup(user,user.name),esc(user.email),badge('platform / root'),badge(user.active?'aktif':'nonaktif')]))}</section>`
  }

  function platformSettings() {
    const settings = rootSetting()
    return `${A.boxhead('Pengaturan Sistem Root', 'Konfigurasi global berlaku lintas lembaga. Tarif zakat dan pengaturan keagamaan tetap diatur oleh Admin masing-masing lembaga.')}
      <div class="alert light">Mode pemeliharaan menampilkan halaman khusus pada ruang operasional Panitia dan Muzakki yang sudah terhubung ke Lembaga. Halaman publik dan konsol Admin SiZisNur tetap dapat diakses.</div>
      <section class="card"><form data-root-form="settings-save"><div class="grid-form">
        ${A.fld('Nama platform','platformName',settings.platformName,'text','required')}
        ${A.fld('Email dukungan','supportEmail',settings.supportEmail,'email')}
        ${A.sel('Status pendaftaran lembaga','publicRegistrationOpen',[['true','Terbuka'],['false','Ditutup']],String(settings.publicRegistrationOpen))}
        ${A.sel('Mode pemeliharaan','maintenanceMode',[['false','Normal'],['true','Pemeliharaan aktif']],String(settings.maintenanceMode))}
        ${A.sel('Status lembaga baru setelah disetujui','defaultTenantStatus',[['aktif','Aktif'],['ditangguhkan','Ditangguhkan']],settings.defaultTenantStatus)}
        ${A.textarea('Pesan pemeliharaan','maintenanceMessage',settings.maintenanceMessage)}
        ${A.textarea('Pengumuman global (opsional)','publicNotice',settings.publicNotice || '')}
      </div><div class="form-actions"><button type="submit" class="btn primary">Simpan pengaturan root</button></div></form></section>
      <section class="card"><h3>Konfigurasi yang sedang berlaku</h3><div class="mini-list">
        <div class="mini-item"><span>Pendaftaran lembaga</span>${badge(settings.publicRegistrationOpen ? 'terbuka' : 'ditutup')}</div>
        <div class="mini-item"><span>Mode sistem</span>${badge(settings.maintenanceMode ? 'pemeliharaan' : 'normal')}</div>
        <div class="mini-item"><span>Diubah terakhir</span><b>${date(settings.updatedAt)}</b></div>
        <div class="mini-item"><span>Diubah oleh</span><b>${esc(settings.updatedBy || 'Belum pernah diubah')}</b></div>
      </div></section>`
  }

  function rootAccount() {
    return `${A.boxhead('Akun Admin SiZisNur', 'Akun platform berdiri sendiri dan tidak terikat pada lembaga tertentu.')}
      ${window.__SIZISNUR_AUTH?.accountSettingsMarkup?.() || '<div class="alert warn">Modul keamanan akun belum siap. Muat ulang halaman aplikasi.</div>'}
      <section class="card"><h3>Pemisahan kewenangan</h3><div class="mini-list"><div class="mini-item"><span>ID akun</span><b class="mono">${esc(rootUser()?.id || '—')}</b></div><div class="mini-item"><span>Role</span>${badge(ROOT_ROLE)}</div><div class="mini-item"><span>Lingkup</span>${badge('Global / platform')}</div><div class="mini-item"><span>Lembaga terkait</span><b>Tidak ada</b></div></div><div class="alert warn">Akun root demo terpisah dari akun lembaga. Seluruh verifikasi dan pemulihan di sini tetap simulasi browser.</div></section>`
  }

  function platformAudit() {
    return `${A.boxhead('Audit Aktivitas Platform', 'Mencatat perubahan yang dilakukan melalui konsol Admin SiZisNur. Audit root dipisahkan dari audit operasional lembaga.')}
      <section class="card">${A.table(['Waktu','Aktor','Aktivitas','Rincian'], db.platformAudit.map((item) => [date(item.at),A.identityPeekUser(item.actorId,item.actorName),badge(item.type),esc(item.detail)]), 'Belum ada aktivitas root.')}</section>`
  }

  const SUPPORT_STATUS_LABELS = {
    baru: 'Baru',
    diproses: 'Sedang ditangani',
    menunggu_tenant: 'Menunggu jawaban Lembaga',
    menunggu_pelapor: 'Menunggu balasan pelapor',
    menunggu_admin: 'Menunggu Admin SiZisNur',
    selesai: 'Selesai',
  }
  const SUPPORT_KIND_LABELS = {
    help: 'Bantuan penggunaan',
    bug: 'Laporan bug',
    feedback: 'Saran perbaikan',
    security: 'Dugaan masalah keamanan',
  }
  function supportTicketStatus(status) {
    return SUPPORT_STATUS_LABELS[status] || status || 'Baru'
  }
  function supportTicketMessages(ticket) {
    if (Array.isArray(ticket.messages) && ticket.messages.length) return ticket.messages
    // Backward compatibility for tickets created before the conversation thread existed.
    return [{
      id: `LEGACY-${ticket.id}`,
      senderId: ticket.userId || null,
      senderName: ticket.createdByName || (() => { const requester = db.users.find((item) => item.id === ticket.userId && item.tenantId === ticket.tenantId); return requester ? A.displayName(requester) : 'Pelapor' })(),
      senderRole: ticket.role || 'Pengguna lembaga',
      senderScope: 'tenant',
      body: ticket.description || '',
      createdAt: ticket.createdAt,
    }]
  }
  function supportTicketCounts() {
    const tickets = db.supportTickets || []
    return {
      total: tickets.length,
      new: tickets.filter((ticket) => (ticket.status || 'baru') === 'baru').length,
      awaitingRoot: tickets.filter((ticket) => ['baru', 'menunggu_admin'].includes(ticket.status || 'baru')).length,
      inProgress: tickets.filter((ticket) => ticket.status === 'diproses').length,
      waitingTenant: tickets.filter((ticket) => ['menunggu_tenant', 'menunggu_pelapor'].includes(ticket.status)).length,
      resolved: tickets.filter((ticket) => ticket.status === 'selesai').length,
    }
  }
  function platformSupportTickets() {
    const tickets = (db.supportTickets || []).slice().sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
    const counts = supportTicketCounts()
    const filter = state.platformTicketFilter || 'all'
    const filters = [
      ['all', 'Semua'], ['awaiting_root', 'Perlu ditangani'], ['diproses', 'Sedang ditangani'],
      ['menunggu_tenant', 'Menunggu respons'], ['selesai', 'Selesai'],
    ]
    const matches = (ticket) => {
      const status = ticket.status || 'baru'
      if (filter === 'awaiting_root') return ['baru', 'menunggu_admin'].includes(status)
      if (filter === 'all') return true
      if (filter === 'menunggu_tenant') return ['menunggu_tenant', 'menunggu_pelapor'].includes(status)
      return status === filter
    }
    const rows = tickets.filter(matches).map((ticket) => {
      const tenant = db.tenants.find((item) => item.id === ticket.tenantId)
      const requester = db.users.find((item) => item.id === ticket.userId && item.tenantId === ticket.tenantId)
      const lastMessage = supportTicketMessages(ticket).slice(-1)[0]
      const status = ticket.status || 'baru'
      const priority = ticket.priority === 'urgent' ? 'Mendesak' : ticket.priority === 'high' ? 'Tinggi' : 'Normal'
      const publicSource = ticket.source === 'public_site'
      const originName = publicSource ? 'Situs publik SiZisNur' : (tenant?.name || 'Lembaga tidak ditemukan')
      const originDetail = publicSource ? (ticket.organization || 'Kontak umum') : (ticket.tenantId || '—')
      return [
        `<b>${esc(ticket.subject || 'Tiket bantuan')}</b><div class="tiny mono">${esc(ticket.id)}</div><div class="tiny">${esc(SUPPORT_KIND_LABELS[ticket.kind] || ticket.kind || 'Bantuan')}</div>`,
        `<b>${esc(originName)}</b><div class="tiny">${esc(originDetail)}</div>`,
        `${esc((requester ? A.displayName(requester) : ticket.createdByName || 'Pelapor'))}<div class="tiny">${esc(ticket.role || requester?.role || 'Pengguna')}</div>`,
        badge(priority),
        `<span class="ticket-status-text ${status === 'selesai' ? 'is-done' : ['baru','menunggu_admin'].includes(status) ? 'is-pending' : ''}">${esc(supportTicketStatus(status))}</span>`,
        date(lastMessage?.createdAt || ticket.updatedAt || ticket.createdAt),
        `<button type="button" class="btn sm primary" data-root-action="ticket-detail" data-id="${esc(ticket.id)}">Buka tiket</button>`,
      ]
    })
    return `${A.boxhead('Tiket Bantuan & Feedback', 'Kotak masuk lintas Lembaga untuk laporan bantuan, bug, saran, dan dugaan masalah keamanan. Balasan disimpan dalam satu percakapan dan ditujukan ke Lembaga asal tiket.')}
      <div class="alert light"><b>Alur tiket:</b> Kotak masuk ini menerima laporan pengguna Lembaga dan formulir Kontak situs publik. Tiket publik menampilkan email/nomor kontak pengirim; tiket Lembaga tetap terikat pada tenant asalnya. Semua percakapan disimpan pada koleksi supportTickets yang sama.</div>
      <div class="cards root-ticket-metrics">
        ${A.stat('Total tiket', fmt(counts.total), 'Semua Lembaga')}
        ${A.stat('Perlu ditangani', fmt(counts.awaitingRoot), 'Baru / menunggu Admin')}
        ${A.stat('Sedang ditangani', fmt(counts.inProgress), 'Dalam proses root')}
        ${A.stat('Menunggu respons', fmt(counts.waitingTenant), 'Lembaga atau pelapor publik')}
        ${A.stat('Selesai', fmt(counts.resolved), 'Tiket ditutup')}
      </div>
      <section class="card">
        <div class="card-top"><div><h3>Daftar tiket</h3><p class="caption">Terbaru ditampilkan di urutan teratas. Pilih tiket untuk membaca percakapan dan mengirim jawaban.</p></div><span class="tag info">${fmt(tickets.length)} tiket</span></div>
        <div class="root-ticket-filters">${filters.map(([key,label]) => `<button type="button" class="btn sm ${filter === key ? 'primary' : ''}" data-root-ticket-filter="${key}">${label}${key === 'awaiting_root' ? ` (${fmt(counts.awaitingRoot)})` : ''}</button>`).join('')}</div>
        ${A.table(['Tiket','Asal / Lembaga','Pelapor','Prioritas','Status','Aktivitas terakhir','Aksi'], rows, 'Belum ada tiket pada filter ini.')}
      </section>
      <div class="alert light">Catatan prototype: kotak masuk ini membaca database browser lokal yang sama. Agar Admin SiZisNur dapat menerima tiket dan membalasnya dari perangkat berbeda, tahap produksi memerlukan API tiket, otorisasi root/tenant di server, notifikasi, dan penyimpanan percakapan di backend.</div>`
  }
  function openSupportTicket(ticketId) {
    const ticket = db.supportTickets.find((item) => item.id === ticketId)
    if (!ticket) throw new Error('Tiket bantuan tidak ditemukan.')
    const tenant = db.tenants.find((item) => item.id === ticket.tenantId)
    const requester = db.users.find((item) => item.id === ticket.userId && item.tenantId === ticket.tenantId)
    const messages = supportTicketMessages(ticket)
    const publicSource = ticket.source === 'public_site'
    const originName = publicSource ? 'Situs publik SiZisNur' : (tenant?.name || ticket.tenantId || '—')
    const originId = publicSource ? (ticket.organization || 'Form kontak umum') : (ticket.tenantId || '—')
    const contactEmail = String(ticket.contactEmail || '')
    const contactPhone = String(ticket.contactPhone || '')
    const emailAction = contactEmail ? `<a class="btn sm" href="mailto:${encodeURIComponent(contactEmail)}?subject=${encodeURIComponent('Tindak lanjut ' + (ticket.id || 'kontak SiZisNur'))}">Balas via email</a>` : ''
    const thread = messages.map((message) => { const sender = message.senderScope === 'tenant' ? db.users.find((item) => item.id === message.senderId && item.tenantId === ticket.tenantId) : null; const senderName = sender ? A.displayName(sender) : (message.senderName || 'Pengguna'); return `<article class="ticket-message ${message.senderScope === 'platform' ? 'is-platform' : 'is-tenant'}">
      <div class="ticket-message-head"><b>${esc(senderName)}</b><span>${esc(message.senderRole || 'Pengguna')} · ${date(message.createdAt)}</span></div>
      <p>${esc(message.body || '').replace(/\n/g, '<br>')}</p>
    </article>` }) .join('')
    const defaultStatus = publicSource
      ? (ticket.status === 'selesai' ? 'diproses' : ticket.status === 'menunggu_pelapor' ? 'menunggu_pelapor' : 'diproses')
      : (ticket.status === 'selesai' ? 'menunggu_tenant' : ticket.status === 'menunggu_tenant' ? 'menunggu_tenant' : 'diproses')
    const statusOptions = publicSource
      ? [['diproses', 'Sedang ditangani'], ['menunggu_pelapor', 'Menunggu balasan pelapor'], ['selesai', 'Tandai selesai']]
      : [['diproses', 'Sedang ditangani'], ['menunggu_tenant', 'Menunggu jawaban Lembaga'], ['selesai', 'Tandai selesai']]
    const contactSummary = publicSource
      ? `<div class="alert light"><b>Kontak pelapor:</b> ${contactEmail ? `<a href="mailto:${encodeURIComponent(contactEmail)}">${esc(contactEmail)}</a>` : 'Email tidak tersedia'}${contactPhone ? ` · ${esc(contactPhone)}` : ''}${ticket.organization ? `<br><b>Organisasi:</b> ${esc(ticket.organization)}` : ''}<div class="actions" style="margin-top:10px">${emailAction}</div><small>Balasan dalam prototype tersimpan lokal; tautan email membuka aplikasi email perangkat untuk pengiriman eksternal.</small></div>`
      : ''
    A.modal(`Tiket ${ticket.id} · ${ticket.subject || 'Bantuan'}`, `
      <div class="ticket-detail-meta">
        <div><span>${publicSource ? 'Asal' : 'Lembaga'}</span><b>${esc(originName)}</b><small>${esc(originId)}</small></div>
        <div><span>Pelapor</span><b>${esc((requester ? A.displayName(requester) : ticket.createdByName || 'Pelapor'))}</b><small>${esc(ticket.role || requester?.role || 'Pengguna lembaga')}</small></div>
        <div><span>Jenis / prioritas</span><b>${esc(SUPPORT_KIND_LABELS[ticket.kind] || ticket.kind || 'Bantuan')} · ${esc(ticket.priority || 'normal')}</b><small>${publicSource ? 'Kontak pengirim tercantum di bawah' : `Kontak: ${esc(ticket.contact || 'Tidak dicantumkan')}`}</small></div>
        <div><span>Status sekarang</span><b>${esc(supportTicketStatus(ticket.status || 'baru'))}</b><small>Dibuat ${esc(date(ticket.createdAt))}</small></div>
      </div>
      ${contactSummary}
      <section class="ticket-thread">${thread}</section>
      <form data-root-form="ticket-reply" data-id="${esc(ticket.id)}">
        <div class="grid-form">${A.sel('Status setelah jawaban', 'status', statusOptions, defaultStatus)}${A.sel('Prioritas tiket', 'priority', [['normal','Normal'],['high','Tinggi'],['urgent','Mendesak']], ticket.priority || 'normal')}</div>
        ${A.textarea(publicSource ? 'Catatan balasan Admin SiZisNur' : 'Jawaban Admin SiZisNur kepada Lembaga', 'message', '')}
        <div class="alert light">${publicSource ? 'Catatan balasan disimpan pada riwayat lokal prototype. Untuk menghubungi pengirim, gunakan alamat email di atas.' : 'Jawaban ini akan tercatat pada riwayat tiket dan terlihat oleh pengguna yang mengajukan tiket serta Admin Lembaga terkait.'}</div>
        <div class="form-actions"><button type="submit" class="btn primary">Kirim jawaban & perbarui tiket</button></div>
      </form>`, true)
  }

  function rootContent() {
    const tab = state.platformTab || 'overview'
    if (tab === 'prototype-settings') {
      const prototypeSettings = window.__SIZISNUR_PROTOTYPE_SETTINGS
      return prototypeSettings?.renderSettings
        ? prototypeSettings.renderSettings()
        : '<section class="card"><h2>Pengaturan Prototype</h2><p>Modul pengaturan belum siap. Muat ulang halaman.</p></section>'
    }
    if (tab === 'tenants') return state.selectedPlatformTenant ? tenantDetail(state.selectedPlatformTenant) : platformTenants()
    if (tab === 'support') return platformSupportTickets()
    if (tab === 'applications') return platformApplications()
    if (tab === 'users') return platformUsers()
    if (tab === 'settings') return platformSettings()
    if (tab === 'account') return rootAccount()
    if (tab === 'audit') return platformAudit()
    return platformOverview()
  }

  function renderRoot() {
    refreshDatabaseReference()
    const root = $('app')
    if (!root) return
    document.body.classList.toggle('dark', window.localStorage.getItem('sizisnur_theme') === 'dark')
    const tabs = [
      ['overview','Ringkasan','◫'], ['tenants','Lembaga terdaftar','▦'], ['applications','Pengajuan lembaga','◷'],
      ['users','Akun pengguna lembaga','♙'], ['support','Tiket Bantuan','✉'], ['settings','Pengaturan sistem','⚙'], ['audit','Audit platform','⊙'], ['account','Akun root','◎'],
      ['prototype-settings','Pengaturan Prototype','◇'],
    ]
    const counts = db.applications.filter((item) => item.status === 'menunggu').length
    const supportCount = supportTicketCounts().awaitingRoot
    root.innerHTML = `<div class="root-shell"><aside class="root-side"><div class="root-brand"><img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><div><b>SiZisNur</b><small>Platform Control Plane</small></div></div><div class="root-side-label">ADMINISTRASI GLOBAL</div><nav class="root-nav">${tabs.map(([key,label,icon]) => `<button type="button" class="root-nav-btn ${state.platformTab === key ? 'active' : ''}" data-root-tab="${key}"><span>${icon}</span>${label}${key === 'applications' && counts ? `<i>${counts}</i>` : ''}${key === 'support' && supportCount ? `<i>${supportCount}</i>` : ''}</button>`).join('')}</nav><div class="root-side-foot"><span class="status-dot"></span> Root scope · browser demo<br>Terpisah dari lembaga<br><small>© SiZisNur</small></div></aside><section class="root-workspace"><header class="root-topbar"><div><span class="root-eyebrow">KONSOL PLATFORM / ROOT</span><h1>${esc(tabs.find(([key]) => key === (state.platformTab || 'overview'))?.[1] || 'Ringkasan')}</h1></div><div class="root-top-actions"><span class="root-user-pill"><b>${esc(rootUser()?.name || 'Admin SiZisNur')}</b><small>${ROOT_ROLE}</small></span><button type="button" class="btn sm" data-root-action="theme">◐ Tema</button><button type="button" class="btn sm danger" data-root-action="logout">Keluar</button></div></header><main class="root-content">${rootContent()}</main><footer class="root-footer">SIMULASI LOKAL — data platform tersimpan pada browser ini. Belum ada autentikasi backend atau kontrol akses server.</footer></section></div><div id="modal-root"></div>`
    if (state.modal) {
      const modalRoot = $('modal-root')
      if (modalRoot) { modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal-bg"><section role="dialog" aria-modal="true" class="modal ${state.modal.large ? 'large' : ''}"><div class="modal-head"><h3>${esc(state.modal.title)}</h3><button type="button" class="close" data-action="close-modal">×</button></div>${state.modal.body}</section></div>`; A.restoreModalDrafts?.(modalRoot) }
    }
  }

  function renderTenantBlocked(tenant, message) {
    const root = $('app')
    if (!root) return
    root.innerHTML = `<div class="tenant-access-block"><section class="card"><img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><span class="tag warn">AKSES LEMBAGA DIBATASI</span><h1>${esc(tenant?.name || 'Lembaga')}</h1><p>${esc(message)}</p><p>Status lembaga: <b>${esc(tenant?.status || 'tidak tersedia')}</b></p><button type="button" class="btn primary" data-action="logout">Keluar dari akun</button></section></div><div id="modal-root"></div>`
  }

  let maintenanceReturnPage = null

  function renderMaintenancePage(tenant, message) {
    const root = $('app')
    if (!root) return
    const tenantLabel = tenant?.name ? `<span>${esc(tenant.name)}</span>` : ''
    document.body.classList.toggle('dark', window.localStorage.getItem('sizisnur_theme') === 'dark')
    root.innerHTML = `<div class="sn-maintenance-page">
      <header class="sn-maintenance-header">
        <a class="sn-maintenance-brand" href="/" aria-label="SiZisNur">
          <img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur">
          <span><b>SiZis<span>Nur</span></b><small>Sistem Informasi Zakat, Infak &amp; Sedekah</small></span>
        </a>
        <span class="sn-maintenance-status"><i aria-hidden="true"></i> PEMELIHARAAN AKTIF</span>
      </header>
      <main class="sn-maintenance-main">
        <section class="sn-maintenance-copy" aria-labelledby="sn-maintenance-title">
          <span class="sn-maintenance-eyebrow">LAYANAN OPERASIONAL SEMENTARA JEDA</span>
          <h1 id="sn-maintenance-title">Kami sedang merawat <span>layanan SiZisNur.</span></h1>
          <p class="sn-maintenance-description">Akses operasional untuk Panitia dan Muzakki sedang dijeda sementara karena platform berada dalam mode pemeliharaan. Kami akan membuka kembali layanan setelah proses pemeliharaan selesai.</p>
          <div class="sn-maintenance-message">
            <span class="sn-maintenance-message-icon" aria-hidden="true">✦</span>
            <div><strong>PESAN DARI ADMIN SIZISNUR</strong><p>${esc(message || 'Layanan operasional SiZisNur sedang dalam pemeliharaan. Silakan periksa kembali nanti.')}</p></div>
          </div>
          ${tenantLabel ? `<div class="sn-maintenance-points"><span>Konteks lembaga: ${tenantLabel}</span><span>Data operasional tidak dihapus oleh halaman ini</span></div>` : `<div class="sn-maintenance-points"><span>Layanan Panitia</span><span>Layanan Muzakki</span></div>`}
          <div class="sn-maintenance-actions">
            <button type="button" class="sn-maintenance-button" data-maintenance-action="reload">Periksa kembali <span aria-hidden="true">↻</span></button>
            <button type="button" class="sn-maintenance-button secondary" data-action="logout">Keluar dari akun</button>
          </div>
          <p class="sn-maintenance-note">Status pemeliharaan dikelola secara terpusat oleh Admin SiZisNur. Halaman publik dan konsol Admin SiZisNur tidak termasuk area operasional yang dijeda.</p>
        </section>
        <div class="sn-maintenance-art" aria-hidden="true">
          <div class="sn-maintenance-art-glow"></div>
          <div class="sn-maintenance-orbit a"></div><div class="sn-maintenance-orbit b"></div><div class="sn-maintenance-orbit c"></div>
          <div class="sn-maintenance-emblem"><img src="assets/sizisnur-logo-mark.png" alt=""><strong>SiZis<span>Nur</span></strong><small>AMANAH · TERTATA · TERBUKA</small></div>
          <span class="sn-maintenance-spark a">✦</span><span class="sn-maintenance-spark b">✧</span>
          <span class="sn-maintenance-tool">⚙</span>
          <div class="sn-maintenance-art-caption"><i></i> Menjaga layanan tetap tertata</div>
        </div>
      </main>
      <footer class="sn-maintenance-footer"><span>© 2026 SiZisNur · Prototype dalam pengembangan</span><strong>Belum menerima ZIS atau transaksi nyata.</strong></footer>
    </div>`
  }

  A.set('render', () => {
    refreshDatabaseReference()
    // Block the legacy public approval screen even if someone sets the old route manually.
    if (!rootUser() && state.page === 'platform') { state.page = 'public'; state.modal = null }
    if (rootUser()) {
      state.page = 'platform-admin'
      state.platformTab ||= 'overview'
      return renderRoot()
    }

    const user = A.user()
    // Muzakki accounts are global; their active institution context is held by membership/session,
    // not necessarily on user.tenantId. Use the existing V5 tenant resolver for both actor groups.
    const tenantId = user ? (A.tenantId?.() || A.session?.tenantId || user.tenantId || null) : null
    const tenant = tenantId ? db.tenants.find((item) => item.id === tenantId) : null
    const maintenanceActive = Boolean(user && tenant && rootSetting().maintenanceMode)
    const shouldShowMaintenance = maintenanceActive &&
      (state.page === 'maintenance' || OPERATIONAL_PAGES.has(state.page))

    if (shouldShowMaintenance) {
      if (state.page !== 'maintenance') maintenanceReturnPage = state.page || (user.role === 'Muzakki' ? 'my-zis' : 'dashboard')
      state.page = 'maintenance'
      state.modal = null
      return renderMaintenancePage(tenant, rootSetting().maintenanceMessage)
    }

    if (state.page === 'maintenance') {
      state.page = maintenanceReturnPage && maintenanceReturnPage !== 'maintenance'
        ? maintenanceReturnPage
        : (user?.role === 'Muzakki' ? 'my-zis' : 'dashboard')
      maintenanceReturnPage = null
    }

    if (tenant && tenant.status !== 'aktif') {
      return renderTenantBlocked(tenant, 'Akses lembaga sedang ditangguhkan oleh pengelola platform. Hubungi Admin SiZisNur melalui kanal dukungan resmi.')
    }
    baseRender()
    if (user && rootSetting().publicNotice) {
      const main = $('main-content')
      if (main && !main.querySelector('#platform-global-notice')) {
        const banner = document.createElement('div')
        banner.id = 'platform-global-notice'
        banner.className = 'alert light'
        banner.textContent = rootSetting().publicNotice
        main.prepend(banner)
      }
    }
  })

  function openTenantCreate() {
    A.modal('Daftarkan Lembaga Baru', `<form data-root-form="tenant-create"><div class="grid-form">
      ${A.fld('Nama lembaga','name','','text','required')}${A.fld('Nama Admin lembaga pertama','adminName','','text','required')}
      ${A.fld('Nomor WhatsApp Admin lembaga','adminPhone','','tel','required autocomplete="tel" placeholder="Nomor yang terdaftar di WhatsApp"')}
      ${A.fld('Email Admin lembaga','adminEmail','','email','required')}${A.fld('Password awal Admin','adminPassword','','password','minlength="12" autocomplete="new-password" required')}
      ${A.fld('Ulangi password Admin','adminPasswordConfirm','','password','minlength="12" autocomplete="new-password" required')}${A.fld('Email lembaga','email','','email')}
      ${A.fld('Nomor telepon','phone','','tel')}${A.fld('URL logo lembaga (opsional)','logoUrl','','url','placeholder="https://contoh.id/logo-lembaga.png"')}${A.fld('Wilayah / daerah','daerah','','text')}
      ${A.fld('Kelurahan / Desa','kelurahan','','text')}${A.fld('Kecamatan','kecamatan','','text')}
      ${A.fld('Kota / Kabupaten','city','','text')}${A.fld('Provinsi','province','','text')}
      ${A.textarea('Alamat lembaga','address','')}
    </div><div class="alert light">Nomor WhatsApp Admin wajib terdaftar di WhatsApp karena dipakai sebagai salah satu kanal verifikasi akun. SMS tidak didukung untuk OTP.</div><div class="alert light">Sistem akan membuat akun Admin lembaga terpisah, aturan zakat awal yang dapat disesuaikan, dan satu periode berstatus draf.</div><div class="form-actions"><button type="submit" class="btn primary">Buat lembaga</button></div></form>`, true)
  }

  function makeTenant({ name, email, phone, address, daerah, kelurahan = '', kecamatan = '', city = '', province = '', logoUrl = '', adminName, adminEmail, adminPhone, status = 'aktif' }) {
    const cleanName = String(name || '').trim()
    const cleanAdminEmail = String(adminEmail || '').trim().toLowerCase()
    const cleanAdminPhone = String(adminPhone || '').trim()
    const adminPhoneDigits = cleanAdminPhone.replace(/\D/g, '')
    const normalizedAdminPhone = adminPhoneDigits.startsWith('0') ? `62${adminPhoneDigits.slice(1)}` : adminPhoneDigits.startsWith('8') ? `62${adminPhoneDigits}` : adminPhoneDigits
    if (!cleanName || !String(adminName || '').trim() || !cleanAdminEmail || !cleanAdminPhone) throw new Error('Nama lembaga, nama Admin, email Admin, dan nomor WhatsApp Admin wajib diisi.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanAdminEmail)) throw new Error('Format email Admin lembaga belum valid.')
    if (!/^\+?[0-9][0-9\s().-]*$/.test(cleanAdminPhone) || cleanAdminPhone.replace(/\D/g, '').length < 9 || cleanAdminPhone.replace(/\D/g, '').length > 15 || !/^\d{9,15}$/.test(normalizedAdminPhone)) throw new Error('Nomor WhatsApp Admin hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit); pastikan nomor terdaftar di WhatsApp.')
    if (db.platformAdmins.some((user) => String(user.email || '').toLowerCase() === cleanAdminEmail)) throw new Error('Email Admin sudah dipakai akun Admin SiZisNur.')
    const id = A.id('TN')
    const cleanLogoUrl = window.__SIZISNUR_NORMALIZE_TENANT_LOGO_URL ? window.__SIZISNUR_NORMALIZE_TENANT_LOGO_URL(logoUrl) : String(logoUrl || '').trim()
    const tenant = { id, publicCode: window.__SIZISNUR_GENERATE_TENANT_CODE ? window.__SIZISNUR_GENERATE_TENANT_CODE(cleanName) : id, name: cleanName, address: String(address || '').trim(), phone: String(phone || '').trim(), email: String(email || '').trim(), logoUrl: cleanLogoUrl, daerah: String(daerah || '').trim(), kelurahan: String(kelurahan || '').trim(), kecamatan: String(kecamatan || '').trim(), city: String(city || '').trim(), province: String(province || '').trim(), postalCode: '', latitude: '', longitude: '', gallery: [], status, publicPortalEnabled: status === 'aktif', createdAt: A.now() }
    db.tenants.push(tenant)
    // Every newly approved/created institution receives its own administrative
    // territory root immediately. RW/RT can then be configured by its Admin.
    if (typeof window.__SIZISNUR_INIT_TENANT_TERRITORIES === 'function') {
      window.__SIZISNUR_INIT_TENANT_TERRITORIES(tenant)
    } else {
      db.areas ||= []
      db.areas.push({ id: `AREA-${id}`, tenantId: id, name: tenant.daerah || tenant.name, active: true })
      tenant.areaId = `AREA-${id}`
    }
    db.users.push({ id: A.id('US'), tenantId: id, name: String(adminName).trim(), role: 'Admin', email: cleanAdminEmail, phone: cleanAdminPhone, callName: '', emailVerifiedAt: null, phoneVerifiedAt: null, active: true, createdAt: A.now() })
    const template = db.rules.find((rule) => rule.tenantId === 'TN-ANNUR') || db.rules[0]
    db.rules.push(template
      ? { ...template, tenantId: id, source: 'Salinan parameter awal lembaga; Admin lembaga wajib meninjau dan mengesahkan.', weights: { ...(template.weights || {}) } }
      : { tenantId: id, moneyRate: 50000, riceRate: 2.5, rounding: 50000, weights: { fakir: 50, miskin: 35, mualaf: 15 }, scoreThreshold: null, source: 'Parameter awal sistem; wajib ditinjau dan disahkan Admin lembaga.', nisabGoldGram: 85, goldPricePerGram: 0, professionNisabMonthly: 0, fidyahRate: 65000, kafaratRate: 0, kafaratMealRate: 0, zakatRate: 2.5 })
    db.periods.push({ id: A.id('PR'), tenantId: id, name: '✏ | ⏸', status: 'draf', openedAt: null, closedAt: null })
    writeRootAudit('TENANT_CREATED', `Lembaga ${tenant.name} dibuat dengan Admin awal ${adminName}. Status: ${status}.`)
    return tenant
  }

  function reviewApplication(applicationId) {
    const item = db.applications.find((application) => application.id === applicationId && application.status === 'menunggu')
    if (!item) throw new Error('Pengajuan tidak ditemukan atau sudah ditinjau.')
    A.modal(`Tinjau pengajuan · ${item.name}`, `<div class="mini-list"><div class="mini-item"><span>Nama lembaga</span><b>${esc(item.name)}</b></div><div class="mini-item"><span>Pemohon</span><b>${esc(item.contact || '—')}</b></div><div class="mini-item"><span>Email</span><b>${esc(item.email || '—')}</b></div><div class="mini-item"><span>Alamat</span><b>${esc(item.address || '—')}</b></div></div><form data-root-form="application-review" data-id="${esc(item.id)}"><div class="grid-form">${A.sel('Keputusan','decision',[['disetujui','Setujui dan buat lembaga'],['ditolak','Tolak pengajuan']])}${A.fld('Nama Admin lembaga awal','adminName',item.contact || '','text','required')}${A.fld('Email Admin lembaga awal','adminEmail',item.email || '','email','required')}
        ${A.fld('Nomor WhatsApp Admin lembaga awal','adminPhone',item.phone || '','tel','required autocomplete="tel" placeholder="Nomor yang terdaftar di WhatsApp"')}</div><div class="alert light">Nomor Admin awal harus aktif dan terdaftar di WhatsApp. Verifikasi kontak akun dilakukan melalui satu kanal pilihan; SMS tidak didukung.</div>${A.textarea('Catatan pemeriksaan','note','Pemeriksaan awal melalui simulasi platform.')}
      <div class="alert warn">Pastikan lembaga telah diverifikasi secara administratif di luar prototype. Persetujuan di sini hanya simulasi.</div><div class="form-actions"><button type="submit" class="btn primary">Simpan keputusan</button></div></form>`, true)
  }

  function onRootClick(event) {
    const maintenanceAction = event.target.closest('[data-maintenance-action]')
    if (maintenanceAction?.dataset.maintenanceAction === 'reload') {
      window.location.reload()
      return
    }
    const ticketFilter = event.target.closest('[data-root-ticket-filter]')
    if (ticketFilter) {
      if (!rootUser()) { A.toast('Hanya Admin SiZisNur yang dapat memfilter tiket.', 'error'); return }
      state.platformTicketFilter = ticketFilter.dataset.rootTicketFilter || 'all'
      renderRoot()
      return
    }
    const tab = event.target.closest('[data-root-tab]')
    if (tab) {
      if (!rootUser()) { A.toast('Hanya Admin SiZisNur yang dapat membuka menu platform.', 'error'); return }
      state.platformTab = tab.dataset.rootTab
      state.selectedPlatformTenant = null
      state.modal = null
      renderRoot()
      return
    }
    const button = event.target.closest('[data-root-action]')
    if (!button) return
    const key = button.dataset.rootAction
    const id = button.dataset.id
    try {
      if (!rootUser()) throw new Error('Hanya Admin SiZisNur yang dapat menggunakan konsol ini.')
      switch (key) {
        case 'tenant-create': openTenantCreate(); break
        case 'tenant-detail': state.platformTab = 'tenants'; state.selectedPlatformTenant = id; renderRoot(); break
        case 'tenant-toggle': {
          const tenant = db.tenants.find((item) => item.id === id)
          if (!tenant) throw new Error('Lembaga tidak ditemukan.')
          tenant.status = tenant.status === 'aktif' ? 'ditangguhkan' : 'aktif'
          writeRootAudit('TENANT_STATUS', `Status lembaga ${tenant.name} diubah menjadi ${tenant.status}.`)
          A.toast(`Status lembaga ${tenant.name}: ${tenant.status}`)
          renderRoot(); break
        }
        case 'application-review': reviewApplication(id); break
        case 'ticket-detail': openSupportTicket(id); break
        case 'user-toggle': {
          const user = db.users.find((item) => item.id === id)
          if (!user) throw new Error('Akun lembaga tidak ditemukan.')
          user.active = !user.active
          writeRootAudit('TENANT_USER_STATUS', `Akun ${user.email} pada ${tenantName(user.tenantId)} ${user.active ? 'diaktifkan' : 'dinonaktifkan'}.`)
          A.toast(`Status akun ${user.email} diperbarui.`)
          renderRoot(); break
        }
        case 'theme': window.localStorage.setItem('sizisnur_theme', window.localStorage.getItem('sizisnur_theme') === 'dark' ? 'light' : 'dark'); renderRoot(); break
        case 'logout': A.requestLogout(); break
        default: break
      }
    } catch (error) { A.toast(error.message || String(error), 'error') }
  }

  function onRootSubmit(event) {
    const form = event.target.closest('form[data-root-form]')
    if (!form) return
    event.preventDefault()
    const data = Object.fromEntries(new FormData(form).entries())
    const id = form.dataset.id
    try {
      if (!rootUser()) throw new Error('Hanya Admin SiZisNur yang dapat mengubah pengaturan platform.')
      switch (form.dataset.rootForm) {
        case 'tenant-create': {
          const tenant = makeTenant({ ...data, status: rootSetting().defaultTenantStatus || 'aktif' })
          state.modal = null; state.platformTab = 'tenants'; state.selectedPlatformTenant = tenant.id
          A.toast(`Lembaga ${tenant.name} berhasil dibuat sebagai data demo.`); break
        }
        case 'tenant-save': {
          const tenant = db.tenants.find((item) => item.id === id)
          if (!tenant) throw new Error('Lembaga tidak ditemukan.')
          if (!String(data.name || '').trim()) throw new Error('Nama lembaga wajib diisi.')
          const logoUrl = window.__SIZISNUR_NORMALIZE_TENANT_LOGO_URL ? window.__SIZISNUR_NORMALIZE_TENANT_LOGO_URL(data.logoUrl) : String(data.logoUrl || '').trim()
          Object.assign(tenant, { name: data.name.trim(), email: data.email.trim(), phone: data.phone.trim(), logoUrl, daerah: data.daerah.trim(), kelurahan: (data.kelurahan || '').trim(), kecamatan: (data.kecamatan || '').trim(), city: (data.city || '').trim(), province: (data.province || '').trim(), address: data.address.trim(), publicPortalEnabled: data.publicPortalEnabled === 'yes' })
          writeRootAudit('TENANT_PROFILE', `Metadata lembaga ${tenant.id} diperbarui. Portal publik: ${tenant.publicPortalEnabled ? 'tampil' : 'disembunyikan'}.`)
          state.modal = null; A.toast('Profil lembaga diperbarui.'); break
        }
        case 'application-review': {
          const application = db.applications.find((item) => item.id === id && item.status === 'menunggu')
          if (!application) throw new Error('Pengajuan tidak tersedia.')
          if (!String(data.note || '').trim()) throw new Error('Catatan pemeriksaan wajib diisi.')
          if (data.decision === 'disetujui') {
            const tenant = makeTenant({ name: application.name, email: application.email, address: application.address, adminName: data.adminName, adminEmail: data.adminEmail, adminPhone: data.adminPhone, status: rootSetting().defaultTenantStatus })
            application.tenantId = tenant.id
          }
          application.status = data.decision
          application.note = data.note.trim()
          application.reviewedAt = A.now()
          writeRootAudit('APPLICATION_REVIEW', `Pengajuan ${application.name}: ${application.status}.`)
          state.modal = null; A.toast(`Pengajuan ${application.name}: ${application.status}.`); break
        }
        case 'ticket-reply': {
          const ticket = db.supportTickets.find((item) => item.id === id)
          const message = String(data.message || '').trim()
          const allowedStatuses = ticket?.source === 'public_site'
            ? ['diproses', 'menunggu_pelapor', 'selesai']
            : ['diproses', 'menunggu_tenant', 'selesai']
          const status = allowedStatuses.includes(data.status) ? data.status : 'diproses'
          const priority = ['normal', 'high', 'urgent'].includes(data.priority) ? data.priority : 'normal'
          if (!ticket) throw new Error('Tiket bantuan tidak ditemukan.')
          if (!message) throw new Error('Jawaban Admin SiZisNur wajib diisi.')
          const messages = supportTicketMessages(ticket).slice()
          const repliedAt = A.now()
          messages.push({
            id: A.id('SM'), senderId: rootUser().id, senderName: rootUser().name, senderRole: ROOT_ROLE,
            senderScope: 'platform', body: message, createdAt: repliedAt,
          })
          ticket.messages = messages
          ticket.priority = priority
          ticket.status = status
          ticket.updatedAt = repliedAt
          ticket.lastMessageAt = repliedAt
          ticket.lastMessageBy = rootUser().name
          if (status === 'selesai') {
            ticket.resolvedAt = repliedAt
            ticket.resolvedBy = rootUser().id
          } else {
            delete ticket.resolvedAt
            delete ticket.resolvedBy
          }
          const ticketOrigin = ticket.source === 'public_site' ? 'situs publik SiZisNur' : tenantName(ticket.tenantId)
          writeRootAudit('SUPPORT_REPLY', `Admin SiZisNur membalas tiket ${ticket.id} dari ${ticketOrigin}; status ${supportTicketStatus(status)}.`)
          state.modal = null
          state.platformTicketFilter = 'all'
          A.toast(`Jawaban untuk tiket ${ticket.id} tersimpan.`)
          break
        }
        case 'settings-save': {
          const settings = rootSetting()
          if (!String(data.platformName || '').trim()) throw new Error('Nama platform wajib diisi.')
          Object.assign(settings, {
            platformName: data.platformName.trim(), supportEmail: data.supportEmail.trim(),
            publicRegistrationOpen: data.publicRegistrationOpen === 'true', maintenanceMode: data.maintenanceMode === 'true',
            defaultTenantStatus: data.defaultTenantStatus === 'ditangguhkan' ? 'ditangguhkan' : 'aktif',
            maintenanceMessage: data.maintenanceMessage.trim(), publicNotice: data.publicNotice.trim(),
            updatedAt: A.now(), updatedBy: rootUser().name,
          })
          writeRootAudit('PLATFORM_SETTINGS', 'Pengaturan global platform diperbarui.')
          A.toast('Pengaturan sistem root tersimpan.'); break
        }
        case 'root-profile': {
          const account = rootUser()
          if (!String(data.name || '').trim() || !String(data.email || '').trim()) throw new Error('Nama dan email akun wajib diisi.')
          const email = data.email.trim().toLowerCase()
          if (db.users.some((user) => String(user.email || '').toLowerCase() === email) || db.platformAdmins.some((user) => user.id !== account.id && String(user.email || '').toLowerCase() === email)) throw new Error('Email sudah digunakan akun lain.')
          account.name = data.name.trim(); account.email = email
          writeRootAudit('ROOT_PROFILE', 'Profil akun Admin SiZisNur diperbarui.')
          A.toast('Profil akun root diperbarui.'); break
        }
        default: throw new Error('Form platform tidak dikenal.')
      }
      A.clearModalDraft?.(form)
      A.persist()
      renderRoot()
    } catch (error) { A.toast(error.message || String(error), 'error') }
  }

  document.addEventListener('click', onRootClick)
  document.addEventListener('submit', onRootSubmit)

  window.__SIZISNUR_PLATFORM_ADMIN = {
    ROOT_ID,
    ROOT_ROLE,
    rootUser,
    tenantMetrics,
    writeRootAudit,
    makeTenant,
    renderRoot,
  }
  A.persist()
  A.render()
})()
