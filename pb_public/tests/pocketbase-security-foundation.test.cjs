'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const publicRoot = path.resolve(__dirname, '..')
const repositoryRoot = path.resolve(publicRoot, '..')
const read = (relativePath) => fs.readFileSync(path.join(repositoryRoot, relativePath), 'utf8')

function makeResponse() {
  const headers = {}
  return {
    headers,
    header() {
      return { set(name, value) { headers[name] = value } }
    },
  }
}

function makeRecord(id, fields, collectionName) {
  return {
    id,
    fields,
    getString(name) { return String(fields[name] ?? '') },
    isSuperuser() { return false },
    collection() { return { name: collectionName || 'users' } },
  }
}

function loadSecurityRoutes(app) {
  const routes = new Map()
  const context = {
    $app: app,
    $apis: {
      requireAuth(...collections) { return { type: 'requireAuth', collections } },
    },
    routerAdd(method, routePath, handler, middleware) {
      // Re-evaluate the handler without the hook file's lexical scope. This
      // catches accidental dependencies on file-level helper declarations.
      const isolatedHandler = vm.runInNewContext(`(${handler.toString()})`, context, {
        filename: `isolated-${method}-${routePath}`,
      })
      routes.set(`${method} ${routePath}`, { handler: isolatedHandler, middleware })
    },
  }
  vm.runInNewContext(read('pb_hooks/sizisnur_security.pb.js'), context, {
    filename: 'sizisnur_security.pb.js',
  })
  return routes
}


test('fresh PocketBase bootstrap creates a locked users Auth collection before legacy migrations', () => {
  const source = read('pb_migrations/1734999999_initial_users_auth_collection.js')
  let up
  let down
  class Collection {
    constructor(options) { Object.assign(this, options) }
  }
  const context = { Collection, migrate(upFn, downFn) { up = upFn; down = downFn } }
  vm.runInNewContext(source, context, { filename: 'initial_users_auth_collection.js' })

  const collections = new Map()
  const app = {
    findCollectionByNameOrId(name) {
      if (!collections.has(name)) throw new Error(`missing collection: ${name}`)
      return collections.get(name)
    },
    save(collection) { collections.set(collection.name, collection) },
  }

  up(app)
  const users = collections.get('users')
  assert.ok(users)
  assert.equal(users.type, 'auth')
  assert.equal(users.listRule, 'id = @request.auth.id')
  assert.equal(users.viewRule, 'id = @request.auth.id')
  assert.equal(users.createRule, null)
  assert.equal(users.updateRule, null)
  assert.equal(users.deleteRule, null)
  assert.equal(users.manageRule, null)
  assert.equal(users.passwordAuth.enabled, false)
  assert.equal(users.oauth2.enabled, false)

  down(app)
  assert.ok(collections.has('users'), 'rollback must not delete user identities')
})


test('users bootstrap preserves an existing Auth collection and refuses an incompatible base collection', () => {
  const source = read('pb_migrations/1734999999_initial_users_auth_collection.js')
  let up
  class Collection { constructor(options) { Object.assign(this, options) } }
  vm.runInNewContext(source, { Collection, migrate(upFn) { up = upFn } }, {
    filename: 'initial_users_auth_collection.js',
  })

  let saves = 0
  const existingAuth = { name: 'users', type: 'auth' }
  up({
    findCollectionByNameOrId() { return existingAuth },
    save() { saves += 1 },
  })
  assert.equal(saves, 0, 'existing Auth collection must be left untouched')

  assert.throws(() => up({
    findCollectionByNameOrId() { return { name: 'users', type: 'base' } },
    save() { saves += 1 },
  }), /not an Auth collection/)
  assert.equal(saves, 0)
})

test('tenant membership migration creates locked tenant, membership, and audit collections', () => {
  const source = read('pb_migrations/1797849000_sizisnur_security_foundation.js')
  let up
  let down

  class Field {
    constructor(options) { Object.assign(this, options) }
  }
  function makeFields(items = []) {
    const fields = [...items]
    fields.getByName = (name) => fields.find((field) => field.name === name) || null
    fields.add = (field) => fields.push(field)
    fields.removeByName = (name) => {
      const index = fields.findIndex((field) => field.name === name)
      if (index >= 0) fields.splice(index, 1)
    }
    return fields
  }
  class Collection {
    constructor(options) {
      Object.assign(this, options)
      this.fields = makeFields(options.fields || [])
      this.indexes = [...(options.indexes || [])]
    }
  }
  const context = {
    Collection,
    TextField: Field,
    SelectField: Field,
    RelationField: Field,
    DateField: Field,
    AutodateField: Field,
    JSONField: Field,
    migrate(upFn, downFn) { up = upFn; down = downFn },
  }
  vm.runInNewContext(source, context, { filename: 'sizisnur_security_foundation.js' })

  const saved = new Map()
  const deleted = []
  const saveSnapshots = []
  const app = {
    findCollectionByNameOrId(name) {
      if (name === 'users') return { id: 'users_collection_id', name: 'users' }
      if (saved.has(name)) return saved.get(name)
      throw new Error(`missing collection: ${name}`)
    },
    save(collection) {
      saveSnapshots.push({
        name: collection.name,
        fieldNames: collection.fields.map((field) => field.name),
        indexes: [...(collection.indexes || [])],
      })
      saved.set(collection.name, collection)
    },
    delete(collection) { deleted.push(collection.name); saved.delete(collection.name) },
  }

  assert.equal(typeof up, 'function')
  assert.equal(typeof down, 'function')
  up(app)

  assert.deepEqual([...saved.keys()].sort(), ['security_audit_events', 'tenant_memberships', 'tenants'])

  const tenants = saved.get('tenants')
  assert.equal(tenants.type, 'base')
  assert.equal(tenants.listRule, null)
  assert.equal(tenants.viewRule, null)
  assert.equal(tenants.createRule, null)
  assert.equal(tenants.updateRule, null)
  assert.equal(tenants.deleteRule, null)
  assert.ok(tenants.fields.some((field) => field.name === 'slug'))
  assert.ok(tenants.fields.every((field) => typeof field.type === 'string'))
  assert.ok(tenants.indexes.some((index) => index.includes('UNIQUE') && index.includes('slug')))
  const tenantsSaves = saveSnapshots.filter((snapshot) => snapshot.name === 'tenants')
  assert.equal(tenantsSaves[0].indexes.length, 0, 'tenant fields are saved before indexes')
  assert.equal(tenantsSaves.at(-1).indexes.length, 2)

  const memberships = saved.get('tenant_memberships')
  const roles = memberships.fields.find((field) => field.name === 'role')
  assert.deepEqual(JSON.parse(JSON.stringify(roles.values)), ['Admin', 'Pengurus', 'Operator', 'Amil', 'Bendahara', 'Relawan', 'Muzakki'])
  assert.equal(memberships.listRule, 'user = @request.auth.id && status = "active"')
  assert.equal(memberships.viewRule, 'user = @request.auth.id && status = "active"')
  assert.equal(memberships.createRule, null)
  assert.equal(memberships.updateRule, null)
  assert.equal(memberships.deleteRule, null)
  assert.equal(memberships.fields.find((field) => field.name === 'user').collectionId, 'users_collection_id')
  assert.ok(memberships.fields.every((field) => typeof field.type === 'string'))
  assert.ok(memberships.indexes.some((index) => index.includes('UNIQUE') && index.includes('"user", "tenant"')))
  const membershipsSaves = saveSnapshots.filter((snapshot) => snapshot.name === 'tenant_memberships')
  assert.equal(membershipsSaves[0].indexes.length, 0, 'membership fields are saved before indexes')
  assert.equal(membershipsSaves.at(-1).indexes.length, 3)

  const audit = saved.get('security_audit_events')
  assert.equal(audit.createRule, null)
  assert.equal(audit.updateRule, null)
  assert.equal(audit.deleteRule, null)
  assert.ok(audit.fields.some((field) => field.name === 'metadata'))
  assert.ok(audit.fields.every((field) => typeof field.type === 'string'))
  const auditSaves = saveSnapshots.filter((snapshot) => snapshot.name === 'security_audit_events')
  assert.equal(auditSaves[0].indexes.length, 0, 'audit fields are saved before indexes')
  assert.equal(auditSaves.at(-1).indexes.length, 2)

  down(app)
  assert.deepEqual(deleted, ['security_audit_events', 'tenant_memberships', 'tenants'])
})


test('WhatsApp migration persists plain field schemas before applying indexes', () => {
  const source = read('pb_migrations/1735000000_init_wa_auth.js')
  let up
  let down

  function makeFields(items = []) {
    const fields = [...items]
    fields.getByName = (name) => fields.find((field) => field.name === name) || null
    fields.add = (field) => fields.push(field)
    fields.removeByName = (name) => {
      const index = fields.findIndex((field) => field.name === name)
      if (index >= 0) fields.splice(index, 1)
    }
    return fields
  }
  class Field {
    constructor(options) { Object.assign(this, options) }
  }
  class Collection {
    constructor(options) {
      Object.assign(this, options)
      this.fields = makeFields(options.fields || [])
      this.indexes = [...(options.indexes || [])]
    }
  }

  vm.runInNewContext(source, {
    Collection,
    TextField: Field,
    SelectField: Field,
    BoolField: Field,
    NumberField: Field,
    DateField: Field,
    URLField: Field,
    AutodateField: Field,
    migrate(upFn, downFn) { up = upFn; down = downFn },
  }, { filename: 'init_wa_auth.js' })

  const users = {
    id: 'users-collection',
    name: 'users',
    indexes: [],
    fields: makeFields([]),
  }
  const saved = new Map([['users', users]])
  const saveSnapshots = []
  const app = {
    findCollectionByNameOrId(name) {
      if (!saved.has(name)) throw new Error(`missing collection: ${name}`)
      return saved.get(name)
    },
    save(collection) {
      saveSnapshots.push({
        name: collection.name,
        fieldNames: collection.fields.map((field) => field.name),
        indexes: [...(collection.indexes || [])],
      })
      saved.set(collection.name, collection)
    },
    delete(collection) { saved.delete(collection.name) },
  }

  up(app)

  for (const [name, requiredFields] of [
    ['wa_tokens', ['flowId', 'purpose', 'phone', 'token', 'used', 'attempts', 'expires_at', 'verified_at', 'created']],
    ['wa_outbox', ['phone', 'category', 'message', 'media_url', 'status', 'scheduled_at', 'sent_at', 'error_log', 'created', 'updated']],
    ['mustahik_verifications', ['mustahik_id', 'tenant_id', 'phone', 'admin_pin', 'url_token', 'step', 'expires_at', 'created', 'updated']],
    ['ramadhan_campaigns', ['hijri_year', 'triggered_by', 'total_queued', 'created']],
  ]) {
    const collection = saved.get(name)
    assert.ok(collection, `${name} should be created`)
    const fields = collection.fields.map((field) => field.name)
    for (const fieldName of requiredFields) assert.ok(fields.includes(fieldName), `${name}.${fieldName} should exist`)
    assert.ok(collection.indexes.length > 0, `${name} indexes should be applied`)
    assert.ok(collection.fields.every((field) => typeof field.type === 'string'), `${name} uses plain schema field objects`)
  }

  const firstWaSave = saveSnapshots.find((snapshot) => snapshot.name === 'wa_tokens')
  const lastWaSave = saveSnapshots.filter((snapshot) => snapshot.name === 'wa_tokens').at(-1)
  assert.ok(firstWaSave.fieldNames.includes('token'))
  assert.equal(firstWaSave.indexes.length, 0, 'fields are persisted before SQL indexes')
  assert.equal(lastWaSave.indexes.length, 2, 'expected indexes are added after schema persistence')

  assert.ok(users.fields.getByName('phone'), 'Auth users phone field is added')
  assert.ok(users.fields.getByName('role'), 'Auth users role field is added')
  assert.ok(users.indexes.some((index) => index.includes('idx_users_phone_unique')))

  down(app)
  assert.ok(saved.has('users'), 'rollback must preserve the Auth users collection')
  assert.ok(!saved.has('wa_tokens'))
})

test('context routes are protected by PocketBase users authentication middleware', () => {
  const app = {
    findRecordsByFilter() { return [] },
    findFirstRecordByFilter() { throw new Error('not found') },
    findRecordById() { throw new Error('not found') },
  }
  const routes = loadSecurityRoutes(app)
  const contextRoute = routes.get('GET /api/sizisnur/v1/context')
  const membershipRoute = routes.get('GET /api/sizisnur/v1/tenants/{tenantId}/membership')

  assert.ok(contextRoute)
  assert.ok(membershipRoute)
  assert.deepEqual(contextRoute.middleware, { type: 'requireAuth', collections: ['users'] })
  assert.deepEqual(membershipRoute.middleware, { type: 'requireAuth', collections: ['users'] })
})

test('context endpoint returns only active memberships and safe tenant fields', () => {
  const user = makeRecord('user-1', { callName: 'not-returned' })
  const tenantA = makeRecord('tenant-a', { slug: 'annur', name: 'Masjid An-Nur', status: 'active' }, 'tenants')
  const tenantB = makeRecord('tenant-b', { slug: 'inactive', name: 'Inactive Tenant', status: 'suspended' }, 'tenants')
  const records = [
    makeRecord('membership-active', { tenant: 'tenant-a', role: 'Amil', status: 'active' }, 'tenant_memberships'),
    makeRecord('membership-invalid-role', { tenant: 'tenant-a', role: 'SuperAdmin', status: 'active' }, 'tenant_memberships'),
    makeRecord('membership-suspended-tenant', { tenant: 'tenant-b', role: 'Admin', status: 'active' }, 'tenant_memberships'),
    makeRecord('membership-invited', { tenant: 'tenant-a', role: 'Operator', status: 'invited' }, 'tenant_memberships'),
  ]
  const calls = []
  const app = {
    findRecordsByFilter(...args) { calls.push(args); return records },
    findRecordById(collection, id) {
      assert.equal(collection, 'tenants')
      if (id === 'tenant-a') return tenantA
      if (id === 'tenant-b') return tenantB
      throw new Error('not found')
    },
  }
  const routes = loadSecurityRoutes(app)
  const route = routes.get('GET /api/sizisnur/v1/context').handler
  const response = makeResponse()
  let payload
  const result = route({
    auth: user,
    response,
    json(status, body) { payload = body; return { status, body } },
  })

  assert.equal(result.status, 200)
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][5])), { userId: 'user-1' })
  assert.equal(calls[0][3], 101)
  assert.deepEqual(JSON.parse(JSON.stringify(payload)), {
    user: { id: 'user-1' },
    memberships: [{
      membershipId: 'membership-active',
      tenant: { id: 'tenant-a', slug: 'annur', name: 'Masjid An-Nur' },
      role: 'Amil',
      status: 'active',
    }],
    truncated: false,
  })
  assert.equal(response.headers['Cache-Control'], 'no-store, private')
  assert.equal(response.headers.Vary, 'Authorization')
})

test('context endpoint rejects guest, superuser, and non-users auth records', () => {
  const app = {
    findRecordsByFilter() { throw new Error('must not query for unauthorized auth') },
  }
  const route = loadSecurityRoutes(app).get('GET /api/sizisnur/v1/context').handler
  const cases = [
    null,
    { isSuperuser() { return true }, collection() { return { name: '_superusers' } } },
    { isSuperuser() { return false }, collection() { return { name: 'other_auth' } } },
  ]

  for (const auth of cases) {
    let status
    route({
      auth,
      response: makeResponse(),
      json(code) { status = code; return code },
    })
    assert.equal(status, 401)
  }
})

test('tenant membership endpoint derives role from the authenticated user membership, not request data', () => {
  const user = makeRecord('user-2', {})
  const tenant = makeRecord('tenant-z', { slug: 'zakat-center', name: 'Zakat Center', status: 'active' }, 'tenants')
  const membership = makeRecord('membership-z', { tenant: 'tenant-z', role: 'Bendahara', status: 'active' }, 'tenant_memberships')
  let lookup
  const app = {
    findFirstRecordByFilter(...args) { lookup = args; return membership },
    findRecordById(collection, id) { assert.equal(collection, 'tenants'); assert.equal(id, 'tenant-z'); return tenant },
  }
  const route = loadSecurityRoutes(app).get('GET /api/sizisnur/v1/tenants/{tenantId}/membership').handler
  let payload
  const result = route({
    auth: user,
    request: { pathValue(name) { assert.equal(name, 'tenantId'); return 'tenant-z' } },
    response: makeResponse(),
    json(status, body) { payload = body; return { status, body } },
  })

  assert.equal(result.status, 200)
  assert.equal(lookup[1], 'user = {:userId} && tenant = {:tenantId} && status = "active"')
  assert.deepEqual(JSON.parse(JSON.stringify(lookup[2])), { userId: 'user-2', tenantId: 'tenant-z' })
  assert.equal(payload.membership.role, 'Bendahara')
  assert.equal(payload.membership.tenant.id, 'tenant-z')
})

test('tenant membership endpoint does not reveal inactive or unowned tenants', () => {
  const user = makeRecord('user-3', {})
  const route = loadSecurityRoutes({
    findFirstRecordByFilter() { throw new Error('not found') },
  }).get('GET /api/sizisnur/v1/tenants/{tenantId}/membership').handler
  let status
  route({
    auth: user,
    request: { pathValue() { return 'tenant-foreign' } },
    response: makeResponse(),
    json(code) { status = code; return code },
  })
  assert.equal(status, 404)
})


test('PocketBase adapter remains disconnected from the current V5 runtime until cutover', () => {
  const html = read('pb_public/index.html')
  assert.doesNotMatch(html, /pb-client\.js|vendor\/pocketbase\.umd\.js/)
})

test('PocketBase browser adapter is lazy, authenticated, and tenant-id validated', async () => {
  const source = read('pb_public/js/pb-client.js')
  const calls = []
  class FakePocketBase {
    constructor(url) { this.url = url; this.autoCancelled = null; this.authStore = { isValid: true } }
    autoCancellation(value) { this.autoCancelled = value }
    send(url, options) { calls.push({ url, options }); return Promise.resolve({ ok: true }) }
    collection(name) { return { authWithOAuth2: ({ provider }) => Promise.resolve({ name, provider }) } }
  }
  const window = { PocketBase: FakePocketBase, location: { origin: 'https://sizisnur.test' } }
  vm.runInNewContext(source, { window }, { filename: 'pb-client.js' })

  const adapter = window.SIZISNUR_PB
  assert.ok(adapter)
  assert.deepEqual(await adapter.getAccessContext(), { ok: true })
  assert.deepEqual(await adapter.getTenantMembership('tenant 1'), { ok: true })
  assert.equal(calls[0].url, '/api/sizisnur/v1/context')
  assert.equal(calls[1].url, '/api/sizisnur/v1/tenants/tenant%201/membership')
  assert.equal(calls[0].options.method, 'GET')

  await assert.rejects(() => adapter.getTenantMembership(''), /tenantId tidak valid/)
  await assert.rejects(() => adapter.loginWithOAuth('untrusted-provider'), /Provider OAuth tidak didukung/)
})
