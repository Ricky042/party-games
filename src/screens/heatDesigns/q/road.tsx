// Design Q: the "road ahead" strip. The next ~20 spaces unrolled as a horizontal road: space ticks, corner signs with their
// limits where they lie, every car at its gap, and a ghost car showing where the chosen speed would land (with the Heat
// each corner on the way would cost). Reuses Golden Coast's colours, car and map from ../j.
import { useEffect, useId, useMemo, useState } from 'react'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import type { HeatState } from '../../../types/heat'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { C, CarShape, FD, FU, anim, colorOf } from '../j/kit'

export interface RoadProps {
  state: HeatState
  me: string
  w: number
  h: number
  /** the first space unrolled on the left edge (the car's own dist minus a little) */
  start: number
  span?: number
  /** where the chosen Speed would land from `from`: min..max with a middle */
  ghost?: { from: number; min: number; max: number; mid: number; spin?: boolean }
  /** a car moving now: it slides from `from` to its dist, drawing a trail */
  mover?: { id: string; from: number; speed: number }
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const halo = { paintOrder: 'stroke' } as const

export function RoadStrip({ state, me, w, h, start, span = 21, ghost, mover }: RoadProps) {
  const uid = useId().replace(/:/g, '')
  const t = HEAT_TRACKS[state.settings.track]
  const N = t.spaces
  const [go, setGo] = useState(!mover)
  const mid = mover?.id
  const mfrom = mover?.from
  useEffect(() => {
    if (mid === undefined) { setGo(true); return }
    setGo(false)
    const id = setTimeout(() => setGo(true), 450)
    return () => clearTimeout(id)
  }, [mid, mfrom])
  const cell = w / span
  const X = (pos: number) => (pos - start) * cell
  const ruler = 18
  const ids = state.seatOrder
  const order = [...ids].sort((a, b) => state.players[b].dist - state.players[a].dist || ids.indexOf(a) - ids.indexOf(b))
  const L = order.length
  const lane = clamp(Math.floor((h - ruler - 40) / L), 18, 74)
  const roadH = lane * L
  const roadTop = h - ruler - roadH
  const signD = clamp(roadTop - 12, 20, 54)
  const sf = clamp(lane / 30, 1, 1.7)
  const carLen = Math.min(40, Math.max(17, cell * 1.15 * sf), (lane - 4) * 1.6)
  const k = carLen / 12.8

  const corners = useMemo(() => {
    const out: { pos: number; limit: number; name: string; key: string }[] = []
    for (let lap = Math.floor((start - 2) / N); lap <= Math.floor((start + span + 2) / N); lap++) {
      t.corners.forEach((c, i) => { const pos = lap * N + c.at; if (pos - 1 >= start + 2.5 && pos - 1 <= start + span) out.push({ pos, limit: c.limit, name: c.name, key: `${lap}-${i}` }) })
    }
    return out
  }, [t, N, start, span])
  const finishes = useMemo(() => { const o: number[] = []; for (let m = Math.ceil(start / N); m * N <= start + span; m++) if (m >= 0 && m <= t.laps) o.push(m * N); return o }, [t, N, start, span])

  const dOf = (id: string) => (mover && id === mover.id && !go ? mover.from : state.players[id].dist)
  const mine = state.players[me]
  const visible = ids.filter((id) => { const d = dOf(id); return d - 0.5 >= start - 0.2 && d - 0.5 <= start + span })
  const laneOf: Record<string, number> = {}
  order.forEach((id, i) => { laneOf[id] = i })
  const myLane = laneOf[me]
  const laneY = (ln: number) => roadTop + ln * lane + lane / 2
  const edge = ids.filter((id) => !visible.includes(id))
  const gapTxt = (id: string) => { const g = Math.round(state.players[id].dist - mine.dist); return g > 0 ? `+${g}` : `${g}` }
  const speedNow = ghost ? ghost.mid : 0
  const gx = ghost ? X(ghost.from + ghost.mid - 0.5) : 0
  const moverP = mover ? state.players[mover.id] : null

  const edgePill = (id: string, side: 'l' | 'r', i: number) => {
    const p = state.players[id]
    const txt = `${p.name.slice(0, 5)} ${gapTxt(id)}`
    const pw = 18 + txt.length * 5.6
    const x = side === 'l' ? 3 : w - pw - 3
    const y = laneY(laneOf[id]) - 8
    void i
    return (
      <g key={id} transform={`translate(${x} ${y})`}>
        <rect width={pw} height={16} rx={8} fill="rgba(8,32,54,.92)" stroke={colorOf(p.seatIndex)} strokeWidth={1.2} />
        <g transform={`translate(9 8) rotate(${side === 'l' ? -90 : 90}) scale(.6)`}><CarShape color={colorOf(p.seatIndex)} /></g>
        <text x={17} y={11.3} fontSize={9.5} fontWeight={800} fill={C.ivory} fontFamily={FU}>{txt}</text>
      </g>
    )
  }

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }}>
      <defs>
        <linearGradient id={`rd${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B5266" /><stop offset=".5" stopColor="#2A3E52" /><stop offset="1" stopColor="#223446" /></linearGradient>
        <clipPath id={`cl${uid}`}><rect x={0} y={0} width={w} height={h} /></clipPath>
        <pattern id={`kb${uid}`} width={14} height={7} patternUnits="userSpaceOnUse"><rect width={7} height={7} fill={C.coral} /><rect x={7} width={7} height={7} fill="#FFF6E2" /></pattern>
        <pattern id={`ck${uid}`} width={8} height={8} patternUnits="userSpaceOnUse"><rect width={4} height={4} fill="#fff" /><rect x={4} y={4} width={4} height={4} fill="#fff" /><rect x={4} width={4} height={4} fill="#14283A" /><rect y={4} width={4} height={4} fill="#14283A" /></pattern>
      </defs>
      <g clipPath={`url(#cl${uid})`}>
        <rect x={0} y={roadTop - 5} width={w} height={5} fill={`url(#kb${uid})`} />
        <rect x={0} y={roadTop + roadH} width={w} height={5} fill={`url(#kb${uid})`} />
        <rect x={0} y={roadTop} width={w} height={roadH} fill={`url(#rd${uid})`} />
        <rect x={0} y={roadTop + myLane * lane} width={w} height={lane} fill="rgba(255,200,87,.13)" />
        {Array.from({ length: L - 1 }, (_, i) => <path key={i} d={`M0 ${roadTop + (i + 1) * lane}H${w}`} stroke="rgba(255,246,226,.38)" strokeWidth={1.4} strokeDasharray="10 9" />)}
        {corners.map((c) => <rect key={`z${c.key}`} x={X(c.pos - 1 - 3)} y={roadTop} width={3 * cell} height={roadH} fill="rgba(255,107,87,.16)" />)}
        {Array.from({ length: span + 1 }, (_, i) => {
          const pos = Math.ceil(start) + i
          const x = X(pos)
          const sp = spaceOf(t, pos)
          const five = sp % 5 === 0
          return <g key={i}><path d={`M${x} ${roadTop + roadH + 5}v${five ? 6 : 3.5}`} stroke="rgba(255,246,226,.75)" strokeWidth={1.2} />{five && <text x={x} y={h - 1.5} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={C.goldHi} fontFamily={FU}>{sp}</text>}</g>
        })}
        {Array.from({ length: span }, (_, i) => <circle key={i} cx={X(Math.floor(start) + i + 0.5)} cy={roadTop + roadH - 4} r={1.1} fill="rgba(255,246,226,.35)" />)}
        {finishes.map((p) => <g key={`f${p}`}><rect x={X(p) - 4} y={roadTop} width={8} height={roadH} fill={`url(#ck${uid})`} />{p > 0 && <text x={X(p)} y={roadTop - 9} textAnchor="middle" fontSize={9} fontWeight={900} fill={C.ivory} fontFamily={FU}>{p === t.laps * N ? 'FINISH' : 'LAP'}</text>}</g>)}
        {corners.map((c) => {
          const x = X(c.pos - 1)
          const crossed = ghost && c.pos > ghost.from && c.pos <= ghost.from + ghost.mid
          const heat = Math.max(0, speedNow - c.limit)
          const sx = clamp(x, signD / 2 + 2, w - signD / 2 - 2)
          return (
            <g key={c.key}>
              <path d={`M${x} ${roadTop - 4}V${roadTop + roadH + 5}`} stroke={C.coral} strokeWidth={2.6} strokeDasharray="5 3" />
              <path d={`M${x} ${signD + 3}V${roadTop - 4}`} stroke="#EBD9AE" strokeWidth={2} />
              <g transform={`translate(${sx} ${signD / 2 + 1})`}>
                {crossed && <circle r={signD / 2 + 4} fill={heat ? 'rgba(255,107,87,.5)' : 'rgba(47,174,123,.5)'} className="jc-a" style={anim('jc-flash', 1.3)} />}
                <circle r={signD / 2} fill="#FFFBEF" stroke={C.coral} strokeWidth={Math.max(3, signD * 0.11)} />
                <text y={signD * 0.19} textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={signD * 0.5} fill={C.ink}>{c.limit}</text>
              </g>
              {sx + signD / 2 + 4 < w - 50 && <text x={sx + signD / 2 + 5} y={signD / 2 + 5} fontSize={10.5} fontWeight={800} fill={C.ivory} fontFamily={FU} style={halo} stroke="rgba(8,32,54,.75)" strokeWidth={3}>{c.name}</text>}
              {crossed && (
                <g transform={`translate(${sx + signD / 2 - 3} 2)`}>
                  <rect x={-9} y={-6} width={heat ? 26 : 30} height={14} rx={7} fill={heat ? C.coralDeep : C.green} stroke="#fff" strokeWidth={1.2} />
                  <text x={heat ? 4 : 6} y={4.2} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#fff" fontFamily={FU}>{heat ? `-${heat}` : 'free'}</text>
                </g>
              )}
            </g>
          )
        })}
        {ghost && ghost.mid > 0 && (
          <g>
            {ghost.max > ghost.min && <rect x={X(ghost.from + ghost.min - 1)} y={laneY(myLane) - lane / 2 + 2} width={(ghost.max - ghost.min + 1) * cell} height={lane - 4} rx={5} fill="rgba(255,200,87,.28)" stroke="rgba(255,200,87,.7)" strokeDasharray="3 3" />}
            <path d={`M${X(ghost.from - 0.5) + carLen * 0.55} ${laneY(myLane)}H${Math.max(X(ghost.from - 0.5) + carLen * 0.55, gx - carLen * 0.55)}`} stroke={C.gold} strokeWidth={3} strokeLinecap="round" strokeDasharray="1 6" />
            <g transform={`translate(${gx} ${laneY(myLane)}) rotate(90) scale(${k})`} opacity={0.85} style={{ filter: `drop-shadow(0 0 4px ${C.gold})` }}>
              <CarShape color={mine ? colorOf(mine.seatIndex) : C.gold} />
              <rect x={-4.6} y={-7} width={9.2} height={14} rx={2.5} fill="none" stroke={C.goldHi} strokeWidth={0.9} strokeDasharray="1.6 1.2" />
            </g>
            <g transform={`translate(${clamp(gx, 22, w - 22)} ${h - ruler + 9})`}>
              <rect x={-21} y={-8} width={42} height={16} rx={8} fill={ghost.spin ? C.coralDeep : C.gold} stroke="#fff" strokeWidth={1} />
              <text y={4} textAnchor="middle" fontSize={10} fontWeight={900} fill={ghost.spin ? '#fff' : C.ink} fontFamily={FU}>{ghost.spin ? 'SPIN' : `+${ghost.mid}${ghost.max > ghost.min ? '*' : ''}`}</text>
            </g>
          </g>
        )}
        {mover && moverP && (
          <rect x={X(mover.from - 0.5)} y={laneY(laneOf[mover.id]) - 2} width={Math.max(0, (moverP.dist - mover.from) * cell)} height={4} rx={2} fill={C.gold} opacity={0.75} />
        )}
        {visible.map((id) => {
          const p = state.players[id]
          const x = X(dOf(id) - 0.5)
          const ln = laneOf[id]
          const you = id === me
          const active = mover?.id === id
          return (
            <g key={id} style={{ transform: `translate(${x}px, ${laneY(ln)}px)`, transition: 'transform .9s cubic-bezier(.3,.9,.3,1)' }}>
              {(you || active) && <circle r={Math.min(lane * 0.62, carLen * 0.6)} fill="none" stroke={you ? C.gold : '#fff'} strokeWidth={2} className="jc-a" style={anim('jc-ring', 1.8)} />}
              {you && <ellipse rx={carLen * 0.62} ry={lane * 0.42} fill="rgba(255,200,87,.28)" stroke={C.gold} strokeWidth={1.5} />}
              <g transform={`rotate(90) scale(${k})`}><CarShape color={colorOf(p.seatIndex)} /></g>
              {you
                ? <text x={X(dOf(id) - 0.5) < 88 ? carLen * 0.62 : -carLen * 0.62} y={3.5 * sf} textAnchor={X(dOf(id) - 0.5) < 88 ? 'start' : 'end'} fontSize={10 * Math.min(sf, 1.3)} fontWeight={900} fill={C.goldHi} fontFamily={FU} style={halo} stroke="rgba(8,32,54,.85)" strokeWidth={3}>YOU</text>
                : <text x={X(dOf(id) - 0.5) < 88 ? carLen * 0.62 : -carLen * 0.62} y={3.5 * sf} textAnchor={X(dOf(id) - 0.5) < 88 ? 'start' : 'end'} fontSize={10 * Math.min(sf, 1.3)} fontWeight={900} fill={C.ivory} fontFamily={FU} style={halo} stroke="rgba(8,32,54,.85)" strokeWidth={3}>{`${p.name.slice(0, 5)} ${mover ? '' : gapTxt(id)}`}</text>}
            </g>
          )
        })}
        {edge.map((id, i) => edgePill(id, dOf(id) - 0.5 < start ? 'l' : 'r', i))}
      </g>
    </svg>
  )
}
