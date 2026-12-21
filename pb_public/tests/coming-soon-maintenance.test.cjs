const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

test('Coming Soon is a standalone, branded HTML document with shared theme preference', () => {
  const html = read('coming-soon/index.html')
  const css = read('coming-soon/coming-soon.css')
  const script = read('coming-soon/coming-soon.js')

  assert.match(html, /<html lang="id">/)
  assert.match(html, /href="\/coming-soon\/coming-soon\.css"/)
  assert.match(html, /src="\/coming-soon\/coming-soon\.js" defer/)
  assert.match(html, /Layanan ZIS yang lebih tertata/)
  assert.match(html, /Belum menerima ZIS atau transaksi nyata/)
  assert.match(html, /href="\/changelog"/)
  assert.match(css, /body\.dark \.sn-coming-hero/)
  assert.match(script, /sizisnur_theme/)
  assert.doesNotMatch(read('js/router.js'), /coming-soon:\s*\{/)
})

test('static hosting keeps Coming Soon outside the SPA fallback while retaining SPA deep links', () => {
  const serve = JSON.parse(read('serve.json'))
  const vercel = JSON.parse(read('vercel.json'))
  const netlify = read('netlify.toml')

  assert.ok(serve.rewrites[0].source.includes('coming-soon'))
  assert.ok(serve.rewrites[0].source.includes('changelog'))
  assert.ok(vercel.rewrites[0].source.includes('coming-soon'))
  assert.ok(vercel.rewrites[0].source.includes('changelog'))
  assert.match(netlify, /from = "\/coming-soon"[\s\S]*?to = "\/coming-soon\/index\.html"[\s\S]*?status = 200/)
  assert.match(netlify, /from = "\/\*"[\s\S]*?to = "\/index\.html"[\s\S]*?status = 200/)
})

test('maintenance remains a shared SPA page controlled by root platform settings', () => {
  const index = read('index.html')
  const admin = read('js/platform-admin.js')
  const router = read('js/router.js')
  const css = read('css/maintenance-page.css')
  const docs = read('docs/ADMIN_SIZISNUR_ROOT.md')

  assert.match(index, /css\/maintenance-page\.css/)
  assert.match(router, /maintenance:\s*\{\s*path:\s*'\/app\/pemeliharaan'/)
  assert.match(admin, /rootSetting\(\)\.maintenanceMode/)
  assert.match(admin, /A\.tenantId\?\.\(\)/)
  assert.match(admin, /state\.page = 'maintenance'/)
  assert.match(admin, /data-maintenance-action="reload"/)
  assert.match(admin, /if \(rootUser\(\)\)[\s\S]*?return renderRoot\(\)/)
  assert.match(css, /\.sn-maintenance-page/)
  assert.match(docs, /Pengaturan Sistem/)
  assert.match(docs, /membership\/session/)
})

test('service worker precaches Coming Soon and the SPA maintenance stylesheet', () => {
  const sw = read('service-worker.js')
  assert.match(sw, /sizisnur-shell-20261220-wa-receipt-queue-v1/)
  for (const asset of [
    './coming-soon/', './coming-soon/index.html', './coming-soon/coming-soon.css',
    './coming-soon/coming-soon.js', './css/maintenance-page.css',
  ]) {
    assert.ok(sw.includes(`'${asset}'`), `missing shell asset ${asset}`)
  }
})
