/*
 * Tenant territory domain module.
 * Owns tenant-scoped Area / RW / RT references, domicile mapping, and legacy migrations.
 * The initializer is invoked by the V5 composition root at the original migration point.
 */
(function (root) {
  'use strict'

  function createTenantTerritoryDomain(A) {
    if (!A || !A.db || typeof A.persist !== 'function') {
      throw new Error('SiZisNur core bridge is required by the tenant territory domain')
    }

    let db = A.db
    A.onDatabaseReplace((nextDatabase) => {
      if (nextDatabase?.version === 5) db = nextDatabase
    })

    const normalize = (value) => String(value || '').trim().toLowerCase()
    const currentTenantId = () => A.tenantId()

    function initialize() {
      // Master wilayah administratif per tenant. IDs are stable references; labels are never typed in person forms.
      db.areas ||= []
      db.rws ||= []
      db.rts ||= []
      function ensureArea(tenant, name) {
        let area = db.areas.find((x) => x.tenantId === tenant.id)
        if (!area) { area = { id: `AREA-${tenant.id}`, tenantId: tenant.id, name: name || tenant.daerah || tenant.name, active: true }; db.areas.push(area) }
        else area.active = true
        tenant.areaId = area.id
        tenant.daerah = area.name
        return area
      }
      root.__SIZISNUR_INIT_TENANT_TERRITORIES = (tenant) => {
        if (!tenant || !db.tenants.some((item) => item.id === tenant.id)) throw new Error('Lembaga belum tersimpan; master wilayah belum dapat dibuat.')
        return ensureArea(tenant, tenant.daerah || tenant.name)
      }
      function ensureRw(tenantId, areaId, name) {
        let rw = db.rws.find((x) => x.tenantId === tenantId && x.areaId === areaId && normalize(x.name) === normalize(name))
        if (!rw) { rw = { id: `RW-${tenantId}-${String(name).replace(/[^a-z0-9]+/gi, '-')}`, tenantId, areaId, name: String(name), active: true }; db.rws.push(rw) }
        return rw
      }
      function ensureRt(tenantId, rwId, name) {
        let rt = db.rts.find((x) => x.tenantId === tenantId && x.rwId === rwId && normalize(x.name) === normalize(name))
        if (!rt) { rt = { id: `RT-${rwId}-${String(name).replace(/[^a-z0-9]+/gi, '-')}`, tenantId, rwId, name: String(name), active: true }; db.rts.push(rt) }
        return rt
      }
      function rebuildSeedTenantTerritories() {
        db.tenants.forEach((tenant) => { ensureArea(tenant, tenant.id === 'TN-ANNUR' ? 'Perumahan VPA - Marbella 2' : tenant.id === 'TN-ALHIKMAH' ? 'Kompleks Buana Citra' : (tenant.daerah || tenant.name)); delete tenant.rt })
        if (db.tenants.some((tenant) => tenant.id === 'TN-ANNUR') && !db.rws.some((x) => x.tenantId === 'TN-ANNUR')) {
          const area = db.areas.find((x) => x.tenantId === 'TN-ANNUR')
          if (area) {
            const rw = ensureRw('TN-ANNUR', area.id, 'RW 10')
            for (let i = 1; i <= 6; i++) ensureRt('TN-ANNUR', rw.id, `RT ${String(i).padStart(2, '0')}`)
          }
        }
        if (db.tenants.some((tenant) => tenant.id === 'TN-ALHIKMAH') && !db.rws.some((x) => x.tenantId === 'TN-ALHIKMAH')) {
          const area = db.areas.find((x) => x.tenantId === 'TN-ALHIKMAH')
          if (area) {
            for (const [rwName, count] of [['RW 1', 10], ['RW 2', 5]]) {
              const rw = ensureRw('TN-ALHIKMAH', area.id, rwName)
              for (let i = 1; i <= count; i++) ensureRt('TN-ALHIKMAH', rw.id, `RT ${String(i).padStart(2, '0')}`)
            }
          }
        }
        return { areas: db.areas.length, rws: db.rws.length, rts: db.rts.length }
      }
      root.__SIZISNUR_REBUILD_TENANT_TERRITORIES = rebuildSeedTenantTerritories
      rebuildSeedTenantTerritories()
      function areaFor(tenantId = currentTenantId()) {
        let area = db.areas.find((x) => x.tenantId === tenantId && x.active !== false) || null
        if (!area) { const tenant = db.tenants.find((x) => x.id === tenantId); if (tenant) { area = ensureArea(tenant, tenant.daerah || tenant.name); A.persist() } }
        return area
      }
      function rwsFor(tenantId = currentTenantId(), areaId = areaFor(tenantId)?.id) { return db.rws.filter((x) => x.tenantId === tenantId && x.areaId === areaId && x.active !== false) }
      function rtsFor(tenantId = currentTenantId(), rwId) { return db.rts.filter((x) => x.tenantId === tenantId && x.rwId === rwId && x.active !== false) }

      // H (wilayah penilaian) uses IDs from the currently selected tenant's territory master.
      // Separate prefixes prevent a name from another tenant being accepted by accident.
      const MUSTAHIK_NON_AREA_PREFIX = 'NON_AREA|'
      const MUSTAHIK_AREA_RT_PREFIX = 'AREA_RT|'
      function tenantAreaRt(tenantId, rtId) {
        const rt = db.rts.find((item) => item.id === rtId && item.tenantId === tenantId && item.active !== false)
        if (!rt) return null
        const rw = db.rws.find((item) => item.id === rt.rwId && item.tenantId === tenantId && item.active !== false)
        const area = rw && db.areas.find((item) => item.id === rw.areaId && item.tenantId === tenantId && item.active !== false)
        const tenant = db.tenants.find((item) => item.id === tenantId)
        if (!rw || !area || !tenant || (tenant.areaId && tenant.areaId !== area.id)) return null
        return { area, rw, rt }
      }
      function mustahikRegionScore(value, tenantId = currentTenantId()) {
        const region = String(value ?? '').trim()
        if (!region) return 0
        if (region.startsWith(MUSTAHIK_NON_AREA_PREFIX)) {
          const areaId = region.slice(MUSTAHIK_NON_AREA_PREFIX.length)
          const area = db.areas.find((item) => item.id === areaId && item.tenantId === tenantId && item.active !== false)
          return area && areaFor(tenantId)?.id === area.id ? 50 : 0
        }
        if (region.startsWith(MUSTAHIK_AREA_RT_PREFIX)) {
          const reference = tenantAreaRt(tenantId, region.slice(MUSTAHIK_AREA_RT_PREFIX.length))
          return reference && reference.area.id === areaFor(tenantId)?.id ? 100 : 0
        }
        // Imported legacy values are retained during migration when they cannot be mapped
        // uniquely. New and edited records should use the tenant-scoped options below.
        return /^non\s+rw\s*10$/i.test(region) ? 50 : 100
      }
      function mustahikRegionLabel(value, tenantId = currentTenantId()) {
        const region = String(value ?? '').trim()
        if (!region) return 'Kosong'
        if (region.startsWith(MUSTAHIK_NON_AREA_PREFIX)) {
          const area = db.areas.find((item) => item.id === region.slice(MUSTAHIK_NON_AREA_PREFIX.length) && item.tenantId === tenantId && item.active !== false)
          return area ? `Non-${area.name}` : 'Wilayah non-daerah tidak aktif / tidak valid'
        }
        if (region.startsWith(MUSTAHIK_AREA_RT_PREFIX)) {
          const reference = tenantAreaRt(tenantId, region.slice(MUSTAHIK_AREA_RT_PREFIX.length))
          return reference ? `${reference.area.name} · ${reference.rw.name} · ${reference.rt.name}` : 'RT tidak aktif / tidak valid untuk lembaga ini'
        }
        return `${region} (nilai lama; pilih ulang bila wilayah sudah tersedia)`
      }
      function migrateMustahikRegions() {
        let changed = false
        db.mustahiks.forEach((mustahik) => {
          const raw = String(mustahik.region ?? '').trim()
          if (!raw || raw.startsWith(MUSTAHIK_NON_AREA_PREFIX) || raw.startsWith(MUSTAHIK_AREA_RT_PREFIX)) return
          const tenantId = mustahik.tenantId
          const area = areaFor(tenantId)
          if (!area) return
          if (/^non\s+rw\s*10$/i.test(raw) || /^non\s*[-/]/i.test(raw)) {
            mustahik.region = `${MUSTAHIK_NON_AREA_PREFIX}${area.id}`
            changed = true
            return
          }
          const rtMatch = raw.match(/\bRT\s*0*(\d+)\b/i)
          if (!rtMatch) return
          const rtNumber = Number(rtMatch[1])
          const rwMatch = raw.match(/\bRW\s*0*(\d+)\b/i)
          let candidateRws = rwsFor(tenantId, area.id)
          if (rwMatch) candidateRws = candidateRws.filter((rw) => {
            const match = String(rw.name).match(/\d+/)
            return match && Number(match[0]) === Number(rwMatch[1])
          })
          const matches = candidateRws.flatMap((rw) => rtsFor(tenantId, rw.id).filter((rt) => {
            const match = String(rt.name).match(/\bRT\s*0*(\d+)\b/i) || String(rt.name).match(/\d+/)
            return match && Number(match[1] || match[0]) === rtNumber
          }))
          if (matches.length === 1) {
            mustahik.region = `${MUSTAHIK_AREA_RT_PREFIX}${matches[0].id}`
            changed = true
          }
        })
        if (changed) A.persist()
        return changed
      }
      root.__SIZISNUR_SCORE_MUSTAHIK_REGION = mustahikRegionScore
      root.__SIZISNUR_MUSTAHIK_REGION_LABEL = mustahikRegionLabel
      root.__SIZISNUR_MIGRATE_MUSTAHIK_REGIONS = migrateMustahikRegions
      migrateMustahikRegions()
      function mustahikDomicileInfo(value, tenantId = currentTenantId()) {
        const region = String(value ?? '').trim()
        if (!region) return { valid: true, status: 'belum_diisi', statusLabel: 'Belum ditentukan', rwLabel: '—', rtLabel: '—', area: areaFor(tenantId), rw: null, rt: null }
        if (region.startsWith(MUSTAHIK_NON_AREA_PREFIX)) {
          const area = db.areas.find((item) => item.id === region.slice(MUSTAHIK_NON_AREA_PREFIX.length) && item.tenantId === tenantId && item.active !== false)
          if (!area || areaFor(tenantId)?.id !== area.id) return { valid: false, status: 'perlu_dipetakan', statusLabel: 'Perlu pilih ulang', rwLabel: '—', rtLabel: '—', message: 'Pilihan wilayah non-daerah tidak aktif atau bukan milik lembaga ini. Pilih ulang kolom H dari Master Wilayah.' }
          return { valid: true, status: 'non_daerah', statusLabel: `Non-${area.name}`, rwLabel: '—', rtLabel: '—', area, rw: null, rt: null }
        }
        if (region.startsWith(MUSTAHIK_AREA_RT_PREFIX)) {
          const reference = tenantAreaRt(tenantId, region.slice(MUSTAHIK_AREA_RT_PREFIX.length))
          if (!reference || reference.area.id !== areaFor(tenantId)?.id) return { valid: false, status: 'perlu_dipetakan', statusLabel: 'Perlu pilih ulang', rwLabel: '—', rtLabel: '—', message: 'Pilihan RT tidak aktif atau bukan milik lembaga ini. Pilih ulang kolom H dari Master Wilayah.' }
          return { valid: true, status: 'warga_daerah', statusLabel: `Warga ${reference.area.name}`, rwLabel: reference.rw.name, rtLabel: reference.rt.name, ...reference }
        }
        return { valid: false, status: 'perlu_dipetakan', statusLabel: 'Perlu pilih ulang', rwLabel: '—', rtLabel: '—', message: 'Wilayah lama belum dapat dicocokkan dengan Master Wilayah. Pilih ulang kolom H.' }
      }
      function syncMustahikDomicile(person, value, tenantId = currentTenantId()) {
        const info = mustahikDomicileInfo(value, tenantId)
        if (!info.valid) throw new Error(info.message)
        if (info.status === 'belum_diisi') Object.assign(person, { domicileStatus: null, areaId: null, rwId: null, rtId: null })
        else if (info.status === 'non_daerah') Object.assign(person, { domicileStatus: 'non_daerah', areaId: null, rwId: null, rtId: null })
        else Object.assign(person, { domicileStatus: 'warga_daerah', areaId: info.area.id, rwId: info.rw.id, rtId: info.rt.id })
        return info
      }
      function mustahikDomicileParts(mustahik, person, tenantId = currentTenantId()) {
        const info = mustahikDomicileInfo(mustahik?.region, tenantId)
        if (!info.valid) return { status: 'perlu_dipetakan', statusLabel: info.statusLabel, area: areaFor(tenantId), rw: null, rt: null }
        return { status: info.status, statusLabel: info.statusLabel, area: info.area, rw: info.rw, rt: info.rt }
      }
      let mustahikDomicileSyncChanged = false
      db.mustahiks.forEach((mustahik) => {
        const person = db.persons.find((item) => item.id === mustahik.personId && item.tenantId === mustahik.tenantId)
        if (!person) return
        const info = mustahikDomicileInfo(mustahik.region, mustahik.tenantId)
        if (!info.valid) return
        const expected = info.status === 'belum_diisi'
          ? { domicileStatus: null, areaId: null, rwId: null, rtId: null }
          : info.status === 'non_daerah'
            ? { domicileStatus: 'non_daerah', areaId: null, rwId: null, rtId: null }
            : { domicileStatus: 'warga_daerah', areaId: info.area.id, rwId: info.rw.id, rtId: info.rt.id }
        if (Object.keys(expected).some((key) => (person[key] ?? null) !== expected[key])) {
          Object.assign(person, expected)
          mustahikDomicileSyncChanged = true
        }
      })
      if (mustahikDomicileSyncChanged) A.persist()
      root.__SIZISNUR_MUSTAHIK_DOMICILE_INFO = mustahikDomicileInfo
      root.__SIZISNUR_SYNC_MUSTAHIK_DOMICILE = syncMustahikDomicile
      root.__SIZISNUR_MUSTAHIK_DOMICILE_PARTS = mustahikDomicileParts
      function domicileParts(person, tenantId = currentTenantId()) {
        const area = areaFor(tenantId)
        const rw = db.rws.find((x) => x.id === person?.rwId && x.tenantId === tenantId)
        const rt = db.rts.find((x) => x.id === person?.rtId && x.tenantId === tenantId)
        const resident = person?.domicileStatus === 'warga_daerah' && area && person.areaId === area.id && rw && rt && rw.areaId === area.id && rt.rwId === rw.id
        return { status: resident ? 'warga_daerah' : 'non_daerah', area, rw: resident ? rw : null, rt: resident ? rt : null }
      }
      function domicileLabel(person, tenantId = currentTenantId()) {
        const d = domicileParts(person, tenantId)
        if (d.status !== 'warga_daerah') return `Non-${d.area?.name || 'daerah'}`
        return `${d.area.name} · ${d.rw.name} · ${d.rt.name}`
      }
      function readDomicile(data, tenantId = currentTenantId()) {
        const status = data.domicileStatus
        if (!['warga_daerah', 'non_daerah'].includes(status)) throw new Error('Pilih status domisili Warga daerah atau Non-daerah')
        const area = areaFor(tenantId)
        if (status === 'non_daerah') return { domicileStatus: status, areaId: null, rwId: null, rtId: null }
        if (!area) throw new Error('Daerah lembaga belum dikonfigurasi')
        const rw = db.rws.find((x) => x.id === data.rwId && x.tenantId === tenantId && x.areaId === area.id && x.active !== false)
        const rt = db.rts.find((x) => x.id === data.rtId && x.tenantId === tenantId && x.rwId === rw?.id && x.active !== false)
        if (!rw || !rt) throw new Error('Pilih RW dan RT yang valid dari master wilayah lembaga')
        return { domicileStatus: status, areaId: area.id, rwId: rw.id, rtId: rt.id }
      }
      function applyDomicile(person, data, tenantId = currentTenantId()) {
        const fields = readDomicile(data, tenantId)
        Object.assign(person, fields)
        return fields
      }
      function mirrorMembershipDomicile(member, person) {
        if (member && person) Object.assign(member, { domicileStatus: person.domicileStatus, areaId: person.areaId || null, rwId: person.rwId || null, rtId: person.rtId || null })
      }
      // One-time migration of legacy VPA / free-text RT identities into tenant-scoped master IDs.
      db.persons.forEach((person) => {
        const tenantId = person.tenantId
        const area = areaFor(tenantId)
        if (!area) return
        if (person.domicileStatus) { delete person.rt; delete person.regionType; delete person.regionName; return }
        const oldRt = String(person.rt || person.address || '').match(/RT\s*0*(\d+)/i)
        const legacyNon = /non\s*vpa|non[- ]?daerah/i.test(String(person.regionType || ''))
        if (!legacyNon && oldRt) {
          const rws = rwsFor(tenantId, area.id)
          const rw = rws.find((x) => tenantId === 'TN-ANNUR' && x.name === 'RW 10') || rws[0]
          const rt = rw && rtsFor(tenantId, rw.id).find((x) => Number((x.name.match(/\d+/) || [])[0]) === Number(oldRt[1]))
          if (rw && rt) Object.assign(person, { domicileStatus: 'warga_daerah', areaId: area.id, rwId: rw.id, rtId: rt.id })
          else Object.assign(person, { domicileStatus: 'non_daerah', areaId: null, rwId: null, rtId: null })
        } else Object.assign(person, { domicileStatus: 'non_daerah', areaId: null, rwId: null, rtId: null })
        delete person.rt; delete person.regionType; delete person.regionName
      })
      // Keep the workbook-backed Mustahik records unchanged; RT/source fields remain part of the baseline dataset.
      db.muzakkiMemberships.forEach((member) => {
        const person = db.persons.find((x) => x.id === member.personId && x.tenantId === member.tenantId)
        if (person) mirrorMembershipDomicile(member, person)
        delete member.regionType; delete member.regionName; delete member.rt
      })
      root.__SIZISNUR_SAVE_DOMICILE = applyDomicile

      return Object.freeze({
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
      })
    }

    return Object.freeze({ initialize })
  }

  root.__SIZISNUR_TERRITORY_FACTORY = createTenantTerritoryDomain
})(window)
