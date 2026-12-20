import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { getXpEligibleWorkoutLogs, getWorkoutLogDailyKey, getProductDateKey } from '../src/studentRewardLedger.js'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const STUDENT = '11111111-1111-4111-8111-111111111111'
const WORKOUT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const WORKOUT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

let seq = 0
const log = (workoutId, at, extra = {}) => ({
  id: `log-${++seq}`,
  studentId: STUDENT,
  workoutId,
  title: `Treino ${workoutId === WORKOUT_A ? 'A' : 'B'} · Dia`,
  completedAt: at,
  completionToken: `token-${++seq}`,
  ...extra,
})

// Mirrors buildStudentRewardStats: 80 XP per eligible workout, +120 at 3 per week, +300 at 12 per month.
function rewardXp(logs, now = new Date('2026-12-18T15:00:00Z')) {
  const eligible = getXpEligibleWorkoutLogs(logs, STUDENT)
  const weeks = new Map()
  const months = new Map()
  let xp = eligible.length * 80
  for (const item of eligible) {
    const dayKey = getProductDateKey(new Date(item.completedAt))
    const day = new Date(`${dayKey}T12:00:00Z`)
    day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
    const week = day.toISOString().slice(0, 10)
    const month = dayKey.slice(0, 7)
    const w = (weeks.get(week) || 0) + 1
    weeks.set(week, w)
    const m = (months.get(month) || 0) + 1
    months.set(month, m)
    if (w === 3) xp += 120
    if (m === 12) xp += 300
  }
  return { xp, count: eligible.length, eligible }
}

test('mesmo treino 2x no mesmo dia conta XP uma vez', () => {
  const logs = [
    log(WORKOUT_A, '2026-12-18T11:00:00-03:00'),
    log(WORKOUT_A, '2026-12-18T19:30:00-03:00'),
  ]
  const result = rewardXp(logs)
  assert.equal(result.count, 1)
  assert.equal(result.xp, 80)
  assert.equal(getWorkoutLogDailyKey(logs[0], STUDENT), getWorkoutLogDailyKey(logs[1], STUDENT))
})

test('treinos diferentes no mesmo dia somam XP normalmente', () => {
  const result = rewardXp([
    log(WORKOUT_A, '2026-12-18T08:00:00-03:00'),
    log(WORKOUT_B, '2026-12-18T18:00:00-03:00'),
  ])
  assert.equal(result.count, 2)
  assert.equal(result.xp, 160)
})

test('mesmo treino em dias diferentes conta XP em cada dia', () => {
  const result = rewardXp([
    log(WORKOUT_A, '2026-12-17T10:00:00-03:00'),
    log(WORKOUT_A, '2026-12-18T10:00:00-03:00'),
  ])
  assert.equal(result.count, 2)
  assert.equal(result.xp, 160)
})

test('a mesma conclusão salva duas vezes (mesmo completion token) continua contando uma vez', () => {
  const first = log(WORKOUT_A, '2026-12-18T10:00:00-03:00')
  const copy = { ...first, id: 'copied-log' }
  const result = rewardXp([first, copy])
  assert.equal(result.count, 1)
  assert.equal(result.xp, 80)
})

test('completion token gravado nas notes também é respeitado', () => {
  const a = { id: 'a', studentId: STUDENT, workoutId: WORKOUT_A, completedAt: '2026-12-18T10:00:00-03:00', notes: 'ok [coachfitpro-completion:abc]' }
  const b = { ...a, id: 'b' }
  assert.equal(rewardXp([a, b]).count, 1)
})

test('treino repetido no mesmo dia não libera o bônus semanal antes da hora', () => {
  const result = rewardXp([
    log(WORKOUT_A, '2026-12-15T07:00:00-03:00'),
    log(WORKOUT_B, '2026-12-15T10:00:00-03:00'),
    log(WORKOUT_A, '2026-12-15T20:00:00-03:00'),
  ])
  assert.equal(result.count, 2)
  assert.equal(result.xp, 160) // sem +120: só 2 treinos reais na semana
})

test('treino encerrado antes (endedEarly) nunca conta XP', () => {
  const result = rewardXp([log(WORKOUT_A, '2026-12-18T10:00:00-03:00', { endedEarly: true })])
  assert.equal(result.xp, 0)
})

test('logs de outro aluno são ignorados', () => {
  const result = rewardXp([log(WORKOUT_A, '2026-12-18T10:00:00-03:00', { studentId: 'outro' })])
  assert.equal(result.xp, 0)
})

test('fuso do produto: 21h de Brasília continua sendo o mesmo dia', () => {
  const evening = log(WORKOUT_A, '2026-12-18T21:00:00-03:00')
  const morning = log(WORKOUT_A, '2026-12-18T06:00:00-03:00')
  assert.equal(getWorkoutLogDailyKey(evening, STUDENT), getWorkoutLogDailyKey(morning, STUDENT))
  assert.notEqual(getWorkoutLogDailyKey(evening, STUDENT), getWorkoutLogDailyKey(log(WORKOUT_A, '2026-12-19T06:00:00-03:00'), STUDENT))
})

test('App usa o ledger diário dentro de buildStudentRewardStats', () => {
  const app = read('src/App.jsx')
  assert.match(app, /import \{ getXpEligibleWorkoutLogs \} from '\.\/studentRewardLedger\.js'/)
  assert.match(app, /const logs = getXpEligibleWorkoutLogs\(patientMode \? \[\] : workoutLogs, studentId\)/)
  assert.doesNotMatch(app, /const id = `workout:\$\{studentId\}:\$\{token \|\| log\.id\}`\n {4}if \(seen\.has\(id\)\) continue/)
  assert.match(app, /coach-fit-pro-workout-experience-build70-20261220/)
})
