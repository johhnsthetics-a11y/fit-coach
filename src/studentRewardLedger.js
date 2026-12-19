// Reward ledger helpers.
// XP is rebuilt from persisted workout completions only. A completion earns XP
// once (same completion token never counts twice), and the same workout earns XP
// only once per product day, so finishing the same workout twice on the same day
// never double-counts XP, weekly/monthly bonuses, badges or totals.
export const PRODUCT_TIME_ZONE = 'America/Sao_Paulo'
const PRODUCT_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: PRODUCT_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function getProductDateKey(date = new Date()) {
  const parts = Object.fromEntries(PRODUCT_DATE_FORMATTER.formatToParts(date).map((part) => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function getWorkoutLogCompletionToken(log) {
  return String(log?.completionToken || String(log?.notes || '').match(/\[coachfitpro-completion:([^\]]+)\]/)?.[1] || '')
}

function normalizeWorkoutTitle(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function getWorkoutLogDayKey(log) {
  const at = log?.completedAt ?? log?.completed_at
  const date = new Date(at)
  return at && Number.isFinite(date.getTime()) ? getProductDateKey(date) : ''
}

// Same key for both completions of the same workout on the same product day.
export function getWorkoutLogDailyKey(log, studentId) {
  const dayKey = getWorkoutLogDayKey(log)
  if (!dayKey) return ''
  const workoutKey = String(log?.workoutId ?? log?.workout_id ?? '').trim() || normalizeWorkoutTitle(log?.title)
  if (!workoutKey) return ''
  return `workout-day:${studentId}:${workoutKey}:${dayKey}`
}

// Returns the student's logs that are eligible for XP, oldest first.
export function getXpEligibleWorkoutLogs(workoutLogs = [], studentId) {
  const belongsToStudent = (log) => log && studentId != null
    && String(log.studentId ?? log.student_id) === String(studentId)
  const logs = (Array.isArray(workoutLogs) ? workoutLogs : [])
    .filter((log) => belongsToStudent(log) && !log?.endedEarly)
    .slice()
    .sort((a, b) => new Date(a.completedAt ?? a.completed_at) - new Date(b.completedAt ?? b.completed_at))
  const seenCompletions = new Set()
  const seenWorkoutDays = new Set()
  const eligible = []
  for (const log of logs) {
    const at = log.completedAt ?? log.completed_at
    const date = new Date(at)
    if (!at || !Number.isFinite(date.getTime()) || !log.id) continue
    const token = getWorkoutLogCompletionToken(log)
    const completionId = `workout:${studentId}:${token || log.id}`
    if (seenCompletions.has(completionId)) continue
    const dailyKey = getWorkoutLogDailyKey(log, studentId)
    if (dailyKey) {
      if (seenWorkoutDays.has(dailyKey)) continue
      seenWorkoutDays.add(dailyKey)
    }
    seenCompletions.add(completionId)
    eligible.push({ ...log, completionId, dailyKey })
  }
  return eligible
}
