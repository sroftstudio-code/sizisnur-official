const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const css = read('css/style.css');
const publicCss = read('css/public-portal.css');
const revision = read('js/revision-v5.js');
const serviceWorker = read('service-worker.js');

// Mendukung selector tunggal maupun gabungan hasil minifikasi csso (misal: .a,.b{...})
function ruleBody(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = [...css.matchAll(new RegExp(`(?:^|[},])\\s*(?:[^{},]*,\\s*)*${escaped}\\s*(?:,[^{}]*)?\\{([^}]*)\\}`, 'g'))];
  assert.ok(matches.length, `missing CSS selector: ${selector}`);
  return matches.map((match) => match[1]).join(';');
}

function tokensFor(selectorPattern) {
  const tokens = {};
  const regex = new RegExp(`${selectorPattern}\\s*\\{([^}]+)\\}`, 'g');
  let match;
  while ((match = regex.exec(css)) !== null) {
    for (const token of match[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;?/g)) {
      let hex = token[2].toLowerCase();
      if (hex.length === 4) hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
      tokens[token[1]] = hex;
    }
  }
  return tokens;
}

function luminance(hex) {
  const rgb = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = rgb.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

// Compatibility aliases connect components added later to the central palette.
for (const token of ['--surface', '--surface-2', '--surface-soft', '--primary', '--ink']) {
  assert.match(css, new RegExp(`:root\\s*\\{[^}]*${token}\\s*:\\s*var\\(`, 's'), `light theme must define ${token}`);
  assert.match(css, new RegExp(`body\\.dark\\s*\\{[^}]*${token}\\s*:\\s*var\\(`, 's'), `dark theme must define ${token}`);
}

const territory = ruleBody('.territory-rw');
const rtChip = ruleBody('.territory-rt-chip');
const rtBadge = ruleBody('.badge-rt');
assert.match(territory, /background\s*:\s*var\(--surface/);
assert.match(territory, /border\s*:\s*1px solid var\(--line/);
assert.match(rtChip, /background\s*:\s*var\(--surface-2/);
assert.match(rtChip, /border\s*:\s*1px solid var\(--line/);
assert.match(rtBadge, /color\s*:\s*var\(--muted\)/);
assert.match(rtBadge, /background-color\s*:\s*var\(--soft\)/);
assert.match(rtBadge, /border-color\s*:\s*var\(--line\)/);

// Other newer components that used the missing aliases now inherit the central palette.
for (const [selector, property, token] of [
  ['.identity-match-card', 'background', '--surface'],
  ['.identity-different', 'background', '--surface-soft'],
  ['.counter-muzakki-lookup', 'background', '--surface-soft'],
  ['.counter-muzakki-result', 'background', '--surface'],
  ['.tenant-brand-tenant-slot', 'background', '--surface-soft'],
]) {
  assert.match(ruleBody(selector), new RegExp(`${property}\\s*:\\s*var\\(${token}`), `${selector} must use the theme surface token`);
}

assert.match(revision, /<div class="actions">\$\{actionFor\('Ubah RW'/, 'RW actions must be grouped for responsive wrapping');
assert.match(css, /\.territory-rw \.card-top \.actions\s*\{[^}]*justify-content\s*:\s*flex-end/s);

// Mencari blok @media (max-width: 620px) secara fleksibel tanpa bergantung spasi
const mediaMatch = css.match(/@media\s*\(max-width:\s*620px\)\s*\{([\s\S]*)/);
assert.ok(mediaMatch, 'missing @media (max-width: 620px) block');
const responsiveBlock = mediaMatch[1];
assert.match(responsiveBlock, /\.territory-rw \.card-top \.actions/);
assert.match(responsiveBlock, /width\s*:\s*100%/);

const dark = tokensFor('body\\.dark');
for (const prefix of ['--ui-tag-ok', '--ui-tag-neutral']) {
  assert.ok(dark[`${prefix}-bg`] && dark[`${prefix}-ink`], `${prefix} palette must be defined`);
  assert.ok(contrast(dark[`${prefix}-bg`], dark[`${prefix}-ink`]) >= 4.5, `${prefix} dark-mode text must meet WCAG AA`);
}
assert.match(css, /body\.dark \.status-badge\.is-linked\s*(?:,[^{]*)?\{/);
assert.match(css, /body\.dark \.status-badge\.is-unlinked\s*(?:,[^{]*)?\{/);
assert.match(css, /body\.dark \.tenant-profile-code b\s*(?:,[^{]*)?\{/);

// Interactive intake and QR-delivery surfaces follow dark mode; printable QR/receipt
// canvases intentionally retain their white document backgrounds.
for (const selector of ['body.dark .pi-public-shell', 'body.dark .pi-demo-otp', 'body.dark .pi-verified-banner']) {
  assert.match(css, new RegExp(`(?:^|[},])\\s*(?:[^{},]*,\\s*)*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:,[^{}]*)?\\{`));
}
assert.match(publicCss, /body\.dark \.pi-card-scan\s*(?:,[^{]*)?\{/);
assert.match(publicCss, /body\.dark \.pi-card-delivery-dialog\s*(?:,[^{]*)?\{/);
assert.match(css, /\.pi-receipt-preview\s*\{[^}]*background\s*:\s*#fff/s);

assert.match(serviceWorker, /sizisnur-shell-20261220-wa-receipt-queue-v1/,
  'service worker cache must be bumped so browsers receive the updated UI assets');

console.log('PASS — Master Wilayah, badge RW/RT, tombol responsif, status akun, Profil Lembaga, dan panel intake mengikuti tema dengan kontras dark-mode yang tervalidasi');
