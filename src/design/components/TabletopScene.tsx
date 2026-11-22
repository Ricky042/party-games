// src/design/components/TabletopScene.tsx: Home HV4, "the tabletop scene". Replaces DeckFan.tsx (DeckFan, MoreDecks).
// Spec: spec/hv4-geometry.md. Geometry: ../tabletop.ts (tabletopLayout / moreLayout, pure). Motion: motion-hv4.css.
//
// Exports
//   TabletopScene    Home: wall, lamp, place card (slots), "Host a game", the stack of five, the table row
//                    (extras + "See all n"), the link row. One absolutely positioned frame, laid out by rule.
//   MoreGamesScene   More games: the same parts with flat light (no gradients off Home), one stack of the list.
//   GameBox          one box, drawn from a game's data (Create room's hero box).
//   PlaceCard        the ticket shape around arbitrary content (Join room's code block).
//
// Parts: the lamp, table, ticket and light are fixed drawings (tabletop.ts path data); every box is generated
// from games.ts data (lamp.table / accent / deep / foil, emblem, card back via PrintedCardBack). Adding a game
// is data only.
//
// Hit areas: each box is a real <button> whose clip-path is its own hexagon (lid + front), so the browser's
// hit-test is the drawn shape; upper boxes paint (z-index) over the lower boxes' lid slivers, so the visible
// region is what takes the tap (hv4-geometry §3 lists every polygon and 44 square). clip-path also clips
// `outline`, so the focus ring is a sibling SVG: the same hexagon grown 3 px, Chalk 2 px, raised above the
// scene (z 13) while its box has keyboard focus (:focus-visible) and for 120 ms on a reduced-motion tap. The box
// itself is not raised on focus (its lid sliver would cover the box above's players line).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, FocusEvent, ReactNode } from 'react'
import { C, T, inkA } from '../tokens'
import { Icon } from '../icons'
import type { GameFlavor, PlannedGame } from '../games'
import { cardBackBackground } from '../cardBacks'
import {
  TABLETOP as K, LAMP_PART, TICKET_PART, TABLE_PART, BOX_TIERS, HERO_BOX, FLAT_NAME_STEPS, ENTRANCE, TAP_LIFT,
  LID_LIGHT, POOL_GRADIENT, coneGradient, litHex, tabletopLayout, moreLayout, ticketBodyPath, ticketFoldPath,
} from '../tabletop'
import type { BoxLayout, BoxTier, Pt, Rect, TabletopLayout } from '../tabletop'

/** Draws a stacked box's whole front (lab only): the game, then the front's width and height in px. */
export type StackSkin = (g: SceneGame, w: number, h: number) => ReactNode

/** Anything with a lamp, an emblem and a back: a shipped game or a planned one (EXTRA_GAMES). */
export type SceneGame = GameFlavor | PlannedGame

const isPlanned = (g: SceneGame): g is PlannedGame => 'emblemPath' in g
const hostLabel = (g: SceneGame) => `${g.name}, ${g.players} players. ${'comingSoon' in g && g.comingSoon ? 'Coming soon.' : 'Host a game.'}`

// ── small pure helpers ───────────────────────────────────────────────────────
const f1 = (n: number) => Math.round(n * 10) / 10
const polyCss = (pts: Pt[]) => `polygon(${pts.map(p => `${f1(p[0])}px ${f1(p[1])}px`).join(', ')})`

/** The box's hexagon in its own (unrotated) coordinates: lid trapezoid over the front rect. Clockwise. */
function localHex(d: { w: number; lidH: number; frontH: number; inset: number }): Pt[] {
  const H = d.lidH + d.frontH
  return [[d.inset, 0], [d.w - d.inset, 0], [d.w, d.lidH], [d.w, H], [0, H], [0, d.lidH]]
}

/** Offset a convex, clockwise (y-down) polygon outward by `by` px (the focus ring's 3 px gap). */
function growPoly(pts: Pt[], by: number): Pt[] {
  const n = pts.length
  const lines = pts.map((a, i) => {
    const b = pts[(i + 1) % n]
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1
    const nx = dy / len, ny = -dx / len // outward normal for clockwise in y-down
    return { p: [a[0] + nx * by, a[1] + ny * by] as Pt, d: [dx, dy] as Pt }
  })
  return lines.map((l, i) => {
    const m = lines[(i + n - 1) % n] // previous edge meets this one at pts[i]
    const cross = m.d[0] * l.d[1] - m.d[1] * l.d[0]
    if (Math.abs(cross) < 1e-9) return l.p
    const t = ((l.p[0] - m.p[0]) * l.d[1] - (l.p[1] - m.p[1]) * l.d[0]) / cross
    return [m.p[0] + m.d[0] * t, m.p[1] + m.d[1] * t] as Pt
  })
}


/**
 * A lid or side strip: the game's card-back pattern tiled at its own size (as HV4 was drawn in the variations
 * round), not a whole printed card squashed to fit, which stretched the medallion and flattened the pattern's angles.
 * Planned games (no CSS pattern yet) show their deep colour.
 */
function tiledBack(g: SceneGame): string {
  return isPlanned(g) ? g.lamp.deep : cardBackBackground(g.cardBack, g.lamp, 0.5)
}
function LidPrint({ g, w, lidH, left = 0 }: { g: SceneGame; w: number; depth?: number; lidH: number; left?: number }) {
  return <span style={{ position: 'absolute', left, top: 0, width: w, height: lidH, background: tiledBack(g), display: 'block' }} />
}

function Emblem({ g, size }: { g: SceneGame; size: number }) {
  if (isPlanned(g)) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={g.lamp.accent} strokeWidth={1.6}
        strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flex: 'none', display: 'block' }}>
        <path d={g.emblemPath} />
      </svg>
    )
  }
  return <Icon name={g.emblem} size={size} color={g.lamp.accent} strokeWidth={1.6} />
}

function Players({ g, size = 13 }: { g: SceneGame; size?: number }) {
  // Chalk-not-Smoke under the lamp: every player count on a box is Chalk 560 (13/16, on the stack and the table row alike).
  return (
    <span style={{ ...T.small, fontSize: size, lineHeight: `${size + 3}px`, fontWeight: 560, color: C.chalk, display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', flexShrink: 0 }}>
      <Icon name="person" size={size} strokeWidth={2} />{g.players}
    </span>
  )
}

const nameStyle = (size: number, line: number): CSSProperties =>
  ({ ...T.heading, fontWeight: 700, fontSize: size, lineHeight: `${line}px`, color: C.chalk, whiteSpace: 'nowrap' })

// The table row's boxes measure their name so the player count can sit beside it, as on the stacked boxes
// (Fake Artist's): the largest name size that leaves room for it on one line. A name too long for that falls
// back to the count under it, or two lines and no count.
let measureCtx: CanvasRenderingContext2D | null | undefined
function textWidth(text: string, font: string, fallbackPerChar: number): number {
  if (measureCtx === undefined) {
    try { measureCtx = document.createElement('canvas').getContext('2d') } catch { measureCtx = null }
  }
  if (!measureCtx) return text.length * fallbackPerChar
  measureCtx.font = font
  return measureCtx.measureText(text).width
}
function nameWidth(text: string, size: number): number {
  return textWidth(text, `700 ${size}px 'Bodoni Moda', Georgia, serif`, size * 0.56)
}
/** The player count's width: the person icon, its 4 px gap and the number (Players, 560). */
function playersWidth(g: SceneGame, size: number): number {
  return size + 4 + textWidth(g.players, `560 ${size}px ${T.small.fontFamily}`, size * 0.58)
}
/** The table row's boxes draw their count at the stack's size. */
const FLAT_PLAYERS = 13
/** The largest of `sizes` at which the name and the player count share one line in `avail`, if any. */
function inlineSize(g: SceneGame, text: string, sizes: readonly number[], avail: number, gap: number): number | undefined {
  return sizes.find(s => nameWidth(text, s) + gap + playersWidth(g, FLAT_PLAYERS) <= avail)
}
/** Re-measure once the web fonts have loaded (the first measure may use Georgia). */
function useFontsReady(): number {
  const [v, setV] = useState(0)
  useEffect(() => {
    let live = true
    document.fonts?.ready.then(() => { if (live) setV(x => x + 1) }).catch(() => { /* keep the fallback measure */ })
    return () => { live = false }
  }, [])
  return v
}
function FlatText({ g, avail, gap }: { g: SceneGame; avail: number; gap: number }) {
  useFontsReady()
  const beside = inlineSize(g, g.shortName, FLAT_NAME_STEPS, avail, gap)
  if (beside !== undefined) {
    return (
      <>
        <span style={{ flexGrow: 1, minWidth: 0 }}><span style={nameStyle(beside, beside + 3)}>{g.shortName}</span></span>
        <Players g={g} size={FLAT_PLAYERS} />
      </>
    )
  }
  const size = FLAT_NAME_STEPS.find(s => nameWidth(g.shortName, s) <= avail)
  if (size === undefined) {
    return (
      <span style={{ flexGrow: 1, minWidth: 0 }}>
        <span style={{ ...nameStyle(14, 16), whiteSpace: 'normal', display: 'block' }}>{g.shortName}</span>
      </span>
    )
  }
  return (
    <span style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={nameStyle(size, size + 3)}>{g.shortName}</span>
      <Players g={g} size={FLAT_PLAYERS} />
    </span>
  )
}

// ── one box (lid + side + front), in its own coordinates ─────────────────────
interface BoxDims { tier: BoxTier; w: number; lidH: number; frontH: number; inset: number; lidDepth: number; light: number; showEmblem: boolean }

function BoxFace({ d, g, lit, frontBg, seeAll, skin }: {
  d: BoxDims; g?: SceneGame; lit: boolean; frontBg?: string; seeAll?: { n: number; games: SceneGame[] }
  skin?: StackSkin
}) {
  const S = BOX_TIERS[d.tier]
  const k = seeAll ? Math.max(1, seeAll.games.length) : 1
  const sw = d.w / k
  const lid = (
    <span aria-hidden style={{
      position: 'absolute', left: 0, top: 0, width: d.w, height: d.lidH, overflow: 'hidden', display: 'block',
      clipPath: `polygon(${d.inset}px 0, ${f1(d.w - d.inset)}px 0, ${d.w}px ${d.lidH}px, 0 ${d.lidH}px)`,
    }}>
      {seeAll ? seeAll.games.map((eg, i) => (
        <span key={eg.id} style={{ position: 'absolute', left: f1(i * sw), top: 0, width: f1(sw + 0.5), height: d.lidH, overflow: 'hidden', display: 'block' }}>
          <LidPrint g={eg} w={64} depth={d.lidDepth} lidH={d.lidH} left={f1(sw / 2 - 32)} />
        </span>
      )) : g && (
        <LidPrint g={g} w={d.w} depth={d.lidDepth} lidH={d.lidH} />
      )}
      {lit && <span style={{ position: 'absolute', inset: 0, background: LID_LIGHT }} />}
      <span style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 -1px 0 rgba(10,8,6,.45)' }} />
    </span>
  )
  const frontBase: CSSProperties = {
    position: 'absolute', left: 0, top: d.lidH, width: d.w, height: d.frontH, boxSizing: 'border-box',
    display: 'flex', alignItems: 'center', borderRadius: '0 0 3px 3px', overflow: 'hidden',
  }
  if (seeAll) {
    return (
      <>
        {lid}
        <span style={{ ...frontBase, background: K.seeAllFront, justifyContent: 'center', gap: S.gap, padding: `0 ${S.padR}px`, boxShadow: 'inset 0 -2px 0 rgba(10,8,6,.35)' }}>
          <span style={{ ...T.label, fontWeight: 620, color: C.chalk, whiteSpace: 'nowrap' }}>See all {seeAll.n}</span>
          <Icon name="chevron" size={16} color={C.chalk} />
        </span>
      </>
    )
  }
  if (!g) return lid
  if (skin) {
    // a lab's alternative front (Home banners lab): the skin draws the whole front, the lid is unchanged
    return (
      <>
        {lid}
        <span style={{ ...frontBase, background: g.lamp.night, display: 'block', boxShadow: 'inset 0 -2px 0 rgba(10,8,6,.35)' }}>{skin(g, d.w, d.frontH)}</span>
      </>
    )
  }
  const a = lit ? d.light : 0
  const bg = frontBg ?? (a > 0 ? litHex(g.lamp.table, a) : g.lamp.table)
  const side = S.side > 0 && (
    <span aria-hidden style={{ position: 'relative', alignSelf: 'stretch', width: S.side, flexShrink: 0, overflow: 'hidden', lineHeight: 0, display: 'block' }}>
      <span style={{ position: 'absolute', inset: 0, background: tiledBack(g), display: 'block' }} />
      <span style={{ position: 'absolute', inset: 0, boxShadow: 'inset -1px 0 0 rgba(10,8,6,.4)' }} />
    </span>
  )
  let body: ReactNode
  if (d.tier === 'hero') {
    body = <span style={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Emblem g={g} size={S.emblem} /></span>
  } else if (d.tier === 'flat') {
    const avail = d.w - S.side - S.gap - S.padR - (d.showEmblem ? S.emblem + S.gap : 0)
    body = <><FlatText g={g} avail={avail} gap={S.gap} />{d.showEmblem && <Emblem g={g} size={S.emblem} />}</>
  } else {
    const nm = S.name.field === 'shortName' ? g.shortName : g.name
    body = S.players === 'below'
      ? <>
          <span style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={nameStyle(S.name.size, S.name.line)}>{nm}</span>
            <Players g={g} />
          </span>
          {d.showEmblem && S.emblem > 0 && <Emblem g={g} size={S.emblem} />}
        </>
      : <>
          <span style={{ flexGrow: 1, minWidth: 0 }}><span style={nameStyle(S.name.size, S.name.line)}>{nm}</span></span>
          <Players g={g} />
          {d.showEmblem && S.emblem > 0 && <Emblem g={g} size={S.emblem} />}
        </>
  }
  const hi = a > 0 ? ', inset 0 1px 0 rgba(255,214,150,.35)' : ''
  return (
    <>
      {lid}
      <span style={{ ...frontBase, background: bg, gap: S.gap, paddingRight: S.padR, boxShadow: `inset 0 -2px 0 rgba(10,8,6,.35)${hi}` }}>
        {side}
        {S.side === 0 && <span style={{ width: S.padL, flexShrink: 0 }} />}
        {body}
      </span>
    </>
  )
}

/** Create room's hero box (`hero` tier, 116 wide): the chosen game's box instead of the 92 × 129 card.
 *  `front` = the front colour: Clocktower lamp.table (reads against the lobby sky), any other game lamp.raised. */
export function GameBox({ game, front, width = HERO_BOX.w, style }: { game: SceneGame; front?: string; width?: number; style?: CSSProperties }) {
  const S = BOX_TIERS.hero
  const d: BoxDims = {
    tier: 'hero', w: width, lidH: S.lidH, frontH: S.frontH, inset: f1(S.lidH * S.insetRatio),
    lidDepth: Math.round(S.lidH / S.squash), light: 0, showEmblem: true,
  }
  return (
    <div aria-hidden style={{ position: 'relative', width, height: S.lidH + S.frontH, flex: 'none', filter: `drop-shadow(0 2px 0 ${inkA(0.35)})`, ...style }}>
      <BoxFace d={d} g={game} lit={false} frontBg={front ?? game.lamp.raised} />
    </div>
  )
}

// ── fixed parts ──────────────────────────────────────────────────────────────
function Lamp({ cx, y, home, entrance }: { cx: number; y: number; home: boolean; entrance: boolean }) {
  const P = LAMP_PART
  const h = y + 64
  return (
    <svg aria-hidden width={100} height={h} viewBox={`0 0 100 ${h}`}
      style={{ position: 'absolute', left: f1(cx - 50), top: 0, overflow: 'visible', pointerEvents: 'none' }}>
      <g transform={`translate(50 ${y})`}>
        <line x1={0} y1={-y} x2={0} y2={4} stroke={K.cord} strokeWidth={2} />
        <rect x={P.collar.x} y={P.collar.y} width={P.collar.w} height={P.collar.h} rx={P.collar.rx} fill={K.collar} />
        {home && <ellipse className={entrance ? 'pg-tt-glow' : undefined} cx={P.glow.cx} cy={P.glow.cy} rx={P.glow.rx} ry={P.glow.ry} fill={K.glow} style={{ filter: `blur(${P.glow.blur}px)` }} />}
        <g className={entrance ? 'pg-tt-chain' : undefined}>
          <line x1={P.chain.x} y1={P.chain.y1} x2={P.chain.x} y2={P.chain.y2} stroke={K.chain} strokeWidth={P.chain.sw} strokeDasharray={P.chain.dash} />
          <circle cx={P.chain.bead.cx} cy={P.chain.bead.cy} r={P.chain.bead.r} fill={K.chainBead} />
        </g>
        <ellipse className={entrance ? 'pg-tt-bulb' : undefined} cx={P.bulb.cx} cy={P.bulb.cy} rx={P.bulb.rx} ry={P.bulb.ry} fill={K.bulbOn} />
        <path d={P.shade} fill={K.brassDark} />
        <path d={P.highlight} stroke={K.brassLight} strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d={P.rim} stroke={K.brassMid} strokeWidth={2.5} strokeLinecap="round" />
      </g>
    </svg>
  )
}

function Table({ W, H, t }: { W: number; H: number; t: TabletopLayout['table'] }) {
  const bi = Math.round(W * TABLE_PART.backInsetRatio)
  return (
    <svg aria-hidden width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}>
      <rect x={0} y={t.floorY} width={W} height={Math.max(0, H - t.floorY)} fill={K.floor} />
      <path d={t.top} fill={K.tableTop} />
      <path d={`M${bi} ${t.back}H${W - bi}`} stroke="rgba(10,8,6,.55)" strokeWidth={1.5} />
      {t.grain.map((d, i) => <path key={i} d={d} stroke={K.grain} strokeWidth={1} fill="none" />)}
      <rect x={0} y={t.edgeY} width={W} height={TABLE_PART.edge} fill={K.woodEdge} />
      <path d={`M0 ${t.edgeY + 0.6}H${W}`} stroke={K.woodEdgeHi} strokeWidth={1.2} />
      <rect x={0} y={t.underY} width={W} height={TABLE_PART.under} fill={K.woodUnder} />
    </svg>
  )
}

function Ellipse({ cx, cy, rx, ry, bg, className, style }: { cx: number; cy: number; rx: number; ry: number; bg: string; className?: string; style?: CSSProperties }) {
  return (
    <div aria-hidden className={className} style={{
      position: 'absolute', left: f1(cx - rx), top: f1(cy - ry), width: f1(2 * rx), height: f1(2 * ry),
      borderRadius: '50%', background: bg, pointerEvents: 'none', ...style,
    }} />
  )
}

/** The place card (ticket): folded top strip, body with two half-round notches at mid-height.
 *  Fixed (Home): pass width and bodyHeight, and position the content absolutely inside.
 *  Auto (Join): omit them; the card sizes to its content (in flow under the 8 px fold) and redraws on resize. */
export function PlaceCard({ width, bodyHeight, children, style }: { width?: number; bodyHeight?: number; children: ReactNode; style?: CSSProperties }) {
  const fold = TICKET_PART.fold
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  const auto = width === undefined || bodyHeight === undefined
  useLayoutEffect(() => {
    const el = ref.current
    if (!auto || !el) return
    const read = () => setBox(b => (b && b.w === el.offsetWidth && b.h === el.offsetHeight ? b : { w: el.offsetWidth, h: el.offsetHeight }))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [auto])
  const w = auto ? box?.w ?? 0 : width
  const bh = auto ? Math.max(0, (box?.h ?? fold) - fold) : bodyHeight
  return (
    <div ref={ref} style={{
      position: 'relative', width: auto ? undefined : width, height: auto ? undefined : fold + bodyHeight,
      paddingTop: auto ? fold : undefined, filter: 'drop-shadow(0 8px 10px rgba(10,8,6,.55))', flex: 'none', ...style,
    }}>
      {w > 0 && (
        <svg aria-hidden width={w} height={fold + bh} viewBox={`0 0 ${w} ${fold + bh}`} style={{ position: 'absolute', left: 0, top: 0 }}>
          <path d={ticketFoldPath(w)} fill={K.ticketFold} />
          <path d={`M0 ${fold - 0.5}H${w}`} stroke="rgba(10,8,6,.45)" />
          <g transform={`translate(0 ${fold})`}><path d={ticketBodyPath(w, bh)} fill={K.ticket} /></g>
        </svg>
      )}
      {auto ? <div style={{ position: 'relative' }}>{children}</div> : children}
    </div>
  )
}

/** The flat hanging lamp (Join room's corner lamp): positioned absolutely by the caller (e.g. `right`); the cord
 *  runs from the top of the positioned parent to the collar at `y`. No glow, no light: gradients are Home only. */
export function HangingLamp({ y, style }: { y: number; style?: CSSProperties }) {
  return (
    <div aria-hidden style={{ position: 'absolute', top: 0, width: 100, height: y + 64, pointerEvents: 'none', ...style }}>
      <Lamp cx={50} y={y} home={false} entrance={false} />
    </div>
  )
}

// ── interaction state shared by both scenes ──────────────────────────────────
function useReducedMotion(): boolean {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, setR] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => {
    const m = window.matchMedia?.(q)
    if (!m) return
    const on = () => setR(m.matches)
    m.addEventListener?.('change', on)
    return () => m.removeEventListener?.('change', on)
  }, [])
  return r
}

/** Tap-to-lift (#26 replacement): 90 ms press + 260 ms slide-out-and-lift, navigate at 350 ms.
 *  Reduced motion: the focus ring for 120 ms, then navigate, no transform. One pick at a time. */
function usePick(onGo: (key: string) => void) {
  const reduced = useReducedMotion()
  const [lifting, setLifting] = useState<string | null>(null)
  const [tapRing, setTapRing] = useState<string | null>(null)
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const busy = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  function pick(key: string) {
    if (busy.current) return
    busy.current = true
    if (reduced) setTapRing(key); else setLifting(key)
    timer.current = window.setTimeout(() => {
      busy.current = false; setLifting(null); setTapRing(null); onGo(key)
    }, reduced ? TAP_LIFT.reduced : TAP_LIFT.navigateAt)
  }
  const focusProps = (key: string) => ({
    onFocus: (e: FocusEvent<HTMLButtonElement>) => {
      let visible = true
      try { visible = e.currentTarget.matches(':focus-visible') } catch { /* old engines: always show */ }
      setFocusKey(visible ? key : null)
    },
    onBlur: () => setFocusKey(k => (k === key ? null : k)),
  })
  return { reduced, lifting, tapRing, focusKey, pick, focusProps }
}

/** A positioned, rotated, clipped box button plus its focus ring (a sibling, so clip-path can't cut it). */
function SceneBox({ b, label, children, onClick, lifting, ring, liftX, focusProps, veilDelay, sfx }: {
  b: BoxLayout; label: string; children: ReactNode; onClick: () => void
  /** The sound the tap plays (Home's pack, data-sfx): a game box lifts with its own, at the touch, not after the lift. */
  sfx?: string
  lifting: boolean; ring: boolean; liftX: number
  focusProps: { onFocus: (e: FocusEvent<HTMLButtonElement>) => void; onBlur: () => void }
  veilDelay?: number
}) {
  const hex = localHex(b)
  const H = b.lidH + b.frontH
  const place: CSSProperties = {
    position: 'absolute', left: f1(b.x), top: f1(b.y), width: b.w, height: H,
    transform: `rotate(${b.rot}deg)`, transformOrigin: '50% 50%',
  }
  const g = growPoly(hex, 3)
  const xs = g.map(p => p[0]), ys = g.map(p => p[1])
  const x0 = Math.floor(Math.min(...xs)) - 2, y0 = Math.floor(Math.min(...ys)) - 2
  const rw = Math.ceil(Math.max(...xs)) + 2 - x0, rh = Math.ceil(Math.max(...ys)) + 2 - y0
  return (
    <>
      <button
        type="button"
        aria-label={label}
        data-sfx={sfx}
        onClick={onClick}
        {...focusProps}
        style={{
          ...place, padding: 0, margin: 0, border: 0, background: 'transparent', cursor: 'pointer', display: 'block',
          font: 'inherit', color: C.chalk, textAlign: 'left', outline: 'none', touchAction: 'manipulation',
          WebkitTapHighlightColor: 'transparent',
          // not raised on focus: a raised stack box would paint its lid sliver over the box above's text; the ring
          // (z 13) is what shows focus
          zIndex: lifting ? 12 : b.z,
          // while lifting, the box leaves its seat: drop the clip so the slide isn't cut (navigation follows)
          clipPath: lifting ? undefined : polyCss(hex),
        }}
      >
        <span className={lifting ? 'pg-tt-lift' : undefined}
          style={{ position: 'absolute', inset: 0, display: 'block', '--pg-tt-lift-x': `${liftX}px` } as CSSProperties}>
          {children}
          {veilDelay !== undefined && (
            <span aria-hidden className="pg-tt-veil"
              style={{ position: 'absolute', inset: 0, display: 'block', background: K.veil, opacity: 0, pointerEvents: 'none', '--pg-tt-veil-delay': `${veilDelay}ms` } as CSSProperties} />
          )}
        </span>
      </button>
      <svg aria-hidden width={rw} height={rh} viewBox={`${x0} ${y0} ${rw} ${rh}`}
        style={{ ...place, left: f1(b.x + x0), top: f1(b.y + y0), width: rw, height: rh, transformOrigin: `${f1(b.w / 2 - x0)}px ${f1(H / 2 - y0)}px`, zIndex: 13, pointerEvents: 'none', overflow: 'visible', opacity: ring ? 1 : 0 }}>
        <polygon points={g.map(p => `${f1(p[0])},${f1(p[1])}`).join(' ')} fill="none" stroke={C.chalk} strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </>
  )
}

function LinkButton({ label, onClick, style }: { label: string; onClick: () => void; style: CSSProperties }) {
  return (
    <button type="button" className="pg-focus" onClick={onClick}
      style={{
        position: 'absolute', height: 44, padding: 0, margin: 0, border: 0, background: 'transparent', cursor: 'pointer',
        display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', touchAction: 'manipulation',
        ...T.label, color: C.chalk, ...style,
      }}>
      {label}<Icon name="chevron" size={18} />
    </button>
  )
}

// ── Home ─────────────────────────────────────────────────────────────────────
export interface TabletopSceneProps<G extends SceneGame = SceneGame> {
  /** The five main games in seat order: Clocktower, Fake Artist, What On Earth, Harmonies, 7 Wonders Duel. */
  games: GameFlavor[]
  /** Every other game, catalogue order. n ≤ 3: all on the table; n > 3: two + "See all n". */
  extras: G[]
  /** Frame size (CSS px): the column width (≤ 480) and the viewport height. */
  width: number
  height: number
  /** Safe-area insets in px (env(safe-area-inset-*) read once; see HomeScreen useSafeInsets). */
  safeTop: number
  safeBottom: number
  /** Compact scene below 700 px of free height (tabletop.isCompact). */
  compact: boolean
  /** The Home code check failed: the card grows 18 px for the error line; compact hides "Host a game". */
  codeError?: boolean
  /** Place card content, positioned in the card's three rows (heading 28, code 58, helper 18 / 36). */
  placeCard: { heading: ReactNode; code: ReactNode; helper: ReactNode }
  onPick: (g: GameFlavor | G) => void
  onSeeAll: () => void
  onMore: () => void
  onDevtools: () => void
  /** Play the once-per-session entrance (motion-hv4.css). Read it once on mount; don't toggle it mid-play. */
  entrance: boolean
  /** Called when the entrance has finished (1640 ms), or straight away under reduced motion. */
  onEntranceDone?: () => void
  /** Copy (defaults are the spec's strings). */
  copy?: { title?: string; host?: string; more?: string; devtools?: string }
  /** Lab only: replaces the front of each stacked box (Home banners lab). Home itself never passes it. */
  stackSkin?: StackSkin
}

export function TabletopScene<G extends SceneGame = SceneGame>(props: TabletopSceneProps<G>) {
  const { games, extras, width: W, height: H, safeTop, safeBottom, compact, codeError, placeCard, onPick, onSeeAll, onMore, onDevtools, entrance, onEntranceDone } = props
  const copy = { title: 'Party Games', host: 'Host a game', more: 'All games', devtools: 'Development tools', ...props.copy }
  const L = tabletopLayout({ width: W, height: H, safeTop, safeBottom, extras: extras.length, compact, codeError })
  const byKey = new Map<string, GameFlavor | G>()
  L.stack.forEach((b, i) => { if (games[i]) byKey.set(b.key, games[i]) })
  L.row.forEach((b, i) => { if (b.key !== 'seeAll' && extras[i]) byKey.set(b.key, extras[i]) })
  const { reduced, lifting, tapRing, focusKey, pick, focusProps } = usePick(key => { const g = byKey.get(key); if (g) onPick(g) })
  const anim = entrance && !reduced

  const doneRef = useRef(onEntranceDone)
  doneRef.current = onEntranceDone
  useEffect(() => {
    if (!entrance) return
    if (reduced) { doneRef.current?.(); return }
    const t = window.setTimeout(() => doneRef.current?.(), ENTRANCE.total)
    return () => window.clearTimeout(t)
    // play once: `entrance` is read on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const frameH = Math.max(H, L.links.more.y + L.links.more.h + safeBottom)
  const t = L.ticket
  const c = L.cone
  const coneLocal = (pts: Pt[]) => polyCss(pts.map(p => [p[0], p[1] - c.y0] as Pt))
  const rel = (r: Rect): CSSProperties => ({ position: 'absolute', left: r.x - t.x, top: r.y - t.y, width: r.w, height: r.h })

  return (
    <div style={{ position: 'relative', width: W, height: frameH, overflow: 'hidden', background: K.wall, color: C.chalk }}>
      <Table W={W} H={frameH} t={L.table} />
      <Ellipse {...L.pool} bg={POOL_GRADIENT} className={anim ? 'pg-tt-pool' : undefined} />
      <Ellipse {...L.stackShadow} bg={K.shadow} style={{ filter: 'blur(6px)' }} />
      {L.row.map(b => <Ellipse key={b.key} cx={b.origin[0]} cy={b.y + b.lidH + b.frontH + 1} rx={b.w / 2 - 6} ry={5} bg={K.shadow} style={{ filter: 'blur(5px)' }} />)}
      {/* the cone: over wall and table, under the boxes; blurred edges; no text is ever on it */}
      <div aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: W, height: c.y1 + 10, filter: 'blur(5px)', pointerEvents: 'none' }}>
        <div className={anim ? 'pg-tt-cone' : undefined} style={{
          position: 'absolute', left: 0, top: c.y0, width: W, height: c.y1 - c.y0, background: coneGradient(),
          clipPath: coneLocal(c.poly), '--pg-tt-cone-from': coneLocal(c.closed), '--pg-tt-cone-to': coneLocal(c.poly),
        } as CSSProperties} />
      </div>
      <Lamp cx={L.cx} y={L.lamp.y} home entrance={anim} />

      <h1 style={{ ...T.title, color: C.chalk, margin: 0, position: 'absolute', left: L.header.x, top: L.header.y, height: L.header.h, display: 'flex', alignItems: 'center' }}>{copy.title}</h1>

      {/* the place card: never veiled, never animated; its input is live from the first frame */}
      <PlaceCard width={t.w} bodyHeight={t.bodyH} style={{ position: 'absolute', left: t.x, top: t.y }}>
        <div style={{ ...rel(t.heading), display: 'flex', alignItems: 'center' }}>{placeCard.heading}</div>
        <div style={rel(t.code)}>{placeCard.code}</div>
        <div style={rel(t.helper)}>{placeCard.helper}</div>
      </PlaceCard>

      {L.hostHeading && (
        <h2 style={{ ...T.heading, fontSize: 20, lineHeight: '24px', color: C.chalk, margin: 0, whiteSpace: 'nowrap', position: 'absolute', left: L.hostHeading.x, top: L.hostHeading.y }}>{copy.host}</h2>
      )}

      {/* boxes: DOM order = focus order (Clocktower first, down the stack, then the row); z-index paints */}
      {L.stack.map((b, i) => {
        const g = games[i]
        if (!g) return null
        return (
          <SceneBox key={b.key} b={b} label={hostLabel(g)} onClick={() => pick(b.key)} sfx="boxPick"
            lifting={lifting === b.key} ring={focusKey === b.key || tapRing === b.key} liftX={TAP_LIFT.slide.x}
            focusProps={focusProps(b.key)} veilDelay={anim ? ENTRANCE.boxes.at + i * ENTRANCE.boxes.stagger : undefined}>
            <BoxFace d={b} g={g} lit skin={props.stackSkin} />
          </SceneBox>
        )
      })}
      {L.row.map((b, i) => {
        const veilDelay = anim ? ENTRANCE.row.at + i * ENTRANCE.row.stagger : undefined
        if (b.key === 'seeAll') {
          return (
            <SceneBox key={b.key} b={b} label="See all games" onClick={onSeeAll}
              lifting={false} ring={focusKey === b.key} liftX={0} focusProps={focusProps(b.key)} veilDelay={veilDelay}>
              <BoxFace d={b} lit={false} seeAll={{ n: extras.length, games: extras }} />
            </SceneBox>
          )
        }
        const g = extras[i]
        return (
          <SceneBox key={b.key} b={b} label={hostLabel(g)} onClick={() => pick(b.key)} sfx="boxPick"
            lifting={lifting === b.key} ring={focusKey === b.key || tapRing === b.key} liftX={0}
            focusProps={focusProps(b.key)} veilDelay={veilDelay}>
            <BoxFace d={b} g={g} lit={false} />
          </SceneBox>
        )
      })}

      <LinkButton label={copy.more} onClick={onMore} style={{ left: L.links.more.x, top: L.links.more.y }} />
      <LinkButton label={copy.devtools} onClick={onDevtools} style={{ right: 16, top: L.links.dev.y }} />
    </div>
  )
}

// ── More games: the set-aside pile (flat light, no gradients off Home) ───────
export interface MoreGamesSceneProps<G extends SceneGame = SceneGame> {
  /** The filtered list, catalogue order: one stack, seat 0 on top. */
  games: G[]
  width: number
  height: number
  safeTop: number
  safeBottom: number
  compact: boolean
  onPick: (g: G) => void
  /** Slots, placed at the layout's rows: back header (52), filter label + chips (20 + 4 + 44), hint (18). */
  header: ReactNode
  filter: ReactNode
  hint: ReactNode
  /** Shown instead of the stack when the filter leaves nothing. */
  empty?: ReactNode
}

export function MoreGamesScene<G extends SceneGame = SceneGame>(props: MoreGamesSceneProps<G>) {
  const { games, width: W, height: H, safeTop, safeBottom, compact, onPick, header, filter, hint, empty } = props
  const M = moreLayout({ width: W, height: H, safeTop, safeBottom, count: games.length, compact })
  const byKey = new Map<string, G>(M.stack.map((b, i) => [b.key, games[i]] as [string, G]))
  const { lifting, tapRing, focusKey, pick, focusProps } = usePick(key => { const g = byKey.get(key); if (g) onPick(g) })
  const none = games.length === 0
  const frameH = none ? H : Math.max(H, M.contentBottom + safeBottom + 16)
  const pos = (r: Rect): CSSProperties => ({ position: 'absolute', left: r.x, top: r.y, width: r.w })
  return (
    <div style={{ position: 'relative', width: W, height: frameH, background: K.wall, color: C.chalk }}>
      {!none && <Table W={W} H={frameH} t={M.table} />}
      {!none && <Ellipse {...M.pool} bg={K.flatPool} style={{ boxShadow: `0 0 0 1px rgba(243,240,231,.09)` }} />}
      {!none && <Ellipse {...M.stackShadow} bg={K.shadow} style={{ filter: 'blur(6px)' }} />}
      <Lamp cx={M.cx} y={M.lamp.y} home={false} entrance={false} />
      <div style={{ ...pos(M.header), height: M.header.h, display: 'flex', alignItems: 'center' }}>{header}</div>
      <div style={{ ...pos(M.filter), width: W - M.filter.x }}>{filter}</div>
      <div style={pos(M.hint)}>{hint}</div>
      {none && <div style={{ position: 'absolute', left: 16, right: 16, top: M.lamp.rimY + 16 }}>{empty}</div>}
      {M.stack.map((b, i) => (
        <SceneBox key={b.key} b={b} label={hostLabel(games[i])} onClick={() => pick(b.key)}
          lifting={lifting === b.key} ring={focusKey === b.key || tapRing === b.key} liftX={TAP_LIFT.slide.x}
          focusProps={focusProps(b.key)}>
          <BoxFace d={b} g={games[i]} lit={false} />
        </SceneBox>
      ))}
    </div>
  )
}
