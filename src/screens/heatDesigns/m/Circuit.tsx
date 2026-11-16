// Design M: the street circuit seen from above at night: a wet asphalt ribbon between neon kerb lines, a magenta glow
// bleeding off it, city blocks with lit roofs, a lit finish gate, speed-limit roundels at the corners, cars with
// underglow and light trails.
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

const ROOF = ['#FF2E93', '#19E3F0', '#FFB020', '#9B7BFF']
/** city blocks seen from above: dark roofs with a lit edge, a rooftop sign or a glowing pool, rain-dark plazas */
function blocks(g: Geo, land: boolean, seed: number): ReactNode[] {
  const v = mapView(land), r = seeded(seed), out: ReactNode[] = []
  let n = 0
  for (let i = 0; i < 160 && n < 34; i++) {
    const x = v.x + 2 + r() * (v.w - 4), y = v.y + 2 + r() * (v.h - 4), w = 5 + r() * 10, h = 5 + r() * 10
    if (dist(g, x + w / 2, y + h / 2) < 9.5 + Math.min(w, h) * 0.5) continue
    n++
    const c = ROOF[Math.floor(r() * 4)]
    out.push(
      <g key={`b${i}`} transform={`translate(${x} ${y})`}>
        <rect x="-.6" y=".8" width={w} height={h} rx="1.2" fill="rgba(0,0,0,.4)" />
        <rect width={w} height={h} rx="1.2" fill="#140B38" stroke={c} strokeWidth=".35" strokeOpacity=".55" />
        <rect x="1" y="1" width={w - 2} height={h - 2} rx=".8" fill="#1D1050" />
        {r() < 0.5 ? <rect x={w * 0.25} y={h * 0.3} width={w * 0.5} height={h * 0.4} rx=".6" fill={c} opacity=".75" /> : <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.22} fill={c} opacity=".8" />}
      </g>,
    )
  }
  return out
}

export interface CircuitProps {
  state: HeatState; w: number; h: number; land?: boolean; meId?: string; activeId?: string; nextCorner?: number
  trackId?: 'usa' | 'gb'; showCars?: boolean; minimal?: boolean
}

export function Circuit({ state, w, h, land = false, meId, activeId, nextCorner, trackId, showCars = true, minimal }: CircuitProps) {
  const t = HEAT_TRACKS[trackId ?? state.settings.track]
  const g = useMemo(() => buildGeo(t, land), [t, land])
  const terr = useMemo(() => blocks(g, land, t.id === 'usa' ? 41 : 83), [g, land, t.id])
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
        <line x1={p.x - n.x * 5.8} y1={p.y - n.y * 5.8} x2={p.x + n.x * 5.8} y2={p.y + n.y * 5.8} stroke={hot ? '#FFFFFF' : C.amber} strokeWidth={hot ? 1.3 : 0.9} strokeDasharray="1.4 1" style={{ filter: `drop-shadow(0 0 1.4px ${C.amber})` }} />
        <line x1={p.x + n.x * out * 5.8} y1={p.y + n.y * out * 5.8} x2={sx} y2={sy} stroke="rgba(255,176,32,.5)" strokeWidth=".5" />
        <g transform={`translate(${sx} ${sy}) scale(${s})`}>
          <g className={hot ? 'dm-flash' : undefined}>
            <circle r="6.2" fill="#0D0828" stroke={hot ? '#FFFFFF' : C.amber} strokeWidth="1.5" style={{ filter: `drop-shadow(0 0 1.6px ${C.amber})` }} />
            <circle r="4.7" fill="none" stroke="rgba(255,176,32,.45)" strokeWidth=".4" strokeDasharray=".9 .9" />
            <text y="2.3" textAnchor="middle" fontFamily={FD} fontWeight={700} fontSize="6.4" fill={hot ? '#fff' : C.amberSoft}>{c.limit}</text>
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
    checks.push(<rect key={`${r}${k}`} x={cx - 0.75} y={cy - 0.75} width="1.5" height="1.5" fill={(r + k) % 2 ? '#0D0828' : '#F6F2FF'} transform={`rotate(${fdeg} ${cx} ${cy})`} />)
  }
  const post = (s: number) => { const px = fin.x + fn.x * 7.6 * s, py = fin.y + fn.y * 7.6 * s; return <circle key={s} cx={px} cy={py} r="1.5" fill={s > 0 ? C.mag : C.cyan} style={{ filter: `drop-shadow(0 0 2.4px ${s > 0 ? C.mag : C.cyan})` }} /> }

  const cars = showCars ? state.seatOrder.map((id) => state.players[id]).filter(Boolean).sort((a, b) => a.dist - b.dist) : []

  return (
    <svg width={W} height={H} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} style={{ display: 'block', borderRadius: Math.max(8, W * 0.04), flex: 'none', overflow: 'hidden' }} role="img" aria-label={`${t.name} circuit`}>
      <defs>
        <radialGradient id={`gr${uid}`} cx=".4" cy=".35" r="1"><stop offset="0" stopColor="#2A1068" stopOpacity=".34" /><stop offset=".6" stopColor="#150A40" stopOpacity=".2" /><stop offset="1" stopColor="#07031A" stopOpacity=".36" /></radialGradient>
        <filter id={`bl${uid}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" /></filter>
        <clipPath id={`cl${uid}`}><rect x={v.x} y={v.y} width={v.w} height={v.h} /></clipPath>
      </defs>
      <g clipPath={`url(#cl${uid})`}>
        <rect x={v.x} y={v.y} width={v.w} height={v.h} fill={`url(#gr${uid})`} />
        {terr}
        {/* neon spill: a magenta bloom off the track, then a cyan one */}
        <path d={g.d} fill="none" stroke="rgba(255,46,147,.55)" strokeWidth="17" strokeLinejoin="round" filter={`url(#bl${uid})`} />
        <path d={g.d} fill="none" stroke="rgba(25,227,240,.35)" strokeWidth="13.6" strokeLinejoin="round" filter={`url(#bl${uid})`} />
        <path d={g.d} fill="none" stroke={C.cyan} strokeWidth="13.6" strokeLinejoin="round" opacity=".9" />
        <path d={g.d} fill="none" stroke="#0E0826" strokeWidth="12.4" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#1B1046" strokeWidth="11" strokeLinejoin="round" />
        {/* wet tarmac: a pale sheen and two faint lane tracks */}
        <path d={g.d} fill="none" stroke="rgba(150,190,255,.1)" strokeWidth="6" strokeLinejoin="round" transform="translate(-1.2 -.6)" />
        <path d={g.d} fill="none" stroke="rgba(255,46,147,.2)" strokeWidth="1" strokeLinejoin="round" transform="translate(-2.3 0)" />
        <path d={g.d} fill="none" stroke="rgba(25,227,240,.2)" strokeWidth="1" strokeLinejoin="round" transform="translate(2.3 0)" />
        <path d={g.d} fill="none" stroke={C.amber} strokeWidth=".5" strokeDasharray="2 2.2" opacity=".85" style={{ filter: `drop-shadow(0 0 1px ${C.amber})` }} />
        {checks}
        {post(1)}{post(-1)}
        {corners}
        {cars.map((p) => {
          const q = g.at((spaceOf(t, p.dist) - 0.5 + (p.lane === 0 ? 0.18 : -0.12)) / N)
          const deg = (q.a * 180) / Math.PI + 90
          const lx = p.lane === 0 ? -2.3 : 2.3
          const on = activeId === p.id, me = meId === p.id
          const col = colorOf(p.seatIndex)
          return (
            <g key={p.id} transform={`translate(${q.x} ${q.y}) rotate(${deg})`}>
              <g transform={`translate(${lx} 0)`}>
                <rect x="-1.1" y="4.6" width="2.2" height="17" rx="1.1" fill={col} opacity=".5" style={{ filter: `drop-shadow(0 0 2px ${col})` }} />
                <rect x="-.4" y="4.6" width=".8" height="12" rx=".4" fill="#fff" opacity=".55" />
                {[0, 1].map((i) => <circle key={i} className="dm-puff" cx={(i - 0.5) * 2} cy={5.4} r="1.5" fill={col} style={{ ['--dl' as string]: `${-i * 0.5}s` }} />)}
                {on && <circle className="dm-ring" r="8.4" fill={`${col}33`} stroke="#fff" strokeWidth="1.1" />}
                <g transform={`scale(${minimal ? 0.82 : 0.96})`}><CarShape color={col} number={p.seatIndex + 1} /></g>
              </g>
              {me && <g transform={`rotate(${-deg}) translate(0 -9)`}><rect x="-3.8" y="-2.1" width="7.6" height="4.2" rx="2.1" fill="#07031A" stroke={C.cyan} strokeWidth=".4" /><text y="1.1" textAnchor="middle" fontFamily={FD} fontWeight={700} fontSize="3.1" fill={C.cyanSoft} letterSpacing=".3">YOU</text></g>}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
