// Duel for Middle-earth, round 2: the map of Middle-earth (U.map in final_A/lotr/v2/ui.js; frames M1, C1–C3, the beat
// sheet, E4). Seven Regions tile one plane clipped to a single coastline; yours are dotted gold, the opponent's hatched
// red; the terrain, rivers and sea are design's (W.mapTerrain, W.mapSea). Labels carry the side, units and fortresses.
import { useId } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { LotrState, Region } from '../../types/lotr'
import { REGIONS, REGION_NAMES } from '../../data/lotrCards'
import { isPresent, unitsIn } from '../../utils/lotrLogic'
import { W } from './art'
import { AMB, EMB, INK, Tok, mapCol } from './Card'
import { Mark, REGION_MARK } from './Parts'
import { Roll } from './Roll'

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
const VB = [16, 12, 410, 560] as const

// the terrain and sea never change: drawn once
let TERRAIN: string | null = null, SEA: string | null = null
const terrain = () => (TERRAIN ??= W.mapTerrain('m'))
const sea = () => (SEA ??= W.mapSea())

/** A Region's pattern by its holder's side: the Fellowship's blue dots, Sauron's red hatching (whoever is looking). */
export const sidePattern = (s: 'fellowship' | 'sauron', id: string) => (s === 'sauron' ? `url(#ht${id})` : `url(#dt${id})`)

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

/** The map's scale and origin inside a w × h box (the map keeps its shape, centred). */
export function mapFit(x: number, y: number, w: number, h: number) {
  const s = Math.min(w / VB[2], h / VB[3])
  const ox = x + (w - VB[2] * s) / 2, oy = y + (h - VB[3] * s) / 2
  return { s, ox, oy, at: (r: Region): [number, number] => [ox + (RG[r].c[0] - VB[0]) * s, oy + (RG[r].c[1] - VB[1]) * s] }
}

export interface MapV2Props {
  x: number; y: number; w: number; h: number
  board: Board
  mySide: 'fellowship' | 'sauron'
  /** Regions that can be chosen: dashed outline; the others dim */
  hl?: Region[]
  sel?: Region[]
  add?: Partial<Record<Region, number>>
  lose?: Partial<Record<Region, number>>
  arrow?: [Region, Region]
  onRegion?: (r: Region) => void
  style?: CSSProperties
  /** drawn in the map's own coordinates, over the Regions (the beats' wipes, trails) */
  layer?: (id: string) => ReactNode
  /** whose pattern each Region shows, when it differs from the labels' board (a beat's wipe has yet to repaint it) */
  fills?: Board
}

export function MapV2({ x, y, w, h, board, mySide, hl = [], sel = [], add = {}, lose = {}, arrow, onRegion, style, layer, fills }: MapV2Props) {
  const id = useId().replace(/:/g, '')
  const { s, ox, oy, at } = mapFit(x, y, w, h)
  const theirSide = mySide === 'fellowship' ? 'sauron' : 'fellowship'
  const unitMark = (who: 'me' | 'them') => ((who === 'me' ? mySide : theirSide) === 'fellowship' ? 'parts/unitFellowship' : 'parts/unitSauron')
  const pick = (r: Region) => (onRegion && (hl.includes(r) || sel.includes(r)) ? () => onRegion(r) : undefined)
  let arrowPath: string | null = null
  if (arrow) {
    const [a, b] = arrow.map(k => RG[k].c)
    arrowPath = `M${a[0]} ${a[1] + 22} Q${(a[0] + b[0]) / 2 + 30} ${(a[1] + b[1]) / 2} ${b[0]} ${b[1] - 26}`
  }
  return (
    <div className="abs" style={{ left: 0, top: 0, width: 0, height: 0, ...style }} data-map>
      <svg className="abs" style={{ left: ox, top: oy }} width={VB[2] * s} height={VB[3] * s} viewBox={VB.join(' ')} role="img" aria-label="Map of Middle-earth">
        <defs>
          <pattern id={`ht${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#3A2329" /><line x1="0" y1="0" x2="0" y2="7" stroke="#5E323C" strokeWidth="2.5" /></pattern>
          <pattern id={`dt${id}`} width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#1F2A3E" /><circle cx="4" cy="4" r="1.2" fill="#4A6488" /></pattern>
          <clipPath id={`cl${id}`}><path d={COAST} /></clipPath>
          <marker id={`ar${id}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill={AMB} /></marker>
        </defs>
        <rect x="0" y="0" width="440" height="600" fill="#10162A" />
        <g dangerouslySetInnerHTML={{ __html: sea() }} />
        <path d={COAST} fill="none" stroke="#3A4A6A" strokeWidth="6" opacity=".5" />
        <g clipPath={`url(#cl${id})`}>
          {REGIONS.map(k => {
            const b = (fills ?? board)[k] ?? {}
            const holder = b.o === 'me' ? mySide : b.o === 'them' ? theirSide : null
            const fill = holder ? sidePattern(holder, id) : '#2A2C3E'
            const dim = hl.length > 0 && !hl.includes(k) && !sel.includes(k)
            return <polygon key={k} points={RG[k].p} fill={fill} stroke="#0B0E1A" strokeWidth="3" strokeLinejoin="round" opacity={dim ? 0.45 : undefined}
              onClick={pick(k)} style={pick(k) ? { cursor: 'pointer' } : undefined} />
          })}
          <g style={{ pointerEvents: 'none' }} dangerouslySetInnerHTML={{ __html: terrain() }} />
        </g>
        <path d={COAST} fill="none" stroke="#8A9AB8" strokeOpacity=".35" strokeWidth="1" />
        <g clipPath={`url(#cl${id})`} style={{ pointerEvents: 'none' }}>
          {hl.filter(k => !sel.includes(k)).map(k => <polygon key={k} points={RG[k].p} fill="none" stroke={INK} strokeOpacity=".7" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />)}
          {sel.map(k => <polygon key={k} points={RG[k].p} fill={AMB} fillOpacity=".1" stroke={AMB} strokeWidth="3" strokeLinejoin="round" />)}
        </g>
        {layer && <g clipPath={`url(#cl${id})`} style={{ pointerEvents: 'none' }}>{layer(id)}</g>}
        {arrowPath && <path d={arrowPath} stroke={AMB} strokeWidth="4" fill="none" markerEnd={`url(#ar${id})`} strokeLinecap="round" style={{ pointerEvents: 'none' }} />}
      </svg>
      {REGIONS.map(k => {
        const b = board[k] ?? {}
        const [px, py] = at(k)
        const side = b.o === 'me' ? mySide : b.o === 'them' ? theirSide : null
        const isSel = sel.includes(k)
        const a = add[k], l = lose[k]
        const Tag = pick(k) ? 'button' : 'div'
        const label = `${REGION_NAMES[k]}${b.o ? `, ${b.o === 'me' ? 'yours' : 'theirs'}: ${b.u ?? 0} units${b.f ? ' and a fortress' : ''}` : ', empty'}`
        return (
          <Tag key={k} className="rlab" style={{ left: px, top: py }} onClick={pick(k)} aria-label={label} aria-pressed={Tag === 'button' ? isSel : undefined} data-region={k}>
            <span className={`nm ${isSel ? 'sel' : side ? (side === 'sauron' ? 'sau' : 'fel') : ''}`}>{side && <Tok side={side} s={15} />}<Mark name={REGION_MARK[k]} size={13} />{REGION_NAMES[k]}</span>
            {(b.u || b.f || a || b.them) && (
              <span className="us">
                {!!b.u && <span data-u={b.o} style={{ display: 'flex', alignItems: 'center', gap: 1 }}><Mark name={unitMark(b.o!)} size={16} /><Roll value={b.u} /></span>}
                {b.f && <span data-f={b.o} style={{ display: 'flex' }}><Mark name="parts/fortress" size={16} color={mapCol(side)} /></span>}
                {b.them && <>
                  {!!b.them.u && <span data-u={b.o === 'me' ? 'them' : 'me'} style={{ display: 'flex', alignItems: 'center', gap: 1 }}><Mark name={unitMark(b.o === 'me' ? 'them' : 'me')} size={16} /><Roll value={b.them.u} /></span>}
                  {b.them.f && <span data-f={b.o === 'me' ? 'them' : 'me'} style={{ display: 'flex' }}><Mark name="parts/fortress" size={16} color={mapCol(side === 'sauron' ? 'fellowship' : 'sauron')} /></span>}
                </>}
                {!!a && <span className="dl" style={{ background: AMB, color: '#2A1806' }}>+{a}</span>}
                {!!l && <span className="dl" style={{ background: EMB, color: '#1A0A06' }}>−{l}</span>}
              </span>
            )}
          </Tag>
        )
      })}
    </div>
  )
}
