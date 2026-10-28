// Duel for Middle-earth, round 2: where the map beats play (MAP_BEATS.md: the choice sheet's geometry, no buttons;
// final_A/lotr/v2 motion M5–M8, M36). After your own map choice it stays; for every other map event it rises (with an
// ember edge for the other player's). The map is the round 2 map; each beat's pieces fly over it at design's timings.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { LotrState, Region } from '../../types/lotr'
import { LANDMARKS, REGIONS } from '../../data/lotrCards'
import { opponentOf } from '../../utils/lotrLogic'
import { AMB, EMB, INK, mapCol } from './Card'
import { LandmarkScene } from './art'
import { Mark } from './Parts'
import { MapV2, RG, mapFit, sidePattern } from './MapV2'
import type { Board as ViewBoard } from './MapV2'
import { Head, Note, Panel } from './Sheet'
import { T, an } from './motion'
import type { Frame } from './frame'

export interface Board { units: LotrState['units']; fortresses: LotrState['fortresses'] }

export type MapAnim =
  | { kind: 'units'; by: string; region: Region; amount: number; fought: number; key: number }
  | { kind: 'move'; by: string; from: Region; to: Region; fought: number; key: number }
  | { kind: 'remove'; by: string; region: Region; what: 'unit' | 'fortress'; key: number }
  | { kind: 'landmark'; by: string; id: string; region: Region; units: number; fought: number; key: number }
  | { kind: 'fortress'; by: string; region: Region; key: number }

export interface SheetState {
  mode: 'stay' | 'rise'
  theirs: boolean
  lead: ReactNode
  title: string
  sub: string
  note: ReactNode
  pressed?: string
  closing: boolean
  key: number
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

const present = (b: Board, pid: string, r: Region) => (b.units[r]?.[pid] ?? 0) > 0 || b.fortresses[r].includes(pid)

/**
 * The Region's new holder as this phone shows it, if a beat changes it (M36), else null. The map shows a Region as
 * yours whenever you are present in it (boardOf), so a fortress Priya adds where your units stand changes nothing.
 */
export function newHolder(before: Board, after: Board, r: Region, me: string, them: string): string | null {
  const own = (b: Board) => (present(b, me, r) ? me : present(b, them, r) ? them : '')
  const was = own(before), now = own(after)
  return was !== now && now ? now : null
}

/**
 * How long a map beat takes, from design's tables: M6 (each unit 300 land, 90 apart; the count rolls, 220 at 300),
 * M7 (520 + 120 per extra pair), M8 (900, landing at 780 + 260), M5 (the tile 460, the pin at 900, the fortress at
 * 1100, units from 1300), M36 (1300 + 260 after the fight).
 */
export function mapBeatMs(a: MapAnim, hands: boolean): number {
  const fight = (n: number) => (n ? 520 + 120 * (n - 1) + 200 : 0)
  const wipe = hands ? 900 + 260 : 0
  switch (a.kind) {
    case 'units': return 300 + 90 * (a.amount - 1) + 220 + fight(a.fought) + wipe
    case 'move': return 1040 + fight(a.fought) + wipe
    case 'remove': return 520
    case 'landmark': return 1300 + (a.units ? 300 + 90 * (a.units - 1) + 220 : 0) + fight(a.fought) + wipe
    case 'fortress': return 260
  }
}

function toView(st: LotrState, me: string, b: Board): ViewBoard {
  const them = opponentOf(st, me)
  const v: ViewBoard = {}
  for (const r of REGIONS) {
    const mine = present(b, me, r), theirs = present(b, them, r)
    if (!mine && !theirs) { v[r] = {}; continue }
    const holder = mine ? me : them, other = mine ? them : me
    v[r] = { o: mine ? 'me' : 'them', u: b.units[r]?.[holder] ?? 0, f: b.fortresses[r].includes(holder),
      ...(mine && theirs ? { them: { u: b.units[r]?.[other] ?? 0, f: b.fortresses[r].includes(other) } } : {}) }
  }
  return v
}

/** The map playing one beat over `board` (the board before it); `still` once it has played (the hold). */
export function BeatMapV2({ st, me, board, anim, still, x, y, w, h }: {
  st: LotrState; me: string; board: Board; anim: MapAnim | null; still: boolean; x: number; y: number; w: number; h: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const mySide = st.players[me]?.side ?? 'fellowship'
  const fit = mapFit(x, y, w, h)
  const focus: Region[] = !anim ? [] : anim.kind === 'move' ? [anim.from, anim.to] : [anim.region]
  const target = !anim ? null : anim.kind === 'move' ? anim.to : anim.region
  const sideOf = (pid: string) => st.players[pid]?.side ?? (pid === me ? 'fellowship' : 'sauron')
  const unitMark = (pid: string) => (sideOf(pid) === 'fellowship' ? 'parts/unitFellowship' : 'parts/unitSauron')
  const enemyOf = (pid: string) => opponentOf(st, pid)
  const after = anim ? applyToBoard(board, anim, enemyOf) : board
  const holder = anim && target ? newHolder(board, after, target, me, opponentOf(st, me)) : null
  const hands = !!holder
  // the labels count along with the beat: each unit as it lands, each pair as it goes, the fortress as it pops
  const [mid, setMid] = useState<{ key: number; b: Board } | null>(null)
  const labels = anim && !still && mid?.key === anim.key ? mid.b : board
  const who = (pid: string) => (pid === me ? 'me' : 'them')

  useEffect(() => {
    const root = ref.current
    if (!root || !anim || still || !target) return
    const q = (s: string) => root.querySelector(s) as HTMLElement | null
    const qa = (s: string) => [...root.querySelectorAll(s)] as HTMLElement[]
    const [tx, ty] = fit.at(target)
    const timers: number[] = []
    let cur = board
    const at = (ms: number, f: (b: Board) => Board, pop?: string) => timers.push(window.setTimeout(() => {
      cur = f(cur)
      setMid({ key: anim.key, b: cur })
      if (pop) requestAnimationFrame(() => an(root.querySelector(`[data-region="${target}"] ${pop}`), [{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'scale(1)' }], 260, 0, 'land'))
    }, T(ms)))
    const units = (r: Region, pid: string, n: number) => (b: Board): Board => {
      const u = JSON.parse(JSON.stringify(b.units)) as Board['units']
      const v = (u[r]?.[pid] ?? 0) + n
      if (v > 0) u[r] = { ...u[r], [pid]: v }; else if (u[r]) delete u[r][pid]
      return { units: u, fortresses: b.fortresses }
    }
    const fort = (r: Region, pid: string) => (b: Board): Board => ({ units: b.units, fortresses: { ...b.fortresses, [r]: b.fortresses[r].includes(pid) ? b.fortresses[r] : [...b.fortresses[r], pid] } })
    const enemy = enemyOf(anim.by)
    let t0 = 0
    // M5: the tile drops onto its Region from above the screen, 1.2 → 1 (460 land); holds; shrinks into a pin by the
    // label (320 settle at 900); the fortress pops in the label itself at 1100, where it stays
    if (anim.kind === 'landmark') {
      an(q('[data-fx="tile"]'), [{ transform: `translate(0,${-ty - 140}px) scale(1.2)`, opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.33 }, { transform: 'none', opacity: 1, offset: 0.73 },
        { transform: 'translate(46px,-24px) scale(.2)', opacity: 0 }], 1220, 0, 'land')
      at(1100, fort(anim.region, anim.by), `[data-f="${who(anim.by)}"]`)
      t0 = 1300
    }
    if (anim.kind === 'fortress') at(0, fort(anim.region, anim.by), `[data-f="${who(anim.by)}"]`)
    // M6: each unit drops from 40 px above onto the label's count (300 land), 90 apart; the count rolls as it lands
    const label = q(`[data-region="${target}"]`)
    const rb = root.getBoundingClientRect()
    const spot = () => {
      const el = label?.querySelector(`[data-u="${who(anim.by)}"]`) ?? label?.querySelector('.us') ?? label
      const r = el?.getBoundingClientRect()
      return r ? [r.left - rb.left + Math.min(r.width, 16) / 2, r.top - rb.top + r.height / 2] : [tx, ty + 14]
    }
    const [sx, sy] = spot()
    qa('[data-fx="drop"]').forEach((el, i) => {
      const dx = sx - 9 - el.offsetLeft, dy = sy - 9 - el.offsetTop
      an(el, [{ transform: `translate(${dx}px,${dy - 40}px)`, opacity: 0 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 1, offset: 0.6 }, { transform: `translate(${dx}px,${dy}px) scale(.6)`, opacity: 0 }], 520, t0 + i * 90, 'land')
      at(t0 + i * 90 + 300, units(target, anim.by, 1), i === 0 ? `[data-u="${who(anim.by)}"]` : undefined)
    })
    if (anim.kind === 'remove') at(360, b => (anim.what === 'unit' ? units(anim.region, enemy, -1)(b) : { units: b.units, fortresses: { ...b.fortresses, [anim.region]: b.fortresses[anim.region].filter(id => id !== enemy) } }))
    // a moving unit leaves its count as it lifts and joins the other as it lands
    if (anim.kind === 'move') { at(140, units(anim.from, anim.by, -1)); at(780, units(anim.to, anim.by, 1), `[data-u="${who(anim.by)}"]`) }
    // M8: the unit lifts 8 px (140 settle); the trail draws (640 slide at 140); the unit follows the curve, growing 1.25× mid-flight; lands with a dust ring (260 land at 780)
    if (anim.kind === 'move') {
      const [ax, ay] = fit.at(anim.from)
      const mover = q('[data-fx="mover"]')
      const kf: Keyframe[] = [{ transform: 'translate(0,0)', offset: 0 }, { transform: 'translate(0,-8px)', offset: 140 / 780 }]
      for (let i = 1; i <= 8; i++) {
        const t = i / 8, cx = (ax + tx) / 2 + 30 * fit.s, cy = (ay + ty) / 2
        const bx = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * cx + t * t * tx, by = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * cy + t * t * ty
        kf.push({ transform: `translate(${bx - ax}px,${by - ay - 8 * (1 - t)}px) scale(${1 + 0.25 * Math.sin(Math.PI * t)})`, offset: (140 + 640 * t) / 780 })
      }
      an(mover, kf, 780, 0, 'linear')
      an(mover, [{ opacity: 1 }, { opacity: 0 }], 120, 900, 'linear')
      const trail = root.querySelector('[data-fx="trail"]') as SVGPathElement | null
      if (trail) { const len = trail.getTotalLength?.() ?? 200; trail.style.strokeDasharray = `${len}`; an(trail, [{ strokeDashoffset: len }, { strokeDashoffset: 0 }], 640, 140, 'slide'); an(trail, [{ opacity: 1 }, { opacity: 0 }], 200, 900, 'linear') }
      an(q('[data-fx="dust"]'), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.4)', opacity: 0.6, offset: 0.4 }, { transform: 'scale(1.8)', opacity: 0 }], 420, 780, 'settle')
      t0 = 1040
    } else if (anim.kind === 'units' || anim.kind === 'landmark') {
      t0 += 300 + 90 * ((anim.kind === 'units' ? anim.amount : anim.units) - 1) + 220
    }
    // M7: the two sides' units slide together (220 in); an ember flash and × (180 at 220); both shrink to 0 in pairs, 120 apart (240 in at 260)
    qa('[data-fx="pair"]').forEach((el, i) => {
      const at = t0 + Math.floor(i / 2) * 120
      const dx = i % 2 ? -14 : 14
      an(el, [{ transform: 'none', opacity: 1 }, { transform: `translateX(${dx}px)`, opacity: 1, offset: 0.46 }, { transform: `translateX(${dx}px) scale(0)`, opacity: 0 }], 480, at, 'in')
    })
    const pairs = 'fought' in anim ? anim.fought : 0
    for (let k = 0; k < pairs; k++) at(t0 + k * 120 + 300, b => units(target, enemy, -1)(units(target, anim.by, -1)(b)))
    qa('[data-fx="flash"]').forEach((el, i) => an(el, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.5)', opacity: 1 }, { transform: 'scale(2)', opacity: 0 }], 360, t0 + 200 + i * 120, 'linear'))
    // removing a unit or a fortress: it shrinks and fades with a flash (240 in)
    if (anim.kind === 'remove') {
      an(q('[data-fx="gone"]'), [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], 240, 120, 'in')
      an(q('[data-fx="flash"]'), [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.5)', opacity: 1 }, { transform: 'scale(2)', opacity: 0 }], 360, 0, 'linear')
    }
    // M36: the new holder's pattern wipes across the Region from where the unit stands (circle, 600 settle)
    if (hands) {
      const fight = 'fought' in anim && anim.fought ? 520 + 120 * (anim.fought - 1) : 0
      an(root.querySelector('[data-fx="wipe"]'), [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], 600, t0 + fight, 'settle', { keep: true })
    }
    // and at the end the labels hold exactly what the board will
    at(Math.max(0, mapBeatMs(anim, hands) - 40), () => after)
    return () => timers.forEach(clearTimeout)
  }, [anim?.key, still]) // eslint-disable-line react-hooks/exhaustive-deps

  const pieces: ReactNode[] = []
  if (anim && !still && target) {
    const [tx, ty] = fit.at(target)
    const enemy = opponentOf(st, anim.by)
    const arriving = anim.kind === 'units' ? anim.amount : anim.kind === 'landmark' ? anim.units : 0
    for (let i = 0; i < arriving; i++) pieces.push(<span key={`d${i}`} data-fx="drop" className="abs" style={{ left: tx - 9 + (i - (arriving - 1) / 2) * 12, top: ty + 2 }}><Mark name={unitMark(anim.by)} size={18} /></span>)
    const fought = 'fought' in anim ? anim.fought : 0
    for (let k = 0; k < fought; k++) {
      pieces.push(<span key={`pa${k}`} data-fx="pair" className="abs" style={{ left: tx - 30, top: ty + 14 + k * 4 }}><Mark name={unitMark(anim.by)} size={20} /></span>)
      pieces.push(<span key={`pb${k}`} data-fx="pair" className="abs" style={{ left: tx + 10, top: ty + 14 + k * 4 }}><Mark name={unitMark(enemy)} size={20} /></span>)
      pieces.push(<span key={`fl${k}`} data-fx="flash" className="abs" style={{ left: tx - 17, top: ty + 8, width: 34, height: 34, borderRadius: '50%', background: `radial-gradient(#FFF0B8,${EMB} 45%,rgba(229,102,74,0) 70%)`, opacity: 0 }} />)
    }
    if (anim.kind === 'remove') {
      pieces.push(<span key="gone" data-fx="gone" className="abs" style={{ left: tx - 10, top: ty + 12 }}>{anim.what === 'unit' ? <Mark name={unitMark(enemy)} size={20} /> : <Mark name="parts/fortress" size={20} color={mapCol(sideOf(enemy))} />}</span>)
      pieces.push(<span key="flash" data-fx="flash" className="abs" style={{ left: tx - 17, top: ty + 6, width: 34, height: 34, borderRadius: '50%', background: `radial-gradient(#FFF0B8,${EMB} 45%,rgba(229,102,74,0) 70%)`, opacity: 0 }} />)
    }
    if (anim.kind === 'move') {
      const [ax, ay] = fit.at(anim.from)
      pieces.push(<span key="mover" data-fx="mover" className="abs" style={{ left: ax - 14, top: ay + 6, width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'radial-gradient(rgba(255,181,71,.35),rgba(0,0,0,0) 70%)', zIndex: 3 }}><Mark name={unitMark(anim.by)} size={24} /></span>)
      pieces.push(<span key="dust" data-fx="dust" className="abs" style={{ left: tx - 20, top: ty + 20, width: 40, height: 14, borderRadius: '50%', border: `2px solid ${INK}`, opacity: 0 }} />)
    }
    if (anim.kind === 'landmark') {
      const tw = 120, th = 86
      pieces.push(
        <div key="tile" data-fx="tile" className="tile" style={{ left: tx - tw / 2, top: ty - th / 2 - 10, width: tw, height: th, zIndex: 4, boxShadow: '0 14px 30px rgba(0,0,0,.55),0 4px 0 #08090F' }}>
          <div className="tw" style={{ bottom: 24 }}><LandmarkScene id={anim.id} /></div>
          <div className="tn"><Mark name="parts/landmark" size={14} />{LANDMARKS[anim.id].name}</div>
        </div>,
      )
    }
  }
  const wipeFor = holder && target && anim && !still ? holder : null
  return (
    <div ref={ref} className="abs" style={{ left: 0, top: 0 }}>
      <MapV2 x={x} y={y} w={w} h={h} board={toView(st, me, labels)} fills={toView(st, me, board)} mySide={mySide} hl={focus} sel={target ? [target] : []}
        layer={id => (
          <>
            {anim?.kind === 'move' && !still && (() => {
              const a = RG[anim.from].c, b = RG[anim.to].c
              return <path data-fx="trail" d={`M${a[0]} ${a[1] + 22} Q${(a[0] + b[0]) / 2 + 30} ${(a[1] + b[1]) / 2} ${b[0]} ${b[1] - 26}`} stroke={AMB} strokeWidth="4" fill="none" strokeLinecap="round" />
            })()}
            {wipeFor && target && <>
              <clipPath id={`wp${id}`}><circle data-fx="wipe" cx={RG[target].c[0]} cy={RG[target].c[1]} r="260" style={{ transformBox: 'fill-box', transformOrigin: 'center', transform: 'scale(0)' }} /></clipPath>
              <polygon points={RG[target].p} fill={sidePattern(sideOf(wipeFor), id)} stroke="#0B0E1A" strokeWidth="3" clipPath={`url(#wp${id})`} />
            </>}
          </>
        )} />
      {pieces}
    </div>
  )
}

/** The beat sheet: C1's geometry with no buttons, "Tap to skip", the map playing its beat, the note. */
export function BeatSheetV2({ F, sheet, onSkip, children }: { F: Frame; sheet: SheetState; onSkip: () => void; children: (g: { x: number; y: number; w: number; h: number }) => ReactNode }) {
  const top = F.st + (F.c ? 6 : 20)
  const ft = F.H - F.sb - 12 - 52
  const noteY = ft - (F.c ? 58 : 72)
  const mt = top + (F.c ? 78 : 92)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (sheet.closing) an(el, [{ transform: 'none' }, { transform: `translateY(${F.H - top}px)` }], 240, 0, 'slide')
    else if (sheet.mode === 'rise') an(el, [{ transform: `translateY(${F.H - top}px)` }, { transform: 'none' }], 280, 0, 'slide')
  }, [sheet.closing, sheet.key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H, zIndex: 20 }} onClick={onSkip} role="status" aria-label={`${sheet.title}. Tap to skip.`}>
      <div className="abs" style={{ inset: 0, background: 'rgba(8,9,15,.62)' }} />
      <div ref={ref} className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H }}>
        <Panel F={F} top={top} style={{ animation: 'none', ...(sheet.theirs ? { boxShadow: `0 -2px 0 ${EMB}` } : {}) }}>
          <div style={{ position: 'absolute', left: 16, right: 16, top: 22 }}>
            <Head F={F} lead={sheet.lead} title={sheet.title} sub={sheet.sub} />
            <span style={{ position: 'absolute', right: 0, top: 4, font: "500 12px 'Work Sans'", color: '#BCB6AB' }}>Tap to skip</span>
          </div>
        </Panel>
        <div className="abs" style={{ left: 0, top: 0, zIndex: 11 }}>
          {children({ x: 16, y: mt, w: F.W - 32, h: noteY - mt - 10 })}
          <div className="abs" style={{ left: 16, top: noteY, width: F.W - 32 }}><Note icon={null}>{sheet.note}</Note></div>
        </div>
        {sheet.pressed && (
          <div className="abs" style={{ left: 16, top: ft, width: F.W - 32, display: 'flex', zIndex: 12, animation: 'lotr-fade-out 120ms linear forwards' }}>
            <span className="bt p">{sheet.pressed}</span>
          </div>
        )}
      </div>
    </div>
  )
}

