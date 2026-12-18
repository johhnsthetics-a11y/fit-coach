import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import vm from 'node:vm'

const require = createRequire(import.meta.url)
const { transformSync } = createRequire(require.resolve('vite/package.json'))('esbuild')
const sourceUrl = new URL('../supabase/functions/apple-subscription-sync/index.ts', import.meta.url)
const { code } = transformSync(await readFile(sourceUrl, 'utf8'), {
  loader: 'ts', format: 'cjs', define: { 'import.meta.url': JSON.stringify(sourceUrl.href) },
})
const owner = 'ba7b4377-b2b4-4b4e-9182-67137a2bbcc0'
const otherOwner = 'f7d3c831-e32a-4d8f-aa8c-15f47d6d99a4'
const bundleId = 'br.com.coachfitpro.ios'
const productId = `${bundleId}.profissional.mensal`
const table = 'professional_apple_subscription_entitlements'
const now = Date.parse('2026-12-01T12:00:00Z')
const future = now + 3_600_000
const past = now - 3_600_000
const apple404 = () => Object.assign(new Error('Apple transaction not found'), { httpStatusCode: 404 })

function stored(id, overrides = {}) {
  return {
    original_transaction_id: id, owner_professional_id: owner, transaction_id: `9${id}`,
    product_id: productId, apple_environment: 'Production', status_code: 1,
    expires_at: new Date(future).toISOString(), grace_expires_at: null, revoked_at: null,
    last_verified_at: new Date(now).toISOString(), ...overrides,
  }
}

function signed(id, { status = 1, transaction = {}, renewal, invalidSignature = false } = {}) {
  return {
    status, originalTransactionId: id,
    signedTransactionInfo: JSON.stringify({
      originalTransactionId: id, transactionId: `9${id}`, productId, bundleId,
      appAccountToken: owner, environment: 'Production', expiresDate: future,
      signedDate: now, ...transaction, invalidSignature,
    }),
    ...(renewal ? { signedRenewalInfo: JSON.stringify({
      originalTransactionId: id, productId, environment: 'Production', ...renewal,
    }) } : {}),
  }
}

function statusResponse(rows, environment = 'Production', overrides = {}) {
  return { bundleId, appAppleId: 6827708756, environment, data: [{
    subscriptionGroupIdentifier: 'group', lastTransactions: rows,
  }], ...overrides }
}

// Execute the actual Edge handler; only external Auth, PostgREST, and Apple boundaries are mocked.
function runtime({ records = [], apple, saveError, loadError, rowCap = Infinity,
  authError = false, role = 'coach', env = {} } = {}) {
  const state = { records: structuredClone(records), calls: [], writes: [], verifiers: [], tokens: [] }
  let handler
  class Query {
    constructor(name) { this.name = name; this.filters = []; this.max = Infinity }
    select(columns, options) { this.columns = columns; this.options = options; return this }
    eq(key, value) { this.filters.push(row => row[key] === value); return this }
    in(key, values) { this.filters.push(row => values.includes(row[key])); return this }
    is(key, value) { this.filters.push(row => row[key] === value); return this }
    gt(key, value) { this.filters.push(row => row[key] > value); return this }
    order() { return this }
    limit(max) { this.max = max; return this }
    async maybeSingle() { assert.equal(this.name, 'users'); return { data: { role }, error: null } }
    async upsert(row, options) {
      assert.equal(this.name, table)
      assert.equal(options.onConflict, 'original_transaction_id')
      const error = typeof saveError === 'function' ? saveError(row) : saveError
      if (error) return { error }
      const index = state.records.findIndex(item => item.original_transaction_id === row.original_transaction_id)
      if (index >= 0 && state.records[index].owner_professional_id !== row.owner_professional_id) {
        return { error: { code: '42501', message: 'A transacao Apple esta vinculada a outra conta profissional.' } }
      }
      const persisted = structuredClone(row)
      if (index >= 0) state.records[index] = persisted
      else state.records.push(persisted)
      state.writes.push(persisted)
      return { error: null }
    }
    then(resolve, reject) {
      assert.equal(this.name, table)
      const rows = state.records.filter(row => this.filters.every(filter => filter(row)))
      return Promise.resolve({
        data: loadError ? null : rows.slice(0, Math.min(this.max, rowCap)),
        count: this.options?.count === 'exact' ? rows.length : null, error: loadError || null,
      }).then(resolve, reject)
    }
  }
  class AppleClient {
    constructor(key, keyId, issuer, bundle, environment) {
      assert.equal(bundle, bundleId)
      this.environment = environment
    }
    async getAllSubscriptionStatuses(id) {
      state.calls.push([id, this.environment])
      if (!apple) throw apple404()
      return apple(id, this.environment)
    }
  }
  class Verifier {
    constructor(roots, online, environment, bundle, appId) {
      state.verifiers.push({ roots: roots.length, online, environment, bundle, appId })
      this.environment = environment
    }
    async verifyAndDecodeTransaction(value) {
      const payload = JSON.parse(value)
      if (payload.invalidSignature) throw new Error('Invalid transaction signature')
      return payload
    }
    async verifyAndDecodeRenewalInfo(value) {
      const payload = JSON.parse(value)
      if (payload.invalidSignature || payload.environment !== this.environment) throw new Error('Invalid renewal signature/environment')
      return payload
    }
  }
  const environment = {
    SUPABASE_URL: 'https://local.test', FITCOACH_SERVICE_ROLE_KEY: 'service-key',
    APPLE_IAP_ISSUER_ID: 'issuer', APPLE_IAP_KEY_ID: 'key', APPLE_IAP_PRIVATE_KEY: 'private', ...env,
  }
  const mocks = {
    'npm:@apple/app-store-server-library@3.1.0': {
      AppStoreServerAPIClient: AppleClient, SignedDataVerifier: Verifier,
      Environment: { PRODUCTION: 'Production', SANDBOX: 'Sandbox' },
    },
    'npm:@supabase/supabase-js@2.57.4': { createClient: () => ({
      auth: { getUser: async token => {
        state.tokens.push(token)
        return { data: { user: authError ? null : { id: owner } }, error: authError }
      } },
      from: name => new Query(name),
    }) },
  }
  vm.runInNewContext(code, {
    require: name => mocks[name] || require(name), URL, Response,
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [now])) } static now() { return now } },
    console: { error() {} },
    Deno: { env: { get: key => environment[key] }, readFile: async () => new Uint8Array([1]), serve: fn => { handler = fn } },
  }, { filename: sourceUrl.pathname })
  return { state, async request(body = {}, authorization = 'Bearer user-token') {
    const response = await handler(new Request('https://local.test/apple-subscription-sync', {
      method: 'POST', headers: { authorization, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }))
    return { status: response.status, body: await response.json() }
  } }
}

function success(result, activeIds, reconciledIds) {
  assert.equal(result.status, 200)
  assert.equal(result.body.ok, true)
  assert.equal(result.body.active, activeIds.length > 0)
  assert.deepEqual(result.body.activeOriginalTransactionIds, activeIds)
  assert.deepEqual(result.body.reconciledOriginalTransactionIds, reconciledIds)
  assert.equal(result.body.checkedAt, new Date(now).toISOString())
}

function uncertain(result) {
  assert.ok(result.status >= 400, JSON.stringify(result))
  assert.notEqual(result.body.ok, true)
  assert.equal(result.body.active, undefined, 'uncertainty must not signal inactive access')
  assert.deepEqual(result.body.reconciledOriginalTransactionIds || [], [])
  assert.equal(typeof result.body.error, 'string')
}

for (const body of [{}, { originalTransactionId: '' }, { originalTransactionId: '   ' }]) {
  test(`empty native ID reconciles owned revoked and expired records: ${JSON.stringify(body)}`, async () => {
    const r = runtime({ records: [stored('101'), stored('102'), stored('999', { owner_professional_id: otherOwner })],
      apple: id => statusResponse([signed(id, id === '101'
        ? { status: 5, transaction: { revocationDate: past } }
        : { status: 2, transaction: { expiresDate: past } })]),
    })
    success(await r.request(body), [], ['101', '102'])
    assert.deepEqual(r.state.calls, [['101', 'Production'], ['102', 'Production']])
    assert.equal(r.state.records[0].revoked_at, new Date(past).toISOString())
    assert.equal(r.state.records[1].status_code, 2)
    assert.equal(r.state.records[2].status_code, 1)
  })
}

test('no owned records is a complete empty reconciliation, never another account lookup', async () => {
  const r = runtime({ records: [stored('999', { owner_professional_id: otherOwner })] })
  success(await r.request(), [], [])
  assert.deepEqual(r.state.calls, [])
  assert.deepEqual(r.state.writes, [])
})

test('aggregate refresh includes inactive stored rows and reports only verified active originals', async () => {
  const r = runtime({ records: [stored('101', { status_code: 2 }), stored('102')],
    apple: id => statusResponse([signed(id, id === '101' ? {} : { status: 5, transaction: { revocationDate: past } })]),
  })
  success(await r.request(), ['101'], ['101', '102'])
  assert.equal(r.state.records[0].status_code, 1)
})

test('fresh active cache cannot hide a new purchase or acknowledge a different original ID', async () => {
  const r = runtime({ records: [stored('101')], apple: id => statusResponse([signed(id)]) })
  success(await r.request({ originalTransactionId: '102' }), ['102'], ['102'])
  assert.deepEqual(r.state.calls, [['102', 'Production']])
  assert.equal(r.state.records.find(row => row.original_transaction_id === '102').owner_professional_id, owner)
})

test('single ID persists revocation even with fresh active cache and ignores another active original', async () => {
  const r = runtime({ records: [stored('101'), stored('102')], apple: () => statusResponse([
    signed('102'), signed('101', { status: 5, transaction: { revocationDate: past } }),
  ]) })
  success(await r.request({ originalTransactionId: '101' }), [], ['101'])
  assert.equal(r.state.records[0].status_code, 5)
  assert.deepEqual(r.state.writes.map(row => row.original_transaction_id), ['101'])
})

for (const [label, apple] of [
  ['404', () => { throw apple404() }],
  ['network', () => { throw new Error('offline') }],
  ['empty status', () => statusResponse([])],
  ['other original only', () => statusResponse([signed('102')])],
  ['other account', () => statusResponse([signed('101', { transaction: { appAccountToken: otherOwner } })])],
  ['missing account token', () => statusResponse([signed('101', { transaction: { appAccountToken: null } })])],
  ['invalid signature', () => statusResponse([signed('101', { invalidSignature: true })])],
  ['invalid renewal signature', () => statusResponse([signed('101', { renewal: { invalidSignature: true } })])],
  ['renewal original mismatch', () => statusResponse([signed('101', { renewal: { originalTransactionId: '102' } })])],
  ['renewal product mismatch', () => statusResponse([signed('101', { renewal: { productId: 'other' } })])],
  ['wrong bundle', () => statusResponse([signed('101', { transaction: { bundleId: 'other' } })])],
  ['wrong environment', () => statusResponse([signed('101', { transaction: { environment: 'Sandbox' } })])],
  ['wrong product', () => statusResponse([signed('101', { transaction: { productId: 'other' } })])],
  ['response bundle mismatch', () => statusResponse([signed('101')], 'Production', { bundleId: 'other' })],
  ['response app ID mismatch', () => statusResponse([signed('101')], 'Production', { appAppleId: 1 })],
  ['response environment mismatch', () => statusResponse([signed('101')], 'Sandbox')],
]) {
  test(`${label} is uncertain, never an inactive acknowledgement or cached success`, async () => {
    const initial = [stored('101')]
    const r = runtime({ records: initial, apple })
    uncertain(await r.request({ originalTransactionId: '101' }))
    assert.deepEqual(r.state.records, initial)
    assert.deepEqual(r.state.writes, [])
  })
}

test('aggregate lookup failure cannot return complete status or persist partial revocations', async () => {
  const initial = [stored('101'), stored('102')]
  const r = runtime({ records: initial, apple: id => {
    if (id === '102') throw apple404()
    return statusResponse([signed('101', { status: 5, transaction: { revocationDate: past } })])
  } })
  uncertain(await r.request())
  assert.deepEqual(r.state.records, initial)
  assert.deepEqual(r.state.calls, [['101', 'Production'], ['102', 'Production'], ['102', 'Sandbox']])
})

test('database write failure must not acknowledge a verified transaction', async () => {
  const r = runtime({ apple: () => statusResponse([signed('101')]), saveError: { message: 'database unavailable' } })
  uncertain(await r.request({ originalTransactionId: '101' }))
  assert.deepEqual(r.state.records, [])
})

test('existing DB ownership guard is preserved even if Apple token matches requester', async () => {
  const initial = [stored('101', { owner_professional_id: otherOwner })]
  const r = runtime({ records: initial, apple: () => statusResponse([signed('101')]) })
  uncertain(await r.request({ originalTransactionId: '101' }))
  assert.deepEqual(r.state.records, initial)
})

test('partial persistence failure does not acknowledge a complete aggregate', async () => {
  const r = runtime({ records: [stored('101'), stored('102')], apple: id => statusResponse([signed(id)]),
    saveError: row => row.original_transaction_id === '102' ? { message: 'write failed' } : null,
  })
  uncertain(await r.request())
})

test('owned discovery errors and server-side truncation cannot silently reconcile a subset', async () => {
  for (const options of [{ loadError: { message: 'read failed' } }, { rowCap: 1 }]) {
    const initial = [stored('101'), stored('102')]
    const r = runtime({ records: initial, apple: id => statusResponse([signed(id)]), ...options })
    uncertain(await r.request())
    assert.deepEqual(r.state.records, initial)
    assert.deepEqual(r.state.calls, [])
  }
})

test('owned discovery is bounded and rejects overflow before querying Apple', async () => {
  const r = runtime({ records: Array.from({ length: 101 }, (_, i) => stored(String(1000 + i))),
    apple: id => statusResponse([signed(id)]),
  })
  uncertain(await r.request())
  assert.deepEqual(r.state.calls, [])
  assert.deepEqual(r.state.writes, [])
})

for (const [label, options, active] of [
  ['active', {}, true],
  ['expired', { status: 2, transaction: { expiresDate: past } }, false],
  ['billing retry', { status: 3 }, false],
  ['grace', { status: 4, transaction: { expiresDate: past }, renewal: { gracePeriodExpiresDate: future } }, true],
  ['expired grace', { status: 4, renewal: { gracePeriodExpiresDate: past } }, false],
  ['revoked despite active status', { transaction: { revocationDate: past } }, false],
]) {
  test(`verified ${label} status is persisted and acknowledged with accurate active IDs`, async () => {
    const r = runtime({ apple: () => statusResponse([signed('101', options)]) })
    success(await r.request({ originalTransactionId: '101' }), active ? ['101'] : [], ['101'])
    assert.equal(r.state.records[0].last_verified_at, new Date(now).toISOString())
    assert.equal(r.state.records[0].status_code, options.status || 1)
    assert.deepEqual(r.state.verifiers, [{ roots: 2, online: true, environment: 'Production', bundle: bundleId, appId: 6827708756 }])
  })
}

test('newest signed row wins for the requested original ID', async () => {
  const r = runtime({ apple: () => statusResponse([
    signed('101', { status: 5, transaction: { signedDate: now, revocationDate: past } }),
    signed('101', { transaction: { signedDate: now - 1000 } }),
  ]) })
  success(await r.request({ originalTransactionId: '101' }), [], ['101'])
  assert.equal(r.state.records[0].status_code, 5)
})

for (const token of [owner.toUpperCase(), otherOwner, null]) {
  test(`sandbox preserves account binding and verifier configuration: ${token}`, async () => {
    const r = runtime({ apple: (id, environment) => {
      if (environment === 'Production') throw apple404()
      return statusResponse([signed(id, { transaction: { environment, appAccountToken: token } })], environment)
    } })
    const result = await r.request({ originalTransactionId: '101' })
    if (token === owner.toUpperCase()) {
      success(result, ['101'], ['101'])
      assert.equal(r.state.records[0].apple_environment, 'Sandbox')
    } else {
      uncertain(result)
      assert.deepEqual(r.state.writes, [])
    }
    assert.deepEqual(r.state.verifiers, [{ roots: 2, online: true, environment: 'Sandbox', bundle: bundleId, appId: undefined }])
  })
}

test('missing/invalid auth and nonprofessional accounts cannot reconcile stored records', async () => {
  for (const [options, authorization, status] of [[{}, '', 401], [{ authError: true }, 'Bearer bad', 401], [{ role: 'student' }, 'Bearer user-token', 403]]) {
    const r = runtime({ records: [stored('101')], ...options })
    assert.equal((await r.request({}, authorization)).status, status)
    assert.deepEqual(r.state.calls, [])
    assert.deepEqual(r.state.writes, [])
  }
})

test('malformed nonempty IDs fail instead of falling back to aggregate lookup', async () => {
  for (const originalTransactionId of ['bad', '1'.repeat(33), 123, {}, []]) {
    const r = runtime({ records: [stored('101')] })
    assert.equal((await r.request({ originalTransactionId })).status, 400)
    assert.deepEqual(r.state.calls, [])
  }
})
