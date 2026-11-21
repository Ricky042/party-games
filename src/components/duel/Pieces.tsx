// 7 Wonders Duel, round 2: the structure map, the front row, the skylines and the status elements
// (HANDOFF_SEVENWONDERS.md §4). Each status element answers one question:
//   SideStatus  "what does this city have": coins, points, science n of 6, and what it makes (their makes set your prices)
//   FrontLine   "who's ahead militarily, and is anyone close to winning by it"
//   Skyline     "how built-up is this city", at a glance: one building per card, by colour; Wonders as landmarks

import type { CSSProperties, ReactNode } from 'react'
import type { Age, Card, CardColour, Wonder } from '../../types/duel'
import type { SlotView, CitySummary } from './view'
import { AGE_SHAPES, AGE_SPAN, structureLayout } from './shapes'
import { COLOURS, RESOURCE_ORDER, MILITARY, WONDER_ART, WONDER_FALLBACK } from './art'
import { Coin, Points, ScienceGlyph, ResourceChip, Glyph, LABEL_FONT } from './glyphs'
import { MapCard, FRONT_RATIO } from './Faces'
import { useSkin, SideMark2 } from './Scene'
import { TYPE } from './skin'

// ── the tree ──────────────────────────────────────────────────────────────────────────────────────
/** What stands each side of the tree: a column of progress tokens. */
export const TOKEN_SIZE = 30
export const treeWidth = (W: number) => W - 2 * (TOKEN_SIZE + 2)

/** The minis of a tree in W × H: each row's strip as tall as fits, a mini being two strips; as wide as keeps that shape (42 at most), so a tall Age's are narrower too. */
export function miniPlan(age: Age, W: number, H: number, gap = 3) {
  const { cols, rows } = AGE_SPAN[age]
  const band = Math.floor(H / (rows + 1))
  const w = Math.max(18, Math.floor(Math.min((W - (cols - 1) * gap) / cols, 42, Math.max(30, band * 2.2))))
  const h = band * 2
  return { w, h, band, width: cols * (w + gap) - gap, height: (rows - 1) * band + h }
}

/** The whole structure: what each card does, what's coming and what a take will uncover. Open slots are ringed; a
 *  face-up card can be tapped to read. */
export function StructureMap({ age, slots, width, height, lifted, reveal = [], slotClass, slotStyle, label, onPick, out }: {
  age: Age; slots: SlotView[]; width: number; height: number
  lifted?: number; reveal?: number[]
  slotClass?: (i: number) => string | undefined
  slotStyle?: (i: number) => CSSProperties | undefined
  label?: string
  onPick?: (i: number) => void
  /** the slot of the card being read: its place stands empty */
  out?: number
}) {
  const { w, h, band } = miniPlan(age, width, height)
  const L = structureLayout(age, w, h, 3, band)
  const shape = AGE_SHAPES[age]
  return (
    <div role="group" aria-label={label ?? `The structure: ${slots.filter(s => !s.taken).length} cards left, ${slots.filter(s => s.accessible).length} you can take`}
      style={{ position: 'relative', width: L.width, height: L.height, flex: 'none' }}>
      {slots.map((s, i) => {
        const at = L.slots[i]
        const state = s.taken ? 'gone' : s.accessible ? 'open' : s.faceUp ? 'up' : 'down'
        // the outer span is placed; the MapCard inside may animate (flip, rise) via slotClass
        const open = !!onPick && s.faceUp && !s.taken && !!s.card
        return (
          <span key={i} data-tile={i} role={open ? 'button' : undefined} aria-label={open ? `${s.card!.name}. Read it` : undefined} onClick={open ? () => onPick!(i) : undefined}
            style={{ position: 'absolute', left: at.left, top: at.top, width: w, height: h, zIndex: shape[i].row + 1, cursor: open ? 'pointer' : undefined, touchAction: 'manipulation', visibility: out === i ? 'hidden' : undefined, ...slotStyle?.(i) }}>
            <MapCard card={s.card} age={age} guild={s.guild} width={w} height={h} band={band} state={lifted === i ? 'up' : state} mark={lifted === i ? 'lifted' : reveal.includes(i) ? 'reveal' : undefined}
              className={slotClass?.(i)} style={{ left: 0, top: 0 }} />
          </span>
        )
      })}
    </div>
  )
}

// ── the front row ─────────────────────────────────────────────────────────────────────────────────
export interface Rect { x: number; y: number; w: number; h: number }
/** Where the accessible cards go: one row up to 3, two rows for 4–6 (3 + 3, or 2 + 2), centred in W × H. */
export const frontMax = (n: number) => (n <= 2 ? 260 : n <= 4 ? 190 : 140)
/** The Reveals tab stands this share of a card's width above it; the row keeps that headroom free. */
export const REVEAL_HEAD = 0.2
/** One arrangement of n cards in rows of perRow, as wide as fits (width, height and `max`), centred in W x H. */
function arrange(n: number, W: number, H: number, max: number, gap: number, perRow: number) {
  const rows = Math.ceil(n / perRow)
  // height-bound: the rows, the gaps between them and the first row's Reveals tab share H; a lower row's Reveals tab stands in the gap above
  // it (REVEAL_HEAD of a card's width, #410: it overlapped the row above by about 13 px at 430), so that gap grows with the card
  const w = Math.floor(Math.min(max, (W - (perRow - 1) * gap) / perRow,
    (H - (rows - 1) * (gap + 6)) / (rows * FRONT_RATIO + REVEAL_HEAD),
    (H - (rows - 1) * 4) / (rows * (FRONT_RATIO + REVEAL_HEAD))))
  const h = Math.round(w * FRONT_RATIO)
  const rows_gap = rows > 1 ? Math.max(gap + 6, Math.ceil(w * REVEAL_HEAD) + 4) : 0
  const rects: Rect[] = []
  const head = Math.ceil(w * REVEAL_HEAD)
  const totalH = rows * h + (rows - 1) * rows_gap
  const y0 = head + Math.max(0, Math.round((H - head - totalH) / 2))
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / perRow)
    const inRow = r < rows - 1 ? perRow : n - perRow * (rows - 1)
    const k = i - r * perRow
    const rowW = inRow * w + (inRow - 1) * gap
    rects.push({ x: Math.round((W - rowW) / 2 + k * (w + gap)), y: y0 + r * (h + rows_gap), w, h })
  }
  return { w, h, rects }
}
/** Up to three cards stand in one row; four to six in two rows of up to three. When the tree has shrunk and there is
 *  height to spare, three cards stand two and one if that makes them bigger (a one-row three is width-bound). */
export function frontRowRects(n: number, W: number, H: number, max = frontMax(n), gap = 10): { w: number; h: number; rects: Rect[] } {
  if (!n) return { w: 0, h: 0, rects: [] }
  const one = arrange(n, W, H, max, gap, n <= 3 ? n : Math.ceil(n / 2))
  if (n !== 3) return one
  const two = arrange(n, W, H, max, gap, 2)
  return two.w > one.w ? two : one
}

// ── skylines ──────────────────────────────────────────────────────────────────────────────────────
export const DISTRICTS: CardColour[] = ['brown', 'grey', 'yellow', 'blue', 'green', 'red', 'purple', 'black']
const B_W: Record<CardColour, number> = { brown: 15, grey: 14, yellow: 17, blue: 22, green: 19, red: 13, purple: 19, black: 15 }
const B_H: Record<CardColour, number> = { brown: 0.34, grey: 0.42, yellow: 0.38, blue: 0.62, green: 0.56, red: 0.78, purple: 0.7, black: 0.5 }

/** One building's path (x = its left, base on y = H). */
function building(c: CardColour, x: number, H: number, w: number, h: number): string {
  const t = H - h, r = x + w, m = x + w / 2
  switch (c) {
    case 'brown': return `M${x} ${H}V${t + h * 0.4}L${m} ${t}L${r} ${t + h * 0.4}V${H}z`                                  // a hut, gabled
    case 'grey': return `M${x} ${H}V${t + h * 0.3}H${r - 4}V${t}H${r}V${H}z`                                                // a kiln and its chimney
    case 'yellow': return `M${x} ${H}V${t + h * 0.35}L${x - 2} ${t + h * 0.35}L${x + 2} ${t}H${r - 2}L${r + 2} ${t + h * 0.35}H${r}V${H}z` // a market, awning
    case 'blue': return `M${x} ${H}V${t + h * 0.32}L${m} ${t}L${r} ${t + h * 0.32}V${H}z`                                  // a temple, pediment
    case 'green': return `M${x} ${H}V${t + h * 0.45}A${w / 2} ${h * 0.45} 0 0 1 ${r} ${t + h * 0.45}V${H}z`               // a library, dome
    case 'red': return `M${x} ${H}V${t}h${w / 4}v3h${w / 4}v-3h${w / 4}v3h${w / 4}V${H}z`                                   // a tower, crenels
    case 'purple': return `M${x} ${H}V${t + h * 0.4}L${m} ${t}L${r} ${t + h * 0.4}V${H}z`                                   // a guild hall, spire
    case 'black': return `M${x} ${H}V${t + h * 0.2}H${r}V${H}z`
  }
}
/** Lines on a building that make it read (temple columns, tower slits, market stripes). */
function detail(c: CardColour, x: number, H: number, w: number, h: number): string {
  const t = H - h
  if (c === 'blue') return [0.25, 0.5, 0.75].map(f => `M${x + w * f} ${t + h * 0.38}V${H - 2}`).join('')
  if (c === 'red') return `M${x + w / 2} ${t + h * 0.3}v${h * 0.18}`
  if (c === 'yellow') return `M${x + w / 3} ${t}l-1 ${h * 0.35}M${x + (2 * w) / 3} ${t}l1 ${h * 0.35}`
  if (c === 'green') return `M${x + w / 2} ${t + h * 0.6}v${h * 0.4 - 2}`
  return ''
}

/** Where a Wonder's art meets the ground, when it isn't the usual y 20.5 (Piraeus's lower wave, the circus's oval). */
const WONDER_BASE: Record<string, number> = { piraeus: 21.5, circusMaximus: 17 }

export interface SkylineItem{ kind: 'card'; card: Card; className?: string }
/** A city as a skyline: one building per card, grouped by district (colour), Wonders as gold landmarks.
 *  `near`: your city in the foreground (buildings in their card colours); otherwise theirs on the far horizon
 *  (the same colours; its Wonders dark against the sky). `buildingClass(i)`: motion for card i. */
export function Skyline({ cards, wonders = [], width, height, near, age = 1, buildingClass, label }: {
  cards: Card[]; wonders?: Wonder[]; width: number; height: number; near?: boolean; age?: Age
  buildingClass?: (cardId: string) => string | undefined
  label?: string
}) {
  const skin = useSkin()
  const m = skin.ages[age]
  const sorted = [...cards].sort((a, b) => DISTRICTS.indexOf(a.colour) - DISTRICTS.indexOf(b.colour))
  const grow = 1 + (age - 1) * 0.12
  const lm = height * 0.95
  let x = 0
  const items: { kind: 'b' | 'w'; x: number; w: number; card?: Card; wonder?: Wonder }[] = []
  sorted.forEach((c, i) => {
    if (i > 0 && sorted[i - 1].colour !== c.colour) x += 4
    items.push({ kind: 'b', x, w: B_W[c.colour], card: c }); x += B_W[c.colour] + 1
    // a Wonder stands after every third building, so landmarks spread through the city
    if (wonders.length && (i + 1) % 3 === 0 && items.filter(t => t.kind === 'w').length < wonders.length) {
      x += 3; items.push({ kind: 'w', x, w: lm * 0.8, wonder: wonders[items.filter(t => t.kind === 'w').length] }); x += lm * 0.8 + 3
    }
  })
  while (items.filter(t => t.kind === 'w').length < wonders.length) { x += 3; items.push({ kind: 'w', x, w: lm * 0.8, wonder: wonders[items.filter(t => t.kind === 'w').length] }); x += lm * 0.8 + 3 }
  const total = Math.max(x, 1)
  const k = total > width - 8 ? (width - 8) / total : 1
  const off = Math.round((width - total * k) / 2)
  const ink = near ? '#1A1210' : m.far
  // Horizon draws both cities in their cards' colours, so a card's colour reads at a glance
  const coloured = near || skin.id === 'horizon'
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label ?? `${cards.length} buildings and ${wonders.length} Wonders`} style={{ display: 'block', overflow: 'visible' }}>
      <g transform={`translate(${off} 0) scale(${k} 1)`}>
        {items.map((it, i) => {
          if (it.kind === 'w' && it.wonder) {
            const s = lm / 24
            // the art's own ground line (y 20.5 of its 24 grid, the circus's oval ends at 17) stands on the buildings' ground
            const base = WONDER_BASE[it.wonder.id] ?? 20.5
            return <g key={'w' + i} transform={`translate(${it.x - 2 * s} ${height - base * s}) scale(${s})`}>
              <path d={WONDER_ART[it.wonder.id] ?? WONDER_FALLBACK} fill="none" stroke={near ? skin.you.colour : m.far} strokeWidth={2.2 / s * 1.4} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          }
          const c = it.card!
          const a = COLOURS[c.colour]
          const h = height * B_H[c.colour] * grow
          return (
            <g key={c.id + i} className={buildingClass?.(c.id)} style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}>
              {skin.id === 'plans'
                ? <path d={building(c.colour, it.x, height, it.w, h) + detail(c.colour, it.x, height, it.w, h)} fill={near ? `${a.band}33` : 'none'} stroke={near ? skin.ink : skin.inkSoft} strokeWidth={1.2} />
                : skin.id === 'carved'
                  ? <path d={building(c.colour, it.x, height, it.w, h)} fill={near ? '#B9AE97' : ink} stroke={near ? '#6E644F' : ink} strokeWidth={1} />
                  : <path d={building(c.colour, it.x, height, it.w, h)} fill={coloured ? a.band : ink} stroke={coloured ? a.edge : ink} strokeWidth={1} />}
              {skin.id === 'horizon' && <path d={detail(c.colour, it.x, height, it.w, h)} stroke={a.on} strokeOpacity={0.55} strokeWidth={1} fill="none" />}
              {near && skin.id === 'carved' && <rect x={it.x + it.w / 2 - 3} y={height - h * 0.55} width={6} height={6} fill={a.band} stroke="#6E644F" strokeWidth={0.8} />}
              {!coloured && <rect x={it.x + it.w / 2 - 1.5} y={height - h * 0.5} width={3} height={3} fill={a.band} />}
            </g>
          )
        })}
      </g>
    </svg>
  )
}

// ── status ────────────────────────────────────────────────────────────────────────────────────────
function Num({ children, dim }: { children: ReactNode; dim?: boolean }) {
  return <span style={{ ...LABEL_FONT, fontSize: 16, lineHeight: '20px', fontWeight: 750, fontVariantNumeric: 'tabular-nums', opacity: dim ? 0.6 : 1 }}>{children}</span>
}

/** A city's status: who, coins, points, science n of 6, and what it makes. Tap: go to that city. */
export function SideStatus({ city, side, onOpen, turn, makes = true, className, style }: {
  city: CitySummary; side: 'you' | 'them'; onOpen?: () => void; turn?: boolean; makes?: boolean; className?: string; style?: CSSProperties
}) {
  const skin = useSkin()
  const distinct = new Set(city.science).size
  const made = RESOURCE_ORDER.filter(r => (city.produce[r] ?? 0) > 0)
  const body = (
    <>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, width: '100%' }}>
        <SideMark2 side={side} size={14} />
        <span style={{ ...LABEL_FONT, fontSize: 16, lineHeight: '20px', fontWeight: 700, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{side === 'you' ? 'You' : city.name}</span>
        {!city.connected && <span style={{ ...LABEL_FONT, fontSize: TYPE.small, fontWeight: 700, padding: '0 8px', borderRadius: 999, background: skin.danger, color: '#1A0E0A', lineHeight: '20px' }}>Away</span>}
        {turn && city.connected && <span style={{ ...LABEL_FONT, fontSize: TYPE.small, fontWeight: 700, padding: '0 8px', borderRadius: 999, lineHeight: '20px', flex: 'none', whiteSpace: 'nowrap', background: side === 'you' ? skin.you.colour : skin.them.colour, color: side === 'you' ? skin.you.on : skin.them.on }}>{side === 'you' ? 'Your turn' : 'Their turn'}</span>}
        <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
          <span title={`${city.coins} coins`} style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Coin size={20} /><Num>{city.coins}</Num></span>
          <span title={`${city.points} points`} style={{ display: 'flex', alignItems: 'center', gap: 2 }}><Points n="" size={22} color="#9ED08A" /><Num>{city.points}</Num></span>
          <span title={`${distinct} of 6 science symbols`} style={{ display: 'flex', alignItems: 'center', gap: 4 }}><ScienceGlyph s={city.science[city.science.length - 1] ?? 'wheel'} size={20} dim={!distinct} /><Num>{distinct}<span style={{ fontWeight: 500, opacity: 0.75 }}>/6</span></Num></span>
        </span>
      </span>
      {makes && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 22 }}>
          <span style={{ ...LABEL_FONT, fontSize: TYPE.small, color: skin.inkSoft }}>{side === 'you' ? 'You make' : 'Makes'}</span>
          {made.length ? made.map(r => <span key={r} style={{ display: 'flex', alignItems: 'center', gap: 3 }}><ResourceChip r={r} size={20} /><Num>{city.produce[r]}</Num></span>)
            : <span style={{ ...LABEL_FONT, fontSize: TYPE.small, color: skin.inkSoft }}>nothing yet</span>}
          {city.choices.length > 0 && <span style={{ ...LABEL_FONT, fontSize: TYPE.small, color: skin.inkSoft }}>+{city.choices.length} choice</span>}
          {onOpen && <Glyph d={side === 'you' ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} size={18} color={skin.inkSoft} style={{ marginLeft: 'auto' }} />}
        </span>
      )}
    </>
  )
  const box: CSSProperties = { display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, width: '100%', boxSizing: 'border-box', padding: '6px 10px', borderRadius: 14,
    background: `${skin.plate}D9`, boxShadow: `inset 0 0 0 1px ${skin.plateEdge}`, color: skin.plateInk, border: 'none', textAlign: 'left', minHeight: 44, opacity: city.connected ? 1 : 0.9, ...style }
  return onOpen
    ? <button type="button" className={`pg-focus ${className ?? ''}`} onClick={onOpen} aria-label={`${side === 'you' ? 'Your' : city.name + '’s'} city: ${city.coins} coins, ${city.points} points, ${distinct} of 6 science. Go there`} style={{ ...box, cursor: 'pointer', touchAction: 'manipulation' }}>{body}</button>
    : <div className={className} style={box}>{body}</div>
}

const STEPS = Array.from({ length: 17 }, (_, i) => i - 8)

/** The front line: your capital on the left, theirs on the right, the pawn between; the tokens still on the field.
 *  When either side is 3 or fewer from a capital, it says so in words. */
export function FrontLine({ pawn, tokens, width, theirName, pawnClass, pawnFrom, tokenClass, compact }: {
  pawn: number; tokens: { at: number; coins: 2 | 5 }[]; width: number; theirName: string
  pawnClass?: string; pawnFrom?: number; tokenClass?: { at: number; className: string }; compact?: boolean
}) {
  const skin = useSkin()
  const cap = 26, H = 26
  const inner = width - cap * 2 - 8
  const cell = inner / 17
  const x = (d: number) => cap + 4 + (d + 8) * cell + cell / 2
  const px = pawn >= 9 ? width - cap / 2 : pawn <= -9 ? cap / 2 : x(pawn)
  const threat = Math.abs(pawn) >= 9 ? null : 9 - pawn <= 3 ? `${9 - pawn} more and you win by force` : 9 + pawn <= 3 ? `${theirName} is ${9 + pawn} from your capital` : null
  const lead = pawn === 0 ? 'Even' : pawn > 0 ? `You +${pawn}` : `${theirName} +${-pawn}`
  return (
    <div style={{ width, display: 'flex', flexDirection: 'column', gap: 2, position: 'relative' }}>
      <div role="img" aria-label={`Military: ${lead}.${threat ? ' ' + threat + '.' : ''}`} style={{ position: 'relative', width, height: H }}>
        {/* the field: a road between the capitals, darker towards each end */}
        <span style={{ position: 'absolute', left: cap + 4, right: cap + 4, top: H / 2 - 5, height: 10, borderRadius: 5, background: `linear-gradient(90deg, ${skin.you.deep}, #6B5A48 30%, #6B5A48 70%, ${skin.them.deep})`, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.35)' }} />
        {/* a notch for each step; the middle and every third stand taller, as they did alone */}
        {STEPS.map(d => d % 3 === 0
          ? <span key={d} style={{ position: 'absolute', left: x(d) - 1, top: H / 2 - 8, width: 2, height: 16, borderRadius: 1, background: d === 0 ? skin.ink : `${skin.ink}88` }} />
          : <span key={d} style={{ position: 'absolute', left: x(d) - 0.5, top: H / 2 - 5, width: 1, height: 10, background: `${skin.ink}66` }} />)}
        {tokens.map(t => {
          const mid = t.at + Math.sign(t.at)
          const cls = tokenClass && tokenClass.at === t.at ? tokenClass.className : undefined
          return <span key={t.at} style={{ position: 'absolute', left: x(mid) - 11, top: H / 2 - 11 }}><span className={cls} style={{ display: 'block' }}><Coin n={t.coins} size={22} /></span></span>
        })}
        <span style={{ position: 'absolute', left: 0, top: 0, width: cap, height: cap, borderRadius: 4, background: skin.you.colour, boxShadow: `0 0 0 1.5px ${skin.you.deep}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Glyph d="M5 19.5V10l3.5-3.5L12 10l3.5-3.5L19 10v9.5zM10 19.5v-4h4v4" size={18} color={skin.you.on} sw={2} /></span>
        <span style={{ position: 'absolute', right: 0, top: 0, width: cap, height: cap, borderRadius: '50%', background: skin.them.colour, boxShadow: `0 0 0 1.5px ${skin.them.deep}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Glyph d="M5 19.5V10l3.5-3.5L12 10l3.5-3.5L19 10v9.5zM10 19.5v-4h4v4" size={16} color={skin.them.on} sw={2} /></span>
        {/* the pawn: a red standard, its pole on the notch. The outer span is placed; the inner one moves */}
        <span style={{ position: 'absolute', left: px - 10, top: -3, width: 22, height: 30, zIndex: 2 }}>
          <span className={pawnClass} style={{ position: 'absolute', inset: 0, ['--from' as string]: `${((pawnFrom ?? pawn) - pawn) * cell}px` } as CSSProperties}>
            <svg width={22} height={30} viewBox="0 0 22 30" aria-hidden><path d="M10 2v26" stroke="#2A1210" strokeWidth={2.4} strokeLinecap="round" /><path d="M11 3h9l-2.5 4.5L20 12h-9z" fill={MILITARY.pawn} stroke="#2A1210" strokeWidth={1.4} strokeLinejoin="round" /></svg>
          </span>
        </span>
      </div>
      {(!compact || threat) && <div style={{ display: 'flex', justifyContent: 'space-between', ...LABEL_FONT, fontSize: TYPE.small, lineHeight: '18px', color: skin.inkSoft, ...(compact ? { position: 'absolute', top: H + 2, left: 0, right: 0 } : {}) }}>
        <span>Front: <b style={{ color: skin.ink }}>{lead}</b></span>
        {threat && <span style={{ color: skin.danger, fontWeight: 700 }}>{threat}</span>}
      </div>}
    </div>
  )
}

