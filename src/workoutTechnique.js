export const WORKOUT_TECHNIQUE_COLORS = [
  { id: 'teal', label: 'Verde-água' },
  { id: 'blue', label: 'Azul' },
  { id: 'amber', label: 'Âmbar' },
  { id: 'coral', label: 'Coral' },
  { id: 'violet', label: 'Violeta' },
  { id: 'slate', label: 'Cinza' },
]

export function normalizeWorkoutTechniqueName(value) {
  return String(value || '').slice(0, 28)
}

export function normalizeWorkoutTechniqueColor(value) {
  return WORKOUT_TECHNIQUE_COLORS.some((color) => color.id === value) ? value : 'teal'
}

export function getWorkoutTechniqueBadge(block) {
  const name = normalizeWorkoutTechniqueName(block?.techniqueName).trim()
  return name ? { name, color: normalizeWorkoutTechniqueColor(block?.techniqueColor) } : null
}
