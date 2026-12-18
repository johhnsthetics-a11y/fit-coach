import { Capacitor, registerPlugin } from '@capacitor/core'
import { normalizeIosStorefrontCountryCode } from './iosProductPresentation'
import { isVerifiedIosSubscriptionPurchase } from './iosPurchaseVerification'
import { getIosPurchaseTermsExpectation } from './iosIntroOffer'
import { syncRemoteAppleSubscriptionEntitlement } from './supabaseApi'

export const IOS_PRODUCT_IDS = Object.freeze({
  mensal: 'br.com.coachfitpro.ios.profissional.mensal',
  semestral: 'br.com.coachfitpro.ios.profissional.semestral',
  anual: 'br.com.coachfitpro.ios.profissional.anual',
})

const planByProductId = Object.fromEntries(
  Object.entries(IOS_PRODUCT_IDS).map(([planId, productId]) => [productId, planId]),
)

const CoachFitStoreKit = registerPlugin('CoachFitStoreKit')
const appleEntitlementSyncsInFlight = new Map()
const appleAcknowledgementsInFlight = new Map()
const entitlementRefreshesInFlight = new Map()
const purchasesInFlight = new Map()
const accountRevisions = new Map()

function advanceAccountRevision(id) {
  const revision = (accountRevisions.get(id) || 0) + 1
  accountRevisions.set(id, revision)
  return revision
}

function requireCurrentRevision(id, revision) {
  if (accountRevisions.get(id) !== revision) {
    throw new Error('O estado da assinatura mudou durante a consulta. Atualize o status para obter a confirmação mais recente.')
  }
}

export function isNativeIosApp() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios'
}

function requireNativeIos() {
  if (!isNativeIosApp()) throw new Error('Compras da App Store estão disponíveis somente no aplicativo para iPhone.')
}

export async function loadIosProducts() {
  requireNativeIos()
  const result = await CoachFitStoreKit.getProducts({ productIds: Object.values(IOS_PRODUCT_IDS) })
  return normalizeIosProducts(result)
}

function normalizeIosProducts(result) {
  const storefrontCountryCode = normalizeIosStorefrontCountryCode(result.storefrontCountryCode)
  return (result.products ?? []).map((product) => ({
    ...product,
    storefrontCountryCode: storefrontCountryCode || normalizeIosStorefrontCountryCode(product.storefrontCountryCode),
    planId: planByProductId[product.id] ?? '',
  }))
}

export function requireCoachAccountId(accountId) {
  const id = String(accountId || '').trim().toLowerCase()
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) {
    throw new Error('Entre na sua conta profissional antes de assinar pela App Store.')
  }
  return id
}

function originalId(transaction) {
  const value = String(transaction?.originalId || transaction?.originalTransactionId || '').trim()
  return /^[0-9]{1,32}$/.test(value) ? value : ''
}

function belongsToAccount(transaction, accountId) {
  return transaction && String(transaction.accountId || '').toLowerCase() === accountId
    && Boolean(planByProductId[transaction.productId]) && Boolean(originalId(transaction))
}

async function syncDelivery(accountId, transactionId) {
  const key = `${accountId}:${transactionId || 'reconcile'}`
  let pending = appleEntitlementSyncsInFlight.get(key)
  if (!pending) {
    pending = syncRemoteAppleSubscriptionEntitlement(transactionId).then(result => {
      if (result?.ok !== true || !Array.isArray(result.reconciledOriginalTransactionIds)
        || !Array.isArray(result.activeOriginalTransactionIds)
        || (transactionId && !result.reconciledOriginalTransactionIds.includes(transactionId))) {
        throw new Error('A confirmação no servidor está pendente. Não compre novamente; atualize o status ou restaure suas compras.')
      }
      return result
    }).finally(() => appleEntitlementSyncsInFlight.delete(key))
    appleEntitlementSyncsInFlight.set(key, pending)
  }
  return pending
}

async function acknowledgeDelivery(accountId, transaction) {
  const transactionId = String(transaction.id || '')
  if (!/^[0-9]{1,32}$/.test(transactionId)) return
  const key = `${accountId}:${transactionId}`
  let pending = appleAcknowledgementsInFlight.get(key)
  if (!pending) {
    pending = CoachFitStoreKit.finishTransaction({ accountId, transactionId })
      .catch(() => { /* StoreKit.unfinished retries acknowledgement after restart. */ })
      .finally(() => appleAcknowledgementsInFlight.delete(key))
    appleAcknowledgementsInFlight.set(key, pending)
  }
  await pending
}

export async function getIosEntitlements(accountId) {
  if (!isNativeIosApp()) return { active: false, entitlements: [] }
  const id = requireCoachAccountId(accountId)
  const purchase = purchasesInFlight.get(id)
  if (purchase) await purchase.catch(() => {})
  const existing = entitlementRefreshesInFlight.get(id)
  if (existing) return existing
  const revision = advanceAccountRevision(id)
  const pending = refreshIosEntitlements(id, revision).then(result => {
    requireCurrentRevision(id, revision)
    return result
  }).finally(() => {
    if (entitlementRefreshesInFlight.get(id) === pending) entitlementRefreshesInFlight.delete(id)
  })
  entitlementRefreshesInFlight.set(id, pending)
  return pending
}

async function refreshIosEntitlements(id, revision) {
  const result = await CoachFitStoreKit.getEntitlements({ productIds: Object.values(IOS_PRODUCT_IDS), accountId: id })
  requireCurrentRevision(id, revision)
  const pending = await CoachFitStoreKit.getPendingTransactions({ accountId: id })
  const unfinished = (pending.transactions || []).filter(item => belongsToAccount(item, id))
  let current = (result.entitlements || []).filter(item => belongsToAccount(item, id) && item.active === true && !item.revoked)
  // Query previously owned records even when currentEntitlements is empty after a refund.
  const reconciliation = await syncDelivery(id)
  const reconciled = new Set(reconciliation.reconciledOriginalTransactionIds)
  const active = new Set(reconciliation.activeOriginalTransactionIds)
  if (!current.length && active.size) {
    const refreshed = await CoachFitStoreKit.getEntitlements({ productIds: Object.values(IOS_PRODUCT_IDS), accountId: id })
    current = (refreshed.entitlements || []).filter(item => belongsToAccount(item, id) && item.active === true && !item.revoked)
  }
  for (const transactionId of new Set([...current, ...unfinished].map(originalId))) {
    if (reconciled.has(transactionId)) continue
    const delivery = await syncDelivery(id, transactionId)
    for (const value of delivery.reconciledOriginalTransactionIds) reconciled.add(value)
    for (const value of delivery.activeOriginalTransactionIds) active.add(value)
  }
  for (const transaction of unfinished) {
    if (reconciled.has(originalId(transaction))) await acknowledgeDelivery(id, transaction)
  }
  const items = new Map(current.map(item => [item.id, item]))
  for (const transaction of unfinished) {
    if (isVerifiedIosSubscriptionPurchase({ purchased: true, verified: true, transaction }, id, transaction.productId)) {
      if (!items.has(transaction.id)) items.set(transaction.id, { ...transaction, active: true })
    }
  }
  const entitlements = [...items.values()].filter(item => active.has(originalId(item)))
  return { active: entitlements.length > 0, entitlements, reconciled: true,
    serverActive: active.size > 0, awaitingEntitlementSync: active.size > 0 && !entitlements.length }
}

export function watchIosTransactions(accountId, onChange) {
  if (!isNativeIosApp()) return () => {}
  const id = requireCoachAccountId(accountId)
  let stopped = false
  let listener
  CoachFitStoreKit.addListener('entitlementsChanged', event => {
    if (!stopped && String(event.accountId || '').toLowerCase() === id) onChange()
  }).then(handle => {
    listener = handle
    if (stopped) handle.remove()
  }).catch(() => { /* Focus/startup and timed reconciliation remain available. */ })
  return () => { stopped = true; listener?.remove() }
}

export async function purchaseIosPlan(planId, accountId, displayedProduct) {
  requireNativeIos()
  const id = requireCoachAccountId(accountId)
  if (purchasesInFlight.has(id)) throw new Error('Já existe uma compra em andamento. Aguarde a confirmação da Apple.')
  const priorRefresh = entitlementRefreshesInFlight.get(id)
  advanceAccountRevision(id)
  entitlementRefreshesInFlight.delete(id)
  // Let older server writes settle before starting a new paid transaction.
  const pending = Promise.resolve(priorRefresh).catch(() => {}).then(() => performIosPurchase(planId, id, displayedProduct)).finally(() => {
    advanceAccountRevision(id)
    purchasesInFlight.delete(id)
  })
  purchasesInFlight.set(id, pending)
  return pending
}

async function performIosPurchase(planId, accountId, displayedProduct) {
  requireNativeIos()
  const id = requireCoachAccountId(accountId)
  const productId = IOS_PRODUCT_IDS[planId]
  if (!productId) throw new Error('Plano da App Store inválido.')

  const expectedProductTerms = getIosPurchaseTermsExpectation(displayedProduct)
  if (!expectedProductTerms || expectedProductTerms.id !== productId) {
    throw new Error('Atualize os preços da App Store antes de continuar. Nenhuma compra foi iniciada.')
  }
  // Native StoreKit compares a fresh Product with these exact displayed terms.
  // If the quote changed, it returns a refreshed price for the user to review.
  const nativePurchase = await CoachFitStoreKit.purchase({ productId, accountId: id, expectedProductTerms })
  if (nativePurchase.priceChanged) return { ...nativePurchase, products: normalizeIosProducts(nativePurchase) }
  const purchase = nativePurchase
  if (purchase.cancelled || purchase.pending) return purchase
  const verifiedPurchase = isVerifiedIosSubscriptionPurchase(purchase, id, productId)
  const originalTransactionId = originalId(purchase.transaction)
  if (!verifiedPurchase || !originalTransactionId) {
    throw new Error('Não foi possível confirmar a assinatura desta conta. Não compre novamente; restaure suas compras ou contate o suporte.')
  }
  try {
    const delivery = await syncDelivery(id, originalTransactionId)
    await acknowledgeDelivery(id, purchase.transaction)
    const delivered = delivery.activeOriginalTransactionIds.includes(originalTransactionId)
    return {
      ...purchase,
      active: delivered,
      entitlements: delivered ? mergeVerifiedPurchaseEntitlement([], purchase, verifiedPurchase) : [],
    }
  } catch (error) {
    // Never finish or request another payment before the backend delivers access.
    return { ...purchase, active: false, entitlements: [], awaitingServerSync: true }
  }
}

// The plugin has verified the signature, account, product and either a live
// transaction or Apple's current entitlement. Preserve that proof if the
// current-entitlements lookup briefly lags after purchase.
export function mergeVerifiedPurchaseEntitlement(entitlements, purchase, verifiedPurchase) {
  const items = Array.isArray(entitlements) ? entitlements : []
  if (!verifiedPurchase) return items
  const transaction = purchase.transaction
  const others = items.filter(item => item.id !== transaction.id)
  return [{ ...transaction, active: true, revoked: false }, ...others]
}

export async function restoreIosPurchases(accountId) {
  requireNativeIos()
  const id = requireCoachAccountId(accountId)
  const purchase = purchasesInFlight.get(id)
  if (purchase) await purchase.catch(() => {})
  await CoachFitStoreKit.restorePurchases({ accountId: id })
  return getIosEntitlements(id)
}
