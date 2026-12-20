// The Brazilian catalog is separate from the StoreKit purchase quote.
// Never relabel Apple's amounts/currency or modify the checkout snapshot.
import { IOS_BRAZIL_PLAN_PRICE_REFERENCE } from './iosBrazilPlanPriceReference.js'
import { getIosIntroOffer } from './iosIntroOffer.js'
import { formatStoreKitPrice, normalizeStoreKitAmount } from './iosStoreKitPrice.js'

export const IOS_PLAN_DETAILS = Object.freeze([
  { planId: 'mensal', title: 'Mensal', cycleLabel: 'Renovação mensal' },
  { planId: 'semestral', title: 'Semestral', cycleLabel: 'Renovação semestral' },
  { planId: 'anual', title: 'Anual', cycleLabel: 'Renovação anual' },
])

const ISO_CURRENCY = /^[A-Z]{3}$/i
const ISO_COUNTRY = /^(?:[A-Z]{2}|[A-Z]{3})$/i

export function normalizeIosStorefrontCountryCode(value) {
  const country = typeof value === 'string' ? value.trim().toUpperCase() : ''
  return ISO_COUNTRY.test(country) ? country : ''
}

export function resolveIosPricingLocale(appLocale = '') {
  const locale = String(appLocale || 'pt-BR').trim().replaceAll('_', '-')
  if (/^pt$/i.test(locale)) return 'pt-BR'
  try { return Intl.getCanonicalLocales(locale)[0] || 'pt-BR' }
  catch { return 'pt-BR' }
}

export function buildIosSubscriptionCards(products = [], options = {}) {
  const locale = options.locale ? resolveIosPricingLocale(options.locale) : 'pt-BR'
  const brazilianInterface = /^pt-BR(?:-|$)/i.test(locale)
  const byPlan = new Map((Array.isArray(products) ? products : [])
    .filter(product => product && typeof product.planId === 'string')
    .map(product => [product.planId, product]))
  return IOS_PLAN_DETAILS.map(detail => {
    const product = byPlan.get(detail.planId)
    const rawDisplayPrice = typeof product?.displayPrice === 'string' ? product.displayPrice.trim() : ''
    const amount = normalizeStoreKitAmount(product?.priceAmount)
    const rawCurrency = typeof product?.currencyCode === 'string' ? product.currencyCode.trim() : ''
    const currencyCode = ISO_CURRENCY.test(rawCurrency) ? rawCurrency.toUpperCase() : ''
    const storefrontCountryCode = normalizeIosStorefrontCountryCode(product?.storefrontCountryCode)
    const brazilianStorefront = ['BR', 'BRA'].includes(storefrontCountryCode)
    const brazilPricingExpected = brazilianInterface || brazilianStorefront
    const regionCurrencyMismatch = brazilPricingExpected && currencyCode !== 'BRL'
    const expectedAmount = IOS_BRAZIL_PLAN_PRICE_REFERENCE[detail.planId]?.recurringAmount || ''
    const recurringPriceMismatch = brazilPricingExpected && currencyCode === 'BRL'
      && amount !== normalizeStoreKitAmount(expectedAmount)
    const amountConfirmed = Boolean(amount && Number(amount) > 0)
    const priceConfirmed = Boolean(product && rawDisplayPrice && amountConfirmed && currencyCode)
    const offer = getIosIntroOffer(product, { locale })
    const monthlyPlan = detail.planId === 'mensal'
    const introAmount = normalizeStoreKitAmount(offer.amount)
    const expectedIntroAmount = normalizeStoreKitAmount(IOS_BRAZIL_PLAN_PRICE_REFERENCE.mensal.introductoryAmount)
    const introductoryPriceMismatch = brazilPricingExpected && monthlyPlan && offer.available
      && offer.paymentMode !== 'freeTrial'
      && currencyCode === 'BRL' && introAmount !== expectedIntroAmount
    const validAppleIntro = Boolean(priceConfirmed && offer.price && introAmount
      && (offer.paymentMode === 'freeTrial' ? Number(introAmount) === 0 : Number(introAmount) > 0))
    const showIntro = offer.showIntro && validAppleIntro
    const freeTrialOffer = offer.available && offer.complete && offer.paymentMode === 'freeTrial'
    const trialBadge = freeTrialOffer && offer.eligibility !== 'ineligible' ? `${offer.totalPeriod} grátis` : ''
    // Build 68: when the offer exists but this Apple Account already used it,
    // say so plainly instead of silently dropping the badge.
    const trialUsedNote = freeTrialOffer && offer.eligibility === 'ineligible'
      ? `O teste gratuito de ${offer.totalPeriod} já foi utilizado nesta conta Apple. Assinando agora, a cobrança segue o valor deste plano.`
      : ''
    const introDiagnostic = product
      ? `${detail.title}: ${offer.available
        ? `${offer.paymentMode || 'modo ?'} · ${offer.period || 'período ?'} ×${Number.isSafeInteger(offer.periodCount) && offer.periodCount > 0 ? offer.periodCount : '?'} · valor ${offer.amount || '?'} ${currencyCode || '?'} · elegível: ${offer.eligibility}`
        : `sem oferta retornada pela App Store · ${currencyCode || '?'} · ${storefrontCountryCode || 'loja ?'}`}`
      : `${detail.title}: não carregado`
    const offerNeedsConfirmation = offer.available
      && (offer.eligibility === 'unknown'
        || (offer.eligibility === 'eligible' && !showIntro))
    const formattedRecurringPrice = priceConfirmed ? formatStoreKitPrice(amount, currencyCode, locale) : ''
    const standardPrice = priceConfirmed ? formattedRecurringPrice : 'Preço indisponível'
    // Incomplete offer metadata must not bury a valid monthly renewal quote.
    // StoreKit still compares the original terms and confirms the final charge.
    // Free trials charge nothing upfront, so every cycle (like the monthly plan) stays purchasable.
    const confirmMonthlyTermsInStore = (monthlyPlan || freeTrialOffer) && offerNeedsConfirmation && Boolean(formattedRecurringPrice)
    const displayPrice = showIntro ? offer.price : standardPrice
    const catalogPrice = IOS_BRAZIL_PLAN_PRICE_REFERENCE[detail.planId].recurringPrice
    // Display the Brazilian catalog without relabeling a foreign purchase quote.
    const displayBrazilianCatalog = priceConfirmed && currencyCode !== 'BRL'
    const headlinePrice = priceConfirmed && !displayBrazilianCatalog ? standardPrice : catalogPrice
    const introAppliedToDisplay = showIntro && !displayBrazilianCatalog
    const renewalText = showIntro ? `Depois, ${standardPrice}/${({ mensal: 'mês', semestral: '6 meses', anual: 'ano' })[detail.planId]}` : ''
    const summaryTerms = introAppliedToDisplay
      ? `${offer.terms}. ${renewalText}.`
      : `${displayBrazilianCatalog ? catalogPrice : standardPrice} — ${detail.cycleLabel}.`
    const applePriceNotice = displayBrazilianCatalog
      ? 'Valores para o Brasil. Confira o preço da sua loja na tela de compra da Apple.'
      : ''
    const purchaseBlockReason = !priceConfirmed
      ? 'Este ciclo não foi carregado pela App Store. Atualize os planos antes de assinar.'
      : offerNeedsConfirmation && !confirmMonthlyTermsInStore
        ? offer.eligibility === 'unknown'
          ? 'A App Store ainda não confirmou a elegibilidade da oferta. Atualize os planos antes de assinar.'
          : 'Os termos da oferta Apple não correspondem ao preço informado. Atualize os planos antes de assinar.'
        : ''
    const priceDescription = showIntro ? offer.terms : detail.cycleLabel
    return {
      ...detail, available: priceConfirmed, purchaseAvailable: !purchaseBlockReason,
      purchaseBlockReason, currencyCode, storefrontCountryCode, currencyMismatch: regionCurrencyMismatch,
      recurringPriceMismatch, introductoryPriceMismatch,
      catalogPrice, headlinePrice, summaryTerms, applePriceNotice,
      introEligibility: offer.eligibility,
      introStatus: offer.status,
      introductoryOfferAvailable: offer.available,
      displayPrice, standardPrice, pricePeriod: '', priceDescription,
      renewalText,
      introductoryDisplayPrice: showIntro ? offer.price : null,
      introductoryTerms: showIntro ? offer.terms : '',
      introEligibilityNotice: displayBrazilianCatalog ? '' : confirmMonthlyTermsInStore
        ? 'O valor acima é o preço de renovação. Antes de assinar, confirme o valor final e as condições na App Store.'
        : offer.available && !showIntro && !trialUsedNote ? offer.eligibilityNotice : '',
      introductoryPeriod: showIntro ? offer.totalPeriod : '',
      introAppliedToDisplay,
      freeTrialOffer, trialBadge, trialUsedNote, introDiagnostic,
    }
  })
}
