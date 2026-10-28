// Duel for Middle-earth, round 3: the map of Middle-earth (U.map in final_A/lotr/v3/ui3.js; frames M1, C1, C1b, C2b,
// C3, the beat sheet). Seven Regions tile one plane clipped to a single coastline. Who holds a Region reads at a
// glance: its fill (the Fellowship's dots, Sauron's hatching), a 7 px band of the holder's colour inside its border, and
// its label, a flag in the holder's colour. Units stand under the flag as pieces (up to 6, then "+n"); a fortress is a
// round keep on the flag's left, ringed in its owner's colour. The terrain, rivers and sea are design's.
import { useId } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { LotrState, Region } from '../../types/lotr'
import { REGIONS, REGION_NAMES } from '../../data/lotrCards'
import { isPresent, unitsIn } from '../../utils/lotrLogic'
import { W } from './art'
import { AMB, BG, EMB, INK, mapCol } from './Card'
import { Mark, REGION_MARK } from './Parts'
import { MARKS } from './marks'
import { Icon } from './icons'

export const RG: Record<Region, { p: string; c: [number, number] }> = {
  lindon: { p: '0,0 118,0 126,120 110,215 0,230', c: [66, 118] },
  arnor: { p: '118,0 250,0 254,120 246,228 180,232 110,215 126,120', c: [186, 122] },
  rhovanion: { p: '250,0 440,0 440,252 350,282 310,272 262,262 246,228 254,120', c: [350, 128] },
  enedwaith: { p: '110,215 180,232 246,228 262,262 254,336 180,356 100,350 0,360 0,230', c: [176, 288] },
  rohan: { p: '262,262 310,272 350,282 440,252 440,300 356,312 350,356 300,394 254,336', c: [304, 322] },
  gondor: { p: '100,350 180,356 254,336 300,394 350,356 336,410 322,476 344,600 0,600 0,360', c: [220, 452] },
  mordor: { p: '356,312 440,300 440,600 344,600 322,476 336,410 350,356', c: [386, 514] },
}
export const COAST = 'M40 30 Q120 14 240 14 Q340 10 424 16 L426 590 L340 592 Q318 586 300 590 Q268 574 244 560 Q214 548 196 530 Q170 528 150 506 Q128 480 116 446 Q100 412 98 378 Q90 352 88 328 Q78 300 82 272 Q86 248 106 236 Q114 226 100 220 Q84 216 68 216 Q50 204 50 184 Q56 162 44 140 Q30 116 34 90 Q30 56 40 30Z'
export const VB = [16, 12, 410, 560] as const

// the terrain and sea never change: drawn once
let TERRAIN: string | null = null, SEA: string | null = null
const terrain = () => (TERRAIN ??= W.mapTerrain('m'))
const sea = () => (SEA ??= W.mapSea())

/**
 * The holders' fills, stronger in v3 (item 7): Sauron's hatching as design drew it; the Fellowship's dots in its amber
 * (design drew them blue; the user kept the Fellowship amber), strengthened the same way.
 */
export const FILLS = {
  sauron: { bg: '#45222A', fg: '#73343E' },
  fellowship: { bg: '#40371F', fg: '#8A6C34' },
}
/** A Region's pattern by its holder's side, whoever is looking. */
export const sidePattern = (s: 'fellowship' | 'sauron', id: string) => (s === 'sauron' ? `url(#ht${id})` : `url(#dt${id})`)
export function Patterns({ id }: { id: string }) {
  return <>
    <pattern id={`ht${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill={FILLS.sauron.bg} /><line x1="0" y1="0" x2="0" y2="7" stroke={FILLS.sauron.fg} strokeWidth="2.5" /></pattern>
    <pattern id={`dt${id}`} width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill={FILLS.fellowship.bg} /><circle cx="4" cy="4" r="1.4" fill={FILLS.fellowship.fg} /></pattern>
  </>
}

export interface RegionView { o?: 'me' | 'them'; u?: number; f?: boolean; them?: { u: number; f: boolean } }
export type Board = Partial<Record<Region, RegionView>>

/** What each Region shows: its holder (you first), their units and fortress, and any other side's pieces there. */
export function boardOf(st: LotrState, me: string, them: string): Board {
  const b: Board = {}
  for (const r of REGIONS) {
    const mine = isPresent(st, me, r), theirs = isPresent(st, them, r)
    if (!mine && !theirs) { b[r] = {}; continue }
    const holder = mine ? me : them
    const other = mine ? them : me
    b[r] = {
      o: mine ? 'me' : 'them', u: unitsIn(st, r, holder), f: st.fortresses[r].includes(holder),
      ...(mine && theirs ? { them: { u: unitsIn(st, r, other), f: st.fortresses[r].includes(other) } } : {}),
    }
  }
  return b
}
/** The side whose units stand in a Region, and how many (only one side's can: arriving units fight). */
export function unitsOf(b: RegionView): { who: 'me' | 'them'; n: number } | null {
  if (b.u) return { who: b.o!, n: b.u }
  if (b.them?.u) return { who: b.o === 'me' ? 'them' : 'me', n: b.them.u }
  return null
}
/** Each fortress in a Region, by owner. */
export const keepsOf = (b: RegionView): ('me' | 'them')[] => [...(b.f ? [b.o!] : []), ...(b.them?.f ? [b.o === 'me' ? 'them' as const : 'me' as const] : [])]

/** The map's scale and origin inside a w × h box (the map keeps its shape, centred). */
export function mapFit(x: number, y: number, w: number, h: number) {
  const s = Math.min(w / VB[2], h / VB[3])
  const ox = x + (w - VB[2] * s) / 2, oy = y + (h - VB[3] * s) / 2
  return { s, ox, oy, mw: VB[2] * s, mh: VB[3] * s, at: (r: Region): [number, number] => [ox + (RG[r].c[0] - VB[0]) * s, oy + (RG[r].c[1] - VB[1]) * s] }
}

// ── the pieces (U.piece, U.pieces) ─────────────────────────────────────────────────────────────────────────────
export const PIECE = 16
/** A unit standing on the map: the side's unit mark with a hard shadow, its own shadow on the map under it. */
export const pieceHtml = (fellowship: boolean, s = PIECE) =>
  `<span data-sh style="position:absolute;left:1px;right:1px;bottom:-1px;height:5px;border-radius:50%;background:rgba(0,0,0,.6)"></span>` +
  `<span data-fig style="position:absolute;left:0;top:0;width:${s}px;height:${s + 2}px;display:flex;filter:drop-shadow(0 2px 0 #08090F);transform-origin:50% 100%"><span class="mk" style="width:${s + 2}px;height:${s + 2}px">${MARKS[fellowship ? 'parts/unitFellowship' : 'parts/unitSauron']}</span></span>`
export const pieceStyle = (s = PIECE): CSSProperties => ({ position: 'relative', width: s, height: s + 4, display: 'block', flex: 'none' })
/** Where n pieces stand in a group whose top centre is (cx, top): up to 3 a row, 1 px apart, the last row centred. */
export function pieceSpots(n: number, cx: number, top: number): { x: number; y: number }[] {
  const show = Math.min(n, 6), out: { x: number; y: number }[] = []
  for (let i = 0; i < show; i++) {
    const r = Math.floor(i / 3), inRow = Math.min(3, show - r * 3), col = i - r * 3
    const rw = inRow * PIECE + (inRow - 1)
    out.push({ x: cx - rw / 2 + col * (PIECE + 1), y: top + r * (PIECE + 4 + 1) })
  }
  return out
}
function Pieces({ k, fellowship, n, who }: { k: Region; fellowship: boolean; n: number; who: 'me' | 'them' }) {
  const show = Math.min(n, 6)
  return (
    <span data-pieces={k} data-side={who} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, width: Math.max(1, Math.min(show, 3)) * 17 }}>
      {Array.from({ length: show }, (_, i) => <span key={i} data-pc data-side={who} style={pieceStyle()} dangerouslySetInnerHTML={{ __html: pieceHtml(fellowship) }} />)}
      {n > 6 && <b style={{ font: "800 11px/20px 'Work Sans'", color: fellowship ? AMB : EMB }}>+{n - 6}</b>}
    </span>
  )
}

/** A Region's flag (U.flag): the holder's colour with dark text, or a dark outline for nobody. */
export function flagStyle(col: string | null, sel?: boolean): CSSProperties {
  return {
    height: 24, padding: '0 9px 0 6px', borderRadius: 5, display: 'flex', alignItems: 'center', gap: 5, font: "800 10.5px/1 'Work Sans'", letterSpacing: '.08em',
    textTransform: 'uppercase', whiteSpace: 'nowrap',
    ...(col ? { background: col, color: '#0C1420' } : { background: '#15151A', color: INK, boxShadow: 'inset 0 0 0 1px rgba(243,238,228,.35)' }),
    ...(sel ? { boxShadow: `0 0 0 2px ${BG},0 0 0 4px ${INK}` } : {}),
  }
}
/** A fortress: a round keep ringed in its owner's colour. */
export function Keep({ col, s = 24 }: { col: string; s?: number }) {
  return <span data-keep style={{ width: s, height: s, borderRadius: '50%', background: '#15151A', boxShadow: `inset 0 0 0 2px ${col}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Mark name="parts/fortress" size={s * 0.6} color={col} /></span>
}

/** What placing units in a Region would do (C1, item 8): join yours, arrive, or fight n of hers. */
export interface Outcome { t: 'join' | 'arrive' | 'fight'; n: number; have?: number }

export interface MapV2Props {
  x: number; y: number; w: number; h: number
  board: Board
  mySide: 'fellowship' | 'sauron'
  /** Regions that can be chosen: a dashed cream outline; every other Region sinks under a 62 % veil */
  hl?: Region[]
  /** chosen: a solid white outline */
  sel?: Region[]
  /** an outcome chip under each allowed Region's flag (C1) */
  opt?: Partial<Record<Region, Outcome>>
  add?: Partial<Record<Region, number>>
  lose?: Partial<Record<Region, number>>
  /** C2b: a dotted trail from one Region to another */
  arrow?: [Region, Region]
  onRegion?: (r: Region) => void
  style?: CSSProperties
  /** drawn in the map's own coordinates, over the Regions */
  layer?: (id: string) => ReactNode
  /** whose fill each Region shows, when it differs from the labels' board (a beat has yet to repaint it) */
  fills?: Board
}

export function MapV2({ x, y, w, h, board, mySide, hl = [], sel = [], opt = {}, add = {}, lose = {}, arrow, onRegion, style, layer, fills }: MapV2Props) {
  const id = useId().replace(/:/g, '')
  const { s, ox, oy, mw, mh, at } = mapFit(x, y, w, h)
  const theirSide = mySide === 'fellowship' ? 'sauron' : 'fellowship'
  const sideOf = (who: 'me' | 'them') => (who === 'me' ? mySide : theirSide)
  const hlOn = hl.length > 0
  const allowed = (k: Region) => !hlOn || hl.includes(k) || sel.includes(k)
  const pick = (r: Region) => (onRegion && allowed(r) ? () => onRegion(r) : undefined)
  let trail: ReactNode = null
  if (arrow) {
    const [a, b] = arrow.map(k => RG[k].c)
    const sy = a[1] + 27 / s, ey = b[1] + 27 / s, qx = (a[0] + b[0]) / 2, qy = Math.min(sy, ey) - 46
    trail = (
      <g style={{ pointerEvents: 'none' }}>
        <path data-trail d={`M${a[0]} ${sy} Q${qx} ${qy} ${b[0]} ${ey}`} stroke={AMB} strokeWidth="5" strokeLinecap="round" strokeDasharray="0 10" fill="none" />
        <circle cx={a[0]} cy={sy} r="5" fill={AMB} />
        <circle data-target cx={b[0]} cy={ey} r="12" fill="none" stroke={AMB} strokeWidth="2.5" />
        <circle cx={b[0]} cy={ey} r="4" fill={AMB} />
      </g>
    )
  }
  return (
    <div className="abs" style={{ left: 0, top: 0, width: 0, height: 0, ...style }} data-mapbox>
      <svg data-map className="abs" style={{ left: ox, top: oy, overflow: 'visible' }} width={mw} height={mh} viewBox={VB.join(' ')} role="img" aria-label="Map of Middle-earth">
        <defs>
          <Patterns id={id} />
          <clipPath id={`cl${id}`}><path d={COAST} /></clipPath>
          {REGIONS.map(k => <clipPath key={k} id={`rc${id}${k}`}><polygon points={RG[k].p} /></clipPath>)}
        </defs>
        <rect x="0" y="0" width="440" height="600" fill="#10162A" />
        <g dangerouslySetInnerHTML={{ __html: sea() }} />
        <path d={COAST} fill="none" stroke="#3A4A6A" strokeWidth="6" opacity=".5" />
        <g clipPath={`url(#cl${id})`}>
          {REGIONS.map(k => {
            const b = (fills ?? board)[k] ?? {}
            const fill = b.o ? sidePattern(sideOf(b.o), id) : '#2A2C3E'
            return <polygon key={k} data-region={k} points={RG[k].p} fill={fill} onClick={pick(k)} style={pick(k) ? { cursor: 'pointer' } : undefined} />
          })}
          <g style={{ pointerEvents: 'none' }} dangerouslySetInnerHTML={{ __html: terrain() }} />
          {/* the holder's colour runs inside each border, so every Region reads as one side's at a glance */}
          {REGIONS.map(k => {
            const b = (fills ?? board)[k] ?? {}
            return b.o ? <polygon key={k} data-edge={k} points={RG[k].p} fill="none" stroke={mapCol(sideOf(b.o))} strokeOpacity=".85" strokeWidth="7" clipPath={`url(#rc${id}${k})`} style={{ pointerEvents: 'none' }} /> : null
          })}
          {REGIONS.map(k => <polygon key={k} points={RG[k].p} fill="none" stroke="#0B0E1A" strokeWidth="2.5" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />)}
          {hlOn && REGIONS.map(k => (allowed(k) ? null : <polygon key={k} points={RG[k].p} fill="#08090F" fillOpacity=".62" style={{ pointerEvents: 'none' }} />))}
        </g>
        <path d={COAST} fill="none" stroke="#8A9AB8" strokeOpacity=".35" strokeWidth="1" />
        <g clipPath={`url(#cl${id})`} style={{ pointerEvents: 'none' }}>
          {hl.filter(k => !sel.includes(k)).map(k => <polygon key={k} points={RG[k].p} fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="7 5" strokeLinejoin="round" />)}
          {sel.map(k => <polygon key={k} points={RG[k].p} fill={INK} fillOpacity=".08" stroke={INK} strokeWidth="4" strokeLinejoin="round" />)}
        </g>
        {layer && <g clipPath={`url(#cl${id})`} style={{ pointerEvents: 'none' }}>{layer(id)}</g>}
        {trail}
      </svg>
      {REGIONS.map(k => {
        const b = board[k] ?? {}
        const [px, py] = at(k)
        const isSel = sel.includes(k)
        const o = opt[k], a = add[k], l = lose[k]
        const dimd = hlOn && !allowed(k)
        const holder = b.o ? sideOf(b.o) : null
        const units = unitsOf(b), keeps = keepsOf(b)
        const fellowship = (who: 'me' | 'them') => sideOf(who) === 'fellowship'
        // the label column is anchored at the flag, kept inside the map; pieces, chips and fights sit below it
        const est = Math.max(REGION_NAMES[k].length * 8 + 44 + keeps.length * 20, o ? (o.t === 'join' ? 150 : o.t === 'fight' ? 140 : 110) : 0) / 2 + 4
        const cx = Math.max(ox + est, Math.min(ox + mw - est, px))
        const rows = units ? Math.ceil(Math.min(units.n, 6) / 3) : 0
        const estH = 24 + (rows ? 4 + rows * 21 : 0) + (a || l ? 22 : 0) + (o ? 34 : 0)
        const top = Math.min(py - 12, oy + mh - estH - 2)
        const Tag = pick(k) ? 'button' : 'div'
        const label = `${REGION_NAMES[k]}${b.o ? `, ${b.o === 'me' ? 'yours' : 'theirs'}` : ', empty'}${units ? `: ${units.n} ${units.who === 'me' ? 'of your' : 'of their'} units` : ''}${keeps.length ? `, ${keeps.length === 2 ? 'both fortresses' : 'a fortress'}` : ''}`
        return (
          <Tag key={k} className="rlab3" data-lab={k} style={{ left: cx, top, opacity: dimd ? 0.45 : undefined }} onClick={pick(k)} aria-label={label} aria-pressed={Tag === 'button' ? isSel : undefined}>
            <span data-flagrow style={{ display: 'flex', alignItems: 'center' }}>
              {keeps.map((who, i) => <span key={i} style={{ marginRight: -5, zIndex: 1, display: 'flex' }}><Keep col={mapCol(sideOf(who))} /></span>)}
              <span data-flag={k} style={flagStyle(holder ? mapCol(holder) : null, isSel)}><Mark name={REGION_MARK[k]} size={13} />{REGION_NAMES[k]}</span>
            </span>
            {units && <Pieces k={k} fellowship={fellowship(units.who)} n={units.n} who={units.who} />}
            {(a || l) && (
              <span className="us" style={{ gap: 3 }}>
                {!!a && <span className="dl" style={{ background: mapCol(mySide), color: '#0C1420' }}>+{a}</span>}
                {!!l && <span className="dl" style={{ background: EMB, color: '#1A0A06' }}>−{l}</span>}
              </span>
            )}
            {o && <OutcomeChip o={o} sel={isSel} fellowship={mySide === 'fellowship'} k={k} col={mapCol(mySide)} i={Object.keys(opt).indexOf(k)} />}
          </Tag>
        )
      })}
    </div>
  )
}

/** C1's outcome chip: "+2 → 5 · join yours" (your colour), "+2 · arrive" (cream), "2 vs 4 · fight" (ember). */
function OutcomeChip({ o, sel, fellowship, k, col, i }: { o: Outcome; sel: boolean; fellowship: boolean; k: Region; col: string; i: number }) {
  const T = {
    join: [col, '#0C1420', <>+{o.n} <span style={{ opacity: 0.75 }}>→</span> {(o.have ?? 0) + o.n}</>, 'join yours'],
    arrive: [INK, BG, <>+{o.n}</>, 'arrive'],
    fight: [EMB, '#1A0A06', <>{o.n} <span style={{ opacity: 0.75 }}>vs</span> {o.have}</>, 'fight'],
  }[o.t] as [string, string, ReactNode, string]
  return (
    <span data-opt={k} style={{
      display: 'flex', alignItems: 'center', gap: 6, height: 30, padding: '0 10px 0 6px', borderRadius: 15, background: T[0], color: T[1], font: "800 14px/1 'Work Sans'",
      boxShadow: `0 0 0 2px ${BG},0 6px 14px rgba(0,0,0,.5)${sel ? `,0 0 0 5px ${INK}` : ''}`, whiteSpace: 'nowrap', transform: sel ? 'scale(1.06)' : undefined, transformOrigin: '50% 0',
      // M56: each chip pops from its label, 80 apart, as the sheet opens
      animation: `lotr-optpop 260ms cubic-bezier(.3,1.4,.5,1) ${420 + i * 80}ms backwards`, transition: 'transform 220ms cubic-bezier(.3,1.4,.5,1), box-shadow 220ms',
    }}>
      <Mark name={fellowship ? 'parts/unitFellowship' : 'parts/unitSauron'} size={20} />
      {o.t === 'fight' && <Icon name="x" size={12} color="#1A0A06" />}
      {T[2]}<span style={{ font: "600 11px/1 'Work Sans'", letterSpacing: '.04em', textTransform: 'uppercase', opacity: 0.8 }}>{T[3]}</span>
    </span>
  )
}
