const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const { loadV5DepositModules } = require('./helpers/v5-deposit-modules.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const { TextEncoder } = require('node:util')

const root = path.resolve(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest={html:()=>elements.app.innerHTML,modalHtml:()=>elements["modal-root"].innerHTML};\nrender();\n})();',
)
for (const file of ['js/domains/tenant-territories.js', 'js/domains/transaction-calculator.js', 'js/presentation/territory-forms.js', 'js/revision-v5.js', 'js/platform-admin.js', 'js/site-contact.js', 'js/site-pages.js']) {
  source += `\n;\n${fs.readFileSync(path.join(root, file), 'utf8')}`
}

class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}

const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' }, 'toast-host': { innerHTML: '' } }
const listeners = {}
const document = {
  body: { classList: createClassList() },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '' }) },
  addEventListener(type, listener) { (listeners[type] ||= []).push(listener) },
  querySelector() { return null },
  querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {}, set textContent(value) { this._text = value } } },
}
class TestFormData {
  constructor(form) { this.values = form.values || {} }
  entries() { return Object.entries(this.values)[Symbol.iterator]() }
}
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, open() { return null } }
const context = {
  window, document, elements, localStorage, sessionStorage,
  navigator: { onLine: true, userAgent: 'site-contact-test' },
  console, Date, Math, JSON, Map, Set, Blob: function Blob() {}, URL: {},
  FormData: TestFormData, TextEncoder, TextDecoder: require('node:util').TextDecoder,
  setInterval() {}, clearInterval() {}, setTimeout() { return 0 }, clearTimeout() {},
  Intl, Number, String, Object, Array, RegExp, Error, Promise,
}
vm.createContext(context)
loadV5DepositModules(context, typeof root !== 'undefined' ? root : undefined)
vm.runInContext(source, context, { timeout: 20000 })

const A = window.__SiZisNurBridge
const db = A.db
const transactionCountBefore = db.transactions.length
const feedbackHost = { innerHTML: '' }
const publicForm = {
  values: {
    name: 'Nadia Penguji',
    email: 'nadia@example.test',
    organization: 'Komunitas Batam',
    phone: '081234567890',
    topic: 'kerja_sama',
    subject: 'Penjajakan kerja sama',
    message: 'Kami ingin berdiskusi tentang penggunaan SiZisNur untuk komunitas kami.',
    consent: 'yes',
  },
  querySelector(selector) { return selector === '[data-site-contact-feedback]' ? feedbackHost : null },
  reset() { this.wasReset = true },
}
function firePublicSubmit() {
  let prevented = false
  const event = {
    target: { closest(selector) { return selector === 'form[data-site-contact-form]' ? publicForm : null } },
    preventDefault() { prevented = true },
  }
  for (const listener of listeners.submit || []) listener(event)
  assert.equal(prevented, true, 'public contact submission should be intercepted')
}

A.state.page = 'landing'
A.render()
let html = window.__SiZisNurTest.html()
assert.ok(html.includes('class="lp-cta-card"'), 'landing should end its main content with the existing green CTA card')
assert.ok(!html.includes('id="tentang"'), 'About/Collaboration should not remain on the landing page')
assert.ok(!html.includes('id="kontak"'), 'Contact should not remain on the landing page')
assert.ok(!html.includes('data-site-contact-form'), 'contact form should be moved to its dedicated page')
assert.ok(html.includes('data-site-page="site-contact"'), 'landing footer should link to the About/Contact page')
assert.ok(html.includes('data-site-page="privacy-policy"'), 'landing footer should link to the privacy page')
assert.ok(html.includes('lp-menu-toggle'), 'landing navbar should provide a mobile menu toggle')
assert.ok(html.includes('Tentang platform'))
assert.ok(!html.includes('>Kolaborasi</a>') && !html.includes('>Kontak</a>'), 'About/Contact links should not appear in the top navigation')

A.state.page = 'site-contact'
A.render()
html = window.__SiZisNurTest.html()
assert.ok(html.includes('id="tentang"'), 'dedicated About/Contact page should contain the collaboration section')
assert.ok(html.includes('id="kontak"'), 'dedicated About/Contact page should contain the contact section')
assert.ok(html.includes('SroftStudio'))
assert.ok(html.includes('Yayasan Masjid An-Nur'))
assert.ok(html.includes('sizisnur.official@gmail.com'))
assert.ok(html.includes('src="assets/sizisnur-banner.avif"'), 'information hero should use the supplied SiZisNur banner')
assert.ok(html.includes('src="assets/yayasan-annur.avif"'), 'Yayasan contact card should show its logo')
assert.ok(html.includes('src="assets/masjid-annur.avif"'), 'Yayasan contact card should show the Masjid An-Nur logo')
assert.ok(html.includes('src="assets/sroftstudio.avif"'), 'SroftStudio contact card should show its logo')
assert.ok(html.includes('src="assets/sizisnur-brand.avif"'), 'SiZisNur contact card should show its brand image')
assert.ok(html.includes('href="https://www.instagram.com/sroftstudio/"'), 'SroftStudio Instagram should be linked')
assert.ok(html.includes('href="https://x.com/sroftstudio"'), 'SroftStudio X should be linked')
assert.ok(html.includes('class="lp-contact-card lp-contact-official"'), 'SiZisNur contact card should retain its centered card class')
assert.ok(html.includes('data-site-contact-form'))

A.state.page = 'privacy-policy'
A.render()
html = window.__SiZisNurTest.html()
assert.ok(html.includes('Kebijakan Privasi SiZisNur'))
assert.ok(html.includes('localStorage'))
assert.ok(html.includes('pengendali/prosesor'))
assert.ok(html.includes('data-site-page="site-contact"'))

A.state.page = 'site-contact'
A.render()
firePublicSubmit()
const ticket = db.supportTickets.find((item) => item.source === 'public_site' && item.subject === 'Penjajakan kerja sama')
assert.ok(ticket, 'public contact should create an existing supportTickets record')
assert.equal(ticket.tenantId, null, 'public website contacts must not be assigned to a tenant')
assert.equal(ticket.userId, null, 'public website contacts do not create tenant users')
assert.equal(ticket.contactEmail, 'nadia@example.test')
assert.equal(ticket.contactPhone, '081234567890')
assert.equal(ticket.kind, 'feedback')
assert.equal(ticket.status, 'baru')
assert.equal(ticket.messages[0].senderScope, 'public')
assert.ok(feedbackHost.innerHTML.includes(ticket.id))
assert.equal(publicForm.wasReset, true)
assert.equal(db.transactions.length, transactionCountBefore, 'contact form must not mutate financial transactions')

// The root inbox must list the public ticket and present its contact channel.
A.login('PA-SIZISNUR-ROOT', false)
A.state.platformTab = 'support'
A.render()
html = window.__SiZisNurTest.html()
assert.ok(html.includes('Situs publik SiZisNur'))
assert.ok(html.includes('Penjajakan kerja sama'))
assert.ok(html.includes('Nadia Penguji'))
assert.ok(html.includes(ticket.id))

function clickRootAction(action, id) {
  const button = {
    dataset: { rootAction: action, id },
    closest(selector) {
      if (selector === '[data-root-ticket-filter]' || selector === '[data-root-tab]') return null
      return selector === '[data-root-action]' ? this : null
    },
  }
  for (const listener of listeners.click || []) listener({ target: button })
}
clickRootAction('ticket-detail', ticket.id)
assert.ok(window.__SiZisNurTest.modalHtml().includes('mailto:nadia%40example.test'))
assert.ok(window.__SiZisNurTest.modalHtml().includes('menunggu_pelapor'))

const replyForm = {
  dataset: { rootForm: 'ticket-reply', id: ticket.id },
  values: { status: 'menunggu_pelapor', priority: 'normal', message: 'Terima kasih. Tim akan menghubungi melalui email yang dicantumkan.' },
  closest(selector) { return selector === 'form[data-root-form]' ? this : null },
}
let replyPrevented = false
const replyEvent = {
  target: { closest(selector) { return selector === 'form[data-root-form]' ? replyForm : null } },
  preventDefault() { replyPrevented = true },
}
for (const listener of listeners.submit || []) listener(replyEvent)
assert.equal(replyPrevented, true)
assert.equal(ticket.status, 'menunggu_pelapor')
assert.equal(ticket.messages.length, 2)
assert.equal(ticket.messages[1].senderScope, 'platform')
assert.ok(db.platformAudit.some((item) => item.type === 'SUPPORT_REPLY' && item.detail.includes(ticket.id)))

// Invalid submissions and unconsented submissions are rejected without creating new tickets.
const currentTicketCount = db.supportTickets.length
publicForm.values = { ...publicForm.values, consent: '' }
feedbackHost.innerHTML = ''
firePublicSubmit()
assert.equal(db.supportTickets.length, currentTicketCount)
assert.ok(feedbackHost.innerHTML.includes('Persetujuan'))

// Honeypot-filled requests are quietly discarded without creating a ticket.
publicForm.values = { ...publicForm.values, consent: 'yes', website: 'https://spam.example' }
firePublicSubmit()
assert.equal(db.supportTickets.length, currentTicketCount)
assert.ok(feedbackHost.innerHTML.includes('Pesan Anda sudah diterima'))

console.log('PASS — public About/Contact content, visitor ticket routing to the root inbox, email reply affordance, validation, honeypot, and transaction isolation')
