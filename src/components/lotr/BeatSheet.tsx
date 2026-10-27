// Duel for Middle-earth: where M5–M8 play (final_A/lotr/MAP_BEATS.md, frames B1–B4). One beat sheet: the choice
// sheet's exact geometry (C1–C3) with no buttons. After your own map choice it stays open (a); for every other map
// event it rises over the table (b): your Landmark, a single-Region placement, a bonus unit, and every one of Priya's
// (with her red edge). Its map plays the beat: units landing (M6), fights (M7), a movement (M8), a Landmark (M5).
// On the map tab (M1) the same map plays in place, with no sheet.
import type { CSSProperties, ReactNode } from 'react'
import type { LotrState, Region } from '../../types/lotr'
import { CONNECTIONS, LANDMARKS, REGIONS, REGION_NAMES } from '../../data/lotrCards'
import { AMBER, EMBER, Mark, REGION_MARK, Ui } from './Parts'
import { MAP_POS } from './MapView'
import { SheetHead } from './SheetHead'

export interface Board { units: LotrState['units']; fortresses: LotrState['fortresses'] }

export type MapAnim =
  | { kind: 'units'; by: string; region: Region; amount: number; fought: number; key: number }
  | { kind: 'move'; by: string; from: Region; to: Region; fought: number; key: number }
  | { kind: 'remove'; by: string; region: Region; what: 'unit' | 'fortress'; key: number }
  | { kind: 'landmark'; by: string; id: string; region: Region; units: number; fought: number; key: number }
  | { kind: 'fortress'; by: string; region: Region; key: number }

export interface SheetState {
  /** how it opened: 'stay' after your own map choice (a), 'rise' for everything else (b) */
  mode: 'stay' | 'rise'
  theirs: boolean
  lead: ReactNode
  title: string
  sub: string
  note: ReactNode
  /** the button that was pressed, fading out (a) */
  pressed?: string
  closing: boolean
  key: number
}

const EASE = { settle: 'cubic-bezier(.2,.8,.2,1)', slide: 'cubic-bezier(.65,0,.35,1)', land: 'cubic-bezier(.3,1.4,.5,1)' }

/** How long a map beat takes, from design's tables (M5–M8). */
export function mapBeatMs(a: MapAnim): number {
  switch (a.kind) {
    case 'units': return 260 + 90 * (a.amount - 1) + (a.fought ? 300 * a.fought + 260 : 0)
    case 'move': return 200 + 520 + 200 + (a.fought ? 300 + 260 : 0)
    case 'remove': return 180 + 260
    case 'landmark': return 680 + (a.units ? 90 * (a.units - 1) + 260 : 0) + (a.fought ? 300 * a.fought + 260 : 0) + 420
    case 'fortress': return 260
  }
}

/** The board after a map beat. */
export function applyToBoard(b: Board, a: MapAnim, enemyOf: (pid: string) => string): Board {
  const units = JSON.parse(JSON.stringify(b.units)) as Board['units']
  const fortresses = JSON.parse(JSON.stringify(b.fortresses)) as Board['fortresses']
  const set = (r: Region, pid: string, n: number) => { if (n > 0) units[r][pid] = n; else delete units[r][pid] }
  const get = (r: Region, pid: string) => units[r]?.[pid] ?? 0
  const arrive = (by: string, r: Region, n: number) => {
    const e = enemyOf(by), lost = Math.min(get(r, by) + n, get(r, e))
    set(r, by, get(r, by) + n - lost); set(r, e, get(r, e) - lost)
  }
  if (a.kind === 'units') arrive(a.by, a.region, a.amount)
  if (a.kind === 'move') { set(a.from, a.by, get(a.from, a.by) - 1); arrive(a.by, a.to, 1) }
  if (a.kind === 'remove') {
    const e = enemyOf(a.by)
    if (a.what === 'unit') set(a.region, e, get(a.region, e) - 1)
    else fortresses[a.region] = fortresses[a.region].filter(id => id !== e)
  }
  if (a.kind === 'fortress' || a.kind === 'landmark') { if (!fortresses[a.region].includes(a.by)) fortresses[a.region] = [...fortresses[a.region], a.by] }
  if (a.kind === 'landmark' && a.units) arrive(a.by, a.region, a.units)
  return { units, fortresses }
}

/** The map, playing one beat. `board` is the board before it. */
export function BeatMap({ st, me, board, anim: focusAnim, still, w, h, reduced, style }: {
  st: LotrState; me: string; board: Board; anim: MapAnim | null; still?: boolean; w: number; h: number; reduced: boolean; style?: CSSProperties
}) {
  // once a beat has played the map rests on the new board, its Regions still in focus (the hold)
  const anim = still ? null : focusAnim
  const px = (r: Region) => MAP_POS[r][0] * w
  const py = (r: Region) => MAP_POS[r][1] * h
  // the disc's centre: the region's box holds the disc (58), a 4 px gap and the 14 px name
  const cy = (r: Region) => py(r) - 9
  const T = (ms: number) => (reduced ? 0 : ms)
  const them = st.seatOrder.find(id => id !== me) ?? me
  const sideOf = (pid: string) => st.players[pid]?.side ?? (pid === me ? 'fellowship' : 'sauron')
  const uCls = (pid: string) => (sideOf(pid) === 'fellowship' ? 'uf' : 'us')
  const fCol = (pid: string) => (sideOf(pid) === 'fellowship' ? '#B6CFEA' : EMBER)
  const by = focusAnim?.by ?? me
  const enemy = by === me ? them : me
  const focus: Region[] = !focusAnim ? [] : focusAnim.kind === 'move' ? [focusAnim.from, focusAnim.to] : [focusAnim.region]
  const target = !anim ? null : anim.kind === 'move' ? anim.to : anim.region
  const held = (pid: string, r: Region) => (board.units[r]?.[pid] ?? 0) > 0 || board.fortresses[r].includes(pid)
  const extras: ReactNode[] = []

  const disc = (r: Region) => {
    const pieces: ReactNode[] = []
    const own = board.units[r]?.[by] ?? 0, theirs = board.units[r]?.[enemy] ?? 0
    const isTarget = r === target
    // arriving and fighting (M6, M7; M5's units)
    const arriving = anim && isTarget ? (anim.kind === 'units' ? anim.amount : anim.kind === 'landmark' ? anim.units : 0) : 0
    const fought = anim && isTarget && (anim.kind === 'units' || anim.kind === 'landmark' || anim.kind === 'move') ? anim.fought : 0
    const landAt = anim?.kind === 'landmark' ? 680 : 0
    const fightAt = anim?.kind === 'units' ? 260 + 90 * (anim.amount - 1) : anim?.kind === 'landmark' ? 680 + 90 * (anim.units - 1) + 260 : anim?.kind === 'move' ? 920 : 0
    const moverOut = anim?.kind === 'move' && r === anim.from ? 1 : 0
    for (let i = 0; i < own - moverOut; i++) pieces.push(<span key={`o${i}`} className={uCls(by)} />)
    for (let i = 0; i < arriving; i++) {
      const k = arriving - 1 - i, dies = k < fought
      pieces.push(<span key={`a${i}`} className={`${uCls(by)} fx`} style={{ ['--fy' as string]: '-50px', ['--px' as string]: dies ? '6px' : '0px',
        animation: `lotr-land 260ms ${EASE.land} ${T(landAt + i * 90)}ms both${dies ? `, lotr-pair-a 180ms ${EASE.slide} ${T(fightAt + k * 300)}ms forwards, lotr-die 180ms ${EASE.settle} ${T(fightAt + k * 300 + 180)}ms forwards` : ''}` } as CSSProperties} />)
    }
    for (let i = 0; i < theirs; i++) {
      const k = theirs - 1 - i
      const dies = (isTarget && k < fought) || (anim?.kind === 'remove' && anim.what === 'unit' && r === anim.region && i === theirs - 1)
      const at = anim?.kind === 'remove' ? 0 : fightAt + k * 300
      pieces.push(<span key={`t${i}`} className={`${uCls(enemy)}${dies ? ' fx' : ''}`} style={dies ? { ['--px' as string]: anim?.kind === 'remove' ? '0px' : '-6px',
        animation: `${anim?.kind === 'remove' ? '' : `lotr-pair-b 180ms ${EASE.slide} ${T(at)}ms forwards, `}lotr-die 180ms ${EASE.settle} ${T(at + (anim?.kind === 'remove' ? 0 : 180))}ms forwards` } as CSSProperties : undefined} />)
    }
    // fortresses: one landing (M5, a fortress placed), one removed
    const landsFort = anim && isTarget && (anim.kind === 'fortress' || anim.kind === 'landmark') && !board.fortresses[r].includes(by)
    for (const pid of [by, enemy]) {
      if (!board.fortresses[r].includes(pid)) continue
      const goes = anim?.kind === 'remove' && anim.what === 'fortress' && r === anim.region && pid === enemy
      pieces.push(<span key={`f${pid}`} className={goes ? 'fx' : undefined} style={{ color: fCol(pid), display: 'flex', ...(goes ? { animation: `lotr-die 260ms ${EASE.settle} 0ms forwards` } : {}) }}><Mark name="parts/fortress" size={18} /></span>)
    }
    if (landsFort) pieces.push(<span key="fl" className="fx" style={{ color: fCol(by), display: 'flex', ['--fy' as string]: '-40px', animation: `lotr-land 260ms ${EASE.land} ${T(anim?.kind === 'landmark' ? 420 : 0)}ms both` } as CSSProperties}><Mark name="parts/fortress" size={18} /></span>)
    // bursts between each fighting pair (M7, 260 settle at 160)
    const pairs = anim?.kind === 'remove' && r === anim.region ? 1 : fought
    for (let k = 0; k < pairs; k++) {
      const at = anim?.kind === 'remove' ? 0 : fightAt + k * 300
      pieces.push(<span key={`b${k}`} className="fx" style={{ position: 'absolute', left: '50%', top: '50%', width: 30, height: 30, marginLeft: -15, marginTop: -15, borderRadius: '50%',
        boxShadow: `0 0 0 2px ${AMBER}`, animation: `lotr-burst 260ms ${EASE.settle} ${T(at + 160)}ms both` }} />)
    }
    // the beacon flares on a region newly held (M5: after the last unit)
    if (anim?.kind === 'landmark' && isTarget && !held(by, r)) {
      pieces.push(<span key="flare" className="peakfire y fx" style={{ position: 'absolute', left: '50%', top: -4, transformOrigin: '50% 100%',
        background: by === me ? undefined : 'radial-gradient(circle at 50% 70%,#FFD0C0 0 22%,#E5664A 23% 60%,#9E2B1E 61%)',
        animation: `lotr-flare 420ms ${EASE.settle} ${T(fightAt + (anim.fought ? anim.fought * 300 : 0))}ms both` }} />)
    }
    return pieces
  }

  // the Landmark's plaque drops beside its region (M5: 420 land, scale 1.2 → 1)
  if (anim?.kind === 'landmark') {
    extras.push(<span key="pin" className="fx" style={{ position: 'absolute', left: px(anim.region) + 17, top: cy(anim.region) - 43, width: 28, height: 28, borderRadius: '50%', background: '#E9E3D6', color: '#1E1C1A',
      display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 2px #141418', zIndex: 4, ['--fy' as string]: '-60px', animation: `lotr-land-big 420ms ${EASE.land} both` } as CSSProperties}>
      <Ui name="tower" size={16} />
    </span>)
  }
  // the movement (M8): the path draws (260 slide), the unit travels it (520 slide at 200), the path fades (180 at 720)
  let path: ReactNode = null
  if (anim?.kind === 'move') {
    const ax = px(anim.from), ay = cy(anim.from), bx = px(anim.to), by2 = cy(anim.to)
    const d = Math.hypot(bx - ax, by2 - ay), ux = (bx - ax) / d, uy = (by2 - ay) / d
    const sx = ax + ux * 38, sy = ay + uy * 38, ex = bx - ux * 40, ey = by2 - uy * 40
    const len = Math.hypot(ex - sx, ey - sy)
    path = <g className="fx" style={{ animation: `lotr-fade-out 180ms linear ${T(720)}ms forwards` }}>
      <line x1={sx} y1={sy} x2={ex} y2={ey} stroke={AMBER} strokeWidth={4} strokeLinecap="round" strokeDasharray={len}
        style={{ ['--len' as string]: len, animation: `lotr-draw 260ms ${EASE.slide} both` } as CSSProperties} />
      <path d={`M${ex + ux * 8} ${ey + uy * 8} L${ex - uy * 8 - ux * 4} ${ey + ux * 8 - uy * 4} L${ex + uy * 8 - ux * 4} ${ey - ux * 8 - uy * 4}z`} fill={AMBER} className="fx"
        style={{ animation: `lotr-fade-in 120ms linear ${T(200)}ms both` }} />
    </g>
    extras.push(<span key="mover" className={`${uCls(anim.by)} fx`} style={{ position: 'absolute', left: ax - 6, top: ay - 6, zIndex: 5, ['--tx' as string]: `${bx - ax}px`, ['--ty' as string]: `${by2 - ay}px`,
      animation: `lotr-mv 520ms ${EASE.slide} ${T(200)}ms both${anim.fought ? `, lotr-die 180ms ${EASE.settle} ${T(920 + 180)}ms forwards` : ''}` } as CSSProperties} />)
  }

  return (
    <div style={{ position: 'absolute', width: w, height: h, ...style }}>
      <svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
        {CONNECTIONS.map(([a, b]) => <line key={`${a}-${b}`} x1={px(a)} y1={py(a)} x2={px(b)} y2={py(b)} stroke="rgba(243,238,228,.28)" strokeWidth={2} strokeDasharray="1 6" strokeLinecap="round" />)}
        {path}
      </svg>
      {REGIONS.map(r => {
        const own = held(me, r) ? 'y' : held(them, r) ? 'o' : ''
        const isFocus = focus.includes(r)
        const cls = ['rg2', own, isFocus ? 'sel' : '', focusAnim && !isFocus ? 'dim' : ''].filter(Boolean).join(' ')
        const pieces = disc(r)
        return (
          <div key={`${r}${focusAnim?.key ?? ''}${still ? 's' : ''}`} className={cls} style={{ left: px(r), top: py(r) }}>
            <div className="d" style={{ position: 'relative' }}>{pieces.length ? pieces : <span style={{ color: 'rgba(243,238,228,.35)', display: 'flex' }}><Mark name={REGION_MARK[r]} size={18} /></span>}</div>
            <b>{REGION_NAMES[r]}</b>
          </div>
        )
      })}
      {extras}
    </div>
  )
}

/** The beat sheet (B1–B4): the choice sheet's geometry, a "Tap to skip" header, the map, the note. */
export function BeatSheet({ sheet, top, compact, mapH, onSkip, children }: {
  sheet: SheetState; top: (y: number) => string; compact: boolean; mapH: number; onSkip: () => void; children: ReactNode
}) {
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const enter = sheet.mode === 'rise'
    ? (reduced ? 'lotr-fade-in 120ms linear both' : `lotr-sheet-up 280ms ${EASE.slide} both`)
    : 'none'
  const leave = reduced ? 'lotr-fade-out 120ms linear forwards' : `lotr-sheet-down 240ms ${EASE.slide} forwards`
  return (
    <>
      <div className="dimmer" onClick={onSkip} style={{ animation: sheet.mode === 'stay' ? 'none' : undefined }} />
      <div key={sheet.key} className="sheet fx" role="status" onClick={onSkip}
        style={{ top: top(compact ? 40 : 100), cursor: 'pointer', animation: sheet.closing ? leave : enter,
          ...(sheet.theirs ? { boxShadow: `0 -2px 0 ${EMBER}, 0 -20px 40px rgba(0,0,0,.5)` } : {}) }}>
        <SheetHead lead={sheet.lead} title={sheet.title} sub={sheet.sub} right={<span className="sht" style={{ fontSize: 12 }}>Tap to skip</span>} />
        <div style={{ position: 'relative', height: mapH, marginTop: compact ? 8 : 16 }}>{children}</div>
        <div className="note" style={{ marginTop: 18 }}>{sheet.note}</div>
      </div>
      {sheet.pressed && (
        <div className="foot btns fx" style={{ animation: 'lotr-fade-out 120ms linear forwards', pointerEvents: 'none' }}>
          <span className="bt p">{sheet.pressed}</span>
        </div>
      )}
    </>
  )
}

export const landmarkRegion = (id: string) => LANDMARKS[id].region
