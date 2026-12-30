import { rankingLevel } from './communitySocial'

const finishes = {
  'Selo Bronze': ['#cd8858', '#804728'],
  'Selo Prata': ['#d5e1e8', '#728693'],
  'Selo Ouro': ['#ffd36b', '#a66b15'],
  'Selo Diamante': ['#77e3e7', '#397cbd'],
  'Elite Coach Fit': ['#b6a3ff', '#6541b1'],
}

export default function CommunityBadge({ xp }) {
  const level = rankingLevel(xp)
  const [light, dark] = finishes[level] || finishes['Selo Bronze']
  return <span className="community-level-badge" title={level}>
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M6 2h4l3 6-4 2zM14 2h4l-3 8-4-2z" fill={dark} />
      <circle cx="12" cy="15" r="7.5" fill={light} stroke={dark} strokeWidth="1.4" />
      <path d="m12 10.5 1.4 2.8 3.1.5-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.5-3.1-2.2-2.2 3.1-.5z" fill={dark} />
    </svg>
    <span>{level}</span>
  </span>
}
