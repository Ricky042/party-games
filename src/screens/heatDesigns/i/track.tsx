// The circuit as one bold line drawing: a thick ink road with a paper centre-dash, braking bars and numbered corner discs,
// the start line as a chequer bar, cars as geometric wedges. Positions come from a smoothed closed path of the track's points.
import { useMemo } from 'react'
import type { HeatState, HeatTrackId } from '../../../types/heat'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import { mod } from '../../../utils/heat/heatTrack'
import { C, carColor } from './kit'

interface Geom { d: string; total: number; at: (f: number) => { x: number; y: number; a: number }; cx: number; cy: number }
const cache = new Map<string, Geom>()

export function geomOf(id: HeatTrackId): Geom {
  const hit = cache.get(id)
  if (hit) return hit
  const path = HEAT_TRACKS[id].path
  const n = path.length, S = 24
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < n; i++) {
    const p0 = path[(i - 1 + n) % n], p1 = path[i], p2 = path[(i + 1) % n], p3 = path[(i + 2) % n]
    for (let k = 0; k < S; k++) {
      const t = k / S, t2 = t * t, t3 = t2 * t
      const f = (a: number, b: number, c: number, e: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3)
      pts.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) })
    }
  }
  const cum = [0]
  for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y)) }
  const total = cum[pts.length]
  const at = (f: number) => {
    const L = mod(f, 1) * total
    let lo = 0, hi = pts.length
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= L) lo = m; else hi = m }
    const a = pts[lo], b = pts[(lo + 1) % pts.length]
    const u = (L - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo])
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, a: Math.atan2(b.y - a.y, b.x - a.x) }
  }
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length
  const g = { d: `M${pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join('L')}Z`, total, at, cx, cy }
  cache.set(id, g)
  return g
}

export const Wedge = ({ color, size = 12, ring }: { color: string; size?: number; ring?: boolean }) => (
  <svg width={size} height={size} viewBox="-7 -7 14 14" style={{ flex: 'none', overflow: 'visible' }}>
    {ring && <circle r="7" fill="none" stroke={C.ink} strokeWidth="1.2" />}
    <polygon points="6,0 -4.6,4.8 -2.2,0 -4.6,-4.8" fill={color} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)

interface Props {
  state: HeatState
  trackId?: HeatTrackId
  me?: string
  activeId?: string
  /** 0..1 sweep progress: cars roll in (plan) or the active car drives from turn.from (resolve) */
  k?: number
  nextCorner?: number
  flash?: number[]
  mini?: boolean
  showCars?: boolean
  road?: string
  line?: string
  onTap?: () => void
}

export function TrackSvg({ state, trackId, me, activeId, k = 1, nextCorner, flash = [], mini, showCars = true, road = C.ink, line = C.paper, onTap }: Props) {
  const id = trackId ?? state.settings.track
  const t = HEAT_TRACKS[id]
  const g = useMemo(() => geomOf(id), [id])
  const cars = state.seatOrder.map((pid) => state.players[pid]).filter(Boolean)
  const lineW = mini ? 11 : 9
  const sign = (f: number) => {
    const p = g.at(f)
    const nx = -Math.sin(p.a), ny = Math.cos(p.a)
    return (p.x - g.cx) * nx + (p.y - g.cy) * ny >= 0 ? 1 : -1
  }
  const sf = g.at(0)
  const posOf = (pid: string) => {
    const p = state.players[pid]
    if (pid === activeId && state.turn) return state.turn.from + (p.dist - state.turn.from) * k
    return p.dist - (1 - k) * 7
  }
  const ordered = [...cars].sort((a, b) => (a.id === activeId ? 1 : 0) - (b.id === activeId ? 1 : 0) || (a.id === me ? 1 : 0) - (b.id === me ? 1 : 0))
  return (
    <svg viewBox="-4 2 108 160" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ display: 'block', overflow: 'visible' }} onClick={onTap}>
      <path d={g.d} fill="none" stroke="rgba(20,17,15,.28)" strokeWidth={lineW + 2} strokeLinejoin="round" transform="translate(2.2 2.4)" />
      <path d={g.d} fill="none" stroke={road} strokeWidth={lineW + 1.6} strokeLinejoin="round" />
      <path d={g.d} fill="none" stroke={line} strokeWidth="0.9" strokeDasharray="3 3" strokeLinejoin="round" className={mini ? '' : 'hi-march'} opacity=".75" />
      {t.corners.map((c, i) => {
        const f = (c.at - 0.5) / t.spaces
        const p = g.at(f)
        const s = sign(f)
        const nx = -Math.sin(p.a) * s, ny = Math.cos(p.a) * s
        const dx = p.x + nx * (lineW / 2 + (mini ? 5.5 : 6)), dy = p.y + ny * (lineW / 2 + (mini ? 5.5 : 6))
        const next = nextCorner === i
        const fl = flash.includes(i)
        return (
          <g key={i}>
            <g transform={`translate(${p.x} ${p.y}) rotate(${(p.a * 180) / Math.PI})`}>
              <rect x="-1.1" y={-lineW / 2 - 0.6} width="2.2" height={lineW + 1.2} fill={C.red} />
            </g>
            <line x1={p.x + nx * lineW / 2} y1={p.y + ny * lineW / 2} x2={dx} y2={dy} stroke={C.ink} strokeWidth="1.2" />
            {next && !mini && <circle className="hi-ping" cx={dx} cy={dy} r="5.4" fill={C.red} />}
            <g className={fl ? 'hi-flash' : undefined} style={{ ['--d' as string]: `${300 + i * 150}ms` }}>
              <circle cx={dx} cy={dy} r={mini ? 5.8 : 5.4} fill={next || fl ? C.red : C.paper} stroke={C.ink} strokeWidth="1.5" />
              <text x={dx} y={dy + 0.5} textAnchor="middle" dominantBaseline="central" fontFamily="'Barlow Condensed',sans-serif" fontWeight="800" fontStyle="italic" fontSize={c.limit > 9 ? 6 : 7.6} fill={next || fl ? C.paper : C.ink}>{c.limit}</text>
            </g>
          </g>
        )
      })}
      <g transform={`translate(${sf.x} ${sf.y}) rotate(${(sf.a * 180) / Math.PI})`}>
        {[0, 1, 2, 3].map((r) => [0, 1].map((cc) => <rect key={`${r}${cc}`} x={cc * 2.2 - 2.2} y={-lineW / 2 - 1 + r * ((lineW + 2) / 4)} width="2.2" height={(lineW + 2) / 4} fill={(r + cc) % 2 ? C.ink : C.paper} stroke={C.ink} strokeWidth=".3" />))}
      </g>
      {showCars && ordered.map((p) => {
        const d = posOf(p.id)
        const sp = mod(d - 0.5, t.spaces) / t.spaces
        const q = g.at(sp)
        const off = (p.lane === 1 ? 2.6 : -1.4) * (mini ? 0.8 : 1)
        const x = q.x - Math.sin(q.a) * off, y = q.y + Math.cos(q.a) * off
        const col = carColor(p.seatIndex)
        const active = p.id === activeId
        const you = p.id === me
        return (
          <g key={p.id} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((q.a * 180) / Math.PI).toFixed(1)})`}>
            {active && <circle className="hi-ping" r="6" fill={col} />}
            {you && <circle r="7.8" fill="none" stroke={C.paper} strokeWidth="1.4" strokeDasharray="2.4 1.6" />}
            <polygon points="6.4,0 -4.8,5.2 -2.4,0 -4.8,-5.2" fill={col} stroke={C.ink} strokeWidth="1.5" strokeLinejoin="round" transform={active ? 'scale(1.25)' : undefined} />
          </g>
        )
      })}
    </svg>
  )
}
