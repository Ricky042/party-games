// Design L: the circuit seen from a helicopter, a rally stage laid over desert: packed dirt road with tyre ruts, dune ripples,
// mesas that cast long indigo shadows, cacti, a cracked dry lake, the service camp by the line. Cars leave dust.
import { useMemo, type ReactNode } from 'react'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import type { HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { C, CarShape, FD, colorOf, seeded } from './kit'

interface Geo { pts: { x: number; y: number }[]; len: number; d: string; cx: number; cy: number; at: (f: number) => { x: number; y: number; a: number } }
const rot = (p: [number, number], land: boolean): [number, number] => (land ? [p[1], 100 - p[0]] : p)

function buildGeo(t: HeatTrack, land: boolean): Geo {
  const P0 = t.path.map((p) => rot(p, land)); const n = P0.length
  const pts: { x: number; y: number }[] = []
  const K = 26
  for (let i = 0; i < n; i++) {
    const p0 = P0[(i + n - 1) % n], p1 = P0[i], p2 = P0[(i + 1) % n], p3 = P0[(i + 2) % n]
    for (let k = 0; k < K; k++) {
      const u = k / K, u2 = u * u, u3 = u2 * u
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3)
      pts.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) })
    }
  }
  const cum = [0]
  for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y)) }
  const len = cum[cum.length - 1]
  const at = (frac: number) => {
    const target = (((frac % 1) + 1) % 1) * len
    let lo = 0, hi = cum.length - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= target) lo = m; else hi = m }
    const a = pts[lo], b = pts[(lo + 1) % pts.length]
    const u = (target - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo])
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, a: Math.atan2(b.y - a.y, b.x - a.x) }
  }
  return { pts, len, d: `M${pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}z`, cx: pts.reduce((s, p) => s + p.x, 0) / pts.length, cy: pts.reduce((s, p) => s + p.y, 0) / pts.length, at }
}
const dist = (g: Geo, x: number, y: number) => { let m = 1e9; for (let i = 0; i < g.pts.length; i += 2) m = Math.min(m, Math.hypot(g.pts[i].x - x, g.pts[i].y - y)); return m }
export const mapView = (land: boolean) => (land ? { x: 4, y: -6, w: 152, h: 112 } : { x: -6, y: 4, w: 112, h: 152 })

function terrain(g: Geo, land: boolean, seed: number): ReactNode[] {
  const v = mapView(land), r = seeded(seed), out: ReactNode[] = []
  // dune ripples: long soft crests, one lit edge and one shaded
  for (let i = 0; i < 26; i++) {
    const x = v.x + r() * v.w, y = v.y + r() * v.h, L = 14 + r() * 22, a = (-20 + r() * 40) * Math.PI / 180
    if (dist(g, x, y) < 9) continue
    const dx = Math.cos(a) * L, dy = Math.sin(a) * L
    out.push(<g key={`r${i}`} fill="none" strokeLinecap="round"><path d={`M${x} ${y}q${dx / 2} ${-3} ${dx} ${dy}`} stroke="rgba(255,244,205,.5)" strokeWidth="1.1" /><path d={`M${x} ${y + 1.6}q${dx / 2} ${-3} ${dx} ${dy}`} stroke="rgba(150,70,40,.28)" strokeWidth=".9" /></g>)
  }
  // the dry lake: pale cracked plate in the roomiest spot
  let best = { x: g.cx, y: g.cy, d: 0 }
  for (let gx = v.x + 10; gx < v.x + v.w - 10; gx += 3) for (let gy = v.y + 10; gy < v.y + v.h - 10; gy += 3) { const d = dist(g, gx, gy); if (d > best.d) best = { x: gx, y: gy, d } }
  const lr = Math.min(17, Math.max(5, best.d - 8.5))
  out.push(
    <g key="lake">
      <ellipse cx={best.x} cy={best.y} rx={lr * 1.3} ry={lr * 0.9} fill="#F5E4BE" stroke="#C99A66" strokeWidth=".6" />
      <ellipse cx={best.x - 1} cy={best.y - 1} rx={lr * 0.95} ry={lr * 0.55} fill="#FFF3D4" opacity=".7" />
      <path d={`M${best.x - lr} ${best.y}l${lr * 0.7} -2l${lr * 0.5} 3l${lr * 0.8} -1M${best.x - lr * 0.2} ${best.y - lr * 0.7}l1 ${lr * 0.7}l-1.4 ${lr * 0.6}M${best.x + lr * 0.5} ${best.y + 1}l1.4 ${lr * 0.5}`} stroke="#B98652" strokeWidth=".5" fill="none" strokeLinecap="round" />
    </g>,
  )
  // mesas: sunlit top, red cliff, a long indigo shadow thrown away from the sun
  let m = 0
  for (let i = 0; i < 40 && m < 6; i++) {
    const x = v.x + 8 + r() * (v.w - 16), y = v.y + 8 + r() * (v.h - 16), w = 7 + r() * 8, h = 5 + r() * 5
    if (dist(g, x, y) < 12 + w * 0.5 || Math.hypot((x - best.x) / (lr * 1.4 + w), (y - best.y) / (lr + w)) < 1) continue
    m++
    out.push(
      <g key={`m${i}`} transform={`translate(${x} ${y})`}>
        <path d={`M${-w * 0.5} ${h * 0.3}L${w * 3.2} ${h * 1.6}L${w * 3.4} ${h * 2.2}L${w * 0.5} ${h * 0.8}Z`} fill="rgba(30,20,90,.34)" />
        <path d={`M${-w * 0.55} 0L${-w * 0.4} ${-h * 0.5}L${w * 0.4} ${-h * 0.55}L${w * 0.6} 0L${w * 0.5} ${h * 0.55}L${-w * 0.5} ${h * 0.6}Z`} fill="#A84A30" />
        <path d={`M${-w * 0.4} ${-h * 0.5 - 1.6}L${w * 0.4} ${-h * 0.55 - 1.6}L${w * 0.5} ${-1.6}L${-w * 0.5} ${-1.2}Z`} fill="#E8934F" />
        <path d={`M${-w * 0.2} ${-h * 0.5 - 1.6}L${w * 0.2} ${-h * 0.55 - 1.6}L${w * 0.28} ${-4}L${-w * 0.3} ${-3.6}Z`} fill="#FFD08A" opacity=".8" />
      </g>,
    )
  }
  // cacti and rocks
  let c = 0
  for (let i = 0; i < 90 && c < 24; i++) {
    const x = v.x + 3 + r() * (v.w - 6), y = v.y + 3 + r() * (v.h - 6)
    if (dist(g, x, y) < 9.5) continue
    c++
    if (i % 3 === 0) out.push(<g key={`c${i}`} transform={`translate(${x} ${y})`}><ellipse cx="1.4" cy=".9" rx="2.4" ry="1" fill="rgba(30,20,90,.3)" /><circle r="1.5" fill={C.cactus} /><circle cx="-0.4" cy="-0.4" r=".7" fill="#8DBE98" /><path d="M-2.3 -.4v-1.5M2.3 .2v-1.6" stroke={C.cactus} strokeWidth="1.1" strokeLinecap="round" /></g>)
    else out.push(<g key={`c${i}`} transform={`translate(${x} ${y})`}><ellipse cx="1" cy=".8" rx="2" ry=".8" fill="rgba(30,20,90,.3)" /><ellipse rx="1.6" ry="1.1" fill="#9B5A3E" /><ellipse cx="-.3" cy="-.4" rx="1" ry=".6" fill="#D49B6E" /></g>)
  }
  return out
}

export interface CircuitProps {
  state: HeatState; w: number; h: number; land?: boolean; meId?: string; activeId?: string; nextCorner?: number
  showCars?: boolean; trackId?: 'usa' | 'gb'; minimal?: boolean
}

export function Circuit({ state, w, h, land = false, meId, activeId, nextCorner, showCars = true, trackId, minimal }: CircuitProps) {
  const t = HEAT_TRACKS[trackId ?? state.settings.track]
  const g = useMemo(() => buildGeo(t, land), [t, land])
  const terr = useMemo(() => terrain(g, land, t.id === 'usa' ? 31 : 77), [g, land, t.id])
  const v = mapView(land)
  const sc = Math.min(w / v.w, h / v.h)
  const W = Math.floor(v.w * sc), H = Math.floor(v.h * sc)
  const N = t.spaces
  const uid = `${t.id}${land ? 'l' : 'p'}${minimal ? 'm' : ''}${showCars ? 'c' : ''}`
  const nrm = (a: number) => ({ x: -Math.sin(a), y: Math.cos(a) })

  const corners = t.corners.map((c, i) => {
    const p = g.at((c.at - 1) / N), n = nrm(p.a)
    let out = (p.x - g.cx) * n.x + (p.y - g.cy) * n.y >= 0 ? 1 : -1
    const inView = (o: number) => { const x = p.x + n.x * o * 11, y = p.y + n.y * o * 11; return x > v.x + 6 && x < v.x + v.w - 6 && y > v.y + 6 && y < v.y + v.h - 6 }
    if (!inView(out) && inView(-out)) out = -out
    const sx = p.x + n.x * out * 11, sy = p.y + n.y * out * 11
    const hot = nextCorner === i
    const s = minimal ? 0.78 : 1
    return (
      <g key={i}>
        <line x1={p.x - n.x * 5.4} y1={p.y - n.y * 5.4} x2={p.x + n.x * 5.4} y2={p.y + n.y * 5.4} stroke={hot ? '#FFE9A8' : '#FFC857'} strokeWidth={hot ? 1.4 : 1.1} strokeDasharray="1.7 1.1" />
        <line x1={p.x + n.x * out * 5.6} y1={p.y + n.y * out * 5.6} x2={sx} y2={sy} stroke="#3B1F18" strokeWidth=".7" />
        <g transform={`translate(${sx} ${sy}) scale(${s})`}>
          <g className={hot ? 'dl-flash' : undefined}>
            <path d="M0.8 7 L6.4 1.8 L0.8 -3.8 L-4.8 1.8Z" fill="rgba(30,20,90,.35)" />
            <path d="M0 5.8 L5.8 0 L0 -5.8 L-5.8 0Z" fill={hot ? '#FFE7A0' : '#FFC857'} stroke="#2A1B33" strokeWidth="1" strokeLinejoin="round" />
            <text y="2.2" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize="6.2" fill="#2A1B33">{c.limit}</text>
          </g>
        </g>
      </g>
    )
  })

  const fin = g.at(0), fn = nrm(fin.a), fdeg = (fin.a * 180) / Math.PI
  const checks: ReactNode[] = []
  for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) {
    const off = (k - 3.5) * 1.5, along = (r - 0.5) * 1.5
    const cx = fin.x + fn.x * off + Math.cos(fin.a) * along, cy = fin.y + fn.y * off + Math.sin(fin.a) * along
    checks.push(<rect key={`${r}${k}`} x={cx - 0.75} y={cy - 0.75} width="1.5" height="1.5" fill={(r + k) % 2 ? '#1B1440' : '#FFF6DC'} transform={`rotate(${fdeg} ${cx} ${cy})`} />)
  }
  // the finish arch posts
  const post = (s: number) => { const px = fin.x + fn.x * 7.4 * s, py = fin.y + fn.y * 7.4 * s; return <g key={s}><circle cx={px + 0.6} cy={py + 0.8} r="1.9" fill="rgba(30,20,90,.35)" /><circle cx={px} cy={py} r="1.7" fill={s > 0 ? '#E8503A' : '#FFF6DC'} stroke="#2A1B33" strokeWidth=".5" /></g> }

  const cars = showCars ? state.seatOrder.map((id) => state.players[id]).filter(Boolean).sort((a, b) => a.dist - b.dist) : []

  return (
    <svg width={W} height={H} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} style={{ display: 'block', borderRadius: Math.max(8, W * 0.04), flex: 'none', overflow: 'hidden' }} role="img" aria-label={`${t.name} stage`}>
      <defs>
        <radialGradient id={`gr${uid}`} cx=".35" cy=".3" r="1"><stop offset="0" stopColor="#FBD58C" /><stop offset=".55" stopColor="#EDA55A" /><stop offset="1" stopColor="#C8693A" /></radialGradient>
        <clipPath id={`cl${uid}`}><rect x={v.x} y={v.y} width={v.w} height={v.h} /></clipPath>
      </defs>
      <g clipPath={`url(#cl${uid})`}>
        <rect x={v.x} y={v.y} width={v.w} height={v.h} fill={`url(#gr${uid})`} />
        {terr}
        <path d={g.d} fill="none" stroke="rgba(40,20,80,.3)" strokeWidth="14.6" transform="translate(.8 1.5)" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#9B5A3E" strokeWidth="14.4" strokeLinejoin="round" strokeDasharray=".1 1.7" strokeLinecap="round" />
        <path d={g.d} fill="none" stroke="#D9A872" strokeWidth="12.6" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#F2CE96" strokeWidth="11" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="rgba(150,80,40,.35)" strokeWidth="1.1" strokeLinejoin="round" transform="translate(-2.2 0)" />
        <path d={g.d} fill="none" stroke="rgba(150,80,40,.35)" strokeWidth="1.1" strokeLinejoin="round" transform="translate(2.2 0)" />
        <path d={g.d} fill="none" stroke="#FFF1CC" strokeWidth=".5" strokeDasharray="2 2.2" opacity=".9" />
        {checks}
        {post(1)}{post(-1)}
        {corners}
        {cars.map((p) => {
          const q = g.at((spaceOf(t, p.dist) - 0.5 + (p.lane === 0 ? 0.18 : -0.12)) / N)
          const deg = (q.a * 180) / Math.PI + 90
          const lx = p.lane === 0 ? -2.3 : 2.3
          const on = activeId === p.id, me = meId === p.id
          return (
            <g key={p.id} transform={`translate(${q.x} ${q.y}) rotate(${deg})`}>
              <g transform={`translate(${lx} 0)`}>
                {[0, 1, 2].map((i) => <circle key={i} className="dl-puff" cx={(i - 1) * 1.1} cy={5.6} r="1.9" fill="#F7E3B8" style={{ ['--dl' as string]: `${-i * 0.38}s`, ['--px' as string]: `${(i - 1) * 2}px` }} />)}
                {on && <circle className="dl-ring" r="8" fill="rgba(255,236,170,.28)" stroke="#FFFAEA" strokeWidth="1.2" />}
                <g transform={`scale(${minimal ? 0.82 : 0.96})`}><CarShape color={colorOf(p.seatIndex)} number={p.seatIndex + 1} /></g>
              </g>
              {me && <g transform={`rotate(${-deg}) translate(0 -9)`}><rect x="-3.8" y="-2.1" width="7.6" height="4.2" rx="2.1" fill="#1B1440" stroke="#FFE9A8" strokeWidth=".4" /><text y="1.1" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize="3.2" fill="#FFE9A8" letterSpacing=".3">YOU</text></g>}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
