const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')

const source = fs.readFileSync(path.join(__dirname, '..', 'js/whatsapp-magic-link.js'), 'utf8')
let now = 1_000_000
class FakeDate extends Date { static now() { return now } }
const button = { disabled: false, textContent: '', attributes: {}, setAttribute(key, value) { this.attributes[key] = value } }
const requests = []
let nextResponse = { status: 200, data: { retry_after: 17, accepted: true } }
const window = {
  crypto: crypto.webcrypto,
  location: { origin: 'https://demo.sizisnur.test', search: '', pathname: '/', hash: '' },
  history: { replaceState(_state, _title, url) { window.lastReplacedUrl = url } },
  __SIZISNUR_API_CONFIG__: null,
  SIZISNUR_API_BASE: '',
  fetch: async (url, options) => {
    requests.push({ url, options })
    return { status: nextResponse.status, async json() { return nextResponse.data } }
  },
  setInterval(fn, ms) { window.interval = { fn, ms }; return window.interval },
  clearInterval(timer) { if (window.interval === timer) window.interval = null },
}
const document = { querySelectorAll(selector) { assert.equal(selector, '[data-wa-magic-resend]'); return [button] } }
vm.runInNewContext(source, {
  window, document, Date: FakeDate, URLSearchParams, Uint8Array, Promise, Number, String, Object, Array, Map, Math, Error, JSON,
})
const adapter = window.__SIZISNUR_WA_MAGIC_LINK
assert.ok(adapter, 'the WhatsApp Magic Link adapter is exposed')

;(async () => {
  // Local prototype contract: both response statuses expose retry_after and local tokens are one-time.
  const localRequest = await adapter.requestMagicLink({ challengeId: 'challenge-local', destination: '+6281234567890', purpose: 'account-verification', tenantId: 'tenant-a' })
  assert.equal(localRequest.status, 200)
  assert.equal(localRequest.data.retry_after, 60)
  assert.ok(localRequest.data.simulation.magic_link.includes('#wa_magic_token='), 'Magic Link token is placed in the URL fragment, not the HTTP query')
  window.location.hash = '#wa_magic_token=fragment-token'
  const fetchCountBeforeGet = requests.length
  assert.equal(adapter.readPendingTokenFromUrl(), 'fragment-token', 'the PWA reads the token when rendering the GET confirmation page')
  assert.equal(requests.length, fetchCountBeforeGet, 'reading the Magic Link URL must not issue a verification request')
  assert.equal(window.lastReplacedUrl, '/', 'the PWA removes the bearer token from the visible URL after reading it')
  const repeatedRequest = await adapter.requestMagicLink({ challengeId: 'challenge-local', destination: '+6281234567890' })
  assert.equal(repeatedRequest.status, 429)
  assert.ok(repeatedRequest.data.retry_after > 0)
  const token = adapter.getSimulationMessage('challenge-local').token
  const confirmed = await adapter.confirmMagicLink({ token })
  assert.equal(confirmed.status, 200)
  assert.equal(confirmed.data.verified, true)
  const replayed = await adapter.confirmMagicLink({ token })
  assert.equal(replayed.status, 410, 'a confirmed local token cannot be replayed')

  // Countdown uses retry_after from either the 200 or 429 response, and disables the resend button.
  adapter.startCountdown(59)
  assert.equal(button.disabled, true)
  assert.equal(button.textContent, 'Kirim ulang dalam 59 detik')
  assert.equal(button.attributes['aria-label'], 'Kirim Link WA tersedia dalam 59 detik')
  now += 1_000
  window.interval.fn()
  assert.equal(button.textContent, 'Kirim ulang dalam 58 detik')
  adapter.startCountdown(0)
  assert.equal(button.disabled, false)
  assert.equal(button.textContent, 'Kirim Link WA')

  // Configured backend receives only application API requests; status 200 and 429 both carry retry_after.
  window.__SIZISNUR_API_CONFIG__ = { baseUrl: 'https://api.sizisnur.test' }
  nextResponse = { status: 200, data: { retry_after: 23, accepted: true } }
  const backendAccepted = await adapter.requestMagicLink({ challengeId: 'challenge-remote', destination: '+628111111111', tenantId: 'tenant-a' })
  assert.equal(backendAccepted.status, 200)
  assert.equal(adapter.retryAfterSeconds(backendAccepted), 23)
  assert.equal(requests.at(-1).url, 'https://api.sizisnur.test/api/auth/whatsapp/magic-link')
  assert.equal(requests.at(-1).options.method, 'POST')
  assert.equal(JSON.parse(requests.at(-1).options.body).challenge_id, 'challenge-remote')

  nextResponse = { status: 429, data: { retry_after: 59, error: 'rate_limited' } }
  const backendLimited = await adapter.requestMagicLink({ challengeId: 'challenge-remote', destination: '+628111111111' })
  assert.equal(backendLimited.status, 429)
  assert.equal(adapter.retryAfterSeconds(backendLimited), 59)

  nextResponse = { status: 200, data: { verified: true } }
  const backendConfirm = await adapter.confirmMagicLink({ token: 'remote-token' })
  assert.equal(backendConfirm.status, 200)
  assert.equal(requests.at(-1).url, 'https://api.sizisnur.test/api/auth/whatsapp/magic-link/confirm')
  assert.equal(requests.at(-1).options.method, 'POST', 'confirm is always sent using POST')

  assert.equal(adapter.sendWhatsAppNotification, undefined, 'the browser-facing Magic Link adapter must not expose a manual/general notification sender')
  assert.equal(requests.some((item) => item.url.endsWith('/api/notifications/whatsapp')), false, 'the PWA must not send notification jobs directly; a server worker owns delivery')

  assert.doesNotMatch(source, /X-Device-Id|Authorization:\s*Basic|\/send\/message/i, 'the browser adapter must never contain GOWA credentials or call its gateway directly')
  console.log('PASS whatsapp-magic-link: 200/429 retry_after, resend countdown, explicit POST, one-time token, notification sender removal and backend-only GOWA boundary')
})().catch((error) => { console.error(error); process.exitCode = 1 })
