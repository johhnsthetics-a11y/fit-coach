import { useEffect, useState } from 'react'
import './LaunchTransition.css'

// Build 70 - abertura "Traço": o C se desenha, a seta encaixa, F e PRO entram
// e o logo cresce suavemente enquanto a tela do app aparece.
export const LAUNCH_TRANSITION_BUILD = 'coach-fit-pro-launch-transition-build71-20261221'
export const LAUNCH_TRANSITION_DURATION = 2600
export const LAUNCH_TRANSITION_REDUCED_DURATION = 700

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export default function LaunchTransition({ onDone } = {}) {
  const [reduced] = useState(prefersReducedMotion)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDone(true),
      reduced ? LAUNCH_TRANSITION_REDUCED_DURATION : LAUNCH_TRANSITION_DURATION,
    )
    return () => window.clearTimeout(timer)
  }, [reduced])

  useEffect(() => {
    if (done) onDone?.()
  }, [done, onDone])

  if (done) return null

  return (
    <div
      className={reduced ? 'cafp-launch cafp-launch--reduced' : 'cafp-launch'}
      data-build={LAUNCH_TRANSITION_BUILD}
      aria-hidden="true"
    >
      <div className="cafp-launch__glow" />
      <span className="cafp-launch__dot" />
      <svg className="cafp-launch__logo" viewBox="0 0 512 512" role="presentation" focusable="false">
        <defs>
          <linearGradient id="cafpLaunchRing" x1="90" y1="90" x2="430" y2="430" gradientUnits="userSpaceOnUse">
            <stop stopColor="#34d399" />
            <stop offset="1" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="cafpLaunchPro" x1="330" y1="0" x2="470" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#22d3ee" />
            <stop offset="1" stopColor="#34d399" />
          </linearGradient>
          <filter id="cafpLaunchGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path
          className="cafp-launch__ring"
          pathLength="1"
          d="M392 128 A180 180 0 1 0 404 372"
          fill="none"
          stroke="url(#cafpLaunchRing)"
          strokeWidth="44"
          strokeLinecap="round"
          filter="url(#cafpLaunchGlow)"
        />
        <path className="cafp-launch__arrow" d="M383 70 L470 118 L392 176 Z" fill="url(#cafpLaunchRing)" filter="url(#cafpLaunchGlow)" />
        <text className="cafp-launch__f" x="196" y="352" fontSize="250" fontWeight="800" fill="#f8fafc" letterSpacing="-6">F</text>
        <text className="cafp-launch__pro" x="330" y="340" fontSize="112" fontWeight="800" fill="url(#cafpLaunchPro)" fontStyle="italic">PRO</text>
      </svg>
    </div>
  )
}
