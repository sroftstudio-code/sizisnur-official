const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'js/qrcode.js'), 'utf8')
const window = {}
vm.runInNewContext(source, { window })

const svg = window.ZakatQR('SIZISNUR|TN-ANNUR|TR-QR-CENTER|AM-000001')
assert.match(svg, /<svg[^>]+viewBox=/, 'QR generator should return an SVG')
assert.ok(source.includes('new QR(0,L.H)'), 'QR generator should use high error correction for the center mark')
assert.match(svg, /<rect[^>]+fill="#fff"/, 'QR should reserve a white plate behind the logo')
assert.match(svg, /<image[^>]+href="assets\/sizisnur-logo-mark\.png"/, 'QR should carry the SiZisNur logo in the center')
assert.match(svg, /preserveAspectRatio="xMidYMid meet"/, 'center logo should preserve its aspect ratio')

console.log('PASS — seluruh QR menggunakan error correction tinggi dan logo SiZisNur di tengah')
