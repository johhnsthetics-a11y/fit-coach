const KEY = 'coachfitpro-diagnostics-v1'
const allowedSources = new Set(['outer', 'interface'])
const allowedTypes = new Set(['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError'])

export function recordClientFailure(error, source) {
  try {
    const type = allowedTypes.has(error?.name) ? error.name : 'Error'
    const area = allowedSources.has(source) ? source : 'interface'
    const day = new Date().toISOString().slice(0, 10)
    const previous = JSON.parse(window.localStorage.getItem(KEY) || '{}')
    const key = `${day}:${area}:${type}`
    const counts = Object.fromEntries(Object.entries(previous)
      .filter(([entry, count]) => /^\d{4}-\d{2}-\d{2}:(outer|interface):(Error|TypeError|RangeError|ReferenceError|SyntaxError|URIError)$/.test(entry)
        && Number.isSafeInteger(count) && count > 0)
      .sort(([a], [b]) => b.localeCompare(a)).slice(0, 49))
    counts[key] = Math.min(999, (counts[key] || 0) + 1)
    window.localStorage.setItem(KEY, JSON.stringify(counts))
  } catch { /* Diagnostics must never interrupt recovery. */ }
}
