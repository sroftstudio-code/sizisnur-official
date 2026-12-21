const { URL: NativeURL } = require('node:url')

/**
 * Mock the current browser print flow used by app.js and revision-v5.js.
 * The app opens Blob object URLs, while the thermal receipt writes directly
 * into a popup document. Both paths are captured in one ordered array.
 */
function createBrowserPrintMock() {
  const blobs = new Map()
  let nextBlobId = 0
  const printDocuments = []
  const popupCalls = []

  class MockBlob {
    constructor(parts = [], options = {}) {
      this.parts = parts
      this.type = options.type || ''
      this.text = parts.map((part) => String(part)).join('')
    }
  }

  class MockURL extends NativeURL {
    static createObjectURL(blob) {
      const url = `blob:https://demo.sizisnur.invalid/${++nextBlobId}`
      blobs.set(url, blob?.text ?? '')
      return url
    }

    static revokeObjectURL(url) {
      blobs.delete(url)
    }
  }

  function open(...args) {
    popupCalls.push(args)
    const isBlobDocument = typeof args[0] === 'string' && blobs.has(args[0])
    const initialHtml = isBlobDocument ? blobs.get(args[0]) : ''
    const document = {
      html: initialHtml,
      write(html) {
        this.html = html
        if (!isBlobDocument) printDocuments.push(html)
      },
      close() {},
    }
    if (isBlobDocument) printDocuments.push(initialHtml)

    return {
      document,
      focus() {},
      addEventListener(type, callback) {
        // The content is already captured; dispatch load synchronously to
        // exercise the production object-URL cleanup path deterministically.
        if (type === 'load') callback()
      },
    }
  }

  return { Blob: MockBlob, URL: MockURL, open, printDocuments, popupCalls }
}

module.exports = { createBrowserPrintMock }
