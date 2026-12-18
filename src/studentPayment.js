import { WEB_COMMERCE_ENABLED } from './buildTarget.js'

export const DEFAULT_STUDENT_CHECKOUT_URL = WEB_COMMERCE_ENABLED ? 'https://pagamento.coachfitpro.com.br/checkout/212922687:1?subscription=4664' : ''
export const DEFAULT_PATIENT_CHECKOUT_URL = WEB_COMMERCE_ENABLED ? 'https://pagamento.coachfitpro.com.br/checkout/212922722:1?subscription=4665' : ''
export const STUDENT_PAYMENT_RETURN_KEY = 'coachfitpro-student-payment-return'

const STUDENT_PAYMENT_RETURN_MAX_AGE_MS = 2 * 60 * 60 * 1000
const SUCCESSFUL_PAYMENT_RETURN_STATUSES = new Set(['confirmado', 'aprovado', 'sucesso', 'success', 'paid', 'ok'])

function isDirectCheckoutUrl(value) {
  try {
    const url = new URL(String(value || '').trim())
    return url.protocol === 'https:' && /^\/checkout\/\d+:\d+\/?$/.test(url.pathname)
  } catch {
    return false
  }
}

export function resolveAudienceCheckoutUrl({ nutritionist = false, studentUrl = '', patientUrl = '' } = {}) {
  if (!WEB_COMMERCE_ENABLED) return ''
  const configuredUrl = String(nutritionist ? patientUrl : studentUrl).trim()
  if (isDirectCheckoutUrl(configuredUrl)) return configuredUrl
  return nutritionist ? DEFAULT_PATIENT_CHECKOUT_URL : DEFAULT_STUDENT_CHECKOUT_URL
}

export function buildStudentCheckoutUrl(baseUrl, checkoutToken) {
  if (!WEB_COMMERCE_ENABLED) return ''
  const token = String(checkoutToken || '').trim()
  if (!isDirectCheckoutUrl(baseUrl) || !token) return ''

  try {
    const url = new URL(String(baseUrl).trim())
    if (url.protocol !== 'https:') return ''
    url.searchParams.set('cid', token)
    return url.toString()
  } catch {
    return ''
  }
}

export function buildStudentPaymentReturnMarker(now = Date.now()) {
  return JSON.stringify({ startedAt: Number(now) })
}

export function isStudentPaymentReturn({ search = '', marker = '', now = Date.now() } = {}) {
  const params = new URLSearchParams(String(search || ''))
  const returnStatus = String(params.get('pagamento') || params.get('payment') || params.get('checkout') || '').trim().toLowerCase()
  if (SUCCESSFUL_PAYMENT_RETURN_STATUSES.has(returnStatus)) return true

  try {
    const startedAt = Number(JSON.parse(String(marker || ''))?.startedAt)
    const age = Number(now) - startedAt
    return Number.isFinite(startedAt) && startedAt > 0 && age >= 0 && age <= STUDENT_PAYMENT_RETURN_MAX_AGE_MS
  } catch {
    return false
  }
}

export function resolveStudentPaymentLockState({ student, professionalType = 'trainer' } = {}) {
  const professionalLabel = professionalType === 'nutritionist' ? 'nutricionista' : 'treinador'

  if (student?.payment !== 'Pago') {
    return {
      kind: 'professional',
      title: 'Seu acompanhamento está temporariamente pausado.',
      message: `Fale com seu ${professionalLabel} para regularizar a mensalidade do acompanhamento.`,
      actionLabel: '',
      canOpenCheckout: false,
    }
  }

  const appStatus = String(student?.appPaymentStatus || 'pending').trim().toLowerCase()
  if (appStatus === 'active') return null

  if (appStatus === 'past_due') {
    return {
      kind: 'renewal',
      title: 'Não foi possível renovar seu CoachFit.',
      message: professionalType === 'nutritionist'
        ? 'Regularize a mensalidade de R$ 25 para voltar a acessar dieta, progresso e acompanhamento.'
        : 'Regularize a mensalidade de R$ 25 para voltar a acessar treinos, progresso e acompanhamento.',
      actionLabel: 'Regularizar por R$ 25/mês',
      canOpenCheckout: true,
    }
  }

  if (['canceled', 'refunded', 'chargeback'].includes(appStatus)) {
    return {
      kind: 'canceled',
      title: 'Sua assinatura do CoachFit foi cancelada.',
      message: 'Para reativar o aplicativo, entre em contato com o suporte do CoachFit.',
      actionLabel: '',
      canOpenCheckout: false,
    }
  }

  return {
    kind: 'activation',
    title: 'Seu acompanhamento já está preparado.',
    message: 'Falta apenas ativar seu CoachFit por R$ 25 por mês para acessar todas as ferramentas.',
    actionLabel: 'Ativar meu CoachFit',
    canOpenCheckout: true,
  }
}
