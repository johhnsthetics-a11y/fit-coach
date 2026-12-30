export function relativeTime(value, now = Date.now()) {
  const time = new Date(value).getTime()
  if (!Number.isFinite(time)) return ''
  const minutes = Math.max(0, Math.floor((now - time) / 60000))
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  if (minutes < 1440) return `há ${Math.floor(minutes / 60)} h`
  return `há ${Math.floor(minutes / 1440)} d`
}

export function communityInitials(name) {
  return (name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase()
}

export function groupComments(comments) {
  const ids = new Set(comments.map(item => item.id))
  const roots = comments.filter(item => !item.parent_id || !ids.has(item.parent_id))
  return roots.map(item => ({ ...item, replies: comments.filter(reply => reply.parent_id === item.id) }))
}

export function rankingLevel(xp) {
  if (xp >= 2600) return 'Elite Coach Fit'
  if (xp >= 1600) return 'Selo Diamante'
  if (xp >= 900) return 'Selo Ouro'
  if (xp >= 450) return 'Selo Prata'
  return 'Selo Bronze'
}

export function rankingProgress(value) {
  const xp = Math.max(0, Number(value) || 0)
  const levels = [0, 450, 900, 1600, 2600]
  const index = levels.findLastIndex(threshold => xp >= threshold)
  const next = levels[index + 1]
  return {
    level: rankingLevel(xp),
    nextLevel: next === undefined ? null : rankingLevel(next),
    remaining: next === undefined ? 0 : next - xp,
    percent: next === undefined ? 100 : Math.round((xp - levels[index]) / (next - levels[index]) * 100),
  }
}
