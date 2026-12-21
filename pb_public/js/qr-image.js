/* SiZisNur — local QR image reader shared by all scan entry points.
 * Image bytes remain in the browser. Decoded values must still pass each
 * feature's existing tenant/ownership/status/OTP/business-rule validation.
 */
(function () {
  'use strict'

  const MAX_FILE_BYTES = 10 * 1024 * 1024
  const MAX_IMAGE_EDGE = 8192
  const MAX_IMAGE_PIXELS = 24_000_000
  const MAX_QR_TEXT_LENGTH = 2048
  const CANVAS_MAX_EDGE = 1600 // Batas optimal untuk pembacaan jsQR agar cepat & ringan di memori
  const JSQR_LOCAL_URL = './js/jsqr.js'
  const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif'])

  let cachedJsQR = null

  function imageDimensions(source) {
    return {
      width: Number(source?.width || source?.naturalWidth || 0),
      height: Number(source?.height || source?.naturalHeight || 0),
    }
  }

  function loadJsQR() {
    if (typeof window.jsQR === 'function') {
      return Promise.resolve(window.jsQR)
    }

    return new Promise((resolve, reject) => {
      const existingScript = window.document.querySelector(`script[src="${JSQR_LOCAL_URL}"]`)
      if (existingScript) {
        existingScript.addEventListener('load', () => resolve(window.jsQR))
        existingScript.addEventListener('error', () =>
          reject(new Error('Gagal memuat pembaca QR alternatif dari server lokal.'))
        )
        return
      }

      const script = window.document.createElement('script')
      script.src = JSQR_LOCAL_URL
      script.async = true
      script.onload = () => {
        if (typeof window.jsQR === 'function') {
          resolve(window.jsQR)
        } else {
          reject(new Error('Library jsQR gagal diinisialisasi.'))
        }
      }
      script.onerror = () => {
        reject(new Error('Gagal memuat file pembaca QR lokal. Pastikan file jsQR.js tersedia.'))
      }
      window.document.head.appendChild(script)
    })
  }

  async function openImage(file) {
    if (typeof window.createImageBitmap === 'function') {
      const bitmap = await window.createImageBitmap(file)
      return { source: bitmap, cleanup: () => bitmap.close?.() }
    }

    const ImageConstructor = window.Image
    const urlApi = window.URL
    if (!ImageConstructor || !urlApi?.createObjectURL || !urlApi?.revokeObjectURL) {
      throw new Error('Browser tidak mendukung pembacaan gambar lokal. Gunakan browser modern atau masukkan token secara manual.')
    }

    const objectUrl = urlApi.createObjectURL(file)
    const image = new ImageConstructor()
    try {
      image.src = objectUrl
      if (typeof image.decode === 'function') await image.decode()
      else {
        await new Promise((resolve, reject) => {
          image.onload = resolve
          image.onerror = () => reject(new Error('File gambar tidak dapat dibuka.'))
        })
      }
      return {
        source: image,
        cleanup: () => {
          image.src = ''
          urlApi.revokeObjectURL(objectUrl)
        },
      }
    } catch (error) {
      urlApi.revokeObjectURL(objectUrl)
      throw error
    }
  }

  async function detectWithNativeAPI(source) {
    if (typeof window.BarcodeDetector !== 'function') return null

    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
      const codes = await detector.detect(source)
      if (!Array.isArray(codes) || codes.length === 0) return ''
      if (codes.length > 1) {
        throw new Error('Ditemukan lebih dari satu QR. Unggah gambar yang hanya memuat satu QR agar tidak salah memilih data.')
      }
      return String(codes[0]?.rawValue || '').trim()
    } catch (error) {
      // Lempar ulang jika error berasal dari validasi jumlah QR
      if (error instanceof Error && error.message.includes('lebih dari satu QR')) {
        throw error
      }
      // Jika API gagal diinisialisasi oleh OS, kembalikan null agar lanjut ke fallback jsQR
      return null
    }
  }

  async function detectWithJsQR(source, width, height) {
    const jsQR = await loadJsQR()

    // Hitung skala downscale jika gambar melebihi CANVAS_MAX_EDGE
    const maxDim = Math.max(width, height)
    const scale = maxDim > CANVAS_MAX_EDGE ? CANVAS_MAX_EDGE / maxDim : 1
    const targetWidth = Math.max(1, Math.round(width * scale))
    const targetHeight = Math.max(1, Math.round(height * scale))

    const canvas = window.document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) {
      throw new Error('Browser tidak dapat memproses kanvas gambar.')
    }

    // Latar putih untuk menjaga kontras jika gambar PNG/WebP memiliki latar transparan
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, targetWidth, targetHeight)
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight)

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight)
    const result = jsQR(imageData.data, targetWidth, targetHeight, {
      inversionAttempts: 'attemptBoth',
    })

    // Bebaskan memori canvas segera
    canvas.width = 0
    canvas.height = 0

    return result ? String(result.data || '').trim() : ''
  }

  async function decode(file) {
    if (!file || typeof file.size !== 'number' || typeof file.type !== 'string') {
      throw new Error('Pilih satu file gambar QR terlebih dahulu.')
    }
    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      throw new Error('Format gambar harus PNG, JPG/JPEG, WebP, atau AVIF.')
    }
    if (file.size <= 0) throw new Error('File gambar kosong atau tidak dapat dibaca.')
    if (file.size > MAX_FILE_BYTES) throw new Error('Ukuran gambar melebihi batas 10 MB.')

    let image
    try {
      image = await openImage(file)
      const { width, height } = imageDimensions(image.source)
      if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height)) {
        throw new Error('Dimensi gambar tidak valid atau file bukan gambar yang didukung.')
      }
      if (width > MAX_IMAGE_EDGE || height > MAX_IMAGE_EDGE || width * height > MAX_IMAGE_PIXELS) {
        throw new Error('Resolusi gambar terlalu besar. Gunakan gambar maksimal 8192 px per sisi dan 24 megapiksel.')
      }

      // 1. Coba gunakan native BarcodeDetector terlebih dahulu
      let value = await detectWithNativeAPI(image.source)

      // 2. Jika BarcodeDetector tidak didukung OS/browser (hasil null), gunakan fallback jsQR
      if (value === null) {
        value = await detectWithJsQR(image.source, width, height)
      }

      if (!value) {
        throw new Error('QR tidak ditemukan pada gambar. Pastikan QR terlihat utuh, fokus, dan tidak tertutup.')
      }
      if (value.length > MAX_QR_TEXT_LENGTH) {
        throw new Error('Isi QR terlalu panjang dan ditolak oleh validasi frontend.')
      }

      return value
    } catch (error) {
      if (error instanceof Error) throw error
      throw new Error('Gambar QR tidak dapat diproses. Coba gambar lain atau masukkan token secara manual.')
    } finally {
      image?.cleanup?.()
    }
  }

  // Reusable trigger: buttons reference the hidden file input by element ID.
  if (window.document?.addEventListener) {
    window.document.addEventListener('click', (event) => {
      const trigger = event.target?.closest?.('[data-qr-image-trigger]')
      if (!trigger) return
      const input = window.document.getElementById(trigger.dataset.qrImageTrigger)
      if (input) input.click()
    })
  }

  window.SiZisNurQRImage = Object.freeze({
    decode,
    limits: Object.freeze({
      maxFileBytes: MAX_FILE_BYTES,
      maxImageEdge: MAX_IMAGE_EDGE,
      maxImagePixels: MAX_IMAGE_PIXELS,
    }),
  })
})()
