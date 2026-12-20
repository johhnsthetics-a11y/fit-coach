// Plan expiry alerts.
// Pure helpers used by the professional dashboard (students/patients due soon or
// overdue), by the professional's own Coach Fit Pro subscription notice and by the
// student/patient home banner. Everything is derived from persisted dates, so the
// same due date never produces duplicate notifications.
import { getProductDateKey } from './studentRewardLedger.js'

export const PLAN_EXPIRY_WINDOW_DAYS = 3
const DAY_MS = 24 * 60 * 60 * 1000
const OPEN_INVOICE_STATUSES = ['Pendente', 'Atrasado', 'pending', 'overdue', 'open']
const GRANTED_PROVIDERS = ['apple_review', 'qa_fixture', 'manual_grant', 'courtesy', 'courtesy_grant']

export function parsePlanDate(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value)
  if (typeof value !== 'string' || !value.trim()) return null
  const text = value.trim()
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T12:00:00Z` : text)
  return Number.isFinite(date.getTime()) ? date : null
}

export function getPlanExpiryStatus(dueDate, now = Date.now(), windowDays = PLAN_EXPIRY_WINDOW_DAYS) {
  const due = parsePlanDate(dueDate)
  if (!due) return null
  const todayKey = getProductDateKey(new Date(now))
  const dueKey = getProductDateKey(due)
  const days = Math.round((Date.parse(`${dueKey}T12:00:00Z`) - Date.parse(`${todayKey}T12:00:00Z`)) / DAY_MS)
  const kind = days < 0 ? 'overdue' : days === 0 ? 'today' : days <= windowDays ? 'dueSoon' : 'none'
  return { kind, days, dueDate: dueKey, isExpiring: kind !== 'none' }
}

export function describePlanExpiry(status) {
  if (!status || status.kind === 'none') return ''
  if (status.kind === 'overdue') return status.days <= 1 ? 'vencido desde ontem' : `vencido há ${Math.abs(status.days)} dias`
  if (status.kind === 'today') return 'vence hoje'
  return status.days === 1 ? 'vence amanhã' : `vence em ${status.days} dias`
}

export function formatPlanExpiryDate(dayKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dayKey || ''))
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ''
}

export function getOpenInvoicesForStudent(invoices = [], studentId) {
  return (Array.isArray(invoices) ? invoices : [])
    .filter((invoice) => String(invoice?.studentId ?? invoice?.student_id) === String(studentId))
    .filter((invoice) => OPEN_INVOICE_STATUSES.includes(String(invoice?.status || 'Pendente')))
    .filter((invoice) => invoice?.dueDate)
    .slice()
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
}

export function getNextPlanDueDate(student, invoices = []) {
  if (!student?.id) return ''
  const open = getOpenInvoicesForStudent(invoices, student.id)[0]
  return open?.dueDate || student.nextDueDate || student.firstDueDate || ''
}

export function buildPlanExpiryAlerts({ students = [], invoices = [], professionalLabel = 'aluno', now = Date.now(), windowDays = PLAN_EXPIRY_WINDOW_DAYS } = {}) {
  const label = professionalLabel === 'paciente' ? 'paciente' : 'aluno'
  const alerts = []
  for (const student of Array.isArray(students) ? students : []) {
    if (!student?.id) continue
    const status = getPlanExpiryStatus(getNextPlanDueDate(student, invoices), now, windowDays)
    if (!status?.isExpiring) continue
    const overdue = status.kind === 'overdue'
    alerts.push({
      id: `plan-expiry-${student.id}-${status.dueDate}`,
      type: 'Financeiro',
      priority: overdue ? 'Alto' : 'Medio',
      title: overdue ? `Plano de ${student.name || label} vencido` : `Plano de ${student.name || label} ${describePlanExpiry(status)}`,
      body: `${student.plan || 'Plano'} - vencimento ${formatPlanExpiryDate(status.dueDate)}. ${overdue
        ? `Envie a cobrança e confirme o pagamento para renovar o ${label}.`
        : `Envie a cobrança ou o lembrete de renovação antes do vencimento.`}`,
      action: 'Cobrar no financeiro',
      view: 'pagamentos',
      studentId: student.id,
    })
  }
  return alerts.sort((a, b) => (a.priority === 'Alto' ? 0 : 1) - (b.priority === 'Alto' ? 0 : 1))
}

export function buildProfessionalAppPlanNotice({ expiresAt = '', active = true, provider = '', affiliate = false, now = Date.now(), windowDays = PLAN_EXPIRY_WINDOW_DAYS } = {}) {
  if (affiliate || GRANTED_PROVIDERS.includes(String(provider || ''))) return null
  const status = getPlanExpiryStatus(expiresAt, now, windowDays)
  if (!status) return null
  if (active && !status.isExpiring) return null
  const overdue = !active || status.kind === 'overdue'
  return {
    id: `app-plan-expiry-${status.dueDate}`,
    type: 'Assinatura',
    priority: overdue ? 'Alto' : 'Medio',
    tone: overdue ? 'rose' : 'amber',
    title: overdue ? 'Sua assinatura Coach Fit Pro venceu' : `Sua assinatura Coach Fit Pro ${describePlanExpiry(status)}`,
    body: `Vencimento em ${formatPlanExpiryDate(status.dueDate)}. ${overdue
      ? 'Renove para manter alunos, treinos e cobranças liberados.'
      : 'Renove antes do vencimento para não pausar o acesso.'}`,
    action: 'Minha assinatura',
    view: 'assinatura',
    studentId: '',
  }
}

export function buildStudentPlanExpiryNotice({ pendingInvoices = [], professionalLabel = 'treinador', now = Date.now(), windowDays = PLAN_EXPIRY_WINDOW_DAYS } = {}) {
  const next = (Array.isArray(pendingInvoices) ? pendingInvoices : [])
    .filter((invoice) => invoice?.dueDate)
    .slice()
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))[0]
  if (!next) return null
  const status = getPlanExpiryStatus(next.dueDate, now, windowDays)
  if (!status?.isExpiring) return null
  const overdue = status.kind === 'overdue'
  const label = String(professionalLabel || 'treinador').toLowerCase()
  return {
    tone: overdue ? 'rose' : 'amber',
    title: overdue ? 'Seu plano venceu' : `Seu plano ${describePlanExpiry(status)}`,
    body: `${next.description || next.planName || 'Mensalidade'} - vencimento ${formatPlanExpiryDate(status.dueDate)}. ${overdue
      ? `Pague e avise seu ${label} pela aba Fatura para renovar o acompanhamento.`
      : `Pague até o vencimento para manter o acompanhamento com seu ${label}.`}`,
    dueDate: status.dueDate,
  }
}
