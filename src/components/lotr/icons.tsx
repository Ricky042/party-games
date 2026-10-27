// Duel for Middle-earth, round 2: design's interface icons (U.ICON in final_A/lotr/v2/ui.js), 24 grid, stroke in currentColor.
import type { CSSProperties } from 'react'

const P = {
  table: { s: 26, w: 2.2, d: <path d="M3 6h18M5 6v14M19 6v14M5 10h14" /> },
  map: { s: 26, w: 2.2, j: true, d: <><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></> },
  played: { s: 26, w: 2.2, j: true, d: <><rect x="5" y="7" width="11" height="14" rx="1.5" /><path d="M9 3h9.5A1.5 1.5 0 0 1 20 4.5V17" /></> },
  lm: { s: 26, w: 2.2, j: true, d: <><path d="M6 21V5l2 1 2-1 2 1 2-1 2 1 2-1v16z" /><path d="M10 21v-5h4v5" /></> },
  turn: { s: 20, w: 2.4, d: <path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5" /> },
  back: { s: 20, w: 2.4, j: true, d: <path d="M15 5l-7 7 7 7" /> },
  people: { s: 22, w: 2.2, d: <><circle cx="8" cy="8" r="3" /><circle cx="16" cy="8" r="3" /><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M14.5 14.2c3.6-.6 7.5 1.6 7.5 5.8" /></> },
  dice: { s: 18, w: 2.2, d: <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1" fill="currentColor" /><circle cx="15" cy="15" r="1" fill="currentColor" /><circle cx="15" cy="9" r="1" fill="currentColor" /><circle cx="9" cy="15" r="1" fill="currentColor" /></> },
  crown: { s: 18, w: 2.2, j: true, d: <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" /> },
  swap: { s: 22, w: 2.2, j: true, d: <path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /> },
  views: { s: 24, w: 2.2, d: <path d="M4 7h16M4 12h16M4 17h16" /> },
  eye: { s: 22, w: 2.2, d: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></> },
  x: { s: 22, w: 2.4, d: <path d="M5 5l14 14M19 5L5 19" /> },
  arrow: { s: 14, w: 2.6, j: true, d: <path d="M5 12h14M13 6l6 6-6 6" /> },
} as const
export type IconName = keyof typeof P

export function Icon({ name, size, color, style }: { name: IconName; size?: number; color?: string; style?: CSSProperties }) {
  const p = P[name]
  const s = size ?? p.s
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={p.w} strokeLinecap="round"
      strokeLinejoin={'j' in p ? 'round' : undefined} aria-hidden style={{ display: 'block', flex: 'none', color, ...style }}>
      {p.d}
    </svg>
  )
}

/** Three dots (U.dots): the menu. */
export function Dots() {
  return <span style={{ display: 'flex', gap: 4 }}>{[0, 1, 2].map(i => <i key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: '#F3EEE4' }} />)}</span>
}
