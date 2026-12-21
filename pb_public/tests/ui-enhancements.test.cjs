const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const html = read('index.html')
const enhancer = read('js/ui-enhancements.js')
const app = read('js/app.js')
const landing = read('js/revision-v5.js')
const styles = read('css/ui-enhancements.css')
const serviceWorker = read('service-worker.js')

test('Iconify mapping covers the interface glyphs and dynamically rendered views', () => {
  const glyphs = [
    '◫', '⌂', '♙', '▦', '⚙', '◷', '♧', '▤', '▣', '⇥', '▥', '▧', '✉', '⊙', '◈', '◎', '◇',
    '☰', '◐', '◉', '?', '✓', '↗', '→', '↓', '←', '↻', '↺', '⬇', '⬆', '⌫', '✎', '✦', '⌁', '⌄',
    '⇄', '⌘', '●', '💵', '🍚', '👤', '👪', '🤝', '☪', '۞', '…', '×', '＋',
  ]
  for (const glyph of glyphs) {
    assert.ok(enhancer.includes(`'${glyph}'`), `Iconify map must include ${glyph}`)
  }
  assert.match(enhancer, /MutationObserver/)
  assert.match(enhancer, /characterData:\s*true/)
  assert.match(enhancer, /node\.nodeType\s*===\s*3/)
  assert.match(enhancer, /https:\/\/code\.iconify\.design\/iconify-icon/)
  assert.match(html, /css\/ui-enhancements\.css/)
  assert.match(html, /js\/ui-enhancements\.js/)
})

test('Landing page has AOS reveals, floating hero preview, and an interactive looping demo', () => {
  for (const stage of [0, 1, 2, 3]) {
    assert.ok(landing.includes(`data-demo-stage="${stage}"`), `demo stage ${stage} must exist`)
  }
  assert.match(landing, /class="lp-product-visual" data-aos="fade"/)
  assert.match(landing, /data-lp-demo-toggle/)
  assert.match(enhancer, /window\.setInterval\([\s\S]*?1900/)
  assert.match(enhancer, /% steps\.length/)
  assert.match(styles, /@keyframes sn-hero-float/)
  assert.match(styles, /prefers-reduced-motion:\s*reduce/)
  assert.match(enhancer, /IntersectionObserver/)
})

test('New UI assets are included in the versioned offline application shell', () => {
  assert.match(serviceWorker, /sizisnur-shell-20261220-wa-receipt-queue-v1/)
  assert.match(serviceWorker, /\.\/css\/ui-enhancements\.css/)
  assert.match(serviceWorker, /\.\/js\/ui-enhancements\.js/)
})


test('Actor identity previews support hover, touch, keyboard focus, and accessible profile details', () => {
  assert.match(app, /document\.addEventListener\('pointerover'/, 'desktop hover opens an identity preview')
  assert.match(app, /event\.pointerType==='touch'/, 'touch pointer hover is ignored so tap controls the preview')
  assert.match(app, /openIdentityPeek\(identityTrigger,true\)/, 'tap/click pins the identity preview')
  assert.match(app, /document\.addEventListener\('focusin'/, 'keyboard focus opens the same preview')
  assert.match(app, /event\.key==='Escape'/, 'Escape closes an open preview')
  assert.match(app, /data-identity-peek-call-name/, 'identity preview carries the optional call-name')
  assert.match(app, /data-identity-peek-photo/, 'identity preview carries a profile photo URL')
  assert.match(app, /data-identity-peek-role/, 'identity preview carries the actor role')
  assert.match(styles, /\.identity-peek-trigger:focus-visible/, 'preview trigger has a visible keyboard focus state')
  assert.match(styles, /\.identity-peek-popover\[hidden\]/, 'closed preview is removed from layout')
})
