// The Rework's drawings (design_handoff_rework/design/rw-parts.js, ported as written): the five power sources and
// Colourless, the subtype marks, the keyword and state marks, the pip coin, the hybrid pip, the wheel of sources played,
// the Power burst, the seat disc, the Training badge, the ↻ tab, the FLIPPED tag and the Mod tab. All 24-unit grids.
import type React from 'react'
import type { RwSource, RwSubtype } from '../../../types/dc'
import { rw, disp, num, body } from './theme'
import { typeColor } from '../tokens'

export type Src = RwSource | 'colourless'
export type Sub = RwSubtype | 'starter' | 'weakness'

/** Sources: fill, second shade (art rays), glyph colour on a pip, the glyph. */
export const SRC: Record<Src, { name: string; c: string; c2: string; g: string; d: string }> = {
  street: { name: 'Street', c: '#e8a33a', c2: '#c9862a', g: rw.ink, d: 'M3 21.5V11h5.2v10.5ZM9.4 21.5V3.5h5.2v18ZM15.8 21.5V7.5H21v14Z' },
  science: { name: 'Science', c: '#2fa6c9', c2: '#1f87a8', g: rw.ink, d: 'M8.3 2.5h7.4v2.2h-1.1v4.4l5.5 10c.7 1.3-.2 2.9-1.7 2.9H5.6c-1.5 0-2.4-1.6-1.7-2.9l5.5-10V4.7H8.3Z' },
  cosmic: { name: 'Cosmic', c: '#4b45c2', c2: '#38329c', g: '#fff', d: 'M12 1.5L14.4 9.6L22.5 12L14.4 14.4L12 22.5L9.6 14.4L1.5 12L9.6 9.6Z' },
  magic: { name: 'Magic', c: '#b8378f', c2: '#932a72', g: '#fff', d: 'M14.8 2.3A10 10 0 1 0 21.7 16.6A8.2 8.2 0 1 1 14.8 2.3Z' },
  metahuman: { name: 'Metahuman', c: '#3d9a4b', c2: '#2c7b38', g: rw.ink, d: 'M14 1.5L4.5 13.6H11L9.6 22.5L19.5 9.8H13Z' },
  colourless: { name: 'Colourless', c: '#a7a49c', c2: '#8a877f', g: rw.ink, d: 'M12 3.2a8.8 8.8 0 1 0 .01 0ZM12 7.6a4.4 4.4 0 1 1-.01 0Z' },
}
/** The wheel's order: Street → Science → Cosmic → Magic → Metahuman → Street. */
export const WHEEL: RwSource[] = ['street', 'science', 'cosmic', 'magic', 'metahuman']

/** Subtypes keep the DC game's shapes; their colour is in the mark and the art's silhouette (call 4). */
export const SUB: Record<Sub, { n: string; c: string; d: string }> = {
  hero: { n: 'Hero', c: typeColor.hero, d: 'M12 1.5L21 4.5V11C21 16.8 17.2 20.6 12 22.5C6.8 20.6 3 16.8 3 11V4.5Z' },
  villain: { n: 'Villain', c: typeColor.villain, d: 'M12 .6L13.66 5.82L17.7 2.13L16.53 7.47L21.87 6.3L18.18 10.34L23.4 12L18.18 13.66L21.87 17.7L16.53 16.53L17.7 21.87L13.66 18.18L12 23.4L10.34 18.18L6.3 21.87L7.47 16.53L2.13 17.7L5.82 13.66L.6 12L5.82 10.34L2.13 6.3L7.47 7.47L6.3 2.13L10.34 5.82Z' },
  superPower: { n: 'Super Power', c: typeColor.superPower, d: 'M12 1.5L22.5 12L12 22.5L1.5 12Z' },
  equipment: { n: 'Equipment', c: typeColor.equipment, d: 'M12 1.5L21.1 6.75V17.25L12 22.5L2.9 17.25V6.75Z' },
  location: { n: 'Location', c: typeColor.location, d: 'M12 2L22 10V22H2V10Z' },
  starter: { n: 'Starter', c: typeColor.starter, d: 'M12 2.5A9.5 9.5 0 1 1 11.99 2.5Z' },
  weakness: { n: 'Weakness', c: typeColor.weakness, d: 'M2 3.5H22L12 21.5Z' },
}
const VPD = 'M12 2.3L14.59 9.24L21.99 9.56L16.18 14.16L18.17 21.29L12 17.2L5.83 21.29L7.82 14.16L2.01 9.56L9.41 9.24Z'

/** Keyword and state marks, stroked. */
export const MARK = {
  transform: 'M4.5 11a7.5 7.5 0 0 1 13.2-4.6M18.5 2.8v4.1h-4.1M19.5 13a7.5 7.5 0 0 1-13.2 4.6M5.5 21.2v-4.1h4.1',
  deploy: 'M12 22s-7-7.2-7-12.4a7 7 0 0 1 14 0C19 14.8 12 22 12 22ZM12 6.6a3 3 0 1 0 .01 0Z',
  ritual: 'M6 2.5h12M6 21.5h12M7.5 2.5c0 5.2 9 5.6 9 9.5s-9 4.3-9 9.5M16.5 2.5c0 5.2-9 5.6-9 9.5s9 4.3 9 9.5',
  mod: 'M12 2.2l8.5 4.9v9.8L12 21.8l-8.5-4.9V7.1ZM12 8.6a3.4 3.4 0 1 0 .01 0Z',
  training: 'M4.5 10.5L12 5.5L19.5 10.5M4.5 15.5L12 10.5L19.5 15.5M4.5 20.5L12 15.5L19.5 20.5',
  mimic: 'M3.5 7.5h11v13h-11ZM9.5 3.5h11v13',
  rampage: 'M3 20.5h18M6 20.5v-5M10 20.5v-8.5M14 20.5V8.5M18 20.5V3.5',
  conquer: 'M5 21.5V2.5M5 3.5h12.5l-3 4 3 4H5',
  corrupt: 'M12 2.5c3.8 5.2 6.5 8.7 6.5 12a6.5 6.5 0 0 1-13 0c0-3.3 2.7-6.8 6.5-12ZM9 15.5l3-2 3 2',
  accelerate: 'M3.5 5l7 7-7 7M12.5 5l7 7-7 7',
  mutate: 'M12 21.5v-8M12 13.5L5 4.5M12 13.5l7-9M3 5.5l2-1 1 2M21 5.5l-2-1-1 2',
  rally: 'M8 11a3 3 0 1 0 .01 0ZM16 11a3 3 0 1 0 .01 0ZM2.5 21c.5-3.5 2.8-5 5.5-5s5 1.5 5.5 5M10.5 21c.5-3.5 2.8-5 5.5-5s5 1.5 5.5 5',
  duo: 'M9 12a5.5 5.5 0 1 0 .01 0ZM15 12a5.5 5.5 0 1 0 .01 0Z',
  attack: 'M3 21L13.5 10.5M10 4.5l9.5 9.5M14.5 3l6.5 6.5-3 1-3.5-3.5Z',
  defend: 'M12 2.5l8 3v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10v-6ZM8 12h8',
  lock: 'M6 10.5h12v11H6ZM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5M12 14.5v3',
  unlock: 'M6 10.5h12v11H6ZM8.5 10.5V7a3.5 3.5 0 0 1 6.8-1.2M12 14.5v3',
  pack: 'M4 7.5h12v14H4ZM8 4.5h12v14',
  clear: 'M4 6.5h16M9 6.5V3.5h6v3M6.5 6.5l1 15h9l1-15',
  flipback: 'M19.5 13a7.5 7.5 0 0 1-13.2 4.6M5.5 21.2v-4.1h4.1M8 9.5l4-4 4 4M12 5.5v8',
  pass: 'M3 12h15M13 6.5L18.5 12L13 17.5M21 4v16',
} as const
export type MarkId = keyof typeof MARK

const svgStyle: React.CSSProperties = { display: 'inline-block', verticalAlign: 'middle', flex: 'none' }

/** A source's glyph, outlined in ink (or filled `col` without an outline). */
export function Glyph({ s, size = 12, col }: { s: Src; size?: number; col?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} style={svgStyle} aria-hidden>
      <path d={SRC[s].d} fill={col || SRC[s].c} fillRule="evenodd" stroke={rw.ink} strokeWidth={col ? 0 : 1.6} strokeLinejoin="round" />
    </svg>
  )
}

/** A keyword or state mark, stroked. */
export function Mark({ k, size = 14, col = rw.ink, sw = 2.2, style }: { k: MarkId; size?: number; col?: string; sw?: number; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} style={{ ...svgStyle, ...style }} aria-hidden>
      <path d={MARK[k]} fill="none" stroke={col} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A glyph placed in a coin's 24 grid. */
const g0 = (s: Src, cx: number, cy: number, sc: number, fill = SRC[s].g) => (
  <g transform={`translate(${cx - 12 * sc} ${cy - 12 * sc}) scale(${sc})`}><path d={SRC[s].d} fill={fill} fillRule="evenodd" /></g>
)

/** A pip: a coin in its source's colour with its glyph. `lit`: matched by a source played this turn (the gold ring).
 *  `hollow`: a source not played yet, on the wheel (dashed, glyph muted; `light` on paper). */
export function Coin({ s, size = 14, lit, hollow, light }: { s: Src; size?: number; lit?: boolean; hollow?: boolean; light?: boolean }) {
  const r = lit ? 8.6 : 10.6
  const dim = light ? rw.muted : rw.mutedOnInk
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} style={svgStyle} aria-hidden>
      {lit ? <circle cx="12" cy="12" r="11.2" fill={rw.gold} stroke={rw.ink} strokeWidth="1.2" /> : null}
      {hollow ? (
        <>
          <circle cx="12" cy="12" r={r} fill="rgba(248,245,236,.10)" stroke={dim} strokeWidth="1.4" strokeDasharray="2.4 2" />
          <g opacity=".75">{g0(s, 12, 12, 0.5, dim)}</g>
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r={r} fill={SRC[s].c} stroke={rw.ink} strokeWidth="1.6" />
          {g0(s, 12, 12, lit ? 0.46 : 0.56)}
        </>
      )}
    </svg>
  )
}

/** The hybrid pip (bridges, always one): a pill 1.75 × as wide, each half a source and its glyph. */
export function Hybrid({ a, b, size = 14, lit }: { a: RwSource; b: RwSource; size?: number; lit?: boolean }) {
  const ins = lit ? 2.6 : 1.2, hh = 24 - ins * 2
  const id = `rwhp-${a}-${b}-${lit ? 1 : 0}`
  return (
    <svg viewBox="0 0 42 24" width={size * 1.75} height={size} style={svgStyle} aria-hidden>
      {lit ? <rect x=".6" y=".6" width="40.8" height="22.8" rx="11.4" fill={rw.gold} stroke={rw.ink} strokeWidth="1.2" /> : null}
      <clipPath id={id}><rect x={ins} y={ins} width={42 - ins * 2} height={hh} rx={hh / 2} /></clipPath>
      <g clipPath={`url(#${id})`}><rect x="0" y="0" width="21" height="24" fill={SRC[a].c} /><rect x="21" y="0" width="21" height="24" fill={SRC[b].c} /></g>
      <path d={`M21 ${ins}V${24 - ins}`} stroke={rw.ink} strokeWidth="1.4" />
      <rect x={ins} y={ins} width={42 - ins * 2} height={hh} rx={hh / 2} fill="none" stroke={rw.ink} strokeWidth="1.6" />
      {g0(a, 11.5, 12, lit ? 0.4 : 0.46)}{g0(b, 30.5, 12, lit ? 0.4 : 0.46)}
    </svg>
  )
}

/** What a card's pips are, for drawing: none, n coins of one source, or the hybrid. */
export interface PipsData { n: number; src: RwSource; hybrid?: [RwSource, RwSource] }

/** A card's pips beside (or under) its price; `lit` rings them while they lower the price. */
export function Pips({ pips, size = 14, lit }: { pips?: PipsData; size?: number; lit?: boolean }) {
  if (!pips || !pips.n) return null
  return (
    <span data-rw={lit ? 'pip-lit' : undefined} style={{ display: 'flex', gap: 2, alignItems: 'center', flex: 'none' }}>
      {pips.hybrid ? <Hybrid a={pips.hybrid[0]} b={pips.hybrid[1]} size={size} lit={lit} />
        : Array.from({ length: pips.n }, (_, i) => <Coin key={i} s={pips.src} size={size} lit={lit} />)}
    </span>
  )
}

/** A subtype's mark in its colour, outlined in ink. */
export function SubMark({ sub, size = 14 }: { sub: Sub; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} style={svgStyle} aria-hidden>
      <path d={SUB[sub].d} fill={SUB[sub].c} stroke={rw.ink} strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  )
}

/** The VP star: white, outlined. */
export function VpMark({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} style={svgStyle} aria-hidden>
      <path d={VPD} fill="#fff" stroke={rw.ink} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

/** The Power burst: a gold star burst with the number, and its word under it. */
export function Burst({ n, size = 76, label = 'POWER', dc }: { n: React.ReactNode; size?: number; label?: string; dc?: string }) {
  return (
    <div data-dc={dc} style={{ flex: 'none', position: 'relative', width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg viewBox="0 0 24 24" width={size} height={size} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <path d={SUB.villain.d} fill={rw.gold} stroke={rw.ink} strokeWidth=".9" strokeLinejoin="round" />
      </svg>
      <b style={{ position: 'relative', fontFamily: "'Bangers', system-ui", fontWeight: 400, fontSize: size * 0.48, lineHeight: 1, color: rw.ink, marginTop: 3 }}>{n}</b>
      {label ? (
        <i style={{ position: 'absolute', bottom: -4, left: '50%', transform: 'translateX(-50%)', ...body(9.5, 700, { lineHeight: 1 }), fontStyle: 'normal', letterSpacing: '.08em',
          background: rw.ink, color: rw.card, padding: '2px 5px', borderRadius: 2, whiteSpace: 'nowrap' }}>{label}</i>
      ) : null}
    </div>
  )
}

/** The wheel: the five sources in their order, joined by a dashed pentagon, the count in the middle. Played coins are
 *  solid with the gold ring; the rest hollow and dashed. `light`: drawn on paper. */
export function Wheel({ lit, size = 72, light, label }: { lit: readonly RwSource[]; size?: number; light?: boolean; label?: string }) {
  const R = size * 0.34, r = size * 0.2, c = size / 2
  const pts = WHEEL.map((s, i) => { const a = (-90 + i * 72) * Math.PI / 180; return [s, c + R * Math.cos(a), c + R * Math.sin(a)] as const })
  const col = light ? rw.muted : rw.mutedOnInk
  const names = lit.map(s => SRC[s].name)
  return (
    <div role="img" aria-label={names.length ? `${names.join(', ')} played this turn` : 'No sources played yet'}
      style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} style={{ overflow: 'visible', display: 'block' }} aria-hidden>
        <polygon points={pts.map(p => p[1].toFixed(1) + ',' + p[2].toFixed(1)).join(' ')} fill="none" stroke={col} strokeWidth="1.2" strokeDasharray="2 2.5" opacity=".7" />
        {pts.map(([s, x, y]) => {
          const on = lit.includes(s)
          return (
            <svg key={s} data-rw={on ? 'wheel:' + s : undefined} x={(x - r).toFixed(1)} y={(y - r).toFixed(1)} width={r * 2} height={r * 2} viewBox="0 0 24 24" style={{ transformBox: 'fill-box', transformOrigin: 'center', overflow: 'visible' }}>
              {on ? <circle cx="12" cy="12" r="11.2" fill={rw.gold} stroke={rw.ink} strokeWidth="1.2" /> : null}
              {on ? <><circle cx="12" cy="12" r="8.6" fill={SRC[s].c} stroke={rw.ink} strokeWidth="1.6" />{g0(s, 12, 12, 0.46)}</>
                : <><circle cx="12" cy="12" r="10.6" fill="rgba(248,245,236,.10)" stroke={col} strokeWidth="1.4" strokeDasharray="2.4 2" /><g opacity=".75">{g0(s, 12, 12, 0.5, col)}</g></>}
            </svg>
          )
        })}
        <text x={c} y={c + size * 0.08} textAnchor="middle" fontFamily="Barlow Condensed" fontWeight="800" fontSize={size * 0.22} fill={light ? rw.ink : rw.card}>{lit.length}</text>
      </svg>
      {label ? (
        <i style={{ position: 'absolute', left: '50%', bottom: -6, transform: 'translateX(-50%)', ...body(9.5, 700, { lineHeight: 1 }), fontStyle: 'normal', letterSpacing: '.08em',
          background: light ? rw.ink : rw.card, color: light ? rw.card : rw.ink, padding: '2px 5px', borderRadius: 2, whiteSpace: 'nowrap' }}>{label}</i>
      ) : null}
    </div>
  )
}

/** Seat colours (README §4), by seat number. */
export const COSTUME = ['#c8323a', '#2f5fd0', '#e07b22', '#2e8f57', '#7a4fc2', '#4a5163'] as const
export const seatColour = (seat: number) => COSTUME[((seat % 6) + 6) % 6]

/** The seat disc: the seat colour with the player's initial; yours says YOU with a gold ring. */
export function SeatDisc({ seat, initial, you, away, muted, size = 34, ring = true }: { seat: number; initial: string; you?: boolean; away?: boolean; muted?: boolean; size?: number; ring?: boolean }) {
  const small = size < 28
  return (
    <div style={{ flex: 'none', position: 'relative', width: size, height: size, borderRadius: '50%', boxSizing: 'border-box', border: (small ? 1.5 : 2) + 'px ' + (away ? 'dashed' : 'solid') + ' ' + rw.ink,
      background: seatColour(seat), opacity: away ? 0.75 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
      boxShadow: you && ring ? `0 0 0 2.5px ${rw.gold}, 0 0 0 4.5px ${rw.ink}` : small ? 'none' : '0 2px 0 ' + rw.ink }}>
      <span style={disp(you ? Math.max(9, Math.round(size * 0.32)) : Math.round(size * 0.48), { letterSpacing: '.02em', color: '#fff' })}>{you ? 'YOU' : initial}</span>
      {away || muted ? (
        <span style={{ position: 'absolute', bottom: -6, left: '50%', transform: 'translateX(-50%)', ...body(8.5, 700, { lineHeight: 1 }), background: rw.card, color: rw.ink,
          border: '1.2px solid ' + rw.ink, borderRadius: 3, padding: '1px 2px', whiteSpace: 'nowrap' }}>{away ? 'AWAY' : 'MUTED'}</span>
      ) : null}
    </div>
  )
}

/** Training: a white badge with one ink chevron per counter (1–3) and +N. */
export function TrainBadge({ n, scale = 1, style }: { n: number; scale?: number; style?: React.CSSProperties }) {
  if (!n) return null
  const h = 6 + n * 5
  return (
    <span data-rw="trn" aria-label={`${n} Training counter${n > 1 ? 's' : ''}`} style={{ position: 'absolute', left: -7, top: 19, zIndex: 4, display: 'flex', alignItems: 'center', gap: 1, padding: '2px 4px 2px 3px', background: '#fff',
      border: '2px solid ' + rw.ink, borderRadius: 4, boxShadow: '1px 1px 0 ' + rw.ink, ...(scale !== 1 ? { transform: `scale(${scale})`, transformOrigin: 'left top' } : {}), ...style }}>
      <svg viewBox={`0 0 16 ${h}`} width={12} height={h * 0.75} aria-hidden style={svgStyle}>
        {Array.from({ length: n }, (_, i) => <path key={i} d={`M2.5 ${7 + i * 5}l5.5-3.6 5.5 3.6`} fill="none" stroke={rw.ink} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
      <b style={num(12, { color: rw.ink })}>+{n}</b>
    </span>
  )
}

/** The ↻ tab on a card in play that can flip now: gold and solid when you can pay, card and dashed when you can't yet. */
export function FlipTab({ cost, ready, style }: { cost: number; ready: boolean; style?: React.CSSProperties }) {
  return (
    <span data-rw="flipTab" aria-label={`Transform for ${cost}${ready ? '' : ': not enough Power yet'}`} style={{ position: 'absolute', right: -9, bottom: 20, zIndex: 4, display: 'flex', alignItems: 'center', gap: 1, height: 20,
      padding: '0 4px 0 3px', boxSizing: 'border-box', border: '2px ' + (ready ? 'solid' : 'dashed') + ' ' + rw.ink, borderRadius: 10, background: ready ? rw.gold : rw.card, boxShadow: '1px 1px 0 ' + rw.ink, ...style }}>
      <Mark k="transform" size={12} sw={3} /><b style={num(13, { color: rw.ink })}>{cost}</b>
    </span>
  )
}

/** The FLIPPED tag (chrome, ↻) on a back face's type line. */
export function FlipTag({ big }: { big?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, background: rw.chrome, color: rw.ink, border: '1.2px solid ' + rw.ink, borderRadius: 3, padding: '1px 4px 0',
      ...body(big ? 11 : 9.5, 700, { lineHeight: 1.2 }), whiteSpace: 'nowrap' }}>
      <Mark k="transform" size={big ? 12 : 10} sw={2.8} />FLIPPED
    </span>
  )
}

/** A Mod's tab hanging under its Equipment: "+ PLASMA COIL", or "+2 MODS". */
export function ModTab({ names, style }: { names: string[]; style?: React.CSSProperties }) {
  if (!names.length) return null
  return (
    <span data-rw="modTab" style={{ position: 'absolute', left: 4, right: 4, bottom: -11, height: 13, zIndex: 2, background: SRC.science.c, border: '1.5px solid ' + rw.ink, borderTop: 'none', borderRadius: '0 0 4px 4px',
      ...body(8.5, 700, { lineHeight: '11px' }), color: rw.ink, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...style }}>
      {names.length > 1 ? `+${names.length} MODS` : '+ ' + names[0].toUpperCase()}
    </span>
  )
}

/** The +N Power tag on a played mini. */
export function PowerTag({ n }: { n: number }) {
  return (
    <span style={{ position: 'absolute', right: -8, top: 34, zIndex: 3, background: rw.gold, border: '2px solid ' + rw.ink, borderRadius: 3, ...num(13), padding: '2px 4px',
      color: rw.ink, boxShadow: '1px 1px 0 ' + rw.ink }}>+{n}</span>
  )
}

/** The card back (svg/card-back.svg): cobaltDeep, a chrome line screen, an inner chrome rule, the five-coin wheel. */
export function RwCardBack({ style }: { style?: React.CSSProperties }) {
  return (
    <div aria-hidden style={{ position: 'relative', borderRadius: 6, border: '2px solid ' + rw.ink, background: rw.cobaltDeep, overflow: 'hidden', boxShadow: '2px 2px 0 ' + rw.ink, ...style }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(45deg, rgba(201,205,224,.16) 0 1px, transparent 1px 5px)' }} />
      <div style={{ position: 'absolute', inset: 5, border: '1.5px solid ' + rw.chrome, borderRadius: 3, opacity: 0.8 }} />
      <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)' }}>
        <Wheel lit={WHEEL} size={34} />
      </div>
    </div>
  )
}

export { disp, num, body }
