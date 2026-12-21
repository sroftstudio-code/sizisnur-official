/* SiZisNur — tenant-scoped identity similarity and nickname validation.
 * This is a local prototype helper, not a trusted identity-verification service.
 */
(function () {
  'use strict'
  const A = window.__SiZisNurBridge
  if (!A) throw new Error('SiZisNur core bridge is missing')

  function normalizeName(value) {
    return String(value || '').trim().toLocaleLowerCase('id-ID').normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ').trim()
  }
  function editDistance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, index) => index)
    for (let i = 1; i <= a.length; i += 1) {
      let previous = row[0]
      row[0] = i
      for (let j = 1; j <= b.length; j += 1) {
        const saved = row[j]
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
        previous = saved
      }
    }
    return row[b.length]
  }
  function similarity(a, b) {
    if (!a || !b) return 0
    if (a === b) return 1
    if (Math.min(a.length, b.length) < 5) return 0
    const distance = editDistance(a, b)
    const editScore = 1 - distance / Math.max(a.length, b.length)
    const aTokens = new Set(a.split(' '))
    const bTokens = new Set(b.split(' '))
    const overlap = [...aTokens].filter((token) => bTokens.has(token)).length
    const tokenScore = (2 * overlap) / (aTokens.size + bTokens.size)
    return Math.max(editScore, tokenScore)
  }
  function isSimilar(a, b) {
    if (!a || !b) return false
    if (a === b) return true
    if (Math.min(a.length, b.length) < 5) return false
    const aTokens = new Set(a.split(' '))
    const bTokens = new Set(b.split(' '))
    const overlap = [...aTokens].filter((token) => bTokens.has(token)).length
    const tokenDice = (2 * overlap) / (aTokens.size + bTokens.size)
    return (1 - editDistance(a, b) / Math.max(a.length, b.length)) >= 0.84 || tokenDice >= 0.78
  }
  function maskPhone(value) {
    const text = String(value || '').trim()
    if (!text) return 'Tidak tersedia'
    const digits = text.replace(/\D/g, '')
    if (digits.length <= 5) return `${digits.slice(0, 1)}•••`
    return `${digits.slice(0, 3)}${'•'.repeat(Math.max(3, digits.length - 5))}${digits.slice(-2)}`
  }
  function maskEmail(value) {
    const text = String(value || '').trim()
    if (!text) return 'Tidak tersedia'
    const [local, domain = ''] = text.split('@')
    if (!domain) return `${text.slice(0, 1)}•••`
    const domainParts = domain.split('.')
    const host = domainParts[0] || ''
    const maskedHost = `${host.slice(0, 1)}${'•'.repeat(Math.max(2, host.length - 1))}`
    return `${(local || '').slice(0, 1)}•••@${maskedHost}${domainParts.length > 1 ? `.${domainParts.slice(1).join('.')}` : ''}`
  }
  function maskAddress(value) {
    const text = String(value || '').trim()
    if (!text) return 'Tidak tersedia'
    if (text.length < 12) return `${text.slice(0, 3)}•••`
    const first = text.slice(0, Math.min(10, Math.ceil(text.length * 0.28)))
    const last = text.slice(-Math.min(8, Math.ceil(text.length * 0.18)))
    return `${first} ••••••• ${last}`
  }
  function allCandidates(tenantId) {
    const data = A.db
    const records = []
    const persons = (data.persons || []).filter((item) => item.tenantId === tenantId)
    const personIds = new Set(persons.map((item) => item.id))
    persons.forEach((person) => records.push({
      key: `p:${person.id}`, kind: 'person', id: person.id, person,
      name: person.name, callName: person.callName || '', email: person.email || '',
      phone: person.phone || '', address: person.address || '',
    }))
    ;(data.users || []).filter((user) => user.tenantId === tenantId && user.role !== 'Muzakki').forEach((user) => {
      const linkedPerson = personIds.has(user.personId) ? persons.find((item) => item.id === user.personId) : null
      if (linkedPerson) return
      records.push({
        key: `u:${user.id}`, kind: 'user', id: user.id, user,
        name: user.name, callName: user.callName || '', email: user.email || '',
        phone: user.phone || '', address: user.address || '',
      })
    })
    return records
  }
  function findMatches(tenantId, fullName, options = {}) {
    const key = normalizeName(fullName)
    if (!tenantId || !key) return []
    return allCandidates(tenantId).filter((candidate) => {
      if (candidate.kind === 'person' && candidate.id === options.excludePersonId) return false
      if (candidate.kind === 'user' && candidate.id === options.excludeUserId) return false
      const candidateName = normalizeName(candidate.name)
      return candidateName && isSimilar(key, candidateName)
    }).map((candidate) => ({ ...candidate, exact: normalizeName(candidate.name) === key, score: similarity(key, normalizeName(candidate.name)) }))
      .sort((a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score || String(a.name).localeCompare(String(b.name), 'id'))
  }
  function validateCallName(tenantId, fullName, callName, options = {}) {
    const nickname = String(callName || '').trim()
    const nameKey = normalizeName(fullName)
    const nicknameKey = normalizeName(nickname)
    if (!nickname) throw new Error('Nama panggilan wajib diisi karena ada nama lengkap yang sama atau serupa di lembaga ini.')
    if (nicknameKey === nameKey) throw new Error('Nama panggilan harus berbeda dari nama lengkap.')
    const collision = allCandidates(tenantId).some((candidate) => {
      if (normalizeName(candidate.name) !== nameKey) return false
      if (candidate.kind === 'person' && candidate.id === options.excludePersonId) return false
      if (candidate.kind === 'user' && candidate.id === options.excludeUserId) return false
      return normalizeName(candidate.callName) === nicknameKey
    })
    if (collision) throw new Error('Nama panggilan tersebut sudah dipakai oleh orang lain dengan nama lengkap yang sama di lembaga ini. Gunakan nama panggilan lain.')
    return nickname
  }
  function ensurePersonForMatch(match, tenantId) {
    if (!match) return null
    if (match.kind === 'person') return match.person
    const data = A.db
    const user = match.user || data.users.find((item) => item.id === match.id && item.tenantId === tenantId)
    if (!user) return null
    let person = (data.persons || []).find((item) => item.id === user.personId && item.tenantId === tenantId)
    if (person) return person
    person = {
      id: A.id('PS'), tenantId, name: user.name, callName: user.callName || '',
      email: user.email || '', phone: user.phone || '', address: user.address || '',
      identityLinkedUserId: user.id,
    }
    data.persons ||= []
    data.persons.push(person)
    user.personId = person.id
    return person
  }
  const MATCH_PAGE_SIZE = 10
  function paginateCandidates(candidates, page = 1, pageSize = MATCH_PAGE_SIZE) {
    const size = Math.max(1, Number(pageSize) || MATCH_PAGE_SIZE)
    const total = candidates.length
    const totalPages = Math.max(1, Math.ceil(total / size))
    const currentPage = Math.min(totalPages, Math.max(1, Number(page) || 1))
    const startIndex = (currentPage - 1) * size
    const items = candidates.slice(startIndex, startIndex + size)
    return { page: currentPage, pageSize: size, total, totalPages, startIndex, endIndex: startIndex + items.length, items }
  }
  function matchPaginationMarkup(page, totalPages, startIndex, endIndex, total) {
    if (totalPages <= 1) return ''
    return `<nav class="identity-match-pagination" aria-label="Navigasi hasil pencocokan nama"><span class="caption">Menampilkan <b>${startIndex + 1}–${endIndex}</b> dari <b>${total}</b> kandidat</span><div class="identity-match-pagination-actions"><button type="button" class="btn sm" data-identity-choice="page" data-identity-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Sebelumnya</button><span aria-live="polite">Halaman <b>${page}</b> dari <b>${totalPages}</b></span><button type="button" class="btn sm" data-identity-choice="page" data-identity-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Selanjutnya</button></div></nav>`
  }
  function promptMarkup(tenantId, fullName, candidates, page = 1, callNameDraft = '') {
    const pageData = paginateCandidates(candidates, page)
    const { page: currentPage, totalPages, startIndex, endIndex } = pageData
    const cards = pageData.items.map((candidate) => `<article class="identity-match-card"><div class="identity-match-title"><b>${A.e(A.displayName ? A.displayName(candidate, candidate.name) : candidate.name)}</b>${candidate.exact ? '<span class="tag warn">Nama sama</span>' : '<span class="tag info">Nama mirip</span>'}</div><div class="identity-match-meta"><span>Kontak: ${A.e(maskPhone(candidate.phone))} · ${A.e(maskEmail(candidate.email))}</span><span>Alamat: ${A.e(maskAddress(candidate.address))}</span></div><button type="button" class="btn sm primary" data-identity-choice="same" data-identity-target="${A.e(candidate.key)}">Ya, ini orang yang sama</button></article>`).join('')
    const pagination = matchPaginationMarkup(currentPage, totalPages, startIndex, endIndex, pageData.total)
    return `<div class="alert warn"><b>Ditemukan nama lengkap yang sama atau mirip di lembaga ini.</b><p>Periksa data terdaftar berikut. Kontak dan alamat disamarkan sebagian untuk melindungi privasi. Jangan memilih orang yang sama hanya karena namanya mirip. ${candidates.length > MATCH_PAGE_SIZE ? `Ada ${candidates.length} kandidat; daftar ditampilkan ${MATCH_PAGE_SIZE} per halaman.` : ''}</p></div>${pagination}<div class="identity-match-list">${cards}</div>${pagination}<section class="identity-different"><h4>Bukan orang yang sama?</h4><p>Tambahkan nama panggilan agar petugas dapat membedakan identitas. Nama panggilan hanya harus unik di antara orang dengan nama lengkap yang sama dalam lembaga ini; nama panggilan sama boleh digunakan oleh nama lengkap yang berbeda.</p><div class="field"><label for="identity-call-name">Nama panggilan / penanda *</label><input id="identity-call-name" data-identity-callname type="text" autocomplete="nickname" maxlength="50" placeholder="Contoh: Jo / Joko Utara" value="${A.e(callNameDraft)}"></div><p class="caption" id="identity-callname-error" role="alert"></p><div class="form-actions"><button type="button" class="btn" data-identity-choice="different">Bukan orang yang sama · lanjutkan</button><button type="button" class="btn ghost" data-identity-choice="cancel">Batal</button></div></section>`
  }
  function resolve(tenantId, fullName, options = {}) {
    const candidates = findMatches(tenantId, fullName, options)
    if (!candidates.length) return Promise.resolve({ same: false, callName: String(options.callName || '').trim(), candidate: null })
    return new Promise((resolvePromise) => {
      let settled = false
      let currentPage = 1
      let callNameDraft = ''
      const bodyMarkup = () => promptMarkup(tenantId, fullName, candidates, currentPage, callNameDraft)
      const finish = (value) => {
        if (settled) return
        settled = true
        document.removeEventListener('click', onChoice, true)
        A.state.modal = null
        A.render()
        resolvePromise(value)
      }
      const onChoice = (event) => {
        const button = event.target.closest?.('[data-identity-choice]')
        if (!button) return
        const action = button.dataset.identityChoice
        if (action === 'page') {
          event.preventDefault(); event.stopImmediatePropagation?.()
          const requestedPage = Number(button.dataset.identityPage)
          const totalPages = Math.max(1, Math.ceil(candidates.length / MATCH_PAGE_SIZE))
          if (!Number.isFinite(requestedPage)) return
          callNameDraft = String(document.querySelector('[data-identity-callname]')?.value || callNameDraft)
          currentPage = Math.min(totalPages, Math.max(1, requestedPage))
          if (A.state.modal) A.state.modal.body = bodyMarkup()
          A.render()
          return
        }
        if (action === 'cancel') {
          event.preventDefault(); event.stopImmediatePropagation?.()
          finish({ cancelled: true }); return
        }
        if (action === 'same') {
          event.preventDefault(); event.stopImmediatePropagation?.()
          const candidate = candidates.find((item) => item.key === button.dataset.identityTarget)
          if (!candidate) return
          const person = ensurePersonForMatch(candidate, tenantId)
          finish({ same: true, candidate, person, callName: candidate.callName || '' })
          return
        }
        if (action === 'different') {
          event.preventDefault(); event.stopImmediatePropagation?.()
          const input = document.querySelector('[data-identity-callname]')
          const callName = String(input?.value || '').trim()
          try {
            validateCallName(tenantId, fullName, callName, options)
            finish({ same: false, callName, candidate: null })
          } catch (error) {
            const message = document.getElementById('identity-callname-error')
            if (message) message.textContent = error.message
            else A.toast(error.message, 'error')
            input?.focus?.()
          }
        }
      }
      document.addEventListener('click', onChoice, true)
      A.modal('Konfirmasi kecocokan identitas', bodyMarkup(), true)
    })
  }

  window.__SIZISNUR_IDENTITY = { normalizeName, similarity, findMatches, isSimilar, validateCallName, ensurePersonForMatch, resolve, maskPhone, maskEmail, maskAddress, paginateCandidates, matchPageSize: MATCH_PAGE_SIZE }
})()
