import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  mergeWorkoutSession,
  normalizeWorkoutSession,
  serializeWorkoutSession,
  isValidWorkoutSetRepetitions,
  isWorkoutSessionOwnershipConflict,
} from '../src/workoutSession.js'

test('recuperação de sessão reconhece apenas conflito de outro treino', () => {
  assert.equal(isWorkoutSessionOwnershipConflict(new Error('A sessao pertence a outro treino. (22023)')), true)
  assert.equal(isWorkoutSessionOwnershipConflict(new Error('A sessão pertence a outro treino.')), true)
  assert.equal(isWorkoutSessionOwnershipConflict(new Error('Conclua todas as séries antes de finalizar. (22023)')), false)
  assert.equal(isWorkoutSessionOwnershipConflict(new Error('Sessão expirada.')), false)
})

const base = {
  completionToken: 'session-token-12345',
  status: 'in_progress',
  workoutId: 'workout-a',
  activeDayIndex: 0,
  activeExerciseIndex: 1,
  setLogs: { '0-0-1': { completed: true, load: '20', reps: '10' } },
  cardioLogs: { '0-1': { status: 'paused', elapsedSeconds: 320, distanceKm: '2.1' } },
  effort: 'Moderado',
  sessionNotes: '',
  durationSeconds: 42,
  updatedAt: '2026-09-15T12:00:00.000Z',
}

test('conclusão confirmada não é substituída por progresso atrasado', () => {
  const completed = { ...base, completedLog: { id: 'log-1' } }
  const late = { ...base, updatedAt: '2099-01-01T00:00:00Z' }
  assert.equal(mergeWorkoutSession(completed, late).status, 'completed')
  assert.equal(mergeWorkoutSession(late, completed).status, 'completed')
})

test('sessões de outro aluno ou treino nunca se misturam', () => {
  const local = { ...base, studentId: 'student-a' }
  assert.equal(mergeWorkoutSession(local, { ...base, studentId: 'student-b', updatedAt: '2099-01-01' }).studentId, 'student-a')
  assert.equal(mergeWorkoutSession(local, { ...base, workoutId: 'workout-b', updatedAt: '2099-01-01' }).workoutId, 'workout-a')
})

test('normaliza sessão válida sem compartilhar referências mutáveis', () => {
  const normalized = normalizeWorkoutSession(base)
  assert.equal(normalized.completionToken, base.completionToken)
  assert.equal(normalized.durationSeconds, 42)
  assert.deepEqual(normalized.setLogs, base.setLogs)
  assert.notEqual(normalized.setLogs, base.setLogs)
  assert.deepEqual(normalized.cardioLogs, base.cardioLogs)
  assert.notEqual(normalized.cardioLogs, base.cardioLogs)
})

test('rejeita sessão vazia ou token inválido', () => {
  assert.equal(normalizeWorkoutSession(null), null)
  assert.equal(normalizeWorkoutSession({ completionToken: 'curto' }), null)
})

test('sessão remota mais recente vence o cache local da mesma execução', () => {
  const local = { ...base, durationSeconds: 20, updatedAt: '2026-09-15T12:00:00.000Z' }
  const remote = { ...base, durationSeconds: 80, updatedAt: '2026-09-15T12:01:00.000Z' }
  assert.equal(mergeWorkoutSession(local, remote).durationSeconds, 80)
})

test('nova sessão em andamento não é substituída por sessão concluída antiga', () => {
  const completed = { ...base, completionToken: 'completed-token-123', status: 'completed', updatedAt: '2026-09-15T12:05:00.000Z' }
  const fresh = { ...base, completionToken: 'fresh-session-token', status: 'in_progress', updatedAt: '2026-09-15T12:04:00.000Z' }
  assert.equal(mergeWorkoutSession(fresh, completed).completionToken, fresh.completionToken)
})

test('serialização envia somente o contrato persistível', () => {
  assert.deepEqual(serializeWorkoutSession({ ...base, ignored: 'value' }), {
    activeDayIndex: 0,
    activeExerciseIndex: 1,
    setLogs: base.setLogs,
    cardioLogs: base.cardioLogs,
    effort: 'Moderado',
    sessionNotes: '',
    durationSeconds: 42,
    timerStartedAt: '',
    updatedAt: '2026-09-15T12:00:00.000Z',
  })
})

test('série aceita apenas repetições realizadas como inteiro positivo', () => {
  for (const value of ['1', '12', ' 08 ']) assert.equal(isValidWorkoutSetRepetitions(value), true)
  for (const value of ['', '0', '-2', '1.5', 'abc', '1e3']) assert.equal(isValidWorkoutSetRepetitions(value), false)
})
