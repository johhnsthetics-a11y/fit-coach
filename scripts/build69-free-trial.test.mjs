import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { buildIosSubscriptionCards } from '../src/iosProductPresentation.js'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const swift = read('plugins/coachfit-storekit/ios/Sources/CoachFitStoreKit/CoachFitStoreKitPlugin.swift')
const panel = read('src/NativeIosSubscriptionPanel.jsx')
const css = read('src/nativeIosSubscriptionCss.css'.replace('Css.css', '.css'))
const locale = { locale: 'pt-BR' }
const PLAN = {
  mensal: { amount: '49.90', unit: 'month', count: 1 },
  semestral: { amount: '239.90', unit: 'month', count: 6 },
  anual: { amount: '359.00', unit: 'year', count: 1 },
}
const product = (planId, overrides = {}) => ({
  id: `br.com.coachfitpro.ios.profissional.${planId}`, planId,
  displayPrice: `R$ ${PLAN[planId].amount}`, priceAmount: PLAN[planId].amount, currencyCode: 'BRL', storefrontCountryCode: 'BRA',
  subscriptionGroupId: 'group', subscriptionPeriodValue: 1, subscriptionPeriodUnit: PLAN[planId].unit,
  subscriptionPeriodCount: PLAN[planId].count,
  introductoryOfferAvailable: true, introductoryOfferEligible: true,
  introductoryDisplayPrice: 'R$ 0,00', introductoryPriceAmount: '0', introductoryPaymentMode: 'freeTrial',
  introductoryPeriodValue: 7, introductoryPeriodUnit: 'day', introductoryPeriodCount: 1,
  ...overrides,
})
const all = (overrides) => buildIosSubscriptionCards(Object.keys(PLAN).map((planId) => product(planId, overrides)), locale)

test('build 69: a App Store identifica a oferta com nomes fixos, não com String(describing:)', () => {
  assert.match(swift, /private static func paymentModeName\(_ mode: Product\.SubscriptionOffer\.PaymentMode\)/)
  assert.match(swift, /if mode == \.freeTrial \{ return "freeTrial" \}/)
  assert.match(swift, /private static func periodUnitName\(_ unit: Product\.SubscriptionPeriod\.Unit\)/)
  assert.match(swift, /case \.week: return "week"/)
  assert.match(swift, /value\["introductoryPaymentMode"\] = Self\.paymentModeName\(offer\.paymentMode\)/)
  assert.match(swift, /value\["introductoryPeriodUnit"\] = Self\.periodUnitName\(offer\.period\.unit\)/)
  assert.doesNotMatch(swift, /String\(describing: offer\./)
})

test('build 69: elegibilidade não cancela a compra (pode mudar entre a prévia e o checkout)', () => {
  const start = swift.indexOf('private func purchaseTermsChanged(')
  const body = swift.slice(start, swift.indexOf('\n    }', swift.indexOf('return false', start)))
  assert.match(body, /let booleanFields = \["introductoryOfferAvailable"\]/)
  assert.doesNotMatch(body, /"introductoryOfferEligible"/)
})

test('build 69: oferta gratuita sem elegibilidade confirmada não bloqueia nenhum ciclo', () => {
  for (const eligibility of [true, false, undefined]) {
    const cards = all({ introductoryOfferEligible: eligibility })
    assert.ok(cards.every((card) => card.purchaseAvailable), `elegibilidade ${eligibility}`)
    assert.ok(cards.every((card) => card.freeTrialOffer))
  }
})

test('build 69: teste já utilizado explica o motivo no painel, sem selo enganoso', () => {
  const cards = all({ introductoryOfferEligible: false })
  assert.ok(cards.every((card) => card.trialBadge === ''))
  assert.ok(cards.every((card) => /teste gratuito de 7 dias já foi utilizado nesta conta Apple/.test(card.trialUsedNote)))
  const ineligible = all({ introductoryOfferEligible: false, displayPrice: '$8.90', priceAmount: '8.90', currencyCode: 'USD', storefrontCountryCode: 'USA' })
  assert.ok(ineligible.every((card) => card.trialUsedNote && card.trialBadge === ''))
})

test('build 69: sem teste, não há aviso de "já utilizado"', () => {
  assert.ok(all().every((card) => card.trialUsedNote === ''))
  assert.ok(all({ introductoryOfferAvailable: false }).every((card) => card.trialUsedNote === ''))
})

test('build 69: diagnóstico mostra o que a App Store devolveu em cada plano', () => {
  const [mensal, , anual] = all()
  assert.match(mensal.introDiagnostic, /^Mensal: freeTrial · 7 dias ×1 · valor 0 BRL · elegível: eligible$/)
  assert.match(anual.introDiagnostic, /^Anual: freeTrial/)
  const missing = all({ introductoryOfferAvailable: false })
  assert.match(missing[0].introDiagnostic, /^Mensal: sem oferta retornada pela App Store · BRL · BRA$/)
  assert.ok(buildIosSubscriptionCards([], locale).every((card) => /não carregado/.test(card.introDiagnostic)))
})

test('build 69: painel exibe aviso e detalhes técnicos com responsividade', () => {
  assert.match(panel, /\{selectedPlan\?\.trialUsedNote && <p className="subscription-small-print">\{selectedPlan\.trialUsedNote\}<\/p>\}/)
  assert.match(panel, /<details className="subscription-technical-details">/)
  assert.match(panel, /<summary>Detalhes técnicos da oferta<\/summary>/)
  assert.match(css, /\.subscription-technical-details \{/)
  assert.match(css, /overflow-wrap: anywhere; \}/)
})

test('build 69: textos legados removidos não voltam', () => {
  const presentation = read('src/iosProductPresentation.js')
  assert.doesNotMatch(presentation, /preço consultado na app store/i)
  assert.doesNotMatch(panel, /preço consultado na app store/i)
})
