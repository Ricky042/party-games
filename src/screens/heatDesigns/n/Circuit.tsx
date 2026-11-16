// Design N: the circuit as a little black-sand island floating in the lagoon. The island has no background of its own, so the
// painted world shows around it: foam rim, black-sand shore, jungle inside with palms, a pond and a smoking mini volcano.
// The road has orange-and-bone rumble strips. Cars leave ash puffs; the active car pulses.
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
const inside = (g: Geo, x: number, y: number) => { let c = false; const P = g.pts; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > y) !== (P[j].y > y) && x < ((P[j].x - P[i].x) * (y - P[i].y)) / (P[j].y - P[i].y) + P[i].x) c = !c; return c }
export const mapView = (land: boolean) => (land ? { x: -7, y: -12, w: 174, h: 124 } : { x: -12, y: -7, w: 124, h: 174 })

function PalmTop({ x, y, s, k }: { x: number; y: number; s: number; k: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={s * 0.9} cy={s * 0.5} rx={s * 1.6} ry={s * 0.6} fill="rgba(0,20,10,.35)" />
      {[0, 1, 2, 3, 4, 5].map((i) => { const a = (i * 60 + k * 23) * Math.PI / 180; return <path key={i} d={`M0 0Q${Math.cos(a) * s * 0.9} ${Math.sin(a) * s * 0.9 - s * 0.3} ${Math.cos(a) * s * 1.6} ${Math.sin(a) * s * 1.6}Q${Math.cos(a + 0.35) * s * 0.9} ${Math.sin(a + 0.35) * s * 0.9} 0 0Z`} fill={i % 2 ? '#2F8F4E' : '#4DB868'} stroke="#0B3A24" strokeWidth=".25" /> })}
      <circle r={s * 0.22} fill="#6A4A1E" />
    </g>
  )
}

function terrain(g: Geo, land: boolean, seed: number, volcano: boolean): ReactNode[] {
  const v = mapView(land), r = seeded(seed), out: ReactNode[] = []
  // roomiest spot inside the loop: a pond with the island's own smoking volcano beside it
  let best = { x: g.cx, y: g.cy, d: 0 }
  for (let gx = v.x + 10; gx < v.x + v.w - 10; gx += 3) for (let gy = v.y + 10; gy < v.y + v.h - 10; gy += 3) { if (!inside(g, gx, gy)) continue; const d = dist(g, gx, gy); if (d > best.d) best = { x: gx, y: gy, d } }
  const room = Math.max(4, best.d - 9)
  if (volcano) {
    const s = Math.min(1.15, room / 11)
    out.push(
      <g key="mt" transform={`translate(${best.x} ${best.y + 3 * s}) scale(${s})`}>
        <ellipse cx="2" cy="1" rx="13" ry="3.5" fill="rgba(0,20,10,.4)" />
        <path d="M-12 0 L-3.5 -13 L3.5 -13 L12 0Z" fill="#2B2420" /><path d="M3.5 -13 L12 0 L4 0Z" fill="rgba(255,120,50,.3)" />
        <ellipse cx="0" cy="-13" rx="3.6" ry="1.2" fill="#FF8A1F" className="dn-lavabreath" />
        <path d="M-.6 -12.6 C-1.6 -8 .6 -5 -1.4 0" stroke="#FF6A1A" strokeWidth="1.1" fill="none" strokeLinecap="round" className="dn-lavabreath" />
        <circle className="dn-puff" cx="0" cy="-14" r="2.2" fill="#8A7E7A" style={{ ['--px' as string]: '3px', ['--dl' as string]: '0s' }} />
        <circle className="dn-puff" cx="0" cy="-14" r="2.2" fill="#8A7E7A" style={{ ['--px' as string]: '-2px', ['--dl' as string]: '-.6s' }} />
      </g>,
    )
  }
  // palms and ferns inside the loop and along the outer shore, kept off the road
  let c = 0
  for (let i = 0; i < 160 && c < 22; i++) {
    const x = v.x + 4 + r() * (v.w - 8), y = v.y + 4 + r() * (v.h - 8)
    const d = dist(g, x, y), ins = inside(g, x, y)
    if (d < 12 || (!ins && d > 16)) continue
    if (ins && Math.hypot(x - best.x, y - best.y) < Math.max(9, room * 1.15)) continue
    c++
    if (i % 4 === 0) out.push(<g key={`f${i}`} transform={`translate(${x} ${y})`}><ellipse cx="1" cy=".8" rx="2" ry=".8" fill="rgba(0,20,10,.4)" /><ellipse rx="1.7" ry="1.1" fill="#3A3029" /><ellipse cx="-.3" cy="-.4" rx="1" ry=".6" fill="#6A5C50" /></g>)
    else out.push(<PalmTop key={`p${i}`} x={x} y={y} s={2 + r() * 1.4} k={i} />)
  }
  return out
}

export interface CircuitProps {
  state: HeatState; w: number; h: number; land?: boolean; meId?: string; activeId?: string; nextCorner?: number
  showCars?: boolean; trackId?: 'usa' | 'gb'; minimal?: boolean; water?: boolean
}

export function Circuit({ state, w, h, land = false, meId, activeId, nextCorner, showCars = true, trackId, minimal, water }: CircuitProps) {
  const t = HEAT_TRACKS[trackId ?? state.settings.track]
  const g = useMemo(() => buildGeo(t, land), [t, land])
  const terr = useMemo(() => terrain(g, land, t.id === 'usa' ? 31 : 77, !minimal), [g, land, t.id, minimal])
  const v = mapView(land)
  const sc = Math.min(w / v.w, h / v.h)
  const W = Math.floor(v.w * sc), H = Math.floor(v.h * sc)
  const N = t.spaces
  const uid = `${t.id}${land ? 'l' : 'p'}${minimal ? 'm' : ''}${showCars ? 'c' : ''}`
  const nrm = (a: number) => ({ x: -Math.sin(a), y: Math.cos(a) })

  const corners = t.corners.map((c, i) => {
    const p = g.at((c.at - 1) / N), n = nrm(p.a)
    let out = (p.x - g.cx) * n.x + (p.y - g.cy) * n.y >= 0 ? 1 : -1
    const inView = (o: number) => { const x = p.x + n.x * o * 12, y = p.y + n.y * o * 12; return x > v.x + 6 && x < v.x + v.w - 6 && y > v.y + 6 && y < v.y + v.h - 6 }
    if (!inView(out) && inView(-out)) out = -out
    const sx = p.x + n.x * out * 12, sy = p.y + n.y * out * 12
    const hot = nextCorner === i
    const s = minimal ? 0.78 : 1
    return (
      <g key={i}>
        <line x1={p.x - n.x * 5.4} y1={p.y - n.y * 5.4} x2={p.x + n.x * 5.4} y2={p.y + n.y * 5.4} stroke={hot ? '#FFF3C4' : '#FFB63A'} strokeWidth={hot ? 1.5 : 1.1} strokeDasharray="1.6 1.2" />
        <line x1={p.x + n.x * out * 5.6} y1={p.y + n.y * out * 5.6} x2={sx} y2={sy} stroke="#1B1210" strokeWidth=".8" />
        <g transform={`translate(${sx} ${sy}) scale(${s})`}>
          <g className={hot ? 'dn-flash' : undefined}>
            <path d="M0.8 7 L6.6 3 V-4 L0.8 -7.2 L-5 -4 V3Z" fill="rgba(0,10,10,.4)" />
            <path d="M0 6.2 L5.6 3 V-3.4 L0 -6.6 L-5.6 -3.4 V3Z" fill="#17120F" stroke={hot ? '#FFF3C4' : '#FF8A1F'} strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M0 4.2 L3.9 2 V-2.4 L0 -4.6 L-3.9 -2.4 V2Z" fill="#2B2420" />
            <text y="2" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize="5.8" fill={C.glow}>{c.limit}</text>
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
    checks.push(<rect key={`${r}${k}`} x={cx - 0.75} y={cy - 0.75} width="1.5" height="1.5" fill={(r + k) % 2 ? '#0C0A09' : '#F6EBD0'} transform={`rotate(${fdeg} ${cx} ${cy})`} />)
  }
  const post = (s: number) => { const px = fin.x + fn.x * 7.6 * s, py = fin.y + fn.y * 7.6 * s; return <g key={s}><circle cx={px + 0.6} cy={py + 0.8} r="1.9" fill="rgba(0,10,10,.4)" /><rect x={px - 1} y={py - 1} width="2" height="2" rx=".6" fill="#C79A44" stroke="#3A2509" strokeWidth=".4" /><circle cx={px} cy={py} r=".7" fill={s > 0 ? '#FF5A1A' : '#FFE08A'} /></g> }

  const cars = showCars ? state.seatOrder.map((id) => state.players[id]).filter(Boolean).sort((a, b) => a.dist - b.dist) : []

  return (
    <svg width={W} height={H} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} style={{ display: 'block', flex: 'none', overflow: 'visible', borderRadius: water ? Math.max(8, W * 0.04) : 0 }} role="img" aria-label={`${t.name} island circuit`}>
      <defs>
        <linearGradient id={`sea${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#17BFB0" /><stop offset="1" stopColor="#0A5A6A" /></linearGradient>
        <radialGradient id={`jg${uid}`} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#2B8A52" /><stop offset=".6" stopColor="#1B6B43" /><stop offset="1" stopColor="#0E4A38" /></radialGradient>
        <clipPath id={`cl${uid}`}><rect x={v.x} y={v.y} width={v.w} height={v.h} rx={water ? 6 : 0} /></clipPath>
      </defs>
      {water && <rect x={v.x} y={v.y} width={v.w} height={v.h} rx="6" fill={`url(#sea${uid})`} />}
      <g clipPath={water ? `url(#cl${uid})` : undefined}>
        {/* foam, shore, sand */}
        <path d={g.d} fill="none" stroke="#D8FFF6" strokeWidth="38" strokeLinejoin="round" className="dn-foam" />
        <path d={g.d} fill={`url(#jg${uid})`} stroke="rgba(0,30,40,.4)" strokeWidth="35" strokeLinejoin="round" transform="translate(0 1.4)" />
        <path d={g.d} fill="none" stroke="#2A231F" strokeWidth="34" strokeLinejoin="round" />
        <path d={g.d} fill={`url(#jg${uid})`} stroke="#4A403A" strokeWidth="31" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#7C6E62" strokeWidth="31" strokeLinejoin="round" strokeDasharray=".12 2.2" strokeLinecap="round" opacity=".7" />
        <path d={g.d} fill="none" stroke="#352D28" strokeWidth="22" strokeLinejoin="round" />
        {terr}
        {/* road */}
        <path d={g.d} fill="none" stroke="rgba(0,10,10,.45)" strokeWidth="14.2" transform="translate(.7 1.4)" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#F6EBD0" strokeWidth="14" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#FF6A1A" strokeWidth="14" strokeLinejoin="round" strokeDasharray="2.6 2.6" />
        <path d={g.d} fill="none" stroke="#4C4540" strokeWidth="11.6" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#5E564F" strokeWidth="9.4" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="1.2" strokeLinejoin="round" transform="translate(-2.3 0)" />
        <path d={g.d} fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="1.2" strokeLinejoin="round" transform="translate(2.3 0)" />
        <path d={g.d} fill="none" stroke="#F6EBD0" strokeWidth=".55" strokeDasharray="2 2.2" opacity=".85" />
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
                {[0, 1, 2].map((i) => <circle key={i} className="dn-puff" cx={(i - 1) * 1.1} cy={5.6} r="1.9" fill="#B9ADA4" style={{ ['--dl' as string]: `${-i * 0.4}s`, ['--px' as string]: `${(i - 1) * 2}px` }} />)}
                {on && <circle className="dn-ring" r="8" fill="rgba(255,170,60,.28)" stroke="#FFE08A" strokeWidth="1.2" />}
                <g transform={`scale(${minimal ? 0.82 : 0.96})`}><CarShape color={colorOf(p.seatIndex)} number={p.seatIndex + 1} /></g>
              </g>
              {me && <g transform={`rotate(${-deg}) translate(0 -9)`}><rect x="-3.8" y="-2.1" width="7.6" height="4.2" rx="2.1" fill="#17120F" stroke="#FFB63A" strokeWidth=".4" /><text y="1.1" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize="3" fill="#FFE08A">You</text></g>}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
