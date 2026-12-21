const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '..')
const helperSource = fs.readFileSync(path.join(root, 'js/qr-image.js'), 'utf8')

function createHarness({
  codes = [{ rawValue: 'SIZISNUR|TN-ANNUR|TR-001|AM-000001' }],
  width = 1200,
  height = 900,
  barcode = true,
  jsQRResult = { data: 'SIZISNUR|TN-ANNUR|TR-FALLBACK|AM-000002' },
  jsQRLoadFails = false,
} = {}) {
  const listeners = {}
  let bitmapClosed = false
  let detectorOptions = null
  let bitmapCreated = 0
  let inputClicked = 0
  let canvasDrawDimensions = null
  let jsQRInvoked = 0

  const hiddenInput = { click() { inputClicked += 1 } }
  const createdCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      if (type !== '2d') return null
      return {
        fillStyle: '',
        fillRect() {},
        drawImage(_src, _x, _y, w, h) {
          canvasDrawDimensions = { width: w, height: h }
        },
        getImageData(_x, _y, w, h) {
          return { data: new Uint8ClampedArray(w * h * 4) }
        },
      }
    },
  }

  const document = {
    addEventListener(type, listener) { (listeners[type] ||= []).push(listener) },
    getElementById(id) { return id === 'qr-file' ? hiddenInput : null },
    querySelector() { return null },
    createElement(tag) {
      if (tag === 'canvas') return createdCanvas
      if (tag === 'script') {
        const scriptEl = { src: '', async: false, onload: null, onerror: null }
        queueMicrotask(() => {
          if (jsQRLoadFails) {
            scriptEl.onerror?.()
          } else {
            window.jsQR = (_data, _w, _h) => {
              jsQRInvoked += 1
              return jsQRResult
            }
            scriptEl.onload?.()
          }
        })
        return scriptEl
      }
      return {}
    },
    head: { appendChild() {} },
  }

  const window = {
    document,
    createImageBitmap: async () => {
      bitmapCreated += 1
      return { width, height, close() { bitmapClosed = true } }
    },
  }

  if (barcode) {
    window.BarcodeDetector = class {
      constructor(options) { detectorOptions = options }
      async detect() { return codes }
    }
  }

  const context = { window, Error, Set, Number, String, Array, Object, Promise, Math }
  vm.createContext(context)
  vm.runInContext(helperSource, context, { timeout: 5000 })

  return {
    api: window.SiZisNurQRImage,
    listeners,
    createdCanvas,
    get bitmapClosed() { return bitmapClosed },
    get detectorOptions() { return detectorOptions },
    get bitmapCreated() { return bitmapCreated },
    get inputClicked() { return inputClicked },
    get canvasDrawDimensions() { return canvasDrawDimensions },
    get jsQRInvoked() { return jsQRInvoked },
  }
}

async function run() {
  // 1. Jalur normal menggunakan BarcodeDetector
  {
    const harness = createHarness()
    const token = await harness.api.decode({ type: 'image/png', size: 2048 })
    assert.equal(token, 'SIZISNUR|TN-ANNUR|TR-001|AM-000001')
    assert.deepEqual(JSON.parse(JSON.stringify(harness.detectorOptions)), { formats: ['qr_code'] })
    assert.equal(harness.bitmapClosed, true, 'decoded bitmap is released from memory')
    assert.equal(harness.jsQRInvoked, 0, 'jsQR fallback is not loaded when BarcodeDetector succeeds')
  }

  // 2. Validasi file & ukuran sebelum decoding
  {
    const harness = createHarness()
    await assert.rejects(harness.api.decode({ type: 'image/svg+xml', size: 1000 }), /Format gambar harus/)
    await assert.rejects(harness.api.decode({ type: 'image/png', size: 10 * 1024 * 1024 + 1 }), /melebihi batas 10 MB/)
    assert.equal(harness.bitmapCreated, 0, 'invalid uploads are rejected before image decoding')
  }

  // 3. Fallback jsQR saat BarcodeDetector tidak tersedia + downscale gambar besar
  {
    const harness = createHarness({ barcode: false, width: 3200, height: 1600 })
    const token = await harness.api.decode({ type: 'image/jpeg', size: 1000 })
    assert.equal(token, 'SIZISNUR|TN-ANNUR|TR-FALLBACK|AM-000002')
    assert.equal(harness.jsQRInvoked, 1, 'jsQR fallback is invoked when BarcodeDetector is unavailable')
    assert.deepEqual(harness.canvasDrawDimensions, { width: 1600, height: 800 }, 'large images are downscaled to CANVAS_MAX_EDGE')
    assert.equal(harness.createdCanvas.width, 0, 'canvas memory is released after jsQR scan')
    assert.equal(harness.bitmapClosed, true, 'bitmap is released after jsQR fallback')
  }

  // 4. Fallback jsQR gagal dimuat
  {
    const harness = createHarness({ barcode: false, jsQRLoadFails: true })
    await assert.rejects(harness.api.decode({ type: 'image/jpeg', size: 1000 }), /Gagal memuat file pembaca QR lokal/)
    assert.equal(harness.bitmapClosed, true)
  }

  // 5. QR tidak ditemukan pada gambar
  {
    const harness = createHarness({ codes: [] })
    await assert.rejects(harness.api.decode({ type: 'image/jpeg', size: 1000 }), /QR tidak ditemukan/)
    assert.equal(harness.bitmapClosed, true, 'bitmap is also released after failed decode')
  }

  // 6. Lebih dari satu QR pada gambar
  {
    const harness = createHarness({ codes: [{ rawValue: 'QR-1' }, { rawValue: 'QR-2' }] })
    await assert.rejects(harness.api.decode({ type: 'image/webp', size: 1000 }), /lebih dari satu QR/)
    assert.equal(harness.bitmapClosed, true)
  }

  // 7. Resolusi melebihi batas maksimal
  {
    const harness = createHarness({ width: 9000, height: 9000 })
    await assert.rejects(harness.api.decode({ type: 'image/avif', size: 1000 }), /Resolusi gambar terlalu besar/)
    assert.equal(harness.bitmapClosed, true)
  }

  // 8. Shared file picker trigger
  {
    const harness = createHarness()
    const trigger = { dataset: { qrImageTrigger: 'qr-file' } }
    for (const listener of harness.listeners.click || []) {
      listener({ target: { closest(selector) { return selector === '[data-qr-image-trigger]' ? trigger : null } } })
    }
    assert.equal(harness.inputClicked, 1, 'shared upload trigger opens the matching file picker')
  }

  // All camera-based QR entry points expose the same image upload affordance.
  const portal = fs.readFileSync(path.join(root, 'js/public-portal.js'), 'utf8')
  const intake = fs.readFileSync(path.join(root, 'js/public-intake.js'), 'utf8')
  const revision = fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')
  for (const [source, kind] of [
    [portal, 'public-portal'], [intake, 'public-card'], [revision, 'amil'],
    [revision, 'volunteer'], [revision, 'muzakki-card'],
  ]) {
    assert.ok(source.includes(`data-qr-image-scan="${kind}"`), `${kind} scanner exposes image upload`)
    assert.ok(source.includes('data-qr-image-trigger='), `${kind} scanner has a file picker trigger`)
  }
  assert.ok(portal.includes("document.addEventListener('change', onPublicChange)"), 'public portal routes decoded text through its existing verifier')
  assert.ok(intake.includes("document.addEventListener('change', onChange)"), 'public intake routes decoded text through tenant-bound card lookup and OTP flow')
  assert.ok(revision.includes("if (field?.dataset?.qrImageScan) { handleQrImageUpload(field); return }"), 'Amil, Volunteer, and counter scans use their existing validation paths')
  assert.doesNotMatch(helperSource, /fetch\s*\(|XMLHttpRequest|localStorage/, 'image bytes are neither uploaded nor persisted by the shared helper')

  console.log('PASS — pembaca QR gambar lokal, fallback jsQR, batas tipe/ukuran/resolusi/jumlah QR/payload, pelepasan bitmap, pemilih file, dan kelima titik scan kamera')
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
