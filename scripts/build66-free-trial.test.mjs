import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { buildIosSubscriptionCards } from '../src/iosProductPresentation.js'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const locale = { locale: 'pt-BR' }
const priceText = value => String(value || '').replace(/[\u00a0\u202f]/g, ' ')
const PLAN = {
  mensal: { id: 'br.com.coachfitpro.ios.profissional.mensal', amount: '49.90' },
  semestral: { id: 'br.com.coachfitpro.ios.profissional.semestral', amount: '239.90' },
  anual: { id: 'br.com.coachfitpro.ios.profissional.anual', amount: '359.00' },
}
const product = (planId, overrides = {}) => ({
  id: PLAN[planId].id, planId,
  displayPrice: `R$ ${PLAN[planId].amount}`, priceAmount: PLAN[planId].amount, currencyCode: 'BRL', storefrontCountryCode: 'BRA',
  subscriptionGroupId: 'group', subscriptionPeriodValue: 1,
  subscriptionPeriodUnit: { mensal: 'month', semestral: 'month', anual: 'year' }[planId],
  subscriptionPeriodCount: { mensal: 1, semestral: 6, anual: 1 }[planId],
  introductoryOfferAvailable: true, introductoryOfferEligible: true,
  introductoryDisplayPrice: 'R$ 0,00', introductoryPriceAmount: '0',
  introductoryPaymentMode: 'freeTrial',
  introductoryPeriodValue: 7, introductoryPeriodUnit: 'day', introductoryPeriodCount: 1,
  ...overrides,
})
const all = (overrides) => buildIosSubscriptionCards(Object.keys(PLAN).map((planId) => product(planId, overrides)), locale)

test('7 dias grátis aparece nos três planos quando a App Store confirma o teste', () => {
  const cards = all()
  assert.deepEqual(cards.map((card) => card.freeTrialOffer), [true, true, true])
  assert.deepEqual(cards.map((card) => card.trialBadge), ['7 dias grátis', '7 dias grátis', '7 dias grátis'])
  assert.deepEqual(cards.map((card) => priceText(card.displayPrice)), ['R$ 0,00', 'R$ 0,00', 'R$ 0,00'])
  assert.match(priceText(cards[0].summaryTerms), /^Teste gratuito por 7 dias\. Depois, R\$ 49,90\/mês\.$/)
  assert.match(priceText(cards[1].summaryTerms), /^Teste gratuito por 7 dias\. Depois, R\$ 239,90\/6 meses\.$/)
  assert.match(priceText(cards[2].summaryTerms), /^Teste gratuito por 7 dias\. Depois, R\$ 359,00\/ano\.$/)
  assert.ok(cards.every((card) => card.purchaseAvailable))
})

test('teste com elegibilidade desconhecida mostra o selo e não bloqueia a compra em nenhum plano', () => {
  const cards = all({ introductoryOfferEligible: undefined })
  assert.ok(cards.every((card) => card.freeTrialOffer && card.trialBadge === '7 dias grátis'))
  assert.ok(cards.every((card) => card.purchaseAvailable && card.purchaseBlockReason === ''))
  assert.ok(cards.every((card) => priceText(card.displayPrice) !== 'R$ 0,00'))
  assert.ok(cards.every((card) => /confirme o valor final e as condições na App Store/i.test(card.introEligibilityNotice)))
})

test('Apple ID que já usou o teste não vê o selo e recebe o aviso certo', () => {
  const cards = all({ introductoryOfferEligible: false })
  assert.ok(cards.every((card) => card.trialBadge === '' && card.freeTrialOffer))
  // Build 69: the ineligible free-trial case uses one clear note, without a duplicate notice.
  assert.ok(cards.every((card) => /já foi utilizado nesta conta Apple/.test(card.trialUsedNote) && card.introEligibilityNotice === ''))
  assert.ok(cards.every((card) => card.purchaseAvailable))
})

test('sem oferta configurada nenhum selo aparece (nunca inventa teste gratuito)', () => {
  const cards = all({ introductoryOfferAvailable: false, introductoryOfferEligible: false, introductoryPriceAmount: '', introductoryPaymentMode: '' })
  assert.ok(cards.every((card) => !card.freeTrialOffer && card.trialBadge === ''))
  assert.deepEqual(cards.map((card) => priceText(card.headlinePrice)), ['R$ 49,90', 'R$ 239,90', 'R$ 359,00'])
})

test('oferta paga semestral/anual com elegibilidade desconhecida continua bloqueada (sem regressão)', () => {
  const cards = buildIosSubscriptionCards([
    product('mensal', { introductoryPriceAmount: '9.90', introductoryDisplayPrice: 'R$ 9,90', introductoryPaymentMode: 'payAsYouGo', introductoryPeriodUnit: 'month', introductoryPeriodCount: 1 }),
    product('semestral', { introductoryPriceAmount: '199.00', introductoryDisplayPrice: 'R$ 199,00', introductoryPaymentMode: 'payUpFront', introductoryOfferEligible: undefined }),
    product('anual', { introductoryPriceAmount: '299.00', introductoryDisplayPrice: 'R$ 299,00', introductoryPaymentMode: 'payUpFront', introductoryOfferEligible: undefined }),
  ], locale)
  assert.equal(cards[1].purchaseAvailable, false)
  assert.equal(cards[2].purchaseAvailable, false)
  assert.ok(cards.every((card) => card.trialBadge === ''))
})

test('painel mostra o selo em cada cartão, o aviso em todos os planos e o selo no resumo', () => {
  const panel = read('src/NativeIosSubscriptionPanel.jsx')
  assert.match(panel, /className="subscription-cycle-trial">\{plan\.trialBadge\}/)
  assert.match(panel, /cards\.every\(card => card\.trialBadge\) && <p className="subscription-trial-promo">\{cards\[0\]\.trialBadge\} em todos os planos<\/p>/)
  assert.match(panel, /className="subscription-trial-pill">\{selectedPlan\.trialBadge\}/)
  const css = read('src/nativeIosSubscription.css')
  assert.match(css, /\.subscription-cycle-trial \{/)
  assert.match(css, /\.subscription-trial-promo \{/)
})
