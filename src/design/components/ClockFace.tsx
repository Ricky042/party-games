import { C, T, chalkA, CLOCKTOWER } from '../tokens'
import { useGameTheme } from '../theme'
import { formatClock } from '../utils'

/**
 * Clocktower motif: 120 px dial (r52 ring, 12 ticks), accent hand from the centre to r38
 * at −90° + 360° × elapsedFraction, digits (28 px) below and "left today" under them.
 * `compact` drops the dial and shows digits only.
 */
export function ClockFace({
  secondsLeft, elapsedFraction, caption = 'left today', compact,
}: {
  secondsLeft: number
  elapsedFraction: number
  caption?: string
  compact?: boolean
}) {
  const { lamp } = useGameTheme()
  const urgent = secondsLeft <= 10
  const digits = (
    <span style={{ ...T.clock, fontSize: 28, lineHeight: '32px', marginTop: compact ? 0 : -4, color: urgent ? C.evil : C.chalk, fontWeight: urgent ? 900 : 700 }}>
      {formatClock(secondsLeft)}
    </span>
  )
  if (compact) {
    return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>{digits}<span style={{ ...T.small, color: C.smoke }}>{caption}</span></div>
  }

  const f = Math.max(0, Math.min(1, elapsedFraction))
  const a = (-90 + 360 * f) * Math.PI / 180
  const hx = 60 + 38 * Math.cos(a), hy = 60 + 38 * Math.sin(a)
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const t = (i * 30) * Math.PI / 180
    return { x1: 60 + 46 * Math.cos(t), y1: 60 + 46 * Math.sin(t), x2: 60 + 52 * Math.cos(t), y2: 60 + 52 * Math.sin(t) }
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden>
        <circle cx="60" cy="60" r="52" fill="none" stroke={lamp.display === 'cinzel' ? CLOCKTOWER.brassA : chalkA(0.12)} strokeWidth={lamp.display === 'cinzel' ? 1.5 : 2} />
        {ticks.map((t, i) => <line key={i} {...t} stroke={chalkA(0.35)} strokeWidth="2" />)}
        <line x1="60" y1="60" x2={hx} y2={hy} stroke={lamp.accent} strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="60" cy="60" r="4" fill={lamp.accent} />
      </svg>
      {digits}
      <span style={{ ...T.small, color: C.smoke }}>{caption}</span>
    </div>
  )
}
