// Saltroad's marks (docs/games/dc-saltroad.md "The look"), in the shape of wlMarks.tsx: 24 × 24 like the type marks.
// Water (a drop), Legend (a sun-disc), Omen (an eye), the camel slot (empty or full), the set mark (a sun-disc over a
// dune line), the keyword tags' marks (TRAIL, MIRAGE, OFFER, CACHE, ALIGN) and the Vow meter (LOCKED with its progress,
// then VOW KEPT). Colours come from the tokens (the skin's indigo ink and gold leaf); House colours from CORPS.
import type React from 'react'
import { useLayoutEffect, useRef } from 'react'
import { color, font } from './tokens'
import { BONE, CORPS, CORPS_HEX, SALT_GOLD, SALT_NIGHT } from './wlLook'
import { wlCardOrNull } from '../../data/dcWolCards'
import { SR_MASTERS, SR_NO_HOUSE } from '../../data/dcSaltroadCards'

type MarkProps = { size?: number; color?: string }
const svg = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, style: { flex: 'none' } as const })

/** Saltroad's lapis and its tag grounds, by keyword (each a mark and a word, like War of Light's W2 tags). */
export const SR_TAG = { trail: '#7a5cb8', mirage: '#9a82c9', offer: '#b4521f', cache: '#8a6a14', align: '#2f4f9e', caravan: '#6b4a2e', lapis: '#2f4f9e' } as const

/** Water: a drop. */
export function WaterMark({ size = 12, color: f = '#3f8fd0' }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <path d="M12 2.4C9 7.2 5.6 10.8 5.6 15a6.4 6.4 0 0 0 12.8 0c0-4.2-3.4-7.8-6.4-12.6z" fill={f} stroke={color.ink} strokeWidth={2} strokeLinejoin="round" />
      <path d="M9.2 15.4a2.9 2.9 0 0 0 2.4 2.8" fill="none" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" opacity={0.85} />
    </svg>
  )
}

/** The sun-disc's twelve short rays round a ring (Legend and the set mark). */
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 30 * Math.PI) / 180
  const p = (r: number) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`
  return `M${p(8)}L${p(10.8)}`
}).join('')

/** Legend: a sun-disc, gold leaf with a ring of rays. */
export function LegendMark({ size = 12, color: f = color.gold }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <path d={RAYS} stroke={color.ink} strokeWidth={2} strokeLinecap="round" />
      <circle cx="12" cy="12" r="6.2" fill={f} stroke={color.ink} strokeWidth={2} />
      <circle cx="12" cy="12" r="2.6" fill="none" stroke={color.ink} strokeWidth={1.3} />
    </svg>
  )
}

/** Omen: an eye. */
export function OmenMark({ size = 12, color: f = color.card }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <path d="M1.8 12C4.6 7.2 8 5.2 12 5.2s7.4 2 10.2 6.8C19.4 16.8 16 18.8 12 18.8S4.6 16.8 1.8 12z" fill={f} stroke={color.ink} strokeWidth={2} strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3.8" fill={SR_TAG.lapis} stroke={color.ink} strokeWidth={1.6} />
      <circle cx="12" cy="12" r="1.4" fill={color.ink} />
    </svg>
  )
}

/** A camel slot in the Caravan: full (a camel's hump on a gold ground) or empty (dashed). */
export function CamelSlot({ size = 12, full }: { size?: number; full: boolean }) {
  return (
    <svg {...svg(size)}>
      <rect x="1.6" y="1.6" width="20.8" height="20.8" rx="4" fill={full ? color.gold : 'none'} stroke={color.ink} strokeWidth={full ? 2 : 1.6} strokeDasharray={full ? undefined : '3 2.2'} />
      {full ? <path d="M4.5 16.5c1.2-1.4 2.2-5.2 4.6-5.2 1.6 0 2 1.8 3 1.8s1.6-3.6 3.8-3.6c1.4 0 1.6 1.6 2.6 1.6l1 1.2-1.6.6v3.6M7.4 16.5v3M16.6 16.5v3" fill="none" stroke={color.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /> : null}
    </svg>
  )
}

/** Saltroad's set mark: a sun-disc over a dune line. `onInk`: on a dark ground. */
export function SaltSetMark({ size = 14, onInk }: { size?: number; onInk?: boolean }) {
  const line = onInk ? color.card : color.ink
  return (
    <svg {...svg(size)}>
      <path d="M12 2.2v2.2M5.1 5.1l1.5 1.5M18.9 5.1l-1.5 1.5M2.4 11.6h2.2M19.4 11.6h2.2" stroke={line} strokeWidth={1.8} strokeLinecap="round" />
      <circle cx="12" cy="12.2" r="5.6" fill={color.gold} stroke={line} strokeWidth={1.8} />
      <path d="M1.6 21.4c3.4-4.2 6.6-4.6 10-2.2 3.2 2.2 6.6 1.8 10.8-1.6v3.8z" fill={onInk ? '#c8714a' : '#d9b77a'} stroke={line} strokeWidth={1.8} strokeLinejoin="round" />
    </svg>
  )
}

/** TRAIL: footprints, one after the other. */
export function TrailMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg {...svg(size)} fill={c}>
      <ellipse cx="7.6" cy="15.6" rx="2.8" ry="4" transform="rotate(-14 7.6 15.6)" />
      <circle cx="5.8" cy="9.8" r="1.2" /><circle cx="8.6" cy="9.4" r="1.2" />
      <ellipse cx="16.4" cy="9.6" rx="2.8" ry="4" transform="rotate(14 16.4 9.6)" />
      <circle cx="15" cy="3.8" r="1.2" /><circle cx="17.8" cy="4.2" r="1.2" />
    </svg>
  )
}

/** MIRAGE: a shimmer over the sand, three wavering lines and a city's outline. */
export function MirageMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg {...svg(size)} fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 11V7.5l2-2 2 2V11M10 11V4l2-2 2 2v7M16 11V7.5l2-2 2 2V11" />
      <path d="M2 15c2-1.4 4-1.4 6 0s4 1.4 6 0 4-1.4 6 0M4 19.5c1.6-1.1 3.2-1.1 4.8 0s3.2 1.1 4.8 0 3.2-1.1 4.8 0" />
    </svg>
  )
}

/** OFFER: a flame on an altar. */
export function OfferMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg {...svg(size)}>
      <path d="M12 2.6c1 3 4.6 4.6 4.6 8.6a4.6 4.6 0 0 1-9.2 0c0-2.2 1.2-3.4 2.2-4.4.2 1.6.8 2.4 1.6 2.8-.4-2.6.2-4.8.8-7z" fill={c} />
      <path d="M4 17h16M6 20.6h12" stroke={c} strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  )
}

/** CACHE: a sealed jar. */
export function CacheMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg {...svg(size)} fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round">
      <path d="M8.4 3h7.2M9.4 3v2.6C6.6 6.8 5 9.2 5 12.6 5 17.6 8 21 12 21s7-3.4 7-8.4c0-3.4-1.6-5.8-4.4-7V3" />
      <path d="M8 13h8" strokeLinecap="round" />
    </svg>
  )
}

/** ALIGN: three stones in a row on a line. */
export function AlignMark({ size = 12, color: c = color.white }: MarkProps) {
  return (
    <svg {...svg(size)} fill={c}>
      <path d="M5 4l3 4-3 4-3-4zM12 4l3 4-3 4-3-4zM19 4l3 4-3 4-3-4z" />
      <path d="M2 17h20" stroke={c} strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  )
}

/** A lock (the Vow not yet kept). */
export function LockMark({ size = 12, color: c = color.card }: MarkProps) {
  return (
    <svg {...svg(size)} fill="none" stroke={c} strokeWidth={2.4} strokeLinejoin="round">
      <rect x="4.5" y="10.5" width="15" height="11" rx="2" fill={c} />
      <path d="M8 10.5V7.4a4 4 0 0 1 8 0v3.1" strokeLinecap="round" />
    </svg>
  )
}

/** The Vow meter: LOCKED with its progress (n / N and a pip for each step), then VOW KEPT on gold. `compact`: the
 *  pips and n/N alone (the Master's place, 64 wide). */
export function VowMeter({ at, n, kept, compact, style }: { at: number; n: number; kept: boolean; compact?: boolean; style?: React.CSSProperties }) {
  const pips = Math.max(1, Math.min(n, 8))
  const done = Math.round((Math.min(at, n) / Math.max(1, n)) * pips)
  if (kept) {
    return (
      <span data-dc="vow" aria-label="Vow kept" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, height: compact ? 18 : 22, padding: compact ? '0 4px' : '0 7px', boxSizing: 'border-box', borderRadius: 11,
        background: color.gold, color: color.ink, border: '1.5px solid ' + color.ink, fontFamily: font.display, fontSize: compact ? 11 : 13, letterSpacing: '.05em', lineHeight: 1, whiteSpace: 'nowrap', ...style }}>
        <LegendMark size={compact ? 11 : 13} color={color.card} />VOW KEPT
      </span>
    )
  }
  return (
    <span data-dc="vow" aria-label={`Vow locked: ${Math.min(at, n)} of ${n}`} style={{ display: 'inline-flex', alignItems: 'center', gap: compact ? 3 : 5, height: compact ? 18 : 22, padding: compact ? '0 4px' : '0 7px', boxSizing: 'border-box', borderRadius: 11,
      background: color.ink, color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: compact ? 10 : 11.5, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', ...style }}>
      <LockMark size={compact ? 9 : 11} />
      {compact ? null : <span>LOCKED</span>}
      <span style={{ display: 'inline-flex', gap: 1.5 }}>
        {Array.from({ length: pips }, (_, i) => <i key={i} style={{ width: compact ? 4 : 5, height: compact ? 7 : 8, borderRadius: 1, background: i < done ? color.gold : 'transparent', boxShadow: 'inset 0 0 0 1px ' + color.gold }} />)}
      </span>
      <span>{Math.min(at, n)}/{n}</span>
    </span>
  )
}

/** A seat's Vow badge (in War of Light's crown's place): the Master's House colour, filled once the Vow is kept, dashed
 *  while it is locked. */
export function VowBadge({ house, kept, label }: { house: keyof typeof CORPS_HEX; kept: boolean; label: string }) {
  const hx = CORPS_HEX[house]
  return (
    <span key={kept ? 'kept' : 'locked'} className="dc-anim dc-pop dc-ease-snap" data-dc="vowBadge" aria-label={label} style={{ ['--d' as string]: '160ms', position: 'absolute', right: -5, bottom: -5, width: 17, height: 17, borderRadius: '50%', boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, background: kept ? hx.hex : color.card, border: '1.5px ' + (kept ? 'solid' : 'dashed') + ' ' + color.ink }}>
      {kept ? <LegendMark size={11} color={color.gold} /> : <LockMark size={9} color={color.ink} />}
    </span>
  )
}

// ── The Houses' glyphs, the art panes and the Masters' discs (no pictures yet: drawn from the House) ─────────────

type SrHouse = 'wardens' | 'runners' | 'embers' | 'ledgers'
/** Each House's glyph, 24 × 24: the Stone Well's arch, the Dunerunners' crescent over a dune, the Embers' flame, the
 *  Ledgers' holed coin. A Calamity's is an open eye. (Even-odd fill: the hole and the pupil show the ground.) */
export const HOUSE_PATH: Record<SrHouse | 'calamity', string> = {
  wardens: 'M4 21V11h2V8.2l6-5.2 6 5.2V11h2v10h-5.4v-4.6a2.6 2.6 0 0 0-5.2 0V21z',
  runners: 'M2 20.6c3.2-5 7-7 11-6.2 3.3.6 5.6 2.6 9 6.2zM15.4 3.2a5.2 5.2 0 1 0 5.4 7.6 4.2 4.2 0 1 1-5.4-7.6z',
  embers: 'M12 2.2c.7 3.3 3.1 5 4.7 7.6 1.3 2.2 1.7 4.2 1.3 6.2a6 6 0 0 1-12 0c0-2.6 1.4-4.4 2.6-6 .4 1.6 1.2 2.6 2.4 3-.4-3.4 0-7.6 1-10.8z',
  ledgers: 'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18zM9.6 9.6v4.8h4.8V9.6z',
  calamity: 'M1.8 12C5 6.8 8.4 5 12 5s7 1.8 10.2 7C19 17.2 15.6 19 12 19S5 17.2 1.8 12zM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 1 0 0-7.2z',
}

/** A Saltroad card's art pane while it has no picture (salt skin only): rays in its House's colours (a pair card's two),
 *  night for a Calamity, sand for a card of no House; the glyph to draw on it, and its fill. Null for any other card. */
export function srArt(id: string): { a: string; b: string; glyph: string; fill: string } | null {
  if (!id.startsWith('sr')) return null
  const master = SR_MASTERS.find(m => m.id === id)
  const card = master ? null : wlCardOrNull(id)
  if (!master && !card) return null
  if (card?.superVillain || id.startsWith('src')) return { a: SALT_NIGHT, b: '#2a2e57', glyph: HOUSE_PATH.calamity, fill: SALT_GOLD }
  const house = (master?.wl.colour ?? card?.wl?.colour) as SrHouse | undefined
  if (!house || !(house in HOUSE_PATH) || SR_NO_HOUSE.has(id)) return { a: '#e6d3a6', b: BONE, glyph: '', fill: '' }
  const pair = card?.wl?.pair as SrHouse | undefined
  const two = pair && pair in HOUSE_PATH && pair !== house ? pair : undefined
  return { a: CORPS[house].cc, b: two ? CORPS[two].cc : `color-mix(in oklch, ${CORPS[house].cc} 55%, ${BONE})`, glyph: HOUSE_PATH[house], fill: BONE }
}

/** A Caravan Master on a seat (they have no pictures yet): a disc in their House's colour, its glyph faint behind the
 *  first two letters of their name, so seats of one House still tell apart. */
export function SrMasterDisc({ id, size, away }: { id: string; size: number; away?: boolean }) {
  const m = SR_MASTERS.find(x => x.id === id)
  const house = (m?.wl.colour ?? 'wardens') as SrHouse
  const c = CORPS[house], deep = CORPS_HEX[house]
  const word = (m?.name ?? '?').split(/[\s,]+/).find(w => !['Old', 'The', 'the', 'of'].includes(w)) ?? '?'
  return (
    <div role="img" aria-label={m?.name ?? 'Caravan Master'} style={{ width: size, height: size, flex: 'none', position: 'relative', borderRadius: '50%', boxSizing: 'border-box', overflow: 'hidden',
      border: '2px ' + (away ? 'dashed' : 'solid') + ' ' + color.ink, background: `radial-gradient(circle at 50% 36%, ${c.cc}, ${deep.hex} 78%)`,
      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg viewBox="0 0 24 24" aria-hidden style={{ position: 'absolute', width: '86%', height: '86%', opacity: 0.32 }}><path d={HOUSE_PATH[house]} fill={deep.light ? color.ink : BONE} fillRule="evenodd" /></svg>
      <span style={{ position: 'relative', fontFamily: font.display, fontSize: Math.round(size * 0.44), lineHeight: 1, letterSpacing: '.02em', color: deep.light ? '#1d1a2b' : BONE, textShadow: deep.light ? undefined : '0 1px 0 rgba(20,16,34,.6)' }}>{word.slice(0, 2)}</span>
    </div>
  )
}

/** A name on one line that shrinks to fit its box (down to `min`) before it is ever cut short. */
export function SrFitName({ text, base, min = 8, style }: { text: string; base: number; min?: number; style?: React.CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let fs = base
    el.style.fontSize = fs + 'px'
    while (fs > min && el.scrollWidth > el.clientWidth + 0.5) { fs -= 0.5; el.style.fontSize = fs + 'px' }
  })
  return <span ref={ref} style={{ display: 'block', minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: base, ...style }}>{text}</span>
}

/** A House's glyph as a mark (a full card's header, in the type mark's place): in its colour, outlined in ink; a
 *  Calamity's eye in gold. */
export function HouseMark({ house, size = 24 }: { house: SrHouse | 'calamity'; size?: number }) {
  return (
    <svg {...svg(size)}>
      <path d={HOUSE_PATH[house]} fill={house === 'calamity' ? SALT_GOLD : CORPS[house].cc} fillRule="evenodd" stroke={house === 'calamity' ? SALT_GOLD : color.ink} strokeWidth={house === 'calamity' ? 0.6 : 1.6} strokeLinejoin="round" />
    </svg>
  )
}
