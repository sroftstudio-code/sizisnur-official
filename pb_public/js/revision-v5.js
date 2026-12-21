/* SiZisNur V5 revision layer
   Prototype-only workflows. Local persistence is not a production security boundary. */
(function () {
  'use strict'
  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing')
  let db = A.db
  A.onDatabaseReplace((nextDatabase) => {
    if (nextDatabase?.version === 5) {
      db = nextDatabase
      if (window.__SIZISNUR_MUSTAHIK_IDS?.migrate?.()) A.persist()
    }
  })
  const state = A.state
  const nav = typeof navigator !== 'undefined' ? navigator : { onLine: true, userAgent: 'prototype-test' }
  const $ = (id) => document.getElementById(id)
  const esc = A.e
  const money = A.rup
  const kilos = A.kg
  const timestamp = A.now
  const dateToday = A.today
  const newId = A.id
  const formData = (form) => Object.fromEntries(new FormData(form).entries())
  const sum = (arr, fn) => arr.reduce((total, item) => total + Number(typeof fn === 'function' ? fn(item) : item[fn] || 0), 0)
  const normalize = (s) => String(s || '').trim().toLowerCase()
  const activeUser = () => A.user()
  const currentTenantId = () => A.tenantId()
  const currentPeriod = () => A.activePeriod()
  const add = (tag, body, extra = '') => `<section class="card ${extra}"><h3>${tag}</h3>${body}</section>`
  const action = (label, key, extra = '') => `<button type="button" class="btn ${extra}" data-v5-action="${key}">${label}</button>`
  const actionFor = (label, key, id, extra = '') => `<button type="button" class="btn ${extra}" data-v5-action="${key}" data-id="${esc(id)}">${label}</button>`
  const formButton = (label) => `<div class="form-actions"><button type="submit" class="btn primary">${label}</button></div>`
  const transactionFormActionMarkup = () => `<div class="form-actions transaction-submit-actions"><button type="submit" class="btn primary">Konfirmasi Zakat</button><p class="caption transaction-submit-note">Tekan tombol ini untuk memproses transaksi dan menerbitkan QR. Tunjukkan QR kepada Amil untuk verifikasi pembayaran; transaksi belum lunas sampai disahkan Amil.</p></div>`
  const ZAKAT_TRANSACTION_CATEGORIES = new Set(['Zakat Fitrah', 'Zakat Maal', 'Zakat Profesi'])
  const MUSTAHIK_COUNTER_CATEGORIES = new Set(['Fidyah', 'Kafarat', 'Infak/Sedekah'])
  const MAX_TRANSACTION_INPUT_LINES = 7
  const TRANSACTION_CATEGORIES = [
    ['Zakat Fitrah', 'Zakat fitrah'], ['Zakat Maal', 'Zakat maal'], ['Zakat Profesi', 'Zakat profesi'],
    ['Fidyah', 'Fidyah'], ['Kafarat', 'Kafarat'], ['Infak/Sedekah', 'Infak / sedekah'],
  ]
  // Fitrah is represented as two separate combinations: cash and rice.
  const TRANSACTION_INPUT_COMBINATIONS = [
    { category: 'Zakat Fitrah', type: 'uang' }, { category: 'Zakat Fitrah', type: 'beras' },
    ...TRANSACTION_CATEGORIES.filter(([category]) => category !== 'Zakat Fitrah').map(([category]) => ({ category, type: 'uang' })),
  ]
  const depositReconciliationPolicyFactory = window.__SIZISNUR_DEPOSIT_RECONCILIATION_POLICY_FACTORY
  if (typeof depositReconciliationPolicyFactory !== 'function') throw new Error('SiZisNur deposit reconciliation domain module is missing')
  const depositReconciliationPolicy = depositReconciliationPolicyFactory()
  const amountMatches = depositReconciliationPolicy.amountMatches
  const transactionCalculatorFactory = window.__SIZISNUR_TRANSACTION_CALCULATOR_FACTORY
  if (typeof transactionCalculatorFactory !== 'function') throw new Error('SiZisNur transaction calculator domain module is missing')
  const transactionCalculator = transactionCalculatorFactory({
    getRules: () => A.rule(),
    money, kilos, toNumber, toKg, currentPeriod,
    transactionCategories: TRANSACTION_CATEGORIES,
    maxInputLines: MAX_TRANSACTION_INPUT_LINES,
  })
  const {
    transactionLineKey,
    estimateZakat,
    transactionFormEstimate,
    parseTransactionLineData,
    lineEstimate,
    transactionPaymentFromData,
  } = transactionCalculator
  const NON_ZAKAT_PAYER_CATEGORIES = new Set(['Fidyah', 'Kafarat', 'Infak/Sedekah'])
  const alert = (text, kind = 'light') => `<div class="alert ${kind}">${text}</div>`
  const cardTitle = (title, note = '') => `<div class="card-top"><h3>${title}</h3><span class="caption">${note}</span></div>`
  const transactionToken = (tx) => `SIZISNUR|${tx.tenantId}|${tx.id}|${tx.serial}`
  const mustahikToken = (m) => `SIZISNUR|MUSTAHIK|${m.tenantId}|${m.id}|${m.registrationId || ''}`
  const TRANSACTION_TTL_MS = 2 * 60 * 60 * 1000
  const LEGACY_TRANSACTION_TTL_MS = 24 * 60 * 60 * 1000
  const statusActive = (s) => !['batal', 'expired', 'kedaluwarsa', 'ditolak'].includes(s)


  // Shared tenant identity for every tenant-scoped surface. The prototype stores
  // an externally hosted image URL; it does not upload files to a server.
  function tenantLogoUrl(tenant) {
    const value = String(tenant?.logoUrl || '').trim()
    return /^https?:\/\/[^\s<>"']+$/i.test(value) ? value : ''
  }
  function normalizeTenantLogoUrl(value) {
    const url = String(value || '').trim()
    if (!url) return ''
    if (!/^https?:\/\/[^\s<>"']+$/i.test(url)) {
      throw new Error('URL logo harus menggunakan alamat http:// atau https:// yang valid.')
    }
    return url
  }
  function tenantBrandMarkup(tenant, variant = 'default') {
    const name = String(tenant?.name || 'Lembaga')
    const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'L'
    const logo = tenantLogoUrl(tenant)
    const allowedVariants = new Set(['default', 'topbar', 'profile', 'receipt', 'thermal', 'card', 'public', 'banner', 'notification'])
    const size = allowedVariants.has(variant) ? variant : 'default'
    const id = String(tenant?.publicCode || tenant?.id || '')
    return `<div class="tenant-brand-lockup tenant-brand-${size}"><span class="tenant-brand-tenant-slot"><span class="tenant-brand-monogram" aria-hidden="true">${esc(initials)}</span>${logo ? `<img class="tenant-brand-tenant-logo" src="${esc(logo)}" alt="Logo ${esc(name)}" onerror="this.style.display='none'">` : ''}</span><span class="tenant-brand-copy"><b class="tenant-brand-name">${esc(name)}</b>${id && size === 'profile' ? `<small class="tenant-brand-id">· ${esc(id)}</small>` : ''}</span></div>`
  }
  function tenantMembershipLogoMarkup(tenant) {
    const name = String(tenant?.name || 'Lembaga')
    const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'L'
    const logo = tenantLogoUrl(tenant) || (tenant?.id === 'TN-ANNUR' ? 'assets/masjid-annur.avif' : '')
    return `<span class="tenant-membership-logo" role="img" aria-label="Logo ${esc(name)}"><span class="tenant-membership-monogram" aria-hidden="true">${esc(initials)}</span>${logo ? `<img src="${esc(logo)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}</span>`
  }
  window.__SIZISNUR_TENANT_BRAND_MARKUP = tenantBrandMarkup
  window.__SIZISNUR_NORMALIZE_TENANT_LOGO_URL = normalizeTenantLogoUrl

  async function loadCanvasImage(src, crossOrigin = false) {
    const ImageCtor = window.Image || (typeof Image !== 'undefined' ? Image : null)
    if (!ImageCtor || !src) return null
    return new Promise((resolve) => {
      const image = new ImageCtor()
      if (crossOrigin) image.crossOrigin = 'anonymous'
      image.onload = () => resolve(image)
      image.onerror = () => resolve(null)
      image.src = src
    })
  }
  async function drawTenantBrandCanvas(ctx, tenant, options = {}) {
    const x = Number(options.x ?? 70)
    const y = Number(options.y ?? 28)
    const logoSize = Number(options.logoSize ?? 60)
    const titleSize = Number(options.titleSize ?? 34)
    const title = String(tenant?.name || 'Lembaga')
    const remoteLogo = tenantLogoUrl(tenant)
    const image = remoteLogo ? await loadCanvasImage(remoteLogo, true) : null
    ctx.save()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x, y, logoSize, logoSize)
    if (image) {
      const scale = Math.min(logoSize / image.width, logoSize / image.height)
      const width = image.width * scale
      const height = image.height * scale
      ctx.drawImage(image, x + (logoSize - width) / 2, y + (logoSize - height) / 2, width, height)
    } else {
      const initials = title.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'L'
      ctx.fillStyle = '#e8f3ec'; ctx.fillRect(x, y, logoSize, logoSize)
      ctx.fillStyle = '#145b43'; ctx.font = `bold ${Math.max(18, Math.round(logoSize * .34))}px Arial`; ctx.textAlign = 'center'
      ctx.fillText(initials, x + logoSize / 2, y + logoSize * .62)
    }
    const textX = x + logoSize + 18
    const maxTextWidth = Math.max(120, Number(options.canvasWidth ?? ctx.canvas?.width ?? 900) - textX - Number(options.rightPadding ?? 70))
    ctx.fillStyle = '#163d31'; ctx.font = `bold ${titleSize}px Arial`; ctx.textAlign = 'left'
    ctx.fillText(title.slice(0, 56), textX, y + Math.round(logoSize * .65), maxTextWidth)
    ctx.restore()
  }
  async function drawPlatformWatermarkCanvas(ctx, options = {}) {
    const image = await loadCanvasImage('assets/sizisnur-logo-mark.png')
    if (!image) return false
    const size = Number(options.size ?? 300)
    const x = Number(options.x ?? ((ctx.canvas.width - size) / 2))
    const y = Number(options.y ?? ((ctx.canvas.height - size) / 2))
    ctx.save()
    ctx.globalAlpha = Number(options.opacity ?? 0.045)
    ctx.drawImage(image, x, y, size, size)
    ctx.restore()
    return true
  }
  function qrCanvasMarkup(svg) {
    const imageTag = String(svg || '').match(/<image\b[^>]*>/i)?.[0] || ''
    const attr = (name) => {
      const match = imageTag.match(new RegExp(`\\b${name}=["']([^"']+)["']`, 'i'))
      return match ? Number(match[1]) : NaN
    }
    const viewBox = String(svg || '').match(/viewBox=["']0 0 ([\d.]+) ([\d.]+)["']/i)
    return {
      cleanSvg: String(svg || '').replace(/<image\b[^>]*\/\s*>/gi, ''),
      imageBox: imageTag ? { x: attr('x'), y: attr('y'), width: attr('width'), height: attr('height') } : null,
      viewWidth: viewBox ? Number(viewBox[1]) : 0,
      viewHeight: viewBox ? Number(viewBox[2]) : 0,
    }
  }
  async function drawQrCanvas(ctx, svg, x, y, pixelSize) {
    const qr = qrCanvasMarkup(svg)
    if (!qr.cleanSvg.includes('<svg')) throw new Error('QR tidak dapat disiapkan untuk gambar')
    const blob = new Blob([qr.cleanSvg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    try {
      const image = await loadCanvasImage(url)
      if (!image) throw new Error('QR gagal dimuat untuk gambar')
      ctx.drawImage(image, x, y, pixelSize, pixelSize)
      if (qr.imageBox && qr.viewWidth > 0 && qr.viewHeight > 0) {
        const mark = await loadCanvasImage('assets/sizisnur-logo-mark.png')
        if (mark) {
          const scaleX = pixelSize / qr.viewWidth
          const scaleY = pixelSize / qr.viewHeight
          ctx.drawImage(mark,
            x + qr.imageBox.x * scaleX,
            y + qr.imageBox.y * scaleY,
            qr.imageBox.width * scaleX,
            qr.imageBox.height * scaleY)
        }
      }
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  function transactionExpiryFrom(createdAt) {
    const createdAtMs = Date.parse(createdAt || '')
    return new Date((Number.isFinite(createdAtMs) ? createdAtMs : 0) + TRANSACTION_TTL_MS).toISOString()
  }
  function normalizePendingTransactionExpiry(tx) {
    if (!tx || tx.status !== 'pending') return false
    const createdAtMs = Date.parse(tx.createdAt || '')
    const oldExpiryMs = Date.parse(tx.expiresAt || '')
    const hasCreatedAt = Number.isFinite(createdAtMs)
    // Imported legacy records without createdAt are inferred from their old
    // 24-hour expiry exactly once; the policy marker makes that migration idempotent.
    if (!hasCreatedAt && tx.expiryPolicy === 'amil-2h-v1') return false
    const hasLegacyExpiry = Number.isFinite(oldExpiryMs) && oldExpiryMs > 0
    const originalCreatedAtMs = hasCreatedAt
      ? createdAtMs
      : hasLegacyExpiry ? oldExpiryMs - LEGACY_TRANSACTION_TTL_MS : 0
    const nextExpiry = hasCreatedAt || hasLegacyExpiry
      ? new Date(originalCreatedAtMs + TRANSACTION_TTL_MS).toISOString()
      : new Date(0).toISOString()
    if (tx.expiresAt === nextExpiry && tx.expiryPolicy === 'amil-2h-v1') return false
    tx.expiresAt = nextExpiry
    tx.expiryPolicy = 'amil-2h-v1'
    return true
  }
  function transactionExpiryReached(tx, nowMs = Date.now()) {
    const expiryMs = Date.parse(tx?.expiresAt || '')
    return !Number.isFinite(expiryMs) || expiryMs <= nowMs
  }
  window.__SIZISNUR_TRANSACTION_POLICY = Object.freeze({
    ttlMs: TRANSACTION_TTL_MS,
    lifetimeLabel: '2 jam',
    expiresAt: transactionExpiryFrom,
    normalizePendingExpiry: normalizePendingTransactionExpiry,
    isExpired: transactionExpiryReached,
  })

  db.version = 5
  db.accounts ||= []
  db.households ||= []
  db.muzakkiMemberships ||= []
  const hadAccountDeletionRequests = Array.isArray(db.accountDeletionRequests)
  db.accountDeletionRequests ||= []
  db.batches ||= []
  db.shiftSessions ||= []
  db.corrections ||= []
  db.supportTickets ||= []
  db.journalEntries ||= []
  db.syncQueue ||= []
  db.periodReports ||= []
  db.transactions ||= []
  if (!hadAccountDeletionRequests) A.persist()
  // Preserve legacy records while migrating every Pending transaction to the
  // current two-hour verification window from its original creation time.
  let migratedTransactions = false
  db.transactions.forEach((tx) => {
    if (String(tx.status || '').trim().toLowerCase() === 'tercatat') {
      tx.status = 'pending'
      migratedTransactions = true
    }
    if (normalizePendingTransactionExpiry(tx)) migratedTransactions = true
  })
  db.audit ||= []
  db.tenants ||= []
  db.rules ||= []
  if (migratedTransactions) A.persist()

  // Public institution codes are human-readable identifiers, separate from internal tenant IDs.
  function tenantCodePrefix(name) {
    const words = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean)
    return (words.map((word) => word[0]).join('').toUpperCase().slice(0, 5) || 'LEMBG')
  }
  function generateTenantPublicCode(name) {
    const prefix = tenantCodePrefix(name)
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      const suffix = String(Math.floor(Math.random() * 100000)).padStart(5, '0')
      const candidate = `${prefix}-${suffix}`
      if (!db.tenants.some((tenant) => tenant.publicCode === candidate)) return candidate
    }
    let fallback = 1
    while (db.tenants.some((tenant) => tenant.publicCode === `${prefix}-${String(fallback).padStart(5, '0')}`)) fallback += 1
    return `${prefix}-${String(fallback).padStart(5, '0')}`
  }
  db.tenants.forEach((tenant) => {
    tenant.publicCode ||= generateTenantPublicCode(tenant.name)
    tenant.gallery = Array.isArray(tenant.gallery) ? tenant.gallery.map((item) => typeof item === 'string' ? { url: item, caption: '' } : item).filter((item) => item && typeof item.url === 'string') : []
    tenant.daerah ||= ''
    tenant.kelurahan ||= ''
    tenant.kecamatan ||= ''
    tenant.city ||= ''
    tenant.province ||= ''
    tenant.postalCode ||= ''
    tenant.latitude ??= ''
    tenant.longitude ??= ''
  })
  window.__SIZISNUR_GENERATE_TENANT_CODE = generateTenantPublicCode

  // Do not synthesize users during boot. Demo tenant users come from the selected
  // dataset seed; after Hapus Semua Data, there must be no tenant user to resurrect.
  function initializeDemoMuzakkiRelationships() {
    const demoMuzakki = db.users.find((u) => u.id === 'US-MZK')
    if (!demoMuzakki) return false
    demoMuzakki.name = 'Muzakki Pertama'
    demoMuzakki.role = 'Muzakki'
    demoMuzakki.accountId = 'ACC-MZK-01'
    demoMuzakki.personId = 'PS-01'
    if (!db.accounts.some((x) => x.id === 'ACC-MZK-01')) db.accounts.push({
      id: 'ACC-MZK-01', userId: 'US-MZK', displayName: 'Muzakki Pertama', phone: '081200000101', email: 'muzakki01@sizisnur.test', consentAt: null,
    })
    if (!db.households.some((x) => x.accountId === 'ACC-MZK-01')) db.households.push(
      { id: 'HH-001', accountId: 'ACC-MZK-01', name: 'Ahmad Santoso', relation: 'Kepala keluarga' },
      { id: 'HH-002', accountId: 'ACC-MZK-01', name: 'Aisyah Santoso', relation: 'Pasangan' },
      { id: 'HH-003', accountId: 'ACC-MZK-01', name: 'Hasan Santoso', relation: 'Anak' },
      { id: 'HH-004', accountId: 'ACC-MZK-01', name: 'Maryam Santoso', relation: 'Anak' },
    )
    if (db.tenants.some((tenant) => tenant.id === 'TN-ANNUR') && db.persons.some((person) => person.id === 'PS-01' && person.tenantId === 'TN-ANNUR') && !db.muzakkiMemberships.some((x) => x.userId === 'US-MZK' && x.tenantId === 'TN-ANNUR')) db.muzakkiMemberships.push({
      id: 'MBR-ANNUR', userId: 'US-MZK', tenantId: 'TN-ANNUR', personId: 'PS-01', regionType: 'VPA', regionName: 'Perumahan VPA - Marbella 2', rt: 'RT 01', joinedAt: timestamp(),
    })
    if (db.tenants.some((tenant) => tenant.id === 'TN-ALHIKMAH') && db.persons.some((person) => person.id === 'PS-T2' && person.tenantId === 'TN-ALHIKMAH') && !db.muzakkiMemberships.some((x) => x.userId === 'US-MZK' && x.tenantId === 'TN-ALHIKMAH')) db.muzakkiMemberships.push({
      id: 'MBR-ALHIKMAH', userId: 'US-MZK', tenantId: 'TN-ALHIKMAH', personId: 'PS-T2', regionType: 'Non VPA', regionName: 'Non VPA', rt: '', joinedAt: timestamp(),
    })
    return true
  }
  window.__SIZISNUR_REBUILD_DEMO_MUZAKKI = initializeDemoMuzakkiRelationships
  initializeDemoMuzakkiRelationships()
  const annur = db.tenants.find((x) => x.id === 'TN-ANNUR')
  if (annur) annur.daerah ||= 'Perumahan VPA - Marbella 2'
  // Remove deprecated, unconfirmed external-integration fields from legacy local data.
  let removedLegacyIntegrationFields = false
  db.tenants.forEach((tenant) => {
    if (Object.prototype.hasOwnProperty.call(tenant, 'upzType')) { delete tenant.upzType; removedLegacyIntegrationFields = true }
    if (Object.prototype.hasOwnProperty.call(tenant, 'baznasArea')) { delete tenant.baznasArea; removedLegacyIntegrationFields = true }
  })
  if (removedLegacyIntegrationFields) A.persist()

  // Tenant-scoped territory and domicile rules are owned by the domain module.
  // Initialization stays here to preserve the original migration ordering.
  const territoryDomainFactory = window.__SIZISNUR_TERRITORY_FACTORY
  if (typeof territoryDomainFactory !== 'function') throw new Error('SiZisNur tenant territory domain module is missing')
  const territoryDomain = territoryDomainFactory(A).initialize()
  const territoryFormsFactory = window.__SIZISNUR_TERRITORY_FORMS_FACTORY
  if (typeof territoryFormsFactory !== 'function') throw new Error('SiZisNur tenant territory presentation module is missing')
  const territoryForms = territoryFormsFactory(A, territoryDomain)
  const {
    ensureArea,
    ensureRw,
    ensureRt,
    rebuildSeedTenantTerritories,
    areaFor,
    rwsFor,
    rtsFor,
    MUSTAHIK_NON_AREA_PREFIX,
    MUSTAHIK_AREA_RT_PREFIX,
    tenantAreaRt,
    mustahikRegionScore,
    mustahikRegionLabel,
    migrateMustahikRegions,
    mustahikDomicileInfo,
    syncMustahikDomicile,
    mustahikDomicileParts,
    domicileParts,
    domicileLabel,
    readDomicile,
    applyDomicile,
    mirrorMembershipDomicile,
  } = territoryDomain
  const { mustahikRegionField, domicileFieldMarkup, refreshDomicileControls } = territoryForms
  db.rules.forEach((r) => {
    r.nisabGoldGram ??= 85
    // Demo starter value only, derived from the 2026 income nisab; Admin must replace it with the gold price used for maal by this tenant.
    r.goldPricePerGram ??= 1078608.56
    r.professionNisabMonthly ??= 7640144
    r.fidyahRate ??= 65000
    r.kafaratRate ??= 0
    r.kafaratMealRate ??= Number(r.kafaratRate || 0)
    r.zakatRate ??= 2.5
  })
  function rebuildAuditHashes() {
    db.audit.slice().reverse().forEach((entry) => {
      if (!entry.hash) {
        const prev = db.audit.slice().reverse().find((x) => x.at < entry.at && x.hash)?.hash || 'GENESIS'
        entry.prevHash = prev
        entry.hash = hashAudit(`${prev}|${entry.id}|${entry.at}|${entry.by}|${entry.type}|${entry.detail}`)
      }
    })
  }
  window.__SIZISNUR_REBUILD_AUDIT_HASHES = rebuildAuditHashes
  rebuildAuditHashes()

  const roles = ['Admin', 'Muzakki', 'Operator', 'Amil', 'Bendahara', 'Relawan', 'Pengurus']
  A.ROLES.splice(0, A.ROLES.length, ...roles)
  Object.assign(A.PAGES, {
    dashboard: ['Ringkasan', '◫', 'Semua'],
    account: ['Akun & Keamanan', '◎', 'Semua'],
    tenant: ['Profil Lembaga', '⌂', ['Admin', 'Pengurus']],
    users: ['Akun & Peran', '♙', ['Admin']],
    periods: ['Periode Zakat', '▦', ['Admin']],
    settings: ['Tarif & Rumus', '⚙', ['Admin']],
    schedule: ['Pelacakan Shift Amil', '◷', ['Admin', 'Amil', 'Pengurus']],
    muzakki: ['Data Muzakki', '♧', ['Admin', 'Operator', 'Amil']],
    transactions: ['Penerimaan & Verifikasi', '▤', ['Admin', 'Operator', 'Amil', 'Pengurus']],
    deposits: ['Serah Terima & Rekonsiliasi', '▣', ['Bendahara', 'Pengurus']],
    ledger: ['Jurnal & Laporan Keuangan', '𓍝', ['Bendahara', 'Pengurus']],
    corrections: ['Koreksi Terkendali', '⊙', ['Bendahara', 'Amil', 'Operator', 'Pengurus']],
    mustahik: ['Mustahik & Kelayakan', '♧', ['Admin']],
    allocation: ['Alokasi & Persetujuan', '▥', ['Bendahara', 'Pengurus']],
    distribution: ['Batch & Penyaluran Lapangan', '⇥', ['Bendahara', 'Relawan']],
    reports: ['Laporan & Statistik', '▧', ['Bendahara', 'Pengurus']],
    workbook: ['Acuan Workbook 1447H', '▤', ['Admin', 'Bendahara', 'Pengurus']],
    notifications: ['Notifikasi', '✉', ['Admin']],
    'public-intake-manager': ['Formulir Publik & QR', '▣', ['Admin', 'Amil', 'Operator']],
    audit: ['Audit & Arsip', '🗁', ['Admin', 'Bendahara', 'Pengurus']],
    help: ['Panduan & Bantuan', '?', 'Semua'],
    'my-zis': ['Dashboard Zakat Saya', '♙', ['Muzakki']],
    'muzakki-services': ['Layanan Mandiri', '⚙', ['Muzakki']],
    'pay-plan': ['Rencana Bayar Zakat', '↗', ['Muzakki']],
    'amil-guide': ['Dalil, Ketentuan & Akad', '۞', ['Amil']],
    prototype: ['Evaluasi Prototype', '◇', 'Semua'],
  })
  const pageAccess = {
    dashboard: roles.filter((role) => role !== 'Muzakki'), account: roles,
    tenant: ['Admin', 'Pengurus'], users: ['Admin'], periods: ['Admin'], settings: ['Admin'],
    schedule: ['Admin', 'Amil', 'Pengurus'], muzakki: ['Admin', 'Operator', 'Amil'], transactions: ['Admin', 'Operator', 'Amil', 'Pengurus'],
    deposits: ['Bendahara', 'Pengurus'], ledger: ['Bendahara', 'Pengurus'], corrections: ['Bendahara', 'Amil', 'Operator', 'Pengurus'],
    mustahik: ['Admin'], allocation: ['Bendahara', 'Pengurus'], distribution: ['Bendahara', 'Relawan'],
    reports: ['Bendahara', 'Pengurus'], workbook: ['Admin', 'Bendahara', 'Pengurus'],
    notifications: ['Admin'], 'public-intake-manager': ['Admin', 'Amil', 'Operator'], audit: ['Admin', 'Bendahara', 'Pengurus'], help: roles,
    'my-zis': ['Muzakki'], 'muzakki-services': ['Muzakki'], 'pay-plan': ['Muzakki'],
    'amil-guide': ['Amil'], prototype: roles,
  }
  function canV5(page) {
    const u = activeUser()
    if (!u || !pageAccess[page]) return false
    if (page === 'workbook' && currentTenantId() !== 'TN-ANNUR') return false
    return pageAccess[page].includes(u.role)
  }
  window.__SIZISNUR_ROLE_PAGE_ACCESS = Object.freeze(Object.fromEntries(Object.entries(pageAccess).map(([key, value]) => [key, Object.freeze([...value])])))
  A.set('can', canV5)
  A.set('assertRole', (allowed) => {
    const u = activeUser()
    if (!u || !allowed.includes(u.role)) throw new Error(`Aksi tidak diizinkan untuk role ${u?.role || 'publik'}`)
  })
  A.set('tenantId', () => {
    const user = activeUser()
    if (user?.role === 'Muzakki') {
      return A.session?.tenantId || db.muzakkiMemberships.find((member) => member.userId === user.id)?.tenantId || null
    }
    return A.session?.tenantId || user?.tenantId || 'TN-ANNUR'
  })

  // Transaction visibility follows the actor recorded on each workflow step.
  // Admin and Pengurus retain institution-wide read access; operational users
  // see only records they entered, verified, or subsequently handled.
  const tenantScoped = A.scoped
  const TRANSACTION_INPUT_ACTOR_FIELDS = ['recordedBy', 'operatorId', 'createdBy', 'inputBy', 'sourceUserId']
  const TRANSACTION_APPROVAL_ACTOR_FIELDS = ['handledBy', 'verifiedBy', 'assignedAmilId', 'approvedBy', 'receivedBy', 'authorizedBy', 'rejectedBy']
  const DEPOSIT_ACTOR_FIELDS = ['createdBy', 'recordedBy', 'verifiedBy', 'stage1By', 'bankCheckedBy', 'reconciledBy', 'receivedBy', 'reviewedBy', 'approvedBy']
  const CORRECTION_ACTOR_FIELDS = ['requestedBy', 'reviewedBy', 'decidedBy', 'approvedBy']

  function actorMatches(record, fields, actor = activeUser()) {
    return Boolean(actor?.id && fields.some((field) => record?.[field] === actor.id))
  }
  function tenantTransactionRecords(tenantId = currentTenantId()) {
    return db.transactions.filter((tx) => tx.tenantId === tenantId)
  }
  function depositTransactionIds(deposit) {
    return Array.isArray(deposit?.transactionIds) ? deposit.transactionIds : []
  }
  function depositHandledByActor(deposit, actor = activeUser()) {
    return Boolean(deposit && actor?.id && deposit.tenantId === actor.tenantId && actorMatches(deposit, DEPOSIT_ACTOR_FIELDS, actor))
  }
  function correctionHandledByActor(correction, actor = activeUser()) {
    return Boolean(correction && actor?.id && correction.tenantId === actor.tenantId && actorMatches(correction, CORRECTION_ACTOR_FIELDS, actor))
  }
  function transactionLinkedToActorDeposit(tx, actor = activeUser()) {
    if (!tx || !actor?.id) return false
    return db.deposits.some((deposit) => deposit.tenantId === tx.tenantId
      && depositTransactionIds(deposit).includes(tx.id)
      && depositHandledByActor(deposit, actor))
  }
  function transactionLinkedToActorDistribution(tx, actor = activeUser()) {
    if (!tx || !actor?.id) return false
    return db.distributions.some((distribution) => {
      if (distribution.tenantId !== tx.tenantId) return false
      const linked = distribution.transactionId === tx.id
        || (Array.isArray(distribution.transactionIds) && distribution.transactionIds.includes(tx.id))
      if (!linked) return false
      const batch = db.batches.find((item) => item.id === distribution.batchId && item.tenantId === tx.tenantId)
      return distribution.deliveredBy === actor.id || batch?.volunteerId === actor.id
    }) || db.batches.some((batch) => batch.tenantId === tx.tenantId
      && batch.volunteerId === actor.id
      && (Array.isArray(batch.transactionIds) ? batch.transactionIds.includes(tx.id) : batch.transactionId === tx.id))
  }
  function canViewTransaction(tx, actor = activeUser()) {
    if (!tx || tx.tenantId !== currentTenantId()) return false
    if (!actor) return true
    if (['Admin', 'Pengurus'].includes(actor.role)) return true
    if (actor.role === 'Muzakki') return false // Personal history uses its separate membership guard.
    const enteredByActor = actorMatches(tx, TRANSACTION_INPUT_ACTOR_FIELDS, actor)
    const approvedByActor = actorMatches(tx, TRANSACTION_APPROVAL_ACTOR_FIELDS, actor)
    if (actor.role === 'Operator') return enteredByActor
    if (actor.role === 'Amil') return enteredByActor || approvedByActor
    if (actor.role === 'Bendahara') return enteredByActor || approvedByActor || transactionLinkedToActorDeposit(tx, actor)
    if (actor.role === 'Relawan') return enteredByActor || approvedByActor || transactionLinkedToActorDistribution(tx, actor)
    return false
  }
  function canViewDeposit(deposit, actor = activeUser()) {
    if (!deposit || deposit.tenantId !== currentTenantId()) return false
    if (!actor || ['Admin', 'Pengurus'].includes(actor.role)) return true
    if (actor.role === 'Bendahara') return depositHandledByActor(deposit, actor)
    if (['Operator', 'Amil'].includes(actor.role)) {
      return depositTransactionIds(deposit).some((id) => {
        const tx = db.transactions.find((item) => item.id === id && item.tenantId === deposit.tenantId)
        return canViewTransaction(tx, actor)
      })
    }
    return false
  }
  function scopedWithActorVisibility(collection) {
    const records = tenantScoped(collection)
    const actor = activeUser()
    if (!actor) return records
    if (collection === 'transactions') return records.filter((tx) => canViewTransaction(tx, actor))
    if (collection === 'deposits') return records.filter((deposit) => canViewDeposit(deposit, actor))
    if (collection === 'corrections' && ['Operator', 'Amil'].includes(actor.role)) {
      return records.filter((correction) => {
        if (correctionHandledByActor(correction, actor)) return true
        const tx = db.transactions.find((item) => item.id === correction.transactionId && item.tenantId === correction.tenantId)
        return canViewTransaction(tx, actor)
      })
    }
    if (collection === 'batches' && actor.role === 'Relawan') return records.filter((batch) => batch.volunteerId === actor.id)
    if (collection === 'distributions' && actor.role === 'Relawan') {
      const assignedBatchIds = new Set(db.batches.filter((batch) => batch.tenantId === actor.tenantId && batch.volunteerId === actor.id).map((batch) => batch.id))
      return records.filter((distribution) => distribution.deliveredBy === actor.id || assignedBatchIds.has(distribution.batchId))
    }
    return records
  }
  A.set('scoped', scopedWithActorVisibility)
  window.__SIZISNUR_TRANSACTION_ACCESS = Object.freeze({
    canView: canViewTransaction,
    visible: () => scopedWithActorVisibility('transactions'),
    tenantRecords: () => tenantTransactionRecords(),
    lookupForAmilVerification: (value) => tenantTransactionRecords().find((tx) => tx.id === value || tx.serial === value) || null,
  })

  function saveSession() {
    if (!A.session) return
    const key = 'sizisnur_demo_session_v5'
    try {
      ;(A.session.remember ? window.localStorage : window.sessionStorage).setItem(key, JSON.stringify(A.session))
    } catch (_) { /* Storage may be unavailable in a private browser context */ }
  }
  const rawLogin = A.login
  A.set('login', (uid, remember = false) => {
    const previousUser = activeUser()
    if (previousUser?.role === 'Amil' && previousUser.id !== uid) closeAmilShift(previousUser, 'account-switch')
    rawLogin(uid, remember)
    const u = activeUser()
    if (!u) return
    const membership = db.muzakkiMemberships.find((x) => x.userId === uid)
    if (u.role === 'Muzakki') A.session.tenantId = membership?.tenantId || null
    else A.session.tenantId = u.tenantId
    state.page = u.role === 'Muzakki' ? 'my-zis' : 'dashboard'
    saveSession()
    A.render()
  })
  if (A.session && activeUser()?.role === 'Muzakki') {
    const membership = db.muzakkiMemberships.find((x) => x.userId === A.session.userId && x.tenantId === A.session.tenantId)
    if (!membership) A.session.tenantId = db.muzakkiMemberships.find((x) => x.userId === A.session.userId)?.tenantId || null
  }

  // SHA-256 implementation keeps the prototype checksum deterministic without external libraries.
  function hashAudit(value) {
    const text = unescape(encodeURIComponent(String(value)))
    const bytes = Array.from(text, (char) => char.charCodeAt(0))
    const bitLength = bytes.length * 8
    bytes.push(0x80)
    while ((bytes.length % 64) !== 56) bytes.push(0)
    const high = Math.floor(bitLength / 0x100000000), low = bitLength >>> 0
    for (let i = 3; i >= 0; i -= 1) bytes.push((high >>> (i * 8)) & 255)
    for (let i = 3; i >= 0; i -= 1) bytes.push((low >>> (i * 8)) & 255)
    const k = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ]
    const h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]
    const rotr = (x, n) => (x >>> n) | (x << (32 - n))
    for (let offset = 0; offset < bytes.length; offset += 64) {
      const w = new Uint32Array(64)
      for (let i = 0; i < 16; i += 1) { const j = offset + i * 4; w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0 }
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
      }
      let [a,b,c,d,e,f,g,hh] = h
      for (let i = 0; i < 64; i += 1) {
        const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
        const ch = (e & f) ^ (~e & g)
        const t1 = (hh + s1 + ch + k[i] + w[i]) >>> 0
        const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
        const maj = (a & b) ^ (a & c) ^ (b & c)
        const t2 = (s0 + maj) >>> 0
        hh=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0
      }
      const values = [a,b,c,d,e,f,g,hh]
      for (let i = 0; i < 8; i += 1) h[i] = (h[i] + values[i]) >>> 0
    }
    return h.map((x) => x.toString(16).padStart(8, '0')).join('')
  }
  function verifyAuditChain() {
    const entries = A.scoped('audit').slice().reverse()
    let prev = 'GENESIS'
    const errors = []
    entries.forEach((item, index) => {
      const payload = `${prev}|${item.id}|${item.at}|${item.by}|${item.type}|${item.detail}`
      const expected = hashAudit(payload)
      if (item.prevHash !== prev || item.hash !== expected) errors.push(index + 1)
      prev = item.hash || expected
    })
    return { valid: errors.length === 0, errors, count: entries.length, head: prev }
  }
  A.set('auditHash', hashAudit)
  A.set('auditVerify', verifyAuditChain)
  const rawAud = A.aud
  A.aud = (type, detail) => {
    const previous = A.scoped('audit')[0]?.hash || 'GENESIS'
    const entry = { id: newId('AU'), tenantId: currentTenantId(), at: timestamp(), by: activeUser()?.name || 'Sistem Demo', type, detail, prevHash: previous }
    entry.hash = hashAudit(`${previous}|${entry.id}|${entry.at}|${entry.by}|${entry.type}|${entry.detail}`)
    db.audit.unshift(entry)
    A.persist()
    return entry
  }
  // One-time migration from the earlier demo checksum to SHA-256 per tenant.
  if (db.auditAlgorithm !== 'SHA-256-v1') {
    const tenants = [...new Set(db.audit.map((x) => x.tenantId || 'TN-ANNUR'))]
    tenants.forEach((tenantId) => {
      const entries = db.audit.filter((x) => (x.tenantId || 'TN-ANNUR') === tenantId).slice().reverse().sort((a, b) => String(a.at).localeCompare(String(b.at)))
      let previous = 'GENESIS'
      entries.forEach((item) => {
        item.tenantId ||= tenantId
        item.prevHash = previous
        item.hash = hashAudit(`${previous}|${item.id}|${item.at}|${item.by}|${item.type}|${item.detail}`)
        previous = item.hash
      })
    })
    db.auditAlgorithm = 'SHA-256-v1'
  }
  function backfillAudit() {
    const entries = A.scoped('audit').slice().reverse()
    let previous = entries.length > 1 ? entries[entries.length - 2].hash || 'GENESIS' : 'GENESIS'
    const latest = entries[entries.length - 1]
    if (latest && !latest.hash) {
      latest.prevHash = previous
      latest.hash = hashAudit(`${previous}|${latest.id}|${latest.at}|${latest.by}|${latest.type}|${latest.detail}`)
    }
  }

  function enqueueSync(type, payload = {}) {
    const eventTenantId = payload.tenantId || currentTenantId()
    const relation = {
      transactionId: 'transactions', distributionId: 'distributions', ticketId: 'supportTickets',
      depositId: 'deposits', shiftId: 'shiftSessions', correctionId: 'corrections',
      allocationId: 'allocations', batchId: 'batches', mustahikId: 'mustahiks', userId: 'users',
      membershipId: 'muzakkiMemberships', personId: 'persons', accountId: 'accounts', tenantId: 'tenants',
    }
    const records = {}
    Object.entries(relation).forEach(([key, collection]) => {
      const id = payload[key]
      if (!id) return
      const item = db[collection]?.find((x) => x.id === id && (
        x.tenantId === eventTenantId ||
        collection === 'accounts' && x.userId === (payload.userId || activeUser()?.id) ||
        collection === 'users' && x.id === (payload.userId || activeUser()?.id) && x.tenantId === eventTenantId ||
        collection === 'tenants' && x.id === eventTenantId
      ))
      if (item) records[collection] = item
    })
    const tx = records.transactions
    const relatedTransactionId = records.corrections?.transactionId
    if (relatedTransactionId && !records.transactions) {
      const relatedTx = db.transactions.find((x) => x.id === relatedTransactionId && x.tenantId === eventTenantId)
      if (relatedTx) records.transactions = relatedTx
    }
    if (Array.isArray(records.deposits?.transactionIds)) {
      records.transactionItems = db.transactions.filter((x) => records.deposits.transactionIds.includes(x.id) && x.tenantId === eventTenantId)
    }
    const relatedBatchId = records.distributions?.batchId
    if (relatedBatchId && !records.batches) {
      const relatedBatch = db.batches.find((x) => x.id === relatedBatchId && x.tenantId === eventTenantId)
      if (relatedBatch) records.batches = relatedBatch
    }
    const relatedAllocationId = records.distributions?.allocationId || records.batches?.allocationId
    if (relatedAllocationId && !records.allocations) {
      const relatedAllocation = db.allocations.find((x) => x.id === relatedAllocationId && x.tenantId === eventTenantId)
      if (relatedAllocation) records.allocations = relatedAllocation
    }
    const relatedMustahikId = records.distributions?.mustahikId || payload.mustahikId
    if (relatedMustahikId && !records.mustahiks) {
      const relatedMustahik = db.mustahiks.find((x) => x.id === relatedMustahikId && x.tenantId === eventTenantId)
      if (relatedMustahik) records.mustahiks = relatedMustahik
    }
    const personId = tx?.personId || payload.personId || records.muzakkiMemberships?.personId || records.mustahiks?.personId
    if (personId) {
      const person = db.persons.find((x) => x.id === personId && x.tenantId === eventTenantId)
      if (person) records.persons = person
    }
    if (Array.isArray(payload.householdItems)) records.households = payload.householdItems.filter((x) => x.accountId === payload.accountId)
    const accountId = tx?.accountId || records.users?.accountId || payload.accountId
    if (accountId && !records.accounts) {
      const account = db.accounts.find((x) => x.id === accountId && x.userId === (payload.userId || activeUser()?.id))
      if (account) records.accounts = account
    }
    const userId = payload.userId || records.muzakkiMemberships?.userId || records.supportTickets?.userId || records.shiftSessions?.amilId || tx?.accountUserId
    if (userId && !records.users) {
      const user = db.users.find((x) => x.id === userId && x.tenantId === eventTenantId)
      if (user) records.users = user
    }
    db.syncQueue.push({ id: newId('SQ'), tenantId: eventTenantId, type, schemaVersion: 5, createdAt: timestamp(), payload, records })
    A.persist()
    updateConnectionBadge()
    trySync()
  }
  async function trySync() {
    const base = window.SIZISNUR_API_BASE
    const tenantQueue = db.syncQueue.filter((event) => event.tenantId === currentTenantId())
    if (!base || !nav.onLine || !tenantQueue.length || typeof fetch !== 'function') return
    try {
      const response = await fetch(`${String(base).replace(/\/$/, '')}/sync`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: currentTenantId(), schemaVersion: 5, events: tenantQueue }),
      })
      if (response.ok) {
        const acknowledgement = await response.json().catch(() => null)
        const accepted = new Set(Array.isArray(acknowledgement?.acknowledgedEventIds) ? acknowledgement.acknowledgedEventIds : [])
        if (accepted.size) {
          db.syncQueue = db.syncQueue.filter((event) => !accepted.has(event.id))
          db.lastCloudSyncAt = timestamp()
          A.persist()
        }
        updateConnectionBadge()
      }
    } catch (_) { updateConnectionBadge() }
  }
  function updateConnectionBadge() {
    const isOnline = Boolean(nav.onLine)
    const badge = $('offline-state')
    const connection = $('hero-connection-state')
    const mode = $('sync-mode-state')
    const queue = $('local-queue-count')
    const tenantQueueLength = db.syncQueue.filter((event) => event.tenantId === currentTenantId()).length

    if (badge) badge.textContent = isOnline ? 'Online' : 'Offline'
    if (connection) {
      const connectionState = isOnline ? 'online' : 'offline'
      if (connection.dataset) connection.dataset.connectionState = connectionState
      else if (typeof connection.setAttribute === 'function') connection.setAttribute('data-connection-state', connectionState)
    }
    if (mode) {
      mode.textContent = window.SIZISNUR_API_BASE
        ? 'Sinkronisasi server terkonfigurasi'
        : (isOnline ? 'Mode lokal · tanpa server' : 'Tersimpan di perangkat ini')
    }
    if (queue) queue.textContent = String(tenantQueueLength)
  }
  window.addEventListener('online', () => { updateConnectionBadge(); trySync() })
  window.addEventListener('offline', updateConnectionBadge)

  function memberForUser(userId = activeUser()?.id, tenantId = currentTenantId()) {
    return db.muzakkiMemberships.find((x) => x.userId === userId && x.tenantId === tenantId) || null
  }
  function accountForUser(userId = activeUser()?.id) {
    return db.accounts.find((x) => x.userId === userId) || null
  }
  function householdForUser(userId = activeUser()?.id) {
    const account = accountForUser(userId)
    return account ? db.households.filter((x) => x.accountId === account.id) : []
  }

  // Tanggungan keluarga melekat pada identitas Muzakki per lembaga, bukan akun login global.
  // Mode "count" menyimpan angka saja agar nama anggota keluarga tetap privat.
  function familyDependentsCount(value) {
    if (!value) return 1
    const count = value.mode === 'count'
      ? Number(value.count || 0)
      : Array.isArray(value.members) ? value.members.length : Number(value.count || 0)
    return Number.isInteger(count) && count > 0 ? Math.min(1000, count) : 1
  }
  function familyDependentsSummary(value) {
    if (!value) return 'Belum diisi · default 1 jiwa saat transaksi fitrah'
    const count = familyDependentsCount(value)
    return value.mode === 'count'
      ? `${count.toLocaleString('id-ID')} jiwa · jumlah saja (nama dirahasiakan)`
      : `${count.toLocaleString('id-ID')} jiwa · ${(Array.isArray(value.members) ? value.members : []).map((item) => `${item.name} (${item.relationship})`).join(', ')}`
  }
  function familyDependentRowMarkup(index, member = {}, disabled = false) {
    return `<div class="dependent-member-row" data-dependent-row>
      <div class="field"><label>Nama lengkap anggota</label><input name="dependentMembers[${index}][name]" data-dependent-member-name value="${esc(member.name || '')}" placeholder="Nama lengkap" ${disabled ? 'disabled' : ''}></div>
      <div class="field"><label>Hubungan keluarga</label><input name="dependentMembers[${index}][relationship]" data-dependent-member-relationship value="${esc(member.relationship || '')}" placeholder="Mis. anak, pasangan, orang tua" ${disabled ? 'disabled' : ''}></div>
      <button type="button" class="btn sm danger" data-dependent-action="remove-row" aria-label="Hapus anggota keluarga" ${disabled ? 'disabled' : ''}>Hapus</button>
    </div>`
  }
  function familyDependentsFields(value = null) {
    const mode = value?.mode === 'named' || value?.mode === 'count' ? value.mode : ''
    const members = mode === 'named' && Array.isArray(value?.members) && value.members.length ? value.members : [{}]
    const count = mode === 'count' ? Number(value.count || 1) : ''
    return `<section class="family-dependent-editor" data-dependent-editor>
      <div class="dependent-editor-heading"><b>Tanggungan keluarga (opsional)</b><span class="tag info">Data identitas Muzakki</span></div>
      <p class="caption">Data ini disimpan pada identitas kepala keluarga/Muzakki di lembaga aktif. Jumlahnya menjadi acuan jumlah jiwa Zakat Fitrah.</p>
      <div class="field"><label>Metode pengisian</label><select name="dependentMode" data-dependent-mode>
        <option value="" ${mode === '' ? 'selected' : ''}>Tidak diisi</option>
        <option value="named" ${mode === 'named' ? 'selected' : ''}>Isi nama lengkap dan hubungan anggota</option>
        <option value="count" ${mode === 'count' ? 'selected' : ''}>Isi jumlah saja (privasi nama keluarga)</option>
      </select></div>
      <div data-dependent-panel="named" ${mode === 'named' ? '' : 'hidden'}>
        <div class="dependent-member-list" data-dependent-member-list>${members.map((member, index) => familyDependentRowMarkup(index, member, mode !== 'named')).join('')}</div>
        <div class="form-actions"><button type="button" class="btn sm" data-dependent-action="add-row" ${mode === 'named' ? '' : 'disabled'}>＋ Tambah anggota</button></div>
        <small class="caption">Setiap nama harus dilengkapi hubungan keluarga. Jumlah nama yang tersimpan menjadi jumlah jiwa Fitrah.</small>
      </div>
      <div class="field" data-dependent-panel="count" ${mode === 'count' ? '' : 'hidden'}><label for="dependent-count">Jumlah tanggungan / jiwa Zakat Fitrah</label><input id="dependent-count" name="dependentCount" data-dependent-count type="number" min="1" max="1000" step="1" value="${esc(count)}" placeholder="Masukkan jumlah" ${mode === 'count' ? '' : 'disabled'}><small class="caption">Hanya angka yang disimpan; nama anggota keluarga tidak diminta.</small></div>
    </section>`
  }
  function toggleFamilyDependentPanels(editor) {
    if (!editor) return
    const mode = editor.querySelector('[data-dependent-mode]')?.value || ''
    editor.querySelectorAll('[data-dependent-panel]').forEach((panel) => {
      const active = panel.dataset.dependentPanel === mode
      panel.hidden = !active
      panel.querySelectorAll('input, select, textarea, button').forEach((control) => {
        if (control.matches('[data-dependent-action="remove-row"], [data-dependent-action="add-row"]')) control.disabled = !active
        else control.disabled = !active
      })
    })
  }
  function parseFamilyDependents(data = {}) {
    const mode = String(data.dependentMode || '')
    if (!mode) return null
    if (mode === 'count') {
      const raw = String(data.dependentCount ?? '').trim()
      if (!raw) return null
      const count = Number(raw)
      if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error('Jumlah tanggungan harus bilangan bulat antara 1 dan 1.000.')
      return { mode: 'count', count, members: [] }
    }
    if (mode === 'named') {
      const indexed = new Map()
      Object.entries(data || {}).forEach(([key, value]) => {
        const match = key.match(/^dependentMembers\[(\d+)\]\[(name|relationship)\]$/)
        if (!match) return
        const index = Number(match[1])
        if (!indexed.has(index)) indexed.set(index, {})
        indexed.get(index)[match[2]] = String(value || '').trim()
      })
      const members = [...indexed.values()].filter((member) => member.name || member.relationship)
      if (!members.length) return null
      if (members.some((member) => !member.name || !member.relationship)) throw new Error('Lengkapi nama dan hubungan keluarga pada setiap anggota, atau hapus baris yang kosong.')
      if (members.length > 1000) throw new Error('Maksimal 1.000 anggota keluarga dapat dicatat.')
      return { mode: 'named', count: members.length, members }
    }
    throw new Error('Pilih metode pengisian tanggungan keluarga yang valid.')
  }
  function familyDependentsDraftCount(editor, fallback = 1) {
    if (!editor) return Math.max(1, Number(fallback) || 1)
    const mode = editor.querySelector('[data-dependent-mode]')?.value || ''
    if (mode === 'count') {
      const raw = Number(editor.querySelector('[data-dependent-count]')?.value || 0)
      return Number.isInteger(raw) && raw > 0 ? Math.min(1000, raw) : 1
    }
    if (mode === 'named') {
      const count = [...editor.querySelectorAll('[data-dependent-row]')].filter((row) => String(row.querySelector('[data-dependent-member-name]')?.value || '').trim()).length
      return Math.max(1, count)
    }
    return Math.max(1, Number(fallback) || 1)
  }
  function setFamilyDependentsEditor(form, value = null) {
    const editor = form?.querySelector?.('[data-dependent-editor]')
    if (!editor) return
    const mode = value?.mode === 'named' || value?.mode === 'count' ? value.mode : ''
    const select = editor.querySelector('[data-dependent-mode]')
    if (select) select.value = mode
    const list = editor.querySelector('[data-dependent-member-list]')
    if (list) {
      const members = mode === 'named' && Array.isArray(value?.members) && value.members.length ? value.members : [{}]
      list.innerHTML = members.map((member, index) => familyDependentRowMarkup(index, member, mode !== 'named')).join('')
    }
    const countInput = editor.querySelector('[data-dependent-count]')
    if (countInput) countInput.value = mode === 'count' ? String(value.count || '') : ''
    toggleFamilyDependentPanels(editor)
    const count = familyDependentsCount(value)
    form.dataset.defaultFitrahCount = String(count)
    form.dataset.syncFitrahCount = value ? 'yes' : 'no'
    const shared = form.querySelector('[data-shared-transaction="yes"]')
    if (shared) { shared.dataset.defaultFitrahCount = String(count); shared.dataset.syncFitrahCount = value ? 'yes' : 'no'; updateSharedTransactionForm(shared) }
  }
  function synchronizeFitrahData(data, targetCount = 1) {
    const rows = parseTransactionLineData(data)
    const fitrahRows = rows.filter((row) => row.category === 'Zakat Fitrah')
    if (!fitrahRows.length) return data
    const count = Math.max(1, Math.min(1000, Number(targetCount) || 1))
    if (fitrahRows.length > count) throw new Error(`Jumlah rincian media Zakat Fitrah (${fitrahRows.length}) melebihi jumlah jiwa tanggungan (${count}). Gabungkan atau kurangi baris Fitrah.`)
    let assigned = 0
    fitrahRows.forEach((row, index) => {
      const remainingRows = fitrahRows.length - index - 1
      let quantity
      if (remainingRows === 0) quantity = count - assigned
      else {
        const desired = Math.max(1, Number(row.jiwa) || 1)
        quantity = Math.min(desired, count - assigned - remainingRows)
        quantity = Math.max(1, quantity)
        assigned += quantity
      }
      row.jiwa = String(quantity)
      if (data[`lines[${row._index}][jiwa]`] !== undefined) data[`lines[${row._index}][jiwa]`] = String(quantity)
      else if (row._index === 0 && data.jiwa !== undefined) data.jiwa = String(quantity)
      if (remainingRows === 0) assigned += quantity
    })
    return data
  }
  function refreshFamilyFitrahCount(form) {
    if (!form) return
    const editor = form.querySelector?.('[data-dependent-editor]')
    const count = familyDependentsDraftCount(editor, form.dataset.defaultFitrahCount)
    const syncEnabled = Boolean(editor?.querySelector('[data-dependent-mode]')?.value)
    form.dataset.defaultFitrahCount = String(count)
    form.dataset.syncFitrahCount = syncEnabled ? 'yes' : 'no'
    const shared = form.querySelector?.('[data-shared-transaction="yes"]')
    if (shared) { shared.dataset.defaultFitrahCount = String(count); shared.dataset.syncFitrahCount = syncEnabled ? 'yes' : 'no'; updateSharedTransactionForm(shared) }
  }
  function expireTransactionIfNeeded(tx, nowMs = Date.now()) {
    if (!tx || tx.status !== 'pending') return false
    const period = db.periods.find((x) => x.id === tx.periodId && x.tenantId === tx.tenantId)
    const expiredByTime = transactionExpiryReached(tx, nowMs)
    const expiredByPeriod = period && ['ditutup', 'closed', 'selesai'].includes(String(period.status || '').toLowerCase())
    if (!expiredByTime && !expiredByPeriod) return false
    tx.status = 'expired'
    tx.expiredAt = timestamp()
    tx.expiryReason = expiredByTime
      ? 'Batas waktu verifikasi Amil selama 2 jam telah berakhir.'
      : 'Periode zakat telah ditutup.'
    A.aud('TRANSAKSI_KEDALUWARSA', `${tx.serial} kedaluwarsa otomatis: ${tx.expiryReason}`)
    return true
  }
  function expirePending() {
    const nowMs = Date.now()
    let changed = false
    db.transactions.forEach((tx) => {
      if (tx.tenantId !== currentTenantId() || tx.status !== 'pending') return
      if (expireTransactionIfNeeded(tx, nowMs)) changed = true
    })
    if (changed) { backfillAudit(); A.persist() }
  }
  function oneTxPerTenantPeriod(accountId, tenantId, periodId, personId = null) {
    let expired = false
    db.transactions.forEach((tx) => {
      if (tx.tenantId !== tenantId || tx.periodId !== periodId || tx.status !== 'pending') return
      if (expireTransactionIfNeeded(tx)) expired = true
    })
    if (expired) { backfillAudit(); A.persist() }
    return db.transactions.some((tx) => tx.tenantId === tenantId && tx.periodId === periodId && statusActive(tx.status) && (
      (accountId && tx.accountId === accountId) || (personId && tx.personId === personId)
    ))
  }
  function tenantLabel(tenantId) { const tenant = db.tenants.find((x) => x.id === tenantId); return tenant ? `${tenant.name} · ${tenant.publicCode || tenant.id}` : tenantId }
  function amilShift(amilId = activeUser()?.id) {
    return db.shiftSessions.find((x) => x.tenantId === currentTenantId() && x.amilId === amilId && x.status === 'open') || null
  }
  const rawTransactionTotals = A.transactionTotals
  function approvedCorrectionDeltas(tx) {
    const approved = db.corrections.filter((item) => item.transactionId === tx.id && item.tenantId === tx.tenantId && item.status === 'disetujui')
    return { count: approved.length, money: sum(approved, 'deltaMoney'), rice: sum(approved, 'deltaRice') }
  }
  function effectiveTotals(tx) {
    const base = rawTransactionTotals(tx)
    const adjustment = approvedCorrectionDeltas(tx)
    return { money: base.money + adjustment.money, rice: base.rice + adjustment.rice }
  }
  const categoryLineKey = (category, type = 'uang') => `${String(category || '').trim()}::${type === 'beras' && category === 'Zakat Fitrah' ? 'beras' : 'uang'}`
  function normalizeCategoryLines(lines = []) {
    const grouped = new Map()
    ;(Array.isArray(lines) ? lines : []).forEach((line) => {
      const category = String(line?.category || '').trim()
      if (!category) return
      const type = line.type === 'beras' && category === 'Zakat Fitrah' ? 'beras' : 'uang'
      const value = Number(line.value ?? line.amount ?? 0)
      if (!Number.isFinite(value)) return
      const key = categoryLineKey(category, type)
      const current = grouped.get(key) || { category, type, value: 0 }
      current.value += value
      grouped.set(key, current)
    })
    return [...grouped.values()].sort((a, b) => a.category.localeCompare(b.category, 'id') || a.type.localeCompare(b.type))
  }
  function rawCategoryLines(tx) { return normalizeCategoryLines(tx?.lines || []) }
  function categoryLineMap(lines = []) { return new Map(normalizeCategoryLines(lines).map((line) => [categoryLineKey(line.category, line.type), { ...line }])) }
  function categoryLedgerTotals(lines = []) {
    return {
      money: sum(lines.filter((line) => line.type === 'uang'), 'value'),
      rice: sum(lines.filter((line) => line.type === 'beras' && line.category === 'Zakat Fitrah'), 'value'),
    }
  }
  function categoryLinesIntegrityErrors(lines, subject = 'Rincian kategori') {
    const errors = []
    const validCategories = new Set(TRANSACTION_CATEGORIES.map(([category]) => category))
    ;(Array.isArray(lines) ? lines : []).forEach((line, index) => {
      const category = String(line?.category || '').trim()
      const type = line?.type || 'uang'
      const value = Number(line?.value ?? line?.amount ?? 0)
      if (!validCategories.has(category)) errors.push({ reason: `${subject}: kategori pada baris ${index + 1} tidak dikenali` })
      if (!['uang', 'beras'].includes(type)) errors.push({ reason: `${subject}: media pada baris ${index + 1} tidak dikenali` })
      if (type === 'beras' && category !== 'Zakat Fitrah') errors.push({ reason: `${subject}: beras pada baris ${index + 1} hanya boleh berasal dari Zakat Fitrah` })
      if (!Number.isFinite(value) || value < 0) errors.push({ reason: `${subject}: nominal pada baris ${index + 1} tidak valid` })
    })
    return errors
  }
  function categorySourceIntegrityErrors(tx) {
    return categoryLinesIntegrityErrors(tx?.lines || [], 'Transaksi sumber')
  }
  function effectiveCategoryLedger(tx) {
    const override = tx?.categoryLedgerOverride
    const hasOverride = Boolean(override)
    const hasOverrideLines = Array.isArray(override?.lines)
    const lines = categoryLineMap(hasOverrideLines ? override.lines : rawCategoryLines(tx))
    const includedCorrectionIds = new Set(Array.isArray(override?.includesCorrectionIds) ? override.includesCorrectionIds : [])
    const approved = db.corrections.filter((item) => item.transactionId === tx?.id && item.tenantId === tx?.tenantId && item.status === 'disetujui')
    const unmapped = []
    const integrityErrors = [
      ...categorySourceIntegrityErrors(tx),
      ...(hasOverride && !hasOverrideLines ? [{ reason: 'Pemetaan sumber dana tidak memiliki daftar rincian kategori yang valid' }] : []),
      ...(hasOverrideLines ? categoryLinesIntegrityErrors(override.lines, 'Pemetaan sumber dana') : []),
    ]
    if (hasOverride && !Array.isArray(override.mappingDeltas)) {
      integrityErrors.push({ reason: 'Riwayat delta pemetaan sumber dana tidak tersedia' })
    } else if (hasOverride) {
      override.mappingDeltas.forEach((delta, index) => {
        const category = String(delta?.category || '').trim()
        const type = delta?.type || 'uang'
        const amount = Number(delta?.delta)
        const knownCategory = TRANSACTION_CATEGORIES.some(([candidate]) => candidate === category)
        if (!knownCategory || !['uang', 'beras'].includes(type) || (type === 'beras' && category !== 'Zakat Fitrah') || !Number.isFinite(amount)) {
          integrityErrors.push({ reason: `Riwayat delta pemetaan baris ${index + 1} tidak valid` })
        }
      })
    }
    approved.forEach((correction) => {
      if (includedCorrectionIds.has(correction.id)) return
      if (!Array.isArray(correction.categoryDeltas)) {
        unmapped.push(correction)
        return
      }
      correction.categoryDeltas.forEach((delta) => {
        const category = String(delta?.category || '').trim()
        const type = delta?.type || 'uang'
        const amount = Number(delta?.delta || 0)
        const knownCategory = TRANSACTION_CATEGORIES.some(([candidate]) => candidate === category)
        if (!knownCategory || !['uang', 'beras'].includes(type) || (type === 'beras' && category !== 'Zakat Fitrah') || !Number.isFinite(amount)) {
          integrityErrors.push({ correctionId: correction.id, reason: 'Rincian delta kategori tidak valid atau melanggar media sumber' })
          return
        }
        const key = categoryLineKey(category, type)
        const current = lines.get(key) || { category, type, value: 0 }
        current.value += amount
        if (current.value < -0.001) integrityErrors.push({ correctionId: correction.id, reason: `Saldo kategori ${category} menjadi negatif` })
        if (Math.abs(current.value) <= 0.001) current.value = 0
        lines.set(key, current)
      })
    })
    const normalized = [...lines.values()].filter((line) => line.value > 0.001)
      .sort((a, b) => a.category.localeCompare(b.category, 'id') || a.type.localeCompare(b.type))
    const totals = categoryLedgerTotals(normalized)
    const effective = effectiveTotals(tx)
    if (!unmapped.length && (!amountMatches(totals.money, effective.money) || !amountMatches(totals.rice, effective.rice))) {
      integrityErrors.push({ reason: 'Jumlah buku sumber dana per kategori tidak sama dengan total transaksi efektif' })
    }
    return { lines: normalized, unmapped, integrityErrors, totals, mapped: !unmapped.length && !integrityErrors.length }
  }
  function correctionCategoryDescriptors(tx) {
    const period = db.periods.find((item) => item.id === tx?.periodId && item.tenantId === tx?.tenantId)
    const hasFitrah = period?.isRamadan === true || (tx?.lines || []).some((line) => line.category === 'Zakat Fitrah')
    return TRANSACTION_INPUT_COMBINATIONS.filter((item) => item.category !== 'Zakat Fitrah' || hasFitrah)
      .map((item) => ({ category: item.category, type: item.type, label: `${item.category} · ${item.type === 'beras' ? 'Beras (kg)' : 'Uang (Rp)'}` }))
  }
  function categoryLinesForDescriptors(lines, descriptors) {
    const map = categoryLineMap(lines)
    return descriptors.map((descriptor) => ({
      category: descriptor.category, type: descriptor.type,
      value: Number(map.get(categoryLineKey(descriptor.category, descriptor.type))?.value || 0),
    }))
  }
  function readCorrectionCategoryTargets(data, descriptors) {
    return descriptors.map((descriptor, index) => {
      const raw = data[`category_${index}`]
      const value = descriptor.type === 'beras' ? toKg(raw ?? '0') : toNumber(raw ?? '0')
      if (value < 0) throw new Error(`Nominal ${descriptor.label} tidak boleh negatif`)
      return { category: descriptor.category, type: descriptor.type, value: descriptor.type === 'uang' ? Math.round(value) : Math.round(value * 100) / 100 }
    })
  }
  function categoryTargetTotals(lines) { return categoryLedgerTotals(lines) }
  function categoryLineDeltas(currentLines, targetLines) {
    const current = categoryLineMap(currentLines)
    const target = categoryLineMap(targetLines)
    const keys = new Set([...current.keys(), ...target.keys()])
    const deltas = []
    keys.forEach((key) => {
      const before = current.get(key) || target.get(key)
      const after = target.get(key) || current.get(key)
      const delta = Number(after?.value || 0) - Number(before?.value || 0)
      if (Math.abs(delta) > 0.001) deltas.push({ category: after.category, type: after.type, delta: after.type === 'uang' ? Math.round(delta) : Math.round(delta * 100) / 100 })
    })
    return deltas
  }
  function categoryDeltaTotals(deltas) {
    return {
      money: sum(deltas.filter((item) => item.type === 'uang'), (item) => item.delta),
      rice: sum(deltas.filter((item) => item.type === 'beras' && item.category === 'Zakat Fitrah'), (item) => item.delta),
    }
  }
  function transactionCategoryAdjustmentLines(tx) {
    const override = tx?.categoryLedgerOverride
    const includedCorrectionIds = new Set(Array.isArray(override?.includesCorrectionIds) ? override.includesCorrectionIds : [])
    const totals = new Map()
    const addDelta = (item) => {
      const category = String(item?.category || '').trim()
      if (!category) return
      const type = item.type === 'beras' && category === 'Zakat Fitrah' ? 'beras' : 'uang'
      const key = categoryLineKey(category, type)
      const row = totals.get(key) || { category, type, delta: 0 }
      row.delta += Number(item.delta || 0)
      totals.set(key, row)
    }
    ;(override?.mappingDeltas || []).forEach(addDelta)
    db.corrections.filter((item) => item.transactionId === tx?.id && item.tenantId === tx?.tenantId && item.status === 'disetujui' && !includedCorrectionIds.has(item.id))
      .forEach((correction) => (correction.categoryDeltas || []).forEach(addDelta))
    return { mapped: !effectiveCategoryLedger(tx).unmapped.length && !effectiveCategoryLedger(tx).integrityErrors.length,
      lines: [...totals.values()].filter((item) => Math.abs(item.delta) > 0.001) }
  }
  function placeAllocationCorrectionHolds(tx, correctionId, deltas, reason) {
    const reducedCategories = [...new Set(deltas.filter((item) => Number(item.delta) < -0.001).map((item) => item.category))]
    if (!reducedCategories.length) return []
    const impacted = db.allocations.filter((allocation) => allocation.tenantId === tx.tenantId && allocation.periodId === tx.periodId
      && reducedCategories.includes(allocation.fundCategory)
      && !['ditolak', 'batal', 'expired'].includes(allocation.status))
    impacted.forEach((allocation) => {
      if (allocation.correctionHold) {
        allocation.correctionHoldHistory ||= []
        allocation.correctionHoldHistory.push({ ...allocation.correctionHold, supersededAt: timestamp(), supersededByCorrectionId: correctionId })
      }
      allocation.correctionHold = {
        correctionId, category: allocation.fundCategory, at: timestamp(), by: activeUser()?.id || null,
        reason: reason || 'Saldo kategori berkurang setelah koreksi transaksi',
        treasurerReviewedAt: null, treasurerReviewedBy: null, treasurerNote: '',
        managerReviewedAt: null, managerReviewedBy: null, managerNote: '',
      }
      allocation.correctionHoldHistory ||= []
    })
    return impacted
  }
  function assertAllocationNotCorrectionHeld(allocation) {
    if (allocation?.correctionHold && !allocation.correctionHold.releasedAt) {
      throw new Error(`Alokasi ${allocation.id} ditahan setelah koreksi sumber dana ${allocation.correctionHold.category}. Penyaluran baru hanya dapat dilanjutkan setelah tinjauan Bendahara dan Pengurus selesai.`)
    }
    return true
  }
  A.set('transactionTotals', effectiveTotals)

  // Keep the stored source enum stable for workflow rules. This display label
  // records who initiated the transaction without changing cancellation logic.
  function transactionNameInitials(name) {
    const words = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[A-Za-z]+/g) || []
    return words.map((word) => word[0]).join('').toUpperCase() || '—'
  }
  function formatTransactionSourceLabel(channel, name) {
    const labels = {
      amil: 'Amil', counter: 'Konter', operator: 'Konter',
      'self-service': 'Mandiri', mandiri: 'Mandiri',
      'public-intake': 'Publik', publik: 'Publik',
    }
    const label = labels[String(channel || '').toLowerCase()] || 'Sumber lama'
    return `${label} (${transactionNameInitials(name)})`
  }
  function transactionSourceLabel(tx) {
    if (!tx) return 'Sumber lama (—)'
    if (String(tx.sourceLabel || '').trim()) return String(tx.sourceLabel).trim()

    const person = db.persons.find((item) => item.id === tx.personId && item.tenantId === tx.tenantId)
    if (tx.source === 'self-service') return formatTransactionSourceLabel('self-service', person?.name || '')
    if (tx.source === 'public-intake') return formatTransactionSourceLabel('public-intake', person?.name || '')

    const findTenantUser = (id) => db.users.find((item) => item.id === id && item.tenantId === tx.tenantId)
    const recordedByUser = findTenantUser(tx.recordedBy)
    const operatorUser = findTenantUser(tx.operatorId)
    const creator = [recordedByUser, operatorUser].find((item) => ['Amil', 'Operator'].includes(item?.role)) || recordedByUser || operatorUser
    const serial = String(tx.serial || '')

    // A known creator role takes precedence over legacy serial conventions.
    if (creator?.role === 'Amil') return formatTransactionSourceLabel('amil', creator.name)
    if (creator?.role === 'Operator') return formatTransactionSourceLabel('operator', creator.name)

    if (['counter', 'operator'].includes(tx.source)) {
      if (/^AM-/i.test(serial)) {
        const actor = findTenantUser(tx.handledBy) || findTenantUser(tx.assignedAmilId)
        return formatTransactionSourceLabel('amil', actor?.name)
      }
      if (/^OP-/i.test(serial)) {
        const actor = findTenantUser(tx.operatorId) || (creator?.role === 'Operator' ? creator : null)
        return formatTransactionSourceLabel('operator', actor?.name)
      }
      return 'Sumber lama (—)'
    }

    // Legacy records did not always persist their source enum. Use the old
    // serial / operator reference when it is conclusive; otherwise don't invent
    // an actor for historical data that cannot be attributed reliably.
    if (/^AM-/i.test(serial)) {
      const actor = findTenantUser(tx.handledBy) || findTenantUser(tx.assignedAmilId)
      return formatTransactionSourceLabel('amil', actor?.name)
    }
    if (tx.operatorId || /^OP-/i.test(serial)) {
      const actor = findTenantUser(tx.operatorId)
      return formatTransactionSourceLabel('operator', actor?.name)
    }
    if (/^MS-/i.test(serial)) return formatTransactionSourceLabel('self-service', person?.name || '')
    if (/^PU-/i.test(serial)) return formatTransactionSourceLabel('public-intake', person?.name || '')
    return 'Sumber lama (—)'
  }
  // The source badge reuses the existing attribution rules above. It only adds
  // a profile preview when an explicit person/user relation identifies the actor.
  function transactionSourceMarkup(tx) {
    const label = transactionSourceLabel(tx)
    if (!tx) return esc(label)
    const person = db.persons.find((item) => item.id === tx.personId && item.tenantId === tx.tenantId)
    const findTenantUser = (id) => id ? db.users.find((item) => item.id === id && item.tenantId === tx.tenantId) : null
    const serial = String(tx.serial || '')
    const source = String(tx.source || '').toLowerCase()
    if (source === 'self-service' || /^MS-/i.test(serial)) {
      const accountUser = findTenantUser(tx.accountUserId) || findTenantUser(tx.accountUser?.userId) || db.users.find((item) => item.tenantId === tx.tenantId && item.role === 'Muzakki' && item.personId === person?.id)
      if (!person && !accountUser) return esc(label)
      const profile = {
        ...(person || accountUser),
        name: person?.name || accountUser?.name || 'Muzakki',
        callName: person?.callName || accountUser?.callName || '',
        photoUrl: accountUser?.photoUrl || person?.photoUrl || '',
        role: accountUser?.role || 'Muzakki',
      }
      return A.identityPeekMarkup(profile, label, profile.role)
    }
    if (source === 'public-intake' || /^PU-/i.test(serial)) {
      return person ? A.identityPeekMarkup(person, label, 'Publik') : esc(label)
    }
    const recordedByUser = findTenantUser(tx.recordedBy)
    const operatorUser = findTenantUser(tx.operatorId)
    const creator = [recordedByUser, operatorUser].find((item) => ['Amil', 'Operator'].includes(item?.role)) || recordedByUser || operatorUser
    let actor = ['Amil', 'Operator'].includes(creator?.role) ? creator : null
    if (!actor && ['counter', 'operator'].includes(source)) {
      if (/^AM-/i.test(serial)) actor = findTenantUser(tx.handledBy) || findTenantUser(tx.assignedAmilId)
      else if (/^OP-/i.test(serial)) actor = findTenantUser(tx.operatorId) || (creator?.role === 'Operator' ? creator : null)
    }
    if (!actor && /^AM-/i.test(serial)) actor = findTenantUser(tx.handledBy) || findTenantUser(tx.assignedAmilId)
    if (!actor && (tx.operatorId || /^OP-/i.test(serial))) actor = findTenantUser(tx.operatorId)
    return actor ? A.identityPeekMarkup(actor, label) : esc(label)
  }
  window.__SIZISNUR_FUND_POLICY = {
    distributableCategories: () => DISTRIBUTABLE_FUND_CATEGORIES.slice(),
    archiveOnlyCategories: () => ARCHIVE_ONLY_FUND_CATEGORIES.slice(),
    allowedDistributionCategories: (period) => DISTRIBUTABLE_FUND_CATEGORIES.filter((category) => distributionCategoryAllowed(category, period)),
    eligibleAsnaf: (category) => category === 'Zakat Fitrah' ? [...ALL_ZAKAT_ASNAF] : (category === 'Fidyah' || category === 'Kafarat' ? [...POOR_ASNAF] : []),
    allowsRecipient: (category, asnaf) => distributionAsnafAllowed(category, { status: 'terverifikasi', finalStatus: asnaf }),
    allocationHasSupportedFund,
    categoryLedger: (tx) => effectiveCategoryLedger(tx),
    sourceCategoryBalances: (periodId) => reconciledCategorySourceBalances(periodId),
    categoryBalances: (periodId) => distributionFundBalances(periodId),
  }
  window.__SIZISNUR_TRANSACTION_SOURCE_LABEL = transactionSourceLabel
  window.__SIZISNUR_FORMAT_TRANSACTION_SOURCE_LABEL = formatTransactionSourceLabel

  function revisedMetrics() {
    const period = currentPeriod() || A.scoped('periods')[0]
    const visibleTransactions = A.scoped('transactions').filter((x) => x.periodId === period?.id)
    // Bendahara's institution-wide balance remains shared accounting data.
    // Transaction rows shown elsewhere still use the Bendahara's own handover
    // records, while the balance used by allocation must include every
    // reconciled source in the institution.
    const financeTransactions = activeUser()?.role === 'Bendahara'
      ? tenantTransactionRecords()
      : visibleTransactions
    const transactions = financeTransactions.filter((x) => x.periodId === period?.id && statusActive(x.status))
    const visibleActiveTransactions = visibleTransactions.filter((x) => statusActive(x.status))
    // Paid hanya menandai pembayaran yang disahkan Amil. Status Terverifikasi
    // untuk laporan/dashboard berasal dari berita acara yang lulus rekonsiliasi Bendahara.
    const amilAuthorized = transactions.filter((x) => ['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(x.status))
    const deposits = (activeUser()?.role === 'Bendahara' ? tenantScoped('deposits') : A.scoped('deposits')).filter((x) => x.periodId === period?.id)
    const reconciledDeposits = deposits.filter((x) => x.status === 'terverifikasi')
    const reconciledTransactionIds = new Set(reconciledDeposits.flatMap((x) => Array.isArray(x.transactionIds) ? x.transactionIds : []))
    const reconciled = transactions.filter((x) => reconciledTransactionIds.has(x.id))
    const allocations = A.scoped('allocations').filter((x) => x.periodId === period?.id && x.status === 'disetujui')
    const ledgerAllocations = allocations.filter((x) => x.source !== 'workbook-1447')
    const workbookAllocations = allocations.filter((x) => x.source === 'workbook-1447')
    const distributions = A.scoped('distributions').filter((x) => x.periodId === period?.id && x.status === 'tersalurkan')
    return {
      p: period, t: visibleActiveTransactions, v: visibleActiveTransactions.filter((x) => ['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(x.status)),
      deposits, reconciledDeposits, reconciledTransactions: reconciled,
      a: allocations, aLedger: ledgerAllocations, aWorkbook: workbookAllocations, d: distributions,
      received: sum(transactions, (x) => effectiveTotals(x).money), rice: sum(transactions, (x) => effectiveTotals(x).rice),
      verified: sum(amilAuthorized, (x) => effectiveTotals(x).money), verifiedRice: sum(amilAuthorized, (x) => effectiveTotals(x).rice),
      reconciled: sum(reconciled, (x) => effectiveTotals(x).money), reconciledRice: sum(reconciled, (x) => effectiveTotals(x).rice),
      allocated: sum(allocations, (x) => sum(x.items || [], 'money') + Number(x.balanceMoney || 0)),
      allocatedRice: sum(allocations, (x) => sum(x.items || [], 'rice') + Number(x.balanceRiceKg || 0)),
      allocatedLedger: sum(ledgerAllocations, (x) => sum(x.items || [], 'money') + Number(x.balanceMoney || 0)),
      allocatedRiceLedger: sum(ledgerAllocations, (x) => sum(x.items || [], 'rice') + Number(x.balanceRiceKg || 0)),
      allocatedWorkbook: sum(workbookAllocations, (x) => sum(x.items || [], 'money') + Number(x.balanceMoney || 0)),
      allocatedRiceWorkbook: sum(workbookAllocations, (x) => sum(x.items || [], 'rice') + Number(x.balanceRiceKg || 0)),
      sent: sum(distributions, 'money'), sentRice: sum(distributions, 'rice'),
      jiwa: sum(transactions, transactionFitrahQuantity), people: new Set(transactions.map((x) => x.personId)).size,
    }
  }
  A.set('metrics', revisedMetrics)

  function statusPill(status, context = 'generic') {
    const labels = {
      pending: 'Menunggu Amil', paid: 'Paid · disahkan Amil', disetor: 'Diserahkan Bendahara',
      kas_diterima: 'Kas diterima', terverifikasi: context === 'transaction' || context === 'deposit' ? 'Terverifikasi Bendahara' : 'Terverifikasi',
      expired: 'Kedaluwarsa', selisih_bank: 'Selisih rekening', batal: 'Dibatalkan',
      menunggu: context === 'correction' ? 'Menunggu keputusan Bendahara' : 'Menunggu',
      disetujui: context === 'correction' ? 'Disetujui Bendahara' : 'Disetujui',
      ditolak: context === 'correction' ? 'Ditolak Bendahara' : 'Ditolak petugas',
      dibatalkan: 'Dibatalkan pemohon',
    }
    return `<span class="tag ${['paid', 'kas_diterima', 'terverifikasi', 'tersalurkan', 'disetujui'].includes(status) ? 'ok' : ['pending', 'menunggu', 'disetor', 'draf', 'diajukan'].includes(status) ? 'warn' : ['expired', 'batal', 'selisih', 'selisih_bank', 'ditolak', 'dibatalkan'].includes(status) ? 'bad' : 'info'}">${esc(labels[status] || String(status || '—').replaceAll('_', ' '))}</span>`
  }
  function mustahikRecordForPerson(personId, tenantId = currentTenantId()) {
    return (db.mustahiks || []).find((item) => item.personId === personId && item.tenantId === tenantId && String(item.status || '').toLowerCase() === 'terverifikasi') || null
  }
  function transactionPayerTypeFromLines(lines = []) {
    const categories = (lines || []).map((line) => String(line?.category || ''))
    return categories.some((category) => ZAKAT_TRANSACTION_CATEGORIES.has(category)) ? 'muzakki' : 'mufdi_munfiq'
  }
  function transactionPayerType(tx) {
    if (['muzakki', 'mufdi_munfiq'].includes(tx?.payerType)) return tx.payerType
    const lines = Array.isArray(tx?.lines) ? tx.lines : []
    if (lines.length) {
      if (lines.some((line) => ZAKAT_TRANSACTION_CATEGORIES.has(String(line?.category || '')))) return 'muzakki'
      if (lines.some((line) => NON_ZAKAT_PAYER_CATEGORIES.has(String(line?.category || '')))) return 'mufdi_munfiq'
    }
    return mustahikRecordForPerson(tx?.personId, tx?.tenantId || currentTenantId()) ? 'mufdi_munfiq' : 'muzakki'
  }
  function transactionPayerLabel(tx) { return transactionPayerType(tx) === 'mufdi_munfiq' ? 'Mufdi/Munfiq' : 'Muzakki' }
  function transactionHasZakat(tx) {
    const lines = Array.isArray(tx?.lines) ? tx.lines : []
    return lines.some((line) => ZAKAT_TRANSACTION_CATEGORIES.has(String(line?.category || ''))) || (!lines.length && transactionPayerType(tx) === 'muzakki')
  }
  function transactionFitrahQuantity(tx) {
    const lines = Array.isArray(tx?.lines) ? tx.lines : []
    if (lines.length) {
      const fitrahLines = lines.filter((line) => String(line?.category || '') === 'Zakat Fitrah')
      if (!fitrahLines.length) return 0
      const explicitQuantity = sum(fitrahLines, (line) => Number(line?.quantity) || 0)
      // Some legacy Fitrah rows predate per-line quantities and only store tx.jiwa.
      return explicitQuantity || Number(tx?.jiwa) || 0
    }
    // Legacy records without line details keep their historic headcount meaning.
    return Number(tx?.jiwa) || 0
  }
  function transactionQuantitySummary(tx) {
    const totals = new Map()
    ;(Array.isArray(tx?.lines) ? tx.lines : []).forEach((line) => {
      const quantity = Number(line?.quantity)
      const unit = String(line?.unitLabel || '').trim()
      if (quantity > 0 && unit) totals.set(unit, (totals.get(unit) || 0) + quantity)
    })
    if (totals.size) return [...totals.entries()].map(([unit, quantity]) => `${quantity.toLocaleString('id-ID')} ${unit}`).join(' · ')
    // A current transaction with no unit-bearing line (e.g. Infak/Sedekah)
    // must not inherit the legacy `jiwa` counter as if it were people.
    if (Array.isArray(tx?.lines) && tx.lines.length) return '—'
    return tx?.jiwa ? `${Number(tx.jiwa).toLocaleString('id-ID')} jiwa` : '—'
  }
  function transactionTableRows(txs) {
    return txs.map((tx) => {
      const person = A.person(tx.personId)
      const total = effectiveTotals(tx)
      const receipt = activeUser()?.role === 'Pengurus' ? '<span class="caption">Baca laporan</span>' : actionFor('Struk / QR', 'receipt-open', tx.id, 'sm')
      const correction = ['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(tx.status) && ['Amil', 'Operator'].includes(activeUser()?.role) ? actionFor('Ajukan koreksi', 'correction-new', tx.id, 'sm') : ''
      const verify = activeUser()?.role === 'Amil' && tx.status === 'pending' ? `<span class="caption">Scan QR untuk verifikasi</span>` : ''
      const reject = canStaffRejectTransaction(tx)
        ? actionFor('Tolak transaksi', 'transaction-reject-open', tx.id, 'sm danger')
        : ''
      return [`<b class="mono">${esc(tx.serial)}</b><div class="tiny mono">${esc(tx.id)}</div>`, `<b>${esc(A.displayName(person))}</b><div class="tiny">${esc(transactionPayerLabel(tx))} · ${esc(transactionQuantitySummary(tx))}</div>`, A.identityPeekUser(tx.handledBy), transactionSourceMarkup(tx), money(total.money), kilos(total.rice), statusPill(tx.status, 'transaction'), `${receipt} ${correction} ${verify} ${reject}`]
    })
  }
  function transactionsPageV5() {
    expirePending()
    const period = currentPeriod()
    const txs = A.scoped('transactions').filter((x) => x.periodId === period?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const muzakkiTxs = txs.filter((tx) => transactionPayerType(tx) === 'muzakki')
    const mufdiTxs = txs.filter((tx) => transactionPayerType(tx) === 'mufdi_munfiq')
    const amil = activeUser()?.role === 'Amil'
    const canWalkIn = ['Operator', 'Amil'].includes(activeUser()?.role)
    const role = activeUser()?.role
    const sourceScopeNote = role === 'Admin' || role === 'Pengurus'
      ? 'Semua sumber transaksi pada lembaga aktif'
      : role === 'Amil'
        ? `Transaksi yang Anda input, sahkan, atau tolak · ${A.displayName(activeUser())}`
        : `Transaksi yang Anda input · ${A.displayName(activeUser())}`
    const pageIntro = role === 'Admin' || role === 'Pengurus'
      ? 'Mode baca saja untuk peninjauan lintas sumber. Admin dan Pengurus dapat melihat seluruh transaksi lembaga tanpa mengambil alih proses input atau pengesahan.'
      : role === 'Amil'
        ? 'Menampilkan transaksi yang diinput, disahkan, atau ditolak oleh akun Amil ini. QR dari sumber lain tetap dapat dipindai secara eksplisit untuk proses verifikasi atau penolakan.'
        : 'Menampilkan transaksi yang dicatat oleh akun Operator ini. Pengesahan pembayaran tetap menjadi kewenangan Amil.'
    const shift = amilShift()
    const shiftBar = amil ? `<section class="card shift-status"><div><b>Shift Amil</b><p class="caption">Sesi pelayanan tercatat otomatis. Verifikasi transaksi hanya aktif selama shift berlangsung.</p><div>${shift ? `<span class="tag ok">Shift berlangsung sejak ${esc(shift.openedAtLabel || new Date(shift.openedAt).toLocaleString('id-ID'))}</span>` : '<span class="tag warn">Belum ada shift aktif</span>'}</div></div><div>${shift ? action('Tutup Shift', 'shift-close', 'danger') : action('⏱ Mulai Shift', 'shift-open', 'primary')}</div></section>` : ''
    const scanner = amil ? `<section class="card scanner-card"><div class="card-top"><div><h3>Scan QR transaksi</h3><p class="caption">Pindai QR struk transaksi dari layanan mandiri atau input konter. Detail pembayar, rincian, dan identitas Amil muncul sebelum pembayaran diverifikasi.</p></div><span class="tag info">Khusus Amil</span></div><div class="scan-inline"><input id="amil-scan-token" type="text" placeholder="Tempel token QR atau nomor seri" autocomplete="off"><button class="btn primary" data-v5-action="amil-scan">Periksa QR</button><button class="btn" type="button" data-v5-action="camera-start" data-camera="amil">Buka kamera</button><button class="btn" type="button" data-qr-image-trigger="amil-qr-image">Unggah gambar QR</button><input id="amil-qr-image" class="qr-image-input" type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-qr-image-scan="amil" hidden></div><video id="amil-camera" class="camera-preview" playsinline muted hidden></video><div id="amil-scan-result" class="section-gap"></div></section>` : ''
    const tableFor = (items) => A.table(['Nomor / ID', 'Identitas', 'Amil', 'Sumber Input', 'Uang', 'Beras', 'Status', 'Aksi'], transactionTableRows(items), 'Belum ada transaksi pada kelompok ini untuk periode aktif.')
    return `${A.boxhead('Penerimaan & Verifikasi Transaksi', `${pageIntro} Pengelompokan tetap mengikuti pihak pembayar: Muzakki untuk transaksi zakat, serta Mufdi/Munfiq untuk Fidyah, Kafarat, dan Infak/Sedekah.`, canWalkIn ? action('▤+ Input transaksi konter', 'operator-new', 'primary') : '')}${shiftBar}${scanner}<div class="cards">${A.stat('Transaksi periode', txs.length, sourceScopeNote)}${A.stat('Menunggu Amil', txs.filter((x) => x.status === 'pending').length, 'Belum dibayar / diverifikasi')}${A.stat('Disahkan Amil (Paid)', txs.filter((x) => ['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(x.status)).length, 'Belum berarti lulus rekonsiliasi Bendahara')}${A.stat('Kedaluwarsa', txs.filter((x) => x.status === 'expired').length, 'Pending lebih dari batas waktu')}${A.stat('Ditolak petugas', txs.filter((x) => x.status === 'ditolak').length, 'Arsip; tidak dihitung sebagai penerimaan')}</div><div class="two-col"><section class="card">${cardTitle('Daftar transaksi Muzakki', `${muzakkiTxs.length} transaksi`)}${tableFor(muzakkiTxs)}</section><section class="card">${cardTitle('Daftar transaksi Mufdi/Munfiq', `${mufdiTxs.length} transaksi`)}${tableFor(mufdiTxs)}</section></div><div class="alert light">Kode QR terikat pada lembaga asal. Lembaga lain tidak dapat memverifikasi transaksi ini. QR Pending berlaku maksimal 2 jam sejak transaksi dibuat atau sampai periode ditutup, mana yang lebih dahulu. Pemindaian kamera memerlukan HTTPS dan izin perangkat; gambar QR dapat diunggah dari perangkat, sedangkan input token tetap tersedia.</div>`
  }
  A.set('transactionsPage', transactionsPageV5)

  function hasTransactionHandoverProgress(tx) {
    if (!tx) return true
    const linkedDeposit = db.deposits.some((deposit) => deposit.tenantId === tx.tenantId
      && Array.isArray(deposit.transactionIds) && deposit.transactionIds.includes(tx.id))
    return Boolean(tx.verifiedAt || tx.verifiedBy || tx.handledBy || tx.shiftId || tx.depositId || linkedDeposit)
  }
  function canStaffRejectTransaction(tx) {
    const role = activeUser()?.role
    if (!['Operator', 'Amil'].includes(role) || !tx || tx.tenantId !== currentTenantId() || tx.status !== 'pending') return false
    // Operator access remains actor-scoped. Amil may also act on a Pending
    // transaction found by an explicit QR/serial lookup from another source.
    if (role === 'Operator' && !A.scoped('transactions').some((item) => item.id === tx.id)) return false
    return !hasTransactionHandoverProgress(tx)
  }
  function openStaffTransactionReject(txId) {
    const role = activeUser()?.role
    if (!['Operator', 'Amil'].includes(role)) throw new Error('Hanya Operator atau Amil yang dapat menolak transaksi Pending')
    const tx = db.transactions.find((item) => item.id === txId && item.tenantId === currentTenantId())
    if (tx && expireTransactionIfNeeded(tx)) { backfillAudit(); A.persist() }
    if (!tx || !canStaffRejectTransaction(tx)) {
      throw new Error('Transaksi tidak dapat ditolak. Penolakan hanya tersedia untuk transaksi Pending yang belum disahkan atau masuk serah terima.')
    }
    const total = effectiveTotals(tx)
    const person = db.persons.find((item) => item.id === tx.personId && item.tenantId === tx.tenantId)
    A.modal(`Tolak transaksi ${tx.serial}`, `<div class="alert warn"><b>Transaksi akan dinonaktifkan.</b><p>QR transaksi ini langsung tidak berlaku dan transaksi tidak lagi dihitung sebagai penerimaan. Catatan transaksi tetap disimpan sebagai arsip. Setelah ditolak, Operator/Amil dapat membuat transaksi baru dengan data yang sudah diperbaiki.</p></div><div class="mini-list"><div class="mini-item"><span>Nomor transaksi</span><b class="mono">${esc(tx.serial)}</b></div><div class="mini-item"><span>Nama pembayar</span><b>${esc(A.displayName(person))}</b></div><div class="mini-item"><span>Jenis transaksi</span><b>${esc([...new Set((tx.lines || []).map((line) => line.category))].join(', ') || '—')}</b></div><div class="mini-item"><span>Total uang / beras</span><b>${money(total.money)} · ${kilos(total.rice)}</b></div><div class="mini-item"><span>Status sekarang</span>${statusPill(tx.status, 'transaction')}</div></div><form data-v5-form="transaction-reject" data-id="${esc(tx.id)}">${A.textarea('Alasan penolakan (wajib)', 'reason', '', 'required')}<label class="check"><input type="checkbox" name="confirmReject" value="yes" required> Saya memahami bahwa transaksi ini akan ditolak dan QR lamanya dinonaktifkan.</label><div class="form-actions"><button type="submit" class="btn danger">Ya, tolak dan nonaktifkan transaksi</button></div></form>`, true)
  }

  function receiptMarkupV5(tx, interactiveSource = true) {
    const justExpired = expireTransactionIfNeeded(tx)
    if (justExpired) { backfillAudit(); A.persist() }
    const person = db.persons.find((x) => x.id === tx.personId && x.tenantId === tx.tenantId)
    const institution = db.tenants.find((x) => x.id === tx.tenantId)
    const totals = effectiveTotals(tx)
    const inactive = ['batal', 'expired', 'kedaluwarsa', 'ditolak'].includes(String(tx.status || '').toLowerCase())
    const paid = ['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(String(tx.status || '').toLowerCase())
    const payerLabel = transactionPayerLabel(tx)
    const quantitySummary = transactionQuantitySummary(tx)
    const hasZakat = transactionHasZakat(tx)
    const heading = tx.status === 'batal' ? 'CATATAN TRANSAKSI DIBATALKAN' : tx.status === 'ditolak' ? 'CATATAN TRANSAKSI DITOLAK' : ['expired', 'kedaluwarsa'].includes(tx.status) ? 'CATATAN TRANSAKSI KEDALUWARSA' : paid ? (hasZakat ? 'BUKTI PENERIMAAN ZAKAT' : 'BUKTI PEMBAYARAN / DONASI') : (hasZakat ? 'STRUK RENCANA ZAKAT' : 'STRUK RENCANA PEMBAYARAN / DONASI')
    const source = interactiveSource ? transactionSourceMarkup(tx) : esc(transactionSourceLabel(tx))
    const itemRows = (tx.lines || []).map((line) => {
      const quantity = Number(line.quantity) > 0 && line.unitLabel ? ` · ${Number(line.quantity).toLocaleString('id-ID')} ${esc(line.unitLabel)}` : ''
      const basis = Number(line.assetsValue) > 0 ? `<small class="receipt-line-detail"> (Dasar perhitungan: ${money(line.assetsValue)})</small>` : ''
      return `<div class="mini-item receipt-line-item"><span>${esc(line.category)} · ${line.type === 'beras' ? 'Beras' : 'Uang'}${quantity}${basis}</span><b>${line.type === 'beras' ? kilos(line.value) : money(line.value)}</b></div>`
    }).join('')
    const adjustment = approvedCorrectionDeltas(tx)
    const categoryAdjustments = transactionCategoryAdjustmentLines(tx)
    const categoryCorrectionRows = categoryAdjustments.mapped
      ? categoryAdjustments.lines.map((line) => `<div class="mini-item receipt-line-item correction-category-adjustment"><span>Penyesuaian ${esc(line.category)} · ${line.type === 'beras' ? 'Beras' : 'Uang'}</span><b>${line.delta > 0 ? '+' : '−'}${line.type === 'beras' ? kilos(Math.abs(line.delta)) : money(Math.abs(line.delta))}</b></div>`).join('')
      : '<div class="mini-item receipt-line-item"><span>Rincian koreksi historis per kategori menunggu pemetaan Bendahara</span><b>Perlu tinjauan</b></div>'
    const correctionRows = adjustment.count ? `<div class="mini-item receipt-line-item correction-adjustment"><span>Total penyesuaian koreksi disetujui (${adjustment.count})</span><b>${adjustment.money > 0 ? '+' : adjustment.money < 0 ? '−' : ''}${money(Math.abs(adjustment.money))} · ${adjustment.rice > 0 ? '+' : adjustment.rice < 0 ? '−' : ''}${kilos(Math.abs(adjustment.rice))}</b></div>${categoryCorrectionRows}` : ''
    const token = transactionToken(tx)
    const qr = inactive ? '<div class="alert danger">QR tidak aktif dan tidak dapat dipindai untuk verifikasi transaksi.</div>' : `<div class="receipt-qr">${A.qr(token)}</div><div class="mono receipt-token">${esc(token)}</div>`
    const rejectionNote = tx.status === 'ditolak' ? `<div class="alert danger"><b>Alasan penolakan:</b> ${esc(tx.rejectionReason || 'Tidak dicatat')}</div>` : ''
    return `<div class="receipt-preview sizisnur-watermarked"><div class="receipt-brand">${tenantBrandMarkup(institution, 'receipt')}<small>${heading}</small></div><div class="receipt-data"><div><span>Nomor transaksi</span><b>${esc(tx.serial || tx.id)}</b></div><div><span>ID transaksi</span><b class="mono">${esc(tx.id)}</b></div><div><span>Tanggal</span><b>${esc(tx.createdAt ? new Date(tx.createdAt).toLocaleString('id-ID') : '—')}</b></div><div><span>Nama ${esc(payerLabel)}</span><b>${esc(A.displayName(person))}</b></div><div><span>Jumlah / satuan</span><b>${esc(quantitySummary)}</b></div><div><span>Sumber Input</span><b>${source}</b></div><div><span>Status</span>${statusPill(tx.status, 'transaction')}</div><div><span>Batas verifikasi Amil (2 jam)</span><b>${tx.expiresAt ? esc(new Date(tx.expiresAt).toLocaleString('id-ID')) : '—'}</b></div></div>${rejectionNote}<div class="receipt-lines"><b>Rincian pembayaran</b><div class="mini-list">${itemRows || '<div class="mini-item"><span>Rincian tidak tersedia</span><b>—</b></div>'}${correctionRows}</div></div><div class="receipt-totals"><div class="mini-item"><b>Total uang</b><b>${money(totals.money)}</b></div><div class="mini-item"><b>Total beras</b><b>${kilos(totals.rice)}</b></div></div>${qr}<p class="receipt-thanks">${inactive ? `Catatan arsip transaksi berstatus ${esc(tx.status)}. QR tidak berlaku.` : paid ? `Pembayaran telah disahkan Amil pada ${esc(institution?.name || 'lembaga')}.` : `Rencana pembayaran tercatat pada ${esc(institution?.name || 'lembaga')}. Segera tunjukkan QR ini kepada Amil. Verifikasi harus selesai paling lambat 2 jam sejak transaksi dibuat, yaitu ${tx.expiresAt ? esc(new Date(tx.expiresAt).toLocaleString('id-ID')) : '—'}. Setelah itu QR tidak berlaku.`}</p></div>`
  }
  function receiptPrintHtmlV5(tx) {
    return `<style>.receipt{font-family:Arial,sans-serif;max-width:680px;margin:0 auto;padding:24px;color:#182b25}.receipt-preview{position:relative;isolation:isolate;overflow:hidden;border:1px solid #ccd9d3;border-radius:12px;padding:22px}.receipt-preview::before{content:"";position:absolute;z-index:0;inset:90px 0 auto;height:310px;background:url("assets/sizisnur-logo-mark.png") center 50%/250px 250px no-repeat;opacity:.045;pointer-events:none}.receipt-preview>*{position:relative;z-index:1}.receipt-brand{text-align:center;border-bottom:1px solid #ccd9d3;padding-bottom:14px;margin-bottom:14px}.receipt-brand>small{display:block;margin-top:8px;font-weight:700}.receipt-data>div,.receipt .mini-item{display:flex;justify-content:space-between;gap:20px;padding:7px 0;border-bottom:1px solid #e6ece9}.receipt-data span,.receipt .mini-item span{color:#52635c}.receipt-lines{margin-top:16px}.receipt-lines>.mini-list{margin-top:6px}.receipt-totals{border-top:2px solid #52635c;margin-top:14px;padding-top:8px}.receipt-qr{text-align:center;margin:18px auto 8px}.receipt-qr svg{width:180px;height:180px}.receipt-token{font-size:10px;overflow-wrap:anywhere;text-align:center}.receipt-thanks{text-align:center;margin-top:18px}.receipt-preview>small{display:block;text-align:center;color:#64746e;margin-top:12px}.tenant-brand-lockup{display:flex;align-items:center;justify-content:center;gap:12px;min-width:0}.tenant-brand-tenant-slot{position:relative;display:grid;place-items:center;flex:0 0 48px;width:48px;height:48px;overflow:hidden;border-radius:10px;background:#e8f3ec}.tenant-brand-tenant-logo{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff}.tenant-brand-monogram{font-weight:900;color:#145b43}.tenant-brand-copy{display:grid;gap:4px;min-width:0;text-align:left}.tenant-brand-name{font-size:18px;overflow-wrap:anywhere}.tenant-brand-receipt{max-width:100%;margin:0 auto 4px}.tenant-brand-receipt .tenant-brand-tenant-slot{width:42px;height:42px;flex-basis:42px}.tenant-brand-receipt .tenant-brand-name{font-size:17px}</style><div class="receipt">${receiptMarkupV5(tx, false)}</div>`
  }
  // POS-style receipt for 80 mm thermal printers. It reuses the exact same
  // transaction data, totals, status rules and QR token as the digital/PDF receipt,
  // but uses a compact single-column monospace layout instead of the screen card.
  function formatReceiptYears(e){let a=e?new Date(e):new Date,t=Number.isNaN(a.getTime())?new Date:a,r=t.getFullYear(),n="";try{let i=new Intl.DateTimeFormat("en-u-ca-islamic-umalqura",{year:"numeric"}).formatToParts(t);n=i.find(e=>"year"===e.type)?.value||""}catch(l){n=String(Math.floor((r-622)*1.0307))}return n?`TAHUN ${n} H / ${r} M`:`TAHUN ${r} M`}
  function receiptThermalMarkupV5(tx) {
    const justExpired = expireTransactionIfNeeded(tx)
    if (justExpired) { backfillAudit(); A.persist() }
    const person = db.persons.find((x) => x.id === tx.personId && x.tenantId === tx.tenantId)
    const institution = db.tenants.find((x) => x.id === tx.tenantId)
    const totals = effectiveTotals(tx)
    const status = String(tx.status || '').toLowerCase()
    const inactive = ['batal', 'expired', 'kedaluwarsa', 'ditolak'].includes(status)
    const paid = ['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(status)
    const payerLabel = transactionPayerLabel(tx)
    const quantitySummary = transactionQuantitySummary(tx)
    const hasZakat = transactionHasZakat(tx)
    const heading = status === 'batal' ? 'RENCANA TRANSAKSI DIBATALKAN' : status === 'ditolak' ? 'RENCANA TRANSAKSI DITOLAK' : ['expired', 'kedaluwarsa'].includes(status) ? 'RENCANA TRANSAKSI KEDALUWARSA' : paid ? (hasZakat ? 'BUKTI PENERIMAAN ZAKAT' : 'BUKTI PEMBAYARAN / DONASI') : (hasZakat ? 'STRUK RENCANA ZAKAT' : 'STRUK RENCANA PEMBAYARAN / DONASI')
    const source = transactionSourceLabel(tx)
    const statusLabels = {
      pending: 'MENUNGGU AMIL', paid: 'PAID - DISAHKAN AMIL', disetor: 'DISERAHKAN BENDAHARA',
      kas_diterima: 'KAS DITERIMA', terverifikasi: 'TERVERIFIKASI', expired: 'KEDALUWARSA',
      kedaluwarsa: 'KEDALUWARSA', batal: 'DIBATALKAN', ditolak: 'DITOLAK',
    }
    const dateText = tx.createdAt ? new Date(tx.createdAt).toLocaleString('id-ID') : '—'
    const expiryText = tx.expiresAt ? new Date(tx.expiresAt).toLocaleString('id-ID') : '—'
    const meta = [
      ['NO. TRANSAKSI', tx.serial || tx.id], ['ID TRANSAKSI', tx.id], ['TANGGAL', dateText],
      [`NAMA ${payerLabel.toUpperCase()}`, A.displayName(person)], ['JUMLAH / SATUAN', quantitySummary],
      ['SUMBER INPUT', source], ['STATUS', statusLabels[status] || status.toUpperCase() || '—'], ['BATAS VERIFIKASI AMIL (2 JAM)', expiryText],
      ...(status === 'ditolak' ? [['ALASAN PENOLAKAN', tx.rejectionReason || 'Tidak dicatat']] : []),
    ].map(([label, value]) => `<div class="thermal-kv"><span>${esc(label)}</span><b>${esc(value)}</b></div>`).join('')
    const items = (tx.lines || []).map((line) => {
      const kind = line.type === 'beras' ? 'BERAS' : 'UANG'
      const value = line.type === 'beras' ? kilos(line.value) : money(line.value)
      const quantity = Number(line.quantity) > 0 && line.unitLabel ? `${Number(line.quantity).toLocaleString('id-ID')} ${String(line.unitLabel).toUpperCase()}` : ''
      const basis = Number(line.assetsValue) > 0 ? `DASAR HITUNG: ${money(line.assetsValue)}` : ''
      return `<div class="thermal-item"><div class="thermal-item-row"><span>${esc(line.category)} / ${kind}</span><b>${value}</b></div>${quantity ? `<div class="thermal-item-note">${esc(quantity)}</div>` : ''}${basis ? `<div class="thermal-item-note">${esc(basis)}</div>` : ''}</div>`
    }).join('')
    const adjustment = approvedCorrectionDeltas(tx)
    const categoryAdjustments = transactionCategoryAdjustmentLines(tx)
    const categoryCorrectionItems = categoryAdjustments.mapped
      ? categoryAdjustments.lines.map((line) => `<div class="thermal-item"><div class="thermal-item-row"><span>PENYESUAIAN ${esc(line.category).toUpperCase()} / ${line.type === 'beras' ? 'BERAS' : 'UANG'}</span><b>${line.delta > 0 ? '+' : '−'}${line.type === 'beras' ? kilos(Math.abs(line.delta)) : money(Math.abs(line.delta))}</b></div></div>`).join('')
      : '<div class="thermal-item"><span>KOREKSI HISTORIS MENUNGGU PEMETAAN PER KATEGORI</span></div>'
    const correctionItems = adjustment.count ? `<div class="thermal-item correction-adjustment"><div class="thermal-item-row"><span>TOTAL PENYESUAIAN KOREKSI (${adjustment.count})</span><b>${adjustment.money > 0 ? '+' : adjustment.money < 0 ? '−' : ''}${money(Math.abs(adjustment.money))} / ${adjustment.rice > 0 ? '+' : adjustment.rice < 0 ? '−' : ''}${kilos(Math.abs(adjustment.rice))}</b></div></div>${categoryCorrectionItems}` : ''
    const token = transactionToken(tx)
    const qr = inactive
      ? '<div class="thermal-qr-disabled">QR TIDAK AKTIF - TRANSAKSI TIDAK DAPAT DIPINDAI</div>'
      : `<div class="thermal-qr">${A.qr(token)}</div><div class="thermal-token">${esc(token)}</div>`
    const instruction = inactive
      ? `ARSIP TRANSAKSI: ${statusLabels[status] || status.toUpperCase()}. QR SUDAH TIDAK BERLAKU.`
      : paid
        ? 'SIMPAN STRUK INI SEBAGAI CATATAN / BUKTI PEMBAYARAN.'
        : `TUNJUKKAN QR INI KE MEJA AMIL. VERIFIKASI MAKSIMAL 2 JAM SEJAK DIBUAT: ${expiryText}.`
    const yearLabel = formatReceiptYears(tx.createdAt)
    return `<main class="thermal-receipt">
      <header class="thermal-header">${tenantBrandMarkup(institution, 'thermal')}<span>${heading}</span><small>${esc(yearLabel)}</small></header>
      <div class="thermal-rule">==========================================</div>
      <section class="thermal-meta">${meta}</section>
      <div class="thermal-rule">------------------------------------------</div>
      <section class="thermal-lines"><b class="thermal-section-title">RINCIAN PEMBAYARAN</b>${items || '<div class="thermal-item"><span>RINCIAN TIDAK TERSEDIA</span></div>'}${correctionItems}</section>
      <div class="thermal-rule">------------------------------------------</div>
      <section class="thermal-totals">
        <div class="thermal-total"><span>TOTAL UANG</span><b>${money(totals.money)}</b></div>
        <div class="thermal-total"><span>TOTAL BERAS</span><b>${kilos(totals.rice)}</b></div>
      </section>
      <div class="thermal-rule">==========================================</div>
      ${qr}
      <footer class="thermal-footer"><b>${instruction}</b><p>${paid ? '[STATUS PEMBAYARAN PADA APLIKASI TETAP MENGIKUTI VERIFIKASI.]' : '[STRUK RENCANA BERSTATUS PENDING BUKAN BUKTI PEMBAYARAN RESMI.]'}</p><em>آجَرَكَ اللهُ فِيْمَا أَعْطَيْتَ، وَبَارَكَ فِيْمَا أَبْقَيْتَ، وَجَعَلَهُ لَكَ طَهُوْرًا
</em></br><span>TERIMA KASIH</span></footer>
    </main>`
  }
  function receiptThermalStyleV5() {
    // Keep @page in the document head. Edge may ignore page rules injected from
    // a style element inside body. CSS page size accepts `auto` or absolute
    // dimensions; `80mm auto` is not a valid mixed declaration, while a single
    // 80 mm length makes a square page. Roll width/length must come from the
    // selected thermal-printer driver, so keep the page size auto and constrain
    // the printable receipt content to 74 mm.
    return `<style>
      @page { size: auto; margin: 3mm; }
      * { box-sizing: border-box; }
      html { width: 100%; min-height: 100%; margin: 0; padding: 0; background: #edf2ef; }
      body { width: 74mm; max-width: 74mm; margin: 14px auto !important; padding: 0 !important; color: #000 !important; background: #fff !important; font-family: "DejaVu Sans Mono", "Roboto Mono", "SFMono-Regular", Consolas, "Liberation Mono", monospace !important; font-size: 8.5pt; line-height: 1.32; }
      .thermal-screen-actions { width: 74mm; max-width: 74mm; margin: 0 auto 10px; display: flex; align-items: center; justify-content: space-between; gap: 6px; font: 10px Arial, sans-serif; color: #33443c; }
      .thermal-screen-actions button { border: 0; border-radius: 6px; background: #126344; color: #fff; padding: 8px 12px; font-weight: 700; cursor: pointer; }
      .thermal-screen-actions span { text-align: right; }
      .thermal-receipt { position: relative; isolation: isolate; width: 74mm; max-width: 74mm; margin: 0 auto; padding: 2mm 1mm 3mm; color: #000; background: #fff; font-family: inherit; font-size: 8.5pt; line-height: 1.32; }
      .thermal-receipt::before { content: ""; position: absolute; z-index: 0; pointer-events: none; left: 50%; top: 34mm; width: 38mm; height: 38mm; transform: translateX(-50%); background: url("assets/sizisnur-logo-mark.png") center / contain no-repeat; opacity: .045; }\n      .thermal-receipt > * { position: relative; z-index: 1; }
      .thermal-header { text-align: center; padding: 0 0 1.8mm; }
      .thermal-header .tenant-brand-lockup { display: flex; align-items: center; justify-content: center; gap: 2mm; max-width: 100%; min-width: 0; margin: 0 auto 1.2mm; }
      .thermal-header .tenant-brand-tenant-slot { position: relative; display: grid; place-items: center; flex: 0 0 11mm; width: 11mm; height: 11mm; overflow: hidden; border: .2mm solid #dce7e0; border-radius: 1mm; background: #eef5f0; }
      .thermal-header .tenant-brand-tenant-logo { display: block; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: #fff; }
      .thermal-header .tenant-brand-monogram { color: #145b43; font: 800 8pt Arial, sans-serif; }
      .thermal-header .tenant-brand-copy { display: block; min-width: 0; max-width: 58mm; text-align: left; }
      .thermal-header .tenant-brand-name { display: block; color: #000; font: 800 9pt Arial, sans-serif; line-height: 1.15; overflow-wrap: anywhere; }
      .thermal-header b { display: block; font-size: 13pt; line-height: 1.2; font-weight: 900; text-transform: uppercase; overflow-wrap: anywhere; }
      .thermal-header > span { display: block; margin-top: 1mm; font-size: 8.5pt; font-weight: 800; }
      .thermal-header small { display: block; margin-top: .7mm; font-size: 7.2pt; letter-spacing: .25mm; }
      .thermal-rule { white-space: nowrap; overflow: hidden; font-size: 7.5pt; line-height: 1.2; letter-spacing: -.12mm; text-align: center; }
      .thermal-meta { padding: 1.2mm 0; }
      .thermal-kv { display: grid; grid-template-columns: 26mm minmax(0,1fr); gap: 1mm; align-items: start; padding: .8mm 0; break-inside: avoid; }
      .thermal-kv span { font-size: 7.7pt; font-weight: 600; }
      .thermal-kv b { min-width: 0; text-align: right; font-size: 7.8pt; font-weight: 800; overflow-wrap: anywhere; }
      .thermal-lines { padding: 1.6mm 0 .7mm; }
      .thermal-section-title { display: block; text-align: center; font-size: 8.5pt; margin-bottom: 1.2mm; }
      .thermal-item { padding: 1.2mm 0; border-bottom: .2mm dashed #777; break-inside: avoid; }
      .thermal-item-row { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 1.2mm; align-items: start; }
      .thermal-item-row span { min-width: 0; font-size: 8pt; font-weight: 700; overflow-wrap: anywhere; }
      .thermal-item-row b { white-space: nowrap; text-align: right; font-size: 8pt; font-weight: 900; }
      .thermal-item-note { padding-left: 2mm; font-size: 7.2pt; line-height: 1.3; overflow-wrap: anywhere; }
      .thermal-totals { padding: 1.2mm 0; }
      .thermal-total { display: flex; justify-content: space-between; gap: 2mm; padding: 1mm 0; font-size: 9pt; font-weight: 900; }
      .thermal-total b { white-space: nowrap; text-align: right; }
      .thermal-qr { display: flex; justify-content: center; align-items: center; margin: 2.5mm auto 1.2mm; }
      .thermal-qr svg { display: block; width: 28mm !important; height: 28mm !important; max-width: 28mm; max-height: 28mm; }
      .thermal-token { max-width: 70mm; margin: 0 auto; text-align: center; font-size: 6.5pt; line-height: 1.25; overflow-wrap: anywhere; word-break: break-all; }
      .thermal-qr-disabled { margin: 2mm 0; text-align: center; font-size: 7.5pt; font-weight: 900; }
      .thermal-footer { margin-top: 2.5mm; text-align: center; font-size: 7pt; line-height: 1.4; }
      .thermal-footer b { display: block; font-size: 7.5pt; }
      .thermal-footer p { margin: 1.8mm 0; }
      .thermal-footer span { display: block; padding-top: 1mm; font-weight: 900; letter-spacing: .4mm; }
      @media print {
        @page { size: auto; margin: 3mm; }
        html { width: 80mm !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; background: #fff !important; }
        body { width: 74mm !important; max-width: 74mm !important; margin: 0 auto !important; padding: 0 !important; background: #fff !important; }
        .thermal-screen-actions { display: none !important; }
        .thermal-receipt { width: 74mm !important; max-width: 74mm !important; margin: 0 !important; padding: 0 1mm 2mm !important; box-shadow: none !important; }
      }
    </style>`
  }
  // Thermal and PDF share all transaction facts and QR identity. Only the print
  // presentation differs: POS-style monospace for 80 mm, standard page for PDF.
  function makeReceiptPrint(tx, thermal = false) {
    if (thermal) {
      const win = window.open('', '_blank', 'width=460,height=900,resizable=yes,scrollbars=yes')
      if (!win) { toast('Popup diblokir. Izinkan popup agar bisa mencetak.', 'error'); return }
      const title = `SiZisNur ${tx.serial || tx.id}`
      const basePath = window.__SIZISNUR_ROUTER?.basePath || '/'
      const baseHref = new URL(basePath, window.location.origin).href
      win.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><base href="${esc(baseHref)}"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>${receiptThermalStyleV5()}</head><body><div class="thermal-screen-actions"><button type="button" onclick="window.print()">Cetak struk</button><span>Pratinjau 80 mm · Pilih roll 80 mm di dialog cetak</span></div>${receiptThermalMarkupV5(tx)}</body></html>`)
      win.document.close()
      win.focus()
      return
    }
    A.printWindow(`SiZisNur ${tx.serial || tx.id}`, A.receiptHtml(tx), false)
  }
  function showReceiptV5(tx) {
    const inactive = ['batal', 'expired', 'kedaluwarsa', 'ditolak'].includes(String(tx.status || '').toLowerCase())
    const exportActions = inactive ? '' : `<div class="form-actions">${actionFor('Unduh gambar PNG', 'receipt-png', tx.id, 'sm primary')}${actionFor('Cetak / Simpan PDF', 'receipt-pdf', tx.id, 'sm')}${actionFor('Cetak thermal 80 mm', 'receipt-thermal', tx.id, 'sm')}</div>`
    const card = tx.muzakkiCardId ? db.muzakki.find((item) => item.id === tx.muzakkiCardId && item.tenantId === tx.tenantId) : null
    const person = card ? db.persons.find((item) => item.id === card.personId && item.tenantId === card.tenantId) : null
    const cardDelivery = card && person ? `<section class="card section-gap"><h3>Kartu Muzakki baru</h3>${cardDeliveryMarkup(person, card, true)}</section>` : ''
    A.modal(`Struk digital ${tx.serial}`, `${receiptMarkupV5(tx)}${exportActions}${cardDelivery}`, true)
  }
  async function downloadReceiptPng(tx) {
    const inactive = ['batal', 'expired', 'kedaluwarsa', 'ditolak'].includes(String(tx.status || '').toLowerCase())
    const canvas = document.createElement('canvas')
    const lineItems = Array.isArray(tx.lines) ? tx.lines : []
    canvas.width = 900
    canvas.height = Math.max(1040, 568 + lineItems.length * 54 + (inactive ? 130 : 390))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Browser tidak menyediakan Canvas untuk membuat bukti PNG')
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    const institution = db.tenants.find((x) => x.id === tx.tenantId)
    await drawPlatformWatermarkCanvas(ctx, { x: 310, y: 330, size: 280, opacity: 0.045 })
    await drawTenantBrandCanvas(ctx, institution, { x: 70, y: 18, logoSize: 58, titleSize: 34, canvasWidth: canvas.width, rightPadding: 70 })
    ctx.fillStyle = '#333333'; ctx.font = 'bold 24px Arial'; ctx.textAlign = 'center'
    const paid = ['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(tx.status)
    const payerLabel = transactionPayerLabel(tx)
    const quantitySummary = transactionQuantitySummary(tx)
    const hasZakat = transactionHasZakat(tx)
    const heading = tx.status === 'batal' ? 'CATATAN TRANSAKSI DIBATALKAN' : ['expired', 'kedaluwarsa'].includes(tx.status) ? 'CATATAN TRANSAKSI KEDALUWARSA' : paid ? (hasZakat ? 'BUKTI PENERIMAAN ZAKAT' : 'BUKTI PEMBAYARAN / DONASI') : (hasZakat ? 'STRUK RENCANA ZAKAT' : 'STRUK RENCANA PEMBAYARAN / DONASI')
    ctx.fillText(heading, 450, 112)
    const person = db.persons.find((x) => x.id === tx.personId && x.tenantId === tx.tenantId)
    const total = effectiveTotals(tx)
    const rows = [
      ['Nomor transaksi', tx.serial || tx.id], ['ID transaksi', tx.id],
      ['Tanggal', tx.createdAt ? new Date(tx.createdAt).toLocaleString('id-ID') : '—'],
      [`Nama ${payerLabel}`, A.displayName(person)], ['Jumlah / satuan', quantitySummary],
      ['Sumber Input', transactionSourceLabel(tx)], ['Status', String(tx.status || '—').toUpperCase()],
    ]
    ctx.textAlign = 'left'; ctx.fillStyle = '#222222'; ctx.font = '23px Arial'
    let y = 180
    rows.forEach(([label, value]) => {
      ctx.textAlign = 'left'; ctx.fillText(label, 75, y)
      ctx.textAlign = 'right'; ctx.fillText(String(value), 825, y, 510)
      y += 48
    })
    y += 16
    ctx.textAlign = 'left'; ctx.font = 'bold 24px Arial'; ctx.fillText('Rincian pembayaran', 75, y)
    y += 42
    ctx.font = '21px Arial'
    lineItems.forEach((line) => {
      const quantity = Number(line.quantity) > 0 && line.unitLabel ? ` · ${Number(line.quantity).toLocaleString('id-ID')} ${line.unitLabel}` : ''
      const label = `${line.category} · ${line.type === 'beras' ? 'Beras' : 'Uang'}${quantity}`
      const value = line.type === 'beras' ? kilos(line.value) : money(line.value)
      ctx.textAlign = 'left'; ctx.fillText(label, 75, y, 500)
      ctx.textAlign = 'right'; ctx.fillText(value, 825, y, 300)
      y += 46
    })
    y += 12
    ctx.beginPath(); ctx.moveTo(75, y); ctx.lineTo(825, y); ctx.strokeStyle = '#6b7d75'; ctx.lineWidth = 2; ctx.stroke()
    y += 42
    for (const [label, value] of [['Total uang', money(total.money)], ['Total beras', kilos(total.rice)]]) {
      ctx.font = 'bold 23px Arial'; ctx.textAlign = 'left'; ctx.fillText(label, 75, y)
      ctx.textAlign = 'right'; ctx.fillText(value, 825, y)
      y += 48
    }
    if (!inactive) {
      const svg = A.qr(transactionToken(tx)).match(/<svg[\s\S]*?<\/svg>/i)?.[0]
      if (svg) await drawQrCanvas(ctx, svg, 320, y + 18, 260)
      y += 300
      ctx.font = '15px Arial'; ctx.textAlign = 'center'; ctx.fillText(transactionToken(tx), 450, y, 780)
      y += 42
      ctx.font = '18px Arial'; ctx.fillText('Tunjukkan QR ini kepada Amil untuk pemeriksaan dan verifikasi.', 450, y)
    } else {
      y += 22
      ctx.fillStyle = '#a12626'; ctx.font = 'bold 22px Arial'; ctx.textAlign = 'center'
      ctx.fillText('QR TIDAK AKTIF DAN TIDAK DAPAT DIPINDAI', 450, y)
    }
    y += 52
    ctx.fillStyle = '#59665f'; ctx.font = '16px Arial'; ctx.textAlign = 'center'
    ctx.fillText('Dokumen sementara. Struk yang berstatus Pending bukan bukti pembayaran resmi.', 450, y, 800)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('Browser tidak dapat membuat gambar struk')
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `SiZisNur-${tx.serial}.png`; link.click(); URL.revokeObjectURL(link.href)
  }

  function currentAccountPerson() {
    const membership = memberForUser()
    return membership ? db.persons.find((x) => x.id === membership.personId && x.tenantId === currentTenantId()) : null
  }

  // Kartu Muzakki adalah identitas keanggotaan satu lembaga, bukan identitas akun global.
  function normalizeCardPhone(value) {
    const digits = String(value || '').replace(/\D/g, '')
    return digits.startsWith('0') ? `62${digits.slice(1)}` : digits.startsWith('8') ? `62${digits}` : digits
  }
  function normalizeCardEmail(value) { return String(value || '').trim().toLowerCase() }
  function validateIdentityContactFormats(phoneValue, emailValue, requireOne = false) {
    const phone = String(phoneValue || '').trim()
    const email = String(emailValue || '').trim()
    if (requireOne && !phone && !email) throw new Error('Isi minimal salah satu kontak aktif: email atau nomor HP.')
    if (phone && (!/^\+?[0-9][0-9\s().-]*$/.test(phone) || phone.replace(/\D/g, '').length < 9 || phone.replace(/\D/g, '').length > 15)) throw new Error('Nomor HP hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit).')
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Format email belum valid.')
    return true
  }
  function validateTenantMuzakkiContacts(tenantId, candidate, excludePersonId = null) {
    const phone = normalizeCardPhone(candidate?.phone)
    const email = normalizeCardEmail(candidate?.email)
    for (const existing of db.persons.filter((item) => item.tenantId === tenantId && item.id !== excludePersonId)) {
      if (phone && normalizeCardPhone(existing.phone) === phone) throw new Error(`Nomor HP sudah terdaftar atas nama ${existing.name} pada lembaga ini. Gunakan data Muzakki yang sudah terdaftar atau periksa identitasnya.`)
      if (email && normalizeCardEmail(existing.email) === email) throw new Error(`Email sudah terdaftar atas nama ${existing.name} pada lembaga ini. Gunakan data Muzakki yang sudah terdaftar atau periksa identitasnya.`)
    }
    return true
  }
  function cardRecordForPerson(tenantId, personId) {
    return db.muzakki.find((item) => item.tenantId === tenantId && item.personId === personId) || null
  }
  function muzakkiCardToken(card) {
    return `SIZISNUR|MUZAKKI|${card.tenantId}|${card.personId}|${card.cardCode}`
  }
  function ensureMuzakkiCard(person, registrationSource = 'manual') {
    if (!person?.id || !person?.tenantId || !db.tenants.some((item) => item.id === person.tenantId)) throw new Error('Identitas atau lembaga Muzakki tidak valid untuk penerbitan kartu')
    let card = cardRecordForPerson(person.tenantId, person.id)
    if (card) return { card, created: false }
    const count = db.muzakki.filter((item) => item.tenantId === person.tenantId).length + 1
    const suffix = String(person.tenantId).split('-').pop()
    card = {
      id: newId('MZ'), tenantId: person.tenantId, personId: person.id,
      cardCode: `KZM-${suffix}-${String(count).padStart(4, '0')}`,
      active: true, issuedAt: timestamp(), registrationSource,
    }
    db.muzakki.push(card)
    return { card, created: true }
  }
  function lookupMuzakkiCard(token, tenantId = currentTenantId()) {
    const parts = String(token || '').trim().split('|')
    if (parts.length !== 5 || parts[0] !== 'SIZISNUR' || parts[1] !== 'MUZAKKI') throw new Error('QR bukan kartu Muzakki SiZisNur yang valid')
    if (!tenantId || parts[2] !== tenantId) throw new Error('Kartu Muzakki ini diterbitkan oleh lembaga lain dan tidak berlaku di lembaga aktif')
    const card = db.muzakki.find((item) => item.tenantId === parts[2] && item.personId === parts[3] && item.cardCode === parts[4] && item.active !== false)
    const person = db.persons.find((item) => item.id === parts[3] && item.tenantId === parts[2])
    if (!card || !person) throw new Error('Kartu tidak ditemukan, sudah dinonaktifkan, atau tidak cocok dengan data lembaga')
    return { card, person }
  }
  function simulateMuzakkiCardDelivery(person, card, options = {}) {
    const isRequest = options.isRequest === true
    if (card.deliverySimulationAt && !isRequest) return []
    const tenantName = db.tenants.find((item) => item.id === card.tenantId)?.name || 'Lembaga'
    const message = `Assalamu'alaikum ${A.displayName(person)}. Kartu Muzakki ${tenantName} telah diterbitkan. Kode kartu: ${card.cardCode}. Kartu digital dilampirkan pada pesan ini dan hanya berlaku untuk ${tenantName}. Terima kasih telah menggunakan layanan SiZisNur.`
    const center = window.__SIZISNUR_NOTIFICATION_CENTER
    if (center?.enqueue) {
      const jobs = center.enqueue({
        tenantId: card.tenantId,
        personId: person.id,
        type: 'muzakki_card',
        sourceRef: isRequest ? `${card.id}:request:${newId('CRQ')}` : card.id,
        subject: `Kartu Muzakki ${tenantName}`,
        metadata: { attachmentLabel: 'Kartu Muzakki digital', referenceLabel: card.cardCode, cardCode: card.cardCode, cardReference: card.cardCode, cardImageMarkup: muzakkiCardMarkup(person, card, true) },
      })
      if (isRequest) card.lastDeliveryRequestAt = timestamp()
      else card.deliverySimulationAt = timestamp()
      card.deliverySimulationChannels = jobs.map((item) => item.channel)
      return jobs
    }
    const channels = []
    if (String(person.email || '').trim()) channels.push({ channel: 'email', contact: person.email })
    if (String(person.phone || '').trim()) channels.push({ channel: 'whatsapp', contact: person.phone })
    channels.forEach(({ channel, contact }) => db.notifications.push({
      id: newId('NT'), tenantId: card.tenantId, personId: person.id, channel,
      status: 'simulasi-terkirim', date: dateToday(), subject: `Kartu Muzakki ${tenantName}`,
      message, cardCode: card.cardCode, contact, sourceRef: isRequest ? `${card.id}:request` : card.id, simulationOnly: true, cardImageMarkup: muzakkiCardMarkup(person, card, true),
    }))
    if (isRequest) card.lastDeliveryRequestAt = timestamp()
    else card.deliverySimulationAt = timestamp()
    card.deliverySimulationChannels = channels.map((item) => item.channel)
    return channels
  }
  function muzakkiCardMarkup(person, card, compact = false) {
    const tenant = db.tenants.find((item) => item.id === card.tenantId)
    const token = muzakkiCardToken(card)
    return `<article class="muzakki-id-card sizisnur-watermarked ${compact ? 'compact' : ''}"><div class="muzakki-id-card-head">${tenantBrandMarkup(tenant, 'card')}<span class="eyebrow">KARTU MUZAKKI DIGITAL · ${esc(tenant?.publicCode || tenant?.id || card.tenantId)}</span></div><div class="muzakki-id-card-body"><div class="muzakki-id-card-info"><span>Nama Muzakki</span><b>${esc(A.displayName(person))}</b><span>ID / Kode Muzakki</span><b class="mono">${esc(card.cardCode)}</b><span>Status kartu</span><b>${card.active === false ? 'Tidak aktif' : 'Aktif'}</b></div><div class="muzakki-id-card-qr">${A.qr(token)}<small>PINDAI QR KARTU</small></div></div><div class="muzakki-id-card-foot"><span>Berlaku hanya di ${esc(tenant?.name || card.tenantId)}</span><span>IDENTITAS MUZAKKI</span></div></article>`
  }
  function cardDeliveryMarkup(person, card, newlyIssued = false) {
    const channels = card.deliverySimulationChannels || []
    const contactRows = [person.phone ? `WhatsApp: ${esc(person.phone)}` : '', person.email ? `Email: ${esc(person.email)}` : ''].filter(Boolean)
    const delivery = contactRows.length
      ? `<div class="alert ${newlyIssued ? 'ok' : 'light'}"><b>${newlyIssued ? 'Notifikasi kartu masuk ke antrean otomatis.' : 'Kanal kontak terdaftar.'}</b><p>${contactRows.join('<br>')}</p><small>${channels.length ? `Kanal antrean: ${channels.map((x) => x === 'whatsapp' ? 'WhatsApp' : 'Email').join(' dan ')}.` : 'Pengiriman eksternal belum terhubung; kartu dapat diunduh dari halaman ini.'} Pesan antrean menyertakan kartu gambar dan QR yang sama.</small></div>`
      : '<div class="alert warn">Kontak tidak tersedia. Kartu diterbitkan, tetapi belum ada tujuan untuk membuat antrean notifikasi.</div>'
    return `${delivery}${muzakkiCardMarkup(person, card)}<div class="form-actions"><button type="button" class="btn primary" data-v5-action="muzakki-card-png" data-id="${esc(person.id)}">Unduh kartu PNG</button><button type="button" class="btn" data-v5-action="muzakki-card-pdf" data-id="${esc(person.id)}">Cetak / Simpan PDF</button></div>`
  }
  function showMuzakkiCardModal(personId, newlyIssued = false) {
    const person = db.persons.find((item) => item.id === personId && item.tenantId === currentTenantId())
    if (!person) throw new Error('Data Muzakki tidak ditemukan pada lembaga aktif')
    const result = ensureMuzakkiCard(person, 'admin-issue')
    if (result.created) simulateMuzakkiCardDelivery(person, result.card)
    A.modal(`Kartu Muzakki · ${A.displayName(person)}`, cardDeliveryMarkup(person, result.card, newlyIssued || result.created), true)
  }
  function cardPrintHtml(person, card) {
    return `<main class="muzakki-card-print">${muzakkiCardMarkup(person, card)}<p class="muzakki-card-print-note">Kartu identitas Muzakki untuk ${esc(db.tenants.find((item) => item.id === card.tenantId)?.name || card.tenantId)} saja. QR tidak berlaku pada lembaga lain. Dokumen ini merupakan versi sementara.</p></main><style>body{font-family:Arial,sans-serif;background:#f5f7f5;margin:0;padding:24px}.muzakki-card-print{max-width:820px;margin:0 auto}.muzakki-id-card{position:relative;isolation:isolate;overflow:hidden;background:#fff;border:2px solid #145b43;border-radius:22px;padding:30px;color:#173b30;box-shadow:0 12px 32px #1232}.muzakki-id-card::before{content:"";position:absolute;z-index:0;inset:0;background:url("assets/sizisnur-logo-mark.png") center 58%/300px 300px no-repeat;opacity:.045;pointer-events:none}.muzakki-id-card>*{position:relative;z-index:1}.muzakki-id-card-head{display:flex;justify-content:space-between;align-items:center;gap:18px;border-bottom:1px solid #d5e2db;padding-bottom:18px}.muzakki-id-card-head .tenant-brand-lockup{justify-content:flex-start;flex:1}.muzakki-id-card-head .tenant-brand-tenant-slot{width:58px;height:58px;flex-basis:58px}.muzakki-id-card-head .tenant-brand-name{font-size:22px}.muzakki-id-card-head>.eyebrow{flex:0 0 auto}.tenant-brand-lockup{display:flex;align-items:center;gap:10px;min-width:0}.tenant-brand-tenant-slot{position:relative;display:grid;place-items:center;flex:0 0 48px;width:48px;height:48px;overflow:hidden;border-radius:10px;background:#e8f3ec}.tenant-brand-tenant-logo{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff}.tenant-brand-monogram{font-weight:900;color:#145b43}.tenant-brand-copy{display:grid;gap:4px;min-width:0}.tenant-brand-name{font-size:18px;overflow-wrap:anywhere}.muzakki-id-card-body{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:24px 0}.muzakki-id-card-info{display:grid;gap:6px}.muzakki-id-card-info span,.muzakki-id-card-qr small{font-size:11px;color:#557}.muzakki-id-card-info b{font-size:19px;margin-bottom:10px}.muzakki-id-card-qr{width:230px;text-align:center}.muzakki-id-card-qr svg{width:210px;height:210px;display:block;margin:auto}.muzakki-id-card-foot{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #d5e2db;padding-top:14px;font-size:11px;font-weight:bold}.muzakki-card-print-note{text-align:center;color:#667;font-size:12px}@media print{body{background:#fff;padding:0}.muzakki-id-card{box-shadow:none;break-inside:avoid}}</style>`
  }
  async function downloadMuzakkiCardPng(personId, tenantId = currentTenantId()) {
    const person = db.persons.find((item) => item.id === personId && item.tenantId === tenantId)
    const card = person && cardRecordForPerson(person.tenantId, person.id)
    if (!person || !card) throw new Error('Kartu Muzakki tidak ditemukan')
    if (card.active === false) throw new Error('Kartu tidak aktif dan tidak dapat diterbitkan ulang')
    const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 760
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Browser tidak menyediakan Canvas untuk membuat kartu PNG')
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#145b43'; ctx.fillRect(0, 0, canvas.width, 18)
    const tenant = db.tenants.find((item) => item.id === card.tenantId)
    await drawPlatformWatermarkCanvas(ctx, { x: 410, y: 220, size: 380, opacity: 0.045 })
    await drawTenantBrandCanvas(ctx, tenant, { x: 70, y: 32, logoSize: 68, titleSize: 42, canvasWidth: canvas.width, rightPadding: 70 })
    ctx.fillStyle = '#61736b'; ctx.font = '22px Arial'; ctx.textAlign = 'left'; ctx.fillText('KARTU MUZAKKI DIGITAL · IDENTITAS LEMBAGA', 70, 145)
    ctx.fillStyle = '#61736b'; ctx.font = '32px Arial'; ctx.fillText('Nama Muzakki', 70, 245)
    ctx.fillStyle = '#233'; ctx.font = 'bold 40px Arial'; ctx.fillText(String(A.displayName(person) || '').slice(0, 35), 70, 300)
    ctx.fillStyle = '#61736b'; ctx.font = '23px Arial'; ctx.fillText('Kode Muzakki', 70, 390)
    ctx.fillStyle = '#233'; ctx.font = 'bold 32px Arial'; ctx.fillText(card.cardCode, 70, 435)
    ctx.fillStyle = '#61736b'; ctx.font = '20px Arial'; ctx.fillText(`Berlaku hanya di ${tenant?.name || card.tenantId}`, 70, 525)
    ctx.fillText('ID CARD MUZAKKI · QR KARTU', 70, 650)
    const svg = A.qr(muzakkiCardToken(card)).match(/<svg[\s\S]*?<\/svg>/i)?.[0]
    if (!svg) throw new Error('QR kartu tidak dapat dibuat')
    ctx.fillStyle = '#ffffff'; ctx.fillRect(790, 190, 340, 340)
    await drawQrCanvas(ctx, svg, 810, 210, 300)
    ctx.strokeStyle = '#d5e2db'; ctx.lineWidth = 3; ctx.strokeRect(790, 190, 340, 340)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('Browser tidak dapat membuat gambar kartu')
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a')
    anchor.href = url; anchor.download = `Kartu-Muzakki-${card.cardCode}.png`; document.body.appendChild(anchor); anchor.click(); anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function printMuzakkiCardPdf(personId, tenantId = currentTenantId()) {
    const person = db.persons.find((item) => item.id === personId && item.tenantId === tenantId)
    const card = person && cardRecordForPerson(person.tenantId, person.id)
    if (!person || !card) throw new Error('Kartu Muzakki tidak ditemukan')
    if (card.active === false) throw new Error('Kartu tidak aktif dan tidak dapat diterbitkan ulang')
    A.printWindow(`Kartu Muzakki ${card.cardCode}`, cardPrintHtml(person, card), false)
  }

  function tenantNameFor(tenantId) {
    return db.tenants.find((item) => item.id === tenantId)?.name || 'Lembaga'
  }
  function mustahikCardMarkup(mustahik, person, compact = false) {
    const tenant = db.tenants.find((item) => item.id === mustahik.tenantId)
    return `<article class="muzakki-id-card sizisnur-watermarked mustahik-id-card ${compact ? 'compact' : ''}"><div class="muzakki-id-card-head">${tenantBrandMarkup(tenant, 'card')}<span class="eyebrow">KARTU MUSTAHIK DIGITAL · ${esc(tenant?.publicCode || tenant?.id || mustahik.tenantId)}</span></div><div class="muzakki-id-card-body"><div class="muzakki-id-card-info"><span>Nama Mustahik</span><b>${esc(A.displayName(person))}</b><span>ID Pendaftaran</span><b class="mono">${esc(mustahik.registrationId || '—')}</b><span>Asnaf</span><b>${esc(mustahik.finalStatus || mustahik.asnaf || 'Belum diklasifikasi')}</b><span>Status</span><b>${mustahik.status === 'terverifikasi' ? 'Terverifikasi' : 'Belum terverifikasi'}</b></div><div class="muzakki-id-card-qr">${A.qr(mustahikToken(mustahik))}<small>PINDAI SAAT PENERIMAAN</small></div></div><div class="muzakki-id-card-foot"><span>Berlaku hanya di ${esc(tenant?.name || mustahik.tenantId)}</span><span>KUPON PENERIMAAN ZAKAT</span></div></article>`
  }
  function mustahikCardPrintHtml(mustahik, person) {
    const tenant = db.tenants.find((item) => item.id === mustahik.tenantId)
    return `<main class="muzakki-card-print">${mustahikCardMarkup(mustahik, person)}<p class="muzakki-card-print-note">Kartu Mustahik untuk ${esc(tenant?.name || mustahik.tenantId)}. QR digunakan Relawan untuk mencocokkan penerima dengan batch penyaluran; kartu saja tidak mengesahkan penyaluran.</p></main><style>body{font-family:Arial,sans-serif;background:#f5f7f5;margin:0;padding:24px}.muzakki-card-print{max-width:820px;margin:0 auto}.muzakki-id-card{position:relative;isolation:isolate;overflow:hidden;background:#fff;border:2px solid #145b43;border-radius:22px;padding:30px;color:#173b30;box-shadow:0 12px 32px #1232}.muzakki-id-card::before{content:"";position:absolute;z-index:0;inset:0;background:url("assets/sizisnur-logo-mark.png") center 58%/300px 300px no-repeat;opacity:.045;pointer-events:none}.muzakki-id-card>*{position:relative;z-index:1}.muzakki-id-card-head{display:flex;justify-content:space-between;align-items:center;gap:18px;border-bottom:1px solid #d5e2db;padding-bottom:18px}.muzakki-id-card-head .tenant-brand-lockup{justify-content:flex-start;flex:1}.muzakki-id-card-head .tenant-brand-tenant-slot{width:58px;height:58px;flex-basis:58px}.muzakki-id-card-head .tenant-brand-name{font-size:22px}.muzakki-id-card-head>.eyebrow{flex:0 0 auto}.tenant-brand-lockup{display:flex;align-items:center;gap:10px;min-width:0}.tenant-brand-tenant-slot{position:relative;display:grid;place-items:center;flex:0 0 48px;width:48px;height:48px;overflow:hidden;border-radius:10px;background:#e8f3ec}.tenant-brand-tenant-logo{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#fff}.tenant-brand-monogram{font-weight:900;color:#145b43}.tenant-brand-copy{display:grid;gap:4px;min-width:0}.tenant-brand-name{font-size:18px;overflow-wrap:anywhere}.muzakki-id-card-body{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:24px 0}.muzakki-id-card-info{display:grid;gap:6px}.muzakki-id-card-info span,.muzakki-id-card-qr small{font-size:11px;color:#557}.muzakki-id-card-info b{font-size:19px;margin-bottom:10px}.muzakki-id-card-qr{width:230px;text-align:center}.muzakki-id-card-qr svg{width:210px;height:210px;display:block;margin:auto}.muzakki-id-card-foot{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #d5e2db;padding-top:14px;font-size:11px;font-weight:bold}@media print{body{background:#fff;padding:0}.muzakki-id-card{box-shadow:none;break-inside:avoid}}</style>`
  }
  function getMustahikCardData(mustahikId, tenantId = currentTenantId()) {
    const mustahik = db.mustahiks.find((item) => item.id === mustahikId && item.tenantId === tenantId)
    const person = mustahik && db.persons.find((item) => item.id === mustahik.personId && item.tenantId === tenantId)
    if (!mustahik || !person) throw new Error('Data Mustahik tidak ditemukan pada lembaga aktif')
    if (mustahik.status !== 'terverifikasi') throw new Error('Kartu Mustahik hanya dapat diterbitkan setelah survei terverifikasi')
    window.__SIZISNUR_MUSTAHIK_IDS?.ensure?.(mustahik)
    return { mustahik, person }
  }
  function mustahikCardModalMarkup(mustahik, person) {
    return `${alert('Tunjukkan kartu ini kepada Relawan saat menerima zakat. QR hanya cocok untuk Mustahik yang tercantum pada batch tugas Relawan; kartu tidak menggantikan pemeriksaan kehadiran dan konfirmasi penyerahan.', 'light')}${mustahikCardMarkup(mustahik, person)}<div class="form-actions"><button type="button" class="btn primary" data-v5-action="mustahik-card-png-v5" data-id="${esc(mustahik.id)}">Unduh kartu PNG</button><button type="button" class="btn" data-v5-action="mustahik-card-pdf-v5" data-id="${esc(mustahik.id)}">Cetak / Simpan PDF</button></div>`
  }
  function issueMustahikCardAndNotify(mustahik, person, options = {}) {
    if (!mustahik || !person || mustahik.cardIssuedAt) return false
    mustahik.cardIssuedAt = timestamp()
    mustahik.cardIssuedBy = activeUser()?.id || 'SYSTEM'
    A.aud('MUSTAHIK_KARTU', `Kartu Mustahik ${mustahik.registrationId} diterbitkan untuk ${A.displayName(person)}`)
    const jobs = window.__SIZISNUR_NOTIFICATION_CENTER?.enqueue?.({
      tenantId: mustahik.tenantId,
      personId: person.id,
      type: 'mustahik_card',
      channels: Array.isArray(options.channels) ? options.channels : undefined,
      sourceRef: mustahik.id,
      subject: `Kartu Mustahik ${mustahik.registrationId || mustahik.id}`,
      metadata: { attachmentLabel: 'Kartu Mustahik digital', referenceLabel: mustahik.registrationId || mustahik.id, registrationId: mustahik.registrationId || mustahik.id, cardReference: mustahik.registrationId || mustahik.id, cardImageMarkup: window.__SIZISNUR_MUSTAHIK_CARDS?.markup?.(mustahik, person) || '' },
    }) || []
    A.persist()
    return jobs
  }
  function showMustahikCardModal(mustahikId) {
    if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat melihat pratinjau Kartu Mustahik')
    const { mustahik, person } = getMustahikCardData(mustahikId)
    const note = mustahik.cardIssuedAt
      ? alert('Kartu sudah diterbitkan. Pratinjau ini tidak membuat pengiriman baru.', 'light')
      : alert('Ini pratinjau internal Admin. Membuka atau mengunduh pratinjau tidak menerbitkan kartu dan tidak mengirim notifikasi. Gunakan alur persetujuan WhatsApp atau tindakan penerbitan email/lokal.', 'warn')
    A.modal(`Pratinjau Kartu Mustahik · ${A.displayName(person)}`, `${note}${mustahikCardModalMarkup(mustahik, person)}`, true)
  }
  async function downloadMustahikCardPng(mustahikId, tenantId = currentTenantId()) {
    const { mustahik, person } = getMustahikCardData(mustahikId, tenantId)
    const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 760
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Browser tidak menyediakan Canvas untuk membuat Kartu Mustahik PNG')
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#145b43'; ctx.fillRect(0, 0, canvas.width, 18)
    const tenant = db.tenants.find((item) => item.id === mustahik.tenantId)
    await drawPlatformWatermarkCanvas(ctx, { x: 410, y: 220, size: 380, opacity: 0.045 })
    await drawTenantBrandCanvas(ctx, tenant, { x: 70, y: 32, logoSize: 68, titleSize: 42, canvasWidth: canvas.width, rightPadding: 70 })
    ctx.fillStyle = '#61736b'; ctx.font = '22px Arial'; ctx.textAlign = 'left'; ctx.fillText('KARTU MUSTAHIK DIGITAL · KUPON PENERIMAAN', 70, 145)
    ctx.fillStyle = '#61736b'; ctx.font = '32px Arial'; ctx.fillText('Nama Mustahik', 70, 245)
    ctx.fillStyle = '#233'; ctx.font = 'bold 40px Arial'; ctx.fillText(String(A.displayName(person) || '').slice(0, 35), 70, 300)
    ctx.fillStyle = '#61736b'; ctx.font = '23px Arial'; ctx.fillText('ID Pendaftaran', 70, 390)
    ctx.fillStyle = '#233'; ctx.font = 'bold 34px Arial'; ctx.fillText(String(mustahik.registrationId || '').slice(0, 24), 70, 435)
    ctx.fillStyle = '#61736b'; ctx.font = '22px Arial'; ctx.fillText(`Asnaf: ${mustahik.finalStatus || mustahik.asnaf || '—'}`, 70, 510)
    ctx.fillText(`Berlaku hanya di ${tenant?.name || mustahik.tenantId}`, 70, 560)
    ctx.fillText('Tunjukkan kepada Relawan saat menerima bantuan', 70, 650)
    const svg = A.qr(mustahikToken(mustahik)).match(/<svg[\s\S]*?<\/svg>/i)?.[0]
    if (!svg) throw new Error('QR Kartu Mustahik tidak dapat dibuat')
    ctx.fillStyle = '#ffffff'; ctx.fillRect(790, 190, 340, 340)
    await drawQrCanvas(ctx, svg, 810, 210, 300)
    ctx.strokeStyle = '#d5e2db'; ctx.lineWidth = 3; ctx.strokeRect(790, 190, 340, 340)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('Browser tidak dapat membuat gambar Kartu Mustahik')
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a')
    anchor.href = url; anchor.download = `Kartu-Mustahik-${mustahik.registrationId}.png`; document.body.appendChild(anchor); anchor.click(); anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function printMustahikCardPdf(mustahikId, tenantId = currentTenantId()) {
    const { mustahik, person } = getMustahikCardData(mustahikId, tenantId)
    A.printWindow(`Kartu Mustahik ${mustahik.registrationId}`, mustahikCardPrintHtml(mustahik, person), false)
  }
  window.__SIZISNUR_MUSTAHIK_CARDS = { token: mustahikToken, markup: mustahikCardMarkup, lookup: getMustahikCardData, issue: issueMustahikCardAndNotify, show: showMustahikCardModal, download: downloadMustahikCardPng, print: printMustahikCardPdf }
  window.__SIZISNUR_MUZAKKI_CARDS = {
    ensure: ensureMuzakkiCard, token: muzakkiCardToken, lookup: lookupMuzakkiCard,
    validateContacts: validateTenantMuzakkiContacts, delivery: simulateMuzakkiCardDelivery,
    markup: muzakkiCardMarkup, deliveryMarkup: cardDeliveryMarkup,
    download: downloadMuzakkiCardPng, print: printMuzakkiCardPdf,
  }
  function personalTransactionsForUser(userId = activeUser()?.id) {
    const account = accountForUser(userId)
    const memberships = db.muzakkiMemberships.filter((x) => x.userId === userId)
    const membershipKeys = new Set(memberships.map((x) => `${x.tenantId}|${x.personId}`))
    const tenantIds = new Set(memberships.map((x) => x.tenantId))
    return db.transactions.filter((tx) => {
      if (!tenantIds.has(tx.tenantId)) return false
      const linkedToAccount = Boolean(account?.id && tx.accountId === account.id)
      const linkedToPerson = Boolean(tx.personId && membershipKeys.has(`${tx.tenantId}|${tx.personId}`))
      return linkedToAccount || linkedToPerson
    }).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  }
  function isPersonalTransaction(tx, userId = activeUser()?.id) {
    if (!tx) return false
    return personalTransactionsForUser(userId).some((item) => item.id === tx.id)
  }
  function hasCommitteeTransactionProgress(tx) {
    if (!tx) return true
    const linkedDeposit = db.deposits.some((deposit) => deposit.tenantId === tx.tenantId
      && Array.isArray(deposit.transactionIds) && deposit.transactionIds.includes(tx.id))
    return Boolean(
      tx.verifiedAt || tx.verifiedBy || tx.handledBy || tx.operatorId || tx.assignedAmilId
      || tx.shiftId || tx.depositId || linkedDeposit
    )
  }
  function canMuzakkiCancelTransaction(tx, userId = activeUser()?.id) {
    return activeUser()?.role === 'Muzakki'
      && isPersonalTransaction(tx, userId)
      && tx.source === 'self-service'
      && tx.status === 'pending'
      && !hasCommitteeTransactionProgress(tx)
  }
  function openMuzakkiTransactionCancel(txId) {
    if (activeUser()?.role !== 'Muzakki') throw new Error('Hanya Muzakki pemilik transaksi yang dapat mengajukan pembatalan')
    const tx = db.transactions.find((item) => item.id === txId)
    if (!tx || !canMuzakkiCancelTransaction(tx)) throw new Error('Transaksi tidak dapat dibatalkan. Pembatalan hanya tersedia untuk rencana mandiri yang masih Pending dan belum diproses Amil/panitia.')
    const total = effectiveTotals(tx)
    A.modal(`Batalkan rencana ${tx.serial}`, `<div class="alert warn"><b>Periksa sebelum membatalkan.</b><p>Transaksi ini masih menunggu verifikasi Amil, belum berstatus Paid, dan belum masuk proses shift atau berita acara setoran panitia. Setelah dibatalkan, QR lama langsung tidak berlaku dan tidak dapat dipakai untuk verifikasi. Anda dapat membuat rencana baru selama periode masih aktif.</p></div><div class="mini-list"><div class="mini-item"><span>Nomor transaksi</span><b class="mono">${esc(tx.serial)}</b></div><div class="mini-item"><span>Jenis zakat</span><b>${esc((tx.lines || []).map((line) => line.category).join(', '))}</b></div><div class="mini-item"><span>Total uang / beras</span><b>${money(total.money)} · ${kilos(total.rice)}</b></div><div class="mini-item"><span>Status sekarang</span>${statusPill(tx.status, 'transaction')}</div></div><form data-v5-form="self-transaction-cancel" data-id="${esc(tx.id)}">${A.textarea('Alasan pembatalan (wajib)', 'reason', '')}<label class="check"><input type="checkbox" name="confirmCancel" value="yes" required> Saya memahami bahwa transaksi dan QR ini akan dibatalkan.</label><div class="form-actions"><button type="submit" class="btn danger">Ya, batalkan transaksi</button></div></form>`, true)
  }
  function personalTransactionProgress(tx) {
    const deposit = db.deposits.find((x) => x.tenantId === tx.tenantId && Array.isArray(x.transactionIds) && x.transactionIds.includes(tx.id))
    if (deposit?.status === 'terverifikasi') return {
      label: 'Terverifikasi Bendahara', detail: 'Berita acara setoran telah lulus pencocokan kas dan rekening oleh Bendahara.', kind: 'ok', verified: true,
    }
    if (['selisih', 'selisih_bank'].includes(deposit?.status)) return {
      label: 'Perlu tindak lanjut Bendahara', detail: 'Ada selisih pada pencocokan setoran. Status belum terverifikasi.', kind: 'warn', verified: false,
    }
    if (deposit?.status === 'kas_diterima' || tx.status === 'kas_diterima') return {
      label: 'Kas diterima · menunggu rekening', detail: 'Kas fisik sudah dicocokkan. Rekening atau saldo logistik masih menunggu rekonsiliasi.', kind: 'warn', verified: false,
    }
    if (deposit || ['disetor'].includes(tx.status)) return {
      label: 'Diserahkan ke Bendahara', detail: 'Setoran menunggu pencocokan kas dan rekening. Belum terverifikasi.', kind: 'warn', verified: false,
    }
    if (tx.status === 'paid') return {
      label: 'Disahkan Amil · menunggu Bendahara', detail: 'Pembayaran sudah disahkan Amil, tetapi belum berstatus Terverifikasi sampai berita acara setoran lulus rekonsiliasi Bendahara.', kind: 'warn', verified: false,
    }
    if (['expired', 'kedaluwarsa'].includes(tx.status)) return {
      label: 'Kedaluwarsa', detail: 'Rencana transaksi melewati batas waktu atau periode telah ditutup.', kind: 'bad', verified: false,
    }
    if (tx.status === 'batal') return {
      label: 'Dibatalkan', detail: 'Transaksi ini tidak dihitung sebagai penerimaan aktif.', kind: 'bad', verified: false,
    }
    if (tx.status === 'ditolak') return {
      label: 'Ditolak petugas', detail: tx.rejectionReason ? `Transaksi ditolak oleh petugas: ${tx.rejectionReason}` : 'Transaksi ditolak oleh petugas dan tidak dihitung sebagai penerimaan aktif.', kind: 'bad', verified: false,
    }
    if (tx.status === 'terverifikasi') return {
      label: 'Menunggu konfirmasi berita acara', detail: 'Status transaksi saja belum cukup. Verifikasi Bendahara harus tercatat pada berita acara setoran.', kind: 'warn', verified: false,
    }
    return {
      label: 'Menunggu verifikasi Amil', detail: 'Tunjukkan QR atau nomor transaksi kepada Amil. Pembayaran belum disahkan.', kind: 'info', verified: false,
    }
  }
  function personalStatusPill(tx) {
    const progress = personalTransactionProgress(tx)
    return `<span class="tag ${progress.kind}">${esc(progress.label)}</span>`
  }
  function periodLabelForTransaction(tx) {
    const period = db.periods.find((x) => x.id === tx.periodId && x.tenantId === tx.tenantId)
    return window.__SIZISNUR_PERIOD_LABEL?.(period) || period?.name || 'Periode arsip'
  }
  function personalHistoryRow(tx) {
    const totals = effectiveTotals(tx)
    const categories = (tx.lines || []).map((line) => line.category).filter(Boolean)
    return [
      esc(new Date(tx.createdAt).toLocaleDateString('id-ID')),
      `<b>${esc(periodLabelForTransaction(tx))}</b><div class="tiny">${esc(tenantLabel(tx.tenantId))}</div>`,
      `<b class="mono">${esc(tx.serial || tx.id)}</b>`,
      esc([...new Set(categories)].join(', ') || 'Rincian belum tersedia'),
      transactionSourceMarkup(tx), money(totals.money), kilos(totals.rice), personalStatusPill(tx),
      actionFor('Lihat bukti', 'receipt-open', tx.id, 'sm'),
    ]
  }
  function inactivePeriodTransactionRow(tx) {
    const totals = effectiveTotals(tx)
    const categories = (tx.lines || []).map((line) => line.category).filter(Boolean)
    return [
      esc(new Date(tx.createdAt).toLocaleDateString('id-ID')),
      `<b class="mono">${esc(tx.serial || tx.id)}</b>`,
      esc([...new Set(categories)].join(', ') || 'Rincian belum tersedia'),
      transactionSourceMarkup(tx), money(totals.money), kilos(totals.rice), personalStatusPill(tx),
      '<span class="caption">QR tidak aktif</span>',
    ]
  }
  function myZisPage() {
    expirePending()
    const u = activeUser()
    const account = accountForUser()
    const membership = memberForUser()
    const person = currentAccountPerson()
    const tenants = db.muzakkiMemberships.filter((x) => x.userId === u.id && db.tenants.some((tenant) => tenant.id === x.tenantId && tenant.status === 'aktif'))
    const anyActiveTenant = db.tenants.some((tenant) => tenant.status === 'aktif')
    if (!tenants.length) {
      return `${A.boxhead('Dashboard Zakat Saya', 'Ringkasan pribadi akan aktif setelah akun terhubung dengan lembaga zakat.')}
        <section class="card my-zis-dashboard">
          <div class="my-zis-dashboard-head"><div><span class="eyebrow">AREA PRIBADI MUZAKKI</span><h2>Assalamu’alaikum, ${esc((account?.displayName || u.name).split(' ')[0])}</h2><p>Akun Anda belum terhubung dengan lembaga mana pun.</p></div><span class="tag warn">Belum terhubung</span></div>
          <div class="two-col">
            <section class="card"><h3>Data akun Anda</h3><div class="my-zis-person-details">
              <div><span>Nama lengkap</span><b>${esc(account?.displayName || u.name)}</b></div>
              <div><span>Nomor HP</span><b>${esc(account?.phone || '—')}</b></div>
              <div><span>Email</span><b>${esc(account?.email || '—')}</b></div>
              <div><span>Alamat lengkap</span><b>${esc(account?.address || '—')}</b></div>
            </div></section>
            <section class="card"><h3>Daftar ke lembaga</h3><p>Pilih lembaga yang akan Anda ikuti setelah akun dibuat. Status domisili, RW/RT, dan alamat untuk lembaga tersebut diisi pada tahap ini.</p>${anyActiveTenant ? action('Pilih lembaga', 'tenant-join', 'primary') : '<span class="tag warn">Belum ada lembaga terdaftar</span>'}</section>
          </div>
          ${anyActiveTenant ? '<div class="alert light">Anda dapat menghubungkan akun ke satu atau beberapa lembaga. Setiap lembaga memiliki data keanggotaan, periode, transaksi, dan QR masing-masing.</div>' : '<div class="alert warn"><b>Belum ada Lembaga yang terdaftar.</b> Silakan tunggu Admin SiZisNur menambahkan lembaga atau menyetujui pengajuan lembaga. Setelah ada lembaga aktif, tombol Pilih lembaga akan tersedia.</div>'}
        </section>`
    }
    const period = currentPeriod()
    const transactions = personalTransactionsForUser(u.id)
    const periodTransactions = transactions.filter((x) => x.tenantId === currentTenantId() && x.periodId === period?.id)
    const activePeriodTransactions = periodTransactions.filter((x) => !['batal', 'expired', 'kedaluwarsa'].includes(x.status))
    const inactivePeriodTransactions = periodTransactions.filter((x) => ['batal', 'expired', 'kedaluwarsa'].includes(x.status))
    const latestPeriodTransaction = periodTransactions[0] || null
    const totals = {
      money: sum(activePeriodTransactions, (x) => effectiveTotals(x).money),
      rice: sum(activePeriodTransactions, (x) => effectiveTotals(x).rice),
      jiwa: sum(activePeriodTransactions, transactionFitrahQuantity),
    }
    const latestProgress = latestPeriodTransaction ? personalTransactionProgress(latestPeriodTransaction) : null
    const nextTxBlocked = period && oneTxPerTenantPeriod(account?.id, currentTenantId(), period.id, person?.id)
    const pending = periodTransactions.filter((x) => x.status === 'pending')
    const historicalTransactions = transactions.filter((x) => !(x.tenantId === currentTenantId() && x.periodId === period?.id))
    const breakdownRows = activePeriodTransactions.flatMap((tx) => (tx.lines || []).map((line, index) => {
      const proofAction = actionFor('Lihat bukti / QR', 'receipt-open', tx.id, 'sm')
      const cancelAction = index === 0 && canMuzakkiCancelTransaction(tx, u.id)
        ? actionFor('Batalkan', 'self-tx-cancel-open', tx.id, 'sm danger')
        : ''
      return [
        esc(line.category || 'Jenis zakat belum dicantumkan'),
        line.type === 'beras' ? 'Beras' : 'Uang',
        line.type === 'beras' ? kilos(line.value) : money(line.value),
        `<span class="mono">${esc(tx.serial || tx.id)}</span>`,
        transactionSourceMarkup(tx),
        personalStatusPill(tx),
        `<div class="actions">${proofAction}${cancelAction}</div>`,
      ]
    }))
    const periodStatus = latestPeriodTransaction
      ? `${personalStatusPill(latestPeriodTransaction)}<p class="caption">${esc(latestProgress.detail)}</p>`
      : '<span class="tag info">Belum ada zakat tercatat</span><p class="caption">Belum ditemukan transaksi atas nama akun ini pada periode aktif.</p>'
    const createAction = period && !nextTxBlocked
      ? action('Buat rencana zakat', 'self-tx-new', 'primary')
      : period && nextTxBlocked
        ? '<span class="tag info">Transaksi periode ini sudah dibuat</span>'
        : '<span class="tag warn">Periode zakat belum dibuka</span>'
    const tenantPicker = tenants.length > 1
      ? `<div class="my-zis-tenant-picker"><label for="muzakki-tenant-switch">Data lembaga</label><select id="muzakki-tenant-switch">${tenants.map((m) => `<option value="${esc(m.tenantId)}" ${m.tenantId === currentTenantId() ? 'selected' : ''}>${esc(tenantLabel(m.tenantId))}</option>`).join('')}</select></div>`
      : `<span class="tag info">${esc(tenantLabel(currentTenantId()))}</span>`
    const personalDashboard = `<section class="my-zis-dashboard">
      <div class="my-zis-dashboard-head"><div><span class="eyebrow">AREA PRIBADI MUZAKKI</span><h2>Assalamu’alaikum, ${esc((person ? A.displayName(person) : account?.displayName || u.name).split(' ')[0])}</h2><p>Di sini hanya ditampilkan pencatatan zakat yang terhubung dengan akun Anda.</p></div><div class="my-zis-tenant-control">${tenantPicker}</div></div>
      <div class="cards my-zis-summary-cards">
        ${A.stat('Status zakat periode ini', latestProgress ? latestProgress.label : 'Belum tercatat', esc(window.__SIZISNUR_PERIOD_LABEL?.(period) || period?.name || 'Periode belum aktif'))}
        ${A.stat('Total uang tercatat', money(totals.money), 'Transaksi pribadi pada periode aktif')}
        ${A.stat('Total beras tercatat', kilos(totals.rice), 'Dicatat terpisah dari uang')}
        ${A.stat('Jiwa zakat fitrah', `${Number(totals.jiwa || 0).toLocaleString('id-ID')}`, 'Tidak mencampur hari Fidyah atau kasus Kafarat')}
      </div>
      <div class="two-col my-zis-current-grid">
        <section class="card my-zis-status-card"><div class="card-top"><h3>Status zakat periode ini</h3>${createAction}</div><div class="my-zis-status-main">${periodStatus}</div>${pending.length ? alert(`Ada ${pending.length} transaksi yang masih menunggu pemeriksaan Amil. Tunjukkan QR transaksi kepada Amil.`, 'warn') : ''}<p class="caption">Catatan: pembayaran berstatus Paid berarti disahkan Amil. Status Terverifikasi hanya diberikan setelah berita acara setoran lulus rekonsiliasi Bendahara.</p></section>
        <section class="card"><h3>Rincian zakat atas nama Anda</h3><div class="my-zis-person-details"><div><span>Nama Muzakki</span><b>${esc(person ? A.displayName(person) : account?.displayName || u.name)}</b></div><div><span>Periode</span><b>${esc(window.__SIZISNUR_PERIOD_LABEL?.(period) || period?.name || 'Belum ada periode aktif')}</b></div><div><span>Jumlah transaksi</span><b>${activePeriodTransactions.length}</b></div><div><span>Status verifikasi Bendahara</span><b>${latestProgress?.verified ? '<span class="tag ok">Sudah terverifikasi</span>' : '<span class="tag warn">Belum terverifikasi</span>'}</b></div></div></section>
      </div>
      <section class="card"><div class="card-top"><div><h3>Jenis zakat yang tercatat periode ini</h3><p class="caption">Tombol Lihat bukti / QR dapat digunakan kembali kapan saja selama transaksi masih tersimpan. Pembatalan hanya tersedia sebelum transaksi diperiksa Amil dan diproses panitia.</p></div></div>${A.table(['Jenis zakat', 'Media', 'Nilai', 'Nomor transaksi', 'Sumber Input', 'Status', 'Bukti / tindakan'], breakdownRows)}</section>
      ${inactivePeriodTransactions.length ? `<section class="card"><div class="card-top"><div><h3>Transaksi tidak aktif periode ini</h3><p class="caption">Transaksi yang dibatalkan atau kedaluwarsa tetap ditampilkan sebagai riwayat, tetapi tidak dihitung sebagai penerimaan. QR-nya tidak dapat digunakan.</p></div><span class="tag info">${inactivePeriodTransactions.length} transaksi</span></div>${A.table(['Tanggal', 'Nomor transaksi', 'Jenis zakat', 'Sumber Input', 'Uang', 'Beras', 'Status', 'QR'], inactivePeriodTransactions.map(inactivePeriodTransactionRow))}</section>` : ''}
      <section class="card"><div class="card-top"><div><h3>Riwayat zakat sebelumnya</h3><p class="caption">Riwayat lintas periode dan lembaga yang terhubung ke akun atau identitas Muzakki Anda.</p></div><span class="tag info">${historicalTransactions.length} transaksi</span></div>${historicalTransactions.length ? A.table(['Tanggal', 'Periode / lembaga', 'Nomor', 'Jenis zakat', 'Sumber Input', 'Uang', 'Beras', 'Status', 'Bukti'], historicalTransactions.map(personalHistoryRow)) : alert('Belum ada riwayat zakat dari periode sebelumnya. Transaksi pada periode aktif akan muncul di bagian atas.', 'light')}</section>
    </section>`
    return `${A.boxhead('Dashboard Zakat Saya', `Laporan pribadi ${esc(tenantLabel(currentTenantId()))} · ${esc(window.__SIZISNUR_PERIOD_LABEL?.(period) || period?.name || 'Tidak ada periode aktif')}`, '')}${personalDashboard}`
  }

  function muzakkiServicesPage() {
    const u = activeUser()
    const account = accountForUser()
    const tenants = db.muzakkiMemberships.filter((x) => x.userId === u.id && db.tenants.some((tenant) => tenant.id === x.tenantId && tenant.status === 'aktif'))
    const anyActiveTenant = db.tenants.some((tenant) => tenant.status === 'aktif')
    if (!tenants.length) {
      return `${A.boxhead('Layanan Mandiri', 'Kelola data pribadi dan siapkan layanan setelah akun terhubung dengan lembaga.', '')}
        <section class="card">
          <div class="my-zis-dashboard-head"><div><span class="eyebrow">PENGATURAN AKUN MUZAKKI</span><h2>Profil akun Anda</h2><p>Akun belum terhubung dengan lembaga. Pilih lembaga terlebih dahulu untuk melengkapi profil keanggotaan, data keluarga, dan kalkulator zakat.</p></div><span class="tag warn">Belum terhubung</span></div>
          <div class="my-zis-person-details section-gap">
            <div><span>Nama lengkap</span><b>${esc(account?.displayName || u.name)}</b></div>
            <div><span>Nomor HP</span><b>${esc(account?.phone || '—')}</b></div>
            <div><span>Email</span><b>${esc(account?.email || '—')}</b></div>
            <div><span>Alamat lengkap</span><b>${esc(account?.address || '—')}</b></div>
          </div>
          <div class="form-actions">${anyActiveTenant ? action('Pilih lembaga', 'tenant-join', 'primary') : '<span class="tag warn">Belum ada lembaga terdaftar</span>'}</div>
          <div class="alert ${anyActiveTenant ? 'light' : 'warn'}">${anyActiveTenant ? 'Setelah bergabung, halaman ini menyediakan pengaturan profil pada lembaga, data keluarga tanggungan, dan kalkulator zakat.' : '<b>Belum ada Lembaga yang terdaftar.</b> Akun Anda tetap aktif. Admin SiZisNur perlu menambahkan lembaga atau menyetujui pengajuan terlebih dahulu.'}</div>
        </section>`
    }
    const person = currentAccountPerson()
    const member = memberForUser()
    const household = householdForUser()
    const myCard = person ? cardRecordForPerson(currentTenantId(), person.id) : null
    const cardSection = person ? `<section class="card"><div class="card-top"><div><h3>Kartu Muzakki</h3><p class="caption">Kartu hanya berlaku pada lembaga yang sedang dipilih. Tunjukkan QR ini kepada petugas untuk pencarian identitas.</p></div><span class="tag ${myCard?.active === false ? 'bad' : 'ok'}">${myCard ? (myCard.active === false ? 'Tidak aktif' : 'Aktif') : 'Belum diterbitkan'}</span></div>${myCard ? `${muzakkiCardMarkup(person, myCard)}<div class="form-actions"><button type="button" class="btn primary" data-v5-action="muzakki-card-png" data-id="${esc(person.id)}">Unduh kartu PNG</button><button type="button" class="btn" data-v5-action="muzakki-card-pdf" data-id="${esc(person.id)}">Cetak / Simpan PDF</button></div>` : `<p>Kartu belum tersedia untuk keanggotaan ini.</p><div class="form-actions">${action('Terbitkan kartu', 'muzakki-card-self', 'primary')}</div>`}</section>` : ''
    const serviceSections = `<div class="my-zis-tools-content my-zis-services-content">
      ${cardSection}
      <section class="card"><div class="card-top"><h3>Lembaga yang terhubung</h3>${action('Gabung lembaga lain', 'tenant-join', 'sm')}</div>${A.table(['Lembaga', 'Daerah / RT', 'Status', 'Aksi'], tenants.map((m) => {
        const linkedTenant = db.tenants.find((tenant) => tenant.id === m.tenantId)
        const membershipStatus = m.tenantId === currentTenantId() ? '<span class="tag ok">Aktif</span>' : '<span class="tag info">Terhubung</span>'
        return [
          `<div class="tenant-membership-cell">${tenantMembershipLogoMarkup(linkedTenant)}<span>${esc(tenantLabel(m.tenantId))}</span></div>`,
          esc(domicileLabel(db.persons.find((p) => p.id === m.personId && p.tenantId === m.tenantId), m.tenantId)),
          membershipStatus,
          m.tenantId === currentTenantId() ? '—' : actionFor('Pilih', 'tenant-switch-button', m.tenantId, 'sm'),
        ]
      }))}</section>
      <div class="two-col"><section class="card"><h3>Profil dan wilayah alamat</h3><form data-v5-form="self-profile" data-require-contact="email-or-phone"><div class="grid-form">${A.fld('Nama lengkap', 'name', person?.name || account?.displayName || '', 'text', 'required')}${A.fld('Nomor WhatsApp (opsional)', 'phone', person?.phone || account?.phone || '', 'tel', 'autocomplete="tel"')}${A.fld('Email (opsional)', 'email', person?.email || account?.email || '', 'email', 'autocomplete="email"')}${domicileFieldMarkup(person, currentTenantId())}${A.textarea('Alamat lengkap', 'address', person?.address || account?.address || '')}</div><label class="check"><input type="checkbox" name="consent" value="yes" required> Saya menyetujui penggunaan data ini untuk layanan lembaga pada prototype</label><input type="hidden" name="whatsappTransactionalConsent" value="no"><label class="check"><input type="checkbox" name="whatsappTransactionalConsent" value="yes" ${member?.whatsappTransactionalConsent === true || Boolean(member?.whatsappTransactionalConsentAt) ? 'checked' : ''}> Saya bersedia menerima notifikasi transaksional lembaga melalui WhatsApp (struk, kartu Muzakki, dan pengingat zakat fitrah). Persetujuan ini opsional dan dapat dicabut.</label>${formButton('Simpan profil')}</form></section>
      <section class="card"><div class="card-top"><h3>Data keluarga tanggungan</h3>${action('Tambah anggota', 'household-add', 'sm')}</div><p class="caption">Data keluarga membantu menghitung kewajiban zakat fitrah dan jumlah jiwa yang ditanggung.</p><form data-v5-form="family-save"><div id="household-rows">${household.map((x) => `<div class="household-row"><input name="memberName" value="${esc(x.name)}" placeholder="Nama anggota" required><input name="relation" value="${esc(x.relation)}" placeholder="Hubungan"><button type="button" class="btn sm danger" data-v5-action="household-remove">Hapus</button></div>`).join('')}</div>${formButton('Simpan data keluarga')}</form></section></div>
      <section class="card"><h3>Kalkulator zakat</h3><p class="caption">Hitung estimasi sebelum membuat transaksi. Nilai tarif merupakan parameter lembaga yang harus disahkan pengelola.</p><form data-v5-form="zakat-calc"><div class="grid-form">${A.sel('Jenis perhitungan', 'calcType', [['fitrah', 'Zakat fitrah'], ['maal', 'Zakat maal'], ['profesi', 'Zakat profesi'], ['fidyah', 'Fidyah'], ['kafarat', 'Kafarat'], ['sedekah', 'Infak / sedekah']], 'fitrah')}${A.sel('Media', 'calcMedia', [['uang', 'Uang (Rp)'], ['beras', 'Beras (kg)']], 'uang')}${A.fld('Harta bersih (maal) / penghasilan profesi (Rp)', 'assetsValue', '', 'text', 'inputmode="numeric" data-format="idr"')}${A.sel('Periode penghasilan profesi', 'calcProfessionPeriod', [['monthly', 'Penghasilan bulanan'], ['annual', 'Akumulasi penghasilan satu tahun']], 'monthly')}${A.fld('Jumlah jiwa / hari / kasus', 'calcCount', household.length || 1, 'number', 'min="1"')}${A.sel('Status haul untuk zakat maal', 'calcHaul', [['no', 'Belum / tidak mencapai haul'], ['yes', 'Sudah mencapai haul satu tahun']], 'no')}${A.sel('Jenis kafarat', 'calcKafaratType', [['yamin', 'Melanggar sumpah (memberi makan 10 orang)'], ['puasa', 'Hubungan suami-istri pada siang Ramadan'], ['zihar', 'Zihar']], 'yamin')}${A.sel('Tahapan kafarat 60 orang', 'calcKafaratFeeding', [['no', 'Belum dipastikan / masih mampu tahapan sebelumnya'], ['yes', 'Tidak mampu tahapan sebelumnya; hitung opsi memberi makan 60 orang']], 'no')}${A.fld('Harga emas acuan per gram (Rp)', 'goldPrice', Math.round(A.rule()?.goldPricePerGram || 1078609), 'text', 'inputmode="numeric" data-format="idr" min="1" required')}</div><div id="zakat-calc-result" class="alert light">Pilih jenis perhitungan lalu tekan Hitung estimasi.</div><div class="form-actions"><button class="btn primary" type="submit">Hitung estimasi</button></div></form></section>
      <div class="alert light">Email dan WhatsApp hanya ditampilkan sebagai kanal notifikasi yang direncanakan. Pengiriman eksternal memerlukan API, persetujuan kontak, dan pengendalian privasi pada backend produksi.</div>
    </div>`
    return `${A.boxhead('Layanan Mandiri', 'Kelola profil, data keluarga tanggungan, dan hitung estimasi zakat dalam satu halaman tersendiri.', '')}<section class="card my-zis-tools my-zis-services-page">${serviceSections}</section>`
  }

  function muzakkiPayPlanPage() {
    expirePending()
    const u = activeUser()
    const account = accountForUser()
    const tenants = db.muzakkiMemberships.filter((x) => x.userId === u.id && db.tenants.some((tenant) => tenant.id === x.tenantId && tenant.status === 'aktif'))
    const anyActiveTenant = db.tenants.some((tenant) => tenant.status === 'aktif')
    if (!tenants.length) {
      return `${A.boxhead('Rencana Bayar Zakat', 'Siapkan rencana pembayaran zakat dari akun pribadi Anda.', '')}
        <section class="card"><div class="my-zis-dashboard-head"><div><span class="eyebrow">RENCANA PEMBAYARAN</span><h2>Hubungkan akun ke lembaga terlebih dahulu</h2><p>Untuk membuat rencana bayar, akun harus terdaftar pada lembaga yang menyediakan periode zakat aktif.</p></div><span class="tag warn">Belum terhubung</span></div>
          ${anyActiveTenant ? '<div class="alert light">Pilih lembaga aktif pada menu Layanan Mandiri terlebih dahulu.</div>' : '<div class="alert warn"><b>Belum ada Lembaga yang terdaftar.</b> Pembuatan rencana pembayaran akan tersedia setelah lembaga ditambahkan dan diaktifkan oleh Admin SiZisNur.</div>'}
          <div class="form-actions">${anyActiveTenant ? action('Pilih lembaga', 'tenant-join', 'primary') : ''}${actionFor('Buka Layanan Mandiri', 'quick-page', 'muzakki-services', 'sm')}</div></section>`
    }
    const member = memberForUser()
    const person = currentAccountPerson()
    const period = currentPeriod()
    const transactions = period ? personalTransactionsForUser(u.id).filter((tx) => tx.tenantId === currentTenantId() && tx.periodId === period.id).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))) : []
    const latest = transactions[0] || null
    const alreadyPlanned = period && oneTxPerTenantPeriod(account?.id, currentTenantId(), period.id, person?.id)
    const canCreate = Boolean(account && member && person && period && !alreadyPlanned)
    const planAction = canCreate
      ? action('Mulai rencana bayar zakat', 'self-tx-new', 'primary')
      : alreadyPlanned
        ? '<span class="tag info">Rencana periode ini sudah dibuat</span>'
        : !period
          ? '<span class="tag warn">Periode zakat belum dibuka</span>'
          : '<span class="tag warn">Lengkapi profil keanggotaan terlebih dahulu</span>'
    const currentStatus = latest
      ? `<div class="my-zis-status-main">${personalStatusPill(latest)}<p class="caption">Nomor transaksi: <b class="mono">${esc(latest.serial || latest.id)}</b></p><p class="caption">Dibuat ${esc(new Date(latest.createdAt).toLocaleString('id-ID'))}. Tunjukkan QR transaksi kepada Amil untuk pemeriksaan dan pengesahan.</p></div>`
      : '<div class="my-zis-status-main"><span class="tag info">Belum ada rencana pembayaran</span><p class="caption">Anda belum membuat rencana bayar pada periode lembaga yang sedang dipilih.</p></div>'
    const tenantChoice = tenants.length > 1
      ? `<div class="my-zis-tenant-picker"><label for="muzakki-tenant-switch">Lembaga aktif</label><select id="muzakki-tenant-switch">${tenants.map((m) => `<option value="${esc(m.tenantId)}" ${m.tenantId === currentTenantId() ? 'selected' : ''}>${esc(tenantLabel(m.tenantId))}</option>`).join('')}</select></div>`
      : `<span class="tag info">${esc(tenantLabel(currentTenantId()))}</span>`
    return `${A.boxhead('Rencana Bayar Zakat', 'Pilih jenis zakat, hitung estimasi, lalu simpan rencana untuk memperoleh QR transaksi yang akan diperiksa Amil.', '')}
      <section class="card">
        <div class="my-zis-dashboard-head"><div><span class="eyebrow">RENCANA PEMBAYARAN MUZAKKI</span><h2>Siapkan pembayaran Anda</h2><p>Rencana yang disimpan berstatus Pending sampai pembayaran fisik dan akad diperiksa oleh Amil.</p></div><div class="my-zis-tenant-control">${tenantChoice}</div></div>
        <div class="cards section-gap">${A.stat('Lembaga aktif', esc(tenantLabel(currentTenantId())), 'Ruang keanggotaan yang dipilih')}${A.stat('Periode zakat', esc(period?.name || 'Belum dibuka'), period ? 'Periode aktif lembaga' : 'Hubungi pengelola lembaga')}${A.stat('Jumlah keluarga', householdForUser().length, 'Data tanggungan pada akun')}${A.stat('Status rencana', latest ? latest.status === 'pending' ? 'Menunggu Amil' : latest.status : 'Belum dibuat', 'Satu rencana aktif per periode dan lembaga')}</div>
        <div class="two-col section-gap"><section class="card"><h3>Status rencana periode ini</h3>${currentStatus}</section><section class="card"><h3>Langkah pembayaran</h3><ol class="simple-steps"><li>Pilih jenis zakat dan media pembayaran.</li><li>Periksa estimasi berdasarkan tarif lembaga.</li><li>Simpan rencana dan tunjukkan QR kepada Amil.</li><li>Amil memeriksa penerimaan fisik dan memandu akad.</li></ol><div class="form-actions">${planAction}</div></section></div>
        <div class="form-actions">${actionFor('Kelola profil & keluarga', 'quick-page', 'muzakki-services', 'sm')}</div>
      </section>`
  }

  function transactionCombinationForRow(row) {
    const category = String(row?.querySelector?.('[data-line-field="category"]')?.value || '')
    const type = category === 'Zakat Fitrah' && row?.querySelector?.('[data-line-field="type"]')?.value === 'beras' ? 'beras' : 'uang'
    return { category, type, key: transactionLineKey(category, type) }
  }
  function allowedTransactionCategoriesForForm(form) {
    const counterForm = form?.matches?.('form[data-v5-form="operator-transaction"]') ? form : form?.closest?.('form[data-v5-form="operator-transaction"]')
    const sharedForm = form?.matches?.('[data-shared-transaction="yes"]') ? form : form?.closest?.('[data-shared-transaction="yes"]')
    const isRamadan = sharedForm ? sharedForm.dataset.isRamadan === 'yes' : currentPeriod()?.isRamadan === true
    const periodCategories = TRANSACTION_CATEGORIES.filter(([value]) => isRamadan || value !== 'Zakat Fitrah')
    return counterForm?.dataset?.counterPersonKind === 'mustahik'
      ? periodCategories.filter(([value]) => MUSTAHIK_COUNTER_CATEGORIES.has(value))
      : periodCategories
  }
  function nextTransactionCombination(form, rows = [...(form?.querySelectorAll?.('[data-transaction-line]') || [])]) {
    const allowed = new Set(allowedTransactionCategoriesForForm(form).map(([category]) => category))
    const used = new Set(rows.map((row) => transactionCombinationForRow(row).key))
    return TRANSACTION_INPUT_COMBINATIONS.find((choice) => allowed.has(choice.category) && !used.has(transactionLineKey(choice.category, choice.type))) || null
  }

  function transactionLineMarkup(prefix, index, units = 1, defaultValue = '', defaultCategory = 'Zakat Fitrah', defaultType = 'uang', isRamadan = currentPeriod()?.isRamadan === true) {
    const categories = TRANSACTION_CATEGORIES.filter(([value]) => isRamadan || value !== 'Zakat Fitrah')
    const selectedCategory = categories.some(([value]) => value === defaultCategory) ? defaultCategory : (categories[0]?.[0] || 'Fidyah')
    const catOptions = categories.map(([value, label]) => `<option value="${esc(value)}" ${value === selectedCategory ? 'selected' : ''}>${esc(label)}</option>`).join('')
    return `<section class="transaction-line card" data-transaction-line data-line-index="${index}">
      <div class="transaction-line-head"><div><b>Rincian pembayaran ${index + 1}</b><small>Satu baris untuk satu jenis zakat dan satu media</small></div><button type="button" class="btn sm danger" data-shared-transaction-action="remove-line" ${index === 0 ? 'hidden' : ''}>Hapus baris</button></div>
      <div class="grid-form transaction-line-fields">
        <div class="field"><label>Jenis zakat / donasi</label><select name="lines[${index}][category]" data-line-field="category" required>${catOptions}</select></div>
        <div class="field" data-line-wrap="media"><label>Media pembayaran</label><select name="lines[${index}][type]" data-line-field="type"><option value="uang" ${defaultType === 'uang' ? 'selected' : ''}>Uang (Rp)</option><option value="beras" ${defaultType === 'beras' ? 'selected' : ''}>Beras (kg)</option></select></div>
        <div class="field" data-line-wrap="quantity"><label data-line-label="quantity">Jumlah jiwa</label><input name="lines[${index}][jiwa]" data-line-field="jiwa" type="number" min="1" step="1" value="${Math.max(1, Number(units) || 1)}" required></div>
        <div class="field" data-line-wrap="assets" hidden><label data-line-label="assets">Harta bersih yang menjadi objek zakat (Rp)</label><input name="lines[${index}][assetsValue]" data-line-field="assetsValue" type="text" inputmode="numeric" data-format="idr" value=""></div>
        <div class="field" data-line-wrap="profession-period" hidden><label>Periode penghasilan profesi</label><select name="lines[${index}][professionPeriod]" data-line-field="professionPeriod"><option value="monthly">Penghasilan bulanan</option><option value="annual">Akumulasi penghasilan satu tahun</option></select></div>
        <div class="field" data-line-wrap="haul" hidden><label>Status haul</label><select name="lines[${index}][haulComplete]" data-line-field="haulComplete"><option value="no">Belum / tidak mencapai haul</option><option value="yes">Ya, sudah mencapai haul satu tahun</option></select></div>
        <div class="field" data-line-wrap="kafarat" hidden><label>Jenis kafarat</label><select name="lines[${index}][kafaratType]" data-line-field="kafaratType"><option value="yamin">Melanggar sumpah — opsi memberi makan 10 orang</option><option value="puasa">Hubungan suami-istri pada siang Ramadan</option><option value="zihar">Zihar</option></select></div>
        <div class="field" data-line-wrap="kafarat-stage" hidden><label>Tidak mampu menunaikan tahapan sebelumnya?</label><select name="lines[${index}][kafaratFeedingConfirmed]" data-line-field="kafaratFeedingConfirmed"><option value="no">Belum dipastikan / masih mampu tahapan sebelumnya</option><option value="yes">Ya, tidak mampu; hitung opsi memberi makan 60 orang</option></select></div>
        <div class="field transaction-line-amount"><label data-line-label="value">Nominal dibayarkan (Rp)</label><input name="lines[${index}][value]" data-line-field="value" type="text" inputmode="numeric" data-format="idr" data-auto-fill="true" value="${esc(defaultValue)}" required></div>
      </div>
      <div class="alert light transaction-line-preview" data-line-preview aria-live="polite">Kewajiban akan dihitung otomatis mengikuti tarif lembaga.</div>
      <label class="check transaction-line-excess" data-line-wrap="excess" hidden><input type="checkbox" name="lines[${index}][autoExcess]" data-line-field="autoExcess" value="yes"> Setujui pengalihan kelebihan pembayaran baris ini menjadi Infak/Sedekah.</label>
    </section>`
  }

  function transactionCalculatorFields(prefix, units = 1, defaultValue = '45.000', syncFitrahCount = true, isRamadan = currentPeriod()?.isRamadan === true) {
    const categoryCount = isRamadan ? 7 : 5
    const initialPaymentValue = isRamadan ? defaultValue : ''
    const introTitle = isRamadan ? 'Satu transaksi, maksimal tujuh jenis pembayaran' : 'Satu transaksi, maksimal lima jenis pembayaran'
    const intro = isRamadan
      ? 'Setiap jenis hanya boleh memiliki satu rincian: Zakat Fitrah Uang, Zakat Fitrah Beras, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah.'
      : 'Periode ini di luar bulan Ramadhan. Zakat Fitrah tidak tersedia; jenis yang dapat dicatat adalah Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah.'
    return `<div class="shared-transaction-form" data-shared-transaction="yes" data-is-ramadan="${isRamadan ? 'yes' : 'no'}" data-transaction-prefix="${esc(prefix)}" data-default-fitrah-count="${Math.max(1, Number(units) || 1)}" data-sync-fitrah-count="${syncFitrahCount ? 'yes' : 'no'}" data-next-line-index="1">
      <div class="alert light shared-transaction-intro"><b>${introTitle} (${categoryCount} rincian) pada periode ini.</b><br>${intro} Media beras hanya tersedia untuk Zakat Fitrah. Baris yang sudah dipakai tidak dapat ditambahkan kembali; gunakan Hapus baris bila perlu mengubah pilihan.</div>
      <div class="alert warn transaction-expiry-notice"><b>Batas verifikasi Amil: 2 jam sejak transaksi disimpan.</b><br>Segera bawa atau tunjukkan QR ini ke meja Amil agar rincian, akad, dan pembayaran dapat diperiksa sebelum batas waktunya. Setelah 2 jam, transaksi otomatis kedaluwarsa dan QR tidak dapat digunakan; Anda perlu membuat rencana transaksi baru.</div>
      <div class="shared-transaction-lines" data-transaction-lines>${transactionLineMarkup(prefix, 0, units, initialPaymentValue, isRamadan ? 'Zakat Fitrah' : 'Zakat Maal', 'uang', isRamadan)}</div>
      <div class="form-actions"><button type="button" class="btn" data-shared-transaction-action="add-line">＋ Tambah rincian jenis pembayaran</button></div>
      <div class="alert light transaction-calculation-preview" data-transaction-summary aria-live="polite">Total kewajiban dan pembayaran akan dihitung otomatis.</div>
    </div>`
  }

  function rulesForSharedTransaction(form) {
    const parentForm = form?.matches?.('form') ? form : form?.closest?.('form')
    const tenantId = parentForm?.dataset?.tenantId || parentForm?.dataset?.sharedTenantId || currentTenantId()
    return db.rules.find((item) => item.tenantId === tenantId) || A.rule()
  }

  function setTransactionLineFieldVisibility(row, name, visible, required = false) {
    const controlNames = {
      media: 'type', quantity: 'jiwa', assets: 'assetsValue',
      'profession-period': 'professionPeriod', haul: 'haulComplete', kafarat: 'kafaratType',
      'kafarat-stage': 'kafaratFeedingConfirmed', excess: 'autoExcess',
    }
    const wrapper = row?.querySelector(`[data-line-wrap="${name}"]`)
    const control = row?.querySelector(`[data-line-field="${controlNames[name] || name}"]`)
    if (wrapper) wrapper.hidden = !visible
    if (control) {
      control.disabled = !visible
      if ('required' in control) control.required = Boolean(visible && required)
    }
  }

  function synchronizeFitrahFormRows(form, rows) {
    const targetCount = Math.max(1, Number(form.dataset.defaultFitrahCount) || 1)
    const fitrahRows = rows.filter((row) => row.querySelector('[data-line-field="category"]')?.value === 'Zakat Fitrah')
    const syncEnabled = form.dataset.syncFitrahCount === 'yes'
    rows.forEach((row) => {
      const quantity = row.querySelector('[data-line-field="jiwa"]')
      const isFitrah = row.querySelector('[data-line-field="category"]')?.value === 'Zakat Fitrah'
      if (quantity) quantity.readOnly = Boolean(syncEnabled && isFitrah && fitrahRows.length === 1)
    })
    if (!syncEnabled) return { fitrahRows, valid: true, targetCount: null, synchronized: false }
    if (fitrahRows.length > targetCount) return { fitrahRows, valid: false, targetCount, synchronized: true }
    let assigned = 0
    fitrahRows.forEach((row, index) => {
      const quantity = row.querySelector('[data-line-field="jiwa"]')
      if (!quantity) return
      const remainingRows = fitrahRows.length - index - 1
      if (remainingRows === 0) quantity.value = String(targetCount - assigned)
      else {
        const desired = Math.max(1, Number(quantity.value) || 1)
        const normalized = Math.max(1, Math.min(desired, targetCount - assigned - remainingRows))
        quantity.value = String(normalized)
        assigned += normalized
      }
    })
    return { fitrahRows, valid: true, targetCount, synchronized: true }
  }

  function updateSharedTransactionForm(form) {
    if (!form) return
    const counterForm = form.matches?.('form[data-v5-form="operator-transaction"]') ? form : form.closest?.('form[data-v5-form="operator-transaction"]')
    const isMustahikCounter = counterForm?.dataset?.counterPersonKind === 'mustahik'
    if (!form.matches?.('[data-shared-transaction="yes"]')) form = form.querySelector?.('[data-shared-transaction="yes"]')
    if (!form?.matches?.('[data-shared-transaction="yes"]')) return
    const isRamadan = form.dataset.isRamadan === 'yes'
    const formRules = rulesForSharedTransaction(form)
    const rows = [...form.querySelectorAll('[data-transaction-line]')]
    const periodCategories = TRANSACTION_CATEGORIES.filter(([value]) => isRamadan || value !== 'Zakat Fitrah')
    const allowed = isMustahikCounter
      ? periodCategories.filter(([value]) => MUSTAHIK_COUNTER_CATEGORIES.has(value))
      : periodCategories
    // Repair a restored/legacy duplicate Fitrah media row predictably by
    // assigning the remaining medium to the later row. Other duplicate types
    // remain blocked in the options and are rejected by submit validation.
    const usedInOrder = new Set()
    rows.forEach((row) => {
      const category = row.querySelector('[data-line-field="category"]')?.value || 'Zakat Fitrah'
      const typeInput = row.querySelector('[data-line-field="type"]')
      if (category !== 'Zakat Fitrah') { usedInOrder.add(transactionLineKey(category, 'uang')); return }
      let type = typeInput?.value === 'beras' ? 'beras' : 'uang'
      if (usedInOrder.has(transactionLineKey(category, type))) {
        const alternative = ['uang', 'beras'].find((candidate) => !usedInOrder.has(transactionLineKey(category, candidate)))
        if (alternative) { type = alternative; if (typeInput) typeInput.value = type }
      }
      usedInOrder.add(transactionLineKey(category, type))
    })
    rows.forEach((row) => {
      const select = row.querySelector('[data-line-field="category"]')
      if (!select) return
      const current = select.value || (isMustahikCounter ? 'Fidyah' : (isRamadan ? 'Zakat Fitrah' : 'Zakat Maal'))
      const currentType = current === 'Zakat Fitrah' && row.querySelector('[data-line-field="type"]')?.value === 'beras' ? 'beras' : 'uang'
      const usedByOthers = new Set(rows.filter((other) => other !== row).map((other) => transactionCombinationForRow(other).key))
      select.innerHTML = allowed.map(([value, label]) => {
        const unavailable = value === 'Zakat Fitrah'
          ? ['uang', 'beras'].every((medium) => usedByOthers.has(transactionLineKey(value, medium)))
          : usedByOthers.has(transactionLineKey(value, 'uang'))
        return `<option value="${esc(value)}" ${unavailable && value !== current ? 'disabled' : ''}>${esc(label)}</option>`
      }).join('')
      select.value = allowed.some(([value]) => value === current) ? current : (allowed[0]?.[0] || 'Fidyah')
      const typeInput = row.querySelector('[data-line-field="type"]')
      if (typeInput && select.value === 'Zakat Fitrah') {
        const availableMedia = ['uang', 'beras'].filter((medium) => !usedByOthers.has(transactionLineKey('Zakat Fitrah', medium)))
        const selectedMedium = availableMedia.includes(currentType) ? currentType : (availableMedia[0] || currentType)
        typeInput.innerHTML = ['uang', 'beras'].map((medium) => `<option value="${medium}" ${medium === selectedMedium ? 'selected' : ''} ${usedByOthers.has(transactionLineKey('Zakat Fitrah', medium)) ? 'disabled' : ''}>${medium === 'uang' ? 'Uang (Rp)' : 'Beras (kg)'}</option>`).join('')
        typeInput.value = selectedMedium
      }
    })
    if (counterForm) {
      const intro = form.querySelector('.shared-transaction-intro')
      const addLine = form.querySelector('[data-shared-transaction-action="add-line"]')
      if (isMustahikCounter) {
        if (intro) intro.innerHTML = '<b>Transaksi Mustahik · maksimal tiga jenis pembayaran.</b><br>Identitas ini terdaftar sebagai Mustahik. Hanya Fidyah, Kafarat, dan Infak/Sedekah yang tersedia; masing-masing hanya boleh satu rincian.'
        if (addLine) addLine.textContent = '＋ Tambah jenis pembayaran'
        form.querySelectorAll('.transaction-line-head small').forEach((item) => { item.textContent = 'Satu baris untuk satu jenis pembayaran' })
        const submitButton = counterForm.querySelector('.transaction-submit-actions button[type="submit"]')
        if (submitButton) submitButton.textContent = 'Konfirmasi Pembayaran'
        const submitNote = counterForm.querySelector('.transaction-submit-note')
        if (submitNote) submitNote.textContent = 'Transaksi dicatat sebagai Pending. Tunjukkan QR kepada Amil untuk verifikasi pembayaran; transaksi belum lunas sampai disahkan Amil.'
      } else {
        if (intro) intro.innerHTML = isRamadan
          ? '<b>Satu transaksi, maksimal tujuh rincian.</b><br>Jenis yang tersedia: Zakat Fitrah Uang, Zakat Fitrah Beras, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Media beras hanya tersedia untuk Zakat Fitrah. Kelebihan dari kewajiban yang terhitung dialihkan ke Infak/Sedekah.'
          : '<b>Periode di luar bulan Ramadhan.</b><br>Zakat Fitrah tidak tersedia pada periode ini. Jenis yang tersedia: Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Dana Maal, Profesi, dan Infak/Sedekah dicatat sebagai arsip dan tidak masuk alokasi internal.'
        if (addLine) addLine.textContent = '＋ Tambah rincian jenis pembayaran'
        form.querySelectorAll('.transaction-line-head small').forEach((item) => { item.textContent = 'Satu baris per jenis; Fitrah Uang dan Beras terpisah' })
        const submitButton = counterForm.querySelector('.transaction-submit-actions button[type="submit"]')
        if (submitButton) submitButton.textContent = 'Konfirmasi Zakat'
        const submitNote = counterForm.querySelector('.transaction-submit-note')
        if (submitNote) submitNote.textContent = 'Tekan tombol ini untuk memproses transaksi dan menerbitkan QR. Tunjukkan QR kepada Amil untuk verifikasi pembayaran; transaksi belum lunas sampai disahkan Amil.'
      }
    }
    const addLineButton = form.querySelector('[data-shared-transaction-action="add-line"]')
    const nextChoice = nextTransactionCombination(form, rows)
    if (addLineButton) {
      addLineButton.disabled = rows.length >= MAX_TRANSACTION_INPUT_LINES || !nextChoice
      addLineButton.textContent = rows.length >= MAX_TRANSACTION_INPUT_LINES
        ? `Maksimal ${MAX_TRANSACTION_INPUT_LINES} rincian tercapai`
        : nextChoice ? '＋ Tambah rincian jenis pembayaran' : 'Semua jenis pembayaran sudah ditambahkan'
    }
    const fitrahSync = synchronizeFitrahFormRows(form, rows)
    let totalMoney = 0, totalRice = 0, dueMoney = 0, dueRice = 0
    const previews = []
    rows.forEach((row, idx) => {
      const field = (name) => row.querySelector(`[data-line-field="${name}"]`)
      const categoryInput = field('category')
      const category = categoryInput?.value || 'Zakat Fitrah'
      const categoryLabel = categoryInput?.parentElement?.querySelector('label')
      if (categoryLabel) categoryLabel.textContent = isMustahikCounter ? 'Jenis pembayaran / donasi' : 'Jenis zakat / donasi'
      const fitrah = category === 'Zakat Fitrah'
      const assetsBased = ['Zakat Maal', 'Zakat Profesi'].includes(category)
      const profession = category === 'Zakat Profesi'
      const maal = category === 'Zakat Maal'
      const kafarat = category === 'Kafarat'
      const kafaratStageVisible = kafarat && field('kafaratType')?.value !== 'yamin'
      const quantityBased = ['Zakat Fitrah', 'Fidyah', 'Kafarat'].includes(category)
      const typeInput = field('type')
      if (typeInput && !fitrah) typeInput.value = 'uang'
      setTransactionLineFieldVisibility(row, 'media', fitrah, fitrah)
      const type = fitrah && typeInput?.value === 'beras' ? 'beras' : 'uang'
      setTransactionLineFieldVisibility(row, 'quantity', quantityBased, quantityBased)
      setTransactionLineFieldVisibility(row, 'assets', assetsBased, assetsBased)
      setTransactionLineFieldVisibility(row, 'profession-period', profession, profession)
      setTransactionLineFieldVisibility(row, 'haul', maal, maal)
      setTransactionLineFieldVisibility(row, 'kafarat', kafarat, kafarat)
      setTransactionLineFieldVisibility(row, 'kafarat-stage', kafaratStageVisible, kafaratStageVisible)
      const quantityLabel = row.querySelector('[data-line-label="quantity"]')
      if (quantityLabel) quantityLabel.textContent = fitrah ? 'Jumlah jiwa' : category === 'Fidyah' ? 'Jumlah hari puasa yang ditinggalkan' : category === 'Kafarat' ? 'Jumlah kasus kafarat' : 'Jumlah unit'
      const assetsLabel = row.querySelector('[data-line-label="assets"]')
      if (assetsLabel) assetsLabel.textContent = maal ? 'Harta bersih yang menjadi objek zakat (Rp)' : 'Penghasilan profesi pada periode terpilih (Rp)'
      const amount = field('value')
      if (amount) {
        amount.dataset.format = type === 'beras' ? 'kg' : 'idr'
        const amountLabel = row.querySelector('[data-line-label="value"]')
        if (amountLabel) amountLabel.textContent = type === 'beras' ? 'Beras dibayarkan (kg)' : category === 'Infak/Sedekah' ? 'Nominal infak/sedekah (Rp)' : 'Nominal dibayarkan (Rp)'
      }
      const data = {
        category, type, jiwa: field('jiwa')?.value || 1, assetsValue: field('assetsValue')?.value || 0,
        value: amount?.value || 0, haulComplete: field('haulComplete')?.value || 'no',
        professionPeriod: field('professionPeriod')?.value || 'monthly', kafaratType: field('kafaratType')?.value || 'yamin',
        kafaratFeedingConfirmed: field('kafaratFeedingConfirmed')?.value || 'no',
      }
      let estimate
      try { estimate = lineEstimate(data, formRules) } catch (_) { estimate = null }
      if (amount && amount.dataset.autoFill !== 'false' && estimate?.due > 0) {
        amount.value = type === 'beras' ? String(estimate.due).replace('.', ',') : new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(estimate.due))
      }
      if (amount && type === 'uang') formatInputValue(amount)
      const paid = estimate?.paid || 0
      if (type === 'beras') { totalRice += paid; dueRice += estimate?.due || 0 }
      else { totalMoney += paid; dueMoney += estimate?.due || 0 }
      const showExcess = Boolean(estimate?.splitExcessEligible && estimate?.excess > 0.001)
      setTransactionLineFieldVisibility(row, 'excess', showExcess, false)
      const preview = row.querySelector('[data-line-preview]')
      if (preview && estimate) {
        const dueText = type === 'beras' ? kilos(estimate.due) : money(estimate.due)
        const paidText = type === 'beras' ? kilos(estimate.paid) : money(estimate.paid)
        const diff = estimate.excess > 0.001 ? `<div class="mini-item"><span>Dialihkan ke Infak/Sedekah</span><b>${type === 'beras' ? kilos(estimate.excess) : money(estimate.excess)}</b></div>` : estimate.shortfall > 0.001 ? `<div class="mini-item"><span>Masih kurang dari kewajiban</span><b>${type === 'beras' ? kilos(estimate.shortfall) : money(estimate.shortfall)}</b></div>` : ''
        preview.innerHTML = `<b>${esc(category)} · ${type === 'beras' ? 'Beras' : 'Uang'}</b><p>${esc(estimate.detail)}</p><div class="mini-list"><div class="mini-item"><span>Kewajiban / estimasi</span><b>${dueText}</b></div><div class="mini-item"><span>Nilai dibayarkan</span><b>${paidText}</b></div>${diff}</div>${estimate.note ? `<small>${esc(estimate.note)}</small>` : ''}`
      }
      const remove = row.querySelector('[data-shared-transaction-action="remove-line"]')
      if (remove) remove.hidden = rows.length <= 1
      const title = row.querySelector('.transaction-line-head b')
      if (title) title.textContent = `Rincian pembayaran ${idx + 1}`
    })
    const summary = form.querySelector('[data-transaction-summary]')
    if (summary) {
      const syncNote = fitrahSync.synchronized && fitrahSync.fitrahRows.length
        ? fitrahSync.valid
          ? `<div class="mini-item"><span>Jumlah jiwa Zakat Fitrah tersinkron</span><b>${fitrahSync.targetCount} jiwa</b></div>`
          : `<div class="alert warn">Ada ${fitrahSync.fitrahRows.length} rincian media Fitrah, sedangkan tanggungan tersimpan ${fitrahSync.targetCount} jiwa. Kurangi jumlah rincian agar total dapat disinkronkan.</div>`
        : ''
      summary.innerHTML = `<b>Ringkasan seluruh transaksi</b><div class="mini-list"><div class="mini-item"><span>Total kewajiban dalam uang</span><b>${money(dueMoney)}</b></div><div class="mini-item"><span>Total kewajiban dalam beras</span><b>${kilos(dueRice)}</b></div><div class="mini-item"><span>Total pembayaran uang</span><b>${money(totalMoney)}</b></div><div class="mini-item"><span>Total pembayaran beras</span><b>${kilos(totalRice)}</b></div>${syncNote}</div><small>Setiap baris disimpan sebagai satu rincian dalam satu nomor transaksi dan satu QR.</small>`
    }
  }

  function addSharedTransactionLine(form) {
    const container = form?.querySelector('[data-transaction-lines]')
    if (!container) return
    const rows = [...container.querySelectorAll('[data-transaction-line]')]
    if (rows.length >= MAX_TRANSACTION_INPUT_LINES) throw new Error(`Satu transaksi maksimal memuat ${MAX_TRANSACTION_INPUT_LINES} rincian jenis pembayaran.`)
    const next = nextTransactionCombination(form, rows)
    if (!next) throw new Error('Seluruh jenis pembayaran yang tersedia sudah memiliki rincian. Hapus baris bila ingin mengganti jenis atau media.')
    const index = Number(form.dataset.nextLineIndex || rows.length)
    form.dataset.nextLineIndex = String(index + 1)
    container.insertAdjacentHTML('beforeend', transactionLineMarkup(form.dataset.transactionPrefix || 'tx', index, 1, '', next.category, next.type))
    updateSharedTransactionForm(form)
  }

  function removeSharedTransactionLine(button) {
    const form = button.closest('[data-shared-transaction="yes"]')
    const row = button.closest('[data-transaction-line]')
    const rows = form?.querySelectorAll('[data-transaction-line]')
    if (!row || !rows || rows.length <= 1) return
    row.remove()
    updateSharedTransactionForm(form)
  }

  function transactionExcessRows(data, rules = A.rule()) {
    return parseTransactionLineData(data).map((line, index) => {
      const result = lineEstimate(line, rules)
      return { index: line._index ?? index, category: line.category, type: result.type, excess: result.excess, eligible: result.splitExcessEligible, checked: line.autoExcess === 'yes' }
    }).filter((line) => line.eligible && line.excess > 0.001 && !line.checked)
  }

  function maybeConfirmExcess(form, data) {
    if (form.dataset.excessDecision) return false
    const excessRows = transactionExcessRows(data, rulesForSharedTransaction(form.querySelector?.('[data-shared-transaction="yes"]') || form))
    if (!excessRows.length) return false
    const descriptions = excessRows.map((line) => `<div class="mini-item"><span>${esc(line.category)} · ${line.type === 'beras' ? 'Beras' : 'Uang'}</span><b>${line.type === 'beras' ? kilos(line.excess) : money(line.excess)}</b></div>`).join('')
    const overlay = document.createElement('div')
    overlay.className = 'excess-confirm-backdrop'
    overlay.innerHTML = `<section class="excess-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="excess-confirm-title"><h3 id="excess-confirm-title">Konfirmasi pengalihan kelebihan</h3><p>Setiap pembayaran dengan kewajiban terhitung harus memenuhi nilai minimal. Kelebihan pembayaran berikut akan dialihkan menjadi Infak/Sedekah pada media yang sama.</p><div class="mini-list">${descriptions}</div><div class="actions"><button type="button" class="btn primary" data-excess-action="accept">Ya, alihkan kelebihan menjadi Infak/Sedekah</button><button type="button" class="btn ghost" data-excess-action="back">Kembali periksa formulir</button></div></section>`
    overlay.__transactionForm = form
    overlay.__excessRows = excessRows
    document.body.appendChild(overlay)
    overlay.querySelector('[data-excess-action="accept"]')?.focus()
    return true
  }

  document.addEventListener('click', (event) => {
    const actionButton = event.target.closest('[data-shared-transaction-action]')
    if (actionButton) {
      const form = actionButton.closest('[data-shared-transaction="yes"]')
      try {
        if (actionButton.dataset.sharedTransactionAction === 'add-line') addSharedTransactionLine(form)
        else if (actionButton.dataset.sharedTransactionAction === 'remove-line') removeSharedTransactionLine(actionButton)
        A.saveModalDrafts?.()
      } catch (error) { A.toast(error.message || String(error), 'error') }
      return
    }
    const button = event.target.closest('[data-excess-action]')
    if (!button) return
    const overlay = button.closest('.excess-confirm-backdrop')
    const form = overlay?.__transactionForm
    if (!overlay || !form) return
    const action = button.dataset.excessAction
    overlay.remove()
    if (action === 'back') return
    if (action === 'accept') {
      for (const line of overlay.__excessRows || []) {
        const checkbox = form.querySelector(`[name="lines[${line.index}][autoExcess]"]`)
        if (checkbox) checkbox.checked = true
      }
      form.dataset.excessDecision = 'split'
    }
    form.requestSubmit()
  })

  function setTransactionAmount(form) { updateSharedTransactionForm(form) }
  function setOperatorAmount(form) { updateSharedTransactionForm(form) }
  function setSelfTransactionAmount(form) { updateSharedTransactionForm(form) }

  function openSelfTransaction() {
    const account = accountForUser()
    const period = currentPeriod()
    if (!account || !memberForUser()) throw new Error('Akun belum terhubung dengan lembaga aktif')
    if (!period) throw new Error('Lembaga belum membuka periode zakat')
    if (oneTxPerTenantPeriod(account.id, currentTenantId(), period.id)) throw new Error('Satu akun hanya dapat membuat satu transaksi per lembaga dalam satu periode')
    const householdCount = householdForUser().length || 1
    const rules = A.rule()
    const defaultFitrah = householdCount * (rules?.moneyRate || 45000)
    A.modal('Buat rencana transaksi zakat', `<form data-v5-form="self-transaction">
      ${transactionCalculatorFields('self', householdCount, String(defaultFitrah))}
      ${A.sel('Kirim notifikasi', 'channel', [['app', 'Notifikasi aplikasi'], ['email', 'Email (simulasi)'], ['whatsapp', 'WhatsApp (simulasi)']], 'app')}
      ${A.textarea('Catatan untuk Amil (opsional)', 'note', '')}
      <label class="check"><input type="checkbox" name="confirm" value="yes" required> Saya memahami bahwa transaksi masih Pending dan pembayaran baru sah tercatat setelah diperiksa Amil</label>
      ${transactionFormActionMarkup()}
    </form>`, true)
    const form = document.querySelector('[data-v5-form="self-transaction"]')
    if (form) { form.dataset.defaultFitrahCount = String(householdCount); updateSharedTransactionForm(form) }
  }
  function tenantFullAddress(tenant) {
    if (!tenant) return 'Alamat lembaga belum tersedia'
    const area = areaFor(tenant.id)
    const parts = [
      tenant.address,
      area?.name || tenant.daerah ? `Daerah ${area?.name || tenant.daerah}` : '',
      tenant.kelurahan ? `Kel. ${tenant.kelurahan}` : '',
      tenant.kecamatan ? `Kec. ${tenant.kecamatan}` : '',
      tenant.city || '', tenant.province || '', tenant.postalCode || '',
    ].map((part) => String(part || '').trim()).filter(Boolean)
    return [...new Set(parts)].join(', ') || 'Alamat lembaga belum dilengkapi'
  }
  function tenantCoordinates(tenant) {
    const latitude = Number(tenant?.latitude)
    const longitude = Number(tenant?.longitude)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 || tenant.latitude === '' || tenant.longitude === '') return null
    return { latitude, longitude }
  }
  function tenantMapMarkup(tenant) {
    const coords = tenantCoordinates(tenant)
    const seedText = String(tenant?.publicCode || tenant?.id || 'MAP')
    const hash = Array.from(seedText).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7)
    const pinX = 265 + (hash % 150)
    const pinY = 92 + (Math.floor(hash / 13) % 65)
    const areaLabel = areaFor(tenant.id)?.name || tenant.daerah || 'Daerah lembaga'
    const query = encodeURIComponent(tenantFullAddress(tenant))
    const mapUrl = coords
      ? `https://www.openstreetmap.org/?mlat=${coords.latitude}&mlon=${coords.longitude}#map=17/${coords.latitude}/${coords.longitude}`
      : `https://www.openstreetmap.org/search?query=${query}`
    return `<section class="tenant-map-card"><div class="tenant-map-head"><div><b>Lokasi lembaga</b><small>Peta ilustrasi untuk prototype</small></div><span class="tenant-map-tag">PETA SIMULASI</span></div>
      <div class="tenant-map-canvas"><svg viewBox="0 0 720 270" role="img" aria-label="Ilustrasi peta kawasan ${esc(areaLabel)}" preserveAspectRatio="xMidYMid slice">
        <rect width="720" height="270" fill="#e7f0e8"/>
        <path d="M-20 38 L180 85 L340 42 L740 92 M-30 224 L175 178 L390 227 L740 180 M120 -20 L165 290 M485 -20 L440 290 M625 -20 L595 290" stroke="#d2e2d3" stroke-width="34" fill="none"/>
        <path d="M-20 38 L180 85 L340 42 L740 92 M-30 224 L175 178 L390 227 L740 180 M120 -20 L165 290 M485 -20 L440 290 M625 -20 L595 290" stroke="#fff" stroke-width="24" fill="none" stroke-linecap="round"/>
        <path d="M-10 132 C110 112 190 135 280 123 S475 112 730 143" stroke="#c9d9ef" stroke-width="13" fill="none"/>
        <g fill="#d3e2d1" stroke="#bfd2bd" stroke-width="2"><rect x="35" y="18" width="64" height="38" rx="7"/><rect x="212" y="20" width="74" height="38" rx="7"/><rect x="545" y="25" width="96" height="44" rx="7"/><rect x="40" y="181" width="78" height="42" rx="7"/><rect x="225" y="194" width="88" height="40" rx="7"/><rect x="530" y="194" width="92" height="40" rx="7"/></g>
        <g fill="#809a83" font-size="13" font-family="Arial,sans-serif"><text x="27" y="105">JALAN LINGKUNGAN</text><text x="490" y="164">KAWASAN SEKITAR</text></g>
        <circle cx="${pinX}" cy="${pinY}" r="28" fill="#0b7a4b" opacity=".14"/><path d="M${pinX} ${pinY + 24} C${pinX - 34} ${pinY - 17}, ${pinX - 19} ${pinY - 44}, ${pinX} ${pinY - 44} C${pinX + 21} ${pinY - 44}, ${pinX + 35} ${pinY - 17}, ${pinX} ${pinY + 24}Z" fill="#087b52" stroke="#fff" stroke-width="5"/><circle cx="${pinX}" cy="${pinY - 20}" r="8" fill="#fff"/>
      </svg><span class="tenant-map-label">${esc(areaLabel)}</span></div>
      <div class="tenant-map-foot"><span>${coords ? `Koordinat: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : 'Titik penanda bersifat ilustratif; koordinat belum diatur'}</span><a href="${mapUrl}" target="_blank" rel="noopener noreferrer">Buka peta luar ↗</a></div>
      <p class="tenant-map-disclaimer">Peta dalam aplikasi ini hanya simulasi visual, bukan penunjuk posisi presisi. Admin dapat mengisi koordinat di menu Kelola Lembaga.</p></section>`
  }
  function parseTenantGallery(raw) {
    const lines = String(raw || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    const photos = []
    for (const line of lines) {
      const separator = line.indexOf('|')
      const url = (separator >= 0 ? line.slice(0, separator) : line).trim()
      const caption = separator >= 0 ? line.slice(separator + 1).trim() : ''
      if (!/^https?:\/\/[^\s]+$/i.test(url)) throw new Error(`URL foto tidak valid: ${url}. Gunakan alamat gambar yang diawali https:// atau http://.`)
      if (!photos.some((photo) => photo.url === url)) photos.push({ url, caption })
    }
    return photos
  }
  function tenantGalleryMarkup(tenant) {
    const photos = Array.isArray(tenant?.gallery) ? tenant.gallery.filter((item) => item && /^https?:\/\//i.test(item.url || '')) : []
    if (!photos.length) return `<section class="tenant-gallery-section"><div class="tenant-gallery-heading"><b>Foto lembaga</b><small>Carousel foto belum diatur</small></div><div class="tenant-gallery-empty"><span aria-hidden="true">▧</span><b>Belum ada foto lembaga</b><p>Admin lembaga dapat menambahkan URL foto melalui menu Kelola Lembaga.</p></div></section>`
    return `<section class="tenant-gallery-section"><div class="tenant-gallery-heading"><div><b>Galeri lembaga</b><small>${photos.length} foto · geser untuk melihat foto lainnya</small></div><div class="tenant-gallery-actions"><button type="button" class="btn sm" data-v5-action="tenant-gallery-prev" data-id="${esc(tenant.id)}" aria-label="Foto sebelumnya">‹</button><button type="button" class="btn sm" data-v5-action="tenant-gallery-next" data-id="${esc(tenant.id)}" aria-label="Foto berikutnya">›</button></div></div><div class="tenant-gallery-track" data-gallery-track="${esc(tenant.id)}">${photos.map((photo, index) => `<figure class="tenant-gallery-slide"><img src="${esc(photo.url)}" alt="${esc(photo.caption || `Foto ${index + 1} ${tenant.name}`)}" loading="lazy"><figcaption>${esc(photo.caption || `Foto ${index + 1}`)}</figcaption></figure>`).join('')}</div></section>`
  }
  function tenantJoinProfileMarkup(tenant) {
    const area = areaFor(tenant.id)
    return `<section class="tenant-join-profile"><div class="tenant-join-profile-head"><div><span class="tenant-code-label">ID UNIK LEMBAGA</span><b class="tenant-public-code">${esc(tenant.publicCode || tenant.id)}</b><h3>${esc(tenant.name)}</h3><p class="tenant-join-area"><b>Daerah:</b> ${esc(area?.name || tenant.daerah || 'Belum ditentukan')}${tenant.city || tenant.province ? ` · ${esc([tenant.city, tenant.province].filter(Boolean).join(', '))}` : ''}</p></div><div class="tenant-join-profile-aside"><span class="tag ok">${esc(tenant.status || 'aktif')}</span>${tenantMembershipLogoMarkup(tenant)}</div></div><div class="tenant-join-address"><b>Alamat lengkap lembaga</b><p>${esc(tenantFullAddress(tenant))}</p>${tenant.phone ? `<small>Telepon: ${esc(tenant.phone)}</small>` : ''}${tenant.email ? `<small>Email: ${esc(tenant.email)}</small>` : ''}</div>${tenantMapMarkup(tenant)}${tenantGalleryMarkup(tenant)}</section>`
  }
  function joinTenantModal() {
    const user = activeUser()
    if (user?.role !== 'Muzakki') throw new Error('Hanya akun Muzakki yang dapat mendaftar ke lembaga')
    const account = accountForUser(user.id)
    if (!account) throw new Error('Data akun Muzakki tidak ditemukan')
    const available = db.tenants.filter((tenant) => tenant.status === 'aktif' && !memberForUser(user.id, tenant.id))
    if (!available.length) {
      const activeTenants = db.tenants.filter((tenant) => tenant.status === 'aktif')
      if (!activeTenants.length) return A.modal('Belum ada lembaga terdaftar', `${alert('Saat ini belum ada lembaga yang terdaftar dan aktif di SiZisNur. Akun Muzakki Anda tetap tersimpan, tetapi pendaftaran ke lembaga belum dapat dilakukan.', 'warn')}<p>Admin SiZisNur perlu menambahkan lembaga atau menyetujui pengajuan lembaga terlebih dahulu. Setelah lembaga aktif, buka kembali menu Layanan Mandiri untuk mendaftar.</p><div class="form-actions"><button type="button" class="btn primary" data-modal-close>Tutup</button></div>`)
      return A.modal('Tidak ada lembaga baru untuk dipilih', `${alert('Semua lembaga aktif yang tersedia sudah terhubung dengan akun Anda.', 'light')}<div class="form-actions"><button type="button" class="btn primary" data-modal-close>Tutup</button></div>`)
    }
    const selected = available[0]
    A.modal('Daftar ke lembaga', `<form data-v5-form="join-tenant">${A.sel('Pilih lembaga yang ingin diikuti', 'tenantId', available.map((x) => [x.id, `${x.name} · ${x.publicCode || x.id}`]), selected.id)}<div id="tenant-join-preview">${tenantJoinProfileMarkup(selected)}</div><div class="grid-form"><div data-domicile-fields>${domicileFieldMarkup(null, selected.id)}</div>${A.textarea('Alamat lengkap untuk lembaga ini', 'address', account.address || '')}</div><div class="alert light">Periksa nama, ID unik, daerah, alamat, peta, dan foto sebelum mendaftar agar tidak tertukar dengan lembaga bernama mirip. Pendaftaran akun pribadi sudah selesai; pemilihan lembaga dilakukan dari dalam akun.</div><label class="check"><input type="checkbox" name="consent" value="yes" required> Saya menyetujui penggunaan data akun dan domisili untuk layanan lembaga yang dipilih</label><input type="hidden" name="whatsappTransactionalConsent" value="no"><label class="check"><input type="checkbox" name="whatsappTransactionalConsent" value="yes"> Saya bersedia menerima notifikasi transaksional lembaga melalui WhatsApp (struk, kartu Muzakki, dan pengingat zakat fitrah). Persetujuan ini opsional.</label>${formButton('Daftar dan hubungkan lembaga')}</form>`)
  }
  function selfProfileSave(d, identityDecision = null) {
    const member = memberForUser()
    const account = accountForUser()
    if (!member || !account) throw new Error('Membership atau akun tidak ditemukan')
    let person = db.persons.find((x) => x.id === member.personId && x.tenantId === currentTenantId())
    const isNewPerson = !person
    if (!person) person = { id: newId('PS'), tenantId: currentTenantId() }
    const name = String(d.name || '').trim()
    const phone = String(d.phone || '').trim()
    const email = String(d.email || '').trim().toLowerCase()
    const phoneDigits = phone.replace(/\D/g, '')
    const phoneKey = phoneDigits.startsWith('0') ? `62${phoneDigits.slice(1)}` : phoneDigits.startsWith('8') ? `62${phoneDigits}` : phoneDigits
    if (!name || (!phone && !email) || !String(d.address || '').trim()) throw new Error('Nama, alamat, dan minimal satu kontak aktif (email atau nomor HP) wajib diisi')
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Format email belum valid')
    if (phone && (!/^\+?[0-9][0-9\s().-]*$/.test(phone) || phone.replace(/\D/g, '').length < 9 || phone.replace(/\D/g, '').length > 15)) throw new Error('Nomor HP hanya boleh berisi angka dan tanda pemisah yang wajar (9–15 digit)')
    if (phone && !/^\d{9,15}$/.test(phoneKey)) throw new Error('Nomor HP belum valid')
    const normalizePhone = (value) => { const raw = String(value || '').replace(/\D/g, ''); return raw.startsWith('0') ? `62${raw.slice(1)}` : raw.startsWith('8') ? `62${raw}` : raw }
    const duplicate = db.users.find((item) => {
      const existingAccountPhone = item.phone || db.accounts.find((entry) => entry.userId === item.id)?.phone
      return item.id !== activeUser().id && item.role === 'Muzakki' && ((email && String(item.email || '').trim().toLowerCase() === email) || (phoneKey && normalizePhone(existingAccountPhone) === phoneKey))
    })
    if (duplicate) throw new Error('Email atau nomor HP sudah digunakan akun Muzakki lain')
    validateTenantMuzakkiContacts(currentTenantId(), { phone, email }, person?.id || null)
    const user = activeUser()
    const contactChanged = String(user.email || '').trim().toLowerCase() !== email || normalizePhone(user.phone || account.phone) !== phoneKey
    if (contactChanged) throw new Error('Email dan nomor WhatsApp akun hanya dapat diubah melalui menu Akun & Keamanan agar pengguna dapat memilih satu kanal verifikasi untuk perubahan kontak.')
    applyDomicile(person, d, currentTenantId())
    Object.assign(person, { name, phone, email, address: String(d.address).trim() })
    if (identityDecision && !identityDecision.same && identityDecision.callName) person.callName = identityDecision.callName
    if (isNewPerson) {
      const household = householdForUser(user.id)
      if (household.length) person.familyDependents = { mode: 'named', count: household.length, members: household.map((item) => ({ name: item.name, relationship: item.relation || '' })) }
      db.persons.push(person); member.personId = person.id
    }
    mirrorMembershipDomicile(member, person)
    Object.assign(account, { displayName: name, phone, email, address: String(d.address).trim(), consentAt: timestamp() })
    const nextWhatsAppConsent = d.whatsappTransactionalConsent === 'yes'
    const hadWhatsAppConsent = member.whatsappTransactionalConsent === true || Boolean(member.whatsappTransactionalConsentAt)
    if (nextWhatsAppConsent) {
      if (!hadWhatsAppConsent) member.whatsappTransactionalConsentAt = timestamp()
      member.whatsappTransactionalConsent = true
      delete member.whatsappTransactionalConsentRevokedAt
    } else {
      member.whatsappTransactionalConsent = false
      delete member.whatsappTransactionalConsentAt
      if (hadWhatsAppConsent) member.whatsappTransactionalConsentRevokedAt = timestamp()
    }
    if (hadWhatsAppConsent !== nextWhatsAppConsent) A.aud('MUZAKKI_WHATSAPP_NOTIFICATION_CONSENT', nextWhatsAppConsent ? 'Persetujuan notifikasi transaksional WhatsApp diaktifkan' : 'Persetujuan notifikasi transaksional WhatsApp dicabut')
    Object.assign(user, { name, phone, email })
    if (contactChanged) { user.emailVerifiedAt = null; user.phoneVerifiedAt = null }
    A.aud('MUZAKKI_PROFILE', `Profil akun ${A.displayName(person)} diperbarui`)
    enqueueSync('muzakki.profile_updated', { tenantId: currentTenantId(), userId: activeUser().id, accountId: account.id, membershipId: member.id, personId: person.id })
  }
  function familySave(form) {
    const account = accountForUser()
    if (!account) throw new Error('Akun Muzakki tidak ditemukan')
    const names = [...form.querySelectorAll('input[name="memberName"]')].map((x) => x.value.trim()).filter(Boolean)
    const relations = [...form.querySelectorAll('input[name="relation"]')].map((x) => x.value.trim())
    if (!names.length) throw new Error('Daftar keluarga minimal memuat satu orang')
    db.households = db.households.filter((x) => x.accountId !== account.id)
    names.forEach((name, index) => db.households.push({ id: newId('HH'), accountId: account.id, name, relation: relations[index] || '' }))
    const familyDependents = { mode: 'named', count: names.length, members: names.map((name, index) => ({ name, relationship: relations[index] || '' })) }
    // Data keluarga mandiri bersifat akun-global; cerminkan ke identitas person
    // pada seluruh membership milik akun yang sama agar daftar Muzakki di tiap
    // lembaga tidak menampilkan tanggungan yang kedaluwarsa.
    db.muzakkiMemberships.filter((membership) => membership.userId === activeUser()?.id).forEach((membership) => {
      const person = db.persons.find((item) => item.id === membership.personId && item.tenantId === membership.tenantId)
      if (person) person.familyDependents = JSON.parse(JSON.stringify(familyDependents))
    })
    A.aud('MUZAKKI_FAMILY', `Data keluarga diperbarui ${names.length} anggota`)
    enqueueSync('muzakki.household_updated', { tenantId: currentTenantId(), userId: activeUser().id, accountId: account.id, householdItems: db.households.filter((x) => x.accountId === account.id) })
  }
  function confirmFamilySaveModal(form) {
    const names = [...form.querySelectorAll('input[name="memberName"]')].map((x) => x.value.trim()).filter(Boolean)
    const relations = [...form.querySelectorAll('input[name="relation"]')].map((x) => x.value.trim())
    if (!names.length) throw new Error('Daftar keluarga minimal memuat satu orang')

    const rowsHtml = names.map((name, idx) => [
      String(idx + 1),
      esc(name),
      esc(relations[idx] || '—')
    ])

    A.modal('Konfirmasi Data Keluarga Tanggungan', `
      <div class="alert light">
        Periksa kembali daftar anggota keluarga berikut. Jumlah total (<b>${names.length} jiwa</b>) akan langsung menjadi acuan perhitungan <b>Zakat Fitrah</b> di seluruh lembaga yang terhubung dengan akun Anda.
      </div>
      ${A.table(['No.', 'Nama Lengkap', 'Hubungan'], rowsHtml)}
      <div class="form-actions">
        <button type="button" class="btn" data-modal-close>Periksa kembali</button>
        <button type="button" class="btn primary" data-v5-action="confirm-family-save">Ya, simpan data keluarga</button>
      </div>
    `)
  }
  function submitSelfTransaction(d) {
    const account = accountForUser()
    const member = memberForUser()
    const period = currentPeriod()
    if (!account || !member || !period) throw new Error('Akun, lembaga, atau periode belum siap')
    if (d.confirm !== 'yes') throw new Error('Konfirmasi transaksi wajib dicentang')
    if (oneTxPerTenantPeriod(account.id, currentTenantId(), period.id, member.personId)) throw new Error('Satu transaksi aktif per lembaga dan periode telah dibuat')
    const payment = transactionPaymentFromData(d, A.rule(), period)
    const jiwa = payment.jiwa
    const person = db.persons.find((x) => x.id === member.personId && x.tenantId === currentTenantId())
    if (!person) throw new Error('Lengkapi profil Muzakki pada lembaga ini terlebih dahulu')
    const seq = db.transactions.filter((x) => x.tenantId === currentTenantId()).length + 1
    const createdAt = timestamp()
    const tx = {
      id: newId('TR'), tenantId: currentTenantId(), periodId: period.id, serial: `MS-${String(seq).padStart(6, '0')}`,
      personId: person.id, accountId: account.id, accountUserId: activeUser().id, recordedBy: activeUser().id,
      handledBy: null, operatorId: null, assignedAmilId: null, source: 'self-service', sourceLabel: formatTransactionSourceLabel('self-service', person.name), jiwa,
      lines: payment.lines, paymentEstimate: { due: payment.estimate.dueMoney, dueRice: payment.estimate.dueRice, paid: payment.paidMoney, paidRice: payment.paidRice, excessAllocated: payment.excessAllocatedMoney, excessAllocatedRice: payment.excessAllocatedRice, method: 'shared-multi-line-calculator', breakdown: payment.breakdown },
      createdAt, expiresAt: transactionExpiryFrom(createdAt),
      status: 'pending', note: d.note || '',
    }
    db.transactions.push(tx)
    db.notifications.push({ id: newId('NT'), tenantId: currentTenantId(), personId: person.id, accountId: account.id, channel: d.channel || 'app', status: 'lokal', date: dateToday(), subject: `Terima kasih ${A.displayName(person)}`, message: `Terima kasih telah menunaikan ${payment.estimate.category} melalui ${A.tenant().name}. Total ${money(effectiveTotals(tx).money)} dan ${kilos(effectiveTotals(tx).rice)}. Segera tunjukkan QR ke meja Amil; verifikasi harus selesai maksimal 2 jam sejak dibuat, yaitu ${new Date(tx.expiresAt).toLocaleString('id-ID')}.` })
    A.aud('TRANSAKSI_PENDING', `Muzakki membuat ${tx.serial} dari layanan mandiri${payment.excessAllocatedMoney || payment.excessAllocatedRice ? `; kelebihan dialihkan ke infak/sedekah: ${money(payment.excessAllocatedMoney)} dan ${kilos(payment.excessAllocatedRice)}` : ''}`)
    enqueueSync('transaction.pending', { transactionId: tx.id, tenantId: tx.tenantId })
    state.modal = null
    A.persist()
    A.render()
    showReceiptV5(tx)
  }

  function verifyTransactionModal(tx) {
    if (tx && expireTransactionIfNeeded(tx)) { backfillAudit(); A.persist() }
    if (activeUser()?.role !== 'Amil') throw new Error('Hanya Amil yang dapat memverifikasi pembayaran')
    if (!amilShift()) throw new Error('Buka shift Amil terlebih dahulu sebelum verifikasi')
    if (!tx || tx.tenantId !== currentTenantId()) throw new Error('Transaksi tidak berasal dari lembaga aktif')
    if (tx.status !== 'pending') throw new Error('Transaksi bukan berstatus Pending')
    if (tx.expiresAt && new Date(tx.expiresAt).getTime() <= Date.now()) throw new Error('QR transaksi sudah kedaluwarsa')
    const person = db.persons.find((x) => x.id === tx.personId && x.tenantId === currentTenantId())
    const total = effectiveTotals(tx)
    const payerLabel = transactionPayerLabel(tx)
    const quantitySummary = transactionQuantitySummary(tx)
    const hasZakat = transactionHasZakat(tx)
    const hasFitrah = (tx.lines || []).some((line) => line.category === 'Zakat Fitrah')
    const guidance = hasZakat
      ? `${hasFitrah ? '<p class="arabic" dir="rtl">نَوَيْتُ أَنْ أُخْرِجَ زَكَاةَ الْفِطْرِ عَنْ نَفْسِي وَعَنْ مَنْ تَلْزَمُنِي نَفَقَتُهُ لِلّٰهِ تَعَالَى</p>' : ''}<p>Amil memandu niat dan akad sesuai jenis zakat pada rincian, lalu mencocokkan jumlah yang diserahkan bersama Muzakki.</p><p class="caption">Lafaz yang ditampilkan merupakan contoh antarmuka, bukan fatwa. Pengurus perlu memvalidasi teks, dalil, dan praktik akad bersama pembimbing agama setempat.</p>`
      : '<p>Amil mencocokkan kategori Fidyah, Kafarat, atau Infak/Sedekah, nilai yang dibayarkan, dan penerimaan fisiknya. Pastikan niat atau akad yang relevan telah dikonfirmasi sesuai prosedur lembaga.</p>'
    const confirmationText = hasZakat ? 'Akad dan niat zakat telah dipandu dan dikonfirmasi' : 'Rincian pembayaran/donasi dan niat/akad yang relevan telah dikonfirmasi'
    A.modal(`Verifikasi transaksi ${tx.serial}`, `<div class="verification-summary"><div class="cards">${A.stat(payerLabel, esc(A.displayName(person)), quantitySummary, '👤')}${A.stat('Total uang', money(total.money), 'Diterima langsung oleh Amil', '💵')}${A.stat('Total beras', kilos(total.rice), 'Timbang dan cocokkan fisik', '🍚')}</div><div class="mini-list"><div class="mini-item"><span>Nomor transaksi</span><b class="mono">${esc(tx.serial)}</b></div><div class="mini-item"><span>Sumber Input</span><b>${transactionSourceMarkup(tx)}</b></div><div class="mini-item"><span>Identitas Amil</span><b>${esc(A.displayName(activeUser()))}</b></div><div class="mini-item"><span>Lembaga</span><b>${esc(A.tenant().name)}</b></div></div>${A.table(['Jenis', 'Media', 'Nominal'], tx.lines.map((line) => [esc(line.category), line.type === 'uang' ? 'Rupiah' : 'Kilogram', line.type === 'uang' ? money(line.value) : kilos(line.value)]))}<div class="akad-panel"><h4>${hasZakat ? 'Akad zakat dan doa' : 'Konfirmasi pembayaran / donasi'}</h4>${guidance}</div></div><form data-v5-form="amil-verify" data-id="${esc(tx.id)}"><label class="check"><input type="checkbox" name="paymentReceived" value="yes" required> Uang atau beras fisik telah diterima dan dicocokkan</label><label class="check"><input type="checkbox" name="akadDone" value="yes" required> ${confirmationText}</label>${A.textarea('Catatan Amil (opsional)', 'note', '')}${formButton('Sahkan pembayaran')}</form>`, true)
  }
  function parseTransactionToken(raw) {
    const value = String(raw || '').trim()
    if (!value) return null
    const parts = value.split('|')
    if (parts[0] === 'SIZISNUR' && parts[1] && parts[2]) {
      if (parts[1] !== currentTenantId()) throw new Error('QR berasal dari lembaga lain. Verifikasi lintas lembaga ditolak.')
      return db.transactions.find((x) => x.id === parts[2] && x.tenantId === parts[1]) || null
    }
    return tenantTransactionRecords().find((x) => x.id === value || x.serial === value) || null
  }

  const SHIFT_COUNTED_STATUSES = new Set(['paid', 'disetor', 'kas_diterima', 'terverifikasi'])
  function shiftTransactions(shift) {
    return db.transactions.filter((tx) => tx.tenantId === shift.tenantId && tx.shiftId === shift.id && SHIFT_COUNTED_STATUSES.has(tx.status))
  }
  function shiftTotals(shift) {
    const transactions = shiftTransactions(shift)
    return {
      transactions,
      count: transactions.length,
      money: sum(transactions, (tx) => effectiveTotals(tx).money),
      rice: sum(transactions, (tx) => effectiveTotals(tx).rice),
    }
  }
  function closeAmilShift(amil, reason = 'logout') {
    if (!amil || amil.role !== 'Amil') return false
    // Close every open record for this Amil, including any legacy duplicate
    // left by an earlier browser session, so logout cannot strand an open shift.
    const openShifts = db.shiftSessions.filter((item) => item.tenantId === amil.tenantId && item.amilId === amil.id && item.status === 'open')
    if (!openShifts.length) return false
    const closedAt = timestamp()
    const reasonLabels = { manual: 'ditutup Amil', logout: 'ditutup otomatis saat logout', 'account-switch': 'ditutup otomatis saat pergantian akun', 'pagehide': 'ditutup otomatis saat halaman ditinggalkan', 'navigation-exit': 'ditutup otomatis saat keluar dari area akun', 'account-deletion': 'ditutup otomatis saat akun dihapus' }
    openShifts.forEach((shift) => {
      const totals = shiftTotals(shift)
      shift.closedAt = closedAt
      shift.closedAtLabel = new Date(closedAt).toLocaleString('id-ID')
      shift.status = 'closed'
      shift.transactionCount = totals.count
      shift.moneyTotal = totals.money
      shift.riceTotal = totals.rice
      shift.closeReason = reason
      shift.durationSeconds = Math.max(0, Math.floor((Date.parse(closedAt) - Date.parse(shift.openedAt || closedAt)) / 1000))
      // Use the original tenant and actor even if this is a best-effort page-exit close.
      db.audit.unshift({
        id: newId('AU'), tenantId: shift.tenantId, at: closedAt,
        by: A.displayName(amil, amil.id), type: reason === 'manual' ? 'SHIFT_CLOSE' : 'SHIFT_CLOSE_AUTO',
        detail: `Shift ${shift.id} ${reasonLabels[reason] || 'ditutup otomatis'}; ${totals.count} transaksi`,
      })
      enqueueSync('shift.closed', { shiftId: shift.id, closeReason: reason, tenantId: shift.tenantId })
    })
    A.persist()
    return true
  }
  window.__SIZISNUR_CLOSE_AMIL_SHIFT_FOR_ACCOUNT = (amil, reason = 'account-deletion') => closeAmilShift(amil, reason)
  function shiftControl(open) {
    const u = activeUser()
    if (u?.role !== 'Amil') throw new Error('Hanya Amil yang dapat membuka atau menutup shift')
    if (open) {
      if (amilShift()) throw new Error('Shift saat ini sudah terbuka')
      const openedAt = timestamp()
      const shift = {
        id: newId('SH'), tenantId: currentTenantId(), amilId: u.id,
        openedAt, openedAtLabel: new Date(openedAt).toLocaleString('id-ID'),
        closedAt: null, status: 'open', openingDevice: nav.userAgent.slice(0, 80),
      }
      db.shiftSessions.push(shift)
      A.aud('SHIFT_OPEN', `Amil ${u.name} membuka shift ${shift.id}`)
      enqueueSync('shift.opened', { shiftId: shift.id })
      A.persist(); A.render()
    } else {
      const shift = amilShift()
      if (!shift) throw new Error('Tidak ada shift terbuka')
      closeAmilShift(u, 'manual')
      A.render()
    }
  }
  const rawLogout = A.logout
  A.set('logout', () => {
    const u = activeUser()
    if (u?.role === 'Amil') closeAmilShift(u, 'logout')
    rawLogout()
  })
  // Closing a tab/window is best-effort in this local prototype. Server-backed
  // deployments must repeat this operation in the authenticated logout endpoint.
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', () => {
      const u = activeUser()
      if (u?.role === 'Amil') closeAmilShift(u, 'pagehide')
    })
  }
  window.__SIZISNUR_CLOSE_ACTIVE_AMIL_SHIFT = (reason = 'navigation-exit') => {
    const u = activeUser()
    if (u?.role === 'Amil') return closeAmilShift(u, reason)
    return false
  }

  function shiftDurationLabel(start, end) {
    const startMs = Date.parse(start || '')
    const endMs = Date.parse(end || '')
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return '—'
    const minutes = Math.max(0, Math.floor((endMs - startMs) / 60000))
    const days = Math.floor(minutes / 1440)
    const hours = Math.floor((minutes % 1440) / 60)
    const rest = minutes % 60
    return `${days ? `${days} hari ` : ''}${hours} jam ${rest} menit`
  }
  function shiftDateLabel(value) {
    if (!value) return '—'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
  }
  function shiftLocalDateKey(value) {
    const date = new Date(value || '')
    if (Number.isNaN(date.getTime())) return ''
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  function shiftTrackingRecordsV5() {
    const user = activeUser()
    if (!['Admin', 'Amil', 'Pengurus'].includes(user?.role)) throw new Error('Akses pelacakan shift tidak diizinkan')
    const filters = state.filters.shiftTracking || (state.filters.shiftTracking = { amilId: '', from: '', to: '', status: 'all', sort: 'opened-desc' })
    const now = Date.now()
    let records = db.shiftSessions.filter((shift) => shift.tenantId === currentTenantId() && (user.role !== 'Amil' || shift.amilId === user.id))
    if (filters.amilId && user.role !== 'Amil') records = records.filter((shift) => shift.amilId === filters.amilId)
    if (filters.from) records = records.filter((shift) => shiftLocalDateKey(shift.openedAt) >= filters.from)
    if (filters.to) records = records.filter((shift) => shiftLocalDateKey(shift.openedAt) <= filters.to)
    if (filters.status !== 'all') records = records.filter((shift) => shift.status === filters.status)
    const enriched = records.map((shift) => {
      const totals = shiftTotals(shift)
      const amil = db.users.find((item) => item.id === shift.amilId && item.tenantId === shift.tenantId)
      const endAt = shift.closedAt || new Date(now).toISOString()
      const durationMs = Math.max(0, Date.parse(endAt) - Date.parse(shift.openedAt || endAt))
      return { shift, totals, amil, endAt, durationMs }
    })
    const sorters = {
      'opened-asc': (a, b) => String(a.shift.openedAt).localeCompare(String(b.shift.openedAt)),
      'opened-desc': (a, b) => String(b.shift.openedAt).localeCompare(String(a.shift.openedAt)),
      'duration-desc': (a, b) => b.durationMs - a.durationMs,
      'transactions-desc': (a, b) => b.totals.count - a.totals.count,
      'money-desc': (a, b) => b.totals.money - a.totals.money,
      'rice-desc': (a, b) => b.totals.rice - a.totals.rice,
    }
    return enriched.sort(sorters[filters.sort] || sorters['opened-desc'])
  }
  function shiftReportRowsV5(records) {
    const rows = records.map(({ shift, totals, amil, endAt, durationMs }) => [
      shift.id, amil ? A.displayName(amil) : shift.amilId, shift.openedAt || '', shift.closedAt || '',
      Math.floor(durationMs / 60000), shift.status === 'open' ? 'Berlangsung' : 'Selesai',
      totals.count, totals.money, totals.rice, shift.closeReason || '',
    ])
    const count = sum(records, (item) => item.totals.count)
    const moneyTotal = sum(records, (item) => item.totals.money)
    const riceTotal = sum(records, (item) => item.totals.rice)
    rows.push(['TOTAL HASIL FILTER', '', '', '', '', '', count, moneyTotal, riceTotal, ''])
    return [['ID Shift', 'Nama Amil', 'Mulai', 'Selesai', 'Durasi (menit)', 'Status', 'Jumlah Transaksi', 'Total Uang (Rp)', 'Total Beras (kg)', 'Alasan Penutupan'], ...rows]
  }
  function shiftTrackingPageV5() {
    const user = activeUser()
    if (!['Admin', 'Amil', 'Pengurus'].includes(user?.role)) return alert('Role ini tidak memiliki akses pelacakan shift.', 'danger')
    const filters = state.filters.shiftTracking || (state.filters.shiftTracking = { amilId: '', from: '', to: '', status: 'all', sort: 'opened-desc' })
    const records = shiftTrackingRecordsV5()
    const totalTransactions = sum(records, (item) => item.totals.count)
    const totalMoney = sum(records, (item) => item.totals.money)
    const totalRice = sum(records, (item) => item.totals.rice)
    const openCount = records.filter((item) => item.shift.status === 'open').length
    const canFilterAmil = user.role !== 'Amil'
    const amilOptions = db.users.filter((item) => item.tenantId === currentTenantId() && item.role === 'Amil' && item.active !== false).sort((a, b) => a.name.localeCompare(b.name)).map((item) => `<option value="${esc(item.id)}" ${filters.amilId === item.id ? 'selected' : ''}>${esc(A.displayName(item))}</option>`).join('')
    const tableRows = records.map(({ shift, totals, amil, endAt, durationMs }) => [
      `${amil ? A.identityPeekMarkup(amil, A.displayName(amil)) : esc(shift.amilId)}<div class="tiny mono">${esc(shift.id)}</div>`,
      esc(shiftDateLabel(shift.openedAt)),
      shift.closedAt ? esc(shiftDateLabel(shift.closedAt)) : '<span class="tag warn">Sedang berlangsung</span>',
      esc(shiftDurationLabel(shift.openedAt, endAt)),
      totals.count.toLocaleString('id-ID'), money(totals.money), kilos(totals.rice),
      shift.status === 'open' ? '<span class="tag warn">Berlangsung</span>' : '<span class="tag ok">Selesai</span>',
      actionFor('Detail transaksi', 'shift-detail', shift.id, 'sm'),
    ])
    const filterForm = `<form id="shift-filter-form" class="shift-filter-grid" onsubmit="return false">
      ${canFilterAmil ? `<div class="field"><label for="shift-filter-amil">Amil</label><select id="shift-filter-amil"><option value="">Semua Amil</option>${amilOptions}</select></div>` : ''}
      <div class="field"><label for="shift-filter-from">Mulai tanggal</label><input id="shift-filter-from" type="date" value="${esc(filters.from)}"></div>
      <div class="field"><label for="shift-filter-to">Sampai tanggal</label><input id="shift-filter-to" type="date" value="${esc(filters.to)}"></div>
      <div class="field"><label for="shift-filter-status">Status shift</label><select id="shift-filter-status"><option value="all" ${filters.status === 'all' ? 'selected' : ''}>Semua status</option><option value="open" ${filters.status === 'open' ? 'selected' : ''}>Berlangsung</option><option value="closed" ${filters.status === 'closed' ? 'selected' : ''}>Selesai</option></select></div>
      <div class="field"><label for="shift-filter-sort">Urutkan</label><select id="shift-filter-sort">${[['opened-desc','Terbaru'],['opened-asc','Terlama'],['duration-desc','Durasi terpanjang'],['transactions-desc','Transaksi terbanyak'],['money-desc','Total uang terbesar'],['rice-desc','Total beras terbesar']].map(([value, label]) => `<option value="${value}" ${filters.sort === value ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
      <div class="field shift-filter-actions"><label>&nbsp;</label><div class="actions">${action('Terapkan filter', 'shift-filter-apply', 'primary')}${action('Reset', 'shift-filter-reset', '')}</div></div>
    </form>`
    const exportActions = `${action('Unduh CSV', 'export-shifts-csv', 'sm')}${action('Unduh XLSX', 'export-shifts-xlsx', 'sm primary')}`
    const scopeNote = user.role === 'Amil'
      ? 'Anda hanya dapat melihat shift dan transaksi pelayanan milik akun Amil yang sedang digunakan.'
      : 'Data dibatasi pada lembaga aktif. Admin dan Pengurus dapat meninjau seluruh shift Amil serta menyaring dan mengurutkannya.'
    return `<style>.shift-filter-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;align-items:end}.shift-filter-actions .actions{display:flex;gap:8px;flex-wrap:wrap}.shift-filter-actions .btn{flex:1}</style>${A.boxhead('Pelacakan Shift Amil', 'Riwayat pelayanan terbentuk otomatis dari tombol Mulai Shift dan transaksi yang disahkan Amil. Tidak ada input atau penjadwalan shift manual.', exportActions)}
      <div class="alert light">${scopeNote} Waktu mulai, waktu selesai, durasi, jumlah transaksi, total uang, dan total beras dihitung dari catatan transaksi yang terhubung ke shift.</div>
      <div class="cards">${A.stat('Shift ditemukan', records.length, 'Sesuai filter aktif')}${A.stat('Sedang berlangsung', openCount, 'Shift belum ditutup')}${A.stat('Total transaksi', totalTransactions, 'Seluruh shift pada hasil filter')}${A.stat('Total uang', money(totalMoney), `Total beras ${kilos(totalRice)}`)}</div>
      <section class="card">${cardTitle('Filter dan pengurutan', 'CSV dan XLSX mengikuti filter serta urutan yang sedang ditampilkan')}${filterForm}</section>
      <section class="card">${cardTitle('Riwayat shift dan aktivitas pelayanan', `${records.length} shift`)}${records.length ? A.table(['Amil / shift', 'Mulai', 'Selesai', 'Durasi', 'Jumlah transaksi', 'Total uang', 'Total beras', 'Status', 'Rincian'], tableRows) : '<div class="empty">Belum ada catatan shift yang sesuai. Amil membuat catatan baru melalui tombol Mulai Shift pada halaman Penerimaan & Verifikasi.</div>'}</section>
      <p class="caption">Transaksi yang dihitung adalah transaksi berstatus Paid atau tahap lanjutannya dan memiliki relasi shiftId. Perubahan koreksi yang disetujui ikut tercermin pada total. Penutupan saat logout/pergantian akun dilakukan otomatis; penutupan saat tab ditutup bergantung pada event browser.</p>`
  }
  function showShiftDetailsV5(shiftId) {
    const user = activeUser()
    const shift = db.shiftSessions.find((item) => item.id === shiftId && item.tenantId === currentTenantId())
    if (!shift || (user?.role === 'Amil' && shift.amilId !== user.id) || !['Amil', 'Admin', 'Pengurus'].includes(user?.role)) throw new Error('Shift tidak ditemukan atau bukan dalam kewenangan akun ini')
    const txs = shiftTransactions(shift).sort((a, b) => String(a.verifiedAt || a.createdAt || '').localeCompare(String(b.verifiedAt || b.createdAt || '')))
    const rows = txs.map((tx) => {
      const person = db.persons.find((item) => item.id === tx.personId && item.tenantId === tx.tenantId)
      const totals = effectiveTotals(tx)
      return [esc(tx.serial || tx.id), esc(`${transactionPayerLabel(tx)} · ${A.displayName(person)}`), transactionSourceMarkup(tx), esc(shiftDateLabel(tx.verifiedAt || tx.createdAt)), money(totals.money), kilos(totals.rice), statusPill(tx.status, 'transaction')]
    })
    A.modal(`Aktivitas shift ${shift.id}`, `<div class="mini-list"><div class="mini-item"><span>Amil</span><b>${A.identityPeekUser(shift.amilId)}</b></div><div class="mini-item"><span>Mulai</span><b>${esc(shiftDateLabel(shift.openedAt))}</b></div><div class="mini-item"><span>Selesai</span><b>${esc(shift.closedAt ? shiftDateLabel(shift.closedAt) : 'Sedang berlangsung')}</b></div><div class="mini-item"><span>Jumlah transaksi</span><b>${rows.length}</b></div></div>${rows.length ? A.table(['No. transaksi', 'Pihak pembayar', 'Sumber Input', 'Waktu verifikasi', 'Uang', 'Beras', 'Status'], rows) : '<div class="empty">Belum ada transaksi yang disahkan pada shift ini.</div>'}`, true)
  }

  function depositsPageV5() {
    const period = currentPeriod()
    const txs = A.scoped('transactions').filter((x) => x.periodId === period?.id)
    const deposits = A.scoped('deposits').filter((x) => x.periodId === period?.id)
    // A Bendahara's work queue is intentionally tenant-wide: otherwise a new
    // Bendahara could not receive a closed shift before owning its deposit.
    const handoverQueue = tenantTransactionRecords().filter((x) => x.periodId === period?.id)
    const unhanded = handoverQueue.filter((x) => x.status === 'paid' && db.shiftSessions.some((shift) => shift.id === x.shiftId && shift.tenantId === currentTenantId() && shift.status === 'closed'))
    const accepted = deposits.filter((x) => x.status === 'kas_diterima')
    const waitingBank = deposits.filter((x) => x.status === 'kas_diterima' || x.status === 'selisih_bank')
    const isTreasurer = activeUser()?.role === 'Bendahara'
    return `${A.boxhead('Serah Terima dan Rekonsiliasi Kas', 'Rekonsiliasi berjalan dua tahap. Bendahara menerima kas fisik per shift, lalu mencocokkan nilai rekening dan mencatat koreksi secara terkendali. Pengurus memiliki akses baca penuh.', isTreasurer && unhanded.length ? action('Buat berita acara serah terima', 'deposit-create', 'primary') : '')}<div class="cards">${A.stat('Menunggu serah terima', unhanded.length, 'Shift sudah ditutup Amil')}${A.stat('Kas diterima', accepted.length, 'Tahap 1 selesai')}${A.stat('Menunggu rekening', waitingBank.length, 'Tahap 2')}${A.stat('Rekonsiliasi selesai', deposits.filter((x) => x.status === 'terverifikasi').length, 'Audit trail tersimpan')}</div><section class="card"><h3>Berita acara serah terima per shift</h3>${A.table(['Kode setoran', 'Amil / shift', 'Jumlah transaksi', 'Catatan sistem', 'Aktual fisik', 'Status', 'Aksi'], deposits.map((s) => {
      const tx = db.transactions.filter((x) => s.transactionIds.includes(x.id) && x.tenantId === currentTenantId())
      const expectedMoney = sum(tx, (x) => effectiveTotals(x).money), expectedRice = sum(tx, (x) => effectiveTotals(x).rice)
      const actions = !isTreasurer ? '<span class="caption">Read-only</span>' : s.status === 'menunggu' || s.status === 'selisih' ? actionFor('Periksa kas fisik', 'deposit-stage1-open', s.id, 'sm primary') : s.status !== 'terverifikasi' ? actionFor('Rekonsiliasi rekening', 'deposit-stage2-open', s.id, 'sm primary') : '<span class="caption">Selesai</span>'
      return [`<b class="mono">${esc(s.id)}</b><div class="tiny">${esc(s.shiftId || 'Shift lama')}</div>`, A.identityPeekUser(s.amilId), tx.length, `${money(expectedMoney)}<br>${kilos(expectedRice)}`, `${money(s.actualMoney ?? expectedMoney)}<br>${kilos(s.actualRice ?? expectedRice)}`, statusPill(s.status, 'deposit'), actions]
    }))}</section><section class="card"><h3>Mutasi rekening</h3>${A.table(['Tanggal', 'Setoran', 'Bank uang', 'Bank beras', 'Pemeriksa', 'Status'], deposits.filter((x) => x.bankCheckedAt).map((x) => [esc(new Date(x.bankCheckedAt).toLocaleString('id-ID')), esc(x.id), money(x.bankMoney), kilos(x.bankRice), A.identityPeekUser(x.bankCheckedBy), statusPill(x.status, 'deposit')]))}</section><div class="alert warn">Transaksi yang sudah diverifikasi Amil tidak dapat diubah atau dihapus. Jika ditemukan kesalahan, ajukan koreksi terpisah dan Bendahara meninjau dampaknya. Perubahan nilai aktual tidak pernah menimpa rincian transaksi asal.</div>`
  }
  A.set('depositsPage', depositsPageV5)

  function depositStage1Modal(id) {
    const deposit = A.scoped('deposits').find((x) => x.id === id)
    if (!deposit) throw new Error('Setoran tidak ditemukan')
    const txs = db.transactions.filter((x) => deposit.transactionIds.includes(x.id) && x.tenantId === currentTenantId())
    const expectedMoney = sum(txs, (x) => effectiveTotals(x).money), expectedRice = sum(txs, (x) => effectiveTotals(x).rice)
    A.modal(`Tahap 1 · Terima kas ${id}`, `<div class="cards">${A.stat('Sistem', money(expectedMoney), kilos(expectedRice))}${A.stat('Transaksi', txs.length, 'Beras dan uang dipisahkan')}</div><form data-v5-form="deposit-stage1" data-id="${esc(id)}"><div class="grid-form">${A.fld('Uang fisik diterima (Rp)', 'actualMoney', deposit.actualMoney ?? expectedMoney, 'text', 'inputmode="numeric" data-format="idr" required')}${A.fld('Beras fisik diterima (kg)', 'actualRice', deposit.actualRice ?? expectedRice, 'text', 'inputmode="decimal" data-format="kg" required')}</div>${A.textarea('Catatan serah terima / selisih', 'note', deposit.handoverNote || '')}${formButton('Simpan penerimaan fisik')}</form>`)
  }
  function depositStage2Modal(id) {
    const deposit = A.scoped('deposits').find((x) => x.id === id)
    if (!deposit) throw new Error('Setoran tidak ditemukan')
    A.modal(`Tahap 2 · Rekonsiliasi rekening ${id}`, `<div class="alert light">Tahap ini mencocokkan mutasi rekening dengan kas yang telah diterima dan dicatat pada tahap pertama.</div><div class="cards">${A.stat('Kas diterima', money(deposit.actualMoney), kilos(deposit.actualRice))}</div><form data-v5-form="deposit-stage2" data-id="${esc(id)}"><div class="grid-form">${A.fld('Mutasi rekening masuk (Rp)', 'bankMoney', deposit.bankMoney ?? deposit.actualMoney, 'text', 'inputmode="numeric" data-format="idr" required')}${A.fld('Beras / saldo logistik tercatat (kg)', 'bankRice', deposit.bankRice ?? deposit.actualRice, 'text', 'inputmode="decimal" data-format="kg" required')}</div>${A.fld('Nomor referensi rekening (opsional)', 'bankReference', deposit.bankReference || '', 'text')}${A.textarea('Catatan rekonsiliasi', 'note', deposit.bankNote || '')}${formButton('Selesaikan rekonsiliasi tahap 2')}</form>`)
  }

  function addJournal({ date = timestamp(), code, description, debit, credit, accountDebit, accountCredit, reference, unit = 'IDR', by = activeUser()?.id }) {
    db.journalEntries.push({ id: newId('JU'), tenantId: currentTenantId(), date, code, description, debit: Number(debit || 0), credit: Number(credit || 0), unit, accountDebit, accountCredit, reference, by })
  }
  const depositRepositoryV5Factory = window.__SIZISNUR_DEPOSIT_REPOSITORY_V5_FACTORY
  if (typeof depositRepositoryV5Factory !== 'function') throw new Error('SiZisNur V5 deposit repository adapter is missing')
  const depositRepository = depositRepositoryV5Factory({
    getDatabase: () => db,
    getTransactionIds: depositTransactionIds,
    getEffectiveTotals: effectiveTotals,
  })
  const depositCorrectionSyncFactory = window.__SIZISNUR_DEPOSIT_CORRECTION_SYNC_FACTORY
  if (typeof depositCorrectionSyncFactory !== 'function') throw new Error('SiZisNur deposit application service is missing')
  const depositCorrectionSync = depositCorrectionSyncFactory({
    repository: depositRepository,
    policy: depositReconciliationPolicy,
    now: timestamp,
    actorId: () => activeUser()?.id || null,
    ensureLedgerEntry: (deposit) => ledgerRecordForDeposit(deposit),
    onStatusChange: ({ deposit, correction, before, next, expected }) => {
      A.aud('KOREKSI_REKONSILIASI', `Setoran ${deposit.id} dihitung ulang setelah koreksi ${correction.id}: ${before.status} → ${next.status}; nominal harapan ${money(expected.money)} dan ${kilos(expected.rice)}`)
    },
  })
  function depositExpectedTotals(deposit) {
    return depositRepository.expectedTotals(deposit)
  }
  function syncDepositAfterCorrection(tx, correction) {
    depositCorrectionSync.syncAfterCorrection(tx, correction)
  }
  function ledgerPage() {
    const entries = A.scoped('journalEntries').sort((a, b) => b.date.localeCompare(a.date))
    const moneyEntries = entries.filter((x) => (x.unit || 'IDR') === 'IDR')
    const riceEntries = entries.filter((x) => x.unit === 'kg')
    const cashIn = sum(moneyEntries, (x) => x.accountDebit === 'Kas/Bank' ? x.debit : 0)
    const cashOut = sum(moneyEntries, (x) => x.accountCredit === 'Kas/Bank' ? x.credit : 0)
    const fundIn = sum(moneyEntries, (x) => x.accountCredit === 'Dana Zakat' ? x.credit : 0)
    const fundOut = sum(moneyEntries, (x) => ['Dana Zakat', 'Penyaluran Dana Zakat'].includes(x.accountDebit) ? x.debit : 0)
    const riceIn = sum(riceEntries, (x) => x.accountDebit === 'Persediaan Beras' ? x.debit : 0)
    const riceOut = sum(riceEntries, (x) => x.accountCredit === 'Persediaan Beras' ? x.credit : 0)
    const riceFundIn = sum(riceEntries, (x) => x.accountCredit === 'Dana Zakat - Beras' ? x.credit : 0)
    const riceFundOut = sum(riceEntries, (x) => x.accountDebit === 'Dana Zakat - Beras' ? x.debit : 0)
    const balance = cashIn - cashOut
    const riceBalance = riceIn - riceOut
    const fmt = (value, unit) => unit === 'kg' ? kilos(value) : money(value)
    const sourceBalances = reconciledCategorySourceBalances(currentPeriod()?.id)
    const sourceLedgerRows = sourceBalances.categories.map((item) => [
      esc(item.category), money(item.receivedMoney), item.category === 'Zakat Fitrah' ? kilos(item.receivedRice) : '—',
      money(item.correctionDeltaMoney), item.category === 'Zakat Fitrah' ? kilos(item.correctionDeltaRice) : '—',
      item.transactionCount, item.correctionCount,
      ARCHIVE_ONLY_FUND_CATEGORIES.includes(item.category) ? 'Dicatat terpisah; bukan saldo alokasi internal' : 'Saldo sumber internal terpisah',
    ])
    const sourceLedgerWarning = sourceBalances.unmappedCorrections.length
      ? `<div class="alert danger">${sourceBalances.unmappedCorrections.length} transaksi telah direkonsiliasi tetapi buku sumber dananya belum dipetakan atau tidak seimbang. Nilainya tidak dimasukkan ke saldo kategori sampai Bendahara menyelesaikan pemetaan.</div>`
      : `<div class="alert light">Total subbuku kategori ini berasal dari transaksi dengan setoran terverifikasi. Koreksi yang disetujui masuk ke kategori tujuan masing-masing; nominal transaksi asal tetap tidak ditimpa.</div>`
    return `${A.boxhead('Jurnal dan Laporan Keuangan Bendahara', 'Jurnal agregat, persediaan beras, dan subbuku sumber dana per kategori disajikan terpisah agar dana terikat tidak tercampur.', action('Unduh jurnal XLSX', 'export-ledger-xlsx', 'primary'))}<div class="cards">${A.stat('Saldo kas / bank', money(balance), 'Jurnal satuan IDR')}${A.stat('Penerimaan dana zakat', money(fundIn), 'Kredit dana zakat')}${A.stat('Penyaluran dana zakat', money(fundOut), 'Debit dana zakat')}${A.stat('Persediaan beras', kilos(riceBalance), 'Masuk dikurangi distribusi')}</div><section class="card"><h3>Buku sumber dana terpisah per kategori</h3><p class="caption">Setiap kategori memiliki saldo sendiri dari setoran terverifikasi. Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap dicatat meskipun tidak masuk alokasi internal. Beras hanya dicatat pada Zakat Fitrah.</p>${A.table(['Kategori sumber','Penerimaan uang efektif','Penerimaan beras efektif','Netto koreksi uang','Netto koreksi beras','Transaksi','Penyesuaian','Peruntukan'], sourceLedgerRows)}${sourceLedgerWarning}</section><div class="two-col"><section class="card"><h3>Neraca uang</h3>${A.table(['Akun', 'Debit', 'Kredit', 'Saldo'], [['Kas / Bank', money(cashIn), money(cashOut), money(balance)], ['Dana Zakat', money(fundOut), money(fundIn), money(fundIn - fundOut)]])}</section><section class="card"><h3>Neraca persediaan beras</h3>${A.table(['Akun', 'Masuk', 'Keluar', 'Saldo'], [['Persediaan Beras', kilos(riceIn), kilos(riceOut), kilos(riceBalance)], ['Dana Zakat - Beras', kilos(riceFundIn), kilos(riceFundOut), kilos(riceFundIn - riceFundOut)]])}</section></div><div class="two-col"><section class="card"><h3>Laporan perubahan dana uang</h3>${A.table(['Komponen', 'Nilai'], [['Penerimaan dana', money(fundIn)], ['Distribusi dana', money(fundOut)], ['Perubahan bersih', money(fundIn - fundOut)]])}</section><section class="card"><h3>Laporan perubahan dana beras</h3>${A.table(['Komponen', 'Nilai'], [['Penerimaan beras', kilos(riceFundIn)], ['Distribusi beras', kilos(riceFundOut)], ['Perubahan bersih', kilos(riceFundIn - riceFundOut)]])}</section></div><section class="card"><h3>Jurnal umum</h3>${A.table(['Tanggal', 'Referensi', 'Keterangan', 'Debit', 'Kredit', 'Pencatat'], entries.map((x) => [esc(new Date(x.date).toLocaleDateString('id-ID')), esc(x.reference), esc(x.description), `${esc(x.accountDebit)} · ${fmt(x.debit, x.unit)}`, `${esc(x.accountCredit)} · ${fmt(x.credit, x.unit)}`, A.identityPeekUser(x.by)]))}</section><div class="alert warn">Jurnal ini prototipe otomatis, belum merupakan laporan keuangan sesuai standar akuntansi yang telah diaudit. Bagan akun, dana terikat, kebijakan pengakuan, dan kebijakan penyesuaian kategori harus ditetapkan bersama Bendahara, Pengurus, pihak akuntansi, dan auditor.</div>`
  }

  const DISTRIBUTABLE_FUND_CATEGORIES = Object.freeze(['Zakat Fitrah', 'Fidyah', 'Kafarat'])
  const ARCHIVE_ONLY_FUND_CATEGORIES = Object.freeze(['Zakat Maal', 'Zakat Profesi', 'Infak/Sedekah'])
  const ALL_ZAKAT_ASNAF = new Set(['FAKIR', 'MISKIN', 'AMIL', 'MUALAF', 'RIQAB', 'GHARIMIN', 'FISABILILLAH', 'IBNU SABIL'])
  const POOR_ASNAF = new Set(['FAKIR', 'MISKIN'])
  const normalizeAsnaf = (value) => String(value || '').trim().toUpperCase().replace(/\s+/g, ' ')
  function distributionCategoryAllowed(category, period = currentPeriod()) {
    return DISTRIBUTABLE_FUND_CATEGORIES.includes(category) && (category !== 'Zakat Fitrah' || period?.isRamadan === true)
  }
  function distributionAsnafAllowed(category, mustahik) {
    if (!mustahik || mustahik.status !== 'terverifikasi') return false
    const asnaf = normalizeAsnaf(mustahik.finalStatus || mustahik.asnaf)
    if (category === 'Zakat Fitrah') return ALL_ZAKAT_ASNAF.has(asnaf)
    if (category === 'Fidyah' || category === 'Kafarat') return POOR_ASNAF.has(asnaf)
    return false
  }
  function allocationHasSupportedFund(allocation) {
    if (!allocation || allocation.distributionMode !== 'internal') return false
    const period = A.scoped('periods').find((item) => item.id === allocation.periodId)
    return distributionCategoryAllowed(allocation.fundCategory, period)
  }
  function assertAllocationFundSupported(allocation) {
    if (!allocationHasSupportedFund(allocation)) {
      throw new Error('Alokasi ini tidak memiliki jenis sumber dana internal yang sah. Zakat Maal, Zakat Profesi, dan Infak/Sedekah hanya diarsipkan untuk penyaluran di luar sistem; acuan workbook atau alokasi lama tanpa sumber dana juga tidak dapat dibentuk menjadi batch.')
    }
    return true
  }
  function allocationRecipients(category, periodId = currentPeriod()?.id) {
    const period = A.scoped('periods').find((item) => item.id === periodId)
    if (!distributionCategoryAllowed(category, period)) return []
    const reserved = new Set(A.scoped('allocations')
      .filter((item) => item.periodId === periodId && item.fundCategory === category && !['ditolak', 'batal', 'expired'].includes(item.status))
      .flatMap((item) => (item.items || []).map((entry) => entry.mustahikId)))
    return A.scoped('mustahiks').filter((item) => distributionAsnafAllowed(category, item) && !reserved.has(item.id))
  }
  function reconciledCategorySourceBalances(periodId = currentPeriod()?.id) {
    const tenantId = currentTenantId()
    const period = A.scoped('periods').find((item) => item.id === periodId)
    const reconciledIds = new Set(db.deposits
      .filter((deposit) => deposit.tenantId === tenantId && deposit.periodId === periodId && deposit.status === 'terverifikasi')
      .flatMap((deposit) => depositTransactionIds(deposit)))
    const reconciledTransactions = tenantTransactionRecords(tenantId).filter((tx) => tx.periodId === periodId && reconciledIds.has(tx.id))
    const categories = TRANSACTION_CATEGORIES.map(([category]) => ({
      category, receivedMoney: 0, receivedRice: 0, correctionDeltaMoney: 0, correctionDeltaRice: 0,
      transactionCount: 0, correctionCount: 0,
    }))
    const byCategory = new Map(categories.map((item) => [item.category, item]))
    const unmappedCorrections = []
    reconciledTransactions.forEach((tx) => {
      const ledger = effectiveCategoryLedger(tx)
      if (!ledger.mapped) {
        unmappedCorrections.push({ transactionId: tx.id, serial: tx.serial, correctionIds: ledger.unmapped.map((item) => item.id), reasons: ledger.integrityErrors.map((item) => item.reason) })
        return
      }
      const approvedCorrections = db.corrections.filter((item) => item.tenantId === tenantId && item.transactionId === tx.id && item.status === 'disetujui')
      ledger.lines.forEach((line) => {
        const row = byCategory.get(line.category)
        if (!row) {
          unmappedCorrections.push({ transactionId: tx.id, serial: tx.serial, correctionIds: approvedCorrections.map((item) => item.id), reasons: [`Kategori ${line.category} tidak dikenali oleh buku sumber dana`] })
          return
        }
        if (line.type === 'uang') row.receivedMoney += Math.max(0, Number(line.value || 0))
        if (line.type === 'beras' && line.category === 'Zakat Fitrah') row.receivedRice += Math.max(0, Number(line.value || 0))
      })
      const categoriesForTx = new Set(ledger.lines.map((line) => line.category))
      categoriesForTx.forEach((category) => { const row = byCategory.get(category); if (row) row.transactionCount += 1 })
      const includedCorrectionIds = new Set(Array.isArray(tx.categoryLedgerOverride?.includesCorrectionIds) ? tx.categoryLedgerOverride.includesCorrectionIds : [])
      approvedCorrections.forEach((correction) => {
        if (includedCorrectionIds.has(correction.id)) return
        const affected = new Set()
        ;(correction.categoryDeltas || []).forEach((delta) => {
          const row = byCategory.get(delta.category)
          if (!row) return
          if (Math.abs(Number(delta.delta || 0)) > 0.001) affected.add(delta.category)
          if (delta.type === 'beras' && delta.category === 'Zakat Fitrah') row.correctionDeltaRice += Number(delta.delta || 0)
          else row.correctionDeltaMoney += Number(delta.delta || 0)
        })
        affected.forEach((category) => { const row = byCategory.get(category); if (row) row.correctionCount += 1 })
      })
      const mappedLegacyDeltas = tx.categoryLedgerOverride?.mappingDeltas || []
      mappedLegacyDeltas.forEach((delta) => {
        const row = byCategory.get(delta.category)
        if (!row) return
        if (delta.type === 'beras' && delta.category === 'Zakat Fitrah') row.correctionDeltaRice += Number(delta.delta || 0)
        else row.correctionDeltaMoney += Number(delta.delta || 0)
      })
      const mappedLegacyCategories = new Set(mappedLegacyDeltas.filter((delta) => Math.abs(Number(delta.delta || 0)) > 0.001).map((delta) => delta.category))
      mappedLegacyCategories.forEach((category) => { const row = byCategory.get(category); if (row) row.correctionCount += 1 })
    })
    return {
      period, categories, reconciledTransactions,
      unmappedCorrections: [...new Map(unmappedCorrections.map((item) => [item.transactionId, item])).values()],
    }
  }
  function distributionFundBalances(periodId = currentPeriod()?.id) {
    const sourceBalances = reconciledCategorySourceBalances(periodId)
    const period = sourceBalances.period
    const allocations = A.scoped('allocations').filter((item) => item.periodId === periodId)
    // Never guess the source of either a category-less allocation or a legacy
    // approved correction whose aggregate delta has not been mapped by a Treasurer.
    const unmappedApproved = allocations.filter((item) => item.status === 'disetujui' && !allocationHasSupportedFund(item))
    const unmappedCorrections = sourceBalances.unmappedCorrections.slice()
    const categories = DISTRIBUTABLE_FUND_CATEGORIES.filter((category) => distributionCategoryAllowed(category, period)).map((category) => {
      const source = sourceBalances.categories.find((item) => item.category === category)
      const receivedMoney = Number(source?.receivedMoney || 0)
      const receivedRice = Number(source?.receivedRice || 0)
      const committed = allocations.filter((item) => item.fundCategory === category && item.distributionMode === 'internal' && !['ditolak', 'batal', 'expired'].includes(item.status))
      const committedMoney = sum(committed, (item) => sum(item.items || [], 'money') + Number(item.balanceMoney || 0))
      const committedRice = category === 'Zakat Fitrah'
        ? sum(committed, (item) => sum(item.items || [], 'rice') + Number(item.balanceRiceKg || 0))
        : 0
      const shortfallMoney = Math.max(0, committedMoney - receivedMoney)
      const shortfallRice = Math.max(0, committedRice - receivedRice)
      return {
        category, receivedMoney, receivedRice, committedMoney, committedRice,
        money: Math.max(0, receivedMoney - committedMoney),
        rice: Math.max(0, receivedRice - committedRice),
        shortfallMoney, shortfallRice,
        overCommitted: shortfallMoney > 0.001 || shortfallRice > 0.001,
      }
    })
    const uniqueUnmapped = [...new Map(unmappedCorrections.map((item) => [item.transactionId, item])).values()]
    return { period, categories, unmappedApproved, unmappedCorrections: uniqueUnmapped, overCommittedCategories: categories.filter((item) => item.overCommitted) }
  }
  function flexibleBalance() {
    const fundBalances = distributionFundBalances()
    return {
      money: sum(fundBalances.categories, 'money'),
      rice: sum(fundBalances.categories, 'rice'),
      categories: fundBalances.categories,
      unmappedApproved: fundBalances.unmappedApproved,
      unmappedCorrections: fundBalances.unmappedCorrections,
      overCommittedCategories: fundBalances.overCommittedCategories,
      reconciled: sum(fundBalances.categories, 'receivedMoney'),
      reconciledRice: sum(fundBalances.categories, 'receivedRice'),
      committedMoney: sum(fundBalances.categories, 'committedMoney'),
      committedRice: sum(fundBalances.categories, 'committedRice'),
    }
  }
  function flexibleAllocationModal() {
    if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang dapat menyiapkan alokasi')
    const pool = flexibleBalance()
    if (pool.unmappedApproved.length) throw new Error('Ada alokasi disetujui dari data lama tanpa jenis sumber dana. Tinjau dan selesaikan arsip alokasi tersebut terlebih dahulu; sistem tidak akan menebak asal dana.')
    if (pool.unmappedCorrections.length) throw new Error('Ada koreksi historis yang belum dipetakan ke kategori. Bendahara harus memetakan rincian sumber dana terlebih dahulu; saldo alokasi baru ditahan demi mencegah pencampuran dana.')
    if (pool.overCommittedCategories.length) throw new Error(`Saldo sumber dana tidak mencukupi untuk komitmen yang sudah ada: ${pool.overCommittedCategories.map((item) => item.category).join(', ')}. Tinjau kembali alokasi tertahan sebelum membuat alokasi baru.`)
    const availableCategories = pool.categories.filter((item) => (item.money > 0 || item.rice > 0) && allocationRecipients(item.category).length)
    if (!availableCategories.length) throw new Error('Belum ada saldo terverifikasi pada sumber dana yang boleh disalurkan secara internal, atau belum ada Mustahik yang memenuhi asnaf kategori tersebut.')
    const selected = availableCategories[0]
    const recipientCount = allocationRecipients(selected.category).length
    const balanceRows = pool.categories.map((item) => [esc(item.category), money(item.money), kilos(item.rice), item.category === 'Zakat Fitrah' ? 'Khusus periode Ramadhan' : 'Fakir & Miskin']).filter((row) => pool.categories.some((item) => item.category === row[0]))
    A.modal('Buat alokasi berdasarkan jenis dana', `<div class="cards">${A.stat('Saldo uang siap alokasi', money(pool.money), 'Hanya Fitrah (saat Ramadhan), Fidyah, dan Kafarat')}${A.stat('Saldo beras siap alokasi', kilos(pool.rice), 'Hanya Zakat Fitrah pada periode Ramadhan')}${A.stat('Kategori dana tersedia', availableCategories.length, 'Saldo terverifikasi dan penerima eligible')}</div><section class="card"><h3>Saldo terpisah per sumber dana</h3>${A.table(['Jenis dana','Saldo uang','Saldo beras','Ketentuan penerima'], pool.categories.map((item) => [esc(item.category), money(item.money), kilos(item.rice), item.category === 'Zakat Fitrah' ? 'Semua 8 asnaf' : 'Fakir & Miskin']))}</section><div class="alert warn">Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap dicatat pada periode masing-masing, tetapi tidak disediakan untuk alokasi internal atau batch Relawan. Sumber dana pada alokasi tidak boleh dicampur.</div><div class="alert light">Pembagian rata di bawah adalah simulasi teknis prototype, bukan penetapan besaran hak mustahik menurut syariah. Formula dan kebijakan nominal tetap perlu disahkan lembaga.</div><form data-v5-form="allocation-flexible-create"><div class="grid-form">${A.fld('Nama rencana', 'name', `Alokasi ${selected.category} ${A.scoped('allocations').length + 1}`, 'text', 'required')}${A.sel('Jenis sumber dana', 'fundCategory', availableCategories.map((item) => [item.category, `${item.category} · ${money(item.money)} · ${kilos(item.rice)}`]), selected.category)}${A.fld('Dana uang yang dialokasikan (Rp)', 'moneyBudget', selected.money, 'text', 'inputmode="numeric" data-format="idr" required')}${A.fld('Beras yang dialokasikan (kg)', 'riceBudget', selected.rice, 'text', 'inputmode="decimal" data-format="kg" required')}</div><p class="caption">Contoh penerima yang memenuhi kategori terpilih saat ini: ${recipientCount} Mustahik terverifikasi. Sistem akan memeriksa ulang saat disimpan.</p>${A.textarea('Catatan dasar pembagian', 'note', `Alokasi sumber dana ${selected.category}; pembagian rata simulasi untuk evaluasi stakeholder.`)}${formButton('Simpan sebagai draf')}</form>`)
  }
  function createFlexibleAllocation(d) {
    if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang dapat membuat alokasi')
    const period = currentPeriod()
    if (!period) throw new Error('Tidak ada periode aktif untuk alokasi')
    const pool = flexibleBalance()
    if (pool.unmappedApproved.length) throw new Error('Ada alokasi disetujui dari data lama tanpa jenis sumber dana. Selesaikan peninjauan sebelum membuat alokasi baru.')
    if (pool.unmappedCorrections.length) throw new Error('Ada koreksi historis yang belum dipetakan ke kategori. Bendahara harus menyelesaikan pemetaan terlebih dahulu.')
    if (pool.overCommittedCategories.length) throw new Error(`Terdapat kekurangan saldo sumber dana pada ${pool.overCommittedCategories.map((item) => item.category).join(', ')}. Alokasi baru ditahan.`)
    const fundCategory = String(d.fundCategory || '').trim()
    if (!distributionCategoryAllowed(fundCategory, period)) throw new Error('Jenis dana tersebut tidak boleh disalurkan melalui alokasi internal pada periode ini. Dana Maal, Profesi, dan Infak/Sedekah hanya diarsipkan untuk distribusi di luar sistem.')
    const fund = pool.categories.find((item) => item.category === fundCategory)
    if (!fund) throw new Error('Saldo jenis dana yang dipilih tidak tersedia')
    const moneyBudget = toNumber(d.moneyBudget || 0)
    const riceBudget = toKg(d.riceBudget || 0)
    if (moneyBudget < 0 || riceBudget < 0 || (moneyBudget <= 0 && riceBudget <= 0)) throw new Error('Masukkan saldo uang atau beras yang akan dialokasikan')
    if (fundCategory !== 'Zakat Fitrah' && riceBudget > 0) throw new Error('Fidyah dan Kafarat hanya boleh dialokasikan dalam bentuk uang pada sistem ini.')
    if (moneyBudget > fund.money + 0.001 || riceBudget > fund.rice + 0.001) throw new Error(`Nilai alokasi melebihi saldo terverifikasi untuk ${fundCategory}. Dana kategori lain tidak dapat digunakan untuk menutup kekurangan.`)
    const recipients = allocationRecipients(fundCategory, period.id)
    if (!recipients.length) throw new Error(`Tidak ada Mustahik terverifikasi yang memenuhi ketentuan asnaf untuk ${fundCategory} pada periode ini.`)
    if (!String(d.name || '').trim()) throw new Error('Nama rencana wajib diisi')
    const items = recipients.map((mustahik, index) => {
      const fraction = 1 / recipients.length
      const itemMoney = index === recipients.length - 1 ? Math.max(0, moneyBudget - Math.floor((moneyBudget * fraction) / 1000) * 1000 * (recipients.length - 1)) : Math.floor((moneyBudget * fraction) / 1000) * 1000
      const itemRice = index === recipients.length - 1 ? Math.max(0, Math.round((riceBudget - Math.floor(riceBudget * fraction * 100) / 100 * (recipients.length - 1)) * 100) / 100) : Math.floor(riceBudget * fraction * 100) / 100
      const categoryBreakdown = []
      if (itemMoney > 0) categoryBreakdown.push({ category: fundCategory, type: 'uang', value: itemMoney })
      if (itemRice > 0) categoryBreakdown.push({ category: fundCategory, type: 'beras', value: itemRice })
      return { mustahikId: mustahik.id, money: itemMoney, rice: itemRice, categoryBreakdown }
    }).filter((item) => item.money > 0 || item.rice > 0)
    if (!items.length) throw new Error('Nilai alokasi terlalu kecil untuk dibagikan')
    const allocation = { id: newId('AL'), tenantId: currentTenantId(), periodId: period.id, name: d.name.trim(), source: 'fund-policy-v1', fundCategory, distributionMode: 'internal', items, balanceMoney: 0, balanceRiceKg: 0, status: 'draf', method: 'rata-simulasi', note: String(d.note || '').trim(), createdAt: timestamp(), createdBy: activeUser().id }
    db.allocations.push(allocation)
    A.aud('ALOKASI_FLEKSIBEL_DRAF', `Draf ${allocation.name} dibuat dari ${fundCategory} untuk ${items.length} Mustahik`)
    enqueueSync('allocation.draft_created', { allocationId: allocation.id })
    A.toast('Draf alokasi tersimpan. Jenis dana dan kelayakan asnaf akan diperiksa kembali saat pengajuan, persetujuan, pembentukan batch, dan konfirmasi penyaluran.')
  }
  function allocationCorrectionHoldModal(allocationId) {
    const allocation = A.scoped('allocations').find((item) => item.id === allocationId && item.correctionHold && !item.correctionHold.releasedAt)
    const role = activeUser()?.role
    if (!allocation || !['Bendahara', 'Pengurus'].includes(role)) throw new Error('Tinjauan koreksi sumber dana tidak tersedia untuk akun ini')
    const hold = allocation.correctionHold
    const balances = distributionFundBalances(allocation.periodId)
    const fund = balances.categories.find((item) => item.category === allocation.fundCategory)
    if (!fund) throw new Error('Saldo kategori alokasi tidak ditemukan')
    const distributions = A.scoped('distributions').filter((item) => item.allocationId === allocation.id && item.status === 'tersalurkan')
    if (role === 'Bendahara' && hold.treasurerReviewedAt) throw new Error('Tinjauan Bendahara untuk penahanan ini sudah tercatat')
    if (role === 'Pengurus' && !hold.treasurerReviewedAt) throw new Error('Tinjauan Bendahara harus diselesaikan terlebih dahulu')
    if (role === 'Pengurus' && hold.treasurerReviewedBy === activeUser()?.id) throw new Error('Pemeriksa Bendahara dan Pengurus harus merupakan akun yang berbeda')
    const step = role === 'Bendahara' ? 'verifikasi rekonsiliasi kategori' : 'validasi pelepasan penahanan'
    const hasUnmappedSource = balances.unmappedCorrections.length > 0
    const shortage = hasUnmappedSource
      ? `<div class="alert danger">Ada ${balances.unmappedCorrections.length} transaksi rekonsiliasi dengan buku sumber dana yang belum valid. Penahanan tidak dapat dilepas sampai semua pemetaan sumber dana diselesaikan.</div>`
      : fund.overCommitted
        ? `<div class="alert danger">Saldo ${esc(fund.category)} belum mencukupi komitmen. Kekurangan ${money(fund.shortfallMoney)} dan ${kilos(fund.shortfallRice)}. Penahanan tidak dapat dilepas sebelum alokasi disesuaikan.</div>`
        : `<div class="alert ok">Saldo ${esc(fund.category)} mencukupi seluruh komitmen yang tercatat. Pemeriksaan dua peran tetap wajib sebelum pelepasan.</div>`
    const content = `<div class="mini-list"><div class="mini-item"><span>Alokasi</span><b>${esc(allocation.name)} · ${esc(allocation.id)}</b></div><div class="mini-item"><span>Sumber dana</span><b>${esc(allocation.fundCategory)}</b></div><div class="mini-item"><span>Penerimaan efektif kategori</span><b>${money(fund.receivedMoney)} · ${kilos(fund.receivedRice)}</b></div><div class="mini-item"><span>Total komitmen kategori</span><b>${money(fund.committedMoney)} · ${kilos(fund.committedRice)}</b></div><div class="mini-item"><span>Sudah disalurkan (riwayat tetap)</span><b>${money(sum(distributions, 'money'))} · ${kilos(sum(distributions, 'rice'))} (${distributions.length} penerima)</b></div><div class="mini-item"><span>Dasar penahanan</span><b>${esc(hold.reason || 'Koreksi mengurangi saldo kategori')}</b></div></div>${shortage}<div class="alert light">Penyaluran yang telah tercatat tidak diubah atau dihapus. Penahanan ini hanya mencegah batch baru dan konfirmasi penyaluran lanjutan sebelum sumber dana divalidasi.</div><form data-v5-form="allocation-correction-hold-review" data-id="${esc(allocation.id)}">${A.textarea(role === 'Bendahara' ? 'Catatan verifikasi Bendahara (wajib)' : 'Catatan validasi Pengurus (wajib)', 'note', '')}${formButton(role === 'Bendahara' ? 'Catat verifikasi Bendahara' : fund.overCommitted ? 'Saldo belum cukup' : 'Setujui pelepasan penahanan')}</form>`
    A.modal(`Tinjau penahanan alokasi · ${step}`, content)
  }
  function applyAllocationCorrectionHoldReview(allocationId, note) {
    const allocation = A.scoped('allocations').find((item) => item.id === allocationId && item.correctionHold && !item.correctionHold.releasedAt)
    const actor = activeUser()
    const reviewNote = String(note || '').trim()
    if (!allocation || !reviewNote) throw new Error('Alokasi tertahan dan catatan pemeriksaan wajib tersedia')
    const hold = allocation.correctionHold
    if (actor?.role === 'Bendahara') {
      if (hold.treasurerReviewedAt) throw new Error('Tinjauan Bendahara sudah tercatat')
      hold.treasurerReviewedAt = timestamp()
      hold.treasurerReviewedBy = actor.id
      hold.treasurerNote = reviewNote
      A.aud('KOREKSI_ALOKASI_BENDAHARA', `Bendahara meninjau alokasi ${allocation.id} pascakoreksi ${hold.correctionId}`)
      return
    }
    if (actor?.role !== 'Pengurus') throw new Error('Hanya Pengurus yang dapat memvalidasi pelepasan penahanan')
    if (!hold.treasurerReviewedAt) throw new Error('Tinjauan Bendahara wajib diselesaikan terlebih dahulu')
    if (hold.treasurerReviewedBy === actor.id) throw new Error('Pemeriksa Bendahara dan Pengurus harus merupakan akun yang berbeda')
    const balances = distributionFundBalances(allocation.periodId)
    const fund = balances.categories.find((item) => item.category === allocation.fundCategory)
    if (balances.unmappedCorrections.length) throw new Error(`Penahanan belum dapat dilepas. Masih ada ${balances.unmappedCorrections.length} transaksi dengan buku sumber dana yang belum dipetakan atau tidak seimbang.`)
    if (!fund || fund.overCommitted) throw new Error(`Penahanan belum dapat dilepas. Periksa kembali saldo dan komitmen ${allocation.fundCategory}; kekurangan ${money(fund?.shortfallMoney || 0)} dan ${kilos(fund?.shortfallRice || 0)}.`)
    hold.managerReviewedAt = timestamp()
    hold.managerReviewedBy = actor.id
    hold.managerNote = reviewNote
    hold.releasedAt = timestamp()
    hold.releasedBy = actor.id
    allocation.correctionHoldHistory ||= []
    allocation.correctionHoldHistory.push({ ...hold, releasedAt: hold.releasedAt, releasedBy: actor.id })
    A.aud('KOREKSI_ALOKASI_DILEPAS', `Pengurus melepas penahanan alokasi ${allocation.id} setelah verifikasi Bendahara dan kecukupan saldo kategori ${allocation.fundCategory}`)
  }

  function allocationPageV5() {
    const m = A.metrics()
    const allocations = A.scoped('allocations').filter((x) => x.periodId === m.p?.id)
    const pool = flexibleBalance()
    const createButtons = activeUser()?.role === 'Bendahara' ? `<div class="actions">${action('Acuan Workbook Tahap 1 · referensi', 'workbook-stage-1', 'sm')}${action('Acuan Workbook Tahap 2 · referensi', 'workbook-stage-2', 'sm')}${action('Alokasi sumber dana', 'allocation-flexible', 'primary')}</div>` : ''
    const fundTable = `<section class="card"><h3>Saldo per jenis sumber dana</h3>${A.table(['Sumber dana','Penerimaan terverifikasi','Saldo uang siap alokasi','Saldo beras siap alokasi','Aturan penerima'], pool.categories.map((item) => [esc(item.category), money(item.receivedMoney) + (item.receivedRice ? `<br>${kilos(item.receivedRice)}` : ''), money(item.money), kilos(item.rice), item.category === 'Zakat Fitrah' ? 'Semua 8 asnaf · Ramadhan' : 'Fakir & Miskin']))}<p class="caption">Zakat Maal, Zakat Profesi, dan Infak/Sedekah dicatat serta diarsipkan di periode, tetapi distribusinya dilakukan di luar sistem. Dana tersebut tidak masuk saldo alokasi internal.</p>${pool.unmappedApproved.length ? `<div class="alert danger">Ada ${pool.unmappedApproved.length} alokasi disetujui tanpa sumber dana terpetakan. Batch baru ditahan karena sistem tidak boleh menebak asal dana.</div>` : ''}${pool.unmappedCorrections.length ? `<div class="alert danger">Ada ${pool.unmappedCorrections.length} transaksi dengan koreksi historis yang belum dipetakan ke rincian kategori. Saldo alokasi baru ditahan sampai Bendahara menyelesaikan pemetaan.</div>` : ''}${pool.overCommittedCategories.length ? `<div class="alert danger">Komitmen melebihi saldo efektif pada: ${pool.overCommittedCategories.map((item) => `${esc(item.category)} (kurang ${money(item.shortfallMoney)} · ${kilos(item.shortfallRice)})`).join('; ')}. Alokasi dan batch terkait wajib ditinjau.</div>` : ''}</section>`
    return `${A.boxhead('Alokasi, Batch dan Persetujuan', 'Alokasi internal harus memilih satu sumber dana yang terverifikasi. Kelayakan asnaf diperiksa sesuai jenis dana, dan acuan workbook lama hanya menjadi referensi.', createButtons)}<div class="cards">${A.stat('Saldo internal siap alokasi', money(pool.money), 'Fitrah (jika Ramadhan), Fidyah dan Kafarat')}${A.stat('Saldo beras siap alokasi', kilos(pool.rice), 'Khusus Zakat Fitrah pada Ramadhan')}${A.stat('Alokasi disetujui', money(m.allocated), 'Termasuk data acuan workbook historis')}${A.stat('Sudah disalurkan', money(m.sent), 'Dari laporan Relawan')}</div>${fundTable}<section class="card"><h3>Rencana alokasi</h3>${A.table(['Rencana','Sumber dana','Jumlah uang / beras','Penerima','Status','Tindakan'], allocations.map((x) => {
      const supported = allocationHasSupportedFund(x)
      const sourceLabel = supported ? `<b>${esc(x.fundCategory)}</b><div class="tiny">Penyaluran internal</div>` : '<b>Tidak dipetakan</b><div class="tiny">Acuan workbook / alokasi lama · bukan sumber batch</div>'
      const holdLabel = x.correctionHold && !x.correctionHold.releasedAt ? '<div class="tiny tag danger">Ditahan pascakoreksi</div>' : ''
      const canReviewHold = x.correctionHold && !x.correctionHold.releasedAt && ((activeUser()?.role === 'Bendahara' && !x.correctionHold.treasurerReviewedAt) || (activeUser()?.role === 'Pengurus' && x.correctionHold.treasurerReviewedAt && !x.correctionHold.managerReviewedAt))
      const actions = `${actionFor('Rincian', 'allocation-view', x.id, 'sm')} ${canReviewHold ? actionFor('Tinjau koreksi', 'allocation-correction-hold-open', x.id, 'sm danger') : ''} ${supported && !(x.correctionHold && !x.correctionHold.releasedAt) && activeUser()?.role === 'Bendahara' && x.status === 'draf' ? actionFor('Ajukan', 'allocation-submit-v5', x.id, 'sm primary') : ''} ${supported && !(x.correctionHold && !x.correctionHold.releasedAt) && activeUser()?.role === 'Pengurus' && x.status === 'diajukan' ? actionFor('Tinjau', 'allocation-review-v5', x.id, 'sm primary') : ''}`
      return [`<b>${esc(x.name)}</b><div class="tiny">${esc(x.id)}</div>${holdLabel}`, sourceLabel, `${money(sum(x.items || [], 'money') + Number(x.balanceMoney || 0))}<br>${kilos(sum(x.items || [], 'rice') + Number(x.balanceRiceKg || 0))}`, (x.items || []).length, x.correctionHold && !x.correctionHold.releasedAt ? '<span class="tag danger">Ditahan</span>' : statusPill(x.status), actions]
    }))}</section><section class="card"><h3>Daftar batch distribusi</h3>${A.table(['Batch','Tahap','Relawan','Penerima','Progres','Status'], A.scoped('batches').filter((x) => x.periodId === m.p?.id).map((x) => [`<b>${esc(x.name)}</b><div class="tiny">${esc(x.id)}</div>`, esc(x.allocationName), A.identityPeekUser(x.volunteerId), `${x.completed || 0} / ${x.itemIds.length}`, statusPill(x.status), x.status === 'selesai' ? '—' : activeUser()?.role === 'Bendahara' ? actionFor('Detail', 'batch-view', x.id, 'sm') : '—']))}</section>`
  }
  A.set('allocationPage', allocationPageV5)

  function distributionPageV5() {
    if (activeUser()?.role === 'Bendahara') {
      const allocations = A.scoped('allocations').filter((x) => x.periodId === currentPeriod()?.id && x.status === 'disetujui' && allocationHasSupportedFund(x))
      const batches = A.scoped('batches')
      return `${A.boxhead('Penyerahan Alokasi kepada Relawan', 'Bendahara membagi daftar penerima ke batch 1, batch 2 dan seterusnya, lalu menetapkan Relawan pelaksana.', action('Buat batch distribusi', 'batch-new', 'primary'))}<div class="cards">${A.stat('Alokasi siap dibagikan', allocations.length, 'Disetujui Pengurus')}${A.stat('Batch dibuat', batches.length, 'Per lembaga dan periode')}${A.stat('Penerima dalam batch', sum(batches, (x) => x.itemIds.length), 'Daftar tugas lapangan')}${A.stat('Selesai', sum(batches, 'completed'), 'Penerima terkonfirmasi')}</div><section class="card"><h3>Batch distribusi</h3>${A.table(['Nama batch', 'Alokasi sumber', 'Relawan', 'Daftar penerima', 'Progres', 'Status'], batches.map((x) => [`<b>${esc(x.name)}</b>`, esc(x.allocationName), A.identityPeekUser(x.volunteerId), x.itemIds.length, `${x.completed || 0} selesai`, statusPill(x.status)]))}</section><div class="alert light">Setiap batch mempunyai daftar penerima tersendiri. Penerima yang sudah disalurkan tidak dapat dicatat dua kali pada alokasi yang sama.</div>`
    }
    return volunteerPage()
  }
  A.set('distributionPage', distributionPageV5)
  function volunteerPage() {
    const batches = A.scoped('batches').filter((x) => x.volunteerId === activeUser()?.id && x.status !== 'selesai')
    const allBatches = A.scoped('batches').filter((x) => x.volunteerId === activeUser()?.id)
    return `<main class="volunteer-screen"><header class="volunteer-head"><div><span class="eyebrow">SiZisNur · Relawan lapangan</span><h2>Penyaluran bantuan</h2><p>Scan Kartu Mustahik sebagai kupon penerimaan atau cari nama untuk mempercepat serah terima.</p></div><span class="tag ok">${batches.length} batch aktif</span></header><section class="card volunteer-scan"><label for="volunteer-batch">Batch tugas</label><select id="volunteer-batch">${allBatches.map((x) => `<option value="${x.id}">${esc(x.name)} · ${x.completed || 0}/${x.itemIds.length}</option>`).join('')}</select><label for="volunteer-scan-token">Scan Kartu Mustahik / ID Pendaftaran</label><div class="scan-inline"><input id="volunteer-scan-token" type="text" placeholder="Pindai QR kartu atau masukkan ID Pendaftaran"><button class="btn primary" data-v5-action="volunteer-lookup">Cari</button><button class="btn" data-v5-action="camera-start" data-camera="volunteer">Kamera</button><button class="btn" type="button" data-qr-image-trigger="volunteer-qr-image">Unggah gambar QR</button><input id="volunteer-qr-image" class="qr-image-input" type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-qr-image-scan="volunteer" hidden></div><video id="volunteer-camera" class="camera-preview" playsinline muted hidden></video><div id="volunteer-result" class="section-gap"></div><p class="caption">Tampilan mobile-first. Jika kamera tidak tersedia, unggah gambar QR atau gunakan input kode secara manual.</p></section><section class="card"><h3>Daftar tugas saya</h3>${allBatches.map((batch) => `<article class="batch-card"><div class="card-top"><b>${esc(batch.name)}</b>${statusPill(batch.status)}</div><p class="caption">${esc(batch.allocationName)} · ${batch.completed || 0} dari ${batch.itemIds.length} penerima</p>${batch.itemIds.map((mid) => { const m = db.mustahiks.find((x) => x.id === mid && x.tenantId === currentTenantId()); const p = m && db.persons.find((x) => x.id === m.personId && x.tenantId === currentTenantId()); const done = A.scoped('distributions').some((x) => x.batchId === batch.id && x.mustahikId === mid); return `<div class="volunteer-recipient"><div><b>${esc(A.displayName(p, mid))}</b><small>${esc(m?.region || m?.rt || '')} · ${esc(m?.finalStatus || m?.asnaf || '')}</small></div>${done ? '<span class="tag ok">Sudah diterima</span>' : actionFor('Pilih', 'volunteer-select', `${batch.id}|${mid}`, 'sm primary')}</div>` }).join('')}</article>`).join('') || alert('Belum ada batch yang ditugaskan kepada akun Relawan ini.', 'warn')}</section><div class="volunteer-footer">SiZisNur · Penerima dan jumlah bantuan ditampilkan sesuai batch yang ditugaskan</div></main>`
  }

  function ledgerRecordForDeposit(deposit) {
    const txs = db.transactions.filter((tx) => depositTransactionIds(deposit).includes(tx.id) && tx.tenantId === deposit.tenantId)
    // The deposit entry records the immutable source transaction values. Approved
    // corrections are posted once as separate ADJ journals, regardless of whether
    // approval happens before or after bank reconciliation.
    const total = sum(txs, (tx) => rawTransactionTotals(tx).money)
    const rice = sum(txs, (tx) => rawTransactionTotals(tx).rice)
    const txIds = new Set(txs.map((tx) => tx.id))
    const approvedCorrections = db.corrections.filter((item) => item.tenantId === deposit.tenantId && item.status === 'disetujui' && txIds.has(item.transactionId))
    const correctionIds = new Set(approvedCorrections.map((item) => item.id))
    const adjustmentNet = (positiveCode, negativeCode, unit) => db.journalEntries
      .filter((entry) => entry.tenantId === deposit.tenantId && correctionIds.has(entry.reference) && (entry.unit || 'IDR') === unit && [positiveCode, negativeCode].includes(entry.code))
      .reduce((value, entry) => value + (entry.code === positiveCode ? 1 : -1) * Number(entry.debit || 0), 0)
    const effectiveMoney = sum(txs, (tx) => effectiveTotals(tx).money)
    const effectiveRice = sum(txs, (tx) => effectiveTotals(tx).rice)
    const moneyEntry = db.journalEntries.find((entry) => entry.tenantId === deposit.tenantId && entry.reference === deposit.id && entry.code === 'ZIS-IN' && (entry.unit || 'IDR') === 'IDR')
    const riceEntry = db.journalEntries.find((entry) => entry.tenantId === deposit.tenantId && entry.reference === deposit.id && entry.code === 'ZIS-RICE-IN' && entry.unit === 'kg')
    // Older builds could post the corrected effective total as the base receipt
    // and also post the correction delta. Normalize only when both the old base
    // and its separate adjustment journals prove that exact double count.
    if (moneyEntry && !amountMatches(total, effectiveMoney)
      && amountMatches(moneyEntry.debit, effectiveMoney) && amountMatches(moneyEntry.credit, effectiveMoney)
      && amountMatches(adjustmentNet('ADJ+', 'ADJ-', 'IDR'), effectiveMoney - total)) {
      moneyEntry.debit = total
      moneyEntry.credit = total
      moneyEntry.normalizedForCorrectionAt = timestamp()
      A.aud('KOREKSI_JURNAL_NORMALIZED', `Jurnal dasar uang setoran ${deposit.id} dinormalisasi dari nilai efektif lama ke nilai transaksi asal; delta koreksi tetap pada jurnal penyesuaian.`)
    }
    if (riceEntry && !amountMatches(rice, effectiveRice)
      && amountMatches(riceEntry.debit, effectiveRice) && amountMatches(riceEntry.credit, effectiveRice)
      && amountMatches(adjustmentNet('ADJ-RICE+', 'ADJ-RICE-', 'kg'), effectiveRice - rice)) {
      riceEntry.debit = rice
      riceEntry.credit = rice
      riceEntry.normalizedForCorrectionAt = timestamp()
      A.aud('KOREKSI_JURNAL_NORMALIZED', `Jurnal dasar beras setoran ${deposit.id} dinormalisasi dari nilai efektif lama ke nilai transaksi asal; delta koreksi tetap pada jurnal penyesuaian.`)
    }
    const hasMoneyEntry = Boolean(moneyEntry)
    const hasRiceEntry = Boolean(riceEntry)
    if (total > 0 && !hasMoneyEntry) addJournal({ code: 'ZIS-IN', description: 'Penerimaan ZIS uang dari setoran Amil', debit: total, credit: total, accountDebit: 'Kas/Bank', accountCredit: 'Dana Zakat', reference: deposit.id, unit: 'IDR', by: activeUser()?.id })
    if (rice > 0 && !hasRiceEntry) addJournal({ code: 'ZIS-RICE-IN', description: 'Penerimaan beras dari setoran Amil', debit: rice, credit: rice, accountDebit: 'Persediaan Beras', accountCredit: 'Dana Zakat - Beras', reference: deposit.id, unit: 'kg', by: activeUser()?.id })
    deposit.ledgerPostedAt ||= timestamp()
    deposit.ledgerBaseMoney = total
    deposit.ledgerBaseRice = rice
  }
  function addDistributionRecord(batch, mustahikId) {
    const alloc = db.allocations.find((x) => x.id === batch.allocationId && x.tenantId === currentTenantId())
    assertAllocationFundSupported(alloc)
    assertAllocationNotCorrectionHeld(alloc)
    if (alloc.status !== 'disetujui') throw new Error('Alokasi tidak lagi berstatus disetujui; penyaluran ditahan sampai keputusan Pengurus valid.')
    const mustahik = db.mustahiks.find((x) => x.id === mustahikId && x.tenantId === currentTenantId())
    if (!distributionAsnafAllowed(alloc.fundCategory, mustahik)) throw new Error(`Penyaluran ${alloc.fundCategory} hanya boleh diterima Mustahik sesuai ketentuan asnaf. Penerima ini tidak memenuhi syarat.`)
    const item = alloc?.items.find((x) => x.mustahikId === mustahikId)
    if (!item) throw new Error('Penerima tidak termasuk alokasi batch')
    if (db.distributions.some((x) => x.tenantId === currentTenantId() && x.allocationId === alloc.id && x.mustahikId === mustahikId)) throw new Error('Penerima ini sudah menerima bantuan')
    const explicitBreakdown = Array.isArray(item.categoryBreakdown) && item.categoryBreakdown.length
      ? item.categoryBreakdown.map((detail) => ({ ...detail }))
      : (item.category && item.type ? [{ category: item.category, type: item.type, value: item.value ?? item.amount ?? (item.type === 'uang' ? item.money : item.rice) }] : null)
    const dist = { id: newId('DS'), tenantId: currentTenantId(), periodId: alloc.periodId, allocationId: alloc.id, batchId: batch.id, mustahikId, fundCategory: alloc.fundCategory, distributionMode: 'internal', money: item.money, rice: item.rice, ...(explicitBreakdown ? { categoryBreakdown: explicitBreakdown } : {}), status: 'tersalurkan', deliveredAt: timestamp(), deliveredBy: activeUser().id, note: 'Konfirmasi QR Relawan' }
    db.distributions.push(dist)
    batch.completed = (batch.completed || 0) + 1
    if (batch.completed >= batch.itemIds.length) { batch.status = 'selesai'; batch.completedAt = timestamp() }
    if (item.money > 0) addJournal({ code: 'ZIS-OUT', description: 'Penyaluran dana zakat ke mustahik', debit: item.money, credit: item.money, accountDebit: 'Penyaluran Dana Zakat', accountCredit: 'Kas/Bank', reference: `${batch.id}:${mustahikId}`, unit: 'IDR', by: activeUser().id })
    if (item.rice > 0) addJournal({ code: 'ZIS-RICE-OUT', description: 'Penyaluran beras zakat ke mustahik', debit: item.rice, credit: item.rice, accountDebit: 'Dana Zakat - Beras', accountCredit: 'Persediaan Beras', reference: `${batch.id}:${mustahikId}`, unit: 'kg', by: activeUser().id })
    A.aud('DISTRIBUSI_QR', `Relawan ${A.displayName(activeUser())} mencatat penerimaan ${mustahikId} pada ${batch.name}`)
    enqueueSync('distribution.confirmed', { distributionId: dist.id })
  }

  function correctionPage() {
    const records = A.scoped('corrections').sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    const role = activeUser()?.role
    const pending = records.filter((x) => x.status === 'menunggu').length
    const approved = records.filter((x) => x.status === 'disetujui').length
    const rejected = records.filter((x) => x.status === 'ditolak').length
    const cancelled = records.filter((x) => x.status === 'dibatalkan').length
    const mappingRows = role === 'Bendahara' ? db.transactions.filter((tx) => tx.tenantId === currentTenantId() && db.corrections.some((item) => item.tenantId === tx.tenantId && item.transactionId === tx.id && item.status === 'disetujui') && (() => { const ledger = effectiveCategoryLedger(tx); return ledger.unmapped.length > 0 && ledger.integrityErrors.length === 0 })()) : []
    const mappingTable = mappingRows.length ? `<section class="card"><h3>Koreksi historis belum dipetakan ke kategori</h3><div class="alert danger">Transaksi ini tidak dihitung sebagai saldo sumber dana internal sampai Bendahara menyelesaikan pemetaan. Jangan menebak kategori dari total saja.</div>${A.table(['Transaksi','Nilai efektif','Koreksi lama belum dipetakan','Tindakan'], mappingRows.map((tx) => { const ledger = effectiveCategoryLedger(tx); return [esc(tx.serial || tx.id), `${money(effectiveTotals(tx).money)}<br>${kilos(effectiveTotals(tx).rice)}`, ledger.unmapped.length || ledger.integrityErrors.length, actionFor('Petakan kategori', 'correction-category-map-open', tx.id, 'sm danger')] }))}</section>` : ''
    return `${A.boxhead('Koreksi Transaksi Terkendali', 'Koreksi membawa rincian perubahan setiap kategori. Total uang/beras harus sama dengan penjumlahan kategori. Kategori yang berkurang dapat menahan alokasi yang sudah direncanakan sampai Bendahara dan Pengurus menyelesaikan tinjauan silang.')}<div class="cards">${A.stat('Menunggu keputusan', pending, 'Perlu ditinjau Bendahara')}${A.stat('Disetujui', approved, 'Delta total dan per kategori')}${A.stat('Ditolak', rejected, 'Tidak mengubah nominal')}${A.stat('Dibatalkan', cancelled, 'Ditarik sebelum keputusan')}${A.stat('Perlu pemetaan historis', mappingRows.length, 'Tidak masuk saldo alokasi')}</div><section class="card"><h3>Permintaan koreksi dan jejak keputusan</h3>${A.table(['Tanggal', 'Transaksi', 'Pemohon', 'Nilai lama → usulan', 'Nominal efektif sekarang', 'Dampak per kategori', 'Alasan', 'Status', 'Aksi'], records.map((x) => {
      const tx = db.transactions.find((item) => item.id === x.transactionId && item.tenantId === x.tenantId)
      const effective = tx ? effectiveTotals(tx) : { money: x.oldMoney, rice: x.oldRice }
      const canReview = role === 'Bendahara' && x.status === 'menunggu'
      const canCancel = ['Amil', 'Operator'].includes(role) && x.status === 'menunggu' && x.requestedBy === activeUser()?.id
      const categorySummary = Array.isArray(x.categoryDeltas)
        ? x.categoryDeltas.filter((line) => Math.abs(Number(line.delta || 0)) > 0.001).map((line) => {
          const value = line.type === 'beras' ? kilos(Math.abs(line.delta)) : money(Math.abs(line.delta))
          return `${esc(line.category)} · ${line.type === 'beras' ? 'Beras' : 'Uang'} ${Number(line.delta) > 0 ? '+' : '−'}${value}`
        }).join('<br>') || 'Tidak ada delta kategori'
        : Array.isArray(x.categoryTargets)
          ? x.categoryTargets.filter((line) => Number(line.value || 0) > 0.001).map((line) => `${esc(line.category)} · ${line.type === 'beras' ? kilos(line.value) : money(line.value)}`).join('<br>') || 'Target kategori 0'
          : '<span class="tag danger">Total saja · perlu pemetaan</span>'
      const controls = canReview ? actionFor('Tinjau', 'correction-review-open', x.id, 'sm primary')
        : canCancel ? actionFor('Batalkan pengajuan', 'correction-cancel-open', x.id, 'sm danger')
          : '—'
      return [esc(new Date(x.createdAt).toLocaleString('id-ID')), esc(tx?.serial || x.transactionId), A.identityPeekUser(x.requestedBy), `${money(x.oldMoney)} → ${money(x.newMoney)}<br>${kilos(x.oldRice)} → ${kilos(x.newRice)}`, `${money(effective.money)}<br>${kilos(effective.rice)}`, categorySummary, esc(x.reason), statusPill(x.status, 'correction'), controls]
    }))}</section>${mappingTable}<div class="alert light">Transaksi sumber dan bukti penyaluran yang sudah terjadi tidak ditimpa. Koreksi yang mengurangi kategori menahan alokasi pada kategori tersebut. Pelepasan penahanan memerlukan verifikasi Bendahara, persetujuan Pengurus, dan saldo kategori yang mencukupi.</div>`
  }
  function supportPage() {
    const role = activeUser()?.role || 'Admin'
    const supportStatusLabels = {
      baru: 'Baru', diproses: 'Sedang ditangani', menunggu_tenant: 'Menunggu jawaban Lembaga',
      menunggu_admin: 'Menunggu Admin SiZisNur', selesai: 'Selesai',
    }
    const supportStatusClass = (status) => ({
      baru: 'warning', diproses: 'info', menunggu_tenant: 'warning',
      menunggu_admin: 'danger', selesai: 'success',
    }[status] || 'light')
    const displaySupportDate = (value) => value
      ? new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
      : '—'
    const currentSupportTickets = typeof A.scoped === 'function'
      ? A.scoped('supportTickets').filter((ticket) => role === 'Admin' || ticket.userId === activeUser()?.id)
      : []
    const orderedSupportTickets = currentSupportTickets.slice().sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
    const supportTicketCards = orderedSupportTickets.length
      ? orderedSupportTickets.map((ticket) => {
        const messages = Array.isArray(ticket.messages) && ticket.messages.length
          ? ticket.messages
          : [{ senderName: ticket.createdByName || 'Pelapor', senderRole: ticket.role || 'Pengguna lembaga', senderScope: 'tenant', body: ticket.description || '', createdAt: ticket.createdAt }]
        const thread = messages.map((message) => { const sender = message.senderScope === 'tenant' ? db.users.find((item) => item.id === message.senderId && item.tenantId === ticket.tenantId) : null; const senderName = sender ? A.displayName(sender) : (message.senderName || 'Pengguna'); return `<article class="ticket-message ${message.senderScope === 'platform' ? 'is-platform' : 'is-tenant'}">
          <div class="ticket-message-head"><b>${esc(senderName)}</b><span>${esc(message.senderRole || (message.senderScope === 'platform' ? 'Admin SiZisNur' : 'Lembaga'))} · ${esc(displaySupportDate(message.createdAt))}</span></div>
          <p>${esc(message.body || '').replace(/\n/g, '<br>')}</p>
        </article>` }).join('')
        const status = ticket.status || 'baru'
        return `<article class="card support-ticket-card">
          <div class="card-top"><div><span class="ticket-id">${esc(ticket.id)}</span><h3>${esc(ticket.subject || 'Tiket bantuan')}</h3></div><span class="tag ${supportStatusClass(status)}">${esc(supportStatusLabels[status] || status)}</span></div>
          <div class="ticket-summary"><span>${esc(ticket.kind || 'help')} · Prioritas ${esc(ticket.priority || 'normal')}</span><span>Dibuat ${esc(displaySupportDate(ticket.createdAt))}</span></div>
          <div class="ticket-thread">${thread}</div>
          <form data-v5-form="support-reply" data-id="${esc(ticket.id)}">
            ${A.textarea('Balasan / informasi tambahan', 'message', '')}
            ${formButton(status === 'selesai' ? 'Balas dan buka kembali tiket' : 'Kirim balasan')}
          </form>
        </article>`
      }).join('')
      : '<div class="empty">Belum ada tiket dukungan yang dapat ditampilkan. Tiket yang Anda buat akan muncul di sini bersama balasan Admin SiZisNur.</div>'
    const guides = {
      Admin: {
        intro: 'Anda bertugas menyiapkan lembaga, akun petugas, periode, parameter perhitungan, dan kelayakan Mustahik. Transaksi yang sudah disahkan Amil tidak boleh diedit atau dihapus langsung.',
        ready: ['Pastikan lembaga yang tampil di bagian atas sudah benar', 'Siapkan keputusan pengurus tentang tarif dan periode yang akan dipakai', 'Gunakan data sintetis pada prototype dan jangan memasukkan NIK asli warga'],
        flow: ['Periksa profil lembaga', 'Buat akun dan tetapkan role', 'Siapkan periode dan parameter', 'Input serta verifikasi Mustahik', 'Pantau ringkasan dan audit'],
        modules: [
          { menu: 'Data Muzakki · Kartu Digital', goal: 'Memeriksa identitas Muzakki lembaga aktif, menerbitkan kartu QR, dan menyiapkan simulasi pengiriman kartu.', steps: ['Buka Data Muzakki. Pastikan nama lembaga pada bagian atas aplikasi adalah lembaga yang akan menerbitkan kartu.', 'Cari warga melalui nama, nomor HP, email, ID person, atau kode kartu. Periksa kecocokan sebelum membuat data baru.', 'Untuk data yang sudah terdaftar, tekan Kartu QR. Admin dapat meninjau kartu yang aktif dan menyiapkan unduhan PNG atau Cetak / Simpan PDF.', 'Bila kartu belum ada pada data legacy, gunakan tindakan penerbitan kartu yang tersedia. Kartu memiliki kode dan QR yang mengikat satu person pada satu tenant.', 'Saat pendaftaran baru melalui konter, Portal Publik setelah satu kanal verifikasi pilihan, atau Muzakki mandiri bergabung ke lembaga, kartu dibuat otomatis. Simulasi pesan ditampilkan untuk kanal kontak yang tersedia; tanpa kontak, kartu tetap terbit tanpa tujuan pengiriman.', 'Periksa simulasi kanal WhatsApp dan email yang memiliki kontak tujuan. Pesan berisi pratinjau kartu dan QR; tombol PNG mengunduh gambar, sedangkan PDF menggunakan dialog cetak browser.'], preview: [['Lingkup', 'Lembaga aktif saja'], ['Pencarian', 'Nama · HP · Email · ID · Kode kartu'], ['Kartu', 'QR · PNG · Cetak / Simpan PDF'], ['Pesan', 'Simulasi WhatsApp dan email'], ['Status', 'Prototype · tidak mengirim eksternal']], result: 'Admin dapat memastikan setiap identitas pada lembaga aktif memiliki kartu QR yang tepat dan tersedia untuk disimpan atau dicetak.', caution: 'Kontak HP/email yang diisi harus unik di dalam satu lembaga. Jangan menyamakan akun global dengan kartu lembaga. Pengiriman pesan eksternal belum tersedia; QR lokal bukan bukti keamanan produksi.' },
          { menu: 'Ringkasan', goal: 'Melihat kondisi umum lembaga sebelum memulai pekerjaan.', steps: ['Setelah masuk, halaman Ringkasan tampil sebagai halaman awal. Perhatikan nama lembaga dan periode yang tertulis di bagian atas agar tidak bekerja pada lembaga yang keliru.', 'Baca empat kartu angka. Uang dan beras ditampilkan terpisah. Angka penerimaan belum tentu sama dengan kas yang sudah selesai direkonsiliasi.', 'Pada bagian grafik, gunakan pilihan kategori untuk menyaring penerimaan. Pilih Semua kategori bila ingin melihat seluruh kategori zakat.', 'Gunakan bagian alur operasional untuk memahami posisi proses. Untuk pekerjaan Admin, lanjutkan ke menu yang sesuai di sidebar.'], preview: [['Lembaga', 'Masjid An-Nur'], ['Periode', 'Periode aktif atau belum dibuka'], ['Kartu ringkasan', 'Uang · Beras · Verifikasi · Distribusi'], ['Filter grafik', 'Semua kategori'], ['Tombol berikutnya', 'Buka menu Mustahik']], result: 'Anda mengetahui periode yang aktif, jumlah penerimaan yang tercatat, dan bagian pekerjaan yang masih menunggu role lain.', caution: 'Jangan menyamakan angka transaksi tercatat dengan uang yang sudah diterima Bendahara. Status setiap proses perlu diperiksa pada menu masing-masing.' },
          { menu: 'Profil Lembaga', goal: 'Memastikan identitas dan informasi publik lembaga aktif sudah benar sebelum layanan digunakan.', steps: ['Buka Profil Lembaga pada kelompok menu Manajemen & Sistem.', 'Pada bagian Identitas lembaga, periksa Nama lembaga dan Daerah.', 'Lengkapi kontak, alamat, serta URL logo lembaga. URL logo menggunakan tautan gambar http:// atau https:// karena prototype belum menyediakan backend upload.', 'Periksa ulang ejaan nama dan logo. Logo lembaga menjadi identitas utama; mark SiZisNur tampil sebagai watermark samar pada area dokumen dan di tengah QR.', 'Tekan Simpan identitas, logo, lokasi & galeri. Kosongkan URL logo dan simpan untuk menghapus logo lembaga.'], preview: [['Nama lembaga', 'Masjid An-Nur'], ['Logo lembaga', 'URL gambar dari sumber yang Anda kelola'], ['Identitas aplikasi', 'Logo lembaga + watermark SiZisNur'], ['Cakupan', 'Lembaga aktif saja'], ['Tombol', 'Simpan identitas, logo, lokasi & galeri']], result: 'Nama dan logo lembaga tampil konsisten pada halaman dan dokumen yang berasal dari lembaga tersebut.', caution: 'Gunakan URL gambar yang stabil dan dapat diakses publik. Logo eksternal mungkin tidak ikut ke unduhan PNG apabila server gambar tidak mengizinkan pemuatan lintas origin.' },
          { menu: 'Akun & Peran', goal: 'Membuat akun panitia dan memberikan akses sesuai pekerjaan masing-masing.', steps: ['Buka Akun & Peran, lalu tekan Tambah pengguna.', 'Isi Nama lengkap dan Alamat email. Gunakan alamat yang benar agar akun mudah dikenali.', 'Pilih satu role yang sesuai. Admin mengelola sistem, Operator menginput transaksi, Amil memverifikasi pembayaran, Bendahara mengelola kas, Relawan menjalankan distribusi, dan Pengurus melakukan pengawasan serta persetujuan.', 'Tekan Simpan. Periksa nama, email, role, dan status akun pada daftar pengguna.', 'Untuk menonaktifkan akses akun yang tidak lagi bertugas, gunakan tombol Nonaktifkan pada baris pengguna tersebut. Jangan menonaktifkan akun sendiri.'], preview: [['Nama lengkap', 'Nama petugas'], ['Alamat email', 'petugas@contoh.id'], ['Password awal', 'Minimal 8 karakter; dibagikan Admin secara aman'], ['Peran', 'Pilih role Panitia (bukan Muzakki)'], ['Status', 'Aktif / Nonaktif'], ['Tombol', 'Tambah pengguna · Edit · Nonaktifkan']], result: 'Setiap panitia memiliki role yang sesuai dan menu yang tampil akan mengikuti role tersebut.', caution: 'Password pada prototype di-hash dengan PBKDF2 pada browser, tetapi akun tetap tersimpan di localStorage dan tidak dilindungi server. Jangan gunakan password penting atau data pribadi asli.' },
          { menu: 'Periode Zakat', goal: 'Membuka periode kerja baru dan mengarsipkan periode yang sudah selesai.', steps: ['Buka Periode Zakat pada sidebar.', 'Tekan Buat periode baru, tulis nama periode secara jelas, lalu pilih apakah periode berada di dalam bulan Ramadhan atau di luar Ramadhan. Pilihan ini wajib dan menentukan ketersediaan Zakat Fitrah serta aturan penerima.', 'Simpan periode. Periode baru akan berstatus Draf dan belum dipakai untuk transaksi; label Ramadhan muncul bila klasifikasi tersebut dipilih.', 'Pada baris periode yang benar, tekan Aktifkan. Pastikan hanya periode yang dimaksud yang berstatus Aktif.', 'Setelah seluruh penerimaan, rekonsiliasi, dan penyaluran selesai, gunakan Tutup & arsipkan untuk menutup periode. Baca pesan sistem sebelum melanjutkan.'], preview: [['Nama periode', 'Ramadhan 1448 H / 2027 M'], ['Klasifikasi', 'Di dalam bulan Ramadhan'], ['Status awal', 'Draf'], ['Label', 'Ramadhan'], ['Aksi pada draf', 'Aktifkan'], ['Aksi periode aktif', 'Tutup & arsipkan'], ['Aturan', 'Satu periode aktif per lembaga']], result: 'Periode yang benar tampil sebagai Aktif; label dan aturan kategori dana mengikuti klasifikasi periode tersebut.', caution: 'Pastikan klasifikasi Ramadhan benar sebelum mengaktifkan periode. Jangan menutup periode ketika masih ada serah terima kas yang belum diverifikasi atau rencana alokasi yang menunggu keputusan. Sistem akan menolak penutupan tersebut.' },
          { menu: 'Pelacakan Shift Amil', goal: 'Meninjau aktivitas pelayanan Amil dari shift yang tercatat otomatis, tanpa membuat jadwal manual.', steps: ['Buka Pelacakan Shift Amil pada kelompok Manajemen & Sistem.', 'Periksa waktu mulai, waktu selesai, durasi, status, jumlah transaksi, total uang, dan total beras per shift.', 'Gunakan filter Amil, rentang tanggal, dan status untuk mempersempit riwayat. Urutkan berdasarkan waktu, durasi, atau jumlah/total transaksi.', 'Buka Detail transaksi untuk memeriksa transaksi yang terhubung ke shift terpilih.', 'Gunakan Unduh CSV atau Unduh XLSX untuk menyimpan laporan sesuai filter aktif.'], preview: [['Cakupan', 'Seluruh Amil pada lembaga aktif'], ['Filter', 'Amil · Tanggal · Status'], ['Pengurutan', 'Waktu · Durasi · Jumlah · Total'], ['Ekspor', 'CSV dan XLSX'], ['Input manual', 'Tidak tersedia']], result: 'Admin dapat melacak aktivitas pelayanan setiap Amil dan mengunduh laporan shift.', caution: 'Shift dibuat melalui tombol Mulai Shift pada akun Amil. Data transaksi terhubung ketika Amil mengesahkan pembayaran; penutupan berlangsung saat Amil menutup shift, logout, berganti akun, atau meninggalkan halaman.' },
          { menu: 'Tarif & Rumus', goal: 'Meninjau, mengubah, dan menerapkan tarif serta parameter melalui versi kebijakan yang terdokumentasi.', steps: ['Buka Tarif & Konfigurasi Perhitungan. Seluruh input pada tampilan awal bersifat read-only; gunakan tombol Riwayat di kanan atas untuk melihat versi yang pernah digunakan beserta detailnya.', 'Tekan Ubah untuk membuka input. Perubahan pada formulir masih berupa rancangan dan belum digunakan kalkulator.', 'Periksa tarif fitrah/fidyah/kafarat, nisab dan harga emas, nisab profesi, kadar zakat, pembulatan, bobot asnaf, dan ambang skor. Perbarui Sumber/keputusan aturan serta cantumkan SK wilayah terbaru yang menjadi dasar kebijakan.', 'Tekan Simpan tarif dan parameter lembaga. Baca modal yang membandingkan nilai saat ini dengan nilai yang akan diterapkan; pilih Kembali mengubah untuk membatalkan penerapan atau Konfirmasi & terapkan tarif untuk membuat versi baru.', 'Untuk menggunakan kembali versi sebelumnya, buka Riwayat → Lihat detail → Replikasi versi ini. Nilai lama hanya dimuat sebagai rancangan; wajib perbarui Sumber/keputusan aturan dan SK wilayah terbaru sebelum penyimpanan dan konfirmasi. Replikasi membuat versi baru, bukan menimpa riwayat lama.'], preview: [['Tampilan awal', 'Read-only'], ['Aksi edit', 'Ubah'], ['Simpan', 'Simpan tarif dan parameter lembaga'], ['Konfirmasi', 'Ringkasan perubahan sebelum penerapan'], ['Riwayat', 'Detail versi dan replikasi sebagai kebijakan baru']], result: 'Versi kebijakan terbaru menjadi acuan perhitungan berikutnya pada lembaga aktif. Versi sebelumnya dan transaksi historis tetap dipertahankan.', caution: 'Perubahan tarif tidak menghitung ulang transaksi, setoran, persetujuan alokasi, atau laporan historis. Nilai aturan tetap harus disahkan lembaga dan pembimbing agama; prototype ini belum menjadi penetapan hukum atau ketentuan syariah.' },
          { menu: 'Mustahik & Kelayakan', goal: 'Mencatat calon penerima, mengisi hasil survei, meninjau skor, lalu memverifikasi data yang layak.', steps: ['Buka Mustahik & Kelayakan dan tekan Tambah survei mustahik.', 'Isi identitas calon penerima dan pilih wilayah dari kolom H. Status domisili, RW, dan RT akan mengikuti pilihan H secara otomatis. Gunakan data sintetis saat demonstrasi.', 'Lengkapi faktor survei yang tersedia, antara lain pekerjaan, kisaran penghasilan, jumlah tanggungan, tempat tinggal, status pernikahan, dan Jalur Asnaf lain bila sesuai (Mualaf, Ibnu Sabil, Fisabilillah, Gharimin, Riqab, atau Amil). Jika nominal penghasilan tambahan diisi, pastikan berada di dalam rentang kategori L.', 'Baca kotak Skor sementara. Fakir/Miskin hasil skor selalu menjadi prioritas; jalur Q baru digunakan bila jalur F/M menghasilkan Cukup Layak.', 'Simpan hasil survei. Kembali ke daftar dan tekan Detail untuk meninjau data dalam tampilan baca-saja. Tekan Verifikasi hanya setelah data dan kelayakan diperiksa.', 'Untuk memperbaiki data, buka Detail → Edit survei, baca konfirmasi mode edit, lalu lanjutkan. Setelah meninjau perubahan, konfirmasi kembali saat menyimpan. Setelah status terverifikasi, lakukan perubahan sesuai prosedur koreksi data yang disetujui lembaga.'], preview: [['Identitas', 'Nama · Alamat · Wilayah H'], ['Faktor survei', 'Wilayah · Penghasilan · Tanggungan'], ['Klasifikasi', 'Fakir · Miskin · Asnaf lain'], ['Skor sementara', 'Ditampilkan sebelum simpan'], ['Tombol', 'Detail · Edit survei · Verifikasi']], result: 'Data calon penerima tampil dalam daftar dan detailnya dapat diperiksa tanpa mengubah data sebelum pengguna masuk ke mode edit dan mengonfirmasi penyimpanan.', caution: 'Hasil skor prototype mengikuti formula acuan workbook dengan aturan prioritas final yang ditetapkan stakeholder. Periksa menu Acuan Workbook 1447H dan minta validasi stakeholder sebelum memakai klasifikasi untuk penyaluran nyata.' },
          { menu: 'Notifikasi', goal: 'Melihat dan mengelola contoh antrean pesan yang berkaitan dengan layanan.', steps: ['Buka Notifikasi untuk melihat daftar notifikasi demo.', 'Periksa siapa penerima, saluran, subjek, dan status notifikasi.', 'Saat membuat antrean, pastikan persetujuan komunikasi penerima sudah ada dan pilih saluran yang sesuai.', 'Simpan antrean dan periksa statusnya. Status Simulasi berarti pesan belum benar-benar dikirim ke email atau WhatsApp.'], preview: [['Penerima', 'Muzakki terdaftar'], ['Saluran', 'Email / WhatsApp simulasi'], ['Persetujuan', 'Harus disetujui'], ['Status', 'Simulasi'], ['Catatan', 'Belum ada pengiriman eksternal']], result: 'Riwayat antrean pesan terlihat untuk kebutuhan evaluasi.', caution: 'Jangan menjanjikan pesan sudah diterima oleh Muzakki. Pengiriman email dan WhatsApp memerlukan API dan konfigurasi produksi yang belum tersedia.' },
          { menu: 'Audit & Arsip', goal: 'Memeriksa aktivitas pengguna dan konsistensi rantai audit pada data lokal.', steps: ['Buka Audit & Arsip setelah melakukan aktivitas yang ingin diperiksa.', 'Baca waktu, pengguna, jenis aktivitas, detail, dan nilai hash pada tabel log.', 'Periksa kartu Status pemeriksaan. Status Konsisten menunjukkan hash chain demo cocok dengan data log yang sedang dibaca.', 'Jika status menunjukkan Perlu audit, catat jumlah entri bermasalah dan jangan menghapus atau mengedit data secara manual.', 'Gunakan hasil pemeriksaan sebagai bahan evaluasi. Simpan arsip data melalui prosedur backup project bila diperlukan.'], preview: [['Status pemeriksaan', 'Konsisten / Perlu audit'], ['Log aktivitas', 'Waktu · Pengguna · Jenis · Detail'], ['Hash', 'SHA-256 berantai'], ['Antrean sinkronisasi', 'Jumlah event lokal'], ['Aksi', 'Periksa log dan eskalasi anomali']], result: 'Admin dapat menelusuri aktivitas yang dicatat dan mengenali perubahan data lokal yang tidak konsisten.', caution: 'Hash chain di browser bukan audit immutable dan tidak membuktikan identitas penanda tangan. Jangan menganggapnya sebagai pengganti audit server.' },
          { menu: 'Evaluasi Prototype', goal: 'Membaca keputusan yang masih menunggu validasi sebelum sistem dipakai secara resmi.', steps: ['Buka Evaluasi Prototype.', 'Baca setiap topik, status keputusan, dan alasan mengapa topik tersebut belum final.', 'Catat hal yang perlu dibawa ke rapat stakeholder, pembimbing agama, Bendahara, atau pihak terkait lainnya.', 'Jangan mengubah alur operasional berdasarkan asumsi pribadi sebelum keputusan dicatat.'], preview: [['Topik', 'Aturan bisnis yang belum final'], ['Status', 'Perlu keputusan stakeholder'], ['Tindak lanjut', 'Diskusi dan validasi'], ['Hasil', 'Keputusan terdokumentasi']], result: 'Tim memahami fitur yang sudah dapat diuji dan keputusan yang masih harus disepakati.' }
        ],
        faqs: [['Mengapa menu tertentu tidak terlihat?', 'Menu mengikuti role akun. Periksa role pada bagian kanan atas dan minta Admin memperbaiki penetapan role bila memang keliru.'], ['Mengapa periode tidak bisa ditutup?', 'Masih mungkin ada serah terima kas yang belum selesai atau alokasi yang belum diputuskan. Selesaikan proses tertunda terlebih dahulu.'], ['Bolehkah Admin mengubah transaksi yang sudah diverifikasi?', 'Tidak. Admin tidak memiliki hak edit atau hapus transaksi terverifikasi. Kesalahan harus melalui permintaan koreksi dan diketahui Bendahara.']]
      },
      Muzakki: {
        intro: 'Dashboard Muzakki hanya menampilkan zakat milik akun Anda: status periode aktif, jenis dan media zakat yang tercatat, status verifikasi Bendahara, serta riwayat lintas periode. Data agregat penerimaan dan distribusi hanya tersedia untuk panitia zakat.',
        ready: ['Siapkan nama lengkap, alamat lengkap, dan minimal satu kontak aktif (email atau nomor WhatsApp) untuk membuat akun; kontak kedua bersifat opsional', 'Pastikan setiap kontak yang diisi memiliki format valid; jika email dan WhatsApp tersedia, pilih satu kanal verifikasi saja', 'Setelah login, pilih lembaga aktif dari menu Layanan Mandiri serta siapkan informasi domisili dan RW/RT'],
        flow: ['Daftar akun mandiri dengan nama, alamat, dan minimal satu kontak aktif (email atau nomor WhatsApp); bila keduanya diisi, pilih satu kanal untuk diverifikasi', 'Setelah login, hubungkan akun ke lembaga dari menu Layanan Mandiri', 'Lengkapi domisili dan data keluarga pada lembaga yang dipilih', 'Periksa status zakat pribadi pada periode aktif', 'Pantau pengesahan Amil, rekonsiliasi Bendahara, dan riwayat zakat', 'Buat rencana zakat setelah lembaga membuka periode'],
        modules: [
          { menu: 'Dashboard Zakat Saya', goal: 'Memeriksa pencatatan zakat pribadi dan status verifikasi tanpa melihat angka agregat panitia.', steps: ['Setelah daftar, bila belum ada lembaga yang terhubung, dashboard menampilkan status Belum terhubung dan ringkasan empat data akun.', 'Tekan Pilih lembaga untuk mendaftar ke lembaga aktif. Setelah berhasil, dashboard pribadi menampilkan nama dan lembaga yang sedang dipilih.', 'Periksa kartu Status zakat periode ini, Total uang tercatat, Total beras tercatat, dan Jiwa / unit dibayarkan.', 'Pada bagian Rincian zakat atas nama Anda, periksa apakah status verifikasi Bendahara sudah tertera sebagai Sudah terverifikasi atau Belum terverifikasi.', 'Baca tabel Jenis zakat yang tercatat periode ini untuk melihat kategori, media uang/beras, nilai, status, serta bukti transaksi.', 'Buka Riwayat zakat sebelumnya untuk meninjau pembayaran dari periode atau lembaga lain yang terhubung ke akun Anda.'], preview: [['Nama akun', 'Muzakki pribadi'], ['Status periode', 'Menunggu Amil / Menunggu Bendahara / Terverifikasi'], ['Rincian', 'Jenis zakat · Uang · Beras'], ['Riwayat', 'Periode sebelumnya']], result: 'Anda dapat memastikan transaksi pribadi mana yang tercatat, sudah disahkan Amil, dan benar-benar telah lulus rekonsiliasi Bendahara.', caution: 'Status Paid hanya berarti disahkan Amil. Status Terverifikasi Bendahara baru tampil jika transaksi tercantum pada berita acara setoran yang sudah lulus rekonsiliasi kas dan rekening.' },
          { menu: 'Layanan Mandiri · Lembaga', goal: 'Menghubungkan satu akun ke beberapa lembaga tanpa mencampur transaksi antar lembaga.', steps: ['Buka menu Layanan Mandiri. Akun yang baru dibuat dan belum terhubung akan menampilkan tombol Pilih lembaga.', 'Pada akun yang sudah memiliki membership, lihat daftar lembaga yang terhubung dan gunakan dropdown untuk berpindah lembaga aktif.', 'Untuk mendaftar ke lembaga lain, tekan Gabung lembaga lain.', 'Pilih lembaga aktif, tentukan status Warga daerah atau Non-daerah, lalu pilih RW dan RT dari master bila menjadi warga daerah. Alamat akun akan terisi awal dan dapat disesuaikan untuk lembaga tersebut. Centang persetujuan penggunaan data sebelum menghubungkan akun.', 'Tekan Daftar dan hubungkan lembaga. Setelah berhasil, data Muzakki dan kartu digital dibuat untuk lembaga tersebut.'], preview: [['Lembaga yang terhubung', 'Masjid An-Nur · Lembaga lainnya'], ['Status domisili', 'Warga daerah / Non-daerah'], ['RW / RT', 'Pilihan dari master lembaga'], ['Alamat lengkap', 'Alamat sesuai lembaga'], ['Tombol', 'Hubungkan lembaga']], result: 'Lembaga baru tampil dalam daftar dan dapat dipilih sebagai lembaga aktif.', caution: 'Setiap lembaga mempunyai keanggotaan, periode, dan QR transaksi sendiri. Amil suatu lembaga hanya dapat memverifikasi transaksi milik lembaga tersebut.' },
          { menu: 'Layanan Mandiri · Kartu Muzakki', goal: 'Melihat, mengunduh, dan menggunakan kartu QR khusus lembaga yang telah Anda ikuti.', steps: ['Pastikan akun Anda sudah terhubung ke lembaga melalui menu Layanan Mandiri. Akun global yang belum bergabung belum memiliki kartu lembaga.', 'Pada halaman Layanan Mandiri, buka bagian Kartu Muzakki untuk lembaga yang sedang aktif.', 'Periksa nama lembaga, nama Muzakki, kode kartu, dan QR. Kartu hanya berlaku pada lembaga yang menerbitkannya.', 'Tekan Unduh kartu PNG untuk menyimpan kartu sebagai gambar. Gunakan Cetak / Simpan PDF untuk menyimpan kartu melalui dialog cetak browser.', 'Saat mengisi Formulir Publik lembaga yang sama, scan QR kartu atau tempel token QR. Nama dan kontak harus sesuai; verifikasi satu kanal pilihan tetap wajib. Email memakai pop-up OTP enam digit; WhatsApp memakai Reverse OTP yang dikirim pengguna melalui chat setelah kode tampil pada halaman verifikasi.', 'Untuk lembaga lain, lakukan Gabung lembaga lain. Keanggotaan itu akan memiliki kartu dan QR tersendiri.'], preview: [['Prasyarat', 'Membership lembaga aktif'], ['Identitas', 'Nama · Kode · QR'], ['Unduhan', 'PNG · Cetak / Simpan PDF'], ['Batas berlaku', 'Satu kartu untuk satu lembaga'], ['Penggunaan publik', 'Scan QR lalu verifikasi satu kanal']], result: 'Anda mempunyai kartu digital yang dapat disimpan dan ditunjukkan kepada petugas lembaga penerbit.', caution: 'Kartu bukan bukti pembayaran dan tidak berlaku lintas lembaga. Jika nama atau kontak berubah, minta Admin lembaga meninjau data agar kartu tidak dipakai orang lain.' },
          { menu: 'Layanan Mandiri · Profil dan Wilayah Alamat', goal: 'Memastikan identitas, kontak, Daerah, RT, dan alamat tidak salah.', steps: ['Buka menu Layanan Mandiri. Pada bagian Profil dan wilayah alamat, isi atau periksa Nama lengkap.', 'Periksa Nomor WhatsApp dan Email. Minimal satu kontak perlu tersedia agar lembaga dapat mengenali akun Anda. Nomor yang diverifikasi harus terdaftar di WhatsApp.', 'Pilih Warga daerah atau Non-daerah. Bila warga daerah, pilih RW dan RT yang sesuai dari master wilayah lembaga. Bila Non-daerah, pilihan RW dan RT tidak diperlukan.', 'Isi Alamat lengkap dengan jelas, misalnya nama jalan, nomor rumah, blok, atau patokan yang membantu petugas.', 'Centang persetujuan penggunaan data, lalu tekan Simpan profil.'], preview: [['Nama lengkap', 'Nama sesuai identitas'], ['Nomor WhatsApp / Email', 'Minimal satu kontak; verifikasi via WhatsApp atau email'], ['Status domisili', 'Warga daerah / Non-daerah'], ['RW / RT', 'Dipilih dari master wilayah lembaga'], ['Tombol', 'Simpan profil']], result: 'Profil lembaga aktif tersimpan dan informasi wilayah bisa digunakan untuk rekap Muzakki.' },
          { menu: 'Layanan Mandiri · Data Keluarga Tanggungan', goal: 'Menyimpan nama orang yang menjadi tanggungan agar jumlah jiwa mudah digunakan kembali.', steps: ['Buka menu Layanan Mandiri, lalu cari bagian Data keluarga tanggungan.', 'Masukkan nama setiap anggota keluarga pada satu baris. Isi hubungan seperti Kepala keluarga, Pasangan, atau Anak.', 'Tekan Tambah anggota bila perlu menambahkan baris baru.', 'Bila ada baris yang salah, tekan Hapus pada baris tersebut.', 'Setelah daftar lengkap, tekan Simpan data keluarga. Periksa kembali jumlah anggota yang tampil pada ringkasan.', 'Data keluarga pada menu ini menjadi sumber akun mandiri dan dicerminkan ke person pada seluruh lembaga yang sudah terhubung. Jumlahnya menjadi nilai awal jiwa Fitrah pada rencana transaksi mandiri.'], preview: [['Baris anggota', 'Nama anggota keluarga'], ['Hubungan', 'Kepala keluarga / Pasangan / Anak'], ['Tombol tambah', 'Tambah anggota'], ['Tombol simpan', 'Simpan data keluarga']], result: 'Jumlah anggota keluarga tersimpan dan menjadi nilai awal jumlah jiwa pada perhitungan fitrah.', caution: 'Registrasi akun Muzakki global tidak meminta data keluarga lagi. Kelola keluarga hanya dari menu ini. Periksa data sebelum membuat transaksi; satu transaksi aktif pada lembaga dan periode membatasi pembuatan transaksi berikutnya.' },
          { menu: 'Layanan Mandiri · Kalkulator Zakat', goal: 'Menghitung perkiraan kewajiban sebelum menyimpan rencana transaksi.', steps: ['Buka menu Layanan Mandiri. Pada bagian Kalkulator zakat, pilih jenis perhitungan seperti Zakat fitrah, Zakat maal, Fidyah, Kafarat, atau Infak / sedekah.', 'Pilih media perhitungan Uang atau Beras sesuai ketentuan lembaga.', 'Isi Jumlah jiwa atau hari. Untuk zakat maal, isi Nilai harta. Harga emas dipakai sebagai parameter perhitungan yang ditampilkan.', 'Tekan Hitung estimasi dan baca hasil yang muncul di kotak hasil.', 'Bila ragu dengan tarif atau hasil, tanyakan kepada Amil atau pengelola lembaga sebelum membuat transaksi.'], preview: [['Jenis perhitungan', 'Zakat fitrah / maal / lainnya'], ['Media', 'Uang (Rp) atau Beras (kg)'], ['Jumlah', 'Jiwa / hari'], ['Hasil', 'Estimasi kalkulator'], ['Tombol', 'Hitung estimasi']], result: 'Estimasi nominal atau kilogram tampil untuk membantu Anda menyiapkan pembayaran.', caution: 'Kalkulator adalah alat bantu berdasarkan parameter lembaga. Hasilnya bukan fatwa dan tidak menggantikan konsultasi apabila jenis kewajiban atau dasar perhitungannya belum jelas.' },
          { menu: 'Rencana Bayar Zakat', goal: 'Menyimpan rencana pembayaran mandiri agar Amil dapat memeriksanya melalui QR.', steps: ['Pastikan lembaga yang dipilih benar dan periode zakat sedang aktif.', 'Buka menu Rencana Bayar Zakat pada sidebar, lalu tekan Mulai rencana bayar zakat.', 'Isi rincian yang diperlukan. Maksimal ada tujuh kombinasi unik: Zakat Fitrah uang, Zakat Fitrah beras, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Setiap kombinasi hanya satu kali; Fitrah boleh muncul dua kali hanya jika medianya berbeda. Pilihan yang sudah dipakai tidak dapat dipilih ulang. Gunakan Tambah rincian untuk pilihan yang tersisa dan Hapus baris bila ingin mengganti pilihan.', 'Untuk Fitrah, jumlah jiwa uang dan beras disinkronkan dengan seluruh tanggungan keluarga. Pastikan total rincian media tidak melampaui jumlah tanggungan.', 'Periksa nilai kewajiban dan nominal pembayaran setiap baris. Kewajiban positif tidak boleh dibayar kurang. Pembayaran lebih dari Fitrah, Maal, Profesi, Fidyah, atau Kafarat hanya dapat dilanjutkan dengan mengalihkan selisih menjadi Infak/Sedekah pada media yang sama melalui persetujuan/konfirmasi. Kewajiban nol tidak dipaksa memiliki minimum.', 'Pilih saluran notifikasi yang diinginkan. Pilihan email dan WhatsApp pada prototype masih berupa simulasi.', 'Baca catatan transaksi. Centang pernyataan bahwa status transaksi masih Pending sampai diperiksa Amil.', 'Tekan Konfirmasi Zakat untuk memproses transaksi dan menerbitkan QR. Tunjukkan QR kepada Amil untuk verifikasi pembayaran. Simpan struk digital pada perangkat Anda.'], preview: [['Batas rincian', '7 kombinasi unik'], ['Kategori/media', 'Fitrah uang + beras · Maal · Profesi · Fidyah · Kafarat · Infak'], ['Jumlah jiwa Fitrah', 'Sinkron dengan tanggungan'], ['Validasi pembayaran', 'Tidak boleh kurang dari kewajiban positif'], ['Kelebihan', 'Dialihkan ke Infak/Sedekah'], ['Status setelah simpan', 'Pending · QR'], ['Tombol', 'Konfirmasi Zakat / Pembayaran']], result: 'Nomor transaksi dan QR tampil pada struk. Bawa QR tersebut ke meja Amil untuk pemeriksaan dan pembayaran.', caution: 'Satu akun hanya dapat membuat satu transaksi dalam satu lembaga pada satu periode. QR Pending berlaku maksimal 2 jam sejak transaksi dibuat atau sampai periode ditutup, mana yang lebih dahulu. QR bukan bukti pembayaran lunas.' },
          { menu: 'Riwayat dan Bukti Transaksi', goal: 'Melihat transaksi periode sebelumnya dan membuka bukti atau QR milik akun sendiri.', steps: ['Pada dashboard pribadi, buka tabel Riwayat zakat sebelumnya untuk periode yang telah berlalu atau lembaga lain yang terhubung.', 'Periksa tanggal, periode/lembaga, nomor transaksi, jenis zakat, nilai uang/beras, serta status.', 'Tekan Lihat bukti pada baris transaksi yang ingin diperiksa.', 'Pada struk, gunakan Unduh gambar PNG, Cetak / Simpan PDF, atau Cetak thermal bila diperlukan.', 'Status Terverifikasi hanya muncul bila berita acara Bendahara yang memuat transaksi tersebut sudah lulus rekonsiliasi.'], preview: [['Riwayat', 'Periode · Lembaga · Nomor'], ['Nilai', 'Uang (Rp) · Beras (kg)'], ['Status', 'Tahap Amil dan Bendahara'], ['Aksi bukti', 'Lihat bukti']], result: 'Anda dapat membuka kembali bukti transaksi dari periode sebelumnya yang terhubung dengan identitas pribadi.' },
        ],
        faqs: [['Apakah saya harus mengisi email dan nomor WhatsApp sekaligus?', 'Tidak. Pendaftaran akun mandiri mewajibkan minimal satu kontak aktif yang valid. Jika email dan WhatsApp sama-sama diisi, Anda memilih satu kanal untuk proses verifikasi ini. Email menggunakan kode enam digit pada pop-up sementara yang dapat disalin satu klik; WhatsApp menggunakan Reverse OTP: kode ditampilkan pada halaman verifikasi, lalu pengguna mengirim enam digit tersebut dari nomor yang sama melalui chat WhatsApp. Kode dan sender harus cocok sebelum challenge selesai. Nomor harus terdaftar di WhatsApp; SMS tidak didukung.'], ['Apakah saya harus memilih lembaga saat daftar akun?', 'Tidak. Pendaftaran awal hanya meminta nama lengkap, alamat, dan minimal satu kontak aktif. Pilih lembaga setelah login melalui menu Layanan Mandiri.'], ['Apakah QR berarti saya sudah membayar?', 'Belum. QR hanya identitas rencana transaksi. Pembayaran dicatat setelah Amil memeriksa rincian, menerima pembayaran, dan mengesahkannya.'], ['Mengapa tombol Mulai rencana bayar zakat tidak tersedia?', 'Periksa apakah lembaga sudah dipilih, periode sudah aktif, dan Anda belum membuat transaksi untuk lembaga dan periode yang sama.'], ['Apakah akun dapat bergabung ke banyak lembaga?', 'Ya. Namun transaksi, QR, dan verifikasi tetap terpisah untuk setiap lembaga.'], ['Apakah email atau WhatsApp sudah pasti terkirim?', 'Belum. Pada prototype, kanal tersebut hanya pilihan simulasi dan belum terhubung ke layanan pengiriman.']]
      },
      Operator: {
        intro: 'Anda melayani Muzakki yang datang langsung ke konter. Tugas utama adalah memastikan data dan nominal tercatat benar, lalu menyerahkan QR atau struk sementara kepada Muzakki untuk dibawa ke meja Amil.',
        ready: ['Pastikan lembaga dan periode yang aktif sudah benar', 'Siapkan data kontak dan alamat pembayar', 'Pastikan nominal uang atau kilogram sesuai rincian pembayaran'],
        flow: ['Cari atau masukkan identitas pembayar', 'Isi rincian transaksi konter', 'Periksa total dan simpan sebagai Pending', 'Cetak atau berikan QR', 'Arahkan pembayar ke meja Amil'],
        modules: [
          { menu: 'Ringkasan', goal: 'Melihat periode aktif dan mengetahui pintasan ke menu transaksi.', steps: ['Periksa nama lembaga dan periode pada bagian atas halaman.', 'Lihat jumlah transaksi menunggu verifikasi agar Anda mengetahui antrean yang perlu dilayani.', 'Tekan menu Penerimaan & Verifikasi untuk membuat transaksi konter.'], preview: [['Role', 'Operator'], ['Lembaga / periode', 'Pastikan benar'], ['Pintasan', 'Penerimaan & Verifikasi']], result: 'Anda siap melayani transaksi pada lembaga dan periode yang benar.' },
          { menu: 'Data Muzakki', goal: 'Mencari, memeriksa, dan mengelola identitas, tanggungan, serta kartu digital warga pada lembaga aktif.', steps: ['Buka Data Muzakki.', 'Gunakan pencarian untuk nama, nomor HP, email, ID person/Muzakki, atau kode kartu. Hasil dibatasi pada lembaga aktif.', 'Buka Kartu QR pada baris orang untuk melihat QR, mengunduh PNG, atau Cetak / Simpan PDF. Admin dapat menerbitkan kartu untuk anggota lembaga yang belum memiliki kartu.', 'Bila warga belum terdaftar, tekan Tambah Muzakki.', 'Isi Nama lengkap dan alamat. Nomor HP serta email bersifat opsional; jika diisi, format harus valid dan kontak wajib unik di dalam lembaga ini.', 'Pada bagian Tanggungan keluarga (opsional), pilih isi nama lengkap + hubungan setiap anggota, atau isi jumlah saja tanpa nama bila warga memilih menjaga privasi. Bila tidak dibutuhkan, biarkan tidak diisi.', 'Tekan Simpan data Muzakki. Ringkasan tanggungan tampil pada kolom direktori; untuk pendaftaran baru sistem juga menerbitkan kartu. Simulasi pesan hanya memiliki tujuan bila email atau nomor HP diisi.', 'Bila warga sudah terdaftar, jangan membuat duplikasi. Pilih data yang ditemukan saat mengisi transaksi; data tanggungan tersimpan akan dimuat sebagai acuan Fitrah.'], preview: [['Pencarian', 'Nama · HP · Email · ID · Kode'], ['Tanggungan', 'Nama + hubungan / jumlah saja'], ['Kartu', 'QR · PNG · PDF'], ['Kontak', 'Unik pada lembaga aktif'], ['Tombol', 'Tambah Muzakki · Kartu QR']], result: 'Data warga, tanggungan opsional dan kartu digital terikat pada lembaga aktif serta dapat dipakai saat input konter.', caution: 'Akun Muzakki mandiri bersifat global, sedangkan kartu dan tanggungan person adalah data membership per lembaga. Akun mandiri mengelola daftar keluarga melalui Layanan Mandiri.' },
          { menu: 'Penerimaan & Verifikasi · Input Konter', goal: 'Mencatat rencana zakat atau pembayaran non-zakat dari warga walk-in sebagai Pending serta memastikan identitas pembayar benar.', steps: ['Buka Penerimaan & Verifikasi, lalu tekan Input transaksi konter.', 'Gunakan pemilih Identitas terdaftar (opsional) atau kotak pencarian untuk mencari Muzakki maupun Mustahik berdasarkan nama, nomor HP, email, ID person, atau kode kartu pada lembaga aktif.', 'Alternatifnya, pindai QR kartu Muzakki dengan kamera, unggah gambar QR, atau tempel token QR secara manual lalu tekan Cari QR. QR lembaga lain akan ditolak. Setelah identitas dipilih, periksa nama dan kontak. Bila ada perubahan data person Muzakki terdaftar, konfirmasi tambahan akan tampil saat submit; pastikan perubahan sudah dikonfirmasi langsung kepada warga sebelum menyetujuinya. Jika person adalah Mustahik terverifikasi, form hanya menyediakan Fidyah, Kafarat, dan Infak/Sedekah serta menonaktifkan tanggungan keluarga.', 'Bila orang belum terdaftar, pilih Input data baru lalu lengkapi nama dan alamat. Email serta nomor HP boleh dikosongkan; jika diisi, format harus valid dan kontak tidak boleh dipakai identitas lain dalam lembaga ini.', 'Pada Tanggungan keluarga (opsional), pilih nama lengkap + hubungan atau jumlah saja tanpa nama. Jika dilewati dan identitas belum memiliki tanggungan, nilai awal Fitrah adalah satu jiwa.', 'Pilih status Warga daerah atau Non-daerah. Bila warga, pilih RW dan RT dari master lembaga, lalu periksa alamat.', 'Pilih rincian yang tersedia. Untuk person non-Mustahik, maksimal tujuh kombinasi unik: Fitrah uang, Fitrah beras, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah; setiap kombinasi hanya satu kali. Pilihan yang telah digunakan dinonaktifkan, tombol tambah menawarkan kombinasi tersisa, dan Hapus baris membebaskan pilihan. Fitrah uang/beras tetap disinkronkan agar jumlah jiwa total tidak melampaui tanggungan.', 'Untuk Mustahik terverifikasi, pertahankan pembatasan konter yang berlaku: hanya Fidyah, Kafarat, dan Infak/Sedekah, masing-masing satu rincian (maksimal tiga).', 'Pastikan setiap kewajiban positif dibayar minimal sesuai estimasi; kurang bayar ditolak. Kelebihan Fitrah, Maal, Profesi, Fidyah, atau Kafarat hanya dapat disimpan setelah dialihkan menjadi Infak/Sedekah pada media yang sama. Bila kewajiban nol, tidak ada minimum atau pengalihan otomatis.', 'Periksa kembali rincian dan angka yang tampil. Isi catatan bila diperlukan, lalu tekan tombol konfirmasi yang sesuai (Konfirmasi Zakat atau Konfirmasi Pembayaran) untuk mencatat transaksi dan menerbitkan QR.', 'Jika identitas baru membuat transaksi yang memuat zakat, kartu Muzakki lembaga diterbitkan dan simulasi pesan kartu QR ditampilkan. Transaksi non-zakat tidak otomatis menerbitkan kartu Muzakki.', 'Setelah struk muncul, berikan QR transaksi kepada pembayar dan arahkan ke meja Amil. Jangan menerima uang atau menekan verifikasi pembayaran.'], preview: [['Pencarian', 'Nama · HP · Email · ID · Kode kartu'], ['QR kartu', 'Kamera · unggah gambar · token manual'], ['Tanggungan', 'Nama + hubungan / jumlah saja'], ['Status awal', 'Pending'], ['Kartu baru', 'Simulasi pesan · PNG · PDF'], ['Tombol', 'Konfirmasi Zakat']], result: 'Transaksi muncul dengan status Pending dan QR transaksi untuk Amil; identitas baru juga memiliki kartu QR khusus lembaga.', caution: 'QR kartu Muzakki berbeda dari QR transaksi. QR kartu hanya mengidentifikasi keanggotaan pada lembaga penerbit dan tidak mengesahkan pembayaran. Operator tidak menerima uang atau mengubah status menjadi Paid.' },
          { menu: 'Struk Digital dan Cetak', goal: 'Menyerahkan bukti rencana transaksi yang mudah dibuka oleh Amil.', steps: ['Pada daftar transaksi, cari nomor transaksi yang baru dibuat.', 'Tekan Struk / QR atau buka rincian transaksi bila tombol tersedia.', 'Pastikan nama pihak pembayar, label Muzakki atau Mufdi/Munfiq, rincian kategori, kuantitas/satuan, total uang atau beras, dan QR benar.', 'Gunakan Unduh gambar PNG untuk mengirim gambar melalui perangkat, Cetak / Simpan PDF untuk arsip, atau Cetak thermal 80 mm bila printer konter tersedia.', 'Pastikan QR terlihat jelas dan tidak terpotong sebelum diserahkan.'], preview: [['Pihak pembayar', 'Muzakki atau Mufdi/Munfiq'], ['Nomor transaksi', 'Kode unik'], ['Total', 'Rupiah dan kilogram'], ['QR', 'Harus terlihat jelas'], ['Pilihan', 'PNG · PDF · Thermal']], result: 'Pembayar membawa atau menampilkan QR yang terbaca di meja Amil.', caution: 'Struk berstatus Pending adalah struk rencana, bukan Bukti Penerimaan Zakat resmi. Bukti penerimaan yang sah diterbitkan setelah proses verifikasi Amil.' },
          { menu: 'Koreksi Terkendali', goal: 'Melaporkan kesalahan data transaksi tanpa menghapus atau menimpa transaksi sumber.', steps: ['Buka Koreksi Terkendali atau gunakan tombol Ajukan koreksi pada transaksi yang memenuhi syarat.', 'Periksa rincian nominal efektif pada setiap kategori sumber dana.', 'Isi target uang untuk masing-masing kategori; beras hanya boleh diisi pada Zakat Fitrah. Jumlah kategori harus sama dengan total transaksi yang dituju.', 'Pastikan perpindahan sumber dana dinyatakan pada kategori asal dan tujuan, misalnya Fidyah berkurang dan Kafarat bertambah.', 'Tuliskan alasan koreksi dengan jelas dan kirim permintaan untuk ditinjau Bendahara.', 'Periksa status dan keputusan. Bila permintaan masih Menunggu, Anda dapat menariknya dengan alasan; setelah diputuskan, koreksi balik harus diajukan sebagai permintaan baru.'], preview: [['Nilai sumber', 'Nominal per kategori'], ['Media', 'Uang · Beras Fitrah'], ['Keseimbangan', 'Total kategori = total efektif'], ['Alasan', 'Wajib dijelaskan'], ['Status', 'Menunggu keputusan Bendahara']], result: 'Permintaan koreksi menyimpan rincian kategori sehingga saldo sumber dana tidak bercampur.', caution: 'Operator tidak dapat menyetujui koreksi sendiri. Bendahara meninjau dan mencatat keputusan.' }
        ],
        faqs: [['Apa yang harus dilakukan bila salah mengetik nominal?', 'Jangan membuat pembayaran atau transaksi duplikat. Ajukan koreksi dengan alasan bila transaksi sudah masuk tahap yang memperbolehkan koreksi, lalu koordinasikan dengan Amil dan Bendahara.'], ['Bolehkah Operator menerima uang?', 'Tidak. Operator hanya melakukan entri data. Penerimaan fisik dan verifikasi dilakukan Amil.'], ['Muzakki tidak punya smartphone, bagaimana?', 'Bantu cetak struk agar QR dapat dibawa ke meja Amil. Amil tetap melakukan pemeriksaan melalui nomor atau token bila kamera tidak tersedia.']]
      },
      Amil: {
        intro: 'Anda adalah petugas penerima pembayaran dan penanggung jawab shift. Setiap transaksi mandiri maupun transaksi konter harus diperiksa oleh Amil sebelum statusnya disahkan.',
        ready: ['Pastikan akun Anda terdaftar sebagai Amil', 'Pastikan lembaga dan periode pelayanan yang aktif' , 'Siapkan perangkat pemindai atau kolom token manual'],
        flow: ['Buka shift', 'Scan QR transaksi', 'Cocokkan identitas dan nominal', 'Pandu akad dan terima pembayaran', 'Sahkan, terbitkan BSZ, lalu tutup shift'],
        modules: [
          { menu: 'Ringkasan', goal: 'Melihat kondisi antrean dan akses cepat ke proses verifikasi.', steps: ['Periksa lembaga dan periode aktif.', 'Lihat kartu Menunggu Amil untuk mengetahui antrean transaksi Pending.', 'Gunakan pintasan Scan QR atau buka Penerimaan & Verifikasi.', 'Selesaikan verifikasi secara berurutan dan jangan mengesahkan transaksi yang belum diterima pembayarannya.'], preview: [['Transaksi periode', 'Semua transaksi lembaga'], ['Menunggu Amil', 'QR yang belum disahkan'], ['Paid · disahkan Amil', 'Pembayaran yang sudah disahkan Amil; belum tentu lulus rekonsiliasi Bendahara'], ['Pintasan', 'Penerimaan & Verifikasi']], result: 'Anda mengetahui antrean dan dapat mulai melayani transaksi.' },
          { menu: 'Pelacakan Shift Amil', goal: 'Melihat riwayat pelayanan dan transaksi pada shift milik akun Amil yang sedang digunakan.', steps: ['Buka Pelacakan Shift Amil dari kelompok Manajemen & Sistem untuk melihat shift milik Anda sendiri.', 'Untuk memulai pelayanan baru, buka Penerimaan & Verifikasi dan tekan Mulai Shift. Tidak ada form input shift manual.', 'Pindai QR dan sahkan transaksi setelah akad serta penerimaan fisik benar-benar selesai. Transaksi yang disahkan otomatis masuk ke shift yang aktif.', 'Periksa waktu mulai, waktu selesai, durasi, jumlah transaksi, total uang, dan total beras pada setiap shift.', 'Unduh CSV atau XLSX untuk menyimpan laporan milik Anda. Shift otomatis ditutup ketika Anda logout atau keluar dari akun/halaman aplikasi.'], preview: [['Akses data', 'Hanya shift milik akun ini'], ['Mulai pelayanan', 'Tombol Mulai Shift'], ['Transaksi', 'Terkait otomatis saat disahkan'], ['Penutupan', 'Tombol Tutup Shift / logout otomatis'], ['Laporan', 'CSV dan XLSX milik sendiri']], result: 'Amil dapat memeriksa aktivitas shift sendiri tanpa memasukkan catatan shift atau jumlah transaksi secara manual.', caution: 'Pada prototype browser lokal, penutupan saat logout dan pergantian akun berjalan langsung; penutupan ketika tab ditutup bergantung pada event browser. Implementasi produksi harus menutup shift pada backend.' },
          { menu: 'Data Muzakki · Bantuan Input Konter', goal: 'Membantu warga mencari identitas dan kartu yang tepat atau mendaftar saat Operator tidak tersedia.', steps: ['Buka Data Muzakki dan cari warga berdasarkan nama, nomor HP, email, ID Muzakki/person, atau kode kartu.', 'Tekan Kartu QR untuk melihat atau mengunduh PNG/Cetak PDF milik anggota lembaga aktif. QR hanya berlaku pada lembaga penerbit.', 'Bila warga belum ada, tekan Tambah Muzakki dan lengkapi identitas, status domisili, RW/RT dari master bila warga daerah, serta alamat.', 'Pada bagian Tanggungan keluarga (opsional), tawarkan pilihan nama lengkap + hubungan atau jumlah saja tanpa nama. Jangan memaksa pengisian bila tidak diperlukan.', 'Nomor HP dan email boleh sama-sama kosong. Setiap kontak yang diisi harus berformat valid dan unik dalam lembaga aktif. Bila kontak sudah terpakai, jangan mengganti data secara asal; periksa identitas dengan warga dan Admin.', 'Simpan data warga. Ringkasan tanggungan terlihat pada direktori, kartu QR diterbitkan, dan simulasi pesan berisi kartu ditampilkan untuk kanal kontak yang tersedia.', 'Untuk input transaksi, buka Penerimaan & Verifikasi lalu gunakan Input transaksi konter. Cari data lewat kotak pencarian atau scan QR kartu; QR dari lembaga lain ditolak. Data tanggungan person dimuat kembali.', 'Pastikan total jiwa seluruh rincian Fitrah uang/beras sama dengan jumlah tanggungan sebelum Konfirmasi Zakat.'], preview: [['Pencarian', 'Nama · HP · Email · ID · Kode'], ['Tanggungan', 'Nama + hubungan / jumlah saja'], ['Kartu', 'QR · PNG · PDF'], ['Kontak', 'Unik per lembaga'], ['Input transaksi', 'Cari / Scan kartu Muzakki']], result: 'Warga mendapat pencatatan, ringkasan tanggungan dan kartu lembaga yang benar tanpa mengubah tahapan verifikasi transaksi.', caution: 'Hak input konter diberikan kepada Amil agar layanan tetap berjalan ketika Operator tidak tersedia. Operator tidak memperoleh hak verifikasi Amil; QR kartu tidak sama dengan QR transaksi.' },
          { menu: 'Penerimaan & Verifikasi · Scan QR', goal: 'Memeriksa sumber transaksi, identitas, rincian zakat, lalu menolak ketidaksesuaian sebelum mengesahkan pembayaran.', steps: ['Pastikan shift sudah dibuka. Jika belum, tekan Mulai Shift terlebih dahulu.', 'Pada kartu Scan QR transaksi, pilih Buka kamera dan izinkan akses kamera bila diminta. Arahkan kamera ke QR pada struk transaksi. Anda juga dapat memilih Unggah gambar QR.', 'Jika kamera tidak dapat digunakan, unggah gambar QR dari struk, atau tempel token/ketik nomor seri pada kolom input, lalu tekan Periksa QR.', 'Baca detail transaksi yang muncul. Cocokkan nama pihak pembayar, label Muzakki atau Mufdi/Munfiq, lembaga asal, rincian kategori beserta satuannya, nominal uang, dan berat beras.', 'Bila struk menampilkan baris Infak/Sedekah hasil pengalihan kelebihan, cocokkan nominal serta medianya dengan struk dan pastikan tidak tercampur dengan rincian zakat asal.', 'Pastikan lembaga pada transaksi sama dengan lembaga tempat Anda bertugas. Jangan memverifikasi QR lembaga lain.', 'Jika identitas/rincian tidak sesuai dan transaksi masih Pending, tekan Tolak transaksi, isi alasan wajib, lalu centang konfirmasi. Tindakan ini menonaktifkan QR dan menyimpan arsip; Amil dapat melakukan penolakan pada transaksi dari kanal lain yang ditemukan melalui scan QR/nomor seri.', 'Untuk transaksi zakat, pandu Muzakki melakukan niat dan akad sesuai ketentuan lembaga. Untuk transaksi Fidyah, Kafarat, atau Infak/Sedekah, ikuti prosedur penerimaan lembaga yang relevan. Pastikan uang atau beras benar-benar diterima dan jumlah fisiknya cocok.', 'Setelah seluruh pemeriksaan benar, gunakan tindakan verifikasi pada rincian transaksi. Periksa konfirmasi sebelum menyelesaikan.', 'Pastikan status berubah menjadi Paid setelah Amil mengesahkan pembayaran. Status ini belum berarti lulus rekonsiliasi Bendahara.'], preview: [['Pemindai', 'Kamera · unggah gambar · token manual'], ['Identitas', 'Nama · Lembaga · Pihak pembayar · Satuan'], ['Rincian', 'Kategori · Uang · Beras'], ['Petugas', 'Identitas Amil yang sedang login'], ['Aksi akhir', 'Tolak bila tidak sesuai · Verifikasi setelah akad dan pembayaran']], result: 'Transaksi yang benar berubah menjadi Paid dan masuk perhitungan setoran shift; transaksi Pending yang tidak sesuai dapat ditolak dengan alasan sebelum pengesahan.', caution: 'QR yang valid tidak membuktikan bahwa uang sudah diterima. Penolakan hanya untuk Pending yang belum terikat shift/setoran; transaksi yang telah disahkan harus ditangani melalui Koreksi Terkendali. Jangan menekan verifikasi sebelum akad dan penerimaan fisik selesai. Kamera memerlukan HTTPS dan izin perangkat.' },
          { menu: 'Struk dan Bukti Penerimaan Zakat', goal: 'Memberikan bukti kepada Muzakki setelah status pembayaran berhasil disahkan.', steps: ['Setelah verifikasi, buka transaksi yang baru selesai dari daftar transaksi.', 'Tekan Struk / QR untuk melihat identitas, nilai, status, dan kode QR transaksi.', 'Pastikan judul bukti menunjukkan Bukti Penerimaan Zakat dan status sudah terverifikasi.', 'Gunakan Unduh gambar PNG, Cetak / Simpan PDF, atau Cetak thermal 80 mm sesuai perangkat yang tersedia.', 'Berikan salinan kepada Muzakki dan simpan arsip sesuai prosedur lembaga.'], preview: [['Judul bukti', 'Bukti Penerimaan Zakat'], ['Nomor transaksi', 'Kode unik'], ['Status', 'Paid · disahkan Amil'], ['Aksi', 'PNG · PDF · Thermal 80 mm']], result: 'Muzakki menerima bukti transaksi yang telah diverifikasi dalam bentuk digital atau cetak.', caution: 'Semua bukti pada prototype masih berlabel simulasi. Jangan menyebutnya dokumen resmi untuk keperluan hukum atau perpajakan.' },
          { menu: 'Ketentuan, Dalil, Doa dan Akad', goal: 'Menggunakan halaman referensi saat memandu proses akad dan layanan zakat.', steps: ['Buka menu Dalil, Ketentuan & Akad.', 'Baca urutan layanan dan rujukan yang ditampilkan sebelum bertugas.', 'Saat melayani, sampaikan niat dan doa dengan bahasa yang dipahami Muzakki serta ikuti arahan pembimbing agama lembaga.', 'Pastikan Muzakki memahami jenis zakat dan nilai yang akan diserahkan.', 'Lanjutkan ke verifikasi pembayaran hanya setelah proses akad dan penerimaan selesai.'], preview: [['Rujukan', 'QS. At-Taubah ayat 103 · QS. Al-Baqarah ayat 43'], ['Materi', 'Doa dan niat ilustratif'], ['Penggunaan', 'Panduan saat akad'], ['Validasi', 'Perlu pemeriksaan pembimbing agama']], result: 'Amil memiliki referensi ringkas untuk menjalankan layanan dengan tertib.', caution: 'Lafaz pada halaman ini merupakan materi ilustratif dan perlu disahkan pembimbing agama lembaga. Tombol verifikasi tidak dengan sendirinya menjadikan akad sah.' },
          { menu: 'Koreksi Terkendali', goal: 'Mengajukan perbaikan jika ditemukan kesalahan pada transaksi yang telah diproses.', steps: ['Cari transaksi terkait pada halaman Penerimaan & Verifikasi atau Koreksi Terkendali.', 'Tekan Ajukan koreksi pada transaksi yang tersedia dan periksa buku kategori efektif.', 'Isi target nominal untuk setiap sumber dana; jumlah semua kategori harus sama dengan total efektif. Beras hanya boleh dicatat pada Zakat Fitrah.', 'Nyatakan setiap perpindahan dengan mengurangi kategori asal dan menambah kategori tujuan secara eksplisit.', 'Tuliskan alasan yang dapat diperiksa, kirim permintaan, lalu tunggu tinjauan Bendahara. Jangan mengubah catatan transaksi sumber secara manual.'], preview: [['Transaksi asal', 'Nomor dan nilai efektif'], ['Nilai tujuan', 'Nominal per kategori'], ['Aturan', 'Total harus seimbang · beras Fitrah'], ['Alasan', 'Wajib diisi'], ['Status', 'Menunggu keputusan Bendahara']], result: 'Permintaan perbaikan mempertahankan identitas setiap sumber dana tanpa menghapus bukti transaksi awal.' }
        ],
        faqs: [['Mengapa tombol verifikasi tidak tersedia?', 'Pastikan Anda login dengan role Amil dan shift sudah dibuka. Operator tidak dapat melakukan verifikasi.'], ['QR tidak terbaca kamera?', 'Pastikan kamera mendapat izin dan aplikasi dibuka melalui HTTPS. Alternatifnya, unggah gambar QR atau masukkan token/nomor seri secara manual.'], ['Jumlah fisik berbeda dari yang tampil?', 'Jangan sahkan sebelum selisih dijelaskan. Ikuti prosedur lembaga dan catat koreksi melalui mekanisme yang tersedia.']]
      },
      Bendahara: {
        intro: 'Anda bertanggung jawab atas penerimaan kas aktual, pencocokan rekening, jurnal, dan penyiapan alokasi serta batch. Pisahkan uang dan beras dan jangan mengubah transaksi sumber yang sudah diverifikasi.',
        ready: ['Pastikan Amil sudah menutup shift', 'Siapkan uang dan beras fisik untuk dihitung bersama', 'Siapkan bukti mutasi rekening atau catatan saldo logistik'],
        flow: ['Terima berita acara shift', 'Cocokkan kas fisik', 'Cocokkan mutasi rekening', 'Tinjau jurnal dan koreksi', 'Buat alokasi lalu batch distribusi'],
        modules: [
          { menu: 'Ringkasan', goal: 'Memantau arus masuk, rekonsiliasi, dan jumlah yang sudah disalurkan.', steps: ['Periksa lembaga dan periode aktif.', 'Bandingkan kartu Uang tercatat, Beras tercatat, Uang diverifikasi Amil, dan Uang disalurkan.', 'Gunakan grafik kategori untuk melihat komposisi penerimaan.', 'Buka Serah Terima & Rekonsiliasi untuk pekerjaan kas yang masih tertunda.'], preview: [['Penerimaan uang', 'Semua transaksi periode'], ['Beras', 'Kilogram terpisah'], ['Diverifikasi Amil', 'Pembayaran sudah disahkan'], ['Disalurkan', 'Realisasi dari batch']], result: 'Anda dapat melihat bagian proses keuangan yang masih perlu diselesaikan.' },
          { menu: 'Serah Terima & Rekonsiliasi', goal: 'Mencocokkan laporan shift Amil, kas atau beras fisik, dan mutasi rekening melalui dua tahap.', steps: ['Pastikan Amil telah menekan Tutup shift. Shift yang masih terbuka tidak tersedia untuk berita acara.', 'Tekan Buat berita acara serah terima. Pilih shift Amil yang akan diserahterimakan lalu periksa estimasi transaksi, uang, dan beras.', 'Setelah uang dan beras dihitung bersama, buka Periksa kas fisik. Masukkan jumlah aktual yang benar-benar diterima.', 'Bila jumlah aktual berbeda dari catatan sistem, isi catatan selisih secara jelas. Simpan penerimaan fisik dan lakukan pemeriksaan ulang.', 'Setelah tahap kas diterima, buka Rekonsiliasi rekening. Masukkan mutasi rekening masuk dan jumlah beras atau saldo logistik yang tercatat.', 'Isi nomor referensi rekening bila tersedia dan tambahkan catatan pencocokan. Tekan Selesaikan rekonsiliasi tahap 2.', 'Periksa status akhir. Status Terverifikasi Bendahara menandakan pencocokan kas fisik dan rekening/logistik selesai. Selisih tetap harus ditelusuri, bukan ditutup dengan angka perkiraan.'], preview: [['Tahap 1', 'Kas aktual dan beras fisik'], ['Nilai sistem', 'Estimasi dari transaksi Paid dalam shift'], ['Tahap 2', 'Mutasi rekening / saldo logistik'], ['Referensi', 'Nomor referensi rekening'], ['Status akhir', 'Terverifikasi Bendahara / Selisih rekening']], result: 'Setoran memiliki catatan uang dan beras aktual, data rekening, pemeriksa, dan status rekonsiliasi.', caution: 'Jangan memasukkan angka perkiraan hanya agar status menjadi Terverifikasi. Selisih harus dicatat dan ditindaklanjuti sesuai prosedur.' },
          { menu: 'Jurnal dan Laporan Keuangan', goal: 'Memeriksa jurnal otomatis, neraca ringkas, perubahan dana, dan buku sumber dana per kategori.', steps: ['Buka Jurnal & Laporan Keuangan.', 'Periksa buku sumber dana enam kategori: Fitrah, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Saldo berasal dari setoran terverifikasi dan tidak saling menutup.', 'Pastikan koreksi yang disetujui hanya mengubah kategori yang memiliki delta dan total subbuku sama dengan total efektif.', 'Periksa kartu saldo kas/bank, penerimaan, penyaluran, serta persediaan beras. Beras hanya berasal dari Fitrah.', 'Baca Neraca uang dan Neraca persediaan beras secara terpisah, lalu periksa jurnal dasar dan delta agregat tanpa menghitung koreksi dua kali.', 'Tekan Unduh jurnal XLSX untuk menyimpan rincian jurnal sebagai bahan pemeriksaan.'], preview: [['Subbuku', 'Enam kategori sumber dana'], ['Basis', 'Setoran Bendahara terverifikasi'], ['Beras', 'Khusus Zakat Fitrah'], ['Jurnal', 'Dasar + delta agregat'], ['Tombol', 'Unduh jurnal XLSX']], result: 'Anda dapat menelusuri penerimaan per sumber dana dan memastikan setiap kategori tetap terpisah.', caution: 'Jurnal ini belum merupakan laporan keuangan final yang diaudit. Bagan akun, dana terikat, kebijakan pengakuan, dan format sesuai standar perlu disepakati bersama pihak akuntansi dan Pengurus.' },
          { menu: 'Koreksi Terkendali', goal: 'Meninjau koreksi per kategori dan melindungi saldo sumber dana.', steps: ['Buka Koreksi Terkendali dan cari permintaan berstatus Menunggu.', 'Periksa nilai efektif saat ini, target per kategori/media, delta positif/negatif setiap kategori, total, alasan, serta bukti transaksi.', 'Pastikan jumlah kategori uang dan beras sama dengan total efektif; beras hanya boleh berasal dari Zakat Fitrah. Jangan menyetujui pengajuan lama yang hanya membawa total.', 'Setujui bila bukti mendukung atau tolak dengan catatan yang jelas. Persetujuan mengubah subbuku kategori tanpa menimpa transaksi sumber.', 'Buka Jurnal dan Laporan Keuangan untuk memastikan delta masuk ke kategori yang tepat. Jika saldo kategori berkurang dan alokasi terdampak, pastikan status hold muncul.', 'Untuk pelepasan hold, lakukan verifikasi Bendahara dengan catatan; Pengurus berbeda akun harus meninjau dan memastikan saldo kategori cukup.'], preview: [['Nilai lama/tujuan', 'Per kategori dan media'], ['Validasi', 'Total tie-out · beras Fitrah'], ['Dampak', 'Subbuku dan alokasi terdampak'], ['Hold', 'Review Bendahara + Pengurus'], ['Keputusan', 'Audit tercatat']], result: 'Keputusan koreksi memperbarui sumber dana kategori, sementara alokasi yang terdampak ditahan sampai tervalidasi.', caution: 'Jangan mengubah atau menghapus transaksi asal. Koreksi lama tanpa rincian kategori harus dipetakan dari bukti, bukan ditebak.' },
          { menu: 'Alokasi & Persetujuan', goal: 'Menyiapkan rencana pembagian dari saldo yang sudah direkonsiliasi dan mengirimkannya kepada Pengurus.', steps: ['Buka Alokasi & Persetujuan. Periksa kartu Dana direkonsiliasi dan daftar rencana yang sudah ada.', 'Pilih Alokasi fleksibel bila akan membuat rencana berdasarkan saldo tersedia. Untuk uji acuan workbook, pilih Tahap 1 atau Tahap 2 sesuai kebutuhan evaluasi.', 'Pada alokasi fleksibel, isi nama rencana, anggaran uang, dan anggaran beras. Pastikan angkanya tidak melebihi saldo tersedia.', 'Baca peringatan bahwa pembagian rata pada prototype merupakan asumsi demonstrasi. Isi catatan dasar pembagian dan simpan sebagai draf.', 'Buka Rincian untuk memeriksa jumlah penerima dan nilai masing-masing.', 'Bila sudah diperiksa, tekan Ajukan. Status berubah menjadi Diajukan dan Pengurus dapat melakukan peninjauan.', 'Pantau keputusan. Bila ditolak, baca catatan dan diskusikan perbaikannya sebelum membuat pengajuan baru.'], preview: [['Saldo uang dan beras', 'Saldo hasil rekonsiliasi'], ['Anggaran', 'Isi sesuai keputusan'], ['Metode', 'Pembagian rata sementara untuk evaluasi'], ['Status awal', 'Draf'], ['Aksi', 'Ajukan kepada Pengurus']], result: 'Rencana tersimpan, diajukan, dan menunggu persetujuan Pengurus sebelum dapat menjadi dasar distribusi.', caution: 'Jangan menganggap pembagian rata sebagai ketentuan resmi. Rumus, prioritas mustahik, dan alokasi saldo harus disetujui stakeholder terlebih dahulu.' },
          { menu: 'Batch & Penyaluran Lapangan', goal: 'Membagi penerima dari alokasi yang disetujui menjadi Batch 1, Batch 2, dan seterusnya.', steps: ['Buka Batch & Penyaluran Lapangan setelah Pengurus menyetujui rencana alokasi.', 'Tekan Buat batch distribusi.', 'Isi nama batch, misalnya Batch 1 Sebelum Idulfitri. Pilih alokasi sumber yang sudah disetujui.', 'Pilih Relawan pelaksana dan tanggal rencana.', 'Kolom ID Mustahik dapat dikosongkan bila seluruh penerima yang belum ditugaskan dari alokasi itu akan dimasukkan. Bila hanya sebagian, masukkan ID sesuai petunjuk dan pisahkan dengan koma atau baris baru.', 'Tekan Simpan batch. Periksa nama Relawan, jumlah penerima, dan progres batch.', 'Ulangi untuk membuat batch berikutnya sesuai jadwal dan kapasitas lapangan.'], preview: [['Nama batch', 'Batch 1 Sebelum Idulfitri'], ['Alokasi sumber', 'Pilih rencana Disetujui'], ['Relawan pelaksana', 'Pilih akun Relawan'], ['Tanggal rencana', 'Tanggal pelaksanaan'], ['Tombol', 'Simpan batch']], result: 'Daftar tugas batch muncul di akun Relawan yang ditunjuk.', caution: 'Jangan memasukkan ID penerima yang tidak termasuk alokasi. Penerima yang sudah dicatat menerima bantuan tidak boleh dicatat dua kali.' },
          { menu: 'Laporan & Statistik', goal: 'Menyusun rekap operasional penerimaan, rekonsiliasi, distribusi, dan mustahik.', steps: ['Buka Laporan & Statistik.', 'Pilih Periode yang ingin diperiksa.', 'Pilih Jenis laporan, misalnya Semua ZIS, Penerimaan, Rekonsiliasi kas, Distribusi, atau Mustahik dan wilayah.', 'Periksa kartu ringkasan dan rincian yang tampil. Uang dan beras tetap menggunakan satuan masing-masing.', 'Gunakan Unduh CSV untuk olah data sederhana, Unduh XLSX untuk lembar kerja, atau Cetak / PDF untuk dokumen yang siap ditinjau.', 'Periksa kembali filter periode dan jenis laporan sebelum menggunakan atau membagikan hasil ekspor.'], preview: [['Periode', 'Pilih periode pelaporan'], ['Jenis laporan', 'Semua · Penerimaan · Kas · Distribusi · Mustahik'], ['Rincian', 'Penerimaan · Rekonsiliasi · Distribusi · Mustahik'], ['Ekspor', 'CSV · XLSX · PDF']], result: 'File rekap operasional terunduh dan dapat digunakan untuk pemeriksaan internal lembaga.', caution: 'Ekspor hanya berisi data sesuai filter pada prototype. Periksa periode, lingkup lembaga, dan kelengkapan data sebelum membagikan file.' },
          { menu: 'Audit & Arsip', goal: 'Menelusuri jejak aktivitas dan memastikan tidak ada perubahan log lokal yang tidak konsisten.', steps: ['Buka Audit & Arsip.', 'Periksa status hash chain, jumlah aktivitas, hash terakhir, dan antrean sinkronisasi.', 'Gunakan tabel log untuk mencari waktu, pengguna, jenis aktivitas, dan detail peristiwa.', 'Bila menemukan anomali atau selisih, catat referensi transaksi atau setoran dan laporkan kepada Pengurus.', 'Jangan memperbaiki log dengan mengubah localStorage secara manual.'], preview: [['Pemeriksaan', 'Konsisten / Perlu audit'], ['Aktivitas', 'Urut terbaru'], ['Hash', 'SHA-256 berantai'], ['Antrean', 'Event lokal menunggu sinkronisasi']], result: 'Informasi jejak aktivitas siap digunakan sebagai bahan audit internal.', caution: 'Penyimpanan lokal bukan audit server immutable. Antrean sinkronisasi belum berarti data sudah terkirim ke cloud.' }
        ],
        faqs: [['Mengapa berita acara belum bisa dibuat?', 'Pastikan Amil sudah menutup shift dan ada transaksi Paid dalam shift tersebut. Paid adalah pengesahan Amil, bukan status terverifikasi Bendahara.'], ['Apa yang harus dilakukan bila uang fisik berbeda?', 'Masukkan nilai aktual yang benar dan tulis catatan selisih. Telusuri penyebabnya sebelum menyelesaikan tahap berikutnya.'], ['Bolehkah batch dibuat sebelum persetujuan?', 'Tidak. Batch harus bersumber dari alokasi yang sudah disetujui Pengurus.']]
      },
      Relawan: {
        intro: 'Anda bertugas di lapangan untuk memastikan bantuan diterima oleh Mustahik yang tepat. Pilih batch tugas Anda, cocokkan identitas penerima, lalu catat serah terima satu kali.',
        ready: ['Pastikan Anda login dengan akun Relawan yang ditugaskan', 'Pastikan daftar batch sudah diberikan Bendahara', 'Siapkan kamera atau kode QR Mustahik dan jaga perangkat tetap aktif'],
        flow: ['Buka Batch Tugas', 'Pilih batch yang benar', 'Scan QR atau cari kode', 'Cocokkan identitas dan paket', 'Konfirmasi serah terima'],
        modules: [
          { menu: 'Ringkasan', goal: 'Mengetahui apakah sudah ada tugas distribusi yang diberikan kepada Anda.', steps: ['Periksa nama akun dan role Relawan pada halaman.', 'Buka Batch & Penyaluran Lapangan untuk melihat daftar tugas.', 'Bila jumlah batch aktif masih nol, hubungi Bendahara agar akun Anda ditetapkan sebagai pelaksana batch.'], preview: [['Role', 'Relawan'], ['Batch aktif', 'Jumlah tugas yang belum selesai'], ['Pintasan', 'Batch & Penyaluran Lapangan']], result: 'Anda mengetahui apakah sudah menerima penugasan distribusi.' },
          { menu: 'Batch & Penyaluran Lapangan', goal: 'Memverifikasi Mustahik dan mencatat bahwa bantuan pada batch telah diterima.', steps: ['Buka Batch & Penyaluran Lapangan. Pastikan batch tersebut memang ditugaskan kepada akun Anda.', 'Pada pilihan Batch tugas, pilih nama batch yang sedang dikerjakan. Periksa angka progres penerima.', 'Minta QR Mustahik dan tekan Kamera. Izinkan akses kamera bila diminta. Anda juga dapat unggah gambar QR atau ketik kode penerima pada kolom QR Mustahik.', 'Tekan Cari. Periksa nama, wilayah, status kelayakan, dan jumlah bantuan yang ditampilkan.', 'Pastikan nama orang yang hadir sesuai dengan data. Jangan menyerahkan paket hanya berdasarkan kode yang tidak cocok.', 'Setelah bantuan benar-benar diserahkan, tekan Konfirmasi penerimaan pada rincian penerima.', 'Periksa bahwa status penerima berubah menjadi Sudah diterima dan progres batch bertambah.', 'Lanjutkan ke penerima berikutnya. Bila orang yang sama sudah tercatat, sistem akan menolak pencatatan ganda.'], preview: [['Batch tugas', 'Batch 1 · 4 dari 20'], ['QR / kode', 'Kamera · unggah gambar · kode manual'], ['Identitas', 'Nama · Wilayah · Status'], ['Bantuan', 'Nominal uang dan/atau kg beras'], ['Aksi', 'Konfirmasi penerimaan']], result: 'Penerimaan bantuan tersimpan pada batch dan progres penyaluran bertambah.', caution: 'Konfirmasi hanya dilakukan setelah bantuan benar-benar diserahkan. Jangan memindai QR milik orang lain untuk menggantikan penerima yang tidak hadir.' },
          { menu: 'Bila Kamera atau Jaringan Bermasalah', goal: 'Tetap melakukan pemeriksaan dengan cara yang aman saat fitur perangkat tidak tersedia.', steps: ['Jika kamera tidak muncul, periksa izin kamera pada browser dan pastikan aplikasi dibuka melalui HTTPS.', 'Gunakan kolom kode penerima untuk memasukkan token secara manual bila QR dapat dibaca dari perangkat lain.', 'Cocokkan nama dan rincian bantuan sebelum menekan konfirmasi.', 'Jika jaringan terputus, jangan menganggap data sudah tersinkron ke server. Pastikan status lokal terlihat dan laporkan kendala kepada Bendahara sebelum melakukan input ulang.'], preview: [['Kamera', 'Butuh izin perangkat dan HTTPS'], ['Alternatif', 'Input kode secara manual'], ['Koneksi', 'Status offline pada prototype'], ['Penting', 'Cloud sync belum aktif']], result: 'Pemeriksaan masih dapat dilakukan melalui kode manual bila token tersedia.', caution: 'Mode offline prototype menyimpan data di browser dan menambahkan antrean lokal. Sinkronisasi cloud belum terhubung. Jangan menggunakan beberapa perangkat untuk mencatat penerima yang sama.' }
        ],
        faqs: [['Saya tidak melihat batch tugas?', 'Batch belum diberikan kepada akun Anda atau akun yang dipilih bukan Relawan yang benar. Hubungi Bendahara.'], ['QR tidak bisa dipindai?', 'Gunakan input kode manual. Pastikan token yang dimasukkan berasal dari QR Mustahik, bukan QR transaksi Muzakki.'], ['Penerima sudah bertanda Sudah diterima?', 'Jangan ulangi penyaluran. Informasikan kepada Bendahara bila penerima mengaku belum menerima bantuan.']]
      },
      Pengurus: {
        intro: 'Anda mengawasi pelaksanaan ZIS melalui akses baca penuh dan memberi persetujuan terhadap program penyaluran. Data transaksi, kas, dan jurnal tidak dapat Anda ubah secara langsung.',
        ready: ['Pastikan lembaga dan periode yang ditinjau benar', 'Siapkan kriteria persetujuan program yang sudah disepakati', 'Gunakan laporan dan audit sebagai dasar pemeriksaan, bukan hanya angka ringkasan'],
        flow: ['Pantau dashboard', 'Periksa transaksi dan rekonsiliasi', 'Tinjau rencana alokasi', 'Setujui atau tolak dengan catatan', 'Pantau laporan dan audit'],
        modules: [
          { menu: 'Ringkasan', goal: 'Memantau status penghimpunan, rekonsiliasi, dan distribusi secara umum.', steps: ['Periksa lembaga dan periode aktif.', 'Baca kartu penerimaan uang, beras, uang diverifikasi Amil, dan uang yang sudah disalurkan.', 'Gunakan grafik kategori untuk melihat komposisi penerimaan.', 'Catat bagian yang memerlukan pemeriksaan lanjutan lalu buka laporan, rekonsiliasi, atau audit.'], preview: [['Penerimaan', 'Uang dan beras tercatat'], ['Verifikasi', 'Pembayaran yang disahkan Amil'], ['Distribusi', 'Realisasi bantuan'], ['Akses', 'Baca saja kecuali persetujuan program']], result: 'Anda memperoleh gambaran proses tanpa mengubah catatan operasional.' },
          { menu: 'Profil Lembaga', goal: 'Memeriksa identitas lembaga dan informasi publik tanpa mengubah profil.', steps: ['Buka Profil Lembaga.', 'Periksa nama lembaga, logo, Daerah, alamat, dan kontak.', 'Bila ada informasi yang salah, catat koreksinya dan sampaikan kepada Admin.'], preview: [['Nama lembaga', 'Identitas lembaga'], ['Logo', 'Logo lembaga + SiZisNur'], ['Daerah', 'Wilayah layanan'], ['Akses', 'Read-only']], result: 'Anda dapat memastikan identitas lembaga yang digunakan pada aplikasi dan layanan publik.' },
          { menu: 'Penerimaan dan Verifikasi', goal: 'Membaca histori transaksi dan statusnya sebagai bahan pengawasan.', steps: ['Buka Penerimaan & Verifikasi.', 'Periksa nomor transaksi, Muzakki, petugas, label Sumber Input beserta inisial pencatat, jumlah uang, jumlah beras, dan status.', 'Gunakan rincian struk atau laporan terkait untuk menelusuri transaksi tertentu.', 'Bila menemukan kejanggalan, catat nomor transaksi dan koordinasikan dengan Amil atau Bendahara. Anda tidak dapat mengesahkan atau mengubah transaksi.'], preview: [['Nomor', 'Kode transaksi'], ['Sumber Input', 'Amil / Konter / Mandiri / Publik + inisial'], ['Jumlah', 'Rupiah dan kilogram'], ['Status', 'Pending / Terverifikasi / Setoran'], ['Akses', 'Baca saja']], result: 'Anda dapat menelusuri transaksi tanpa mengubahnya.' },
          { menu: 'Serah Terima dan Rekonsiliasi', goal: 'Memeriksa berita acara per shift, kas aktual, dan pencocokan rekening.', steps: ['Buka Serah Terima & Rekonsiliasi.', 'Periksa kode setoran, nama Amil, jumlah transaksi, catatan sistem, nilai aktual fisik, dan status.', 'Buka bagian Mutasi rekening untuk melihat nilai yang dicatat Bendahara, pemeriksa, dan status setoran.', 'Bila terdapat selisih, catat kode setoran dan minta penjelasan atau bukti pendukung dari Bendahara.'], preview: [['Berita acara', 'Kode · Amil · Jumlah transaksi'], ['Kas fisik', 'Uang dan beras aktual'], ['Mutasi rekening', 'Nilai dan pemeriksa'], ['Status', 'Menunggu · Selisih · Terverifikasi'], ['Akses', 'Baca saja']], result: 'Anda dapat memantau tahap serah terima dan mengidentifikasi setoran yang belum selesai.' },
          { menu: 'Alokasi dan Persetujuan Program', goal: 'Meninjau rencana pembagian bantuan dan mengambil keputusan resmi pada prototype.', steps: ['Buka Alokasi & Persetujuan.', 'Cari rencana dengan status Diajukan. Rencana berstatus Draf belum meminta persetujuan Anda.', 'Tekan Tinjau pada baris rencana tersebut.', 'Periksa daftar Mustahik, nilai uang, jumlah beras, total penerima, sumber dana, dan catatan dasar pembagian.', 'Pilih Setujui bila rencana sesuai keputusan dan bukti yang tersedia. Pilih Tolak bila belum layak.', 'Isi catatan keputusan. Jika menolak, alasan wajib ditulis agar Bendahara mengetahui hal yang perlu diperbaiki.', 'Tekan Simpan keputusan dan periksa status rencana pada daftar.'], preview: [['Rencana', 'Nama dan sumber alokasi'], ['Penerima', 'Daftar Mustahik'], ['Nominal', 'Uang dan beras'], ['Keputusan', 'Setujui / Tolak'], ['Tombol', 'Simpan keputusan']], result: 'Status rencana menjadi Disetujui atau Ditolak dan keputusan tersimpan pada catatan audit.', caution: 'Persetujuan ini tidak berarti bantuan sudah dibagikan. Bendahara tetap harus membuat batch dan Relawan mencatat serah terima.' },
          { menu: 'Jurnal dan Laporan Keuangan', goal: 'Memeriksa saldo kas, persediaan, jurnal, dan pemisahan setiap sumber dana.', steps: ['Buka Jurnal & Laporan Keuangan.', 'Periksa buku sumber dana enam kategori dan pastikan koreksi tercatat pada kategori yang tepat.', 'Pastikan Maal, Profesi, dan Infak/Sedekah tetap terpisah walau tidak masuk alokasi internal; beras hanya berasal dari Zakat Fitrah.', 'Periksa neraca uang dan neraca beras secara terpisah serta bandingkan dengan penerimaan/penyaluran.', 'Periksa jurnal umum. Bila ada koreksi tidak terpetakan atau saldo tidak seimbang, minta Bendahara menyelesaikan sebelum alokasi baru.'], preview: [['Subbuku', 'Enam kategori terpisah'], ['Persediaan', 'Beras khusus Fitrah'], ['Perubahan dana', 'Penerimaan dan distribusi'], ['Jurnal', 'Debit · Kredit · Referensi'], ['Akses', 'Baca saja']], result: 'Anda dapat mengawasi pencatatan dan pemisahan sumber dana tanpa mengubah jurnal.' },
          { menu: 'Laporan & Statistik', goal: 'Menyiapkan bahan laporan periodik dan memeriksa rekap dari seluruh tahapan.', steps: ['Buka Laporan & Statistik.', 'Pilih Periode yang ingin diawasi.', 'Pilih jenis laporan yang ingin ditinjau. Gunakan Semua ZIS untuk ringkasan menyeluruh.', 'Periksa rekap menurut kategori, wilayah Muzakki, transaksi, serah terima, distribusi, dan Mustahik.', 'Unduh CSV atau XLSX untuk analisis. Gunakan Cetak / PDF untuk salinan yang mudah dibaca.', 'Periksa kembali filter periode dan jenis laporan sebelum menyampaikan hasil kepada pihak lain.'], preview: [['Filter periode', 'Pilih periode'], ['Jenis laporan', 'Semua · Penerimaan · Kas · Distribusi · Mustahik'], ['Ringkasan periode', 'Rekap lembaga dan periode'], ['Ekspor', 'CSV · XLSX · PDF']], result: 'Laporan tersimpan sebagai file untuk pemeriksaan atau pembahasan dengan stakeholder.' },
          { menu: 'Audit dan Arsip', goal: 'Meninjau aktivitas sistem dan membantu menemukan penyebab anomali.', steps: ['Buka Audit dan Arsip.', 'Periksa status hash chain, jumlah aktivitas, hash terakhir, dan antrean sinkronisasi.', 'Gunakan tabel log untuk menelusuri waktu, pengguna, jenis kegiatan, dan detail perubahan.', 'Cocokkan aktivitas penting dengan nomor transaksi, setoran, koreksi, atau alokasi yang terkait.', 'Bila ada log tidak konsisten, minta Admin dan Bendahara melakukan pemeriksaan lanjutan.'], preview: [['Status integritas', 'Konsisten / Perlu audit'], ['Riwayat', 'Waktu · Pengguna · Aktivitas'], ['Hash', 'SHA-256 berantai'], ['Akses', 'Read-only']], result: 'Anda memperoleh jejak aktivitas sebagai bahan pengawasan dan audit internal.', caution: 'Hash chain lokal hanya membantu mendeteksi perubahan pada data demo. Ini belum menjadi audit immutable tingkat server.' }
        ],
        faqs: [['Apakah Pengurus bisa mengubah transaksi atau jurnal?', 'Tidak. Pengurus menggunakan akses baca saja untuk transaksi, kas, jurnal, koreksi, laporan, dan audit.'], ['Apakah rencana yang disetujui langsung tersalurkan?', 'Belum. Setelah disetujui, Bendahara harus membentuk batch dan Relawan mencatat serah terima bantuan.'], ['Apa yang perlu dilakukan bila menemukan selisih?', 'Catat nomor transaksi atau kode setoran dan minta penjelasan dari role yang bertanggung jawab. Jangan mengubah data sumber.']]
      }
    }

    const current = guides[role] || guides.Admin
    const extraModules = {
      Admin: [
        { menu: 'Acuan Workbook 1447H', goal: 'Membaca angka dan formula workbook yang dipakai sebagai bahan evaluasi, bukan sebagai transaksi aktif.', steps: ['Buka menu Acuan Workbook 1447H bila menu tersedia pada lembaga yang sedang dipilih.', 'Pilih bagian yang ingin diperiksa, seperti data Mustahik, pembagian tahap 1, atau pembagian tahap 2.', 'Bandingkan ringkasan, jumlah penerima, nominal uang, dan paket beras dengan dokumen sumber yang sudah disetujui.', 'Perhatikan setiap catatan anomali atau saldo yang belum memiliki metode pembagian individual.', 'Catat pertanyaan atau perbedaan dan bawa ke stakeholder. Jangan mengubah hasil workbook berdasarkan asumsi sendiri.'], preview: [['Sumber', 'Workbook 1447H / 2026M'], ['Bagian', 'Mustahik · Distribusi'], ['Nilai', 'Acuan perhitungan'], ['Catatan', 'Anomali perlu keputusan'], ['Fungsi', 'Referensi evaluasi']], result: 'Admin memahami angka referensi yang mendasari pengaturan Mustahik dan rencana distribusi.', caution: 'Menu ini hanya tersedia pada lembaga contoh yang mendukung acuan workbook. Data workbook bukan transaksi kas yang benar-benar diterima.' }
      ],
      Amil: [
        { menu: 'Notifikasi', goal: 'Memeriksa pesan sistem dan status notifikasi yang berhubungan dengan layanan.', steps: ['Buka Notifikasi pada sidebar.', 'Periksa penerima, subjek, saluran, tanggal, dan status pesan.', 'Bila ada notifikasi terkait transaksi, cocokkan nomor transaksi sebelum menyampaikan informasi kepada Muzakki.', 'Status Simulasi berarti aplikasi hanya mencatat contoh antrean. Sampaikan informasi langsung kepada Muzakki bila konfirmasi penting diperlukan.'], preview: [['Penerima', 'Muzakki terkait'], ['Subjek', 'Konfirmasi transaksi'], ['Saluran', 'Email / WhatsApp simulasi'], ['Status', 'Simulasi'], ['Catatan', 'Belum ada pengiriman otomatis']], result: 'Anda mengetahui notifikasi apa yang tercatat dan tidak salah menyebut pesan sebagai sudah terkirim.', caution: 'Pengiriman eksternal belum terhubung pada prototype.' }
      ],
      Bendahara: [
        { menu: 'Acuan Workbook 1447H', goal: 'Membaca dasar angka penerima dan pembagian bertahap dari workbook.', steps: ['Buka Acuan Workbook 1447H bila tersedia pada lembaga aktif.', 'Pilih lembar atau bagian yang relevan dengan pekerjaan, misalnya daftar Mustahik, tahap 1, atau tahap 2.', 'Cocokkan jumlah penerima, asnaf, nilai uang, dan jumlah paket beras.', 'Perhatikan saldo agregat tahap 2 yang masih terpisah dari nilai individual.', 'Gunakan tombol rencana tahap workbook pada Alokasi & Persetujuan hanya untuk evaluasi sesuai kewenangan dan setelah data diperiksa.'], preview: [['Acuan', 'Workbook 1447H / 2026M'], ['Distribusi', 'Tahap 1 dan Tahap 2'], ['Satuan', 'Rupiah dan paket / kg beras'], ['Saldo agregat', 'Perlu keputusan pembagian'], ['Fungsi', 'Referensi evaluasi']], result: 'Anda dapat membandingkan angka alokasi yang dibuat dengan referensi workbook.', caution: 'Nilai workbook dipisahkan dari saldo penerimaan transaksi demo. Saldo yang belum memiliki metode pembagian tidak boleh dibagi otomatis.' }
      ],
      Pengurus: [
        { menu: 'Pelacakan Shift Amil', goal: 'Memantau seluruh aktivitas pelayanan Amil pada lembaga aktif dengan akses baca saja.', steps: ['Buka Pelacakan Shift Amil dari kelompok Manajemen & Sistem.', 'Tinjau waktu mulai, waktu selesai, durasi, status, jumlah transaksi, total uang, dan total beras setiap shift.', 'Gunakan filter Amil, rentang tanggal, dan status untuk menemukan catatan tertentu.', 'Urutkan riwayat berdasarkan waktu, durasi, jumlah transaksi, atau total penerimaan.', 'Buka detail transaksi atau unduh laporan CSV/XLSX sesuai filter yang aktif.'], preview: [['Cakupan', 'Seluruh Amil pada lembaga aktif'], ['Akses', 'Baca saja'], ['Filter dan urutan', 'Tersedia'], ['Ekspor', 'CSV dan XLSX'], ['Input / edit shift', 'Tidak tersedia']], result: 'Pengurus memperoleh ringkasan dan jejak aktivitas pelayanan Amil tanpa dapat mengubah data shift.', caution: 'Total shift dihitung dari transaksi yang sudah disahkan dan terkait melalui shiftId; transaksi Pending tidak dihitung sebagai transaksi yang diterima.' },
        { menu: 'Koreksi Terkendali', goal: 'Mengawasi rincian koreksi dan peninjauan alokasi terdampak tanpa mengambil alih keputusan Bendahara.', steps: ['Buka Koreksi Terkendali dan baca target serta delta per kategori, alasan, bukti, dan keputusan Bendahara.', 'Pastikan total delta kategori konsisten dengan total efektif dan setiap sumber tetap terpisah.', 'Tinjau alokasi yang berstatus Ditahan pascakoreksi setelah Bendahara melakukan verifikasi.', 'Pastikan pelepasan dilakukan oleh akun Pengurus yang berbeda dari pemeriksa Bendahara dan saldo kategori mencukupi.', 'Minta pemetaan bukti bila koreksi historis belum memiliki kategori; sistem tidak boleh menebak sumber dana.'], preview: [['Transaksi', 'Kategori · delta · total'], ['Pemohon', 'Amil / Operator'], ['Alokasi', 'Hold pascakoreksi'], ['Pelepasan', 'Bendahara + Pengurus'], ['Akses', 'Tinjau sesuai kewenangan']], result: 'Pengurus mengawasi ketepatan subbuku sumber dan pelepasan alokasi yang terkena dampak koreksi.', caution: 'Pengurus tidak mengubah transaksi sumber atau mengambil alih keputusan koreksi Bendahara.' },
        { menu: 'Acuan Workbook 1447H', goal: 'Membandingkan keputusan distribusi dan Mustahik terhadap referensi workbook yang digunakan dalam prototype.', steps: ['Buka Acuan Workbook 1447H bila tersedia pada lembaga aktif.', 'Periksa bagian data Mustahik, pembagian tahap 1, dan tahap 2.', 'Cocokkan jumlah penerima dan total nominal yang ditampilkan.', 'Perhatikan catatan formula, saldo agregat, dan anomali yang masih memerlukan keputusan.', 'Gunakan bagian ini sebagai bahan rapat validasi, bukan sebagai bukti pembayaran atau saldo bank.'], preview: [['Referensi', 'Workbook 1447H / 2026M'], ['Bagian', 'Mustahik · Penyaluran'], ['Catatan', 'Anomali dan saldo agregat'], ['Tindak lanjut', 'Validasi stakeholder']], result: 'Pengurus dapat memeriksa dasar perhitungan sebelum menyetujui program penyaluran.', caution: 'Angka workbook merupakan referensi perencanaan. Rekonsiliasi uang aktual tetap mengacu pada berita acara dan rekening.' }
      ]
    }
    const sharedModules = [{ menu: 'Evaluasi Prototype', goal: 'Memahami bagian aplikasi yang masih berupa simulasi dan keputusan yang perlu divalidasi sebelum rilis.', steps: ['Buka Evaluasi Prototype dari sidebar.', 'Baca daftar topik satu per satu beserta status dan alasan validasinya.', 'Perhatikan bagian autentikasi, sinkronisasi cloud, notifikasi eksternal, formula distribusi, dan ketentuan akad.', 'Catat bagian yang berkaitan dengan tugas Anda dan sampaikan masukan kepada koordinator atau stakeholder.', 'Gunakan halaman ini sebagai daftar evaluasi. Jangan menganggap fitur yang berstatus simulasi atau perlu validasi sudah siap untuk operasional resmi.'], preview: [['Daftar keputusan', 'Topik dan status validasi'], ['Status', 'Perlu keputusan / belum terhubung'], ['Pihak terkait', 'Stakeholder · Keuangan · Syariah · IT'], ['Tujuan', 'Persiapan UAT dan rilis']], result: 'Anda mengetahui batas kemampuan prototype dan hal yang perlu disepakati sebelum penggunaan resmi.', caution: 'Prototype menggunakan penyimpanan lokal. Role, audit hash, dan antrean sinkronisasi belum menggantikan kontrol keamanan dan backend produksi.' }]
    const manualModules = [...current.modules, ...(extraModules[role] || []), ...sharedModules]
    const slug = String(role).toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const makePreview = (module) => {
      if (!module.preview?.length) return ''
      return `<div class="manual-preview-wrap"><div class="manual-preview-heading"><b>Contoh tampilan yang perlu dicari</b><span>Ilustrasi panduan</span></div><div class="manual-preview"><div class="manual-preview-top"><span class="manual-preview-logo">SiZisNur</span><span>${esc(module.menu)}</span><span class="manual-preview-dot">●</span></div><div class="manual-preview-content">${module.preview.map(([label, value]) => `<div class="manual-preview-row"><span>${esc(label)}</span><b>${esc(value)}</b></div>`).join('')}</div></div><p class="manual-preview-note">Contoh di atas hanya ilustrasi untuk membantu mengenali bagian menu. Gunakan data dan nilai yang tampil pada akun Anda.</p></div>`
    }
    const modules = manualModules.map((module, index) => {
      const id = `manual-${slug}-${index + 1}`
      return `<details class="manual-module" id="${id}" ${index === 0 ? 'open' : ''}><summary><span class="manual-module-no">${String(index + 1).padStart(2, '0')}</span><span class="manual-module-title"><b>${esc(module.menu)}</b><small>${esc(module.goal)}</small></span><span class="manual-module-meta">${module.steps.length} langkah <i>⌄</i></span></summary><div class="manual-module-body"><div class="manual-purpose"><b>Tujuan menu ini</b><p>${esc(module.goal)}</p></div><ol class="manual-steps">${module.steps.map((step, stepIndex) => `<li><span class="manual-step-no">${String(stepIndex + 1).padStart(2, '0')}</span><div><b>Langkah ${stepIndex + 1}</b><p>${esc(step)}</p></div></li>`).join('')}</ol>${makePreview(module)}<div class="manual-outcome"><b>Hasil yang seharusnya terlihat</b><p>${esc(module.result || 'Perubahan tersimpan dan dapat diperiksa pada daftar terkait.')}</p></div>${module.caution ? `<div class="alert warn manual-caution"><b>Perhatian</b><br>${esc(module.caution)}</div>` : ''}${module.trouble?.length ? `<div class="manual-trouble"><b>Bila mengalami kendala</b>${module.trouble.map(([q, a]) => `<div><strong>${esc(q)}</strong><p>${esc(a)}</p></div>`).join('')}</div>` : ''}</div></details>`
    }).join('')
    const jumps = manualModules.map((module, index) => `<button type="button" class="manual-jump" data-guide-target="manual-${slug}-${index + 1}">${esc(module.menu)}</button>`).join('')
    const faqs = current.faqs.map(([q, a]) => `<details class="manual-faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')
    const workflow = current.flow.map((step, index) => `<div class="guide-step"><span>${String(index + 1).padStart(2, '0')}</span><b>${esc(step)}</b></div>`).join('<div class="guide-arrow">↓</div>')
    return `${A.boxhead(`Panduan Penggunaan · ${esc(role)}`, current.intro)}<section class="manual-welcome"><div><span class="manual-eyebrow">PANDUAN KHUSUS ROLE</span><h2>Ikuti petunjuk satu per satu</h2><p>Panduan ini menjelaskan letak menu, tombol yang perlu ditekan, data yang perlu diisi, hasil yang akan muncul, dan tindakan bila terjadi kendala. Nama menu ditulis sama seperti yang terlihat pada sidebar.</p></div><span class="manual-role-mark">${esc(role)}</span></section><section class="card manual-flow-card"><div class="card-top"><div><h3>Alur kerja ${esc(role)}</h3><p class="caption">Gambaran besar pekerjaan Anda dalam satu periode.</p></div><span class="tag info">${current.flow.length} tahap</span></div><div class="guide-flow">${workflow}</div></section><section class="card manual-ready-card"><h3>Sebelum mulai menggunakan aplikasi</h3><div class="manual-ready-grid">${current.ready.map((item, i) => `<div><span>${String(i + 1).padStart(2, '0')}</span><p>${esc(item)}</p></div>`).join('')}</div></section><section class="manual-menu-section"><div class="manual-section-head"><div><span class="manual-eyebrow">PETUNJUK OPERASIONAL</span><h3>Panduan penggunaan setiap menu</h3><p>Pilih menu yang ingin dipelajari. Buka judul menu untuk melihat urutan langkah, contoh tampilan, hasil yang diharapkan, dan catatan penting.</p></div><span class="manual-count">${manualModules.length} menu</span></div><div class="manual-jump-list">${jumps}</div><div class="manual-modules">${modules}</div></section><section class="card manual-faq-card"><div class="manual-section-head"><div><span class="manual-eyebrow">BANTUAN CEPAT</span><h3>Pertanyaan yang sering muncul</h3><p>Jawaban singkat untuk kendala yang paling mungkin ditemui saat menggunakan role ${esc(role)}.</p></div></div>${faqs}</section><section class="card support-ticket-submit"><h3>Bantuan, dukungan dan umpan balik</h3><p class="caption">Kirim pertanyaan, kendala penggunaan, laporan bug, atau masukan. Laporan akan masuk ke kotak tiket Admin SiZisNur dengan identitas Lembaga, role pelapor, dan riwayat percakapan.</p><form data-v5-form="support"><div class="grid-form">${A.sel('Jenis laporan', 'kind', [['help', 'Butuh bantuan'], ['bug', 'Laporkan bug'], ['feedback', 'Saran perbaikan'], ['security', 'Dugaan masalah keamanan']], 'help')}${A.fld('Judul singkat', 'subject', '', 'text', 'required')}${A.sel('Prioritas', 'priority', [['normal', 'Normal'], ['high', 'Tinggi'], ['urgent', 'Mendesak']], 'normal')}</div>${A.textarea('Uraian lengkap', 'description', '')}${A.fld('Kontak balasan (opsional)', 'contact', '', 'text', 'data-contact-mode="email-or-phone"')}${formButton('Kirim ke Admin SiZisNur')}</form></section><section class="support-ticket-history"><div class="card-top"><div><h3>Riwayat tiket dan balasan</h3><p class="caption">${role === 'Admin' ? 'Sebagai Admin Lembaga, Anda dapat memantau tiket yang diajukan pengguna lain pada Lembaga ini.' : 'Anda dapat melihat tiket yang Anda ajukan beserta jawaban Admin SiZisNur.'}</p></div><span class="tag info">${orderedSupportTickets.length} tiket</span></div>${supportTicketCards}</section><div class="alert light">Untuk keamanan, jangan masukkan kata sandi, NIK lengkap, data rekening pribadi, atau informasi sensitif ke dalam tiket bantuan. Fitur ini tersimpan pada database browser prototype; balasan belum tersinkron lintas perangkat sampai backend tiket tersedia.</div>`
  }

  function prototypePage() {
    const items = [
      ['Kombinasi rincian dan pembayaran minimum per transaksi', 'Maksimal 7 kombinasi unik', 'Satu pembayar dapat menginput satu kali untuk setiap kombinasi: Fitrah uang, Fitrah beras, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Kurang bayar atas kewajiban positif ditolak; kelebihan dialihkan menjadi Infak/Sedekah.', true],
      ['Klaim riwayat Walk-in oleh akun baru', 'Menunggu verifikasi kontak', 'Riwayat lama tidak ditautkan otomatis. Perlu OTP atau proses verifikasi kontak dan persetujuan sebelum histori lintas lembaga diklaim.', false],
      ['Masa berlaku QR Pending', '2 jam sejak transaksi dibuat', 'Kebijakan diterapkan pada semua kanal transaksi; periode yang ditutup lebih dahulu tetap mengakhiri QR.', true],
      ['Koreksi setelah setoran dan pelaporan rekening', 'Perlu SOP', 'Tetapkan batas waktu koreksi, pejabat penyetuju kedua, dan perlakuan akuntansi.', false],
      ['Metode distribusi batch dan prioritas hari raya', 'Perlu keputusan', 'Tetapkan urutan mustahik, batas paket per batch, dan bukti serah terima.', false],
      ['Formula skor kelayakan mustahik', 'Perlu validasi', 'Ikuti temuan workbook 1447H. Anomali formula dan cache tidak diperbaiki otomatis.', false],
      ['Saldo agregat Tahap 2 dan paket beras', 'Perlu validasi', 'Saldo Rp37.500 dan 13,04 paket belum mempunyai metode pembagian individual.', false],
      ['Pengiriman Email dan WhatsApp', 'Belum terhubung', 'Perlu penyedia layanan, persetujuan penerima, template resmi dan mekanisme berhenti berlangganan.', false],
      ['Sinkronisasi cloud offline-first', 'Backend belum tersedia', 'Prototype menyimpan data lokal. Endpoint sinkronisasi dan resolusi konflik belum dikonfigurasi.', false],
      ['Lafaz akad dan doa', 'Validasi pembimbing agama', 'Teks contoh harus ditinjau pihak berwenang sebelum dipakai pada layanan resmi.', false],
    ]
    const decidedCount = items.filter(([, , , isDecided]) => isDecided).length
    const pendingCount = items.length - decidedCount
    return `${A.boxhead('Ruang Evaluasi Prototype', 'Halaman ini menginventarisasi keputusan yang perlu disahkan stakeholder sebelum implementasi produksi. Setiap status masih dapat berubah setelah UAT.')}<div class="cards">${A.stat('Keputusan tercatat', items.length, 'Daftar validasi')}${A.stat('Sudah ditetapkan', decidedCount, decidedCount > 0 ? 'Keputusan resmi telah disahkan' : 'Belum ada keputusan resmi yang disahkan')}${A.stat('Perlu validasi', pendingCount, 'Stakeholder, syariah, keuangan dan keamanan')}</div><div class="decision-grid">${items.map(([title, status, detail, isDecided], i) => `<article class="decision-card"><span class="decision-no">${String(i + 1).padStart(2, '0')}</span><div><h3>${esc(title)}</h3><span class="tag ${isDecided ? 'ok' : 'warn'}">${esc(status)}</span><p>${esc(detail)}</p></div></article>`).join('')}</div><section class="card"><h3>Standar yang direncanakan untuk tahap rilis</h3><div class="standards-grid"><article><b>Keamanan aplikasi</b><p>Threat modeling, secure SDLC, OWASP ASVS, kontrol akses server-side, MFA untuk role kritis, enkripsi TLS dan enkripsi data saat tersimpan.</p></article><article><b>Privasi dan data</b><p>Minimisasi data, dasar pemrosesan yang sah, persetujuan yang dapat dibuktikan, retensi dan pemusnahan, hak subjek data, serta penilaian dampak pelindungan data.</p></article><article><b>Audit dan keuangan</b><p>Audit append-only dengan hash kriptografis, pemisahan tugas, dual control untuk koreksi, rekonsiliasi multi-tahap, backup dan uji pemulihan.</p></article><article><b>Operasional lembaga</b><p>Tata kelola dana per jenis ZIS, pencatatan penerimaan, rekonsiliasi, distribusi, dan persetujuan kebijakan penyaluran.</p></article></div><div class="alert warn">Status prototype saat ini belum memenuhi kontrol produksi tersebut. localStorage, role UI dan checksum audit demo bukan pengamanan server, bukan enkripsi dan bukan audit immutable.</div></section>`
  }
  function amilGuidePage() {
    return `${A.boxhead('Ketentuan, Dalil dan Doa untuk Amil', 'Referensi pengingat proses layanan. Materi ini perlu diperiksa oleh pembimbing agama lembaga dan bukan pengganti fatwa.')}<section class="card"><h3>Urutan layanan Amil</h3><div class="guide-flow"><div class="guide-step"><span>01</span><b>Buka shift dan siapkan konter</b></div><div class="guide-arrow">↓</div><div class="guide-step"><span>02</span><b>Scan QR serta cocokkan identitas dan rincian</b></div><div class="guide-arrow">↓</div><div class="guide-step"><span>03</span><b>Pandu niat dan akad bersama Muzakki</b></div><div class="guide-arrow">↓</div><div class="guide-step"><span>04</span><b>Terima uang atau beras dan sahkan pembayaran</b></div><div class="guide-arrow">↓</div><div class="guide-step"><span>05</span><b>Terbitkan BSZ dan serahkan kas kepada Bendahara</b></div></div></section><div class="two-col"><section class="card"><h3>Dalil pengingat</h3><p><b>QS. At-Taubah ayat 103</b></p><p>Perintah mengambil zakat dari sebagian harta untuk membersihkan dan menyucikan. Rujukan ini menjadi pengingat amanah penghimpunan dan penyaluran.</p><p><b>QS. Al-Baqarah ayat 43</b></p><p>Perintah menunaikan zakat. Konteks penerapan dan ketentuan fikih perlu dirujuk pada pembimbing agama.</p></section><section class="card"><h3>Doa dan niat</h3><p class="arabic">اللَّهُمَّ صَلِّ عَلَيْهِمْ</p><p>Doa yang dikenal dalam konteks mendoakan orang yang menunaikan zakat. Penggunaan dan lafaz lengkap perlu dikonfirmasi pembimbing agama.</p><p class="arabic">نَوَيْتُ أَنْ أُخْرِجَ زَكَاةَ الْفِطْرِ لِلّٰهِ تَعَالَى</p><p>Niat ilustratif untuk zakat fitrah. Niat berada pada Muzakki dan lafaz bukan syarat bahwa transaksi digital dengan sendirinya mengesahkan ibadah.</p></section></div><div class="alert warn">Jangan menyatakan akad sah hanya karena tombol verifikasi ditekan. Amil harus memastikan penerimaan fisik, kesepakatan, dan prosedur lembaga.</div>`
  }

  function territoryTreeHtml(tenantId, editable = false) {
    const area = areaFor(tenantId)
    if (!area) return alert('Daerah lembaga belum diatur.', 'warn')
    const rws = rwsFor(tenantId, area.id)
    return `<section class="card"><div class="card-top"><div><h3>Master wilayah administratif</h3><p class="caption">${esc(area.name)} · Daerah → RW → RT</p></div>${editable ? action('Tambah RW', 'territory-rw-add', 'primary sm') : ''}</div>${rws.length ? rws.map((rw) => {
      const rts = rtsFor(tenantId, rw.id)
      return `<article class="territory-rw"><div class="card-top"><div class="rw-header"><b>${esc(rw.name)}</b><span class="badge-rt">${rts.length} RT terdaftar</span></div>${editable ? `<div class="actions">${actionFor('Ubah RW', 'territory-rw-edit', rw.id, 'sm')}${actionFor('Hapus RW', 'territory-rw-delete', rw.id, 'sm danger')}${actionFor('Tambah RT', 'territory-rt-add', rw.id, 'sm primary')}</div>` : ''}</div>${rts.length ? `<div class="territory-rt-list">${rts.map((rt) => `<span class="territory-rt-chip">${esc(rt.name)}${editable ? ` <button type="button" aria-label="Ubah ${esc(rt.name)}" data-v5-action="territory-rt-edit" data-id="${esc(rt.id)}">✎</button><button type="button" aria-label="Hapus ${esc(rt.name)}" data-v5-action="territory-rt-delete" data-id="${esc(rt.id)}">×</button>` : ''}</span>`).join('')}</div>` : alert('RW ini belum memiliki RT.', 'warn')}</article>`
    }).join('') : alert(editable ? 'Master wilayah lembaga sudah tersedia. Tambahkan RW pertama melalui tombol Tambah RW, lalu isi RT di dalam RW tersebut.' : 'Belum ada RW yang ditetapkan oleh Admin lembaga.', 'warn')}</section>`
  }
  function territoryRecapHtml(title = 'Rekap identitas Daerah / RW / RT') {
    const rows = territoryReportRows()
    return `<section class="card"><h3>${esc(title)}</h3><p class="caption">Setiap tingkat menampilkan subtotal sendiri: Daerah, RW, lalu rincian RT. Domisili Non-daerah direkap terpisah.</p>${A.table(['Tingkat', 'Daerah', 'RW', 'RT', 'Muzakki', 'Mustahik', 'Total'], rows.map((x) => [esc(x.level), esc(x.areaName), esc(x.rwName || '—'), esc(x.rtName || '—'), x.muzakki, x.mustahik, x.muzakki + x.mustahik]))}</section>`
  }
  function openRwEditor(rwId = '') {
    if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat mengatur master wilayah')
    const rw = db.rws.find((x) => x.id === rwId && x.tenantId === currentTenantId())
    A.modal(rw ? 'Ubah RW' : 'Tambah RW', `<form data-v5-form="territory-rw-save" data-id="${esc(rwId)}">${A.fld('Nama / nomor RW', 'name', rw?.name || '', 'text', 'required')}${formButton(rw ? 'Simpan perubahan RW' : 'Tambah RW')}</form>`)
  }
  function openRtEditor(rwId = '', rtId = '') {
    if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat mengatur master wilayah')
    const rt = db.rts.find((x) => x.id === rtId && x.tenantId === currentTenantId())
    const rws = rwsFor(currentTenantId(), areaFor()?.id)
    const selectedRw = rt?.rwId || rwId
    A.modal(rt ? 'Ubah RT' : 'Tambah RT', `<form data-v5-form="territory-rt-save" data-id="${esc(rtId)}"><div class="grid-form">${A.sel('RW induk', 'rwId', rws.map((x) => [x.id, x.name]), selectedRw)}${A.fld('Nama / nomor RT', 'name', rt?.name || '', 'text', 'required')}</div>${formButton(rt ? 'Simpan perubahan RT' : 'Tambah RT')}</form>`)
  }
  function tenantPageV5() {
    const t = A.tenant()
    const area = areaFor(t.id)
    const canEdit = activeUser()?.role === 'Admin'
    const locationSummary = `<div class="tenant-location-facts"><div><small>Daerah</small><b>${esc(area?.name || t.daerah || 'Belum ditetapkan')}</b></div><div><small>Kelurahan / Desa</small><b>${esc(t.kelurahan || 'Belum ditetapkan')}</b></div><div><small>Kecamatan</small><b>${esc(t.kecamatan || 'Belum ditetapkan')}</b></div><div><small>Kota / Kabupaten</small><b>${esc(t.city || 'Belum ditetapkan')}</b></div><div><small>Provinsi</small><b>${esc(t.province || 'Belum ditetapkan')}</b></div><div><small>Kode Pos</small><b>${esc(t.postalCode || '—')}</b></div></div>`
    if (!canEdit) return `${A.boxhead('Profil Lembaga', 'Tampilan baca saja untuk Pengurus. Admin lembaga mengelola identitas, lokasi, peta dan galeri foto.')}<section class="card tenant-public-profile"><div class="tenant-public-profile-heading">${tenantBrandMarkup(t, 'profile')}<div><span class="tenant-code-label">ID UNIK LEMBAGA</span><b class="tenant-public-code">${esc(t.publicCode || t.id)}</b></div></div><div class="tenant-join-address"><b>Alamat lengkap</b><p>${esc(tenantFullAddress(t))}</p></div>${locationSummary}${tenantMapMarkup(t)}${tenantGalleryMarkup(t)}</section>${territoryTreeHtml(t.id, false)}${territoryRecapHtml()}`
    const galleryUrls = (t.gallery || []).map((photo) => `${photo.url}${photo.caption ? ` | ${photo.caption}` : ''}`).join('\n')
    const requiredAddress = A.textarea('Alamat jalan, nomor, dan patokan lengkap', 'address', t.address || '').replace('<textarea ', '<textarea required ')
    return `${A.boxhead('Kelola Lembaga dan Master Wilayah', 'Perbarui identitas lembaga, logo, ID publik, alamat lengkap, lokasi peta simulasi, dan foto yang akan dilihat warga.')}<div class="tenant-profile-layout"><section class="card"><div class="tenant-profile-brand-preview">${tenantBrandMarkup(t, 'profile')}</div><div class="tenant-profile-card-head"><div><h3>Identitas dan lokasi lembaga</h3><p class="caption">ID unik dibuat otomatis saat lembaga didaftarkan dan tetap sama ketika nama lembaga diubah.</p></div><div class="tenant-profile-code"><small>ID Lembaga</small><b class="mono">${esc(t.publicCode || t.id)}</b></div></div><form data-v5-form="tenant-profile"><div class="grid-form">
      ${A.fld('Nama lembaga', 'name', t.name, 'text', 'required')}
      ${A.fld('Daerah / kawasan', 'daerah', area?.name || t.daerah || '', 'text', 'required')}
      ${A.fld('Kelurahan / Desa', 'kelurahan', t.kelurahan || '', 'text')}
      ${A.fld('Kecamatan', 'kecamatan', t.kecamatan || '', 'text')}
      ${A.fld('Kota / Kabupaten', 'city', t.city || '', 'text', 'required')}
      ${A.fld('Provinsi', 'province', t.province || '', 'text', 'required')}
      ${A.fld('Kode Pos', 'postalCode', t.postalCode || '', 'text')}
      ${A.fld('Telepon lembaga', 'phone', t.phone || '', 'tel')}
      ${A.fld('Email lembaga', 'email', t.email || '', 'email')}
      ${A.fld('URL logo lembaga', 'logoUrl', t.logoUrl || '', 'url', 'placeholder="https://contoh.id/logo-lembaga.png" autocomplete="url"')}
      ${requiredAddress}
      ${A.fld('Latitude (opsional)', 'latitude', t.latitude ?? '', 'number', 'step="any" placeholder="Contoh: -1.123456"')}
      ${A.fld('Longitude (opsional)', 'longitude', t.longitude ?? '', 'number', 'step="any" placeholder="Contoh: 104.123456"')}
      ${A.textarea('URL foto lembaga (satu foto per baris)', 'galleryUrls', galleryUrls)}
    </div><p class="caption">URL logo: tempel tautan gambar lembaga (HTTPS disarankan). Karena prototype belum memiliki backend, file tidak diunggah; logo ditampilkan dari URL yang Anda masukkan. Untuk ikut tersimpan pada PNG, server gambar harus mengizinkan CORS dari alamat aplikasi. Tanpa izin tersebut, logo dapat terlihat di halaman tetapi browser membatasi penyematannya ke PNG. Kosongkan URL untuk menghapus logo. Format galeri: tempel URL gambar HTTPS pada setiap baris. Keterangan opsional dapat ditulis setelah tanda |, misalnya https://contoh.id/foto-masjid.jpg | Tampak depan. Gunakan foto yang memang dimiliki atau diizinkan oleh lembaga.</p><div class="alert light">Koordinat hanya diperlukan untuk membuat tautan peta luar menuju titik tertentu. Peta ilustrasi di bawah tetap tampil sebagai simulasi jika koordinat belum diisi. ID unik tidak berubah saat nama lembaga diedit.</div>${formButton('Simpan identitas, logo, lokasi & galeri')}</form></section><section class="card"><h3>Pratinjau informasi publik</h3><div class="mini-list"><div class="mini-item"><span>ID lembaga</span><b class="mono">${esc(t.publicCode || t.id)}</b></div><div class="mini-item"><span>Daerah</span><b>${esc(area?.name || 'Belum ditetapkan')}</b></div><div class="mini-item"><span>Jumlah RW</span><b>${rwsFor(t.id, area?.id).length}</b></div><div class="mini-item"><span>Jumlah RT</span><b>${db.rts.filter((x) => x.tenantId === t.id && x.active !== false).length}</b></div></div>${tenantMapMarkup(t)}${tenantGalleryMarkup(t)}<div class="alert light">Informasi ini akan ditampilkan pada pilihan lembaga di akun Muzakki. Periksa kembali nama, ID unik dan alamat agar Muzakki dapat membedakan lembaga yang namanya mirip.</div><div class="alert warn">Prototype masih menyimpan data di browser. Otorisasi pengelolaan galeri dan profil harus ditegakkan kembali pada API/server sebelum produksi.</div></section></div>${territoryTreeHtml(t.id, true)}${territoryRecapHtml()}`
  }
  // Directory filters are presentation-only. They read tenant-scoped identities and
  // master territory references without mutating survey, eligibility, or transaction data.
  function directoryFilterState(name, tenantId = currentTenantId()) {
    state.filters ||= {}
    const key = `${name}:${tenantId}`
    if (!state.filters[key]) {
      state.filters[key] = {
        domicile: 'all', rwId: '', rtId: '', search: '',
        asnaf: 'all', verification: 'all',
      }
    }
    return state.filters[key]
  }
  function resetDirectoryFilterState(name, tenantId = currentTenantId()) {
    state.filters ||= {}
    state.filters[`${name}:${tenantId}`] = {
      domicile: 'all', rwId: '', rtId: '', search: '',
      asnaf: 'all', verification: 'all',
    }
  }
  function directoryDomicileFilterMarkup(prefix, filters, tenantId = currentTenantId()) {
    const area = areaFor(tenantId)
    const rws = rwsFor(tenantId, area?.id)
    const domicileOptions = [
      ['all', 'Semua domisili'],
      ['warga_daerah', `Warga ${area?.name || 'daerah lembaga'}`],
      ['non_daerah', `Non-${area?.name || 'daerah'}`],
    ]
    if (!['all', 'warga_daerah', 'non_daerah'].includes(filters.domicile)) filters.domicile = 'all'
    const rwIds = new Set(rws.map((rw) => rw.id))
    if (!rwIds.has(filters.rwId) || filters.domicile === 'non_daerah') filters.rwId = ''
    const selectedRw = filters.rwId
    const rtRows = selectedRw
      ? rtsFor(tenantId, selectedRw).map((rt) => ({ ...rt, rwName: rws.find((rw) => rw.id === selectedRw)?.name || '' }))
      : rws.flatMap((rw) => rtsFor(tenantId, rw.id).map((rt) => ({ ...rt, rwName: rw.name })))
    if (!rtRows.some((rt) => rt.id === filters.rtId) || filters.domicile === 'non_daerah') filters.rtId = ''
    const disabled = filters.domicile === 'non_daerah' ? 'disabled' : ''
    const rwOptions = [['', 'Semua RW'], ...rws.map((rw) => [rw.id, rw.name])]
    const rtOptions = [['', 'Semua RT'], ...rtRows.map((rt) => [rt.id, `${rt.rwName} · ${rt.name}`])]
    return `<div class="grid-form cols3 directory-filter-grid">
      ${A.sel('Domisili', `${prefix}-domicile-filter`, domicileOptions, filters.domicile)}
      ${A.sel('RW', `${prefix}-rw-filter`, rwOptions, filters.rwId, disabled)}
      ${A.sel('RT', `${prefix}-rt-filter`, rtOptions, filters.rtId, disabled)}
    </div>`
  }
  function personMatchesDirectoryFilters(person, filters, tenantId = currentTenantId()) {
    const domicile = domicileParts(person, tenantId)
    if (filters.domicile === 'warga_daerah' && domicile.status !== 'warga_daerah') return false
    if (filters.domicile === 'non_daerah' && domicile.status !== 'non_daerah') return false
    if (filters.rwId && domicile.rw?.id !== filters.rwId) return false
    if (filters.rtId && domicile.rt?.id !== filters.rtId) return false
    return true
  }
  function muzakkiDirectoryItems(tenantId = currentTenantId()) {
    const personIds = new Set([
      ...db.muzakki.filter((item) => item.tenantId === tenantId).map((item) => item.personId),
      ...db.muzakkiMemberships.filter((item) => item.tenantId === tenantId).map((item) => item.personId),
    ].filter(Boolean))
    return [...personIds].map((personId) => ({
      card: cardRecordForPerson(tenantId, personId),
      p: db.persons.find((person) => person.id === personId && person.tenantId === tenantId),
    })).filter((item) => item.p)
  }
  function filteredMuzakkiDirectoryItems(tenantId = currentTenantId()) {
    const filters = directoryFilterState('muzakkiList', tenantId)
    const term = normalize(filters.search)
    return muzakkiDirectoryItems(tenantId).filter(({ p, card }) => {
      if (!personMatchesDirectoryFilters(p, filters, tenantId)) return false
      if (!term) return true
      const domicile = domicileParts(p, tenantId)
      const haystack = [
        p.name, p.phone, p.email, p.address, p.id, card?.cardCode, card?.id,
        domicile.status === 'warga_daerah' ? 'warga daerah' : 'non-daerah',
        domicile.area?.name, domicile.rw?.name, domicile.rt?.name,
      ].filter(Boolean).join(' ').toLowerCase()
      return haystack.includes(term)
    })
  }
  function muzakkiDirectoryTableMarkup(tenantId = currentTenantId()) {
    const items = filteredMuzakkiDirectoryItems(tenantId)
    const total = muzakkiDirectoryItems(tenantId).length
    return `<p class="caption">Menampilkan ${items.length.toLocaleString('id-ID')} dari ${total.toLocaleString('id-ID')} Muzakki pada Lembaga aktif.</p>${A.table(
      ['Nama / kontak', 'Tanggungan keluarga', 'Status domisili · Daerah / RW / RT', 'Alamat', 'Kode', 'Kartu / riwayat'],
      items.map((x) => [
        `<b>${esc(A.displayName(x.p))}</b><div class="tiny">${esc([x.p.phone, x.p.email].filter(Boolean).join(' · '))}</div>`,
        esc(familyDependentsSummary(x.p.familyDependents)),
        `${esc(domicileParts(x.p, tenantId).status === 'warga_daerah' ? 'Warga daerah' : 'Non-daerah')}<div class="tiny">${esc(domicileLabel(x.p, tenantId))}</div>`,
        esc(x.p.address || ''),
        `<span class="mono">${esc(x.card?.cardCode || 'Belum ada kartu')}</span><div class="tiny">ID ${esc(x.p.id)}</div>`,
        `<div class="actions"><button type="button" class="btn sm" data-v5-action="muzakki-card-view" data-id="${esc(x.p.id)}">Kartu QR</button><button type="button" class="btn sm" data-v5-action="muzakki-history" data-id="${esc(x.p.id)}">Riwayat</button></div>`,
      ]),
      'Tidak ada Muzakki yang sesuai dengan filter.',
    )}`
  }
  function renderMuzakkiDirectoryTable() {
    const target = $('muzakki-table')
    if (target) target.innerHTML = muzakkiDirectoryTableMarkup(currentTenantId())
  }
  const MUSTAHIK_ASNAF_FILTER_OPTIONS = [
    ['FAKIR', 'FAKIR'], ['MISKIN', 'MISKIN'], ['MUALAF', 'MUALAF'],
    ['IBNU SABIL', 'IBNU SABIL'], ['FISABILILLAH', 'FISABILILLAH'],
    ['GHARIMIN', 'GHARIMIN'], ['RIQAB', 'RIQAB'], ['AMIL', 'AMIL'],
    ['CUKUP LAYAK', 'CUKUP LAYAK'], ['__UNCLASSIFIED__', 'Belum diklasifikasi'],
  ]
  const MUSTAHIK_VERIFICATION_LABELS = {
    calon: 'Calon / belum diverifikasi',
    terverifikasi: 'Terverifikasi',
    ditolak: 'Ditolak',
  }
  function mustahikDirectoryAsnafValue(mustahik) {
    return String(mustahik?.finalStatus || mustahik?.asnaf || '').trim().toUpperCase() || '__UNCLASSIFIED__'
  }
  function mustahikDirectoryItems(tenantId = currentTenantId()) {
    return db.mustahiks.filter((mustahik) => mustahik.tenantId === tenantId).map((mustahik) => ({
      m: mustahik,
      p: db.persons.find((person) => person.id === mustahik.personId && person.tenantId === tenantId) || null,
    }))
  }
  function mustahikMatchesDirectoryFilters(mustahik, person, filters, tenantId = currentTenantId()) {
    const domicile = mustahikDomicileParts(mustahik, person, tenantId)
    if (filters.domicile === 'warga_daerah' && domicile.status !== 'warga_daerah') return false
    if (filters.domicile === 'non_daerah' && domicile.status !== 'non_daerah') return false
    if (filters.rwId && domicile.rw?.id !== filters.rwId) return false
    if (filters.rtId && domicile.rt?.id !== filters.rtId) return false
    return true
  }
  function filteredMustahikDirectoryItems(tenantId = currentTenantId()) {
    const filters = directoryFilterState('mustahikList', tenantId)
    const term = normalize(filters.search)
    return mustahikDirectoryItems(tenantId).filter(({ m, p }) => {
      if (!mustahikMatchesDirectoryFilters(m, p, filters, tenantId)) return false
      if (filters.asnaf !== 'all' && mustahikDirectoryAsnafValue(m) !== filters.asnaf) return false
      if (filters.verification !== 'all' && String(m.status || '') !== filters.verification) return false
      if (!term) return true
      const haystack = [
        p?.name, p?.address, p?.phone, p?.email, p?.id,
        m.id, m.registrationId, m.finalStatus, m.asnaf, m.asnafRoute,
        m.region, m.rt, m.status,
      ].filter(Boolean).join(' ').toLowerCase()
      return haystack.includes(term)
    })
  }
  function mustahikDetailField(label, value, full = false) {
    return `<div class="field${full ? ' full' : ''}"><label>${esc(label)}</label><div class="readonly-value">${esc(value || '—')}</div></div>`
  }
  function showMustahikDetail(m) {
    const p = m && db.persons.find((item) => item.id === m.personId && item.tenantId === currentTenantId())
    if (!m || !p) throw new Error('Data survei atau identitas Mustahik tidak ditemukan pada lembaga aktif.')
    const domicile = mustahikDomicileParts(m, p, currentTenantId())
    const route = m.asnafRoute || (m.mualafRoute ? 'MUALAF' : '')
    const fields = [
      mustahikDetailField('ID Pendaftaran', m.registrationId),
      mustahikDetailField('Nama lengkap', A.displayName(p)),
      mustahikDetailField('Nomor HP', p.phone),
      mustahikDetailField('NIK', p.nik),
      mustahikDetailField('Tempat lahir', p.birthPlace),
      mustahikDetailField('Tanggal lahir', p.birthDate),
      mustahikDetailField('Alamat lengkap', p.address, true),
      mustahikDetailField('Status domisili (dari kolom H)', domicile.statusLabel),
      mustahikDetailField('RW (dari kolom H)', domicile.rw?.name || '—'),
      mustahikDetailField('RT (dari kolom H)', domicile.rt?.name || '—'),
      mustahikDetailField('Wilayah penilaian (kolom H)', mustahikRegionLabel(m.region, currentTenantId())),
      mustahikDetailField('Pekerjaan (kolom K)', m.job),
      mustahikDetailField('Penghasilan rata-rata / bulan (kolom L)', m.incomeBand),
      mustahikDetailField('Nominal penghasilan', m.income === null || m.income === undefined ? '—' : money(m.income)),
      mustahikDetailField('Jumlah tanggungan (kolom M)', m.dependents),
      mustahikDetailField('Tempat tinggal (kolom I)', m.housing),
      mustahikDetailField('Status pernikahan (kolom J)', m.marital),
      mustahikDetailField('Jalur Asnaf lain (kolom Q)', route || 'Tidak dipilih'),
      mustahikDetailField('Awal Mualaf', m.awalMualaf),
      mustahikDetailField('Status verifikasi', MUSTAHIK_VERIFICATION_LABELS[m.status] || m.status),
      mustahikDetailField('Skor sementara / total', `${Number(m.score || 0)} / 500`),
      mustahikDetailField('Jalur F/M (P)', m.jalurFM || 'Kosong'),
      mustahikDetailField('Final status (R)', m.finalStatus || m.asnaf || 'Belum diklasifikasi'),
      mustahikDetailField('Catatan survei / justifikasi (kolom S)', m.surveyNote, true),
    ].join('')
    const reviewWarning = domicile.status === 'perlu_dipetakan'
      ? alert('Data wilayah lama perlu dipetakan ulang sebelum perubahan survei disimpan.', 'warn')
      : ''
    const cardAction = m.status === 'terverifikasi'
      ? `${actionFor('Pratinjau kartu', 'mustahik-card-view-v5', m.id)}${m.cardIssuedAt ? '<span class="tag ok">Kartu sudah diterbitkan</span>' : `${actionFor('Mulai handshake WA', 'mustahik-wa-start-v5', m.id, 'primary')}${actionFor('Terbitkan Email / lokal', 'mustahik-card-issue-v5', m.id)}`}`
      : '<span class="caption">Kartu tersedia setelah status terverifikasi.</span>'
    A.modal('Detail survei calon mustahik', `<div class="grid-form cols3">${fields}</div>${reviewWarning}<div class="form-actions">${cardAction}${actionFor('Edit survei', 'mustahik-edit-confirm-v5', m.id)}<button type="button" class="btn" data-modal-close>Tutup</button></div>`, true)
  }
  function mustahikDirectoryTableMarkup(tenantId = currentTenantId()) {
    const items = filteredMustahikDirectoryItems(tenantId)
    const total = mustahikDirectoryItems(tenantId).length
    const rows = items.map(({ m, p }) => {
      const domicile = mustahikDomicileParts(m, p, tenantId)
      return [
        `<b>${esc(A.displayName(p))}</b><div class="tiny">${esc(p?.address || '')}</div>`,
        `<span class="mono">${esc(m.registrationId || 'Belum diterbitkan')}</span>`,
        `${esc(domicile.statusLabel || 'Belum ditentukan')}<div class="tiny">${esc([domicile.rw?.name, domicile.rt?.name].filter(Boolean).join(' · ') || '—')}</div>`,
        esc(mustahikRegionLabel(m.region, tenantId)),
        `<span class="tiny">${esc(m.incomeBand || 'Belum diisi')} · ${esc(m.housing || '—')} · ${esc(m.marital || '—')}</span><div class="tiny">${esc(m.dependents || 'Belum diisi')} tanggungan</div>`,
        `<b>${Number(m.score || 0)}</b> / 500<div class="tiny">R: ${esc(m.finalStatus || m.asnaf || 'Belum diklasifikasi')} · Q: ${esc(m.asnafRoute || (m.mualafRoute ? 'MUALAF' : '—'))}</div>`,
        statusPill(m.status),
        `${actionFor('Detail', 'mustahik-detail-v5', m.id, 'sm')}${m.status === 'terverifikasi' ? `${actionFor('Pratinjau', 'mustahik-card-view-v5', m.id, 'sm')}${m.cardIssuedAt ? '<span class="tag ok">Terbit</span>' : actionFor('Kirim WA', 'mustahik-wa-start-v5', m.id, 'sm primary')}` : actionFor('Verifikasi', 'mustahik-verify-v5', m.id, 'sm primary')}`,
      ]
    })
    return `<p class="caption">Menampilkan ${items.length.toLocaleString('id-ID')} dari ${total.toLocaleString('id-ID')} data pada Lembaga aktif.</p>${A.table(
      ['Nama', 'ID Pendaftaran', 'Domisili administratif', 'Wilayah penilaian (kolom H)', 'Input penilaian', 'Skor / asnaf · Q', 'Status verifikasi', 'Aksi'],
      rows,
      'Tidak ada calon / penerima Mustahik yang sesuai dengan filter.',
    )}`
  }
  function renderMustahikDirectoryTable() {
    const target = $('mustahik-directory-table')
    if (target) target.innerHTML = mustahikDirectoryTableMarkup(currentTenantId())
  }

  function muzakkiPageV5() {
    const tenantId = currentTenantId()
    const filters = directoryFilterState('muzakkiList', tenantId)
    // Preserve the existing per-tenant membership/card source; filters only narrow this view.
    const list = muzakkiDirectoryItems(tenantId)
    const residents = list.filter((x) => domicileParts(x.p, tenantId).status === 'warga_daerah').length
    const nonResidents = list.length - residents
    const territoryRows = territoryReportRows().filter((x) => x.muzakki > 0)
    return `${A.boxhead('Data Muzakki Walk-in', 'Admin lembaga mengelola identitas dan kartu. Operator / Amil membantu pendataan warga; QR kartu selalu terikat pada lembaga aktif.', action('👤+ Tambah Muzakki', 'operator-person-new', 'primary'))}<div class="cards">${A.stat('Muzakki lembaga', list.length, 'Data lembaga aktif')}${A.stat('Warga daerah', residents, 'Memiliki relasi RW dan RT')}${A.stat('Non-daerah', nonResidents, 'Di luar daerah lembaga')}${A.stat('RT berisi Muzakki', new Set(list.map((x) => x.p.rtId).filter(Boolean)).size, 'Untuk rekap wilayah')}</div><section class="card"><h3>Rekap Muzakki per Daerah / RW / RT</h3>${A.table(['Tingkat', 'Daerah', 'RW', 'RT', 'Jumlah Muzakki'], territoryRows.map((x) => [esc(x.level), esc(x.areaName), esc(x.rwName || '—'), esc(x.rtName || '—'), x.muzakki]))}</section><section class="card directory-list-card"><div class="card-top"><div><h3>Daftar Muzakki</h3><p class="caption">Pilah domisili dan wilayah dari master Lembaga aktif, atau cari identitas/kartu.</p></div><input class="search" id="muzakki-list-search" aria-label="Cari Muzakki" placeholder="Cari nama, HP, email, ID atau kode kartu" value="${esc(filters.search)}"></div>${directoryDomicileFilterMarkup('muzakki-list', filters, tenantId)}<div class="form-actions">${action('Reset filter', 'muzakki-list-filter-reset', 'sm')}</div><div id="muzakki-table">${muzakkiDirectoryTableMarkup(tenantId)}</div></section>`
  }
  function muzakkiRegisterModal() {
    state.page = 'login'
    state.authView = 'register-muzakki'
    state.modal = null
    A.render()
  }
  function submitMuzakkiRegistration() {
    throw new Error('Pendaftaran akun Muzakki harus dilakukan melalui formulir akun mandiri agar kontak diverifikasi dengan OTP.')
  }
  function setOperatorAmount(form) { setTransactionAmount(form) }
  function setSelfTransactionAmount(form) { setTransactionAmount(form) }

  function counterIdentityInfo(person) {
    const mustahik = person ? mustahikRecordForPerson(person.id, currentTenantId()) : null
    if (mustahik) return { kind: 'mustahik', label: `Mustahik${mustahik.finalStatus || mustahik.asnaf ? ` · ${mustahik.finalStatus || mustahik.asnaf}` : ''}`, record: mustahik }
    const isMuzakki = person && ([...(db.muzakki || []), ...(db.muzakkiMemberships || [])].some((item) => item.tenantId === currentTenantId() && item.personId === person.id))
    return { kind: 'muzakki', label: isMuzakki ? 'Muzakki terdaftar' : 'Identitas non-Mustahik', record: null }
  }
  function syncCounterPersonMode(form, person) {
    if (!form) return
    const info = counterIdentityInfo(person)
    const isMustahik = info.kind === 'mustahik'
    form.dataset.counterPersonKind = isMustahik ? 'mustahik' : person ? 'muzakki' : 'new'
    form.dataset.counterPersonId = person?.id || ''
    const family = form.querySelector('[data-counter-family-fields]')
    if (family) {
      if (isMustahik) setFamilyDependentsEditor(form, null)
      family.hidden = isMustahik
      family.querySelectorAll('input, select, textarea, button').forEach((control) => { control.disabled = isMustahik })
      if (!isMustahik) setFamilyDependentsEditor(form, person?.familyDependents || null)
    }
    const shared = form.querySelector('[data-shared-transaction="yes"]')
    if (shared) shared.dataset.syncFitrahCount = isMustahik ? 'no' : 'yes'
    const note = form.querySelector('[data-counter-person-note]')
    if (note) note.innerHTML = isMustahik
      ? `<b>${esc(info.label)}</b>. Karena terdaftar sebagai penerima zakat, rincian konter hanya menyediakan Fidyah, Kafarat, dan Infak/Sedekah; semua jenis zakat dinonaktifkan.`
      : person
        ? `<b>${esc(info.label)}</b>. Pilihan zakat dan pembayaran lain mengikuti kategori transaksi yang dipilih.`
        : 'Pilih identitas terdaftar atau masukkan data pembayar baru.'
    updateSharedTransactionForm(form)
  }
  function renderCounterMuzakkiSearch(query = '') {
    const target = $('counter-muzakki-search-results')
    if (!target) return
    const term = normalize(query)
    if (!term) { target.innerHTML = '<small>Ketik nama, nomor HP, email, kode kartu, atau ID identitas untuk mencari Muzakki maupun Mustahik pada lembaga aktif.</small>'; return }
    const phoneTerm = String(query || '').replace(/\D/g, '').length >= 5 ? normalizeCardPhone(query) : ''
    const matches = A.scoped('persons').map((person) => ({ person, card: cardRecordForPerson(currentTenantId(), person.id), identity: counterIdentityInfo(person) }))
      .filter(({ person, card }) => {
        const textMatch = [person.name, person.email, person.id, card?.cardCode, card?.id].some((value) => normalize(value).includes(term))
        const phoneMatch = phoneTerm && normalizeCardPhone(person.phone).includes(phoneTerm)
        return textMatch || phoneMatch || normalize(person.phone).includes(term)
      })
      .slice(0, 12)
    target.innerHTML = matches.length ? matches.map(({ person, card, identity }) => `<button type="button" class="counter-muzakki-result" data-v5-action="counter-muzakki-select" data-id="${esc(person.id)}"><b>${esc(A.displayName(person))}</b><span>${esc(identity.label)} · ${esc([person.phone, person.email].filter(Boolean).join(' · ') || 'Tanpa kontak')}</span><small>${esc(card?.cardCode || (identity.kind === 'mustahik' ? 'Data Mustahik' : 'Tanpa kartu Muzakki'))} · ID ${esc(person.id)}</small></button>`).join('') : '<div class="alert light">Tidak ditemukan di lembaga aktif. Periksa ejaan/kontak atau pilih Input data baru.</div>'
  }
  function selectCounterMuzakki(personId) {
    const person = db.persons.find((item) => item.id === personId && item.tenantId === currentTenantId())
    if (!person) throw new Error('Identitas tidak ditemukan pada lembaga aktif')
    const form = document.querySelector('[data-v5-form="operator-transaction"]')
    if (!form) throw new Error('Form input transaksi konter tidak tersedia')
    const selector = form.elements.personId
    if (selector) selector.value = person.id
    for (const key of ['name', 'phone', 'email', 'address']) { const input = form.elements[key]; if (input) input.value = person[key] || '' }
    if (form.elements.domicileStatus) form.elements.domicileStatus.value = person.domicileStatus || 'non_daerah'
    syncCounterPersonMode(form, person)
    refreshDomicileControls(form, { rwId: person.rwId, rtId: person.rtId })
    const identity = counterIdentityInfo(person)
    const results = $('counter-muzakki-search-results')
    if (results) results.innerHTML = `<div class="alert ok">${esc(identity.label)} dipilih: <b>${esc(A.displayName(person))}</b> · ${esc(cardRecordForPerson(currentTenantId(), person.id)?.cardCode || (identity.kind === 'mustahik' ? 'Data Mustahik' : 'Kartu belum diterbitkan'))}</div>`
    const qr = $('counter-muzakki-qr-token'); if (qr) qr.value = ''
  }
  function lookupCounterMuzakkiQr() {
    const token = String($('counter-muzakki-qr-token')?.value || '').trim()
    if (!token) throw new Error('Tempel atau pindai token QR kartu Muzakki terlebih dahulu')
    const result = lookupMuzakkiCard(token, currentTenantId())
    selectCounterMuzakki(result.person.id)
    A.toast(`Kartu cocok: ${A.displayName(result.person)}`, 'success')
  }
  function openOperatorTransactionModal() {
    const period = currentPeriod()
    if (!period) throw new Error('Lembaga belum membuka periode zakat')
    const people = A.scoped('persons').map((person) => { const identity = counterIdentityInfo(person); return [person.id, `${A.displayName(person)} · ${identity.label} · ${person.phone || person.email || 'tanpa kontak'}`] })
    A.modal('Input transaksi konter', `<form data-v5-form="operator-transaction">
      <div class="counter-muzakki-lookup"><div class="field"><label for="counter-muzakki-search">Cari Muzakki / Mustahik terdaftar</label><input id="counter-muzakki-search" type="search" autocomplete="off" placeholder="Nama · No. HP · Email · Kode / ID identitas"></div><div id="counter-muzakki-search-results" class="counter-muzakki-results"><small>Ketik nama, nomor HP, email, kode kartu, atau ID identitas untuk mencari Muzakki maupun Mustahik pada lembaga aktif.</small></div><div class="field"><label for="counter-muzakki-qr-token">Scan QR kartu Muzakki</label><div class="scan-inline"><input id="counter-muzakki-qr-token" name="muzakkiQrToken" type="text" placeholder="Tempel token QR kartu Muzakki"><button type="button" class="btn" data-v5-action="muzakki-qr-lookup">Cari QR</button><button type="button" class="btn" data-v5-action="muzakki-camera-start">Kamera</button><button type="button" class="btn" data-qr-image-trigger="counter-muzakki-qr-image">Unggah gambar QR</button><input id="counter-muzakki-qr-image" class="qr-image-input" type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-qr-image-scan="muzakki-card" hidden></div><video id="muzakki-camera" class="camera-preview" playsinline muted hidden></video><small class="caption">QR kartu harus berasal dari lembaga aktif. Kartu lembaga lain akan ditolak.</small></div></div>
      <div class="grid-form">
        ${A.sel('Identitas terdaftar (opsional)', 'personId', [['', 'Input data baru'], ...people], '')}
        ${A.fld('Nama lengkap', 'name', '', 'text', 'required')}${A.fld('Nama panggilan / penanda (opsional)', 'callName', '', 'text', 'autocomplete="nickname"')}${A.fld('Nomor HP / WhatsApp', 'phone', '', 'tel')}${A.fld('Email', 'email', '', 'email')}
        <div data-domicile-fields>${domicileFieldMarkup(null, currentTenantId())}</div>${A.textarea('Alamat lengkap', 'address', '')}
      </div>
      <div data-counter-person-note class="alert light">Pilih identitas terdaftar atau masukkan data pembayar baru. Nomor HP / WhatsApp dan email bersifat opsional. Input konter tidak menjalankan OTP; petugas mengonfirmasi identitas serta perubahan kontak secara langsung dan tatap muka dengan warga yang hadir.</div>
      <div data-counter-family-fields>${familyDependentsFields(null)}</div>
      ${transactionCalculatorFields('operator', 1, String(A.rule()?.moneyRate || 45000))}
      <div class="alert light">Transaksi konter disimpan sebagai Pending. Operator tidak menerima uang dan tidak mengesahkan pembayaran. Pembayar diarahkan ke meja Amil untuk scan QR.</div>
      ${A.textarea('Catatan (opsional)', 'note', '')}${transactionFormActionMarkup()}
    </form>`, true)
    const form = document.querySelector('[data-v5-form="operator-transaction"]')
    if (form) { form.dataset.defaultFitrahCount = '1'; syncCounterPersonMode(form, null); updateSharedTransactionForm(form) }
  }

  function validateCounterCategoriesForPerson(person, data) {
    if (!person || !mustahikRecordForPerson(person.id, currentTenantId())) return true
    const lines = parseTransactionLineData(data)
    const invalid = lines.filter((line) => !MUSTAHIK_COUNTER_CATEGORIES.has(String(line.category || '').trim()))
    if (invalid.length) throw new Error('Identitas ini terdaftar sebagai Mustahik. Transaksi konter hanya dapat memuat Fidyah, Kafarat, dan Infak/Sedekah; Zakat Fitrah, Zakat Maal, dan Zakat Profesi tidak diperbolehkan.')
    return true
  }

  async function submitOperatorTransaction(d) {
    if (!['Operator', 'Amil'].includes(activeUser()?.role)) throw new Error('Hanya Operator atau Amil yang dapat membuat transaksi konter')
    const period = currentPeriod()
    if (!period || ['ditutup', 'closed', 'selesai'].includes(String(period.status || '').toLowerCase())) throw new Error('Periode tidak menerima transaksi baru')
    let person = d.personId ? db.persons.find((x) => x.id === d.personId && x.tenantId === currentTenantId()) : null
    if (d.personId && !person) throw new Error('Identitas tidak ditemukan pada lembaga aktif')
    let selectedByName = false
    if (!person) {
      const identity = window.__SIZISNUR_IDENTITY
      if (identity) {
        const decision = await identity.resolve(currentTenantId(), d.name)
        if (decision.cancelled) return
        if (decision.same) { person = decision.person; selectedByName = true }
        else d.callName = decision.callName
      }
    }
    const isMustahik = Boolean(person && mustahikRecordForPerson(person.id, currentTenantId()))
    validateIdentityContactFormats(d.phone, d.email)
    validateCounterCategoriesForPerson(person, d)
    const submittedFamily = isMustahik ? null : parseFamilyDependents(d)
    const isNewPerson = !person
    if (!person) {
      if (!d.name.trim() || !d.address.trim()) throw new Error('Nama dan alamat lengkap wajib diisi')
      
      person = { id: newId('PS'), tenantId: currentTenantId(), callName: d.callName || '' }
    }
    if (oneTxPerTenantPeriod(null, currentTenantId(), period.id, person.id)) throw new Error('Identitas ini sudah memiliki transaksi aktif pada lembaga dan periode ini')
    const effectiveFamily = isMustahik ? null : submittedFamily || person.familyDependents || null
    if (effectiveFamily) synchronizeFitrahData(d, familyDependentsCount(effectiveFamily))
    const payment = transactionPaymentFromData(d, A.rule(), period)
    const jiwa = payment.jiwa
    const payerType = transactionPayerTypeFromLines(payment.lines)
    const hasZakat = payment.lines.some((line) => ZAKAT_TRANSACTION_CATEGORIES.has(line.category))
    if (submittedFamily) person.familyDependents = submittedFamily
    if (d.domicileStatus) applyDomicile(person, d, currentTenantId())
    const updatedIdentity = selectedByName ? {} : { name: String(d.name || '').trim() || person.name, phone: String(d.phone || '').trim(), email: String(d.email || '').trim(), address: String(d.address || '').trim() || person.address || '' }
    if (Object.keys(updatedIdentity).length) { validateTenantMuzakkiContacts(currentTenantId(), updatedIdentity, isNewPerson ? null : person.id); Object.assign(person, updatedIdentity) }
    let issuedCard = null
    if (isNewPerson) {
      db.persons.push(person)
      if (hasZakat) {
        const issued = ensureMuzakkiCard(person, 'counter')
        issuedCard = issued.card
        if (issued.created) simulateMuzakkiCardDelivery(person, issued.card)
      }
    } else if (hasZakat) {
      issuedCard = cardRecordForPerson(currentTenantId(), person.id)
    }
    const owner = activeUser(), seq = db.transactions.filter((x) => x.tenantId === currentTenantId()).length + 1
    const serial = `${owner.role === 'Amil' ? 'AM' : 'OP'}-${String(seq).padStart(6, '0')}`
    const createdAt = timestamp()
    const tx = {
      id: newId('TR'), tenantId: currentTenantId(), periodId: period.id, serial, personId: person.id,
      recordedBy: owner.id, handledBy: null, operatorId: owner.id, assignedAmilId: null, jiwa,
      lines: payment.lines, paymentEstimate: { due: payment.estimate.dueMoney, dueRice: payment.estimate.dueRice, paid: payment.paidMoney, paidRice: payment.paidRice, excessAllocated: payment.excessAllocatedMoney, excessAllocatedRice: payment.excessAllocatedRice, method: 'shared-multi-line-calculator', breakdown: payment.breakdown },
      source: 'counter', sourceLabel: formatTransactionSourceLabel(owner.role === 'Amil' ? 'amil' : 'operator', owner.name), createdAt, expiresAt: transactionExpiryFrom(createdAt),
      status: 'pending', note: d.note || '', payerType, muzakkiCardId: isNewPerson && issuedCard ? issuedCard.id : null,
    }
    db.transactions.push(tx)
    db.notifications.push({ id: newId('NT'), tenantId: currentTenantId(), personId: person.id, channel: 'app', status: 'lokal', date: dateToday(), subject: `Konfirmasi rencana ${payerType === 'muzakki' ? 'zakat' : 'pembayaran / donasi'} ${serial}`, message: `${A.displayName(person)}, transaksi Anda telah dicatat di ${A.tenant().name} dengan status Pending. Segera tunjukkan QR ke meja Amil; verifikasi harus selesai maksimal 2 jam sejak dibuat, yaitu ${new Date(tx.expiresAt).toLocaleString('id-ID')}.` })
    A.aud('TRANSAKSI_PENDING', `${owner.role} membuat transaksi konter ${serial} sebagai Pending${payment.excessAllocatedMoney || payment.excessAllocatedRice ? `; kelebihan dialihkan ke infak/sedekah: ${money(payment.excessAllocatedMoney)} dan ${kilos(payment.excessAllocatedRice)}` : ''}`)
    enqueueSync('transaction.pending', { transactionId: tx.id, tenantId: tx.tenantId })
    state.modal = null
    A.persist()
    A.render()
    showReceiptV5(tx)
  }
  function operatorPersonModal() {
    A.modal('Registrasi Muzakki konter', `<form data-v5-form="operator-person"><div class="grid-form">${A.fld('Nama lengkap', 'name', '', 'text', 'required')}${A.fld('Nomor HP / WhatsApp', 'phone', '', 'tel')}${A.fld('Email', 'email', '', 'email')}<div data-domicile-fields>${domicileFieldMarkup(null, currentTenantId())}</div>${A.textarea('Alamat lengkap', 'address', '')}</div>${familyDependentsFields(null)}<div class="alert light">Nomor HP / WhatsApp dan email bersifat opsional. Formulir konter tidak mengirim OTP atau SMS; petugas mengonfirmasi identitas dan kontak langsung secara tatap muka dengan orang yang hadir. Bila diisi, format kontak harus valid dan tidak boleh sama dengan kontak Muzakki lain pada lembaga ini.</div><div class="alert light">Jika tidak ada Operator, Amil boleh memakai formulir ini dan melanjutkan ke verifikasi QR.</div>${formButton('Simpan data Muzakki')}</form>`)
  }

  function reportContext() {
    const periodId = state.filters.reportPeriod || currentPeriod()?.id
    const period = A.scoped('periods').find((x) => x.id === periodId) || currentPeriod()
    const allTransactions = A.scoped('transactions').filter((x) => x.periodId === period?.id)
    const txs = allTransactions.filter((x) => statusActive(x.status))
    const verifiedTx = txs.filter((x) => ['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(x.status))
    const deposits = A.scoped('deposits').filter((x) => x.periodId === period?.id)
    const distributions = A.scoped('distributions').filter((x) => x.periodId === period?.id)
    const mustahiks = A.scoped('mustahiks').filter((x) => x.status === 'terverifikasi')
    return {
      period, txs, allTransactions, verifiedTx, deposits, distributions, mustahiks,
      received: sum(txs, (x) => effectiveTotals(x).money), rice: sum(txs, (x) => effectiveTotals(x).rice),
      verified: sum(verifiedTx, (x) => effectiveTotals(x).money), verifiedRice: sum(verifiedTx, (x) => effectiveTotals(x).rice),
      sent: sum(distributions, 'money'), sentRice: sum(distributions, 'rice'),
    }
  }
  function territoryReportRows() {
    const groups = new Map()
    const addGroup = (level, areaName, rwName, rtName, kind) => {
      const key = `${level}|${areaName}|${rwName}|${rtName}`
      if (!groups.has(key)) groups.set(key, { level, areaName, rwName, rtName, muzakki: 0, mustahik: 0 })
      groups.get(key)[kind] += 1
    }
    const addPerson = (person, kind) => {
      if (!person) return
      const d = domicileParts(person, currentTenantId())
      if (d.status !== 'warga_daerah') {
        addGroup('Non-daerah', `Non-${d.area?.name || 'daerah'}`, '', '', kind)
        return
      }
      addGroup('Daerah', d.area.name, '', '', kind)
      addGroup('RW', d.area.name, d.rw.name, '', kind)
      addGroup('RT', d.area.name, d.rw.name, d.rt.name, kind)
    }
    const addMustahik = (mustahik) => {
      const person = A.person(mustahik.personId)
      const d = mustahikDomicileParts(mustahik, person, currentTenantId())
      if (d.status === 'warga_daerah') {
        addGroup('Daerah', d.area.name, '', '', 'mustahik')
        addGroup('RW', d.area.name, d.rw.name, '', 'mustahik')
        addGroup('RT', d.area.name, d.rw.name, d.rt.name, 'mustahik')
      } else if (d.status === 'non_daerah') {
        addGroup('Non-daerah', `Non-${d.area?.name || 'daerah'}`, '', '', 'mustahik')
      } else {
        const label = d.status === 'perlu_dipetakan' ? 'Perlu dipetakan' : 'Belum ditentukan'
        addGroup(d.status === 'perlu_dipetakan' ? 'Perlu dipetakan' : 'Belum diisi', label, '', '', 'mustahik')
      }
    }
    A.scoped('muzakki').forEach((x) => addPerson(A.person(x.personId), 'muzakki'))
    A.scoped('mustahiks').forEach(addMustahik)
    const order = { 'Daerah': 0, 'RW': 1, 'RT': 2, 'Non-daerah': 3, 'Belum diisi': 4, 'Perlu dipetakan': 5 }
    return [...groups.values()].sort((a, b) => a.areaName.localeCompare(b.areaName) || order[a.level] - order[b.level] || a.rwName.localeCompare(b.rwName) || a.rtName.localeCompare(b.rtName))
  }
  function reportsPageV5() {
    const m = reportContext()
    const categories = ['Zakat Fitrah', 'Zakat Maal', 'Zakat Profesi', 'Fidyah', 'Kafarat', 'Infak/Sedekah']
    const rows = categories.map((c) => [c, sum(m.txs, (x) => sum(x.lines.filter((l) => l.category === c && l.type === 'uang'), 'value')), sum(m.txs, (x) => sum(x.lines.filter((l) => l.category === c && l.type === 'beras'), 'value'))])
    const muzakki = A.scoped('muzakki').map((x) => ({ x, p: A.person(x.personId) })).filter((x) => x.p)
    const territoryRows = territoryReportRows()
    const type = state.filters.reportType || 'all'
    const receiptTable = `<section class="card"><h3>Rincian penghimpunan</h3>${A.table(['Nomor', 'Tanggal', 'Pihak pembayar', 'Sumber Input', 'Status', 'Uang', 'Beras'], m.txs.map((tx) => [esc(tx.serial), esc(new Date(tx.createdAt).toLocaleDateString('id-ID')), esc(`${transactionPayerLabel(tx)} · ${A.displayName(A.person(tx.personId))}`), transactionSourceMarkup(tx), statusPill(tx.status, 'transaction'), money(effectiveTotals(tx).money), kilos(effectiveTotals(tx).rice)]))}</section>`
    const cashTable = `<section class="card"><h3>Rincian serah terima dan rekening</h3>${A.table(['Kode setoran', 'Amil', 'Jumlah transaksi', 'Kas aktual', 'Rekening', 'Status'], m.deposits.map((x) => [esc(x.id), A.identityPeekUser(x.amilId), x.transactionIds.length, `${money(x.actualMoney ?? x.declaredMoney)} · ${kilos(x.actualRice ?? x.declaredRice)}`, `${money(x.bankMoney || 0)} · ${kilos(x.bankRice || 0)}`, statusPill(x.status, 'deposit')]))}</section>`
    const distributionTable = `<section class="card"><h3>Rincian distribusi</h3>${A.table(['Tanggal', 'Batch', 'Mustahik ID', 'Uang', 'Beras', 'Pelaksana'], m.distributions.map((x) => [esc(new Date(x.deliveredAt).toLocaleDateString('id-ID')), esc(db.batches.find((b) => b.id === x.batchId)?.name || '—'), esc(x.mustahikId), money(x.money), kilos(x.rice), A.identityPeekUser(x.deliveredBy)]))}</section>`
    const mustahikTable = `<section class="card"><h3>Daftar mustahik terverifikasi</h3>${A.table(['ID Mustahik', 'Nama', 'Status domisili / Daerah / RW / RT', 'Wilayah penilaian (kolom H)', 'Asnaf', 'Status'], m.mustahiks.map((x) => { const p = A.person(x.personId); const d = mustahikDomicileParts(x, p, currentTenantId()); return [esc(x.id), esc(A.displayName(p)), `${esc(d.statusLabel || 'Belum ditentukan')} · ${esc([d.rw?.name, d.rt?.name].filter(Boolean).join(' / ') || '—')}`, esc(mustahikRegionLabel(x.region, currentTenantId())), esc(x.finalStatus || x.asnaf || '—'), statusPill(x.status)] }))}</section>`
    const detail = type === 'receipt' ? receiptTable : type === 'cash' ? cashTable : type === 'distribution' ? distributionTable : type === 'mustahik' ? mustahikTable : `<div class="two-col"><section class="card"><h3>Rekap per jenis ZIS</h3>${A.table(['Jenis', 'Uang', 'Beras'], rows.map(([x, u, r]) => [esc(x), money(u), kilos(r)]))}</section><section class="card"><h3>Rekap identitas per Daerah / RW / RT</h3>${A.table(['Tingkat', 'Daerah', 'RW', 'RT', 'Muzakki', 'Mustahik', 'Total'], territoryRows.map((x) => [esc(x.level), esc(x.areaName), esc(x.rwName || '—'), esc(x.rtName || '—'), x.muzakki, x.mustahik, x.muzakki + x.mustahik]))}</section></div>${receiptTable}${cashTable}${distributionTable}${mustahikTable}`
    return `${A.boxhead('Laporan Periode dan Statistik', 'Rekap penghimpunan, rekonsiliasi, batch distribusi, penyaluran dan jejak audit untuk pemeriksaan serta evaluasi internal lembaga.', `<div class="actions">${action('Unduh CSV', 'export-report-csv', 'sm')}${action('Unduh XLSX', 'export-report-xlsx', 'sm primary')}${action('Cetak / PDF', 'export-report-pdf', 'sm')}</div>`)}<div class="cards">${A.stat('Penerimaan uang', money(m.received), 'Nilai transaksi non-batal')}${A.stat('Penerimaan beras', kilos(m.rice), 'Dicatat sebagai kilogram')}${A.stat('Disahkan Amil (Paid)', money(m.verified), 'Tahap penghimpunan; belum lulus rekonsiliasi Bendahara')}${A.stat('Sudah disalurkan', money(m.sent), 'Realisasi batch Relawan')}</div><section class="card"><h3>Filter laporan</h3><div class="grid-form">${A.sel('Periode', 'report-period', A.scoped('periods').map((p) => [p.id, window.__SIZISNUR_PERIOD_LABEL?.(p) || p.name]), m.period?.id || '')}${A.sel('Jenis laporan', 'report-type', [['all', 'Semua ZIS'], ['receipt', 'Penerimaan'], ['cash', 'Rekonsiliasi kas'], ['distribution', 'Distribusi'], ['mustahik', 'Mustahik dan wilayah']], type)}</div><p class="caption">Filter periode dan jenis laporan diterapkan pada tampilan serta berkas ekspor.</p></section>${detail}`
  }

  function mustahikPageV5() {
    const tenantId = currentTenantId()
    const list = A.scoped('mustahiks')
    const filters = directoryFilterState('mustahikList', tenantId)
    const count = (status) => list.filter((x) => (x.finalStatus || x.asnaf) === status).length
    const territoryRows = territoryReportRows().filter((x) => x.mustahik > 0)
    const verificationStatuses = [...new Set([
      ...Object.keys(MUSTAHIK_VERIFICATION_LABELS),
      ...list.map((item) => String(item.status || '')).filter(Boolean),
    ])]
    const verificationOptions = [
      ['all', 'Semua status verifikasi'],
      ...verificationStatuses.map((status) => [status, MUSTAHIK_VERIFICATION_LABELS[status] || status.replaceAll('_', ' ')]),
    ]
    const asnafOptions = [['all', 'Semua asnaf'], ...MUSTAHIK_ASNAF_FILTER_OPTIONS]
    if (!verificationStatuses.includes(filters.verification)) filters.verification = 'all'
    if (!['all', ...MUSTAHIK_ASNAF_FILTER_OPTIONS.map(([value]) => value)].includes(filters.asnaf)) filters.asnaf = 'all'
    return `${A.boxhead('Mustahik, Survei & Kelayakan', 'Kolom H adalah sumber tunggal wilayah dan domisili: kosong = belum ditentukan (skor 0), Non-[Daerah] = 50, dan Daerah/RW/RT = 100. Status domisili, RW, serta RT mengikuti pilihan H secara otomatis.', action('Tambah survei mustahik', 'mustahik-new', 'primary'))}<div class="cards">${A.stat('Data mustahik', list.length, 'Identitas tersimpan per lembaga')}${A.stat('Fakir', count('FAKIR'), 'Sesuai prioritas skor')}${A.stat('Miskin', count('MISKIN'), 'Sesuai prioritas skor')}${A.stat('Jalur asnaf lain', list.filter((x) => x.asnafRoute || x.mualafRoute).length, 'Berlaku ketika jalur F/M Cukup Layak')}</div><section class="card"><h3>Rekap Mustahik per Daerah / RW / RT</h3>${A.table(['Tingkat', 'Daerah', 'RW', 'RT', 'Jumlah Mustahik'], territoryRows.map((x) => [esc(x.level), esc(x.areaName), esc(x.rwName || '—'), esc(x.rtName || '—'), x.mustahik]))}</section><section class="card directory-list-card"><div class="card-top"><div><h3>Daftar calon / penerima Mustahik</h3><p class="caption">Pilah wilayah dari kolom H, asnaf hasil klasifikasi, dan status verifikasi.</p></div><input class="search" id="mustahik-list-search" aria-label="Cari calon atau penerima Mustahik" placeholder="Cari nama, No. HP, ID…" value="${esc(filters.search)}"></div>${directoryDomicileFilterMarkup('mustahik-list', filters, tenantId)}<div class="grid-form cols2 directory-filter-grid">${A.sel('Asnaf (hasil klasifikasi)', 'mustahik-list-asnaf-filter', asnafOptions, filters.asnaf)}${A.sel('Status verifikasi', 'mustahik-list-verification-filter', verificationOptions, filters.verification)}</div><div class="form-actions">${action('Reset filter', 'mustahik-list-filter-reset', 'sm')}</div><div id="mustahik-directory-table">${mustahikDirectoryTableMarkup(tenantId)}</div></section><div class="alert light">Pilihan wilayah disimpan sebagai ID Daerah/RW/RT milik lembaga aktif. Data lama yang belum cocok dengan Master Wilayah harus dipilih ulang melalui kolom H.</div>`
  }
  A.set('mustahikPage', mustahikPageV5)

  function auditPageV5() {
    const integrity = verifyAuditChain()
    const records = A.scoped('audit')
    return `${A.boxhead('Audit dan Arsip', 'Log aktivitas ditautkan dengan checksum berantai untuk memperlihatkan perubahan yang tidak konsisten pada prototype.')}<div class="cards">${A.stat('Status pemeriksaan', integrity.valid ? 'Konsisten' : 'Perlu audit', integrity.valid ? 'Hash chain demo cocok' : `${integrity.errors.length} entri bermasalah`)}${A.stat('Jumlah aktivitas', records.length, 'Urut terbaru')}${A.stat('Hash terakhir', integrity.head.slice(0, 16), 'SHA-256 · rantai lembaga aktif')}${A.stat('Antrean sinkronisasi', db.syncQueue.length, nav.onLine ? 'Jaringan tersedia' : 'Mode offline')}</div><section class="card"><h3>Log aktivitas</h3>${A.table(['Waktu', 'Pengguna', 'Jenis', 'Detail', 'Hash'], records.map((x) => [esc(new Date(x.at).toLocaleString('id-ID')), A.identityPeekByName(x.by), esc(x.type), esc(x.detail), `<span class="mono">${esc(x.hash || 'Belum ditautkan')}</span>`]))}</section><div class="alert warn">Rantai SHA-256 membantu mendeteksi perubahan yang tidak konsisten pada data lokal. Karena browser dan localStorage tetap berada di perangkat pengguna, ini belum immutable dan belum membuktikan identitas penanda tangan. Produksi wajib memindahkan rantai audit ke server dengan append-only storage, kunci tanda tangan yang dikelola server, kontrol akses, backup terpisah dan pemantauan.</div>`
  }

  const dashboardCategories = ['Zakat Fitrah', 'Zakat Maal', 'Zakat Profesi', 'Fidyah', 'Kafarat', 'Infak/Sedekah']

  function transactionCategoryChartRows(transactions, medium) {
    const totals = Object.fromEntries([...dashboardCategories, 'Belum dipetakan'].map((category) => [category, 0]))
    transactions.forEach((tx) => {
      ;(Array.isArray(tx.lines) ? tx.lines : []).forEach((line) => {
        if (line.type !== medium) return
        const category = dashboardCategories.includes(line.category) ? line.category : 'Belum dipetakan'
        totals[category] += Number(line.value || 0)
      })
    })
    return dashboardCategories.map((name) => ({ name, value: totals[name] }))
      .concat(totals['Belum dipetakan'] > 0 ? [{ name: 'Belum dipetakan', value: totals['Belum dipetakan'] }] : [])
  }

  function explicitDistributionBreakdown(distribution) {
    const allocation = A.scoped('allocations').find((x) => x.id === distribution.allocationId)
    const item = allocation?.items?.find((x) => x.mustahikId === distribution.mustahikId)
    let details = Array.isArray(distribution.categoryBreakdown) ? distribution.categoryBreakdown
      : Array.isArray(item?.categoryBreakdown) ? item.categoryBreakdown
        : null
    if (!details && distribution.category && distribution.type) {
      details = [{
        category: distribution.category,
        type: distribution.type,
        value: distribution.value ?? distribution.amount ?? (distribution.type === 'uang' ? distribution.money : distribution.rice),
      }]
    }
    if (!details?.length) return null

    const sums = { uang: 0, beras: 0 }
    const normalized = []
    for (const detail of details) {
      const category = detail?.category
      if (!dashboardCategories.includes(category)) return null
      if (detail.type === 'uang' || detail.type === 'beras') {
        const value = Number(detail.value ?? detail.amount ?? 0)
        if (!Number.isFinite(value) || value < 0) return null
        sums[detail.type] += value
        normalized.push({ category, type: detail.type, value })
      } else if (Object.prototype.hasOwnProperty.call(detail, 'money') || Object.prototype.hasOwnProperty.call(detail, 'rice')) {
        const moneyValue = Number(detail.money || 0)
        const riceValue = Number(detail.rice || 0)
        if (!Number.isFinite(moneyValue) || !Number.isFinite(riceValue) || moneyValue < 0 || riceValue < 0) return null
        sums.uang += moneyValue
        sums.beras += riceValue
        if (moneyValue > 0) normalized.push({ category, type: 'uang', value: moneyValue })
        if (riceValue > 0) normalized.push({ category, type: 'beras', value: riceValue })
      } else {
        return null
      }
    }

    // Rincian kategori hanya dianggap sah jika seluruh uang dan beras pada
    // distribusi terjelaskan tepat. Rincian parsial tidak boleh ditebak.
    const expectedMoney = Number(distribution.money || 0)
    const expectedRice = Number(distribution.rice || 0)
    if (Math.abs(sums.uang - expectedMoney) > 0.001 || Math.abs(sums.beras - expectedRice) > 0.001) return null
    return normalized
  }

  function distributionCategoryChartRows(distributions, medium) {
    const totals = Object.fromEntries([...dashboardCategories, 'Belum dipetakan'].map((category) => [category, 0]))
    distributions.filter((x) => x.status === 'tersalurkan').forEach((distribution) => {
      const details = explicitDistributionBreakdown(distribution)
      const amount = Number(distribution[medium === 'uang' ? 'money' : 'rice'] || 0)
      if (!details) {
        totals['Belum dipetakan'] += amount
        return
      }
      details.filter((x) => x.type === medium).forEach((detail) => {
        totals[detail.category] += Number(detail.value || 0)
      })
    })
    return dashboardCategories.map((name) => ({ name, value: totals[name] }))
      .concat(totals['Belum dipetakan'] > 0 ? [{ name: 'Belum dipetakan', value: totals['Belum dipetakan'] }] : [])
  }

  function dashboardChartRows(metrics, status, medium) {
    if (status === 'tersalurkan') return distributionCategoryChartRows(metrics.d || [], medium)
    if (status === 'diterima') {
      // Diterima mengikuti otorisasi Amil. Status Paid dan status lanjutan
      // (disetor/kas_diterima/terverifikasi) tetap dihitung agar penerimaan
      // tidak hilang dari grafik ketika proses berlanjut ke Bendahara.
      return transactionCategoryChartRows(metrics.v || [], medium)
    }
    // Terverifikasi tetap lebih ketat: transaksi harus terhubung dengan
    // berita acara setoran yang sudah lulus rekonsiliasi Bendahara.
    const verifiedDepositIds = new Set((metrics.reconciledDeposits || [])
      .flatMap((deposit) => Array.isArray(deposit.transactionIds) ? deposit.transactionIds : []))
    return transactionCategoryChartRows(metrics.t.filter((tx) => verifiedDepositIds.has(tx.id)), medium)
  }

  function renderDailyTrendHtml(transactions = []) {
    const metric = state.filters.trendMetric === 'beras' ? 'beras' : 'uang'
    const daysCount = Number(state.filters.trendRange) === 14 ? 14 : 7

    const dailyMap = new Map()
    const today = new Date()
    for (let i = daysCount - 1; i >= 0; i -= 1) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const shortLabel = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
      dailyMap.set(isoDate, { label: shortLabel, total: 0 })
    }

    transactions.forEach((tx) => {
      if (!tx.createdAt) return
      const d = new Date(tx.createdAt)
      if (Number.isNaN(d.getTime())) return
      const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      if (!dailyMap.has(isoDate)) return

      const totals = effectiveTotals(tx)
      dailyMap.get(isoDate).total += metric === 'uang' ? totals.money : totals.rice
    })

    const dataPoints = Array.from(dailyMap.values())
    const maxVal = Math.max(...dataPoints.map((d) => d.total), 1)
    const totalPeriod = dataPoints.reduce((acc, d) => acc + d.total, 0)

    const formatCompact = (val) => {
      if (val === 0) return '—'
      if (metric === 'beras') return `${val} kg`
      if (val >= 1000000) return `${(val / 1000000).toFixed(1)} jt`
      if (val >= 1000) return `${Math.round(val / 1000)} rb`
      return money(val)
    }

    const colsHtml = dataPoints.map((item) => {
      const heightPercent = item.total > 0 ? Math.max((item.total / maxVal) * 100, 8) : 4
      const fullFormatted = metric === 'uang' ? money(item.total) : kilos(item.total)
      return `
        <div class="trend-bar-col" title="${esc(item.label)}: ${esc(fullFormatted)}">
          <span class="trend-bar-value">${esc(formatCompact(item.total))}</span>
          <div class="trend-bar-fill" style="height: ${heightPercent}%; ${item.total === 0 ? 'opacity: 0.25;' : ''}"></div>
          <span class="trend-bar-label">${esc(item.label)}</span>
        </div>
      `
    }).join('')

    const formattedTotal = metric === 'uang' ? money(totalPeriod) : kilos(totalPeriod)
    const formattedAvg = metric === 'uang' ? money(Math.round(totalPeriod / daysCount)) : kilos(Number((totalPeriod / daysCount).toFixed(2)))

    return `
      <div class="trend-bars-grid" style="grid-template-columns: repeat(${daysCount}, minmax(0, 1fr));">
        ${colsHtml}
      </div>
      <div class="trend-summary-footer">
        <span>Total ${daysCount} hari terakhir: <strong>${formattedTotal}</strong></span>
        <span>Rata-rata/hari: <strong>${formattedAvg}</strong></span>
      </div>
    `
  }

  function dashboardV5() {
    if (activeUser()?.role === 'Muzakki') { state.page = 'my-zis'; return myZisPage() }
    const m = A.metrics()
    const txs = m.t
    const chartStatus = ['diterima', 'terverifikasi', 'tersalurkan'].includes(state.filters.dashboardStatus) ? state.filters.dashboardStatus : 'terverifikasi'
    const chartMedium = state.filters.dashboardMedium === 'beras' ? 'beras' : 'uang'
    const chartRows = dashboardChartRows(m, chartStatus, chartMedium)
    const max = Math.max(1, ...chartRows.map((x) => x.value))
    const role = activeUser()?.role
    const roleHint = {
      Admin: 'Kelola periode, parameter, akun, dan verifikasi Mustahik. Data transaksi yang telah disahkan tidak dapat diubah.',
      Muzakki: 'Periksa ringkasan zakat pribadi, kelola profil dan keluarga, lalu siapkan rencana pembayaran untuk dibawa ke meja Amil.',
      Operator: 'Catat transaksi walk-in sebagai Pending. Bila salah input sebelum diverifikasi, tolak transaksi Pending milik sendiri dengan alasan lalu buat ulang setelah data diperbaiki; Operator tidak mengesahkan pembayaran.',
      Amil: 'Buka shift, scan QR, tolak transaksi Pending yang belum disahkan bila ada ketidaksesuaian, atau pandu akad dan sahkan pembayaran menjadi Paid; lalu tutup shift untuk serah terima.',
      Bendahara: 'Cocokkan setoran Amil melalui dua tahap rekonsiliasi, lalu kelola jurnal, alokasi dan batch penyaluran.',
      Relawan: 'Lihat batch tugas, verifikasi identitas Mustahik, lalu catat penerimaan bantuan.',
      Pengurus: 'Pantau penerimaan, rekonsiliasi dan audit; tinjau serta putuskan rencana alokasi tanpa mengubah transaksi operasional.',
    }[role]
    const quick = {
      Admin: ['mustahik', 'Data Mustahik'], Muzakki: ['pay-plan', 'Rencana Bayar Zakat'],
      Operator: ['transactions', 'Input Transaksi'], Amil: ['transactions', 'Scan QR'],
      Bendahara: ['deposits', 'Rekonsiliasi'], Relawan: ['distribution', 'Batch Tugas'],
      Pengurus: ['reports', 'Laporan'],
    }[role]
    const workflows = {
      Admin: {
        intro: 'Persiapan dan pengawasan data lembaga.',
        steps: ['Atur profil lembaga, periode, tarif dan akun', 'Kelola master Muzakki serta verifikasi Mustahik', 'Pantau penerimaan dan hasil rekonsiliasi Bendahara', 'Tinjau laporan, koreksi, dan jejak audit'],
      },
      Muzakki: {
        intro: 'Dari data keluarga sampai bukti pembayaran.',
        steps: ['Lengkapi profil dan anggota keluarga yang ditanggung', 'Hitung zakat lalu buat rencana transaksi', 'Tunjukkan QR kepada Amil saat pembayaran', 'Simpan bukti penerimaan dan pantau riwayat transaksi'],
      },
      Operator: {
        intro: 'Pencatatan konter tanpa kewenangan mengesahkan pembayaran.',
        steps: ['Pilih atau masukkan identitas pembayar', 'Input rincian zakat atau pembayaran non-zakat sebagai Pending', 'Serahkan QR/struk kepada pembayar untuk dibawa ke Amil', 'Bila ada salah input sebelum verifikasi, buka transaksi Pending milik Anda, tekan Tolak transaksi, isi alasan dan konfirmasi; QR lama dinonaktifkan dan record menjadi arsip', 'Setelah data diperbaiki, buat transaksi baru untuk Muzakki yang sama; transaksi ditolak tidak lagi menghalangi input ulang', 'Amil memeriksa rincian, memandu akad bila transaksi zakat, lalu mengesahkan penerimaan'],
      },
      Amil: {
        intro: 'Pengesahan pembayaran terjadi di shift Amil; rekonsiliasi dilakukan Bendahara setelahnya.',
        steps: ['Tekan Mulai Shift saat siap memulai pelayanan' , 'Scan QR dan cocokkan identitas/rincian transaksi', 'Bila ada ketidaksesuaian sebelum pembayaran disahkan, tekan Tolak transaksi, isi alasan dan konfirmasi; QR lama menjadi tidak berlaku', 'Jika transaksi benar, pandu akad dan pastikan uang/beras diterima sebelum mengesahkan pembayaran menjadi Paid (belum terverifikasi Bendahara)', 'Tutup shift agar berita acara setoran dapat dibuat Bendahara'],
      },
      Bendahara: {
        intro: 'Status Terverifikasi hanya tercapai setelah dua tahap pencocokan selesai.',
        steps: ['Buka berita acara dari shift Amil yang sudah ditutup', 'Cocokkan uang dan beras fisik pada tahap pertama', 'Cocokkan mutasi rekening dan saldo logistik pada tahap kedua', 'Setelah cocok, berita acara berstatus Terverifikasi; lanjutkan jurnal dan alokasi', 'Serahkan batch yang disetujui kepada Relawan'],
      },
      Relawan: {
        intro: 'Penyaluran dilakukan hanya untuk penerima pada batch tugas.',
        steps: ['Buka batch yang ditugaskan kepada akun Relawan', 'Scan QR atau cari kode Mustahik di dalam batch', 'Serahkan bantuan sesuai rincian alokasi', 'Konfirmasi penerimaan agar status menjadi Tersalurkan'],
      },
      Pengurus: {
        intro: 'Pengawasan dan persetujuan tanpa mengubah data operasional.',
        steps: ['Tinjau berita acara dan status rekonsiliasi Bendahara', 'Periksa rincian serta dasar rencana alokasi', 'Setujui atau tolak pengajuan alokasi', 'Pantau realisasi penyaluran, laporan dan audit'],
      },
    }[role] || { intro: 'Alur operasional mengikuti kewenangan role aktif.', steps: ['Buka menu yang tersedia', 'Selesaikan tugas sesuai kewenangan', 'Periksa status dan riwayat proses'] }

    const tenantQueueLength = db.syncQueue.filter((event) => event.tenantId === currentTenantId()).length
    const connectionMode = window.SIZISNUR_API_BASE
      ? 'Sinkronisasi server terkonfigurasi'
      : (nav.onLine ? 'Mode lokal · tanpa server' : 'Tersimpan di perangkat ini')
    const registeredMuzakki = new Set(A.scoped('muzakki').filter((x) => x.active !== false).map((x) => x.personId || x.id)).size
    const distributionBalance = flexibleBalance()
    const verifiedMustahikCount = A.scoped('mustahiks').filter((x) => x.status === 'terverifikasi').length
    const chartNote = chartStatus === 'diterima'
      ? 'Sumber: transaksi yang sudah disahkan Amil (Paid), termasuk transaksi yang telah berlanjut ke serah terima atau rekonsiliasi Bendahara. Pending, batal, dan kedaluwarsa tidak dihitung.'
      : chartStatus === 'terverifikasi'
        ? 'Sumber: transaksi yang tercantum pada berita acara setoran berstatus Terverifikasi setelah rekonsiliasi Bendahara. Status Paid dari Amil saja belum cukup.'
        : 'Sumber: konfirmasi distribusi berstatus Tersalurkan. Kategori hanya ditampilkan jika rincian kategori tersimpan lengkap; data lama tanpa rincian masuk Belum dipetakan.'
    const formatChartValue = (value) => chartMedium === 'uang' ? money(value) : kilos(value)
    const summaryStats = `<div class="cards dashboard-summary-cards">
      ${A.stat('Total uang diterima tercatat', money(m.received), 'Akumulasi transaksi periode aktif', '<span class="ikon-monokrom">💵</span>')}
      ${A.stat('Total beras diterima tercatat', kilos(m.rice), 'Dicatat dalam kilogram', '<span class="ikon-monokrom">🍚</span>')}
      ${A.stat('Total Muzakki terdaftar', registeredMuzakki, 'Registrasi aktif lembaga', '<span class="ikon-monokrom">👤</span>')}
      ${A.stat('Jiwa dibayarkan', `${Number(m.jiwa || 0).toLocaleString('id-ID')} jiwa`, 'Muzakki dan seluruh tanggungan pada rincian Zakat Fitrah', '<span class="ikon-monokrom">👪</span>')}
      ${A.stat('Zakat tersalurkan', `<span class="stat-amount-pair"><span>${money(m.sent)}<small>Uang</small></span><span>${kilos(m.sentRice)}<small>Beras</small></span></span>`, 'Berdasarkan konfirmasi penyaluran Relawan', '<span class="ikon-monokrom">🤝</span>')}
    </div>`
    const chart = `<div>
      <section class="card dashboard-chart-card" data-chart-status="${esc(chartStatus)}" data-chart-medium="${esc(chartMedium)}">
        <div class="card-top"><h3>Grafik Penerimaan per Kategori</h3>
          <div class="chart-filters">
            <label class="sr-only" for="dashboard-medium-filter">Jenis penerimaan</label>
            <select id="dashboard-medium-filter" aria-label="Tampilkan jenis penerimaan">
              <option value="uang" ${chartMedium === 'uang' ? 'selected' : ''}>Uang</option>
              <option value="beras" ${chartMedium === 'beras' ? 'selected' : ''}>Beras</option>
            </select>
            <label class="sr-only" for="dashboard-status-filter">Status penerimaan</label>
            <select id="dashboard-status-filter" aria-label="Filter status penerimaan">
              <option value="diterima" ${chartStatus === 'diterima' ? 'selected' : ''}>Diterima</option>
              <option value="terverifikasi" ${chartStatus === 'terverifikasi' ? 'selected' : ''}>Terverifikasi</option>
              <option value="tersalurkan" ${chartStatus === 'tersalurkan' ? 'selected' : ''}>Tersalurkan</option>
            </select>
          </div>
        </div>
        ${chartRows.map((x) => `<div class="bar-row" data-chart-category="${esc(x.name)}" data-chart-value="${Number(x.value || 0)}"><label>${esc(x.name)}</label><div class="bar"><i style="width:${(x.value / max) * 100}%"></i></div><b>${formatChartValue(x.value)}</b></div>`).join('')}
        <p class="caption">${chartNote}</p>
      </section>

      <section class="card dashboard-trend-card" style="margin-top: 16px;">
        <div class="card-top" style="flex-wrap: wrap; gap: 10px;">
          <div>
            <h3 style="margin: 0;">Tren Penerimaan Harian</h3>
            <p class="caption" style="margin: 2px 0 0;">Pergerakan transaksi masuk periode aktif</p>
          </div>
          <div class="chart-filters">
            <select id="trendMetricSelect" aria-label="Pilih Satuan Tren">
              <option value="uang" ${state.filters.trendMetric === 'beras' ? '' : 'selected'}>Uang (Rp)</option>
              <option value="beras" ${state.filters.trendMetric === 'beras' ? 'selected' : ''}>Beras (kg)</option>
            </select>
            <select id="trendRangeSelect" aria-label="Pilih Rentang Waktu">
              <option value="7" ${state.filters.trendRange === 14 ? '' : 'selected'}>7 Hari Terakhir</option>
              <option value="14" ${state.filters.trendRange === 14 ? 'selected' : ''}>14 Hari Terakhir</option>
            </select>
          </div>
        </div>
        <div id="dailyTrendChartContainer" class="trend-chart-wrapper">${renderDailyTrendHtml(txs)}</div>
      </section>
    </div>`
    const distributionRows = [
      ['Dana terverifikasi Bendahara · semua kategori', money(m.reconciled), kilos(m.reconciledRice)],
      ['Rencana disetujui · termasuk acuan historis', money(m.allocated), kilos(m.allocatedRice)],
      ['Realisasi penyaluran internal', money(m.sent), kilos(m.sentRice)],
      ['Saldo yang boleh dialokasikan internal', money(distributionBalance.money), kilos(distributionBalance.rice)],
    ]
    const distributionStatus = `<section class="card dashboard-distribution-card">
      <h3>Status Distribusi</h3>
      <div class="distribution-status-list">
        ${distributionRows.map(([label, moneyValue, riceValue]) => `<div class="distribution-status-row"><span>${label}</span><b><span>${moneyValue}<small>Uang</small></span><span>${riceValue}<small>Beras</small></span></b></div>`).join('')}
        <div class="distribution-status-row"><span>Mustahik diverifikasi</span><b>${verifiedMustahikCount} orang</b></div>
      </div>
      <p class="caption">Saldo siap alokasi dipisahkan per sumber: Zakat Fitrah hanya pada periode Ramadhan, Fidyah dan Kafarat hanya untuk Fakir &amp; Miskin. Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap diarsipkan pada periode dan disalurkan di luar sistem, sehingga tidak masuk saldo internal. Distribusi dihitung dari konfirmasi Relawan berstatus Tersalurkan.</p>
      <div class="distribution-status-list">${distributionBalance.categories.map((item) => `<div class="distribution-status-row"><span>${esc(item.category)}</span><b><span>${money(item.money)}<small>Uang</small></span><span>${kilos(item.rice)}<small>Beras</small></span></b></div>`).join('')}</div>
      ${distributionBalance.unmappedApproved.length ? `<div class="alert danger">Ada ${distributionBalance.unmappedApproved.length} alokasi disetujui yang sumber dananya belum dipetakan. Sistem menahan pembentukan alokasi/batch baru sampai riwayat ini ditinjau.</div>` : ''}
    </section>`
    const workflow = `<section class="card dashboard-workflow-card">
      <div class="card-top"><h3>Alur untuk ${esc(role)}</h3><span class="tag info">${esc(role)}</span></div>
      <p class="caption">${esc(workflows.intro)}</p>
      <ol class="dashboard-workflow-steps">${workflows.steps.map((step, index) => `<li><span class="workflow-step-number">${index + 1}</span><span>${esc(step)}</span></li>`).join('')}</ol>
    </section>`
    return `${A.boxhead('Dashboard SiZisNur', `Lembaga ${esc(A.tenant().name)} · ${esc(window.__SIZISNUR_PERIOD_LABEL?.(m.p) || m.p?.name || 'Belum ada periode')} ${window.__SIZISNUR_PERIOD_BADGE?.(m.p) || ''} · Role ${esc(role)}`, action('Panduan role', 'open-help', 'primary'))}
      <section class="hero"><div class="hero-copy"><h2>Assalamu’alaikum, ${esc(A.displayName(activeUser()).split(' ')[0])}</h2><p>${esc(roleHint)}</p><hr class="hero-divider"><div class="actions">${actionFor(quick[1], 'quick-page', quick[0])}${action('Evaluasi prototype', 'open-prototype', 'sm')}</div></div>
        <aside class="hero-aside" aria-label="Status akun dan sinkronisasi"><div class="hero-aside-top"><div class="hero-role-block"><span class="hero-aside-kicker">ROLE AKTIF</span><span class="tag info hero-role-tag">${esc(role)}</span></div>
          <div class="hero-connection" id="hero-connection-state" data-connection-state="${nav.onLine ? 'online' : 'offline'}"><span class="hero-connection-dot" aria-hidden="true"></span><div class="hero-connection-copy"><b id="offline-state" role="status" aria-live="polite">${nav.onLine ? 'Online' : 'Offline'}</b><small id="sync-mode-state">${esc(connectionMode)}</small></div></div></div>
          <div class="hero-queue"><div class="hero-queue-copy"><span>Antrean lokal</span><small>Menunggu sinkronisasi</small></div><strong id="local-queue-count">${tenantQueueLength}</strong></div>
        </aside>
      </section>
      ${summaryStats}
      <div class="two-col dashboard-primary-grid">${chart}${distributionStatus}</div>
      <div class="two-col dashboard-secondary-grid">${workflow}
        <section class="card"><div class="card-top"><h3>Transaksi Terbaru</h3>${canV5('transactions') ? actionFor('Buka transaksi', 'quick-page', 'transactions', 'sm') : ''}</div>
          ${A.table(['Nomor', 'Pihak pembayar', 'Sumber Input', 'Uang', 'Beras', 'Status'], txs.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 6).map((tx) => [esc(tx.serial), esc(`${transactionPayerLabel(tx)} · ${A.displayName(A.person(tx.personId))}`), transactionSourceMarkup(tx), money(effectiveTotals(tx).money), kilos(effectiveTotals(tx).rice), statusPill(tx.status, 'transaction')]))}
        </section>
      </div>`
  }
  A.set('dashboard', dashboardV5)

  function helpPageV5() { return supportPage() }
  A.set('helpPage', helpPageV5)
  function renderPageV5() {
    if (activeUser()?.role === 'Muzakki' && state.page === 'dashboard') state.page = 'my-zis'
    expirePending()
    backfillAudit()
    switch (state.page) {
      case 'dashboard': return dashboardV5()
      case 'account': return window.__SIZISNUR_AUTH?.accountSettingsMarkup?.() || '<div class="alert warn">Modul keamanan akun belum siap. Muat ulang halaman aplikasi.</div>'
      case 'my-zis': return myZisPage()
      case 'muzakki-services': return muzakkiServicesPage()
      case 'pay-plan': return muzakkiPayPlanPage()
      case 'schedule': return shiftTrackingPageV5()
      case 'transactions': return transactionsPageV5()
      case 'deposits': return depositsPageV5()
      case 'ledger': return ledgerPage()
      case 'corrections': return correctionPage()
      case 'distribution': return distributionPageV5()
      case 'allocation': return allocationPageV5()
      case 'help': return helpPageV5()
      case 'amil-guide': return amilGuidePage()
      case 'prototype': return prototypePage()
      case 'public-intake-manager': return window.__SIZISNUR_PUBLIC_INTAKE_MANAGER_VIEW ? window.__SIZISNUR_PUBLIC_INTAKE_MANAGER_VIEW() : '<div class="alert warn">Modul Formulir Publik belum dimuat.</div>'
      case 'tenant': return tenantPageV5()
      case 'muzakki': return muzakkiPageV5()
      case 'reports': return reportsPageV5()
      case 'audit': return auditPageV5()
      default: return baseRenderPage()
    }
  }
  const baseRenderPage = A.renderPage
  A.set('renderPage', renderPageV5)
  A.set('tenantPage', tenantPageV5)
  A.set('auditPage', auditPageV5)
  A.set('reportsPage', reportsPageV5)

  function landingV5() {
    return `<div class="landing-page">
  <header class="lp-nav"><div class="lp-container lp-nav-inner">
    <a class="lp-brand" href="#beranda" aria-label="SiZisNur — kembali ke beranda"><img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><span>SiZis<span class="lp-brand-accent">Nur</span><small>Platform Zakat, Infak & Sedekah</small></span></a>
    <nav class="lp-menu" id="lp-primary-nav" aria-label="Navigasi halaman depan">
      <a href="#fitur" class="active" aria-current="location">Fitur</a><a href="#alur">Cara kerja</a><a href="#pengguna">Aktor layanan</a><a href="#platform">Tentang platform</a>
      <div class="lp-mobile-actions"><button class="lp-link-button" data-action="public">Portal publik</button><button class="lp-btn lp-btn-small" data-action="go-login">Masuk / Coba Demo <span aria-hidden="true">↗</span></button></div>
    </nav>
    <div class="lp-nav-actions"><button class="lp-link-button" data-action="public">Portal publik</button><button class="lp-btn lp-btn-small" data-action="go-login">Masuk / Coba Demo <span aria-hidden="true">↗</span></button></div>
    <button class="lp-menu-toggle" type="button" aria-label="Buka menu navigasi" aria-controls="lp-primary-nav" aria-expanded="false" data-mobile-nav-toggle><iconify-icon icon="mdi:menu" data-menu-icon data-fallback="☰" aria-hidden="true"></iconify-icon></button>
  </div></header>
  <main>
   <section class="lp-hero" id="beranda"><div class="lp-container lp-hero-grid">
     <div class="lp-hero-copy" data-aos="fade-up"><span class="lp-eyebrow"><span class="lp-live-dot"></span> Layanan ZIS terintegrasi untuk masjid dan komunitas</span>
       <h1>Amanah zakat, <span>lebih tertata.</span> Dari keluarga hingga penerima.</h1>
       <p>SiZisNur menyatukan layanan mandiri Muzakki, pencatatan konter, verifikasi pembayaran oleh Amil, pengelolaan kas, hingga penyaluran bantuan. Semua berlangsung dalam alur yang saling terhubung sesuai tanggung jawab setiap peran.</p>
       <div class="lp-hero-buttons"><button class="lp-btn lp-btn-large" data-action="go-login">Jelajahi Layanan SiZisNur <span>↗</span></button><a class="lp-btn lp-btn-outline" href="#alur">Lihat cara kerja <span>↓</span></a></div>
       <div class="lp-demo-note"><span>✦</span><p><strong>Mode demonstrasi.</strong> Prototype ini menggunakan akun dan data sintetis untuk evaluasi alur. Pembayaran nyata, autentikasi produksi, notifikasi eksternal, dan sinkronisasi cloud belum diaktifkan.</p></div>
     </div>
     <div class="lp-product-visual" data-aos="fade" data-aos-delay="120" aria-label="Ilustrasi dashboard SiZisNur dengan alur transaksi dan distribusi">
       <div class="lp-visual-glow"></div><div class="lp-screen"><div class="lp-screen-head"><div class="lp-screen-brand"><img src="assets/sizisnur-logo-mark.png" alt=""><strong>SiZisNur</strong></div><div class="lp-screen-tools"><span class="lp-screen-indicator">● Ilustrasi data demo</span><button class="lp-demo-toggle" type="button" data-lp-demo-toggle aria-pressed="true" aria-label="Jeda demo animasi"><iconify-icon icon="mdi:pause" data-fallback="Ⅱ" aria-hidden="true"></iconify-icon></button></div></div>
       <div class="lp-screen-toolbar"><span><small>Ringkasan layanan ZIS</small><strong>Masjid An-Nur VPA</strong></span><span class="lp-screen-period">Periode layanan · 1448 H</span></div>
       <div class="lp-screen-stats"><div><small>Total penerimaan uang</small><strong>Rp 200.000</strong><span>Data agregat</span></div><div><small>Total penerimaan beras</small><strong>7,5 kg</strong><span>Dicatat terpisah</span></div></div>
       <div class="lp-screen-flow" data-lp-demo-flow><p>Alur layanan terhubung</p><div class="lp-screen-step" data-demo-stage="0"><span class="lp-screen-num">01</span><b>Transaksi Muzakki</b><em>QR · Pending</em></div><div class="lp-screen-step" data-demo-stage="1"><span class="lp-screen-num">02</span><b>Verifikasi oleh Amil</b><em>✓ Disahkan</em></div><div class="lp-screen-step" data-demo-stage="2"><span class="lp-screen-num">03</span><b>Rekonsiliasi Bendahara</b><em>✓ Tercatat</em></div><div class="lp-screen-step" data-demo-stage="3"><span class="lp-screen-num">04</span><b>Distribusi per batch</b><em>↗ Terpantau</em></div></div></div>
       <span class="lp-float lp-float-one">✓ QR transaksi terverifikasi</span><span class="lp-float lp-float-two">⌁ Laporan lebih terarah</span>
     </div>
   </div></section>
   <section class="lp-value-strip" aria-label="Cakupan layanan SiZisNur"><div class="lp-container lp-value-grid"><div data-aos="fade-up"><b>7</b><span>Aktor dalam satu ekosistem</span></div><div data-aos="fade-up" data-aos-delay="80"><b>Uang & beras</b><span>Dua satuan penerimaan ZIS</span></div><div data-aos="fade-up" data-aos-delay="160"><b>End-to-end</b><span>Dari persiapan hingga penyaluran</span></div><div data-aos="fade-up" data-aos-delay="240"><b>Multi-lembaga</b><span>Untuk banyak masjid dan lembaga</span></div></div></section>
   <section class="lp-section lp-problem" id="layanan"><div class="lp-container"><div class="lp-section-intro" data-aos="fade-up"><span class="lp-section-kicker">Layanan dalam satu ekosistem</span><h2>Dari rumah ke meja Amil,<br><span>hingga bantuan diterima.</span></h2><p>Muzakki dapat menyiapkan data dan rencana zakat lebih awal. Tim masjid melanjutkan verifikasi, pengelolaan dana, dan penyaluran melalui proses yang tercatat.</p></div><div class="lp-problem-grid">
      <article class="lp-problem-card" data-aos="fade-up" data-aos-delay="80"><span class="lp-feature-icon">⌂</span><h3>Rencanakan zakat dari rumah</h3><p>Muzakki mengelola data keluarga, memilih jenis zakat, menghitung kewajiban dalam bentuk uang atau beras, lalu menyiapkan transaksi melalui akun pribadi.</p><strong>→ Lebih siap sebelum datang ke konter</strong></article>
      <article class="lp-problem-card" data-aos="fade-up" data-aos-delay="160"><span class="lp-feature-icon">▣</span><h3>Verifikasi praktis dengan QR</h3><p>Transaksi mandiri maupun yang dibantu Operator memiliki QR yang sama-sama dipindai Amil untuk memeriksa rincian, memandu akad, dan mengesahkan pembayaran.</p><strong>→ Satu proses verifikasi oleh Amil</strong></article>
      <article class="lp-problem-card" data-aos="fade-up" data-aos-delay="240"><span class="lp-feature-icon">⇥</span><h3>Salurkan bantuan bertahap</h3><p>Bendahara menyiapkan alokasi, Pengurus memberikan persetujuan, dan Relawan mencatat penerimaan bantuan Mustahik melalui QR pada setiap batch.</p><strong>→ Penyaluran dapat dimulai per batch</strong></article>
   </div></div></section>
   <section class="lp-section lp-features" id="fitur"><div class="lp-container"><div class="lp-section-intro lp-center" data-aos="fade-up"><span class="lp-section-kicker">Fitur utama SiZisNur</span><h2>Semua kebutuhan pengelolaan ZIS dalam satu platform.</h2><p>Setiap fitur dirancang untuk membantu pekerjaan Muzakki dan panitia, dengan akses yang disesuaikan pada tanggung jawab masing-masing.</p></div><div class="lp-features-grid">
     <article class="lp-feature-card" data-aos="fade-up"><span class="lp-feature-icon">♙</span><h3>Layanan mandiri Muzakki</h3><p>Kelola anggota keluarga dan lembaga, gunakan kalkulator zakat, lihat riwayat pribadi, serta unduh QR transaksi dan bukti penerimaan zakat.</p><small>Muzakki</small></article>
     <article class="lp-feature-card" data-aos="fade-up"><span class="lp-feature-icon">▤</span><h3>Penerimaan konter dan QR</h3><p>Operator mencatat transaksi Walk-in. Amil membuka shift, memindai QR, memandu akad, mengesahkan pembayaran, dan menerbitkan struk.</p><small>Operator · Amil</small></article>
     <article class="lp-feature-card" data-aos="fade-up"><span class="lp-feature-icon">♧</span><h3>Data Mustahik dan wilayah</h3><p>Admin mengelola kelayakan penerima, data daerah dan RT, serta menyiapkan identitas QR untuk proses penyaluran.</p><small>Admin</small></article>
     <article class="lp-feature-card" data-aos="fade-up"><span class="lp-feature-icon">▥</span><h3>Rekonsiliasi dan keuangan</h3><p>Catat serah terima per shift, cocokkan kas aktual dan rekening, serta susun jurnal, neraca, dan laporan perubahan dana.</p><small>Bendahara</small></article>
     <article class="lp-feature-card" data-aos="fade-up"><span class="lp-feature-icon">⇄</span><h3>Distribusi secara bertahap</h3><p>Siapkan batch penyaluran, ajukan persetujuan program, lalu verifikasi penerimaan bantuan Mustahik di lapangan dengan QR.</p><small>Bendahara · Relawan · Pengurus</small></article>
     <article class="lp-feature-card" data-aos="fade-up"><span class="lp-feature-icon">⌘</span><h3>Dashboard dan pelaporan</h3><p>Pantau grafik dengan filter, telusuri proses dan audit, serta siapkan rekap periode yang dapat diunduh dalam PDF, XLSX, dan CSV.</p><small>Seluruh peran</small></article>
   </div></div></section>
   <section class="lp-section lp-steps" id="alur"><div class="lp-container"><div class="lp-section-intro" data-aos="fade-up"><span class="lp-section-kicker">Bagaimana cara kerjanya?</span><h2>Satu alur yang jelas, dari persiapan hingga penyaluran.</h2><p>Jalur mandiri dan layanan konter bertemu pada verifikasi Amil. Pengelolaan kas, persetujuan program, serta distribusi berjalan sesuai pemisahan tugas.</p></div><div class="lp-steps-grid">
     <div class="lp-step" data-aos="fade-up"><span>01</span><h3>Admin menyiapkan data</h3><p>Atur periode dan master ZIS, lalu data serta verifikasi kelayakan Mustahik.</p></div>
     <div class="lp-step" data-aos="fade-up" data-aos-delay="70"><span>02</span><h3>Muzakki membuat transaksi</h3><p>Muzakki mengisi mandiri atau Operator membantu di konter. Keduanya menghasilkan transaksi Pending dan QR.</p></div>
     <div class="lp-step" data-aos="fade-up" data-aos-delay="140"><span>03</span><h3>Amil memverifikasi</h3><p>Amil scan QR, memeriksa rincian, memandu akad, menerima pembayaran, dan menerbitkan bukti penerimaan.</p></div>
     <div class="lp-step" data-aos="fade-up" data-aos-delay="210"><span>04</span><h3>Bendahara merekonsiliasi</h3><p>Setoran per shift dicocokkan dengan kas aktual dan rekening sebelum dana disiapkan untuk penyaluran.</p></div>
     <div class="lp-step" data-aos="fade-up" data-aos-delay="280"><span>05</span><h3>Pengurus dan Relawan menyalurkan</h3><p>Pengurus menyetujui program. Relawan memindai QR Mustahik dan mencatat realisasi pada setiap batch.</p></div>
   </div><div class="lp-step-cta"><span>Kenali alur dan hak akses setiap peran melalui prototype interaktif.</span><button class="lp-btn lp-btn-small" data-action="go-login">Jelajahi prototype ↗</button></div></div></section>
   <section class="lp-section lp-audience" id="pengguna"><div class="lp-container lp-audience-wrap"><div><span class="lp-section-kicker">Pemisahan tugas dan tanggung jawab</span><h2>Tujuh aktor lembaga, plus satu pengelola platform.</h2><p>Setiap akun lembaga memiliki ruang kerja sesuai tugasnya, mulai dari layanan mandiri Muzakki hingga pengawasan Pengurus. Di luar tujuh peran operasional tersebut, Admin SiZisNur mengelola lembaga dan kebijakan sistem secara global melalui akun root yang terpisah.</p><button class="lp-btn lp-btn-outline-dark" data-action="go-login">Jelajahi akun demo ↗</button></div><div class="lp-roles-grid"><span>Admin</span><span>Muzakki</span><span>Operator</span><span>Amil</span><span>Bendahara</span><span>Relawan</span><span>Pengurus</span></div></div></section>
   <section class="lp-section lp-platform" id="platform"><div class="lp-container lp-platform-wrap"><div class="lp-platform-art" data-aos="zoom-in"><span class="lp-platform-chip">Masjid A</span><span class="lp-platform-core"><img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><strong>SiZisNur</strong><small>Platform bersama</small></span><span class="lp-platform-chip">Masjid B</span><span class="lp-platform-chip lp-platform-chip-bottom">Lembaga zakat</span></div><div><span class="lp-section-kicker">Satu platform untuk banyak lembaga</span><h2>Setiap masjid mengelola layanan dan datanya sendiri.</h2><p>SiZisNur dirancang dengan pendekatan multi-lembaga agar beberapa masjid dan organisasi pengelola ZIS dapat menggunakan platform yang sama dengan ruang data dan pengaturan masing-masing.</p><p>Satu akun Muzakki dapat terhubung ke beberapa lembaga. Transaksi dan verifikasi tetap berada dalam lembaga tempat transaksi tersebut dibuat. Pengelolaan lembaga, pengajuan lembaga, mode pemeliharaan, dan kebijakan global berada pada konsol Admin SiZisNur yang terpisah dari Admin lembaga.</p><button class="lp-btn lp-btn-small" data-action="go-login">Login / ajukan lembaga melalui jalur Panitia ↗</button></div></div></section>
   <section class="lp-section lp-cta-section"><div class="lp-container"><div class="lp-cta-card" data-aos="fade-up"><div><span class="lp-section-kicker">Mulai jelajahi SiZisNur</span><h2>Lihat bagaimana amanah ZIS dikelola dalam satu alur.</h2><p>Coba layanan Muzakki dan ruang kerja Admin, Operator, Amil, Bendahara, Relawan, serta Pengurus menggunakan data demonstrasi.</p></div><div class="lp-cta-actions"><button class="lp-btn lp-btn-gold" data-action="go-login">Buka Prototype ↗</button><button class="lp-btn lp-btn-white-outline" data-action="public">Lihat Portal Publik</button></div></div></div></section>

  </main>
  <footer class="lp-footer"><div class="lp-container lp-footer-layout"><div class="lp-footer-brand"><div class="lp-brand lp-brand-footer"><img src="assets/sizisnur-logo-mark.png" alt="Logo SiZisNur"><span>SiZis<span class="lp-brand-accent">Nur</span><small>Sistem Informasi Zakat, Infak & Sedekah</small></span></div><p>SiZisNur merupakan platform pengelolaan zakat, infak, dan sedekah yang dirancang untuk mendukung masjid dan komunitas dalam menjalankan amanah secara tertata.</p></div><div class="lp-footer-links"><strong>Jelajahi</strong><a href="#fitur">Fitur</a><a href="#alur">Alur pengelolaan</a><a href="#pengguna">Aktor layanan</a><a href="#platform">Tentang platform</a></div><div class="lp-footer-links"><strong>Informasi</strong><button type="button" data-site-page="site-contact">Tentang &amp; Hubungi Kami</button><button type="button" data-site-page="privacy-policy">Kebijakan Privasi</button><a href="/changelog">Riwayat pembaruan</a></div><div class="lp-footer-links"><strong>Prototype</strong><button data-auth-view="demo">Masuk demo</button><button data-action="public">Portal transparansi</button><button data-action="go-login">Login / ajukan lembaga</button></div></div><div class="lp-container lp-footer-bottom"><span>© 2026 SiZisNur · Prototype dalam pengembangan</span><span>Dikembangkan oleh <a href=https://sroftstudio.com rel="noopener noreferrer" target=_blank>SroftStudio</a> bersama <a href=https://www.masjidannur.or.id/ rel="noopener noreferrer" target=_blank>Yayasan Masjid An-Nur</a>. Belum menerima ZIS atau transaksi nyata.</span></div></footer>
  <div id="modal-root"></div></div>`
  }
  A.set('landingView', landingV5)

  function toNumber(value) {
    const normalized = String(value || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')
    const parsed = Number(normalized)
    if (!Number.isFinite(parsed)) throw new Error('Format nominal tidak valid')
    return parsed
  }
  function toKg(value) {
    const normalized = String(value || '').trim().replace(/[^\d,.-]/g, '').replace(',', '.')
    const parsed = Number(normalized)
    if (!Number.isFinite(parsed)) throw new Error('Format kilogram tidak valid')
    return parsed
  }
  function formatInputValue(input) {
    if (!input?.dataset) return
    if (input.dataset.format === 'idr') {
      const raw = String(input.value || '')
      const start = Number.isInteger(input.selectionStart) ? input.selectionStart : null
      const digitsBeforeCaret = start === null ? null : raw.slice(0, start).replace(/\D/g, '').length
      const digits = raw.replace(/\D/g, '')
      const formatted = digits ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(digits)) : ''
      input.value = formatted
      if (digitsBeforeCaret !== null && input.ownerDocument?.activeElement === input && typeof input.setSelectionRange === 'function') {
        let position = 0, seen = 0
        while (position < formatted.length && seen < digitsBeforeCaret) {
          if (/\d/.test(formatted[position])) seen += 1
          position += 1
        }
        try { input.setSelectionRange(position, position) } catch (_) { /* Some input mocks/browsers do not support caret updates. */ }
      }
    } else if (input.dataset.format === 'kg') {
      const normalized = String(input.value || '').replace(/[^\d,.]/g, '').replace(/,/g, '.')
      const parts = normalized.split('.')
      input.value = parts.length > 1 ? `${parts[0] || '0'},${parts.slice(1).join('').slice(0, 3)}` : parts[0]
    }
  }
  function reportRows() {
    const m = reportContext()
    const type = state.filters.reportType || 'all'
    const heading = [['Lembaga', A.tenant().name], ['Periode', m.period?.name || '—'], ['Jenis laporan', type]]
    if (type === 'cash') return [...heading, ['Kode setoran', 'Amil', 'Tanggal', 'Kas uang IDR', 'Kas beras kg', 'Bank uang IDR', 'Bank beras kg', 'Status'], ...m.deposits.map((x) => [x.id, A.who(x.amilId), x.createdAt, x.actualMoney ?? x.declaredMoney, x.actualRice ?? x.declaredRice, x.bankMoney ?? '', x.bankRice ?? '', x.status])]
    if (type === 'distribution') return [...heading, ['Tanggal', 'Batch', 'Mustahik', 'Uang IDR', 'Beras kg', 'Relawan'], ...m.distributions.map((x) => [x.deliveredAt, db.batches.find((b) => b.id === x.batchId)?.name || '', x.mustahikId, x.money, x.rice, A.who(x.deliveredBy)])]
    if (type === 'mustahik') return [...heading, ['ID Mustahik', 'Nama', 'Status domisili', 'Daerah administratif', 'RW', 'RT', 'Wilayah penilaian (kolom H)', 'Asnaf'], ...A.scoped('mustahiks').map((x) => { const p = A.person(x.personId); const d = mustahikDomicileParts(x, p, currentTenantId()); return [x.id, A.displayName(p, ''), d.statusLabel || 'Belum ditentukan', d.area?.name || '', d.rw?.name || '', d.rt?.name || '', x.region || '', x.finalStatus || x.asnaf || ''] })]
    if (type === 'receipt') return [...heading, ['Nomor', 'Waktu', 'Pihak pembayar', 'Sumber Input', 'Jenis', 'Status', 'Uang IDR', 'Beras kg'], ...m.txs.map((tx) => [tx.serial, tx.createdAt, `${transactionPayerLabel(tx)} · ${A.displayName(A.person(tx.personId))}`, transactionSourceLabel(tx), tx.lines.map((x) => x.category).join(', '), tx.status, effectiveTotals(tx).money, effectiveTotals(tx).rice])]
    return [...heading, ['Indikator', 'Nilai'], ['Jumlah transaksi', m.txs.length], ['Jumlah jiwa zakat fitrah', sum(m.txs, transactionFitrahQuantity)], ['Penerimaan uang IDR', m.received], ['Penerimaan beras kg', m.rice], ['Disahkan Amil (Paid) uang IDR', m.verified], ['Disahkan Amil (Paid) beras kg', m.verifiedRice], ['Terverifikasi Bendahara uang IDR', m.reconciled], ['Terverifikasi Bendahara beras kg', m.reconciledRice], ['Distribusi uang IDR', m.sent], ['Distribusi beras kg', m.sentRice], ['Rekonsiliasi selesai', m.deposits.filter((x) => x.status === 'terverifikasi').length], [], ['Tingkat', 'Daerah', 'RW', 'RT', 'Muzakki', 'Mustahik', 'Total'], ...territoryReportRows().map((x) => [x.level, x.areaName, x.rwName, x.rtName, x.muzakki, x.mustahik, x.muzakki + x.mustahik])]
  }
  function reportCsv() {
    const rows = reportRows()
    A.downloadFile(`SiZisNur-Laporan-${dateToday()}.csv`, 'text/csv;charset=utf-8', '\ufeff' + A.csv(rows))
  }

  function crc32(bytes) {
    let crc = -1
    for (const byte of bytes) {
      crc ^= byte
      for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1))
    }
    return (crc ^ -1) >>> 0
  }
  function u16(n) { return [n & 255, (n >>> 8) & 255] }
  function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255] }
  function zipStored(files) {
    const encoder = new TextEncoder()
    const localRecords = [], centralRecords = []
    let localSize = 0, centralSize = 0
    files.forEach(([name, content]) => {
      const filename = encoder.encode(name)
      const bytes = encoder.encode(content)
      const crc = crc32(bytes)
      const header = Uint8Array.from([
        ...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
        ...u32(crc), ...u32(bytes.length), ...u32(bytes.length), ...u16(filename.length), ...u16(0), ...filename,
      ])
      // Assemble by typed-array copies instead of spreading large worksheet payloads
      // into Function arguments; archive workbooks can exceed the argument-count limit.
      const localRecord = new Uint8Array(header.length + bytes.length)
      localRecord.set(header, 0)
      localRecord.set(bytes, header.length)
      localRecords.push(localRecord)
      const centralRecord = Uint8Array.from([
        ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
        ...u32(crc), ...u32(bytes.length), ...u32(bytes.length), ...u16(filename.length), ...u16(0),
        ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(localSize), ...filename,
      ])
      centralRecords.push(centralRecord)
      localSize += localRecord.length
      centralSize += centralRecord.length
    })
    const end = Uint8Array.from([
      ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length),
      ...u32(centralSize), ...u32(localSize), ...u16(0),
    ])
    const result = new Uint8Array(localSize + centralSize + end.length)
    let cursor = 0
    for (const record of localRecords) { result.set(record, cursor); cursor += record.length }
    for (const record of centralRecords) { result.set(record, cursor); cursor += record.length }
    result.set(end, cursor)
    return result
  }
  function makeXlsx(rows, sheetName = 'Rekap SiZisNur') {
    const xml = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
    const sheetRows = rows.map((row, r) => `<row r="${r + 1}">${row.map((value, c) => {
      const ref = `${String.fromCharCode(65 + c)}${r + 1}`
      if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`
      return `<c r="${ref}" t="inlineStr"><is><t>${xml(value)}</t></is></c>`
    }).join('')}</row>`).join('')
    const safeSheet = xml(sheetName.slice(0, 31))
    const files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${safeSheet}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
      ['xl/worksheets/sheet1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`],
    ]
    return zipStored(files)
  }
  function exportXlsx(filename, rows, sheet) {
    const blob = new Blob([makeXlsx(rows, sheet)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url)
  }

  const PERIOD_ARCHIVE_COLLECTION_LABELS = Object.freeze({
    transactions: 'Penerimaan',
    deposits: 'Setoran',
    ruleHistory: 'Riwayat Aturan',
    shiftSessions: 'Shift Amil',
    corrections: 'Koreksi',
    journalEntries: 'Jurnal',
    allocations: 'Alokasi',
    distributions: 'Penyaluran',
    batches: 'Batch Relawan',
    schedule: 'Jadwal',
    periodReports: 'Laporan Periode',
    publicIntakeLinks: 'Formulir Publik',
    notifications: 'Notifikasi',
    supportTickets: 'Tiket Bantuan',
    syncQueue: 'Antrean Sinkronisasi',
    audit: 'Audit Periode',
  })
  const PERIOD_ARCHIVE_EXCLUDED_COLLECTIONS = new Set([
    'periods', 'tenants', 'users', 'platformAdmins', 'platformAudit', 'platformSettings',
    'applications', 'authOtpChallenges',
  ])
  const PERIOD_ARCHIVE_KEY_LABELS = Object.freeze({
    id: 'ID',
    tenantId: 'ID Lembaga',
    periodId: 'ID Periode',
    personId: 'ID Person',
    mustahikId: 'ID Mustahik',
    transactionId: 'ID Transaksi',
    allocationId: 'ID Alokasi',
    depositId: 'ID Setoran',
    batchId: 'ID Batch',
    shiftId: 'ID Shift',
    amilId: 'ID Amil',
    operatorId: 'ID Operator',
    handledBy: 'Ditangani Oleh',
    verifiedBy: 'Diverifikasi Oleh',
    recordedBy: 'Dicatat Oleh',
    createdBy: 'Dibuat Oleh',
    approvedBy: 'Disetujui Oleh',
    deliveredBy: 'Diserahkan Oleh',
    createdAt: 'Waktu Dibuat',
    updatedAt: 'Waktu Diperbarui',
    openedAt: 'Waktu Dibuka',
    closedAt: 'Waktu Ditutup',
    verifiedAt: 'Waktu Verifikasi',
    deliveredAt: 'Waktu Disalurkan',
  })

  function archiveCellValue(value) {
    if (value === null || value === undefined) return ''
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
    try { return JSON.stringify(value) } catch { return String(value) }
  }

  function archiveColumnLabel(key) {
    if (PERIOD_ARCHIVE_KEY_LABELS[key]) return PERIOD_ARCHIVE_KEY_LABELS[key]
    return String(key).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (letter) => letter.toUpperCase())
  }

  function archiveDataSheet(name, records) {
    const preferred = ['id', 'tenantId', 'periodId', 'serial', 'name', 'personId', 'status', 'createdAt', 'updatedAt']
    const keySet = new Set()
    records.forEach((record) => Object.keys(record || {}).forEach((key) => keySet.add(key)))
    const keys = [
      ...preferred.filter((key) => keySet.has(key)),
      ...[...keySet].filter((key) => !preferred.includes(key)).sort((a, b) => a.localeCompare(b, 'id')),
    ]
    const maxRows = 1048575
    const selectedRecords = records.slice(0, maxRows)
    const rows = [
      keys.map(archiveColumnLabel),
      ...selectedRecords.map((record) => keys.map((key) => archiveCellValue(record?.[key]))),
    ]
    const widths = keys.map((key, index) => {
      const longest = Math.max(
        archiveColumnLabel(key).length,
        ...selectedRecords.slice(0, 100).map((record) => String(archiveCellValue(record?.[key])).slice(0, 72).length),
      )
      return Math.min(48, Math.max(14, longest + 2))
    })
    return { name, rows, widths, truncated: records.length - selectedRecords.length }
  }

  function archiveColumnName(zeroBasedIndex) {
    let value = zeroBasedIndex + 1
    let label = ''
    while (value > 0) {
      const remainder = (value - 1) % 26
      label = String.fromCharCode(65 + remainder) + label
      value = Math.floor((value - 1) / 26)
    }
    return label
  }

  function makeMultiSheetXlsx(sheets) {
    const xml = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
    const uniqueSheetName = (value, used) => {
      const base = String(value || 'Data').replace(/[\[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Data'
      let candidate = base
      let suffix = 2
      while (used.has(candidate.toLowerCase())) {
        const ending = ` ${suffix++}`
        candidate = `${base.slice(0, 31 - ending.length)}${ending}`
      }
      used.add(candidate.toLowerCase())
      return candidate
    }
    const usedNames = new Set()
    const prepared = sheets.map((sheet) => ({
      name: uniqueSheetName(sheet.name, usedNames),
      rows: Array.isArray(sheet.rows) && sheet.rows.length ? sheet.rows : [['Tidak ada data']],
      widths: Array.isArray(sheet.widths) ? sheet.widths : [],
    }))
    const contentTypes = prepared.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
    const workbookSheets = prepared.map((sheet, index) => `<sheet name="${xml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')
    const workbookRelationships = [
      ...prepared.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`),
      `<Relationship Id="rId${prepared.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    ].join('')
    const files = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${contentTypes}</Types>`],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="18000" windowHeight="9000" activeTab="0"/></bookViews><sheets>${workbookSheets}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${workbookRelationships}</Relationships>`],
      ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Aptos"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Aptos"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF145B43"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFE1E9E4"/></left><right style="thin"><color rgb="FFE1E9E4"/></right><top style="thin"><color rgb="FFE1E9E4"/></top><bottom style="thin"><color rgb="FFE1E9E4"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
    ]
    prepared.forEach((sheet, sheetIndex) => {
      const columnCount = Math.max(1, ...sheet.rows.map((row) => row.length))
      const columns = Array.from({ length: columnCount }, (_, index) => {
        const width = Math.min(60, Math.max(12, Number(sheet.widths[index]) || 18))
        return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`
      }).join('')
      const rowXml = sheet.rows.map((row, rowIndex) => {
        const height = rowIndex === 0 ? ' ht="26" customHeight="1"' : ''
        const cells = row.map((value, columnIndex) => {
          const ref = `${archiveColumnName(columnIndex)}${rowIndex + 1}`
          const style = rowIndex === 0 ? ' s="1"' : ' s="2"'
          if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"${style}><v>${value}</v></c>`
          if (typeof value === 'boolean') return `<c r="${ref}" t="b"${style}><v>${value ? 1 : 0}</v></c>`
          return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${xml(value)}</t></is></c>`
        }).join('')
        return `<row r="${rowIndex + 1}"${height}>${cells}</row>`
      }).join('')
      const endColumn = archiveColumnName(columnCount - 1)
      const lastRow = Math.max(1, sheet.rows.length)
      const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${columns}</cols><sheetData>${rowXml}</sheetData><autoFilter ref="A1:${endColumn}${lastRow}"/></worksheet>`
      files.push([`xl/worksheets/sheet${sheetIndex + 1}.xml`, worksheet])
    })
    return zipStored(files)
  }

  function collectArchiveReferences(value, fieldNames, output) {
    if (Array.isArray(value)) {
      value.forEach((item) => collectArchiveReferences(item, fieldNames, output))
      return
    }
    if (!value || typeof value !== 'object') return
    Object.entries(value).forEach(([key, item]) => {
      if (fieldNames.has(key)) {
        const values = Array.isArray(item) ? item : [item]
        values.forEach((entry) => {
          if (typeof entry === 'string' && entry.trim()) output.add(entry)
        })
      }
      collectArchiveReferences(item, fieldNames, output)
    })
  }

  function periodArchiveSheets(period) {
    const tenant = db.tenants.find((item) => item.id === period.tenantId) || null
    const periodCollections = new Map()
    Object.entries(db).forEach(([collection, records]) => {
      if (!Array.isArray(records) || PERIOD_ARCHIVE_EXCLUDED_COLLECTIONS.has(collection)) return
      const selected = records.filter((record) => record && record.tenantId === period.tenantId && record.periodId === period.id)
      if (selected.length) periodCollections.set(collection, selected)
    })

    const addRelatedCollection = (collection, predicate) => {
      const candidates = (db[collection] || []).filter((record) => record
        && record.tenantId === period.tenantId
        && (!record.periodId || record.periodId === period.id)
        && predicate(record))
      if (!candidates.length) return
      const existing = periodCollections.get(collection) || []
      const existingIds = new Set(existing.map((record) => record.id).filter(Boolean))
      const additions = candidates.filter((record) => !record.id || !existingIds.has(record.id))
      if (additions.length) periodCollections.set(collection, [...existing, ...additions])
    }
    const periodStart = Date.parse(period.openedAt || '')
    const periodEndText = String(period.closedAt || '')
    const periodEnd = /^\d{4}-\d{2}-\d{2}$/.test(periodEndText)
      ? Date.parse(`${periodEndText}T23:59:59.999Z`)
      : Date.parse(periodEndText)
    const withinPeriodWindow = (value) => {
      const date = Date.parse(value || '')
      return Number.isFinite(date) && Number.isFinite(periodStart) && Number.isFinite(periodEnd)
        && date >= periodStart && date <= periodEnd
    }

    // Preserve the rule version in force at period opening, followed by rule changes
    // made during the period. The current live rules are deliberately not treated as
    // historical evidence because they may have changed after this period closed.
    const tenantRuleHistory = (db.ruleHistory || []).filter((record) => record
      && record.tenantId === period.tenantId
      && (!record.periodId || record.periodId === period.id))
    const ruleHistoryTime = (record) => Date.parse(record?.appliedAt || record?.capturedAt || '')
    const priorRuleHistory = tenantRuleHistory
      .filter((record) => Number.isFinite(periodStart) && Number.isFinite(ruleHistoryTime(record))
        && ruleHistoryTime(record) < periodStart)
      .sort((a, b) => ruleHistoryTime(b) - ruleHistoryTime(a))[0]
    addRelatedCollection('ruleHistory', (record) => record.id === priorRuleHistory?.id
      || withinPeriodWindow(record.appliedAt || record.capturedAt))

    // Legacy transactions and their children can be linked without copying periodId
    // into every dependent collection. Keep the relationship tenant-scoped.
    const initiallySelectedRecords = [...periodCollections.values()].flat()
    const referencedTransactionIds = new Set()
    collectArchiveReferences(initiallySelectedRecords, new Set(['transactionId', 'transactionIds']), referencedTransactionIds)
    addRelatedCollection('transactions', (record) => referencedTransactionIds.has(record.id)
      || (!record.periodId && withinPeriodWindow(record.createdAt)))
    const transactionRecords = periodCollections.get('transactions') || []
    const transactionIds = new Set(transactionRecords.map((record) => record.id).filter(Boolean))

    const shiftIds = new Set([
      ...transactionRecords.map((record) => record.shiftId),
      ...(periodCollections.get('deposits') || []).map((record) => record.shiftId),
    ].filter(Boolean))
    addRelatedCollection('shiftSessions', (record) => shiftIds.has(record.id)
      || (!record.periodId && withinPeriodWindow(record.openedAt)))
    addRelatedCollection('corrections', (record) => transactionIds.has(record.transactionId))

    const allocationReferences = new Set()
    collectArchiveReferences(initiallySelectedRecords, new Set(['allocationId', 'allocationIds']), allocationReferences)
    addRelatedCollection('allocations', (record) => allocationReferences.has(record.id))
    const allocationIds = new Set((periodCollections.get('allocations') || []).map((record) => record.id).filter(Boolean))

    const batchReferences = new Set()
    collectArchiveReferences(initiallySelectedRecords, new Set(['batchId', 'batchIds']), batchReferences)
    addRelatedCollection('batches', (record) => batchReferences.has(record.id) || allocationIds.has(record.allocationId))
    const batchIds = new Set((periodCollections.get('batches') || []).map((record) => record.id).filter(Boolean))
    addRelatedCollection('distributions', (record) => allocationIds.has(record.allocationId) || batchIds.has(record.batchId))

    const allPeriodRecordIds = new Set([...periodCollections.values()].flat().map((record) => record.id).filter(Boolean))
    const journalReferenceIds = new Set(allPeriodRecordIds)
    addRelatedCollection('journalEntries', (record) => {
      const reference = String(record.reference || '')
      const tokens = new Set(reference.match(/[A-Za-z0-9_-]+/g) || [])
      return journalReferenceIds.has(reference) || [...tokens].some((token) => journalReferenceIds.has(token))
    })

    const syncReferenceFields = new Set([
      'transactionId', 'transactionIds', 'depositId', 'shiftId', 'correctionId',
      'allocationId', 'distributionId', 'batchId', 'periodId',
    ])
    addRelatedCollection('syncQueue', (record) => {
      const references = new Set()
      collectArchiveReferences(record, syncReferenceFields, references)
      return references.has(period.id) || [...references].some((reference) => allPeriodRecordIds.has(reference))
    })

    // Audit has no mandatory periodId in the prototype; include records explicitly
    // referencing an exported record, plus audit events timestamped within period dates.
    addRelatedCollection('audit', (record) => {
      const tokens = new Set(String(record.detail || '').match(/[A-Za-z0-9_-]+/g) || [])
      return [...tokens].some((token) => allPeriodRecordIds.has(token)) || withinPeriodWindow(record.at)
    })

    const periodRecords = [...periodCollections.values()].flat()
    const allocationRecords = periodCollections.get('allocations') || []
    const distributionRecords = periodCollections.get('distributions') || []
    const mustahikIds = new Set()
    const personIds = new Set()
    collectArchiveReferences(periodRecords, new Set(['mustahikId', 'mustahikIds', 'itemIds']), mustahikIds)
    collectArchiveReferences(periodRecords, new Set(['personId', 'personIds']), personIds)
    addRelatedCollection('notifications', (record) => personIds.has(record.personId) && withinPeriodWindow(record.date || record.createdAt))

    const relatedMustahiks = (db.mustahiks || []).filter((item) => item?.tenantId === period.tenantId && mustahikIds.has(item.id))
    relatedMustahiks.forEach((item) => { if (item.personId) personIds.add(item.personId) })
    const relatedPersons = (db.persons || []).filter((item) => item?.tenantId === period.tenantId && personIds.has(item.id))
    const relatedMuzakki = (db.muzakki || []).filter((item) => item?.tenantId === period.tenantId && personIds.has(item.personId))
    const relatedMemberships = (db.muzakkiMemberships || []).filter((item) => item?.tenantId === period.tenantId && personIds.has(item.personId))
    const householdIds = new Set(relatedPersons.map((item) => item.householdId).filter(Boolean))
    const relatedHouseholds = (db.households || []).filter((item) => item?.tenantId === period.tenantId && householdIds.has(item.id))

    const userIds = new Set((db.users || []).filter((item) => item?.tenantId === period.tenantId).map((item) => item.id))
    const referencedUserIds = new Set()
    periodRecords.forEach((record) => collectArchiveReferences(record, new Set(Object.keys(record || {}).filter((key) => /(?:By|Id)$/i.test(key))), referencedUserIds))
    const relatedUsers = (db.users || [])
      .filter((item) => item?.tenantId === period.tenantId && userIds.has(item.id) && referencedUserIds.has(item.id))
      .map((item) => ({ id: item.id, name: item.name, role: item.role, active: item.active }))

    const detailSheets = []
    const transactionLines = transactionRecords.flatMap((transaction) => (Array.isArray(transaction.lines) ? transaction.lines : []).map((line, index) => ({
      transactionId: transaction.id,
      serial: transaction.serial || '',
      createdAt: transaction.createdAt || '',
      personId: transaction.personId || '',
      status: transaction.status || '',
      lineNumber: index + 1,
      ...line,
    })))
    if (transactionLines.length) detailSheets.push(archiveDataSheet('Rincian Penerimaan', transactionLines))

    const allocationItems = allocationRecords.flatMap((allocation) => (Array.isArray(allocation.items) ? allocation.items : []).map((item, index) => ({
      allocationId: allocation.id,
      allocationName: allocation.name || '',
      status: allocation.status || '',
      itemNumber: index + 1,
      ...item,
    })))
    if (allocationItems.length) detailSheets.push(archiveDataSheet('Item Alokasi', allocationItems))

    const depositLinks = (periodCollections.get('deposits') || []).flatMap((deposit) => (Array.isArray(deposit.transactionIds) ? deposit.transactionIds : []).map((transactionId) => ({
      depositId: deposit.id,
      createdAt: deposit.createdAt || '',
      status: deposit.status || '',
      transactionId,
    })))
    if (depositLinks.length) detailSheets.push(archiveDataSheet('Relasi Setoran', depositLinks))

    const infoRows = [
      ['Informasi Arsip Periode', 'Nilai'],
      ['Nama Lembaga', tenant?.name || period.tenantId],
      ['ID Lembaga', period.tenantId],
      ['Nama Periode', window.__SIZISNUR_PERIOD_LABEL?.(period) || period.name || period.id],
      ['Klasifikasi Periode', period.isRamadan === true ? 'Di dalam bulan Ramadhan' : 'Di luar bulan Ramadhan'],
      ['ID Periode', period.id],
      ['Status', period.status],
      ['Tanggal Dibuka', period.openedAt || ''],
      ['Tanggal Diarsipkan', period.closedAt || ''],
      ['Waktu Ekspor', timestamp()],
      ['Jumlah Koleksi Dalam Arsip', periodCollections.size],
      ['Catatan cakupan', 'Record periode diambil dari tenant yang sama melalui periodId dan relasi langsung transaksi, shift, koreksi, jurnal, antrean sinkronisasi, serta audit dalam rentang tanggal periode.'],
      ['Catatan identitas', 'Identitas Muzakki, Mustahik, person, keluarga, dan petugas hanya disertakan bila dirujuk oleh record periode.'],
      ['Catatan audit', 'Audit dalam rentang tanggal periode disertakan; audit di luar rentang hanya disertakan bila detailnya merujuk ID record periode. Notifikasi terkait identitas disaring dengan cara yang sama berdasarkan tanggal.'],
      ['Catatan aturan', 'Riwayat aturan mencakup versi terakhir sebelum periode sebagai baseline dan perubahan dalam rentang periode, jika tersedia. Konfigurasi tarif aktif saat ini tidak dianggap sebagai snapshot historis.'],
      ['Catatan prototype', 'File berasal dari database lokal browser pada prototype; bukan salinan server/cloud atau dokumen keuangan yang diaudit.'],
    ]
    const countRows = [
      ['Koleksi', 'Jumlah Record'],
      ...[...periodCollections.entries()]
        .sort(([a], [b]) => a.localeCompare(b, 'id'))
        .map(([collection, records]) => [PERIOD_ARCHIVE_COLLECTION_LABELS[collection] || collection, records.length]),
      ['Identitas Mustahik terkait', relatedMustahiks.length],
      ['Identitas Muzakki terkait', relatedMuzakki.length],
      ['Data person terkait', relatedPersons.length],
      ['Keanggotaan Muzakki terkait', relatedMemberships.length],
      ['Petugas terkait', relatedUsers.length],
      ['Data keluarga terkait', relatedHouseholds.length],
    ]
    const sheets = [{ name: 'Ringkasan', rows: [...infoRows, [], ...countRows], widths: [34, 88] }]

    ;[...periodCollections.entries()]
      .sort(([a], [b]) => {
        const order = Object.keys(PERIOD_ARCHIVE_COLLECTION_LABELS)
        const ai = order.indexOf(a), bi = order.indexOf(b)
        if (ai >= 0 && bi >= 0) return ai - bi
        if (ai >= 0) return -1
        if (bi >= 0) return 1
        return a.localeCompare(b, 'id')
      })
      .forEach(([collection, records]) => {
        sheets.push(archiveDataSheet(PERIOD_ARCHIVE_COLLECTION_LABELS[collection] || collection, records))
      })

    if (relatedMuzakki.length) {
      sheets.push(archiveDataSheet('Muzakki Terkait', relatedMuzakki))
    }
    if (relatedMustahiks.length) sheets.push(archiveDataSheet('Mustahik Terkait', relatedMustahiks))
    if (relatedPersons.length) sheets.push(archiveDataSheet('Identitas Person', relatedPersons))
    if (relatedMemberships.length) sheets.push(archiveDataSheet('Membership Muzakki', relatedMemberships))
    if (relatedHouseholds.length) sheets.push(archiveDataSheet('Keluarga Terkait', relatedHouseholds))
    if (relatedUsers.length) sheets.push(archiveDataSheet('Petugas Terkait', relatedUsers))
    sheets.push(...detailSheets)

    const truncations = sheets.filter((sheet) => sheet.truncated > 0)
    if (truncations.length) {
      const summary = sheets.find((sheet) => sheet.name === 'Ringkasan')
      summary.rows.push([], ['Peringatan Batas Baris', 'Sebagian koleksi melebihi batas maksimal baris satu lembar Excel.'])
      truncations.forEach((sheet) => summary.rows.push([sheet.name, `${sheet.truncated} record tidak dimasukkan pada lembar ini.`]))
    }
    return sheets
  }

  function exportPeriodArchiveXlsx(period) {
    const sheets = periodArchiveSheets(period)
    const blob = new Blob([makeMultiSheetXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `SiZisNur-Arsip-${String(period.id).replace(/[^a-z0-9_-]/gi, '-')}-${dateToday()}.xlsx`
    link.click()
    URL.revokeObjectURL(url)
  }

  // QR kartu Muzakki memakai kamera terpisah dari QR transaksi dan QR Mustahik.
  let muzakkiCameraStream = null
  let muzakkiCameraLoop = null
  async function startMuzakkiCamera() {
    const video = $('muzakki-camera')
    if (!video) throw new Error('Elemen kamera kartu Muzakki tidak tersedia')
    if (!nav.mediaDevices?.getUserMedia) throw new Error('Browser tidak mendukung kamera. Tempel token QR secara manual.')
    if (!('BarcodeDetector' in window)) throw new Error('Pemindai QR native belum didukung browser ini. Tempel token QR secara manual.')
    muzakkiCameraStream = await nav.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    video.srcObject = muzakkiCameraStream; video.hidden = false; await video.play()
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
    muzakkiCameraLoop = window.setInterval(async () => {
      try {
        const codes = await detector.detect(video)
        if (codes.length) {
          const tokenInput = $('counter-muzakki-qr-token')
          if (tokenInput) tokenInput.value = codes[0].rawValue
          stopMuzakkiCamera()
          lookupCounterMuzakkiQr()
        }
      } catch (error) { if (error?.message) { stopMuzakkiCamera(); A.toast(error.message, 'error') } }
    }, 450)
  }
  function stopMuzakkiCamera() {
    if (muzakkiCameraLoop) window.clearInterval(muzakkiCameraLoop)
    muzakkiCameraLoop = null
    if (muzakkiCameraStream) muzakkiCameraStream.getTracks().forEach((track) => track.stop())
    muzakkiCameraStream = null
    const video = $('muzakki-camera')
    if (video) { video.pause(); video.srcObject = null; video.hidden = true }
  }

  // Camera scanner uses BarcodeDetector where the browser supports it. Manual input is always available.
  let cameraStream = null
  let cameraLoop = null
  async function startCamera(kind) {
    const video = $(`${kind}-camera`)
    if (!video) throw new Error('Elemen kamera tidak tersedia')
    if (!nav.mediaDevices?.getUserMedia) throw new Error('Browser tidak mendukung kamera. Masukkan kode secara manual.')
    if (!('BarcodeDetector' in window)) throw new Error('Pemindai QR native belum didukung browser ini. Masukkan kode secara manual.')
    cameraStream = await nav.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    video.srcObject = cameraStream; video.hidden = false; await video.play()
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
    const target = kind === 'amil' ? 'amil-scan-token' : 'volunteer-scan-token'
    const output = kind === 'amil' ? 'amil-scan-result' : 'volunteer-result'
    cameraLoop = window.setInterval(async () => {
      try {
        const codes = await detector.detect(video)
        if (codes.length) {
          $(target).value = codes[0].rawValue
          stopCamera()
          if (kind === 'amil') scanAmil(); else scanVolunteer()
        }
      } catch (_) { /* Camera frame not ready */ }
    }, 450)
  }
  function stopCamera() {
    if (cameraLoop) window.clearInterval(cameraLoop)
    cameraLoop = null
    if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop())
    cameraStream = null
    stopMuzakkiCamera()
    ;['amil-camera', 'volunteer-camera'].forEach((id) => { const video = $(id); if (video) { video.pause(); video.srcObject = null; video.hidden = true } })
  }
  function scanAmil() {
    const result = $('amil-scan-result')
    try {
      expirePending()
      const tx = parseTransactionToken($('amil-scan-token')?.value)
      if (!tx) throw new Error('QR atau nomor transaksi tidak ditemukan pada lembaga aktif')
      if (tx.status === 'expired') throw new Error('QR transaksi telah kedaluwarsa. Batas verifikasi 2 jam telah lewat; minta pembayar membuat rencana transaksi baru.')
      if (tx.status !== 'pending') throw new Error(`Transaksi berstatus ${tx.status}, bukan Pending`)
      const reject = canStaffRejectTransaction(tx) ? actionFor('Tolak transaksi', 'transaction-reject-open', tx.id, 'danger') : ''
      result.innerHTML = `<div class="alert ok">Transaksi ditemukan. Lembaga cocok.</div><div class="card scan-result-card"><b>${esc(A.displayName(A.person(tx.personId)))}</b><p>${esc(transactionPayerLabel(tx))} · ${esc(tx.serial)} · ${esc(transactionQuantitySummary(tx))} · ${money(effectiveTotals(tx).money)} · ${kilos(effectiveTotals(tx).rice)}</p><div class="form-actions">${actionFor('Lanjutkan verifikasi dan akad', 'amil-verify-open', tx.id, 'primary')} ${reject}</div></div>`
    } catch (error) { if (result) result.innerHTML = `<div class="alert danger">${esc(error.message)}</div>` }
  }
  function scanVolunteer() {
    const result = $('volunteer-result')
    try {
      const raw = String($('volunteer-scan-token')?.value || '').trim()
      if (!raw) throw new Error('Scan Kartu Mustahik atau masukkan ID Pendaftaran terlebih dahulu')
      const parts = raw.split('|')
      let mustahikId = raw
      let scannedRegistrationId = ''
      if (parts[0] === 'SIZISNUR') {
        if (parts[1] !== 'MUSTAHIK' || ![4, 5].includes(parts.length)) throw new Error('QR bukan Kartu Mustahik SiZisNur yang valid')
        if (parts[2] !== currentTenantId()) throw new Error('Kartu Mustahik bukan dari lembaga yang sedang aktif')
        mustahikId = parts[3]
        scannedRegistrationId = parts[4] || ''
      } else {
        const byRegistrationId = db.mustahiks.find((item) => item.tenantId === currentTenantId() && item.registrationId === raw)
        if (byRegistrationId) mustahikId = byRegistrationId.id
      }
      const batchId = $('volunteer-batch')?.value
      const batch = A.scoped('batches').find((x) => x.id === batchId && x.volunteerId === activeUser()?.id)
      if (!batch) throw new Error('Pilih batch tugas yang diberikan kepada akun ini')
      if (!batch.itemIds.includes(mustahikId)) throw new Error('Mustahik tidak terdaftar dalam batch ini')
      const mustahik = db.mustahiks.find((x) => x.id === mustahikId && x.tenantId === currentTenantId())
      const person = mustahik && db.persons.find((x) => x.id === mustahik.personId && x.tenantId === currentTenantId())
      if (!mustahik || !person) throw new Error('Data penerima tidak ditemukan')
      if (scannedRegistrationId && scannedRegistrationId !== mustahik.registrationId) throw new Error('ID Pendaftaran pada QR tidak cocok dengan kartu yang diterbitkan sistem')
      if (db.distributions.some((x) => x.tenantId === currentTenantId() && x.batchId === batch.id && x.mustahikId === mustahikId)) throw new Error('Bantuan untuk penerima ini sudah tercatat')
      const alloc = db.allocations.find((x) => x.id === batch.allocationId && x.tenantId === currentTenantId())
      assertAllocationFundSupported(alloc)
      assertAllocationNotCorrectionHeld(alloc)
      if (alloc.status !== 'disetujui') throw new Error('Alokasi sumber tidak lagi berstatus disetujui; konfirmasi ditahan.')
      if (!distributionAsnafAllowed(alloc.fundCategory, mustahik)) throw new Error(`Mustahik dengan asnaf ${mustahik.finalStatus || mustahik.asnaf || 'belum ditetapkan'} tidak memenuhi ketentuan penerima untuk ${alloc.fundCategory}.`)
      const item = alloc.items.find((x) => x.mustahikId === mustahikId)
      if (!item) throw new Error('Rincian penerima tidak ditemukan pada alokasi sumber')
      result.innerHTML = `<div class="alert ok">Kartu Mustahik cocok dengan batch sumber ${esc(alloc.fundCategory)} dan memenuhi ketentuan asnaf.</div><div class="card scan-result-card"><b>${esc(A.displayName(person))}</b><p>ID ${esc(mustahik.registrationId || '—')} · ${esc(mustahik.finalStatus || mustahik.asnaf)} · ${money(item.money)} · ${kilos(item.rice)}</p>${actionFor('Konfirmasi bantuan diterima', 'volunteer-confirm', `${batch.id}|${mustahikId}`, 'primary')}</div>`
    } catch (error) { if (result) result.innerHTML = `<div class="alert danger">${esc(error.message)}</div>` }
  }

  function openBatchModal() {
    const allocations = A.scoped('allocations').filter((x) => x.periodId === currentPeriod()?.id && x.status === 'disetujui' && !(x.correctionHold && !x.correctionHold.releasedAt))
    const volunteers = A.scoped('users').filter((x) => x.role === 'Relawan' && x.active)
    if (!allocations.length) throw new Error('Belum ada alokasi internal berkategori sumber dana yang disetujui Pengurus. Acuan workbook dan alokasi lama tanpa kategori tidak dapat masuk batch.')
    if (!volunteers.length) throw new Error('Belum ada akun Relawan aktif pada lembaga')
    A.modal('Buat batch distribusi', `<form data-v5-form="batch-create"><div class="grid-form">${A.fld('Nama batch', 'name', `Batch ${A.scoped('batches').length + 1}`, 'text', 'required')}${A.sel('Alokasi sumber', 'allocationId', allocations.map((x) => [x.id, `${x.name} · ${x.fundCategory} · ${x.items.length} penerima`]))}${A.sel('Relawan pelaksana', 'volunteerId', volunteers.map((x) => [x.id, A.displayName(x)]))}${A.fld('Tanggal rencana', 'plannedDate', dateToday(), 'date')}${A.textarea('ID Mustahik yang masuk batch (opsional)', 'mustahikIds', '')}</div><p class="caption">Kosongkan daftar ID untuk memasukkan seluruh penerima yang belum ditugaskan dari alokasi tersebut. Pisahkan ID dengan koma atau baris baru.</p>${formButton('Simpan batch')}</form>`)
  }
  function batchView(batchId) {
    const batch = A.scoped('batches').find((x) => x.id === batchId)
    if (!batch) throw new Error('Batch tidak ditemukan')
    const alloc = db.allocations.find((x) => x.id === batch.allocationId)
    const rows = batch.itemIds.map((id) => {
      const mustahik = db.mustahiks.find((x) => x.id === id)
      const person = db.persons.find((x) => x.id === mustahik?.personId)
      const done = A.scoped('distributions').some((x) => x.batchId === batch.id && x.mustahikId === id)
      return [esc(A.displayName(person, id)), esc(mustahik?.finalStatus || mustahik?.asnaf), done ? 'Diterima' : 'Menunggu', `<span class="mono">${esc(mustahikToken(mustahik))}</span>`]
    })
    A.modal(batch.name, `<div class="mini-list"><div class="mini-item"><span>Relawan</span><b>${A.identityPeekUser(batch.volunteerId)}</b></div><div class="mini-item"><span>Alokasi</span><b>${esc(alloc?.name)}</b></div><div class="mini-item"><span>Progres</span><b>${batch.completed || 0} / ${batch.itemIds.length}</b></div></div>${A.table(['Mustahik', 'Asnaf', 'Status', 'QR token'], rows)}`)
  }

  document.addEventListener('click', (event) => {
    const dependentAction = event.target.closest('[data-dependent-action]')
    if (dependentAction) {
      const editor = dependentAction.closest('[data-dependent-editor]')
      const list = editor?.querySelector('[data-dependent-member-list]')
      if (!editor || !list) return
      const rows = [...list.querySelectorAll('[data-dependent-row]')]
      if (dependentAction.dataset.dependentAction === 'add-row') {
        if (rows.length >= 1000) return A.toast('Maksimal 1.000 anggota keluarga dapat dicatat.', 'error')
        list.insertAdjacentHTML('beforeend', familyDependentRowMarkup(rows.length, {}, false))
      } else if (dependentAction.dataset.dependentAction === 'remove-row') {
        if (rows.length <= 1) {
          rows[0]?.querySelectorAll('input').forEach((input) => { input.value = '' })
        } else dependentAction.closest('[data-dependent-row]')?.remove()
      }
      const form = editor.closest('form')
      refreshFamilyFitrahCount(form)
      return
    }
    const jump = event.target.closest('[data-guide-target]')
    if (!jump) return
    const target = document.getElementById(jump.dataset.guideTarget)
    if (!target) return
    target.open = true
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })

  // Custom click actions live under a separate data attribute so legacy controls keep their existing handlers.
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-v5-action]')
    if (!button) return
    const key = button.dataset.v5Action
    const id = button.dataset.id
    try {
      switch (key) {
        case 'open-help': state.page = 'help'; A.render(); break
        case 'open-prototype': state.page = 'prototype'; A.render(); break
        case 'quick-page': if (!canV5(id)) throw new Error('Role tidak memiliki akses'); state.page = id; A.render(); break
        case 'tenant-join': joinTenantModal(); break
        case 'tenant-gallery-prev':
        case 'tenant-gallery-next': {
          const track = Array.from(document.querySelectorAll('[data-gallery-track]')).find((item) => item.dataset.galleryTrack === id)
          if (track) {
            const direction = key === 'tenant-gallery-next' ? 1 : -1
            if (typeof track.scrollBy === 'function') track.scrollBy({ left: direction * Math.max(220, track.clientWidth * 0.85), behavior: 'smooth' })
            else track.scrollLeft = (track.scrollLeft || 0) + direction * 240
          }
          break
        }
        case 'territory-rw-add': openRwEditor(); break
        case 'territory-rw-edit': openRwEditor(id); break
        case 'territory-rw-delete': {
          if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat mengubah master wilayah')
          const rw = db.rws.find((x) => x.id === id && x.tenantId === currentTenantId())
          if (!rw) throw new Error('RW tidak ditemukan pada lembaga aktif')
          if (db.rts.some((x) => x.rwId === id && x.tenantId === currentTenantId())) throw new Error('Hapus seluruh RT di dalam RW terlebih dahulu')
          if (db.persons.some((x) => x.tenantId === currentTenantId() && x.rwId === id)) throw new Error('RW masih dipakai identitas warga dan tidak dapat dihapus')
          db.rws = db.rws.filter((x) => x.id !== id); A.aud('WILAYAH_RW_HAPUS', `RW ${rw.name} dihapus`); A.persist(); A.render(); break
        }
        case 'territory-rt-add': openRtEditor(id); break
        case 'territory-rt-edit': openRtEditor('', id); break
        case 'territory-rt-delete': {
          if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat mengubah master wilayah')
          const rt = db.rts.find((x) => x.id === id && x.tenantId === currentTenantId())
          if (!rt) throw new Error('RT tidak ditemukan pada lembaga aktif')
          if (db.persons.some((x) => x.tenantId === currentTenantId() && x.rtId === id)) throw new Error('RT masih dipakai identitas warga dan tidak dapat dihapus')
          db.rts = db.rts.filter((x) => x.id !== id); A.aud('WILAYAH_RT_HAPUS', `RT ${rt.name} dihapus`); A.persist(); A.render(); break
        }
        case 'muzakki-register': muzakkiRegisterModal(); break
        case 'mustahik-new': if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin yang dapat membuat survei Mustahik'); A.mustahikModal?.(null); break
        case 'mustahik-detail-v5': { if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin yang dapat melihat detail survei Mustahik'); const m = A.scoped('mustahiks').find((x) => x.id === id); if (!m) throw new Error('Mustahik tidak ditemukan'); showMustahikDetail(m); break }
        case 'mustahik-edit-confirm-v5': { if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin yang dapat mengubah survei Mustahik'); const m = A.scoped('mustahiks').find((x) => x.id === id); if (!m) throw new Error('Mustahik tidak ditemukan'); const p = A.person(m.personId); A.modal('Konfirmasi edit survei', `${alert(`Anda akan membuka mode edit untuk survei ${esc(A.displayName(p, m.id))}. Data belum berubah. Perubahan hanya diterapkan setelah Anda meninjau lalu mengonfirmasi penyimpanan.`, 'warn')}<div class="form-actions">${actionFor('Kembali ke detail', 'mustahik-detail-v5', m.id)}${actionFor('Lanjut edit survei', 'mustahik-edit-v5', m.id, 'primary')}</div>`); break }
        case 'mustahik-edit-v5': { if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin yang dapat mengubah survei Mustahik'); const m = A.scoped('mustahiks').find((x) => x.id === id); if (!m) throw new Error('Mustahik tidak ditemukan'); A.mustahikModal?.(m); break }
        case 'mustahik-verify-v5': { if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin yang dapat memverifikasi Mustahik'); const m = A.scoped('mustahiks').find((x) => x.id === id); if (!m) throw new Error('Mustahik tidak ditemukan'); m.status = 'terverifikasi'; m.verifiedBy = activeUser().id; m.verifiedAt = timestamp(); A.aud('MUSTAHIK_VERIFIKASI', `Verifikasi ${m.id}`); A.persist(); A.render(); break }
        case 'mustahik-card-view-v5': showMustahikCardModal(id); break
        case 'mustahik-card-issue-v5': { if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin yang dapat menerbitkan Kartu Mustahik'); const { mustahik, person } = getMustahikCardData(id); const issued = issueMustahikCardAndNotify(mustahik, person, { channels: ['email'] }); if (!issued) throw new Error('Kartu sudah pernah diterbitkan atau antrean penerbitan tidak tersedia.'); A.modal(`Kartu Mustahik · ${A.displayName(person)}`, `${alert('Kartu diterbitkan melalui jalur Email/lokal saja. Notifikasi WhatsApp tidak dibuat pada jalur ini; gunakan handshake sebelum penerbitan bila kartu perlu dikirim melalui WhatsApp.', 'light')}${mustahikCardModalMarkup(mustahik, person)}`, true); break }
        case 'mustahik-wa-start-v5': { if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin yang dapat memulai handshake WhatsApp'); const result = window.__SIZISNUR_MUSTAHIK_WA?.start?.(id); if (!result) throw new Error('Modul handshake WhatsApp Mustahik belum tersedia.'); break }
        case 'mustahik-card-png-v5': if (activeUser()?.role !== 'Admin') throw new Error('Akses kartu Mustahik ditolak'); downloadMustahikCardPng(id).catch((error) => A.toast(error.message || String(error), 'error')); break
        case 'mustahik-card-pdf-v5': if (activeUser()?.role !== 'Admin') throw new Error('Akses kartu Mustahik ditolak'); printMustahikCardPdf(id); break
        case 'muzakki-list-filter-reset':
          resetDirectoryFilterState('muzakkiList'); A.render(); break
        case 'mustahik-list-filter-reset':
          resetDirectoryFilterState('mustahikList'); A.render(); break
        case 'tenant-switch-button': switchTenant(id, state.page); break
        case 'household-add': $('household-rows')?.insertAdjacentHTML('beforeend', '<div class="household-row"><input name="memberName" placeholder="Nama anggota" required><input name="relation" placeholder="Hubungan"><button type="button" class="btn sm danger" data-v5-action="household-remove">Hapus</button></div>'); break
        case 'household-remove': button.closest('.household-row')?.remove(); break
        case 'self-tx-new': openSelfTransaction(); break
        case 'self-tx-cancel-open': openMuzakkiTransactionCancel(id); break
        case 'operator-new': if (!['Operator', 'Amil'].includes(activeUser()?.role)) throw new Error('Hanya Operator atau Amil yang dapat mencatat transaksi'); openOperatorTransactionModal(); break
        case 'amil-scan': scanAmil(); break
        case 'transaction-reject-open': openStaffTransactionReject(id); break
        case 'camera-start': await startCamera(button.dataset.camera); break
        case 'muzakki-card-view': {
          const user = activeUser()
          if (!['Admin', 'Operator', 'Amil'].includes(user?.role)) throw new Error('Akses kartu Muzakki ditolak')
          showMuzakkiCardModal(id)
          break
        }
        case 'muzakki-card-self': {
          if (activeUser()?.role !== 'Muzakki') throw new Error('Aksi ini hanya tersedia bagi pemilik akun Muzakki')
          const person = currentAccountPerson()
          if (!person) throw new Error('Keanggotaan lembaga belum tersedia')
          const issued = ensureMuzakkiCard(person, 'self-service')
          simulateMuzakkiCardDelivery(person, issued.card, { isRequest: !issued.created })
          A.persist(); showMuzakkiCardModal(person.id, issued.created)
          break
        }
        case 'muzakki-card-png': {
          const user = activeUser(), ownPerson = user?.role === 'Muzakki' ? currentAccountPerson() : null
          if (!['Admin', 'Operator', 'Amil'].includes(user?.role) && ownPerson?.id !== id) throw new Error('Akses kartu Muzakki ditolak')
          downloadMuzakkiCardPng(id).catch((error) => A.toast(error.message || String(error), 'error')); break
        }
        case 'muzakki-card-pdf': {
          const user = activeUser(), ownPerson = user?.role === 'Muzakki' ? currentAccountPerson() : null
          if (!['Admin', 'Operator', 'Amil'].includes(user?.role) && ownPerson?.id !== id) throw new Error('Akses kartu Muzakki ditolak')
          printMuzakkiCardPdf(id); break
        }
        case 'confirm-family-save': {
          const form = document.querySelector('form[data-v5-form="family-save"]')
          if (!form) throw new Error('Formulir data keluarga tidak ditemukan')
          familySave(form)
          A.persist()
          state.modal = null
          A.render()
          A.toast('Data keluarga tanggungan berhasil diperbarui', 'success')
          break
        }
        case 'muzakki-qr-lookup': lookupCounterMuzakkiQr(); break
        case 'muzakki-camera-start': await startMuzakkiCamera(); break
        case 'counter-muzakki-select': selectCounterMuzakki(id); break
        case 'amil-verify-open': { const tx = tenantTransactionRecords().find((x) => x.id === id); if (!tx) throw new Error('Transaksi tidak ditemukan pada lembaga aktif'); verifyTransactionModal(tx); break }
        case 'shift-open': shiftControl(true); break
        case 'shift-close': shiftControl(false); break
        case 'shift-detail': showShiftDetailsV5(id); break
        case 'shift-filter-apply': {
          const user = activeUser()
          const filters = state.filters.shiftTracking || (state.filters.shiftTracking = { amilId: '', from: '', to: '', status: 'all', sort: 'opened-desc' })
          if (user?.role !== 'Amil') filters.amilId = $('shift-filter-amil')?.value || ''
          filters.from = $('shift-filter-from')?.value || ''
          filters.to = $('shift-filter-to')?.value || ''
          filters.status = $('shift-filter-status')?.value || 'all'
          filters.sort = $('shift-filter-sort')?.value || 'opened-desc'
          if (filters.from && filters.to && filters.from > filters.to) throw new Error('Tanggal mulai filter tidak boleh melewati tanggal akhir')
          A.render(); break
        }
        case 'shift-filter-reset':
          state.filters.shiftTracking = { amilId: '', from: '', to: '', status: 'all', sort: 'opened-desc' }
          A.render(); break
        case 'export-shifts-csv': {
          const records = shiftTrackingRecordsV5()
          A.downloadFile(`SiZisNur-Shift-Amil-${dateToday()}.csv`, 'text/csv;charset=utf-8', A.csv(shiftReportRowsV5(records)))
          break
        }
        case 'export-shifts-xlsx': {
          const records = shiftTrackingRecordsV5()
          exportXlsx(`SiZisNur-Shift-Amil-${dateToday()}.xlsx`, shiftReportRowsV5(records), 'Shift Amil')
          break
        }
        case 'period-archive-export': {
          if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin Lembaga yang dapat mengunduh arsip periode')
          const period = (db.periods || []).find((item) => item.id === id && item.tenantId === currentTenantId())
          if (!period || period.status !== 'arsip') throw new Error('Ekspor hanya tersedia untuk periode berstatus Arsip pada lembaga aktif')
          exportPeriodArchiveXlsx(period)
          A.toast('Workbook arsip periode berhasil diunduh')
          break
        }
        case 'receipt-open': { const tx = db.transactions.find((x) => x.id === id); if (!tx || (activeUser()?.role === 'Muzakki' ? !isPersonalTransaction(tx) : !canViewTransaction(tx))) throw new Error('Struk tidak ditemukan atau bukan milik akun ini'); showReceiptV5(tx); break }
        case 'receipt-png': { const tx = db.transactions.find((x) => x.id === id); if (!tx || (activeUser()?.role === 'Muzakki' ? !isPersonalTransaction(tx) : !canViewTransaction(tx))) throw new Error('Transaksi tidak ditemukan atau bukan milik akun ini'); await downloadReceiptPng(tx); break }
        case 'receipt-pdf': { const tx = db.transactions.find((x) => x.id === id); if (!tx || (activeUser()?.role === 'Muzakki' ? !isPersonalTransaction(tx) : !canViewTransaction(tx))) throw new Error('Transaksi tidak ditemukan atau bukan milik akun ini'); A.printWindow(`Bukti transaksi ${tx.serial}`, A.receiptHtml(tx), false); break }
        case 'receipt-thermal': { const tx = db.transactions.find((x) => x.id === id); if (!tx || (activeUser()?.role === 'Muzakki' ? !isPersonalTransaction(tx) : !canViewTransaction(tx))) throw new Error('Transaksi tidak ditemukan atau bukan milik akun ini'); makeReceiptPrint(tx, true); break }
        case 'muzakki-history': { const txs = A.scoped('transactions').filter((x) => x.personId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); A.modal('Riwayat transaksi Muzakki', A.table(['Tanggal', 'Nomor', 'Jenis', 'Sumber Input', 'Uang', 'Beras', 'Status'], txs.map((x) => [esc(new Date(x.createdAt).toLocaleString('id-ID')), esc(x.serial), esc(x.lines.map((l) => l.category).join(', ')), transactionSourceMarkup(x), money(effectiveTotals(x).money), kilos(effectiveTotals(x).rice), statusPill(x.status, 'transaction')]))); break }
        case 'operator-person-new': if (!['Admin', 'Operator', 'Amil'].includes(activeUser()?.role)) throw new Error('Akses ditolak'); operatorPersonModal(); break
        case 'deposit-create': if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang dapat membuat berita acara'); openDepositBatchModal(); break
        case 'deposit-stage1-open': if (activeUser()?.role !== 'Bendahara') throw new Error('Akses baca saja'); depositStage1Modal(id); break
        case 'deposit-stage2-open': if (activeUser()?.role !== 'Bendahara') throw new Error('Akses baca saja'); depositStage2Modal(id); break
        case 'allocation-view': { const x = A.scoped('allocations').find((a) => a.id === id); if (!x) throw new Error('Alokasi tidak ditemukan'); A.modal(x.name, A.table(['Mustahik', 'Uang', 'Beras'], x.items.map((i) => { const mustahik = db.mustahiks.find((m) => m.id === i.mustahikId && m.tenantId === currentTenantId()); const person = db.persons.find((p) => p.id === mustahik?.personId && p.tenantId === currentTenantId()); return [esc(A.displayName(person, i.mustahikId)), money(i.money), kilos(i.rice)] }))); break }
        case 'allocation-flexible': flexibleAllocationModal(); break
        case 'allocation-correction-hold-open': allocationCorrectionHoldModal(id); break
        case 'workbook-stage-1': window.dispatchEvent(new CustomEvent('sizisnur-v5-workbook', { detail: { stage: 1 } })); break
        case 'workbook-stage-2': window.dispatchEvent(new CustomEvent('sizisnur-v5-workbook', { detail: { stage: 2 } })); break
        case 'allocation-submit-v5': { if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang mengajukan alokasi'); const x = A.scoped('allocations').find((a) => a.id === id); if (!x || x.status !== 'draf') throw new Error('Rencana bukan draf'); assertAllocationFundSupported(x); assertAllocationNotCorrectionHeld(x); x.items.forEach((item) => { const recipient = db.mustahiks.find((m) => m.id === item.mustahikId && m.tenantId === currentTenantId()); if (!distributionAsnafAllowed(x.fundCategory, recipient)) throw new Error(`Penerima ${item.mustahikId} tidak lagi memenuhi aturan asnaf untuk ${x.fundCategory}. Perbarui alokasi terlebih dahulu.`) }); x.status = 'diajukan'; x.submittedAt = timestamp(); A.aud('ALOKASI_AJUKAN', `Bendahara mengajukan ${x.id} dari ${x.fundCategory}`); A.persist(); A.render(); break }
        case 'allocation-review-v5': { if (activeUser()?.role !== 'Pengurus') throw new Error('Hanya Pengurus yang meninjau alokasi'); const x = A.scoped('allocations').find((a) => a.id === id); if (!x || x.status !== 'diajukan') throw new Error('Rencana tidak menunggu keputusan'); assertAllocationFundSupported(x); assertAllocationNotCorrectionHeld(x); A.modal('Persetujuan Pengurus', `<div class="alert light">Sumber dana: <b>${esc(x.fundCategory)}</b>. Periksa daftar penerima, jumlah bantuan, dan asnaf. Aturan penerima: ${x.fundCategory === 'Zakat Fitrah' ? 'seluruh 8 golongan asnaf' : 'Fakir dan Miskin'}.</div><form data-v5-form="allocation-review" data-id="${esc(id)}">${A.sel('Keputusan', 'decision', [['disetujui', 'Setujui'], ['ditolak', 'Tolak']])}${A.textarea('Catatan keputusan', 'note', '')}${formButton('Simpan keputusan')}</form>`); break }
        case 'batch-new': openBatchModal(); break
        case 'batch-view': batchView(id); break
        case 'volunteer-lookup': scanVolunteer(); break
        case 'volunteer-select': { const [batchId, mid] = id.split('|'); const input = $('volunteer-scan-token'); if (input) input.value = mustahikToken(db.mustahiks.find((x) => x.id === mid)); const select = $('volunteer-batch'); if (select) select.value = batchId; scanVolunteer(); break }
        case 'volunteer-confirm': { if (activeUser()?.role !== 'Relawan') throw new Error('Hanya Relawan yang dapat mengonfirmasi penyaluran'); const [batchId, mid] = id.split('|'); const batch = A.scoped('batches').find((x) => x.id === batchId && x.volunteerId === activeUser().id); if (!batch || !batch.itemIds.includes(mid)) throw new Error('Penerima tidak terdaftar dalam batch Relawan'); addDistributionRecord(batch, mid); A.persist(); A.render(); A.toast('Penerimaan bantuan tercatat'); break }
        case 'correction-new': openCorrectionRequest(id); break
        case 'correction-review-open': openCorrectionReview(id); break
        case 'correction-cancel-open': openCorrectionCancel(id); break
        case 'correction-category-map-open': openCategoryMapping(id); break
        case 'export-report-csv': reportCsv(); break
        case 'export-report-xlsx': exportXlsx(`SiZisNur-Rekap-${dateToday()}.xlsx`, reportRows(), 'Rekap ZIS'); break
        case 'export-report-pdf': {
          const rows = reportRows()
          const topRows = rows.slice(0, 3)
          const columns = rows[3] || ['Data']
          const bodyRows = rows.slice(4)
          const printHtml = `<h2>Laporan SiZisNur — ${esc(A.tenant().name)}</h2><p>Seluruh baris data untuk filter laporan aktif. Dokumen Laporan.</p><table><tbody>${topRows.map((r) => `<tr><th>${esc(r[0])}</th><td>${esc(r[1] ?? '')}</td></tr>`).join('')}</tbody></table><br><table><thead><tr>${columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${bodyRows.map((r) => `<tr>${columns.map((_, i) => `<td>${esc(r[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`
          A.printWindow('Laporan SiZisNur', printHtml, false)
          break
        }
        case 'export-ledger-xlsx': exportXlsx(`SiZisNur-Jurnal-${dateToday()}.xlsx`, [['Tanggal', 'Kode', 'Keterangan', 'Akun Debit', 'Debit', 'Akun Kredit', 'Kredit', 'Satuan', 'Referensi'], ...A.scoped('journalEntries').map((x) => [x.date, x.code, x.description, x.accountDebit, x.debit, x.accountCredit, x.credit, x.unit || 'IDR', x.reference])], 'Jurnal Umum'); break
        case 'amil-help': state.page = 'amil-guide'; A.render(); break
        default: break
      }
    } catch (error) { console.error(error); A.toast(error.message || String(error), 'error') }
  })

  function switchTenant(tenantId, returnPage = 'my-zis') {
    const u = activeUser()
    if (u?.role !== 'Muzakki' || !memberForUser(u.id, tenantId)) throw new Error('Akun ini belum terdaftar di lembaga tersebut')
    A.session.tenantId = tenantId
    saveSession()
    state.page = ['my-zis', 'muzakki-services', 'pay-plan'].includes(returnPage) ? returnPage : 'my-zis'
    A.persist(); A.render(); trySync()
  }
  document.addEventListener('input', (event) => {
    const field = event.target
    if (field?.id === 'muzakki-list-search') {
      directoryFilterState('muzakkiList').search = field.value
      renderMuzakkiDirectoryTable()
      return
    }
    if (field?.id === 'mustahik-list-search') {
      directoryFilterState('mustahikList').search = field.value
      renderMustahikDirectoryTable()
      return
    }
    if (field?.id === 'counter-muzakki-search') renderCounterMuzakkiSearch(field.value)
    if (field?.dataset?.format) formatInputValue(field)
    const dependentEditor = field?.closest?.('[data-dependent-editor]')
    if (dependentEditor) {
      refreshFamilyFitrahCount(field.form || dependentEditor.closest('form'))
      return
    }
    const shared = field?.closest?.('[data-shared-transaction="yes"]')
    if (shared) {
      const parentForm = shared.closest('form')
      if (parentForm) delete parentForm.dataset.excessDecision
      if (field.matches('[data-line-field="value"], [data-line-field="assetsValue"]')) field.dataset.autoFill = 'false'
      updateSharedTransactionForm(shared)
      return
    }
    if (field?.form && ['self-transaction', 'operator-transaction'].includes(field.form.dataset.v5Form)) updateSharedTransactionForm(field.form.querySelector('[data-shared-transaction="yes"]'))
  })
  async function handleQrImageUpload(field) {
    const kind = field?.dataset?.qrImageScan
    if (!['amil', 'volunteer', 'muzakki-card'].includes(kind) || !field.files?.[0]) return
    try {
      // Stop live scanning before image decoding so camera and upload cannot race.
      if (kind === 'muzakki-card') stopMuzakkiCamera()
      else stopCamera()
      const value = await window.SiZisNurQRImage.decode(field.files[0])
      if (kind === 'amil') {
        const token = $('amil-scan-token')
        if (!token) throw new Error('Form scan transaksi Amil tidak tersedia.')
        token.value = value
        scanAmil()
      } else if (kind === 'volunteer') {
        const token = $('volunteer-scan-token')
        if (!token) throw new Error('Form scan penerima tidak tersedia.')
        token.value = value
        scanVolunteer()
      } else {
        const token = $('counter-muzakki-qr-token')
        if (!token) throw new Error('Form scan kartu Muzakki tidak tersedia.')
        token.value = value
        lookupCounterMuzakkiQr()
      }
    } catch (error) {
      A.toast(error.message || 'Gambar QR tidak dapat dibaca.', 'error')
    } finally {
      field.value = ''
    }
  }

  document.addEventListener('change', (event) => {
    const field = event.target
    if (field?.dataset?.qrImageScan) { handleQrImageUpload(field); return }
    const dependentEditor = field?.closest?.('[data-dependent-editor]')
    if (dependentEditor) {
      if (field.matches('[data-dependent-mode]')) toggleFamilyDependentPanels(dependentEditor)
      refreshFamilyFitrahCount(field.form || dependentEditor.closest('form'))
      return
    }
    const directoryFilterIds = {
      'muzakki-list-domicile-filter': 'muzakkiList',
      'muzakki-list-rw-filter': 'muzakkiList',
      'muzakki-list-rt-filter': 'muzakkiList',
      'mustahik-list-domicile-filter': 'mustahikList',
      'mustahik-list-rw-filter': 'mustahikList',
      'mustahik-list-rt-filter': 'mustahikList',
      'mustahik-list-asnaf-filter': 'mustahikList',
      'mustahik-list-verification-filter': 'mustahikList',
    }
    const directoryName = directoryFilterIds[field?.id]
    if (directoryName) {
      const filters = directoryFilterState(directoryName)
      if (field.id.endsWith('-domicile-filter')) {
        filters.domicile = ['warga_daerah', 'non_daerah'].includes(field.value) ? field.value : 'all'
        if (filters.domicile === 'non_daerah') { filters.rwId = ''; filters.rtId = '' }
      } else if (field.id.endsWith('-rw-filter')) {
        filters.rwId = field.value || ''
        filters.rtId = ''
      } else if (field.id.endsWith('-rt-filter')) {
        filters.rtId = field.value || ''
        if (filters.rtId) {
          const rt = db.rts.find((item) => item.id === filters.rtId && item.tenantId === currentTenantId() && item.active !== false)
          if (rt) filters.rwId = rt.rwId
        }
      } else if (field.id === 'mustahik-list-asnaf-filter') {
        filters.asnaf = field.value || 'all'
      } else if (field.id === 'mustahik-list-verification-filter') {
        filters.verification = field.value || 'all'
      }
      A.render()
      return
    }
    const shared = field?.closest?.('[data-shared-transaction="yes"]')
    if (shared) {
      const parentForm = shared.closest('form')
      if (parentForm) delete parentForm.dataset.excessDecision
      const row = field.closest('[data-transaction-line]')
      if (field.matches('[data-line-field="category"]')) {
        const quantity = row?.querySelector('[data-line-field="jiwa"]')
        if (quantity) quantity.value = '1'
        const amount = row?.querySelector('[data-line-field="value"]')
        if (amount) { amount.dataset.autoFill = 'true'; amount.value = '' }
        const media = row?.querySelector('[data-line-field="type"]')
        if (media && field.value !== 'Zakat Fitrah') media.value = 'uang'
        const kafaratStage = row?.querySelector('[data-line-field="kafaratFeedingConfirmed"]')
        if (kafaratStage) kafaratStage.value = 'no'
        const excessChoice = row?.querySelector('[data-line-field="autoExcess"]')
        if (excessChoice) excessChoice.checked = false
      }
      if (field.matches('[data-line-field="type"]')) {
        const amount = row?.querySelector('[data-line-field="value"]')
        if (amount) { amount.dataset.autoFill = 'true'; amount.value = '' }
      }
      if (field.matches('[data-line-field="kafaratType"]')) {
        const stage = row?.querySelector('[data-line-field="kafaratFeedingConfirmed"]')
        if (stage) stage.value = 'no'
      }
      updateSharedTransactionForm(shared)
      return
    }
    const domicileForm = field?.form
    if (domicileForm && ['domicileStatus', 'rwId'].includes(field.name)) refreshDomicileControls(domicileForm, field.name === 'rwId' ? { rwId: field.value } : {})
    if (field.name === 'tenantId' && domicileForm?.dataset?.v5Form === 'join-tenant') {
      const wrapper = domicileForm.querySelector('[data-domicile-fields]')
      if (wrapper) { wrapper.innerHTML = domicileFieldMarkup(null, field.value); refreshDomicileControls(domicileForm) }
      const tenantPreview = domicileForm.querySelector('#tenant-join-preview')
      const selectedInstitution = db.tenants.find((institution) => institution.id === field.value && institution.status === 'aktif')
      if (tenantPreview && selectedInstitution) tenantPreview.innerHTML = tenantJoinProfileMarkup(selectedInstitution)
    }
    if (field.name === 'personId' && domicileForm?.dataset?.v5Form === 'operator-transaction') {
      const person = db.persons.find((x) => x.id === field.value && x.tenantId === currentTenantId())
      if (person) {
        for (const key of ['name', 'phone', 'email', 'address']) { const input = domicileForm.elements[key]; if (input) input.value = person[key] || '' }
        if (domicileForm.elements.domicileStatus) domicileForm.elements.domicileStatus.value = person.domicileStatus || 'non_daerah'
        syncCounterPersonMode(domicileForm, person)
        refreshDomicileControls(domicileForm, { rwId: person.rwId, rtId: person.rtId })
      } else {
        for (const key of ['name', 'phone', 'email', 'address']) { const input = domicileForm.elements[key]; if (input) input.value = '' }
        if (domicileForm.elements.domicileStatus) domicileForm.elements.domicileStatus.value = 'non_daerah'
        syncCounterPersonMode(domicileForm, null)
        refreshDomicileControls(domicileForm)
      }
    }
    if (field.id === 'muzakki-tenant-switch') {
      try { switchTenant(field.value, state.page) } catch (error) { A.toast(error.message, 'error') }
    }
    if (field.id === 'dashboard-medium-filter') {
      state.filters.dashboardMedium = field.value === 'beras' ? 'beras' : 'uang'
      A.render()
    }
    if (field.id === 'dashboard-status-filter') {
      state.filters.dashboardStatus = ['diterima', 'terverifikasi', 'tersalurkan'].includes(field.value) ? field.value : 'terverifikasi'
      A.render()
    }
    if (field.id === 'trendMetricSelect') {
      state.filters.trendMetric = field.value === 'beras' ? 'beras' : 'uang'
      A.render()
    }
    if (field.id === 'trendRangeSelect') {
      state.filters.trendRange = Number(field.value) === 14 ? 14 : 7
      A.render()
    }
    if (field.id === 'report-period') { state.filters.reportPeriod = field.value; A.render() }
    if (field.id === 'report-type') { state.filters.reportType = field.value; A.render() }
  })

  function openDepositBatchModal() {
    const transactions = tenantTransactionRecords().filter((x) => x.periodId === currentPeriod()?.id && x.status === 'paid' && x.shiftId && db.shiftSessions.some((shift) => shift.id === x.shiftId && shift.tenantId === currentTenantId() && shift.status === 'closed'))
    if (!transactions.length) throw new Error('Belum ada transaksi paid dari shift Amil yang dapat diserahterimakan')
    const shifts = [...new Set(transactions.map((x) => x.shiftId))].map((id) => db.shiftSessions.find((x) => x.id === id)).filter(Boolean)
    A.modal('Buat berita acara serah terima', `<form data-v5-form="deposit-create"><div class="grid-form">${A.sel('Shift Amil', 'shiftId', shifts.map((x) => [x.id, `${A.who(x.amilId)} · ${x.openedAtLabel || x.openedAt}`]))}</div><div id="handover-estimate" class="alert light"></div>${formButton('Buat berita acara')}</form>`)
    const update = () => {
      const shiftId = document.querySelector('[data-v5-form="deposit-create"] select[name="shiftId"]')?.value
      const list = transactions.filter((x) => x.shiftId === shiftId)
      const box = $('handover-estimate')
      if (box) box.textContent = `${list.length} transaksi · ${money(sum(list, (x) => effectiveTotals(x).money))} · ${kilos(sum(list, (x) => effectiveTotals(x).rice))}`
    }
    document.querySelector('[data-v5-form="deposit-create"] select[name="shiftId"]')?.addEventListener('change', update)
    update()
  }
  function correctionCategoryInputFields(tx, initialLines, prefix = 'category') {
    const descriptors = correctionCategoryDescriptors(tx)
    const values = categoryLinesForDescriptors(initialLines, descriptors)
    const fields = descriptors.map((descriptor, index) => {
      const fieldName = `${prefix}_${index}`
      const value = String(values[index]?.value ?? 0)
      const format = descriptor.type === 'beras' ? 'inputmode="decimal" data-format="kg" required' : 'inputmode="numeric" data-format="idr" required'
      return A.fld(descriptor.label, fieldName, value, 'text', format)
    }).join('')
    return { descriptors, fields, values }
  }
  function categoryLinesTable(lines) {
    return A.table(['Sumber dana', 'Nominal efektif'], lines.filter((line) => Number(line.value || 0) > 0.001).map((line) => [esc(`${line.category} · ${line.type === 'beras' ? 'Beras' : 'Uang'}`), line.type === 'beras' ? kilos(line.value) : money(line.value)]))
  }
  function openCorrectionRequest(txId) {
    const tx = A.scoped('transactions').find((x) => x.id === txId)
    if (!tx || !['Amil', 'Operator'].includes(activeUser()?.role)) throw new Error('Permintaan koreksi hanya dapat diajukan Amil atau Operator')
    const ledger = effectiveCategoryLedger(tx)
    if (ledger.unmapped.length || ledger.integrityErrors.length) throw new Error('Transaksi memiliki koreksi historis yang belum dipetakan ke kategori. Minta Bendahara menyelesaikan pemetaan sumber dana sebelum pengajuan koreksi baru.')
    const total = effectiveTotals(tx)
    const inputs = correctionCategoryInputFields(tx, ledger.lines)
    A.modal(`Ajukan koreksi ${tx.serial}`, `<div class="alert warn">Transaksi asal tetap utuh. Isi nominal tujuan untuk setiap sumber dana secara terpisah. Jumlah seluruh kategori uang dan beras harus sama dengan total efektif setelah koreksi. Dana tidak boleh dipindahkan antar kategori tanpa dinyatakan pada rincian ini.</div><div class="mini-list"><div class="mini-item"><span>Total efektif sekarang</span><b>${money(total.money)} · ${kilos(total.rice)}</b></div></div><section class="card"><h4>Nominal sumber dana saat ini</h4>${categoryLinesTable(ledger.lines)}</section><form data-v5-form="correction-request" data-id="${esc(txId)}"><div class="grid-form">${inputs.fields}</div>${A.textarea('Alasan koreksi (wajib)', 'reason', '')}${formButton('Kirim koreksi per kategori')}</form>`)
  }
  function openCorrectionReview(correctionId) {
    const correction = A.scoped('corrections').find((x) => x.id === correctionId)
    if (!correction || activeUser()?.role !== 'Bendahara' || correction.status !== 'menunggu') throw new Error('Koreksi tidak tersedia untuk ditinjau')
    const tx = db.transactions.find((x) => x.id === correction.transactionId && x.tenantId === correction.tenantId)
    if (!tx) throw new Error('Transaksi asal tidak ditemukan')
    const current = effectiveTotals(tx)
    const legacyPending = !Array.isArray(correction.categoryTargets)
    const categoryPreview = legacyPending ? '<div class="alert danger">Pengajuan lama ini hanya membawa total dan tidak memiliki rincian sumber dana. Jangan setujui. Tolak pengajuan ini dan minta pemohon mengajukan ulang menggunakan rincian per kategori.</div>' : `<section class="card"><h4>Nominal tujuan per kategori</h4>${categoryLinesTable(correction.categoryTargets)}</section>`
    const ledger = effectiveCategoryLedger(tx)
    const ledgerWarning = ledger.unmapped.length || ledger.integrityErrors.length ? '<div class="alert danger">Buku sumber dana transaksi belum dipetakan secara konsisten. Selesaikan pemetaan historis sebelum menyetujui perubahan.</div>' : ''
    const cannotApprove = legacyPending || ledger.unmapped.length > 0 || ledger.integrityErrors.length > 0
    const decisionOptions = cannotApprove ? [['ditolak', 'Tolak pengajuan; ajukan ulang setelah pemetaan']] : [['disetujui', 'Setujui koreksi per kategori'], ['ditolak', 'Tolak koreksi']]
    A.modal(`Tinjau koreksi ${tx.serial || ''}`, `<div class="mini-list"><div class="mini-item"><span>Nilai efektif saat ini</span><b>${money(current.money)} · ${kilos(current.rice)}</b></div><div class="mini-item"><span>Nilai saat diajukan</span><b>${money(correction.oldMoney)} · ${kilos(correction.oldRice)}</b></div><div class="mini-item"><span>Nilai tujuan</span><b>${money(correction.newMoney)} · ${kilos(correction.newRice)}</b></div><div class="mini-item"><span>Alasan</span><b>${esc(correction.reason)}</b></div></div>${categoryPreview}${ledgerWarning}<div class="alert light">Persetujuan akan memposting delta agregat dan delta per kategori. Kategori yang berkurang akan menahan alokasi terkait sampai Bendahara dan Pengurus menyelesaikan tinjauan silang. Setoran fisik dan riwayat rekening tidak ditimpa.</div><form data-v5-form="correction-review" data-id="${esc(correctionId)}">${A.sel('Keputusan', 'decision', decisionOptions)}${A.textarea('Catatan Bendahara (wajib untuk penolakan)', 'note', '')}${formButton('Simpan keputusan')}</form>`)
  }
  function openCategoryMapping(txId) {
    const tx = A.scoped('transactions').find((item) => item.id === txId)
    if (!tx || activeUser()?.role !== 'Bendahara') throw new Error('Pemetaan historis hanya dapat dilakukan Bendahara')
    const ledger = effectiveCategoryLedger(tx)
    if (!ledger.unmapped.length) throw new Error('Tidak ada koreksi agregat historis yang perlu dipetakan. Periksa sumber transaksi yang tidak valid secara terpisah.')
    if (ledger.integrityErrors.length) throw new Error(`Sumber transaksi memiliki kesalahan integritas yang tidak dapat diselesaikan melalui pemetaan koreksi: ${ledger.integrityErrors[0].reason}`)
    const total = effectiveTotals(tx)
    const inputs = correctionCategoryInputFields(tx, ledger.lines)
    A.modal(`Petakan koreksi historis · ${tx.serial || tx.id}`, `<div class="alert warn">Satu atau beberapa koreksi lama hanya menyimpan total. Sistem tidak menebak sumber dana. Bendahara harus memetakan saldo akhir setiap kategori berdasarkan bukti transaksi, dengan total wajib sama persis dengan nilai efektif ${money(total.money)} dan ${kilos(total.rice)}.</div><section class="card"><h4>Rincian transaksi asal (tidak diubah)</h4>${categoryLinesTable(rawCategoryLines(tx))}</section><form data-v5-form="correction-category-map" data-id="${esc(tx.id)}"><div class="grid-form">${inputs.fields}</div>${A.textarea('Dasar pemetaan / nomor bukti (wajib)', 'reason', '')}${formButton('Simpan pemetaan sumber dana')}</form>`)
  }
  function saveLegacyCategoryMapping(txId, data) {
    if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang dapat memetakan koreksi historis')
    const tx = A.scoped('transactions').find((item) => item.id === txId)
    if (!tx) throw new Error('Transaksi tidak ditemukan pada lembaga aktif')
    const ledger = effectiveCategoryLedger(tx)
    if (!ledger.unmapped.length) throw new Error('Tidak ada koreksi agregat historis yang perlu dipetakan')
    if (ledger.integrityErrors.length) throw new Error(`Sumber transaksi memiliki kesalahan integritas yang harus diperiksa terpisah: ${ledger.integrityErrors[0].reason}`)
    const reason = String(data.reason || '').trim()
    if (!reason) throw new Error('Dasar pemetaan / nomor bukti wajib diisi')
    const descriptors = correctionCategoryDescriptors(tx)
    const targets = readCorrectionCategoryTargets(data, descriptors)
    const totals = categoryTargetTotals(targets)
    const effective = effectiveTotals(tx)
    if (!amountMatches(totals.money, effective.money) || !amountMatches(totals.rice, effective.rice)) {
      throw new Error(`Pemetaan kategori harus berjumlah tepat ${money(effective.money)} dan ${kilos(effective.rice)}. Isian saat ini ${money(totals.money)} dan ${kilos(totals.rice)}.`)
    }
    const deltas = categoryLineDeltas(rawCategoryLines(tx), targets)
    const approvedIds = db.corrections.filter((item) => item.tenantId === tx.tenantId && item.transactionId === tx.id && item.status === 'disetujui').map((item) => item.id)
    const mappingId = newId('CM')
    tx.categoryLedgerOverride = {
      id: mappingId, lines: targets, includesCorrectionIds: approvedIds,
      mappedAt: timestamp(), mappedBy: activeUser().id, reason,
      effectiveTotals: { ...effective }, sourceCorrectionIds: approvedIds.slice(),
      mappingDeltas: deltas,
    }
    const held = placeAllocationCorrectionHolds(tx, mappingId, deltas, `Pemetaan ulang sumber dana historis: ${reason}`)
    A.aud('KOREKSI_PETA_KATEGORI', `Bendahara memetakan ${tx.serial || tx.id}; ${approvedIds.length} koreksi historis; ${held.length} alokasi ditahan; dasar: ${reason}`)
    enqueueSync('correction.category_mapped', { transactionId: tx.id, mappingId })
  }
  function openCorrectionCancel(correctionId) {
    const correction = A.scoped('corrections').find((item) => item.id === correctionId)
    if (!correction || !['Amil', 'Operator'].includes(activeUser()?.role) || correction.requestedBy !== activeUser()?.id || correction.status !== 'menunggu') {
      throw new Error('Hanya pemohon yang dapat membatalkan pengajuan yang masih menunggu keputusan')
    }
    A.modal('Batalkan pengajuan koreksi', `<div class="alert warn">Pembatalan menghentikan permintaan yang belum diputuskan. Nominal transaksi dan jurnal tidak berubah.</div><form data-v5-form="correction-cancel" data-id="${esc(correctionId)}">${A.textarea('Alasan pembatalan (wajib)', 'reason', '')}${formButton('Batalkan pengajuan')}</form>`)
  }

  function confirmCounterMuzakkiIdentityUpdate(form, person, data, familyDependents) {
    if (!form || !person || counterIdentityInfo(person).label !== 'Muzakki terdaftar') return true
    const proposed = {
      name: String(data.name || '').trim() || person.name || '',
      phone: String(data.phone || '').trim(),
      email: String(data.email || '').trim(),
      address: String(data.address || '').trim() || person.address || '',
    }
    const changes = []
    const addChange = (label, before, after, normalize = (value) => String(value || '').trim()) => {
      if (normalize(before) !== normalize(after)) changes.push({ label, before: String(before || '').trim() || '(kosong)', after: String(after || '').trim() || '(kosong)' })
    }
    addChange('Nama', person.name, proposed.name)
    addChange('Nomor HP', person.phone, proposed.phone, normalizeCardPhone)
    addChange('Email', person.email, proposed.email, normalizeCardEmail)
    addChange('Alamat', person.address, proposed.address)
    if (data.domicileStatus) {
      const domicile = readDomicile(data, currentTenantId())
      addChange('Status domisili', person.domicileStatus, domicile.domicileStatus)
      addChange('RW', person.rwId, domicile.rwId)
      addChange('RT', person.rtId, domicile.rtId)
    }
    if (familyDependents && JSON.stringify(familyDependents) !== JSON.stringify(person.familyDependents || null)) {
      changes.push({ label: 'Data keluarga tanggungan', before: person.familyDependents ? 'Data sebelumnya' : '(belum ada)', after: 'Data yang baru diinput' })
    }
    if (!changes.length) { delete form.dataset.counterIdentityConfirmed; return true }
    const signature = JSON.stringify({ personId: person.id, changes })
    if (form.dataset.counterIdentityConfirmed === signature) return true
    const details = changes.map((item) => `• ${item.label}: ${item.before} → ${item.after}`).join('\n')
    const message = `Perubahan data Muzakki terdaftar\n\n${details}\n\nPastikan perubahan ini sudah dikonfirmasi langsung kepada Muzakki yang bersangkutan. Lanjutkan menyimpan perubahan identitas dan transaksi?`
    const accepted = typeof window.confirm === 'function' ? window.confirm(message) : false
    if (!accepted) { delete form.dataset.counterIdentityConfirmed; return false }
    form.dataset.counterIdentityConfirmed = signature
    return true
  }

  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('form[data-v5-form]')
    if (!form) return
    event.preventDefault()
    const d = formData(form)
    const id = form.dataset.id
    let afterSave = null
    try {
      if (form.dataset.v5Form === 'self-transaction') {
        // Recheck the household target at submit time too; UI synchronization
        // alone must not allow a stale or edited draft to exceed dependents.
        const householdCount = householdForUser().length || 1
        synchronizeFitrahData(d, householdCount)
      }
      let selfProfileIdentityDecision = null
      if (form.dataset.v5Form === 'self-profile' && window.__SIZISNUR_IDENTITY) {
        const member = memberForUser()
        const currentPerson = member ? db.persons.find((item) => item.id === member.personId && item.tenantId === currentTenantId()) : null
        selfProfileIdentityDecision = await window.__SIZISNUR_IDENTITY.resolve(currentTenantId(), d.name, { excludePersonId: currentPerson?.id, excludeUserId: activeUser()?.id })
        if (selfProfileIdentityDecision.cancelled) return
        if (selfProfileIdentityDecision.same && selfProfileIdentityDecision.person?.id !== currentPerson?.id) {
          throw new Error('Anda menandai nama tersebut sebagai orang yang sama dengan record lain. Sistem tidak menggabungkan record person secara otomatis karena dapat mengubah rujukan transaksi, kartu, dan membership. Minta Admin lembaga meninjau duplikasi sebelum perubahan nama disimpan.')
        }
      }
      if (form.dataset.v5Form === 'operator-transaction') {
        // Normalize Fitrah jiwa before validation/confirmation so the preview
        // uses the registered household size, not a stale single-line default.
        const selectedPerson = d.personId ? db.persons.find((person) => person.id === d.personId && person.tenantId === currentTenantId()) : null
        validateCounterCategoriesForPerson(selectedPerson, d)
        const selectedMustahik = Boolean(selectedPerson && mustahikRecordForPerson(selectedPerson.id, currentTenantId()))
        const effectiveFamily = selectedMustahik ? null : parseFamilyDependents(d) || selectedPerson?.familyDependents || null
        if (effectiveFamily) synchronizeFitrahData(d, familyDependentsCount(effectiveFamily))
        if (!confirmCounterMuzakkiIdentityUpdate(form, selectedPerson, d, selectedMustahik ? null : parseFamilyDependents(d))) return
      }
      if (['self-transaction', 'operator-transaction'].includes(form.dataset.v5Form)) {
        const shared = form.querySelector?.('[data-shared-transaction="yes"]')
        transactionPaymentFromData(d, rulesForSharedTransaction(shared || form), currentPeriod())
        if (maybeConfirmExcess(form, d)) return
      }
      switch (form.dataset.v5Form) {
        case 'muzakki-register': submitMuzakkiRegistration(d); A.clearModalDraft?.(form); return
        case 'self-profile': selfProfileSave(d, selfProfileIdentityDecision); break
        case 'family-save':
          confirmFamilySaveModal(form)
          return
        case 'join-tenant': {
          const user = activeUser()
          if (user?.role !== 'Muzakki') throw new Error('Hanya akun Muzakki yang dapat mendaftar ke lembaga')
          if (memberForUser(user.id, d.tenantId)) throw new Error('Lembaga sudah terhubung')
          const account = accountForUser(user.id)
          const tenant = db.tenants.find((item) => item.id === d.tenantId && item.status === 'aktif')
          if (!account || !tenant) throw new Error('Akun atau lembaga aktif tidak ditemukan')
          if (!String(d.address || '').trim()) throw new Error('Alamat lengkap untuk lembaga tujuan wajib diisi')
          if (d.consent !== 'yes') throw new Error('Persetujuan penggunaan data untuk lembaga ini wajib dicentang')
          // Never claim a walk-in person solely by matching an unverified phone/email.
          // The account's existing Data keluarga tanggungan is mirrored to this tenant identity;
          // no second family form is added to the self-service account flow.
          const accountHousehold = householdForUser(user.id)
          const familyDependents = accountHousehold.length ? { mode: 'named', count: accountHousehold.length, members: accountHousehold.map((item) => ({ name: item.name, relationship: item.relation || '' })) } : null
          const identity = window.__SIZISNUR_IDENTITY
          const decision = identity ? await identity.resolve(tenant.id, account.displayName, { excludeUserId: user.id }) : { same: false, callName: '' }
          if (decision.cancelled) return
          const person = decision.same ? decision.person : { id: newId('PS'), tenantId: tenant.id, name: account.displayName, callName: decision.callName || '', phone: account.phone, email: account.email, address: String(d.address).trim(), ...(familyDependents ? { familyDependents } : {}) }
          if (!decision.same) { validateTenantMuzakkiContacts(tenant.id, person); applyDomicile(person, d, tenant.id); db.persons.push(person) }
          else if (familyDependents && !person.familyDependents) person.familyDependents = familyDependents
          const consentAt = timestamp()
          const membership = { id: newId('MBR'), userId: user.id, tenantId: tenant.id, personId: person.id, joinedAt: consentAt, consentAt, whatsappTransactionalConsent: d.whatsappTransactionalConsent === 'yes' }
          if (membership.whatsappTransactionalConsent) membership.whatsappTransactionalConsentAt = consentAt
          mirrorMembershipDomicile(membership, person)
          db.muzakkiMemberships.push(membership)
          account.consentAt = consentAt
          const issuedCard = ensureMuzakkiCard(person, 'self-service')
          if (issuedCard.created) simulateMuzakkiCardDelivery(person, issuedCard.card)
          if (!user.tenantId) { user.tenantId = tenant.id; user.personId = person.id }
          A.session.tenantId = tenant.id
          A.aud('MUZAKKI_TENANT_JOIN', `Akun ${user.id} bergabung ke ${tenant.id}`)
          enqueueSync('muzakki.tenant_joined', { tenantId: tenant.id, userId: user.id, accountId: account.id, membershipId: membership.id, personId: person.id })
          switchTenant(tenant.id)
          afterSave = () => { if (issuedCard.created) showMuzakkiCardModal(person.id, true) }
          break
        }
        case 'self-transaction': submitSelfTransaction(d); A.clearModalDraft?.(form); return
        case 'self-transaction-cancel': {
          if (activeUser()?.role !== 'Muzakki') throw new Error('Hanya Muzakki yang dapat membatalkan transaksi pribadi')
          const tx = db.transactions.find((item) => item.id === id)
          if (!tx || !canMuzakkiCancelTransaction(tx)) throw new Error('Transaksi sudah diproses Amil/panitia atau bukan milik akun ini; pembatalan tidak tersedia')
          if (!String(d.reason || '').trim()) throw new Error('Alasan pembatalan wajib diisi')
          if (d.confirmCancel !== 'yes') throw new Error('Konfirmasi pembatalan wajib dicentang')
          tx.status = 'batal'
          tx.cancelledAt = timestamp()
          tx.cancelledBy = activeUser().id
          tx.cancelReason = String(d.reason).trim()
          A.aud('MUZAKKI_TRANSACTION_CANCELLED', `Muzakki membatalkan ${tx.serial}: ${tx.cancelReason}`)
          enqueueSync('transaction.cancelled_by_muzakki', { transactionId: tx.id, tenantId: tx.tenantId, reason: tx.cancelReason })
          A.toast('Rencana zakat dibatalkan. QR transaksi lama sudah tidak berlaku.')
          break
        }
        case 'transaction-reject': {
          const role = activeUser()?.role
          if (!['Operator', 'Amil'].includes(role)) throw new Error('Hanya Operator atau Amil yang dapat menolak transaksi Pending')
          const tx = db.transactions.find((item) => item.id === id && item.tenantId === currentTenantId())
          if (tx && expireTransactionIfNeeded(tx)) { backfillAudit(); A.persist() }
          if (!tx || !canStaffRejectTransaction(tx)) throw new Error('Transaksi tidak lagi Pending atau sudah masuk proses pengesahan/serah terima')
          const reason = String(d.reason || '').trim()
          if (!reason) throw new Error('Alasan penolakan wajib diisi')
          if (d.confirmReject !== 'yes') throw new Error('Konfirmasi penolakan wajib dicentang')
          tx.status = 'ditolak'
          tx.rejectedAt = timestamp()
          tx.rejectedBy = activeUser().id
          tx.rejectedByRole = role
          tx.rejectionReason = reason
          A.aud('TRANSAKSI_DITOLAK', `${role} ${A.displayName(activeUser())} menolak ${tx.serial}: ${reason}`)
          enqueueSync('transaction.rejected_by_staff', { transactionId: tx.id, tenantId: tx.tenantId })
          const person = db.persons.find((item) => item.id === tx.personId && item.tenantId === tx.tenantId)
          db.notifications.push({
            id: newId('NT'), tenantId: tx.tenantId, personId: tx.personId, accountId: tx.accountId || null,
            channel: 'app', status: 'lokal', date: dateToday(), subject: 'Transaksi ditolak oleh petugas',
            message: `Transaksi ${tx.serial} untuk ${person ? A.displayName(person) : 'pembayar'} ditolak oleh ${A.displayName(activeUser())}. QR lama sudah tidak berlaku. Alasan: ${reason}. Petugas dapat membuat transaksi baru setelah data diperbaiki.`,
          })
          A.toast('Transaksi ditolak. QR lama dinonaktifkan dan transaksi baru dapat dibuat setelah data diperbaiki.')
          break
        }
        case 'allocation-flexible-create': createFlexibleAllocation(d); break
        case 'allocation-correction-hold-review': applyAllocationCorrectionHoldReview(id, d.note); break
        case 'operator-transaction': await submitOperatorTransaction(d); A.clearModalDraft?.(form); return
        case 'amil-verify': {
          expirePending()
          if (activeUser()?.role !== 'Amil') throw new Error('Hanya Amil yang dapat mengesahkan transaksi')
          if (d.paymentReceived !== 'yes' || d.akadDone !== 'yes') throw new Error('Penerimaan fisik dan akad harus dikonfirmasi')
          const tx = tenantTransactionRecords().find((x) => x.id === id)
          if (!tx || tx.status !== 'pending') throw new Error('Transaksi tidak lagi Pending')
          if (tx.expiresAt && new Date(tx.expiresAt).getTime() <= Date.now()) throw new Error('QR transaksi telah kedaluwarsa')
          const shift = amilShift()
          if (!shift) throw new Error('Shift Amil belum dibuka')
          tx.status = 'paid'; tx.handledBy = activeUser().id; tx.verifiedAt = timestamp(); tx.verifiedBy = activeUser().id; tx.shiftId = shift.id; tx.amilNote = d.note || ''; tx.akadConfirmed = true; tx.paymentReceived = true
          A.aud('AMIL_VERIFY', `Amil ${A.displayName(activeUser())} memverifikasi ${tx.serial} dengan scan QR`)
          const person = A.person(tx.personId)
          db.notifications.push({ id: newId('NT'), tenantId: currentTenantId(), personId: tx.personId, accountId: tx.accountId || null, channel: 'app', status: 'lokal', date: dateToday(), subject: 'Pembayaran terverifikasi', message: `Terima kasih ${person ? A.displayName(person) : ''}. Transaksi ${tx.serial} telah diverifikasi oleh ${A.displayName(activeUser())}. ${transactionHasZakat(tx) ? 'Bukti penerimaan zakat' : 'Bukti pembayaran / donasi'} dapat diunduh.` })
          if (person) {
            const receiptTotals = effectiveTotals(tx)
            const receiptPeriod = db.periods.find((item) => item.id === tx.periodId && item.tenantId === tx.tenantId)
            window.__SIZISNUR_NOTIFICATION_CENTER?.enqueue?.({
              tenantId: tx.tenantId,
              personId: tx.personId,
              type: 'transaction_receipt',
              sourceRef: tx.id,
              periodId: tx.periodId,
              subject: `Struk transaksi ${tx.serial}`,
              metadata: {
                transactionSerial: tx.serial,
                transactionStatus: 'PAID',
                transactionDate: tx.createdAt ? new Date(tx.createdAt).toLocaleString('id-ID') : '—',
                moneyTotal: money(receiptTotals.money),
                riceTotal: kilos(receiptTotals.rice),
                periodId: tx.periodId,
                periodName: receiptPeriod?.name || '',
              },
            })
          }
          enqueueSync('transaction.amil_verified', { transactionId: tx.id })
          break
        }
        case 'deposit-create': {
          if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang membuat berita acara')
          const txs = tenantTransactionRecords().filter((x) => x.periodId === currentPeriod()?.id && x.status === 'paid' && x.shiftId === d.shiftId)
          if (!txs.length) throw new Error('Tidak ada transaksi Paid pada shift ini')
          if (db.deposits.some((x) => x.tenantId === currentTenantId() && x.shiftId === d.shiftId)) throw new Error('Shift ini sudah memiliki berita acara setoran')
          const shift = db.shiftSessions.find((x) => x.id === d.shiftId && x.tenantId === currentTenantId() && x.status === 'closed')
          if (!shift) throw new Error('Serah terima hanya dapat dibuat setelah shift Amil ditutup')
          const deposit = { id: newId('ST'), tenantId: currentTenantId(), periodId: currentPeriod().id, amilId: shift.amilId, shiftId: shift.id, createdBy: activeUser().id, transactionIds: txs.map((x) => x.id), declaredMoney: sum(txs, (x) => effectiveTotals(x).money), declaredRice: sum(txs, (x) => effectiveTotals(x).rice), actualMoney: null, actualRice: null, status: 'menunggu', createdAt: timestamp(), stage: 1, note: '' }
          db.deposits.push(deposit)
          txs.forEach((x) => { x.status = 'disetor'; x.depositId = deposit.id })
          A.aud('SERAH_TERIMA', `Bendahara membuat berita acara ${deposit.id} dari shift ${shift.id}`)
          enqueueSync('deposit.created', { depositId: deposit.id, shiftId: shift.id })
          break
        }
        case 'deposit-stage1': {
          if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang menerima kas')
          const s = A.scoped('deposits').find((x) => x.id === id)
          if (!s || !['menunggu', 'selisih'].includes(s.status)) throw new Error('Tahap penerimaan fisik tidak tersedia')
          const actualMoney = toNumber(d.actualMoney), actualRice = toKg(d.actualRice)
          if (actualMoney < 0 || actualRice < 0) throw new Error('Nilai aktual tidak boleh negatif')
          const expected = depositExpectedTotals(s)
          s.declaredMoney = expected.money
          s.declaredRice = expected.rice
          const physicalDiff = !amountMatches(actualMoney, expected.money) || !amountMatches(actualRice, expected.rice)
          if (physicalDiff && !d.note.trim()) throw new Error('Catatan selisih wajib diisi')
          const hasBank = s.bankMoney !== null && s.bankMoney !== undefined && s.bankRice !== null && s.bankRice !== undefined
          const bankDiff = hasBank && (!amountMatches(s.bankMoney, actualMoney) || !amountMatches(s.bankRice, actualRice))
          const nextStatus = physicalDiff ? 'selisih' : hasBank ? (bankDiff ? 'selisih_bank' : 'terverifikasi') : 'kas_diterima'
          Object.assign(s, { actualMoney, actualRice, handoverNote: d.note, stage1By: activeUser().id, stage1At: timestamp(), status: nextStatus, stage: physicalDiff ? 1 : hasBank ? 3 : 2 })
          if (nextStatus === 'terverifikasi') {
            s.transactionIds.forEach((txId) => { const tx = db.transactions.find((x) => x.id === txId && x.tenantId === currentTenantId()); if (tx) tx.status = 'terverifikasi' })
            ledgerRecordForDeposit(s)
          } else if (!physicalDiff) {
            s.transactionIds.forEach((txId) => { const tx = db.transactions.find((x) => x.id === txId && x.tenantId === currentTenantId()); if (tx) tx.status = 'kas_diterima' })
          } else {
            s.transactionIds.forEach((txId) => { const tx = db.transactions.find((x) => x.id === txId && x.tenantId === currentTenantId()); if (tx) tx.status = 'disetor' })
          }
          A.aud('REKONSILIASI_STAGE1', `${s.id} penerimaan kas ${s.status}`)
          enqueueSync('deposit.cash_reconciled', { depositId: s.id })
          break
        }
        case 'deposit-stage2': {
          if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang merekonsiliasi rekening')
          const s = A.scoped('deposits').find((x) => x.id === id)
          if (!s || !['kas_diterima', 'selisih_bank'].includes(s.status)) throw new Error('Selesaikan penerimaan fisik sebelum tahap rekening')
          const expected = depositExpectedTotals(s)
          if (!amountMatches(s.actualMoney, expected.money) || !amountMatches(s.actualRice, expected.rice)) {
            throw new Error('Nominal fisik belum sesuai dengan nilai transaksi efektif terbaru. Selesaikan kembali tahap 1 sebelum mencocokkan rekening.')
          }
          s.declaredMoney = expected.money
          s.declaredRice = expected.rice
          const bankMoney = toNumber(d.bankMoney), bankRice = toKg(d.bankRice)
          const diff = !amountMatches(bankMoney, s.actualMoney) || !amountMatches(bankRice, s.actualRice)
          if (diff && !d.note.trim()) throw new Error('Catatan selisih rekening wajib diisi')
          Object.assign(s, { bankMoney, bankRice, bankReference: d.bankReference, bankNote: d.note, bankCheckedBy: activeUser().id, bankCheckedAt: timestamp(), status: diff ? 'selisih_bank' : 'terverifikasi', stage: 3 })
          if (!diff) {
            s.transactionIds.forEach((txId) => { const tx = db.transactions.find((x) => x.id === txId && x.tenantId === currentTenantId()); if (tx) tx.status = 'terverifikasi' })
            ledgerRecordForDeposit(s)
          } else {
            s.transactionIds.forEach((txId) => { const tx = db.transactions.find((x) => x.id === txId && x.tenantId === currentTenantId()); if (tx) tx.status = 'kas_diterima' })
          }
          A.aud('REKONSILIASI_STAGE2', `${s.id} rekening ${s.status} referensi ${d.bankReference || '—'}`)
          enqueueSync('deposit.bank_reconciled', { depositId: s.id })
          break
        }
        case 'batch-create': {
          if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang membentuk batch')
          const alloc = A.scoped('allocations').find((x) => x.id === d.allocationId && x.status === 'disetujui')
          if (!alloc) throw new Error('Alokasi harus disetujui Pengurus')
          assertAllocationFundSupported(alloc)
          assertAllocationNotCorrectionHeld(alloc)
          const already = new Set(A.scoped('batches').filter((x) => x.allocationId === alloc.id).flatMap((x) => x.itemIds))
          const selected = d.mustahikIds.trim() ? d.mustahikIds.split(/[\s,]+/).filter(Boolean) : alloc.items.map((x) => x.mustahikId)
          const uniqueSelected = [...new Set(selected)]
          const unknownIds = uniqueSelected.filter((x) => !alloc.items.some((item) => item.mustahikId === x))
          if (unknownIds.length) throw new Error(`ID penerima di luar alokasi sumber: ${unknownIds.join(', ')}`)
          uniqueSelected.forEach((mustahikId) => {
            const recipient = db.mustahiks.find((item) => item.id === mustahikId && item.tenantId === currentTenantId())
            if (!distributionAsnafAllowed(alloc.fundCategory, recipient)) throw new Error(`Mustahik ${mustahikId} tidak memenuhi ketentuan asnaf untuk ${alloc.fundCategory}. Batch dibatalkan.`)
          })
          const ids = uniqueSelected.filter((x) => !already.has(x) && !A.scoped('distributions').some((dist) => dist.allocationId === alloc.id && dist.mustahikId === x))
          if (!ids.length) throw new Error('Batch tidak memiliki penerima baru dari alokasi ini')
          const batch = { id: newId('BT'), tenantId: currentTenantId(), periodId: alloc.periodId, allocationId: alloc.id, allocationName: alloc.name, fundCategory: alloc.fundCategory, name: d.name.trim(), volunteerId: d.volunteerId, plannedDate: d.plannedDate, itemIds: ids, completed: 0, status: 'siap', createdAt: timestamp(), createdBy: activeUser().id }
          db.batches.push(batch)
          A.aud('BATCH_CREATE', `Bendahara membuat ${batch.name} untuk ${A.who(batch.volunteerId)} dengan ${ids.length} penerima`)
          enqueueSync('batch.created', { batchId: batch.id })
          break
        }
        case 'correction-request': {
          if (!['Amil', 'Operator'].includes(activeUser()?.role)) throw new Error('Hanya Amil atau Operator yang dapat mengajukan koreksi')
          const tx = A.scoped('transactions').find((x) => x.id === id)
          if (!tx || !['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(tx.status)) throw new Error('Transaksi belum berada pada status yang dapat dikoreksi')
          if (db.corrections.some((item) => item.tenantId === tx.tenantId && item.transactionId === tx.id && item.status === 'menunggu')) throw new Error('Transaksi ini masih memiliki pengajuan koreksi yang menunggu keputusan. Selesaikan atau batalkan pengajuan tersebut terlebih dahulu.')
          if (!String(d.reason || '').trim()) throw new Error('Alasan koreksi wajib diisi')
          const currentLedger = effectiveCategoryLedger(tx)
          if (currentLedger.unmapped.length || currentLedger.integrityErrors.length) throw new Error('Buku sumber dana belum terpetakan atau tidak seimbang. Minta Bendahara menyelesaikan pemetaan historis sebelum pengajuan baru.')
          const total = effectiveTotals(tx)
          const descriptors = correctionCategoryDescriptors(tx)
          const categoryTargets = readCorrectionCategoryTargets(d, descriptors)
          const targetErrors = categoryLinesIntegrityErrors(categoryTargets, 'Target koreksi')
          if (targetErrors.length) throw new Error(targetErrors[0].reason)
          const targetTotals = categoryTargetTotals(categoryTargets)
          const deltas = categoryLineDeltas(currentLedger.lines, categoryTargets)
          const aggregateDelta = categoryDeltaTotals(deltas)
          if (deltas.length === 0) throw new Error('Nominal per kategori sama dengan kondisi sekarang; tidak ada perubahan yang perlu diajukan')
          if (targetTotals.money < 0 || targetTotals.rice < 0) throw new Error('Total koreksi kategori tidak boleh negatif')
          const correction = {
            id: newId('CR'), tenantId: currentTenantId(), transactionId: tx.id, requestedBy: activeUser().id,
            createdAt: timestamp(), oldMoney: total.money, oldRice: total.rice,
            newMoney: targetTotals.money, newRice: targetTotals.rice,
            deltaMoney: aggregateDelta.money, deltaRice: aggregateDelta.rice,
            oldCategoryLines: currentLedger.lines.map((line) => ({ ...line })),
            categoryTargets: categoryTargets.map((line) => ({ ...line })),
            reason: String(d.reason).trim(), status: 'menunggu',
          }
          db.corrections.push(correction)
          A.aud('KOREKSI_REQUEST', `Permintaan koreksi per kategori ${tx.serial} diajukan oleh ${A.displayName(activeUser())}`)
          enqueueSync('correction.requested', { correctionId: correction.id })
          break
        }
        case 'correction-review': {
          if (activeUser()?.role !== 'Bendahara') throw new Error('Hanya Bendahara yang dapat memutus koreksi')
          const correction = A.scoped('corrections').find((x) => x.id === id && x.status === 'menunggu')
          if (!correction) throw new Error('Permintaan koreksi tidak tersedia')
          if (!['disetujui', 'ditolak'].includes(d.decision)) throw new Error('Keputusan koreksi tidak valid')
          if (d.decision === 'ditolak' && !String(d.note || '').trim()) throw new Error('Catatan alasan penolakan Bendahara wajib diisi')
          if (d.decision === 'disetujui') {
            const tx = db.transactions.find((x) => x.id === correction.transactionId && x.tenantId === correction.tenantId && x.tenantId === currentTenantId())
            if (!tx) throw new Error('Transaksi asal tidak ditemukan')
            if (!Array.isArray(correction.categoryTargets)) throw new Error('Pengajuan lama hanya berisi total dan tidak aman disetujui. Tolak pengajuan ini lalu minta pemohon mengajukan ulang per kategori.')
            const currentLedger = effectiveCategoryLedger(tx)
            if (currentLedger.unmapped.length || currentLedger.integrityErrors.length) throw new Error('Buku sumber dana belum dipetakan atau tidak seimbang. Selesaikan pemetaan historis terlebih dahulu.')
            const targetErrors = categoryLinesIntegrityErrors(correction.categoryTargets, 'Target koreksi')
            if (targetErrors.length) throw new Error(`${targetErrors[0].reason}. Pengajuan harus dibuat ulang dengan kategori dan media yang sah.`)
            const prior = effectiveTotals(tx)
            const targets = normalizeCategoryLines(correction.categoryTargets)
            const targetTotals = categoryTargetTotals(targets)
            if (!amountMatches(targetTotals.money, correction.newMoney) || !amountMatches(targetTotals.rice, correction.newRice)) throw new Error('Rincian target kategori berubah atau tidak sama dengan total pengajuan. Minta pemohon mengajukan ulang.')
            if (targets.some((line) => line.type === 'beras' && line.category !== 'Zakat Fitrah')) throw new Error('Beras hanya boleh dicatat sebagai Zakat Fitrah')
            const categoryDeltas = categoryLineDeltas(currentLedger.lines, targets)
            const categoryDeltaTotalsValue = categoryDeltaTotals(categoryDeltas)
            const aggregateDeltaMoney = targetTotals.money - prior.money
            const aggregateDeltaRice = targetTotals.rice - prior.rice
            if (!amountMatches(categoryDeltaTotalsValue.money, aggregateDeltaMoney) || !amountMatches(categoryDeltaTotalsValue.rice, aggregateDeltaRice)) throw new Error('Jumlah delta antar kategori tidak sama dengan perubahan total transaksi. Persetujuan dihentikan untuk mencegah pencampuran dana.')
            correction.appliedFromMoney = prior.money
            correction.appliedFromRice = prior.rice
            correction.deltaMoney = aggregateDeltaMoney
            correction.deltaRice = aggregateDeltaRice
            correction.appliedFromCategoryLines = currentLedger.lines.map((line) => ({ ...line }))
            correction.categoryDeltas = categoryDeltas.map((line) => ({ ...line }))
            correction.categoryLedgerPostedAt = timestamp()
            if (correction.newMoney < 0 || correction.newRice < 0) throw new Error('Koreksi menghasilkan nilai negatif')
            correction.status = 'disetujui'
            correction.appliedAt = timestamp()
            correction.approvedBy = activeUser().id
            if (correction.deltaMoney > 0) addJournal({ code: 'ADJ+', description: 'Penambahan terkendali penerimaan transaksi', debit: correction.deltaMoney, credit: correction.deltaMoney, accountDebit: 'Kas/Bank', accountCredit: 'Dana Zakat', reference: correction.id, by: activeUser().id })
            if (correction.deltaMoney < 0) addJournal({ code: 'ADJ-', description: 'Pengurangan terkendali penerimaan transaksi', debit: Math.abs(correction.deltaMoney), credit: Math.abs(correction.deltaMoney), accountDebit: 'Dana Zakat', accountCredit: 'Kas/Bank', reference: correction.id, unit: 'IDR', by: activeUser().id })
            if (correction.deltaRice > 0) addJournal({ code: 'ADJ-RICE+', description: 'Penambahan terkendali penerimaan beras', debit: correction.deltaRice, credit: correction.deltaRice, accountDebit: 'Persediaan Beras', accountCredit: 'Dana Zakat - Beras', reference: correction.id, unit: 'kg', by: activeUser().id })
            if (correction.deltaRice < 0) addJournal({ code: 'ADJ-RICE-', description: 'Pengurangan terkendali penerimaan beras', debit: Math.abs(correction.deltaRice), credit: Math.abs(correction.deltaRice), accountDebit: 'Dana Zakat - Beras', accountCredit: 'Persediaan Beras', reference: correction.id, unit: 'kg', by: activeUser().id })
            const heldAllocations = placeAllocationCorrectionHolds(tx, correction.id, categoryDeltas, `Koreksi ${correction.id} mengurangi saldo kategori sumber dana`)
            correction.heldAllocationIds = heldAllocations.map((allocation) => allocation.id)
            syncDepositAfterCorrection(tx, correction)
          } else {
            correction.status = 'ditolak'
          }
          correction.reviewedBy = activeUser().id
          correction.reviewedAt = timestamp()
          correction.reviewNote = String(d.note || '').trim()
          A.aud('KOREKSI_REVIEW', `Bendahara ${correction.status} ${correction.id}`)
          enqueueSync('correction.reviewed', { correctionId: correction.id })
          break
        }
        case 'correction-category-map': saveLegacyCategoryMapping(id, d); break
        case 'allocation-correction-hold-review': applyAllocationCorrectionHoldReview(id, d.note); break
        case 'correction-cancel': {
          const actor = activeUser()
          if (!['Amil', 'Operator'].includes(actor?.role)) throw new Error('Hanya Amil atau Operator pemohon yang dapat membatalkan pengajuan')
          const correction = A.scoped('corrections').find((item) => item.id === id && item.status === 'menunggu')
          if (!correction || correction.requestedBy !== actor.id) throw new Error('Pengajuan tidak tersedia untuk dibatalkan oleh akun ini')
          const reason = String(d.reason || '').trim()
          if (!reason) throw new Error('Alasan pembatalan wajib diisi')
          correction.status = 'dibatalkan'
          correction.cancelledBy = actor.id
          correction.cancelledAt = timestamp()
          correction.cancelReason = reason
          A.aud('KOREKSI_CANCEL', `${actor.role} membatalkan pengajuan ${correction.id}: ${reason}`)
          enqueueSync('correction.cancelled', { correctionId: correction.id })
          break
        }
        case 'allocation-review': {
          if (activeUser()?.role !== 'Pengurus') throw new Error('Hanya Pengurus yang menyetujui program penyaluran')
          const alloc = A.scoped('allocations').find((x) => x.id === id && x.status === 'diajukan')
          if (!alloc) throw new Error('Rencana tidak menunggu keputusan')
          if (!['disetujui', 'ditolak'].includes(d.decision)) throw new Error('Keputusan persetujuan tidak valid')
          if (d.decision === 'ditolak' && !d.note.trim()) throw new Error('Alasan penolakan wajib diisi')
          if (d.decision === 'disetujui') {
            assertAllocationFundSupported(alloc)
            assertAllocationNotCorrectionHeld(alloc)
            alloc.items.forEach((item) => { const recipient = db.mustahiks.find((m) => m.id === item.mustahikId && m.tenantId === currentTenantId()); if (!distributionAsnafAllowed(alloc.fundCategory, recipient)) throw new Error(`Mustahik ${item.mustahikId} tidak memenuhi aturan asnaf untuk ${alloc.fundCategory}.` ) })
          }
          alloc.status = d.decision; alloc.reviewedBy = activeUser().id; alloc.reviewedAt = timestamp(); alloc.reviewNote = d.note
          A.aud('APPROVAL', `Pengurus ${d.decision} alokasi ${alloc.id}`)
          enqueueSync('allocation.reviewed', { allocationId: alloc.id })
          break
        }
        case 'support': {
          const actor = activeUser()
          const tenantId = currentTenantId()
          const subject = String(d.subject || '').trim()
          const description = String(d.description || '').trim()
          const kind = ['help', 'bug', 'feedback', 'security'].includes(d.kind) ? d.kind : 'help'
          const priority = ['normal', 'high', 'urgent'].includes(d.priority) ? d.priority : 'normal'
          if (!actor || actor.scope === 'platform' || !db.tenants.some((tenant) => tenant.id === tenantId)) throw new Error('Tiket dukungan hanya dapat dibuat dari akun Lembaga yang aktif.')
          if (!subject || !description) throw new Error('Judul dan uraian wajib diisi')
          const createdAt = timestamp()
          const ticket = {
            id: newId('SP'), tenantId, userId: actor.id, createdByName: A.displayName(actor), role: actor.role,
            kind, priority, subject, description, contact: String(d.contact || '').trim(),
            status: 'baru', createdAt, updatedAt: createdAt,
            messages: [{ id: newId('SM'), senderId: actor.id, senderName: A.displayName(actor), senderRole: actor.role, senderScope: 'tenant', body: description, createdAt }],
          }
          db.supportTickets.push(ticket)
          enqueueSync('support.created', { ticketId: ticket.id, kind: ticket.kind, priority: ticket.priority })
          A.aud('SUPPORT', `Tiket ${ticket.id} untuk Admin SiZisNur dibuat`)
          A.toast(`Tiket ${ticket.id} dikirim ke Admin SiZisNur`)
          break
        }
        case 'support-reply': {
          const actor = activeUser()
          const tenantId = currentTenantId()
          const ticket = db.supportTickets.find((item) => item.id === id && item.tenantId === tenantId)
          const message = String(d.message || '').trim()
          if (!actor || actor.scope === 'platform' || !ticket) throw new Error('Tiket tidak ditemukan pada Lembaga aktif.')
          if (actor.role !== 'Admin' && ticket.userId !== actor.id) throw new Error('Anda hanya dapat membalas tiket yang Anda ajukan sendiri.')
          if (!message) throw new Error('Isi balasan atau informasi tambahan wajib ditulis.')
          if (!Array.isArray(ticket.messages) || !ticket.messages.length) {
            ticket.messages = [{ id: newId('SM'), senderId: ticket.userId || null, senderName: ticket.createdByName || 'Pelapor', senderRole: ticket.role || 'Pengguna lembaga', senderScope: 'tenant', body: ticket.description || '', createdAt: ticket.createdAt || timestamp() }]
          }
          const sentAt = timestamp()
          ticket.messages.push({ id: newId('SM'), senderId: actor.id, senderName: A.displayName(actor), senderRole: actor.role, senderScope: 'tenant', body: message, createdAt: sentAt })
          ticket.status = 'menunggu_admin'
          ticket.updatedAt = sentAt
          ticket.lastMessageAt = sentAt
          ticket.lastMessageBy = A.displayName(actor)
          if (ticket.resolvedAt) { ticket.reopenedAt = sentAt; delete ticket.resolvedAt; delete ticket.resolvedBy }
          A.aud('SUPPORT_REPLY', `${actor.role} ${A.displayName(actor)} membalas tiket ${ticket.id}`)
          enqueueSync('support.replied', { ticketId: ticket.id, tenantId, messageId: ticket.messages[ticket.messages.length - 1].id })
          A.toast(`Balasan tiket ${ticket.id} dikirim ke Admin SiZisNur`)
          break
        }
        case 'territory-rw-save': {
          if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat mengatur master wilayah')
          const area = areaFor(currentTenantId())
          const name = d.name.trim()
          if (!area || !name) throw new Error('Nama RW wajib diisi dan Daerah lembaga harus tersedia')
          const duplicate = db.rws.find((x) => x.tenantId === currentTenantId() && x.areaId === area.id && normalize(x.name) === normalize(name) && x.id !== id)
          if (duplicate) throw new Error('Nama RW tersebut sudah terdaftar pada Daerah ini')
          if (id) { const rw = db.rws.find((x) => x.id === id && x.tenantId === currentTenantId()); if (!rw) throw new Error('RW tidak ditemukan'); rw.name = name }
          else db.rws.push({ id: newId('RW'), tenantId: currentTenantId(), areaId: area.id, name, active: true })
          A.aud('WILAYAH_RW', `${id ? 'Ubah' : 'Tambah'} RW ${name}`); break
        }
        case 'territory-rt-save': {
          if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin lembaga yang dapat mengatur master wilayah')
          const rw = db.rws.find((x) => x.id === d.rwId && x.tenantId === currentTenantId() && x.areaId === areaFor()?.id)
          const name = d.name.trim()
          if (!rw || !name) throw new Error('Pilih RW induk dan isi nama RT')
          const duplicate = db.rts.find((x) => x.tenantId === currentTenantId() && x.rwId === rw.id && normalize(x.name) === normalize(name) && x.id !== id)
          if (duplicate) throw new Error('Nama RT tersebut sudah terdaftar pada RW ini')
          if (id) { const rt = db.rts.find((x) => x.id === id && x.tenantId === currentTenantId()); if (!rt) throw new Error('RT tidak ditemukan'); if (rt.rwId !== rw.id && db.persons.some((x) => x.tenantId === currentTenantId() && x.rtId === rt.id)) throw new Error('RT sudah dipakai identitas warga dan tidak dapat dipindahkan ke RW lain'); rt.rwId = rw.id; rt.name = name }
          else db.rts.push({ id: newId('RT'), tenantId: currentTenantId(), rwId: rw.id, name, active: true })
          A.aud('WILAYAH_RT', `${id ? 'Ubah' : 'Tambah'} RT ${name} pada ${rw.name}`); break
        }
        case 'tenant-profile': {
          if (activeUser()?.role !== 'Admin') throw new Error('Hanya Admin yang mengubah identitas lembaga')
          const tenant = A.tenant()
          const name = String(d.name || '').trim()
          const daerah = String(d.daerah || '').trim()
          const address = String(d.address || '').trim()
          const city = String(d.city || '').trim()
          const province = String(d.province || '').trim()
          if (!name || !daerah || !address || !city || !province) throw new Error('Nama lembaga, daerah, alamat lengkap, kota/kabupaten, dan provinsi wajib diisi')
          const latitude = String(d.latitude || '').trim()
          const longitude = String(d.longitude || '').trim()
          if (Boolean(latitude) !== Boolean(longitude)) throw new Error('Latitude dan longitude harus diisi berpasangan atau dikosongkan keduanya')
          if (latitude || longitude) {
            const lat = Number(latitude), lon = Number(longitude)
            if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) throw new Error('Koordinat tidak valid. Latitude -90 sampai 90 dan longitude -180 sampai 180')
          }
          const gallery = parseTenantGallery(d.galleryUrls)
          const logoUrl = normalizeTenantLogoUrl(d.logoUrl)
          Object.assign(tenant, {
            name, daerah, kelurahan: String(d.kelurahan || '').trim(), kecamatan: String(d.kecamatan || '').trim(),
            city, province, postalCode: String(d.postalCode || '').trim(), phone: String(d.phone || '').trim(), email: String(d.email || '').trim(),
            logoUrl, address, latitude, longitude, gallery,
            publicCode: tenant.publicCode || generateTenantPublicCode(name),
          })
          const masterArea = areaFor(tenant.id) || ensureArea(tenant, daerah); masterArea.name = daerah; tenant.areaId = masterArea.id
          A.aud('TENANT_PROFILE', `Identitas, logo, lokasi, ID publik ${tenant.publicCode}, dan galeri lembaga diperbarui`)
          enqueueSync('tenant.profile_updated', { tenantId: tenant.id })
          break
        }
        case 'operator-person': {
          if (!['Admin', 'Operator', 'Amil'].includes(activeUser()?.role)) throw new Error('Akses input Muzakki ditolak')
          if (!String(d.name || '').trim() || !String(d.address || '').trim()) throw new Error('Nama dan alamat lengkap wajib diisi')
          validateIdentityContactFormats(d.phone, d.email)
          const familyDependents = parseFamilyDependents(d)
          const identity = window.__SIZISNUR_IDENTITY
          const decision = identity ? await identity.resolve(currentTenantId(), d.name) : { same: false, callName: '' }
          if (decision.cancelled) return
          const p = decision.same ? decision.person : { id: newId('PS'), tenantId: currentTenantId(), name: d.name.trim(), callName: decision.callName || '', phone: d.phone.trim(), email: d.email.trim(), address: d.address.trim(), ...(familyDependents ? { familyDependents } : {}) }
          if (!decision.same) { validateTenantMuzakkiContacts(currentTenantId(), p); applyDomicile(p, d, currentTenantId()); db.persons.push(p) }
          else if (familyDependents && !p.familyDependents) p.familyDependents = familyDependents
          const issued = ensureMuzakkiCard(p, 'counter-registration')
          if (issued.created) simulateMuzakkiCardDelivery(p, issued.card)
          A.aud('MUZAKKI', `Muzakki walk-in ${A.displayName(p)} didaftarkan dan kartu ${issued.card.cardCode} diterbitkan`)
          enqueueSync('muzakki.registered', { tenantId: p.tenantId, personId: p.id, cardId: issued.card.id })
          afterSave = () => showMuzakkiCardModal(p.id, issued.created)
          break
        }
        case 'zakat-calc': {
          const categoryMap = { fitrah: 'Zakat Fitrah', maal: 'Zakat Maal', profesi: 'Zakat Profesi', fidyah: 'Fidyah', kafarat: 'Kafarat', sedekah: 'Infak/Sedekah' }
          const category = categoryMap[d.calcType] || 'Zakat Fitrah'
          const rules = A.rule()
          const customGoldPrice = d.goldPrice?.trim() ? toNumber(d.goldPrice) : Number(rules.goldPricePerGram || 0)
          const customRule = { ...rules, goldPricePerGram: customGoldPrice }
          const estimate = estimateZakat(category, d.calcMedia || 'uang', d.calcCount, toNumber(d.assetsValue || 0), d.calcHaul || 'no', d.calcKafaratType || 'yamin', customRule, { professionPeriod: d.calcProfessionPeriod || 'monthly', kafaratFeedingConfirmed: d.calcKafaratFeeding || 'no' })
          const target = $('zakat-calc-result')
          if (target) target.innerHTML = `<b>Estimasi kewajiban: ${estimate.type === 'beras' ? kilos(estimate.due) : money(estimate.due)}</b><p>${esc(estimate.detail)}</p>${estimate.note ? `<p>${esc(estimate.note)}</p>` : ''}<small>Parameter mengikuti tarif lembaga. Pastikan nisab, haul, kategori harta, serta jenis kafarat telah diverifikasi.</small>`
          return
        }
        default: return
      }
      A.clearModalDraft?.(form)
      A.persist()
      if (['self-profile', 'join-tenant'].includes(form.dataset.v5Form)) {
        window.__SIZISNUR_NOTIFICATION_CENTER?.reconcileConsentQueues?.(currentTenantId())
      }
      if (state.modal) state.modal = null
      A.render()
      if (afterSave) afterSave()
      if (form.dataset.v5Form === 'amil-verify') { const verified = db.transactions.find((x) => x.id === id && x.tenantId === currentTenantId()); if (verified) showReceiptV5(verified) }
      updateConnectionBadge()
    } catch (error) { console.error(error); A.toast(error.message || String(error), 'error') }
  })

  // Existing workbook-stage functions are retained and remain available to authorized treasury users.
  window.addEventListener('sizisnur-v5-workbook', (event) => {
    if (activeUser()?.role !== 'Bendahara') return A.toast('Hanya Bendahara yang dapat menyiapkan rencana alokasi', 'error')
    const stage = event.detail.stage
    const actionButton = document.querySelector(`[data-action="workbook-stage-new"][data-stage="${stage}"]`)
    if (actionButton) actionButton.click()
    else A.toast('Buka menu Acuan Workbook untuk menyiapkan tahap', 'info')
  })


  window.__SIZISNUR_CALCULATE_ZAKAT = (category, type, units, assets, haul, kafaratType, rules, options) => estimateZakat(category, type, units, assets, haul, kafaratType, rules || A.rule(), options || {})
  window.__SIZISNUR_TRANSACTION_PAYMENT = (data, rules, period) => transactionPaymentFromData(data, rules || A.rule(), period || currentPeriod())
  window.__SIZISNUR_OPEN_OPERATOR_TRANSACTION = () => openOperatorTransactionModal()
  window.__SIZISNUR_TRANSACTION_FORM_FIELDS = (prefix, units, defaultValue, syncFitrahCount, isRamadan) => transactionCalculatorFields(prefix, units, defaultValue, syncFitrahCount, typeof isRamadan === 'boolean' ? isRamadan : currentPeriod()?.isRamadan === true)
  window.__SIZISNUR_TRANSACTION_FORM_ACTION = () => transactionFormActionMarkup()
  window.__SIZISNUR_COUNTER_TRANSACTION_POLICY = {
    allowedCategories: (personId, tenantId = currentTenantId()) => mustahikRecordForPerson(personId, tenantId) ? [...MUSTAHIK_COUNTER_CATEGORIES] : TRANSACTION_CATEGORIES.map(([value]) => value),
    validateCategories: (personId, data) => validateCounterCategoriesForPerson(db.persons.find((person) => person.id === personId && person.tenantId === currentTenantId()) || null, data || {}),
    payerType: (tx) => transactionPayerType(tx),
    quantitySummary: (tx) => transactionQuantitySummary(tx),
    fitrahQuantity: (tx) => transactionFitrahQuantity(tx),
  }
  window.__SIZISNUR_UPDATE_TRANSACTION_FORM = (form) => updateSharedTransactionForm(form)
  window.__SIZISNUR_DEPENDENT_FIELDS = (value) => familyDependentsFields(value || null)
  window.__SIZISNUR_PARSE_DEPENDENTS = (data) => parseFamilyDependents(data || {})
  window.__SIZISNUR_DEPENDENT_COUNT = (value) => familyDependentsCount(value || null)
  window.__SIZISNUR_FAMILY_SUMMARY = (value) => familyDependentsSummary(value || null)
  window.__SIZISNUR_SYNC_FITRAH_DATA = (data, count) => synchronizeFitrahData(data || {}, count || 1)
  window.__SIZISNUR_RESTORE_TRANSACTION_LINES = (form, lines) => {
    const shared = form?.querySelector?.('[data-shared-transaction="yes"]')
    const host = shared?.querySelector('[data-transaction-lines]')
    if (!shared || !host || !Array.isArray(lines) || !lines.length) return false
    const count = Math.min(12, lines.length)
    const prefix = shared.dataset.transactionPrefix || 'tx'
    host.innerHTML = lines.slice(0, count).map((_, index) => transactionLineMarkup(prefix, index, Number(shared.dataset.defaultFitrahCount) || 1, '')).join('')
    shared.dataset.nextLineIndex = String(count)
    Array.from(host.querySelectorAll('[data-transaction-line]')).forEach((row, index) => {
      Object.entries(lines[index] || {}).forEach(([name, entry]) => {
        const control = row.querySelector(`[data-line-field="${name}"]`)
        if (!control) return
        if (String(control.type).toLowerCase() === 'checkbox') control.checked = !!entry.checked
        else control.value = entry.value ?? ''
        if (entry.autoFill !== undefined) control.dataset.autoFill = entry.autoFill
      })
    })
    updateSharedTransactionForm(shared)
    return true
  }
  window.__SIZISNUR_FORMAT_INPUT_VALUE = (input) => formatInputValue(input)
  window.__SIZISNUR_MAY_CONFIRM_TRANSACTION_EXCESS = (form, data) => maybeConfirmExcess(form, data)
  window.__SIZISNUR_TRANSACTION_QR_TOKEN = (tx) => transactionToken(tx)
  window.__SIZISNUR_RECEIPT_MARKUP = (tx, interactiveSource = false) => receiptMarkupV5(tx, interactiveSource)
  window.__SIZISNUR_RECEIPT_PRINT_HTML = (tx) => receiptPrintHtmlV5(tx)
  window.__SIZISNUR_DOWNLOAD_RECEIPT_PNG = (tx) => downloadReceiptPng(tx)
  function receiptTransactionForAttachment(input = {}) {
    const transaction = db.transactions.find((item) => item.id === input.transactionId
      && item.tenantId === input.tenantId && item.personId === input.personId)
    if (!transaction) throw new Error('Struk tidak ditemukan atau tidak sesuai dengan penerima pesan ini.')
    return transaction
  }
  window.__SIZISNUR_RECEIPT_ACTIONS = {
    downloadPng(input) { return downloadReceiptPng(receiptTransactionForAttachment(input)) },
    printPdf(input) {
      const transaction = receiptTransactionForAttachment(input)
      A.printWindow(`SiZisNur ${transaction.serial || transaction.id}`, receiptPrintHtmlV5(transaction), false)
      return true
    },
  }
  A.set('receiptHtml', receiptPrintHtmlV5)

  // Local-first storage status and opt-in network synchronization.
  updateConnectionBadge()
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof location !== 'undefined' && location.protocol.startsWith('http')) navigator.serviceWorker.register('./service-worker.js').catch(() => {})
  trySync()
  state.page = activeUser()?.role === 'Muzakki' ? 'my-zis' : state.page
  A.persist()
  A.render()
})()
