const WEEKDAY_ROOTS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']

function normalizeWeekdayLabel(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function getLocalWeekdayIndex(date = new Date()) {
  const candidate = date instanceof Date ? date : new Date(date)
  return Number.isNaN(candidate.getTime()) ? -1 : candidate.getDay()
}

export function getWorkoutWeekdayIndex(label) {
  const words = normalizeWeekdayLabel(label).split(' ')
  const matches = WEEKDAY_ROOTS.map((root, index) => words.includes(root) ? index : -1).filter(index => index >= 0)
  return matches.length === 1 ? matches[0] : -1
}

// Match a completed session to its prescribed day, not the weekday it was performed.
export function findCompletedWorkoutDayLog(logs, workout, days, dayIndex, weekStart) {
  const start = new Date(weekStart)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 7)
  const normalize = value => normalizeWeekdayLabel(value)
  const candidates = (Array.isArray(logs) ? logs : []).filter(log => {
    if (!log || log.endedEarly || String(log.workoutId || '') !== String(workout?.id || '')) return false
    const date = new Date(log.completedAt || log.createdAt || '')
    return date >= start && date < end
  }).sort((a, b) => new Date(b.completedAt || b.createdAt) - new Date(a.completedAt || a.createdAt))
  return candidates.find(log => {
    const title = String(log.title || '')
    const suffix = title.includes(' · ') ? normalize(title.split(' · ').at(-1)) : ''
    if (suffix) {
      const matching = days.map((day, index) => ({ day, index })).filter(({ day }) =>
        [day.day, day.focus].some(label => label && normalize(label) === suffix))
      return matching.length === 1 && matching[0].index === dayIndex
    }
    const notes = normalize(log.notes)
    const matching = days.map((day, index) => ({ day, index })).filter(({ day }) => {
      const exercises = Array.isArray(day.exercises) ? day.exercises : []
      const names = exercises.map(item => normalize(item.name)).filter(Boolean)
      return names.length > 0 && names.every(name => notes.includes(name))
    })
    return matching.length === 1 && matching[0].index === dayIndex
  }) || null
}

export function getWorkoutRestMessage({ date = new Date(), selectedWeekday, isToday = selectedWeekday === date.getDay(), nextName, nextWeekday } = {}) {
  const today = date.getDay()
  const week = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() - ((today + 6) % 7)) / 604800000)
  const variation = ((week + selectedWeekday) % 4 + 4) % 4
  const todayTitles = [
    'Hoje o único peso é o do travesseiro.',
    'Hoje a recuperação é o seu treino.',
    'Dia de descansar e recarregar.',
    'Hoje é dia de dar uma pausa nos pesos.',
  ]
  const otherTitles = [
    'Dia do travesseiro: sem treino por aqui.',
    'Uma pausa no calendário.',
    'Sem treino programado para este dia.',
    'Dia de recuperação na agenda.',
  ]
  const weekdays = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
  const nextDay = weekdays[nextWeekday]
  const title = (isToday ? todayTitles : otherTitles)[variation]
  if (!nextName || !nextDay) return { title, description: 'Recarregue as energias.' }
  const descriptions = [
    `Recarregue as energias: seu próximo treino é ${nextName}, ${nextDay}.`,
    `Aproveite a pausa. Próximo treino: ${nextName}, ${nextDay}.`,
    `Recupere as energias para ${nextName}, ${nextDay}.`,
    `Seu próximo desafio é ${nextName}, ${nextDay}. Até lá, descanse.`,
  ]
  return { title, description: descriptions[variation] }
}

/**
 * Returns a day index only when its explicit label names today's local weekday
 * and exactly one day matches. Generic labels such as "Dia 1" remain manual.
 */
export function findWorkoutDayIndexForDate(days, date = new Date()) {
  if (!Array.isArray(days) || days.length === 0) return -1
  const weekdayIndex = getLocalWeekdayIndex(date)
  if (weekdayIndex < 0) return -1

  const weekdayRoot = WEEKDAY_ROOTS[weekdayIndex]
  if (!weekdayRoot) return -1

  const matches = []
  days.forEach((day, index) => {
    const label = normalizeWeekdayLabel(day?.day)
    if (!label) return
    const paddedLabel = ` ${label} `
    if (paddedLabel.includes(` ${weekdayRoot} `)) matches.push(index)
  })

  return matches.length === 1 ? matches[0] : -1
}
