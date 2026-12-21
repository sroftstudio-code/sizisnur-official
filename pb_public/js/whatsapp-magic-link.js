/* SiZisNur WhatsApp Magic Link client adapter.
 * Production requests go to the SiZisNur backend; that backend sends messages through GOWA.
 * The browser-only fallback exists solely for the local prototype and never contacts GOWA.
 */
(function () {
  'use strict'

  const COOLDOWN_FALLBACK_SECONDS = 60
  const localCooldowns = new Map()
  const localTokens = new Map()
  let countdownTimer = null

  function apiBaseUrl() {
    return String(window.__SIZISNUR_API_CONFIG__?.baseUrl || window.SIZISNUR_API_BASE || '').trim().replace(/\/+$/, '')
  }

  function randomToken() {
    const cryptoApi = window.crypto
    if (!cryptoApi?.getRandomValues) throw new Error('Browser tidak menyediakan Web Crypto untuk Magic Link simulasi.')
    const bytes = new Uint8Array(32)
    cryptoApi.getRandomValues(bytes)
    return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
  }

  function parseJsonResponse(response) {
    return Promise.resolve(response.json()).catch(() => ({})).then((data) => ({
      status: Number(response.status) || 0,
      data: data && typeof data === 'object' ? data : {},
    }))
  }

  function postJson(path, payload) {
    const baseUrl = apiBaseUrl()
    if (!baseUrl) throw new Error('URL backend SiZisNur belum dikonfigurasi.')
    if (typeof window.fetch !== 'function') throw new Error('Browser tidak mendukung fetch untuk permintaan Magic Link.')
    return window.fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    }).then(parseJsonResponse)
  }

  function buildSimulationLink(token) {
    const origin = String(window.location?.origin || 'https://demo.sizisnur.invalid').replace(/\/+$/, '')
    // Keep the bearer token in the URL fragment: fragments are not sent in the
    // HTTP GET request made by link-preview crawlers or ordinary navigation.
    return `${origin}/#wa_magic_token=${encodeURIComponent(token)}`
  }

  function requestMagicLink(options = {}) {
    const payload = {
      challenge_id: String(options.challengeId || ''),
      destination: String(options.destination || ''),
      purpose: String(options.purpose || 'account-verification'),
      tenant_id: options.tenantId ? String(options.tenantId) : undefined,
    }
    if (!payload.challenge_id || !payload.destination) {
      return Promise.reject(new Error('Challenge dan nomor WhatsApp wajib tersedia untuk mengirim Magic Link.'))
    }

    if (apiBaseUrl()) return postJson('/api/auth/whatsapp/magic-link', payload)

    const now = Date.now()
    const cooldownUntil = Number(localCooldowns.get(payload.challenge_id) || 0)
    const retryAfter = Math.max(0, Math.ceil((cooldownUntil - now) / 1000))
    if (retryAfter > 0) {
      return {
        status: 429,
        data: { retry_after: retryAfter, message: 'Permintaan terlalu cepat. Tunggu sebelum meminta tautan baru.' },
      }
    }

    const token = randomToken()
    const retrySeconds = COOLDOWN_FALLBACK_SECONDS
    localCooldowns.set(payload.challenge_id, now + retrySeconds * 1000)
    localTokens.set(payload.challenge_id, {
      token,
      expiresAt: now + 5 * 60 * 1000,
      used: false,
    })
    return {
      status: 200,
      data: {
        retry_after: retrySeconds,
        message: 'Magic Link simulasi berhasil disiapkan.',
        simulation: { magic_link: buildSimulationLink(token), token },
      },
    }
  }

  function getSimulationMessage(challengeId) {
    const record = localTokens.get(String(challengeId || ''))
    if (!record || record.used || Date.now() > record.expiresAt) return null
    return { token: record.token, magic_link: buildSimulationLink(record.token) }
  }

  function confirmMagicLink(options = {}) {
    const token = String(options.token || '').trim()
    if (!token) return Promise.reject(new Error('Token Magic Link tidak tersedia.'))

    if (apiBaseUrl()) return postJson('/api/auth/whatsapp/magic-link/confirm', { token })

    const record = [...localTokens.values()].find((item) => item.token === token)
    if (!record || record.used || Date.now() > record.expiresAt) {
      return { status: 410, data: { verified: false, message: 'Magic Link tidak valid, sudah digunakan, atau kedaluwarsa.' } }
    }
    record.used = true
    return { status: 200, data: { verified: true, message: 'Magic Link simulasi berhasil dikonfirmasi.' } }
  }


  function retryAfterSeconds(result) {
    const value = Number(result?.data?.retry_after ?? result?.body?.retry_after)
    return Number.isFinite(value) && value >= 0 ? Math.ceil(value) : null
  }

  function updateCountdownButtons(deadline) {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
    const buttons = document.querySelectorAll?.('[data-wa-magic-resend]') || []
    buttons.forEach((button) => {
      if (remaining > 0) {
        button.disabled = true
        button.textContent = `Kirim ulang dalam ${remaining} detik`
        button.setAttribute?.('aria-label', `Kirim Link WA tersedia dalam ${remaining} detik`)
      } else {
        button.disabled = false
        button.textContent = 'Kirim Link WA'
        button.setAttribute?.('aria-label', 'Kirim Link WA')
      }
    })
    if (remaining <= 0 && countdownTimer) {
      window.clearInterval?.(countdownTimer)
      countdownTimer = null
    }
    return remaining
  }

  function startCountdown(retryAfter) {
    const seconds = Number(retryAfter)
    if (!Number.isFinite(seconds) || seconds < 0) return 0
    if (countdownTimer) window.clearInterval?.(countdownTimer)
    const deadline = Date.now() + Math.ceil(seconds) * 1000
    updateCountdownButtons(deadline)
    if (seconds > 0 && typeof window.setInterval === 'function') {
      countdownTimer = window.setInterval(() => updateCountdownButtons(deadline), 1000)
    }
    return deadline
  }

  function readPendingTokenFromUrl() {
    const location = window.location
    if (!location) return ''
    let token = ''
    try {
      const queryParams = new URLSearchParams(location.search || '')
      const fragmentParams = new URLSearchParams(String(location.hash || '').replace(/^#/, ''))
      token = String(fragmentParams.get('wa_magic_token') || queryParams.get('wa_magic_token') || '')
      if (!token) return ''
      fragmentParams.delete('wa_magic_token')
      queryParams.delete('wa_magic_token')
      const remainingQuery = queryParams.toString()
      const remainingHash = fragmentParams.toString()
      const cleanUrl = `${location.pathname || '/'}${remainingQuery ? `?${remainingQuery}` : ''}${remainingHash ? `#${remainingHash}` : ''}`
      window.history?.replaceState?.(null, '', cleanUrl)
    } catch (_) {
      return ''
    }
    return token
  }

  window.__SIZISNUR_WA_MAGIC_LINK = {
    requestMagicLink,
    confirmMagicLink,
    getSimulationMessage,
    retryAfterSeconds,
    startCountdown,
    readPendingTokenFromUrl,
    get simulationMode() { return !apiBaseUrl() },
  }
})()
