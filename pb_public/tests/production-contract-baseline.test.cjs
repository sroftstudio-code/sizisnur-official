const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const publicRoot = path.resolve(__dirname, '..')
const repositoryRoot = path.resolve(publicRoot, '..')
const read = (relativePath) => fs.readFileSync(path.join(repositoryRoot, relativePath), 'utf8')

const app = read('pb_public/js/app.js')
const revision = read('pb_public/js/revision-v5.js')

test('V5 tenant role vocabulary remains stable across bootstrap and active composition', () => {
  const expectedRoles = ['Admin', 'Muzakki', 'Operator', 'Amil', 'Bendahara', 'Relawan', 'Pengurus']
  const bootstrapMatch = app.match(/const ROLES=\[([^\]]+)\]/)
  const activeMatch = revision.match(/const roles = \[([^\]]+)\]/)

  assert.ok(bootstrapMatch, 'app.js must retain the bootstrap role list')
  assert.ok(activeMatch, 'revision-v5.js must retain the active V5 role list')

  const parseQuotedValues = (source) => [...source.matchAll(/'([^']+)'/g)].map((match) => match[1])
  assert.deepEqual(parseQuotedValues(bootstrapMatch[1]), expectedRoles)
  assert.deepEqual(parseQuotedValues(activeMatch[1]), expectedRoles)
  assert.match(app, /platformAdmins:\[\{[^\]]*role:'Admin SiZisNur'[^\]]*scope:'platform'/s)
})

test('browser database and session storage remain explicitly identified as schema V5', () => {
  assert.match(app, /const DBKEY='sizisnur_demo_database_v5'/)
  assert.match(app, /SESSIONKEY='sizisnur_demo_session_v5'/)
  assert.match(app, /version:5, seedRevision:3/)
  assert.match(app, /db=safeJSON\(localStorage\.getItem\(DBKEY\),null\)/)
  assert.match(app, /const persist=\(\)=>localStorage\.setItem\(DBKEY,JSON\.stringify\(db\)\)/)
})

test('active V5 page-access contract is present and remains distinct from platform scope', () => {
  const accessMatch = revision.match(/const pageAccess = \{([\s\S]*?)function canV5/)
  assert.ok(accessMatch, 'active V5 pageAccess map must exist')
  const access = accessMatch[1]

  assert.match(access, /dashboard: roles\.filter\(\(role\) => role !== 'Muzakki'\)/)
  assert.match(access, /transactions: \['Admin', 'Operator', 'Amil', 'Pengurus'\]/)
  assert.match(access, /deposits: \['Bendahara', 'Pengurus'\]/)
  assert.match(access, /corrections: \['Bendahara', 'Amil', 'Operator', 'Pengurus'\]/)
  assert.match(access, /distribution: \['Bendahara', 'Relawan'\]/)
  assert.match(revision, /window\.__SIZISNUR_ROLE_PAGE_ACCESS = Object\.freeze/)
  assert.match(revision, /if \(page === 'workbook' && currentTenantId\(\) !== 'TN-ANNUR'\) return false/)
})

test('Sprint 0 baseline documents and key V5 characterization suites are present', () => {
  for (const relativePath of [
    'docs/production/SPRINT_0_BASELINE.md',
    'docs/production/BUSINESS_INVARIANTS_V5.md',
    'docs/production/ROLE_PERMISSION_BASELINE.md',
    'docs/production/POCKETBASE_GAP_REGISTER.md',
  ]) {
    assert.ok(fs.existsSync(path.join(repositoryRoot, relativePath)), `${relativePath} must exist`)
  }

  for (const relativePath of [
    'pb_public/tests/transaction-calculator.test.cjs',
    'pb_public/tests/transaction-actor-scope.test.cjs',
    'pb_public/tests/correction-reconciliation.test.cjs',
    'pb_public/tests/ramadan-fund-policy.test.cjs',
    'pb_public/tests/workbook-rules.test.cjs',
  ]) {
    assert.ok(fs.existsSync(path.join(repositoryRoot, relativePath)), `${relativePath} must remain in the regression suite`)
  }
})
