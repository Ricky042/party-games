import type { CSSProperties, ReactNode } from 'react'
import { CLOCKTOWER, NIGHT_POOL_RIM, POOL_RIM } from '../tokens'
import { useGameTheme } from '../theme'

/**
 * The lamp pool (HANDOFF_A §4.1): one flat ellipse of lit table under the one thing that needs
 * attention. At most one per screen. Absolutely positioned: `x`/`y` are its centre (default: the
 * centre of the positioned parent). Paint it before the content it sits under. Moves with .pg-pool-move.
 */
export function LampPool({ width, height, x, y, night, className, style, children }: {
  width: number
  height: number
  /** centre, px from the parent's left (default 50%) */
  x?: number
  /** centre, px from the parent's top (default 50%) */
  y?: number
  night?: boolean
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  const { lamp, lightsDown } = useGameTheme()
  const dark = night ?? lightsDown
  const ct = lamp.display === 'cinzel'
  const fill = ct ? (dark ? CLOCKTOWER.poolNight : CLOCKTOWER.pool) : dark ? lamp.nightPool : lamp.pool
  const rim = ct ? `0 0 0 1px ${dark ? 'rgba(194,163,94,.25)' : CLOCKTOWER.brassA}` : dark ? NIGHT_POOL_RIM : POOL_RIM
  return (
    <div aria-hidden={children ? undefined : true} className={className} style={{
      position: 'absolute', width, height, borderRadius: '50%', background: fill, boxShadow: rim, pointerEvents: 'none',
      left: x ?? '50%', top: y ?? '50%', transform: 'translate(-50%, -50%)',
      ...style,
    }}>
      {children}
    </div>
  )
}
