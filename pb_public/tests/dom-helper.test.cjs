'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')

test('shared DOMTokenList mock tracks class mutations and forced toggles', () => {
  const classes = createClassList('workspace active')

  assert.equal(classes.contains('workspace'), true)
  assert.equal(classes.contains('missing'), false)

  classes.add('nav-open', 'dark')
  assert.equal(classes.contains('nav-open'), true)
  assert.equal(classes.length, 4)

  assert.equal(classes.toggle('nav-open'), false)
  assert.equal(classes.contains('nav-open'), false)
  assert.equal(classes.toggle('nav-open', true), true)
  assert.equal(classes.contains('nav-open'), true)
  assert.equal(classes.toggle('dark', false), false)
  assert.equal(classes.contains('dark'), false)

  classes.remove('workspace', 'active')
  assert.equal(classes.length, 1)
  assert.equal(classes.toString(), 'nav-open')
})
