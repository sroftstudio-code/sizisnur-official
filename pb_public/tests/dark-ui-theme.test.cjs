const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8');

function tokensFor(selectorPattern) {
  const tokens = {};
  const regex = new RegExp(`${selectorPattern}\\s*\\{([^}]+)\\}`, 'g');
  let match;
  while ((match = regex.exec(css)) !== null) {
    for (const m of match[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;?/g)) {
      let hex = m[2].toLowerCase();
      if (hex.length === 4) {
        hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
      }
      tokens[m[1]] = hex;
    }
  }
  assert.ok(Object.keys(tokens).length > 0, `missing theme token block: ${selectorPattern}`);
  return tokens;
}

const light = tokensFor(':root');
const dark = tokensFor('body\\.dark');

function luminance(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = rgb.map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

for (const [mode, values] of [['light', light], ['dark', dark]]) {
  for (const prefix of ['--ui-tag-neutral', '--ui-tag-ok', '--ui-tag-warn', '--ui-tag-bad', '--ui-tag-info']) {
    const bg = values[`${prefix}-bg`];
    const ink = values[`${prefix}-ink`];
    assert.ok(bg && ink, `${mode} palette must define ${prefix}`);
    assert.ok(contrast(bg, ink) >= 4.5, `${mode} ${prefix} contrast must meet WCAG AA`);
  }
}

for (const [mode, values] of [['light', light], ['dark', dark]]) {
  assert.ok(contrast(values['--ui-success-bg'], values['--ui-success-ink']) >= 4.5, `${mode} manual outcome must meet WCAG AA`);
  assert.ok(contrast(values['--ui-preview-bg'], values['--ui-preview-ink']) >= 4.5, `${mode} guide preview must meet WCAG AA`);
  assert.ok(contrast(values['--ui-preview-bg'], values['--ui-preview-muted']) >= 4.5, `${mode} guide preview secondary text must meet WCAG AA`);
}

assert.ok(contrast('#142d37', dark['--ui-accent-ink']) >= 4.5, 'dark accent text must meet WCAG AA on app panels');
assert.ok(contrast('#142d37', dark['--ui-label-ink']) >= 4.5, 'dark form labels must meet WCAG AA on app panels');
assert.ok(contrast('#142d37', dark['--ui-danger-ink']) >= 4.5, 'dark danger actions must meet WCAG AA on app panels');
assert.ok(contrast(dark['--ui-step-bg'], dark['--ui-step-ink']) >= 4.5, 'dark tutorial step indicators must meet WCAG AA');

const requiredSelectors = [
  /body\.dark\s+\.field\s+label/,
  /body\.dark\s+input:not\(\[type=["']?checkbox["']?\]\):not\(\[type=["']?radio["']?\]\)/,
  /body\.dark\s+\.search\b/,
  /body\.dark\s+\.btn\.danger\b/,
  /body\.dark\s+\.tag\.ok\b/,
  /body\.dark\s+\.tag\.warn\b/,
  /body\.dark\s+\.tag\.bad\b/,
  /body\.dark\s+\.tag\.info\b/,
  /body\.dark\s+\.progress-track\b/,
  /body\.dark\s+\.scanner-card\b/,
  /body\.dark\s+\.volunteer-scan\b/,
  /body\.dark\s+\.manual-preview-content\b/,
  /body\.dark\s+\.manual-preview-row\s+b\b/,
  /\.manual-outcome\b/,
  /body\.dark\s+\.manual-step-no\b/
];
for (const pattern of requiredSelectors) {
  assert.match(css, pattern, `missing global dark-mode treatment: ${pattern}`);
}
assert.match(css, /color-scheme\s*:\s*dark/, 'native controls must follow dark color scheme');
assert.match(css, /body\.dark\s+\.landing-page\b/, 'approved landing page presentation must remain isolated');

console.log('PASS — komponen UI global memiliki palet Light/Dark, kontras semantik, dan perlindungan landing page');
