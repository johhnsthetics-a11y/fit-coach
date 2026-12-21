import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  buildPlanExpiryAlerts,
  buildProfessionalAppPlanNotice,
  buildStudentPlanExpiryNotice,
  describePlanExpiry,
  getNextPlanDueDate,
  getPlanExpiryStatus,
} from '../src/planExpiryAlerts.js'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const NOW = Date.parse('2026-12-18T12:00:00-03:00')

test('status de vencimento por dia do produto', () => {
  assert.equal(getPlanExpiryStatus('2026-12-21', NOW).kind, 'dueSoon') // +3
  assert.equal(getPlanExpiryStatus('2026-12-22', NOW).kind, 'none') // +4
  assert.equal(getPlanExpiryStatus('2026-12-18', NOW).kind, 'today')
  assert.equal(getPlanExpiryStatus('2026-12-19', NOW).kind, 'dueSoon')
  assert.equal(getPlanExpiryStatus('2026-12-17', NOW).kind, 'overdue')
  assert.equal(Math.abs(getPlanExpiryStatus('2026-12-10', NOW).days), 8)
  assert.equal(getPlanExpiryStatus('', NOW), null)
  assert.equal(describePlanExpiry(getPlanExpiryStatus('2026-12-18', NOW)), 'vence hoje')
  assert.equal(describePlanExpiry(getPlanExpiryStatus('2026-12-19', NOW)), 'vence amanhã')
  assert.equal(describePlanExpiry(getPlanExpiryStatus('2026-12-20', NOW)), 'vence em 2 dias')
  assert.equal(describePlanExpiry(getPlanExpiryStatus('2026-12-17', NOW)), 'vencido desde ontem')
})

test('data do próximo vencimento prioriza a cobrança em aberto', () => {
  const student = { id: 's1', nextDueDate: '2026-12-30' }
  const invoices = [
    { studentId: 's1', dueDate: '2026-12-20', status: 'Pendente' },
    { studentId: 's1', dueDate: '2026-12-10', status: 'Pago' },
  ]
  assert.equal(getNextPlanDueDate(student, invoices), '2026-12-20')
  assert.equal(getNextPlanDueDate(student, []), '2026-12-30')
})

test('profissional recebe alerta de plano vencendo e vencido para alunos e pacientes', () => {
  const students = [
    { id: 'a', name: 'Ana', plan: 'Mensal', nextDueDate: '2026-12-19' },
    { id: 'b', name: 'Bruno', plan: 'Trimestral', nextDueDate: '2026-12-15' },
    { id: 'c', name: 'Caio', plan: 'Mensal', nextDueDate: '2026-12-28' },
  ]
  const alerts = buildPlanExpiryAlerts({ students, invoices: [], professionalLabel: 'aluno', now: NOW })
  assert.equal(alerts.length, 2)
  assert.equal(alerts[0].priority, 'Alto') // vencido primeiro
  assert.match(alerts[0].title, /Bruno.*vencido/)
  assert.match(alerts[1].title, /Ana vence amanhã/)
  assert.equal(alerts[0].view, 'pagamentos')
  const patientAlerts = buildPlanExpiryAlerts({ students, invoices: [], professionalLabel: 'paciente', now: NOW })
  assert.match(patientAlerts[0].body, /paciente/)
})

test('mesma cobrança gera o mesmo id (sem notificação duplicada)', () => {
  const students = [{ id: 'a', name: 'Ana', nextDueDate: '2026-12-19' }]
  const one = buildPlanExpiryAlerts({ students, invoices: [], now: NOW })
  const two = buildPlanExpiryAlerts({ students, invoices: [], now: NOW + 3600000 })
  assert.deepEqual(one.map((a) => a.id), two.map((a) => a.id))
})

test('aviso do aluno/paciente quando o plano vence ou está vencido', () => {
  const notice = buildStudentPlanExpiryNotice({
    pendingInvoices: [{ dueDate: '2026-12-20', description: 'Mensalidade', amount: 197 }],
    professionalLabel: 'treinador',
    now: NOW,
  })
  assert.equal(notice.tone, 'amber')
  assert.match(notice.title, /vence em 2 dias/)
  const overdue = buildStudentPlanExpiryNotice({
    pendingInvoices: [{ dueDate: '2026-12-12', description: 'Mensalidade' }],
    professionalLabel: 'nutricionista',
    now: NOW,
  })
  assert.equal(overdue.tone, 'rose')
  assert.match(overdue.body, /nutricionista/)
  assert.equal(buildStudentPlanExpiryNotice({ pendingInvoices: [{ dueDate: '2027-01-10' }], now: NOW }), null)
  assert.equal(buildStudentPlanExpiryNotice({ pendingInvoices: [], now: NOW }), null)
})

test('aviso da assinatura do profissional com o app', () => {
  const soon = buildProfessionalAppPlanNotice({ expiresAt: '2026-12-20T03:00:00Z', active: true, now: NOW })
  assert.equal(soon.tone, 'amber')
  assert.equal(soon.view, 'assinatura')
  const expired = buildProfessionalAppPlanNotice({ expiresAt: '2026-12-10T03:00:00Z', active: false, now: NOW })
  assert.equal(expired.tone, 'rose')
  assert.match(expired.title, /venceu/)
  assert.equal(buildProfessionalAppPlanNotice({ expiresAt: '2026-12-10T03:00:00Z', active: false, provider: 'courtesy', now: NOW }), null)
  assert.equal(buildProfessionalAppPlanNotice({ expiresAt: '2027-02-01T03:00:00Z', active: true, now: NOW }), null)
  assert.equal(buildProfessionalAppPlanNotice({ expiresAt: '', active: true, now: NOW }), null)
})

test('App integra os avisos no painel do profissional e na home do aluno', () => {
  const app = read('src/App.jsx')
  assert.match(app, /import \{ buildPlanExpiryAlerts, buildProfessionalAppPlanNotice, buildStudentPlanExpiryNotice \} from '\.\/planExpiryAlerts\.js'/)
  assert.match(app, /buildPlanExpiryAlerts\(\{/)
  assert.match(app, /const coachAppPlanNotice = useMemo\(\(\) => buildProfessionalAppPlanNotice\(\{/)
  assert.match(app, /const planExpiryNotice = buildStudentPlanExpiryNotice\(\{/)
  assert.match(app, /planNotice=\{planExpiryNotice\}/)
  assert.match(app, /aria-label="Vencimento do plano"/)
})
