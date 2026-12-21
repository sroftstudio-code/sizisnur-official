/*
 * Tenant territory presentation adapter.
 * Owns only markup and DOM-control synchronization; domain decisions remain in the domain service.
 */
(function (root) {
  'use strict'

  function createTenantTerritoryForms(A, domain) {
    if (!A || !domain) throw new Error('SiZisNur tenant territory domain is required by its presentation adapter')

    const {
      areaFor,
      rwsFor,
      rtsFor,
      mustahikRegionLabel,
      domicileParts,
      MUSTAHIK_NON_AREA_PREFIX,
      MUSTAHIK_AREA_RT_PREFIX,
    } = domain
    const currentTenantId = () => A.tenantId()
    const esc = A.e

  function mustahikRegionField(mustahik, tenantId = currentTenantId()) {
    const area = areaFor(tenantId)
    const options = [['', 'Kosong (skor 0)']]
    if (area) {
      options.push([`${MUSTAHIK_NON_AREA_PREFIX}${area.id}`, `Non-${area.name} (skor 50)`])
      rwsFor(tenantId, area.id).forEach((rw) => {
        rtsFor(tenantId, rw.id).forEach((rt) => options.push([`${MUSTAHIK_AREA_RT_PREFIX}${rt.id}`, `${area.name} · ${rw.name} · ${rt.name} (skor 100)`]))
      })
    }
    const selected = String(mustahik?.region || '')
    if (selected && !options.some((option) => option[0] === selected)) options.push([selected, `${mustahikRegionLabel(selected, tenantId)} (kompatibilitas data lama)`])
    return A.sel('Wilayah penilaian (kolom H)', 'region', options, selected)
  }

  function domicileFieldMarkup(person = null, tenantId = currentTenantId()) {
    const area = areaFor(tenantId)
    const rws = rwsFor(tenantId, area?.id)
    const existing = domicileParts(person, tenantId)
    // New on-site/public registrations default to the Lembaga's local area when Master Wilayah is configured.
    // Existing records keep their saved status; users from outside the area can explicitly choose Non-daerah.
    const resident = person
      ? existing.status === 'warga_daerah'
      : Boolean(area && rws.length && rtsFor(tenantId, rws[0].id).length)
    const selectedRw = resident && existing.rw ? existing.rw.id : (rws[0]?.id || '')
    const rts = selectedRw ? rtsFor(tenantId, selectedRw) : []
    const selectedRt = resident && existing.rt ? existing.rt.id : (rts[0]?.id || '')
    const statusLabel = area?.name || 'Daerah lembaga'
    return `<div class="field"><label>Status domisili</label><select name="domicileStatus"><option value="warga_daerah" ${resident ? 'selected' : ''} ${!rws.length ? 'disabled' : ''}>Warga ${esc(statusLabel)}</option><option value="non_daerah" ${!resident ? 'selected' : ''}>Non-${esc(statusLabel)}</option></select></div><div data-domicile-detail ${resident ? '' : 'hidden'}><div class="field"><label>RW</label><select name="rwId" ${resident ? 'required' : ''}><option value="">Pilih RW</option>${rws.map((x) => `<option value="${esc(x.id)}" ${x.id === selectedRw ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><div class="field"><label>RT</label><select name="rtId" ${resident ? 'required' : ''}><option value="">Pilih RT</option>${rts.map((x) => `<option value="${esc(x.id)}" ${x.id === selectedRt ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div></div><p class="caption" data-domicile-area-label>Daerah induk lembaga: ${esc(statusLabel)}. RW/RT dipilih dari master wilayah lembaga, bukan diketik bebas.</p>`
  }

  function refreshDomicileControls(form, preferred = {}) {
    if (!form) return
    const tenantId = form.elements.tenantId?.value || form.dataset.tenantId || currentTenantId()
    const area = areaFor(tenantId)
    const status = form.elements.domicileStatus
    const detail = form.querySelector('[data-domicile-detail]')
    const rwSelect = form.elements.rwId
    const rtSelect = form.elements.rtId
    if (!status || !detail || !rwSelect || !rtSelect) return
    const resident = status.value === 'warga_daerah'
    const rws = rwsFor(tenantId, area?.id)
    detail.hidden = !resident
    rwSelect.required = resident
    rtSelect.required = resident
    rwSelect.disabled = !resident || !rws.length
    rtSelect.disabled = !resident
    const oldRw = preferred.rwId || rwSelect.value
    const chosenRw = rws.some((x) => x.id === oldRw) ? oldRw : (rws[0]?.id || '')
    rwSelect.innerHTML = `<option value="">Pilih RW</option>${rws.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}`
    rwSelect.value = chosenRw
    const rts = chosenRw ? rtsFor(tenantId, chosenRw) : []
    const oldRt = preferred.rtId || rtSelect.value
    const chosenRt = rts.some((x) => x.id === oldRt) ? oldRt : (rts[0]?.id || '')
    rtSelect.innerHTML = `<option value="">Pilih RT</option>${rts.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}`
    rtSelect.value = chosenRt
    const label = form.querySelector('[data-domicile-area-label]')
    if (label) label.textContent = resident
      ? `Daerah induk lembaga: ${area?.name || 'Belum diatur'}. Pilih RW lalu RT yang tercatat pada Master Wilayah lembaga.`
      : `Domisili Non-${area?.name || 'daerah lembaga'}: pilihan RW dan RT tidak diperlukan.`
  }

    root.__SIZISNUR_MUSTAHIK_REGION_FIELD = mustahikRegionField
    root.__SIZISNUR_DOMICILE_FIELDS = domicileFieldMarkup
    root.__SIZISNUR_REFRESH_DOMICILE = refreshDomicileControls

    return Object.freeze({ mustahikRegionField, domicileFieldMarkup, refreshDomicileControls })
  }

  root.__SIZISNUR_TERRITORY_FORMS_FACTORY = createTenantTerritoryForms
})(window)
