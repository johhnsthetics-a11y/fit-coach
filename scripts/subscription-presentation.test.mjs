import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { getConfirmedWebCycle, getVerifiedIosSubscription, getSafeSubscriptionCheckoutUrl, formatSubscriptionDate, getWebSubscriptionSummary } from '../src/subscriptionPresentation.js'

const accountId = '11111111-1111-4111-8111-111111111111'
const products = Object.fromEntries(['mensal','semestral','anual'].map(p => [p, `br.com.coachfitpro.ios.profissional.${p}`]))
const now = Date.parse('2026-11-02T15:00:00Z')
const transaction = (plan = 'mensal', overrides = {}) => ({
  active: true, revoked: false, accountId, productId: products[plan],
  purchaseDate: '2026-11-01T15:00:00Z', expirationDate: '2026-12-01T15:00:00Z', ...overrides,
})

const webSubscription = (provider, overrides = {}) => ({
  provider, status: 'active',
  currentPeriodStartedAt: '2026-11-01T15:00:00Z',
  currentPeriodEndsAt: '2026-12-01T15:00:00Z',
  paidAt: null, ...overrides,
})

for (const provider of ['apple_review', 'qa_fixture', 'manual_grant', 'courtesy', 'courtesy_grant']) {
  for (const expired of [false, true]) {
    test(`${provider} ${expired ? 'expired' : 'active'} access is presented as granted, not purchased`, () => {
      const result = getWebSubscriptionSummary(webSubscription(provider), {
        now: expired ? Date.parse('2026-12-01T15:00:00Z') : now,
      })
      assert.equal(result.accessGranted, true)
      assert.equal(result.active, !expired)
      assert.equal(result.status, expired ? 'Período encerrado' : 'Ativa')
      assert.equal(result.title, 'Conta com acesso concedido')
      assert.equal(result.cycle, 'Sem renovação automática')
      assert.equal(result.provider, 'Coach Fit Pro')
      assert.equal(result.expiresAt, '2026-12-01T15:00:00.000Z')
      assert.equal(result.startedAt, '2026-11-01T15:00:00.000Z')
      assert.equal(result.paidAt, '')
      assert.equal(result.planId, expired ? '' : 'mensal')
      assert.match(result.note, /acesso.*concedido anteriormente/i)
      assert.match(result.note, /não.*compra.*App Store/i)
      assert.match(result.note, /não.*compra.*durante.*validade/i)
    })
  }
}

test('Grant classification never activates canceled, pending or invalid-expiry access', () => {
  for (const overrides of [
    { status: 'cancelled' }, { status: 'pending' }, { currentPeriodEndsAt: 'invalid' },
  ]) {
    const result = getWebSubscriptionSummary(webSubscription('manual_grant', overrides), { now })
    assert.equal(result.accessGranted, true)
    assert.equal(result.active, false)
  }
  const result = getWebSubscriptionSummary(webSubscription('courtesy', { currentPeriodEndsAt: null }), { now })
  assert.equal(result.active, true)
  assert.equal(result.expiresAt, '')
})

for (const [provider, label] of [
  ['cartpanda', 'Checkout web'], ['apple', 'App Store'], ['appstore', 'App Store'],
  ['app_store', 'App Store'], ['storekit', 'App Store'],
  ['unknown_paid', 'Conta Coach Fit Pro'], ['manual', 'Conta Coach Fit Pro'],
  ['manual_admin', 'Conta Coach Fit Pro'], ['apple_review_paid', 'Conta Coach Fit Pro'],
  ['courtesy_checkout', 'Conta Coach Fit Pro'], ['', 'Conta Coach Fit Pro'],
]) {
  test(`${provider || 'missing'} provider retains its existing subscription presentation`, () => {
    for (const expired of [false, true]) {
      const result = getWebSubscriptionSummary(webSubscription(provider, { paidAt: '2026-11-01T15:00:00Z' }), {
        now: expired ? Date.parse('2026-12-01T15:00:00Z') : now,
      })
      assert.deepEqual(result, {
        accessGranted: false, active: !expired,
        status: expired ? 'Período encerrado' : 'Ativa',
        title: expired ? 'Escolha seu plano' : 'Plano Mensal',
        planId: expired ? '' : 'mensal', cycle: '1 mês', provider: label,
        expiresAt: '2026-12-01T15:00:00.000Z',
        startedAt: '2026-11-01T15:00:00.000Z', paidAt: '2026-11-01T15:00:00.000Z',
        note: 'Ciclo identificado pelo período de acesso confirmado no pagamento.',
      })
    }
  })
}

test('Unknown provider without payment details is not assumed to be granted access', () => {
  const result = getWebSubscriptionSummary({ provider: 'unknown', status: 'active' }, { now })
  assert.equal(result.accessGranted, false)
  assert.equal(result.active, true)
  assert.equal(result.title, 'Assinatura profissional ativa')
  assert.equal(result.cycle, 'Ciclo não informado')
})

test('Affiliate fallback is marked granted without changing its existing access or copy', () => {
  for (const subscription of [null, webSubscription('cartpanda', { status: 'cancelled' })]) {
    assert.deepEqual(getWebSubscriptionSummary(subscription, { affiliate: true, now }), {
      accessGranted: true, active: true, status: 'Acesso profissional', title: 'Conta com acesso liberado',
      cycle: 'Sem ciclo de cobrança informado', provider: 'Programa profissional', expiresAt: '', planId: '',
      note: 'Este acesso não representa uma assinatura paga pela App Store.',
    })
  }
  const paid = getWebSubscriptionSummary(webSubscription('cartpanda'), { affiliate: true, now })
  assert.equal(paid.accessGranted, false)
  assert.equal(paid.title, 'Plano Mensal')
  assert.equal(paid.provider, 'Checkout web')
})

for (const plan of ['mensal','semestral','anual']) {
  test(`iOS displays the exact ${plan} plan from a verified Apple transaction`, () => {
    const result = getVerifiedIosSubscription([transaction(plan)], accountId, products, now)
    assert.equal(result.planId, plan)
    assert.equal(result.provider, 'App Store')
    assert.ok(result.expiresAt)
  })
}

test('Other account, revoked, expired and missing expiry are never shown as a paid Apple plan', () => {
  for (const overrides of [
    { accountId: '22222222-2222-4222-8222-222222222222' },
    { revoked: true }, { active: false }, { expirationDate: '' },
    { expirationDate: '2026-10-01T00:00:00Z' }, { expirationDate: 'bad' },
    { productId: 'other' },
  ]) assert.equal(getVerifiedIosSubscription([transaction('mensal', overrides)], accountId, products, now), null)
})

test('Most recent verified subscription wins when several entitlements exist', () => {
  const chosen = getVerifiedIosSubscription([
    transaction('anual', { purchaseDate: '2026-10-01T15:00:00Z' }),
    transaction('semestral'),
  ], accountId, products, now)
  assert.equal(chosen.planId, 'semestral')
})

test('Only safe HTTPS checkout links without embedded credentials pass', () => {
  assert.equal(getSafeSubscriptionCheckoutUrl('https://example.org/pay'), 'https://example.org/pay')
  for (const value of ['javascript:alert(1)', 'http://example.org', 'https://user:pass@example.org', '']) {
    assert.equal(getSafeSubscriptionCheckoutUrl(value), '')
  }
})

test('Web plan cannot be inferred from a local card selection or missing paid period', () => {
  assert.equal(getConfirmedWebCycle({ status: 'active', planId: 'anual' }), '')
  assert.equal(getConfirmedWebCycle({ currentPeriodStartedAt: '2026-01-01T00:00:00Z', currentPeriodEndsAt: '2026-07-01T00:00:00Z' }), 'semestral')
  assert.equal(getConfirmedWebCycle({ currentPeriodStartedAt: '2026-01-01T00:00:00Z', currentPeriodEndsAt: '2027-01-01T00:00:00Z' }), 'anual')
})

test('Never invent a billing date when the provider did not supply one', () => {
  assert.equal(formatSubscriptionDate(''), 'Não informado pelo provedor')
})

test('New Minha Assinatura screens are present, and Apple purchase flow is still direct', () => {
  const panel = fs.readFileSync(new URL('../src/NativeIosSubscriptionPanel.jsx', import.meta.url), 'utf8')
  const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const web = fs.readFileSync(new URL('../src/WebSubscriptionPanel.jsx', import.meta.url), 'utf8')
  for (const label of ['Minha assinatura', 'Ciclo contratado', 'Acesso válido até', 'Gerenciar na Apple', 'Restaurar compras', 'Resumo do plano']) {
    assert.ok(panel.includes(label), label)
  }
  assert.match(panel, /await purchaseIosPlan\(plan\.planId, accountId, currentDisplayedProduct\)/)
  assert.doesNotMatch(panel.slice(panel.indexOf('async function purchase(plan)'), panel.indexOf('async function restore()')), /await loadIosProducts\(\)/)
  assert.match(app, /onNativeEntitlementChange=\{handleVerifiedIosSubscription\}/)
  assert.match(web, /Escolha seu ciclo/)
  assert.match(web, /getWebSubscriptionSummary/)
})
