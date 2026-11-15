// The frame every More games banner draws in: 358 × 150 user units, scaled to fill the tile (the tile keeps that
// ratio, so nothing crops). Ids inside a banner carry the game's prefix: each banner is on the page once.
import type { CSSProperties, ReactNode } from 'react'

export const ART_W = 358
export const ART_H = 150

export function ArtSvg({ children }: { children: ReactNode }) {
  return (
    <svg className="ma-art" viewBox={`0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}>
      {children}
    </svg>
  )
}

/** Animation timing for one element: duration and delay in seconds (negative delays start mid-loop). */
export const tm = (d: number, dl = 0): CSSProperties => ({ ['--d' as string]: `${d}s`, ['--dl' as string]: `${dl}s` })

/** A soft cloud of three puffs, its left edge at x. */
export function Cloud({ x, y, w, fill, opacity = 1 }: { x: number; y: number; w: number; fill: string; opacity?: number }) {
  const h = w * 0.32
  return (
    <g fill={fill} opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} />
      <circle cx={x + w * 0.36} cy={y + h * 0.1} r={h * 0.62} />
      <circle cx={x + w * 0.62} cy={y + h * 0.2} r={h * 0.48} />
    </g>
  )
}
