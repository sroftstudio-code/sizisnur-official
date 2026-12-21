/* SiZisNur progressive password guidance — presentation only; auth rules remain in authentication.js. */
(function () {
  'use strict'
  const passwordSelector = 'input[type="password"]'
  const isNewPassword = (input) => {
    const form = input.closest('form')
    if (!form || form.matches('[data-auth-form="login"]')) return false
    return !['currentPassword', 'identifier'].includes(input.name) &&
      (['password', 'passwordConfirm', 'adminPassword', 'adminPasswordConfirm'].includes(input.name))
  }
  const rules = [
    ['length', 'Minimal 12 karakter', value => value.length >= 12],
    ['upper', 'Minimal 1 huruf besar (A–Z)', value => /[A-Z]/.test(value)],
    ['lower', 'Minimal 1 huruf kecil (a–z)', value => /[a-z]/.test(value)],
    ['number', 'Minimal 1 angka (0–9)', value => /[0-9]/.test(value)],
    ['symbol', 'Minimal 1 simbol (!@#$ dan lainnya)', value => /[^A-Za-z0-9]/.test(value)]
  ]

  const processedInputs = new Set()

  function ensurePairLayout(form) {
    if (!form || form.matches('[data-auth-form="login"]')) return

    const pairs = [
      ['password', 'passwordConfirm'],
      ['adminPassword', 'adminPasswordConfirm']
    ]

    pairs.forEach(([passName, confirmName]) => {
      const passInput = form.querySelector(`input[name="${passName}"]`)
      const confirmInput = form.querySelector(`input[name="${confirmName}"]`)
      if (!passInput || !confirmInput) return

      const passField = passInput.closest('.field')
      const confirmField = confirmInput.closest('.field')
      if (!passField || !confirmField) return

      // Lewati jika sudah dibungkus dalam satu baris pasangan
      if (passField.parentElement?.classList.contains('sn-password-pair-row')) return

      const pairRow = document.createElement('div')
      pairRow.className = 'sn-password-pair-row full'

      // Sisipkan wrapper baris tepat sebelum field password baru
      passField.parentNode.insertBefore(pairRow, passField)
      pairRow.appendChild(passField)
      pairRow.appendChild(confirmField)

      // Pindahkan panel guide ke dalam pairRow agar membentang penuh di bawah kedua kolom
      const existingGuide = passField.querySelector('.sn-password-guide')
      if (existingGuide) {
        pairRow.appendChild(existingGuide)
      }
    })
  }

  function ensureUI(input) {
    if (!input || input.dataset.passwordUxReady === 'true') return
    if (processedInputs.has(input)) return

    processedInputs.add(input)
    input.dataset.passwordUxReady = 'true'

    const form = input.closest('form')
    const field = input.closest('.field') || input.parentElement
    if (!field) return

    // Bungkus input agar tombol mata bisa diposisikan di dalam kotak input
    const wrapper = document.createElement('div')
    wrapper.className = 'sn-input-wrap'
    input.parentNode.insertBefore(wrapper, input)
    wrapper.appendChild(input)

    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = 'sn-password-toggle'
    toggle.setAttribute('aria-label', 'Tampilkan password')
    toggle.innerHTML = '<iconify-icon icon="mdi:eye-outline" aria-hidden="true"></iconify-icon>'
    wrapper.appendChild(toggle)

    // Pastikan struktur baris pasangan password sudah terbentuk
    ensurePairLayout(form)

    if (isNewPassword(input) && input.name !== 'passwordConfirm' && input.name !== 'adminPasswordConfirm') {
      const pairRow = field.closest('.sn-password-pair-row')
      const targetContainer = pairRow || field

      if (!targetContainer.querySelector('.sn-password-guide')) {
        const panel = document.createElement('section')
        panel.className = 'sn-password-guide'
        panel.setAttribute('aria-live', 'polite')
        panel.innerHTML =
          '<div class="sn-password-guide-head"><strong>Kekuatan password</strong><span class="sn-password-score">Belum diisi</span></div>' +
          '<div class="sn-password-meter"><span></span></div>' +
          '<ul class="sn-password-rules">' +
          rules.map(([key, label]) => `<li data-rule="${key}"><iconify-icon icon="mdi:circle-outline" aria-hidden="true"></iconify-icon><span>${label}</span></li>`).join('') +
          '</ul><p class="sn-password-hint">Gunakan kombinasi yang unik dan tidak mudah ditebak.</p>'
        targetContainer.appendChild(panel)
      }
    }

    if (input.name === 'passwordConfirm' || input.name === 'adminPasswordConfirm') {
      if (!field.querySelector('.sn-password-match')) {
        const match = document.createElement('p')
        match.className = 'sn-password-match'
        match.setAttribute('aria-live', 'polite')
        match.textContent = 'Konfirmasi akan diperiksa saat Anda mengetik.'
        field.appendChild(match)
      }
    }
    refresh(input)
  }

  function refresh(input) {
    if (!input) return
    const form = input.closest('form')
    const password = form?.querySelector('input[name="password"],input[name="adminPassword"]')
    const scope = password?.closest('.sn-password-pair-row') || password?.closest('.field')
    const guide = scope?.querySelector('.sn-password-guide')

    if (guide && password) {
      const value = password.value
      const passed = rules.filter(([, , test]) => test(value)).length
      guide.querySelector('.sn-password-score').textContent = !value ? 'Belum diisi' : passed === 5 ? 'Sangat kuat' : passed >= 3 ? 'Hampir kuat' : 'Perlu diperkuat'
      guide.querySelector('.sn-password-meter span').style.width = `${passed * 20}%`
      guide.querySelector('.sn-password-meter').dataset.level = passed === 5 ? 'strong' : passed >= 3 ? 'medium' : 'weak'
      rules.forEach(([key, , test]) => {
        const item = guide.querySelector(`[data-rule="${key}"]`)
        const ok = Boolean(value) && test(value)
        item.classList.toggle('is-valid', ok)
        item.querySelector('iconify-icon').setAttribute('icon', ok ? 'mdi:check-circle' : 'mdi:circle-outline')
      })
    }

    const confirm = form?.querySelector('input[name="passwordConfirm"],input[name="adminPasswordConfirm"]')
    const match = confirm?.closest('.field')?.querySelector('.sn-password-match')
    if (match && confirm) {
      const ok = Boolean(confirm.value) && confirm.value === password?.value
      match.textContent = !confirm.value ? 'Konfirmasi akan diperiksa saat Anda mengetik.' : ok ? '✓ Password cocok' : 'Password belum cocok'
      match.classList.toggle('is-valid', ok)
      match.classList.toggle('is-invalid', Boolean(confirm.value) && !ok)
    }
  }

  function scan(root = document) {
    if (!root) return
    processedInputs.forEach(input => {
      if (!document.body.contains(input)) processedInputs.delete(input)
    })

    root.querySelectorAll?.(passwordSelector).forEach(ensureUI)
    root.querySelectorAll?.('input[data-password-ux-ready="true"]').forEach(refresh)
  }

  document.addEventListener('input', event => {
    if (event.target.matches?.('input[data-password-ux-ready="true"]')) {
      refresh(event.target)
    }
  })

  document.addEventListener('click', event => {
    const button = event.target.closest?.('.sn-password-toggle')
    if (!button) return
    const input = button.closest('.sn-input-wrap')?.querySelector('input')
    if (!input) return

    const isHidden = input.type === 'password'
    input.type = isHidden ? 'text' : 'password'
    button.setAttribute('aria-label', isHidden ? 'Sembunyikan password' : 'Tampilkan password')
    button.innerHTML = `<iconify-icon icon="${isHidden ? 'mdi:eye-off-outline' : 'mdi:eye-outline'}" aria-hidden="true"></iconify-icon>`
  })

  let nominationTimeout
  const observer = new MutationObserver((mutations) => {
    const hasAddedNodes = mutations.some(m => m.addedNodes.length > 0)
    if (hasAddedNodes) {
      if (nominationTimeout) cancelAnimationFrame(nominationTimeout)
      nominationTimeout = requestAnimationFrame(() => {
        scan()
      })
    }
  })

  observer.observe(document.documentElement, { childList: true, subtree: true })

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => scan(), { once: true })
  } else {
    scan()
  }
})()
