'use strict'

/**
 * Small standards-shaped DOMTokenList used by the VM browser harnesses.
 * Keep behavior stateful so tests exercise the same add/remove/toggle contract
 * as the real browser instead of accepting every class operation as a no-op.
 */
function createClassList(initial = []) {
  const values = new Set(String(initial).split(/\s+/).filter(Boolean))
  return {
    add(...tokens) {
      for (const token of tokens) if (token) values.add(String(token))
    },
    remove(...tokens) {
      for (const token of tokens) values.delete(String(token))
    },
    contains(token) {
      return values.has(String(token))
    },
    toggle(token, force) {
      const key = String(token)
      const shouldAdd = force === undefined ? !values.has(key) : Boolean(force)
      if (shouldAdd) values.add(key)
      else values.delete(key)
      return shouldAdd
    },
    replace(oldToken, newToken) {
      if (!values.has(String(oldToken))) return false
      values.delete(String(oldToken))
      values.add(String(newToken))
      return true
    },
    item(index) {
      return Array.from(values)[index] ?? null
    },
    get length() {
      return values.size
    },
    toString() {
      return Array.from(values).join(' ')
    },
    [Symbol.iterator]() {
      return values[Symbol.iterator]()
    },
  }
}

module.exports = { createClassList }
