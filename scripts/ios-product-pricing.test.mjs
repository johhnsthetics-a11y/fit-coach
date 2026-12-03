import assert from 'node:assert/strict'
import test from 'node:test'
import { buildIosSubscriptionCards, normalizeIosStorefrontCountryCode, resolveIosPricingLocale } from '../src/iosProductPresentation.js'
import { getIosIntroOffer, getIosPurchaseTermsExpectation, describeApplePeriod } from '../src/iosIntroOffer.js'
import { formatStoreKitPrice, normalizeStoreKitAmount } from '../src/iosStoreKitPrice.js'

const locale = { locale: 'pt-BR' }
const priceText = value => String(value || '').replace(/[\u00a0\u202f]/g, ' ')
const monthly = {
  id: 'br.com.coachfitpro.ios.profissional.mensal', planId: 'mensal',
  displayPrice: '$49.90', priceAmount: '49.90', currencyCode: 'BRL', storefrontCountryCode: 'BRA',
  subscriptionGroupId: 'demo-group', subscriptionPeriodValue: 1, subscriptionPeriodUnit: 'month',
  introductoryOfferAvailable: true, introductoryOfferEligible: true,
  introductoryDisplayPrice: '$9.90', introductoryPriceAmount: '9.90', introductoryPaymentMode: 'payAsYouGo',
  introductoryPeriodValue: 1, introductoryPeriodUnit: 'month', introductoryPeriodCount: 1,
}
const card = (overrides = {}, options = locale) => buildIosSubscriptionCards([{ ...monthly, ...overrides }], options)[0]

test('Brazil catalog remains in reais while foreign Apple purchase terms stay separate', () => {
  const products = ['mensal', 'semestral', 'anual'].map(planId => ({
    planId, displayPrice: '$99.99', priceAmount: '99.99', currencyCode: 'USD', storefrontCountryCode: 'USA',
  }))
  const cards = buildIosSubscriptionCards(products, locale)
  assert.deepEqual(cards.map(plan => plan.catalogPrice), ['R$ 49,90', 'R$ 239,90', 'R$ 359,00'])
  assert.ok(cards.every(plan => plan.catalogPriceLabel === 'Preço de referência no Brasil'))
  assert.ok(cards.every(plan => plan.currencyCode === 'USD' && priceText(plan.displayPrice) === 'US$ 99,99'))
  assert.deepEqual(cards.map(plan => plan.headlinePrice), ['R$ 49,90', 'R$ 239,90', 'R$ 359,00'])
  assert.ok(cards.every(plan => plan.headlineLabel === 'Preço de referência no Brasil'))
  assert.deepEqual(cards.map(plan => plan.summaryTerms), ['R$ 49,90 — Renovação mensal.', 'R$ 239,90 — Renovação semestral.', 'R$ 359,00 — Renovação anual.'])
  assert.ok(cards.every(plan => /painel da App Store antes de confirmar/.test(plan.applePriceNotice)))
  assert.ok(cards.every(plan => !/US\$|USD|99,99/.test(`${plan.headlinePrice} ${plan.summaryTerms} ${plan.applePriceNotice}`)))
})

test('Brazil catalog headline stays stable while a different Apple BRL quote is disclosed', () => {
  const plan = card({ displayPrice: '$43.90', priceAmount: '43.90', introductoryOfferAvailable: false, introductoryOfferEligible: false })
  assert.equal(plan.recurringPriceMismatch, true)
  assert.equal(plan.headlinePrice, 'R$ 49,90')
  assert.equal(plan.headlineLabel, 'Preço de referência no Brasil')
  assert.equal(plan.catalogPrice, 'R$ 49,90')
  assert.equal(priceText(plan.standardPrice), 'R$ 43,90')
  assert.equal(priceText(plan.displayPrice), 'R$ 43,90')
  assert.equal(priceText(plan.summaryTerms), 'R$ 43,90 — Renovação mensal.')
  assert.equal(plan.purchaseAvailable, true)
})

test('Brazil catalog does not fabricate an Apple product or remove introductory terms', () => {
  const unavailable = buildIosSubscriptionCards([], locale)
  assert.equal(unavailable[0].catalogPrice, 'R$ 49,90')
  assert.equal(unavailable[0].headlinePrice, 'R$ 49,90')
  assert.equal(unavailable[0].displayPrice, 'Preço indisponível')
  assert.equal(unavailable[0].summaryTerms, 'R$ 49,90 — Renovação mensal.')
  assert.equal(unavailable[0].purchaseAvailable, false)
  const eligible = card()
  assert.equal(eligible.catalogPrice, 'R$ 49,90')
  assert.equal(eligible.headlinePrice, 'R$ 49,90')
  assert.equal(eligible.headlineLabel, 'Preço de referência no Brasil')
  assert.equal(priceText(eligible.displayPrice), 'R$ 9,90')
  assert.equal(eligible.introAppliedToDisplay, true)
  assert.equal(priceText(eligible.summaryTerms), 'R$ 9,90 pelo período inicial de 1 mês. Depois, R$ 49,90/mês.')
})

test('Brazil StoreKit decimal/currency formats a raw dollar displayPrice as R$ without changing charge', () => {
  const plan = card()
  assert.equal(priceText(plan.displayPrice), 'R$ 9,90')
  assert.equal(priceText(plan.standardPrice), 'R$ 49,90')
  assert.equal(priceText(plan.renewalText), 'Depois, R$ 49,90/mês')
  assert.equal(plan.currencyCode, 'BRL')
  assert.equal(plan.purchaseAvailable, true)
  assert.equal(priceText(plan.introductoryTerms), 'R$ 9,90 pelo período inicial de 1 mês')
})

test('An ineligible Apple Account sees the recurring price, not the introductory quote', () => {
  const plan = card({ introductoryOfferEligible: false })
  assert.equal(priceText(plan.displayPrice), 'R$ 49,90')
  assert.equal(plan.introEligibility, 'ineligible')
  assert.equal(plan.purchaseAvailable, true)
  assert.equal(plan.introAppliedToDisplay, false)
  assert.match(plan.introEligibilityNotice, /não é elegível/)
})

test('Unknown eligibility neither advertises nor opens a purchase until StoreKit confirms it', () => {
  const plan = card({ introductoryOfferEligible: undefined })
  assert.equal(priceText(plan.displayPrice), 'R$ 49,90')
  assert.equal(plan.introStatus, 'unknown')
  assert.equal(plan.purchaseAvailable, false)
  assert.match(plan.purchaseBlockReason, /elegibilidade da oferta/)
  assert.match(plan.introEligibilityNotice, /ainda não confirmou/)
})

test('If no introductory offer exists, the current Apple price remains purchasable', () => {
  const plan = card({ introductoryOfferAvailable: false, introductoryOfferEligible: false })
  assert.equal(priceText(plan.displayPrice), 'R$ 49,90')
  assert.equal(plan.introStatus, 'unavailable')
  assert.equal(plan.purchaseAvailable, true)
})

test('Current Apple quote remains purchasable without overwriting the reference catalog', () => {
  const plan = card({ displayPrice: 'R$ 12,90', priceAmount: '12.90', introductoryOfferAvailable: false })
  assert.equal(priceText(plan.displayPrice), 'R$ 12,90')
  assert.equal(plan.recurringPriceMismatch, true)
  assert.equal(plan.purchaseAvailable, true)
  assert.equal(plan.purchaseBlockReason, '')
  assert.equal(plan.headlinePrice, 'R$ 49,90')
})

test('Portuguese interface never relabels a USD Apple charge as BRL', () => {
  const plan = card({ displayPrice: 'US$ 49.90', priceAmount: '49.90', introductoryDisplayPrice: 'US$ 9.90', currencyCode: 'USD', storefrontCountryCode: 'USA' })
  assert.equal(priceText(plan.displayPrice), 'US$ 9,90')
  assert.equal(plan.currencyMismatch, true)
  assert.equal(plan.purchaseAvailable, true)
  assert.equal(priceText(plan.standardPrice), 'US$ 49,90')
  assert.equal(plan.headlinePrice, 'R$ 49,90')
  assert.equal(priceText(plan.renewalText), 'Depois, US$ 49,90/mês')
  assert.equal(plan.summaryTerms, 'R$ 49,90 — Renovação mensal.')
  assert.doesNotMatch(plan.applePriceNotice, /US\$|USD/)
})

test('Interface locale never replaces Brazilian summary prices with a foreign Apple quote', () => {
  for (const language of ['pt-BR', 'en-US', 'pt-PT']) {
    const plan = card({ currencyCode: 'EUR', storefrontCountryCode: 'PRT', introductoryOfferAvailable: false }, { locale: language })
    assert.equal(plan.headlinePrice, 'R$ 49,90')
    assert.equal(plan.headlineLabel, 'Preço de referência no Brasil')
    assert.equal(plan.summaryTerms, 'R$ 49,90 — Renovação mensal.')
    assert.doesNotMatch(plan.applePriceNotice, /EUR|€/)
    assert.equal(plan.currencyCode, 'EUR')
    assert.equal(plan.purchaseAvailable, true)
  }
})

test('A confirmed introductory offer uses the actual Apple amount', () => {
  const plan = card({ introductoryPriceAmount: '1.99', introductoryDisplayPrice: '$1.99' })
  assert.equal(priceText(plan.displayPrice), 'R$ 1,99')
  assert.equal(plan.introAppliedToDisplay, true)
  assert.equal(plan.introductoryPriceMismatch, true)
  assert.equal(plan.purchaseAvailable, true)
  assert.equal(plan.purchaseBlockReason, '')
})

test('Missing currency metadata blocks checkout instead of inventing reais', () => {
  const plan = card({ displayPrice: '49.90', currencyCode: '', storefrontCountryCode: '' })
  assert.equal(priceText(plan.displayPrice), 'Preço indisponível')
  assert.equal(plan.purchaseAvailable, false)
})

test('Incomplete eligible offer terms are not shown or purchasable until refreshed', () => {
  for (const override of [{ introductoryPeriodValue: undefined }, { introductoryPeriodUnit: '' }, { introductoryPeriodCount: 0 }, { introductoryPaymentMode: 'unknown' }]) {
    const plan = card({ introductoryOfferEligible: true, ...override })
    assert.equal(plan.introAppliedToDisplay, false)
    assert.equal(priceText(plan.displayPrice), 'R$ 49,90')
    assert.equal(plan.purchaseAvailable, false)
    assert.match(plan.purchaseBlockReason, /termos da oferta Apple/)
  }
})

test('Pay-up-front and free-trial terms stay explicit and use StoreKit amounts', () => {
  assert.match(priceText(getIosIntroOffer({ ...monthly, introductoryOfferEligible: true, introductoryPeriodCount: 3 }).terms), /a cada 1 mês, durante 3 meses/)
  assert.match(priceText(getIosIntroOffer({ ...monthly, introductoryOfferEligible: true, introductoryPaymentMode: 'payUpFront', introductoryPeriodValue: 2 }).terms), /pelo período inicial de 2 meses/)
  const trial = card({ introductoryOfferEligible: true, introductoryPriceAmount: '0.00', introductoryDisplayPrice: 'R$ 0,00', introductoryPaymentMode: 'freeTrial', introductoryPeriodValue: 7, introductoryPeriodUnit: 'day' })
  assert.equal(priceText(trial.displayPrice), 'R$ 0,00')
  assert.match(trial.introductoryTerms, /Teste gratuito por 7 dias/)
  assert.equal(priceText(trial.renewalText), 'Depois, R$ 49,90/mês')
  assert.equal(trial.purchaseAvailable, true)
})

test('Missing products have no price and cannot open purchase', () => {
  const cards = buildIosSubscriptionCards([], locale)
  assert.equal(cards[0].displayPrice, 'Preço indisponível')
  assert.equal(cards[0].introStatus, 'loading')
  assert.ok(cards.every(plan => !plan.available && !plan.purchaseAvailable))
})

test('Semestral and annual cards verify and format their requested Brazil amounts', () => {
  const cards = buildIosSubscriptionCards([
    { planId: 'semestral', displayPrice: '$239.90', priceAmount: '239.90', currencyCode: 'BRL', storefrontCountryCode: 'BRA' },
    { planId: 'anual', displayPrice: '$359.00', priceAmount: '359.00', currencyCode: 'BRL', storefrontCountryCode: 'BRA' },
  ], locale)
  assert.deepEqual(cards.slice(1).map(x => priceText(x.displayPrice)), ['R$ 239,90', 'R$ 359,00'])
  assert.ok(cards.slice(1).every(plan => plan.purchaseAvailable))
})

test('Purchase snapshot contains raw StoreKit amounts, currency, offer and storefront', () => {
  const terms = getIosPurchaseTermsExpectation(monthly)
  assert.equal(terms.id, monthly.id)
  assert.equal(terms.displayPrice, '$49.90')
  assert.equal(terms.priceAmount, '49.90')
  assert.equal(terms.currencyCode, 'BRL')
  assert.equal(terms.storefrontCountryCode, 'BRA')
  assert.equal(terms.introductoryOfferEligible, true)
  assert.equal(terms.introductoryDisplayPrice, '$9.90')
  assert.equal(terms.introductoryPriceAmount, '9.90')
  assert.equal(terms.introductoryPeriodCount, 1)
  assert.equal(getIosPurchaseTermsExpectation(null), null)
})

test('StoreKit money utilities reject malformed amounts/currencies and format BRL explicitly', () => {
  assert.equal(formatStoreKitPrice('49.90', 'BRL', 'pt-BR').replace(/[\u00a0\u202f]/g, ' '), 'R$ 49,90')
  assert.equal(normalizeStoreKitAmount('239.9'), '239.90')
  assert.equal(normalizeStoreKitAmount('359.00'), '359.00')
  assert.equal(normalizeStoreKitAmount('49.901'), '')
  assert.equal(formatStoreKitPrice('NaN', 'BRL'), '')
  assert.equal(formatStoreKitPrice('49.90', 'B1D'), '')
})

test('Periods and storefront normalization reject malformed values', () => {
  assert.equal(describeApplePeriod(-1, 'month'), '')
  assert.equal(describeApplePeriod(1, 'bad'), '')
  assert.equal(normalizeIosStorefrontCountryCode(' bra '), 'BRA')
  assert.equal(normalizeIosStorefrontCountryCode('us'), 'US')
  assert.equal(resolveIosPricingLocale('pt_BR'), 'pt-BR')
})

test('All cycles display the currency and amount that Apple will actually charge', () => {
  const products = ['mensal', 'semestral', 'anual'].map(planId => ({
    id: planId, planId, displayPrice: '$99.99', priceAmount: '99.99', currencyCode: 'USD', storefrontCountryCode: 'USA',
  }))
  const cards = buildIosSubscriptionCards(products, locale)
  assert.deepEqual(cards.map(p => priceText(p.displayPrice)), ['US$ 99,99', 'US$ 99,99', 'US$ 99,99'])
  assert.ok(cards.every(p => p.purchaseAvailable))
  assert.equal(products[0].currencyCode, 'USD')
  assert.equal(products[0].priceAmount, '99.99')
})

test('Annual introductory offers show both introductory and recurring Apple terms', () => {
  const annual = buildIosSubscriptionCards([{ ...monthly, planId: 'anual', priceAmount: '359.00', introductoryPriceAmount: '199.00', introductoryPeriodUnit: 'year' }], locale)[2]
  assert.equal(priceText(annual.displayPrice), 'R$ 199,00')
  assert.match(priceText(annual.renewalText), /359,00\/ano/)
  assert.equal(annual.purchaseAvailable, true)
})
