const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

const html = read('changelog/index.html')
const script = read('changelog/changelog.js')
const styles = read('changelog/changelog.css')
const landing = read('js/revision-v5.js')
const publicPages = read('js/site-pages.js')
const serviceWorker = read('service-worker.js')
const changelog = read('CHANGELOG.md')
const changelogEntryCount = (changelog.match(/^##\s+/gm) || []).length
const newestChangelogDate = changelog.match(/^##\s+.*[—–-]\s*(\d{1,2}\s+\w+\s+\d{4})\s*$/m)?.[1] || ''
const vercel = JSON.parse(read('vercel.json'))
const netlify = read('netlify.toml')

test('changelog is a standalone public page and reads the project source file', () => {
  assert.match(html, /<html lang="id">/)
  assert.match(html, /href="\/changelog\/changelog\.css"/)
  assert.match(html, /src="\/changelog\/changelog\.js" defer/)
  assert.match(html, /id="changelog-timeline"/)
  assert.match(script, /const CHANGELOG_URL = ['"]\/CHANGELOG\.md['"]/)
  assert.match(script, /fetch\(CHANGELOG_URL/)
  assert.match(script, /function parseChangelog\(/)
  assert.ok(changelogEntryCount >= 76, 'the dated changelog entries should remain the source of timeline cards')
})

test('changelog entries are presented in a searchable vertical node timeline', () => {
  assert.match(html, /type="search"/)
  assert.match(html, /id="toggle-all"/)
  assert.match(html, /role="status" aria-live="polite"/)
  assert.match(styles, /\.sn-timeline-track:before/)
  assert.match(styles, /\.sn-timeline-entry:before/)
  assert.match(script, /card\.textContent\.toLocaleLowerCase/)
  assert.match(script, /<details class="sn-timeline-entry"/)
})

test('landing and public information footers link to the changelog', () => {
  assert.match(landing, /href="\/changelog">Riwayat pembaruan<\/a>/)
  assert.match(publicPages, /href="\/changelog">Riwayat pembaruan<\/a>/)
})

test('changelog remains a static document outside the SPA fallback routes', () => {
  assert.equal(vercel.cleanUrls, true)
  assert.ok(
    vercel.rewrites.some((route) => route.destination === '/index.html' && route.source.includes('changelog')),
    'vercel SPA fallback must exclude /changelog'
  )
  assert.match(netlify, /from = "\/changelog"[\s\S]*?to = "\/changelog\/index\.html"[\s\S]*?status = 200/)
  assert.doesNotMatch(read('js/router.js'), /changelog:\s*\{\s*path:/, 'the standalone document is not a renderer state route')
})

test('changelog page and markdown source are included in the offline shell cache', () => {
  assert.match(serviceWorker, /sizisnur-shell-20261220-wa-receipt-queue-v1/)
  for (const asset of ['./CHANGELOG.md', './changelog/', './changelog/index.html', './changelog/changelog.css', './changelog/changelog.js']) {
    assert.ok(serviceWorker.includes(`'${asset}'`), `offline shell should cache ${asset}`)
  }
})

test('runtime parser renders every dated heading as a timeline node', async () => {
  const vm = require('node:vm')
  const sourceMarkdown = changelog
  const elements = new Map()
  class StubElement {
    constructor(id = '') {
      this.id = id
      this.textContent = ''
      this.innerHTML = ''
      this.value = ''
      this.hidden = false
      this.disabled = false
      this.open = false
      this.attributes = {}
      this.listeners = {}
    }
    addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler) }
    setAttribute(name, value) { this.attributes[name] = value }
  }
  const document = {
    body: {
      classes: new Set(),
      classList: {
        toggle(name, force) {
          const shouldAdd = force === undefined ? !document.body.classes.has(name) : Boolean(force)
          if (shouldAdd) document.body.classes.add(name)
          else document.body.classes.delete(name)
          return shouldAdd
        },
        contains(name) { return document.body.classes.has(name) },
      },
    },
    activeElement: null,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new StubElement(id))
      return elements.get(id)
    },
    querySelectorAll(selector) {
      if (selector !== '.sn-timeline-entry') return []
      const html = this.getElementById('changelog-timeline').innerHTML
      const count = (html.match(/<details class="sn-timeline-entry"/g) || []).length
      return Array.from({ length: count }, () => new StubElement())
    },
    addEventListener() {},
  }
  const window = { localStorage: { getItem: () => null, setItem() {} } }
  const context = {
    document,
    window,
    IntersectionObserver: class MockIntersectionObserver {
      constructor(callback) { this.callback = callback }
      observe(target) { this.callback([{ isIntersecting: true, target }], this) }
      unobserve() {}
      disconnect() {}
    },
    requestAnimationFrame: (cb) => cb(),
    fetch: async () => ({ ok: true, text: async () => sourceMarkdown }),
    console: { error() {} },
  }
  vm.runInNewContext(script, context, { timeout: 5000 })
  await new Promise((resolve) => setImmediate(resolve))
  await new Promise((resolve) => setImmediate(resolve))

  const timeline = document.getElementById('changelog-timeline').innerHTML
  assert.equal((timeline.match(/<details class="sn-timeline-entry"/g) || []).length, changelogEntryCount)
  assert.match(timeline, /Grafik Tren Penerimaan Harian pada Dashboard/)
  assert.match(timeline, /Workbook 1447H\/2026M/)
  assert.equal(document.getElementById('source-updated').textContent, `Pembaruan terakhir · ${newestChangelogDate}`)
  assert.equal(document.getElementById('entry-count').textContent, String(changelogEntryCount))
  assert.equal(document.getElementById('load-state').hidden, true)
})

test('changelog page has AOS reveals, animated hero orbit, lazyload, and quick scroll buttons', () => {
  assert.match(html, /data-sn-aos=/)
  assert.match(styles, /@keyframes sn-hero-float/)
  assert.match(styles, /@keyframes sn-orbit-spin-cw/)
  assert.match(script, /BATCH_SIZE/)
  assert.match(script, /sn-quick-nav/)
})
