// War of Light's marks (final_A/dc-pass/README_ROUND_W.md W2, W3, W9; paths from design/dcp-w1.js), 24 × 24 like the
// type marks: Fallen (a torn card), Reborn (a sprout from a ring), Mill (two waves), Delirium (four shapes), Stays (a
// card on a stand), the commander's crown, and the set mark (a lantern ring in the six main Corps colours).
import { color } from './tokens'

type MarkProps = { size?: number; color?: string }
const svg = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, style: { flex: 'none' } as const })

/** Fallen: a card torn in two halves. */
export function FallenMark({ size = 12, color: f = '#ff7062' }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <g fill={f} stroke={color.ink} strokeWidth={1.8} strokeLinejoin="round">
        <path d="M3.5 3h7l-1.6 3.6 2 3.2-2 3.4 1.4 3.6-1 4.2H3.5z" transform="rotate(-9 7 12)" />
        <path d="M14 3h6.5v18h-7.2l1-4.2-1.4-3.6 2-3.4-2-3.2z" transform="rotate(9 17 12)" />
      </g>
    </svg>
  )
}

/** Reborn: a sprout out of a white ring. */
export function RebornMark({ size = 12 }: { size?: number }) {
  return (
    <svg {...svg(size)}>
      <path d="M12 12.6V6.5" stroke={color.ink} strokeWidth={2.2} strokeLinecap="round" />
      <g fill="#2e9e48" stroke={color.ink} strokeWidth={1.7} strokeLinejoin="round">
        <path d="M12 8.6C8.4 8.6 6.2 6.6 6.2 3.6c3.6 0 5.8 2 5.8 5z" />
        <path d="M12 7.6c0-3 2.2-5 5.8-5 0 3-2.2 5-5.8 5z" />
      </g>
      <circle cx="12" cy="17.2" r="4.6" fill={color.white} stroke={color.ink} strokeWidth={2.2} />
    </svg>
  )
}

/** Mill: two waves. */
export function MillMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg {...svg(size)} fill="none" stroke={c} strokeWidth={2.5} strokeLinecap="round">
      <path d="M2 9c2.4-3 5-3 7.4 0s5 3 7.4 0 3.8-2.4 5.2-1.4M2 16.5c2.4-3 5-3 7.4 0s5 3 7.4 0 3.8-2.4 5.2-1.4" />
    </svg>
  )
}

/** Delirium: four shapes (a circle, a diamond, a square, a triangle). */
export function DeliriumMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg {...svg(size)} fill={c}>
      <circle cx="6.8" cy="6.8" r="4" />
      <path d="M17.2 2.4l4.4 4.4-4.4 4.4-4.4-4.4z" />
      <rect x="2.9" y="13" width="7.8" height="7.8" rx="1" />
      <path d="M17.2 12.6l4.6 8.2h-9.2z" />
    </svg>
  )
}

/** Stays: a card on a stand (it stays in front of you). */
export function StaysMark({ size = 12, color: c = color.card }: MarkProps) {
  return (
    <svg {...svg(size)} fill="none" stroke={c} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round">
      <rect x="6.5" y="2.5" width="11" height="13.5" rx="1.5" />
      <path d="M12 16v4.5M5 21h14" />
    </svg>
  )
}

/** The commander's crown. */
export function CommanderMark({ size = 12, fill = color.gold }: { size?: number; fill?: string }) {
  return (
    <svg {...svg(size)}>
      <path d="M3.6 18.2L2.6 7.4l5.1 4.1L12 3.8l4.3 7.7 5.1-4.1-1 10.8z" fill={fill} stroke={color.ink} strokeWidth={2} strokeLinejoin="round" />
      <path d="M3.6 21.2h16.8" stroke={color.ink} strokeWidth={2.2} strokeLinecap="round" />
    </svg>
  )
}

/** The six main Corps' arcs on the set mark, in order round the ring from the top. */
const RING = ['#e8b416', '#5a4a3a', '#c8141e', '#ffffff', '#2a7fd4', '#c2389b']

/** War of Light's set mark: a lantern ring in the six main Corps colours on an ink ring, with a handle (W9). */
/** `onInk`: on a dark ground (the backing ring and the lantern top in the card's colour, so the ring keeps its shape). */
export function WolSetMark({ size = 14, onInk }: { size?: number; onInk?: boolean }) {
  const cx = 12, cy = 13.5, r = 8
  const at = (deg: number) => [(cx + r * Math.cos(deg * Math.PI / 180)).toFixed(2), (cy + r * Math.sin(deg * Math.PI / 180)).toFixed(2)]
  return (
    <svg {...svg(size)}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={onInk ? color.card : color.ink} strokeWidth={5.4} />
      <g fill="none" strokeWidth={2.8}>
        {RING.map((c, i) => {
          const [x0, y0] = at(-90 + 60 * i + 4)
          const [x1, y1] = at(-90 + 60 * i + 56)
          return <path key={i} d={`M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`} stroke={c} />
        })}
      </g>
      <path d="M8 2.2h8l-1.6 4.6H9.6z" fill={onInk ? color.card : color.ink} stroke={onInk ? color.ink : color.card} strokeWidth={1.3} strokeLinejoin="round" />
    </svg>
  )
}

/** Lantern Forge: a Power Battery (a lantern body with a ring of charge bars), the Battery's mark. */
export function BatteryMark({ size = 12, color: f = '#9be6ad' }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <path d="M8 2.5h8v2.5h2.5v16.5h-13V5H8z" fill={color.ink} stroke={color.ink} strokeWidth={1.4} strokeLinejoin="round" />
      <rect x="7.5" y="16" width="9" height="3" rx="0.6" fill={f} />
      <rect x="7.5" y="11.5" width="9" height="3" rx="0.6" fill={f} />
      <rect x="7.5" y="7" width="9" height="3" rx="0.6" fill={f} opacity={0.45} />
    </svg>
  )
}

// ── War of Light Balanced's keyword marks (docs/games/dc-war-of-light-rework.md): Will, Recall, Delve, Entomb, Ember and
// the Construct's three pips, drawn like the rest: 24 × 24, an ink line, a filled shape.

/** Will: a ring's flame, a green teardrop on a lantern ring. */
export function WillMark({ size = 12, color: f = '#9be6ad' }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <circle cx="12" cy="12" r="9" fill="none" stroke={f} strokeWidth={2.4} />
      <path d="M12 5.5c3 3.2 4.6 5.4 4.6 8a4.6 4.6 0 0 1-9.2 0c0-2.6 1.6-4.8 4.6-8z" fill={f} stroke={color.ink} strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  )
}

/** Recall: a card pulled back up out of a pile (a curved arrow under a card). */
export function RecallMark({ size = 12, color: f = color.white }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <rect x="8" y="3" width="9" height="12" rx="1.6" fill={f} stroke={color.ink} strokeWidth={1.6} />
      <path d="M4 20c0-3 2.4-5.4 6-5.4" fill="none" stroke={f} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M4 20h12" fill="none" stroke={f} strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  )
}

/** Delve: a pickaxe-like chevron cutting down into a pile. */
export function DelveMark({ size = 12, color: f = color.white }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <path d="M4 5h16M7 5l5 14 5-14" fill="none" stroke={f} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 21h16" stroke={f} strokeWidth={2} strokeLinecap="round" />
    </svg>
  )
}

/** Entomb: a card sinking into a slab (the Crypt's lid). */
export function EntombMark({ size = 12, color: f = color.white }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <rect x="7" y="2.5" width="10" height="11" rx="1.6" fill={f} stroke={color.ink} strokeWidth={1.6} />
      <path d="M3 15.5h18v5.5H3z" fill={color.ink} stroke={f} strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  )
}

/** Ember: a spark, a flame that still glows after the card is gone. */
export function EmberMark({ size = 12, color: f = '#ffb44a' }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <path d="M12 2.5c1 4 6 6 6 11.2A6 6 0 0 1 6 13.7c0-2.2 1.2-3.6 2.6-5 .2 1.6.9 2.4 1.8 2.8C10 8.4 10.6 5.4 12 2.5z" fill={f} stroke={color.ink} strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  )
}

/** Construct: three pips (the Battery's three slots), `on` of them lit. */
export function ConstructPips({ on = 0, size = 8, lit = '#9be6ad', off = 'rgba(255,255,255,.35)' }: { on?: number; size?: number; lit?: string; off?: string }) {
  return (
    <span aria-hidden style={{ display: 'inline-flex', gap: 2, flex: 'none' }}>
      {[0, 1, 2].map(i => <span key={i} style={{ width: size, height: size, borderRadius: 2, boxSizing: 'border-box', background: i < on ? lit : 'transparent', border: '1.5px solid ' + (i < on ? color.ink : off) }} />)}
    </span>
  )
}
