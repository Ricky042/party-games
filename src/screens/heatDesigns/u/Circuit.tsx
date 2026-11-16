// Designs U and V: the circuit as a painted map, drawn differently for each track. USA: a dusk-teal mountain with contour
// lines, red maple groves, a snow-capped peak and a mountain pond, a slate road with guard rail and an amber line, lanterns
// and a red arch at the line. Great Britain: a misty morning valley with rice paddies, golden ginkgo, a lake and a temple
// pagoda, a pale gravel road with a rope fence and a white line, paper lanterns and a wooden gate at the line.
import { useMemo, type ReactNode } from 'react'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import type { HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { CarShape, colorOf, seeded } from '../o/kit'
import { FL, FN, type TrackId } from './theme'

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

/** The roomiest open spots on the map, furthest from the road first, kept apart from each other. */
function roomy(g: Geo, v: { x: number; y: number; w: number; h: number }, n: number, sep: number) {
  const cand: { x: number; y: number; d: number }[] = []
  for (let gx = v.x + 9; gx < v.x + v.w - 9; gx += 3) for (let gy = v.y + 9; gy < v.y + v.h - 9; gy += 3) cand.push({ x: gx, y: gy, d: dist(g, gx, gy) })
  cand.sort((a, b) => b.d - a.d)
  const out: typeof cand = []
  for (const c of cand) { if (out.length >= n) break; if (out.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > sep)) out.push(c) }
  return out
}

const MAPLE = ['#C8321F', '#E04A2C', '#E8782A', '#F2B83A', '#F7D452']
const GINKGO = ['#F7D452', '#F2B83A', '#FFE58A', '#E8A92A', '#FFD86A']

function terrain(g: Geo, land: boolean, id: TrackId): ReactNode[] {
  const v = mapView(land), r = seeded(id === 'usa' ? 31 : 77), out: ReactNode[] = []
  const spots = roomy(g, v, 4, 24)
  if (id === 'usa') {
    for (let k = 0; k < 3; k++) {
      const x = v.x + 10 + r() * (v.w - 20), y = v.y + 10 + r() * (v.h - 20)
      if (dist(g, x, y) < 12) continue
      for (let q = 1; q <= 4; q++) out.push(<ellipse key={`c${k}${q}`} cx={x} cy={y} rx={q * 4.2} ry={q * 3.1} fill="none" stroke="rgba(150,210,220,.22)" strokeWidth=".5" transform={`rotate(${k * 40} ${x} ${y})`} />)
    }
  } else {
    // rice paddies: stepped bands that follow the contour of an open patch
    spots.slice(0, 3).forEach((s, k) => {
      const R = Math.min(15, Math.max(5, s.d - 8))
      for (let q = 4; q >= 1; q--) out.push(<ellipse key={`p${k}${q}`} cx={s.x} cy={s.y} rx={R * 1.2 * (q / 4)} ry={R * 0.8 * (q / 4)} fill={q % 2 ? '#86A860' : '#A9BE6E'} stroke="rgba(255,240,200,.55)" strokeWidth=".35" transform={`rotate(${k * 35 + 10} ${s.x} ${s.y})`} />)
    })
  }
  const pal = id === 'usa' ? MAPLE : GINKGO
  let c = 0
  for (let i = 0; i < 180 && c < 44; i++) {
    const x = v.x + 3 + r() * (v.w - 6), y = v.y + 3 + r() * (v.h - 6)
    if (dist(g, x, y) < 10.5 || spots.slice(0, 3).some((s) => Math.hypot(s.x - x, s.y - y) < (id === 'gb' ? 14 : 0))) continue
    c++
    const R = 2.2 + r() * 2.4, c1 = pal[Math.floor(r() * 5)], c2 = pal[Math.floor(r() * 5)]
    out.push(
      id === 'usa' ? (
        <g key={`t${i}`} transform={`translate(${x} ${y})`}>
          <ellipse cx={R * 0.5} cy={R * 0.5} rx={R * 1.1} ry={R * 0.9} fill="rgba(4,14,26,.5)" />
          <circle r={R} fill="#6A1C20" /><circle cx={-R * 0.3} cy={-R * 0.1} r={R * 0.75} fill={c1} /><circle cx={R * 0.35} cy={-R * 0.25} r={R * 0.62} fill={c2} />
          <circle cx={R * 0.1} cy={-R * 0.5} r={R * 0.3} fill="#FFE08A" opacity=".7" />
        </g>
      ) : (
        <g key={`t${i}`} transform={`translate(${x} ${y})`}>
          <ellipse cx={R * 0.5} cy={R * 0.6} rx={R * 0.9} ry={R * 1.1} fill="rgba(10,40,40,.4)" />
          <ellipse cy={-R * 0.1} rx={R * 0.8} ry={R * 1.05} fill="#B07F1E" /><ellipse cx={-R * 0.25} cy={-R * 0.1} rx={R * 0.5} ry={R * 0.8} fill={c1} /><ellipse cx={R * 0.3} cy={-R * 0.2} rx={R * 0.5} ry={R * 0.75} fill={c2} />
          <ellipse cx={-R * 0.2} cy={-R * 0.55} rx={R * 0.2} ry={R * 0.3} fill="#FFFBD0" opacity=".75" />
        </g>
      ),
    )
  }
  const pond = spots[0]
  if (pond) {
    const lr = Math.min(14, Math.max(4, pond.d - 9))
    out.push(
      <g key="pond">
        <ellipse cx={pond.x} cy={pond.y} rx={lr * 1.25} ry={lr * 0.85} fill={id === 'usa' ? '#1B5A78' : '#5E9EB8'} stroke={id === 'usa' ? '#7FD0D8' : '#EAF6FA'} strokeWidth=".5" />
        <ellipse cx={pond.x - 1} cy={pond.y - 1.2} rx={lr * 0.9} ry={lr * 0.45} fill={id === 'usa' ? '#F29AA8' : '#FFE9C0'} opacity=".5" />
        <path className="au-shimmer" d={`M${pond.x - lr * 0.7} ${pond.y + 1}h${lr * 1.1}M${pond.x - lr * 0.3} ${pond.y + 3}h${lr * 0.8}`} stroke="rgba(255,255,255,.55)" strokeWidth=".4" />
      </g>,
    )
  }
  const feat = spots[1]
  if (feat) {
    const k = Math.min(1.3, Math.max(0.6, (feat.d - 6) / 9))
    if (id === 'usa') {
      out.push(
        <g key="peak" transform={`translate(${feat.x} ${feat.y}) scale(${k})`}>
          <path d="M-12 7 L-3 -9 L2 -2 L6 -10 L14 7Z" fill="#4A5C8A" stroke="#1E2C52" strokeWidth=".5" strokeLinejoin="round" />
          <path d="M-3 -9 L-6 -3.6 L-3.4 -4.6 L-1.4 -2.6 L0.4 -4.4 L2 -2Z M6 -10 L3.4 -5.2 L5.4 -6.2 L7.2 -4.6 L8.4 -6.4Z" fill="#FFF1E4" />
          <path d="M-12 7 L-3 -9 L-1 -4 L-6 7Z" fill="rgba(240,150,170,.35)" />
        </g>,
      )
    } else {
      out.push(
        <g key="pagoda" transform={`translate(${feat.x} ${feat.y + 6}) scale(${k * 0.2})`}>
          <ellipse cx="0" cy="3" rx="30" ry="8" fill="rgba(10,40,40,.35)" />
          {[0, 1, 2, 3, 4].map((i) => {
            const w = 30 - i * 4.4, yb = -i * 14 - 3
            return <g key={i}><rect x={-w * 0.36} y={yb - 8} width={w * 0.72} height="8" fill="#8A3F36" /><path d={`M${-w / 2 - 7} ${yb - 7} Q${-w / 2 + 1} ${yb - 8.5} ${-w * 0.36} ${yb - 11} L${w * 0.36} ${yb - 11} Q${w / 2 - 1} ${yb - 8.5} ${w / 2 + 7} ${yb - 7} Q0 ${yb - 6.5} ${-w / 2 - 7} ${yb - 7}Z`} fill="#34445E" /></g>
          })}
          <path d="M0 -70 V-90" stroke="#34445E" strokeWidth="2" /><circle cx="0" cy="-86" r="2.4" fill="#F0C050" />
        </g>,
      )
    }
  }
  return out
}

export interface CircuitProps {
  state: HeatState; w: number; h: number; land?: boolean; meId?: string; activeId?: string; nextCorner?: number
  showCars?: boolean; trackId?: TrackId; minimal?: boolean; bare?: boolean
}

export function Circuit({ state, w, h, land = false, meId, activeId, nextCorner, showCars = true, trackId, minimal, bare }: CircuitProps) {
  const t = HEAT_TRACKS[trackId ?? state.settings.track]
  const usa = t.id === 'usa'
  const g = useMemo(() => buildGeo(t, land), [t, land])
  const terr = useMemo(() => terrain(g, land, t.id), [g, land, t.id])
  const v = mapView(land)
  const sc = Math.min(w / v.w, h / v.h)
  const W = Math.floor(v.w * sc), H = Math.floor(v.h * sc)
  const N = t.spaces
  const uid = `${t.id}${land ? 'l' : 'p'}${minimal ? 'm' : ''}${showCars ? 'c' : ''}${bare ? 'b' : ''}`
  const nrm = (a: number) => ({ x: -Math.sin(a), y: Math.cos(a) })
  const ring = usa ? '#D12A18' : '#2D6A8E', ringHot = usa ? '#FF4A2C' : '#E2412B'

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
        <line x1={p.x - n.x * 5.4} y1={p.y - n.y * 5.4} x2={p.x + n.x * 5.4} y2={p.y + n.y * 5.4} stroke={hot ? '#FFF1C0' : '#FFC866'} strokeWidth={hot ? 1.5 : 1.1} strokeDasharray="1.6 1.1" />
        <line x1={p.x + n.x * out * 5.6} y1={p.y + n.y * out * 5.6} x2={sx} y2={sy} stroke="rgba(255,236,190,.7)" strokeWidth=".6" />
        <g transform={`translate(${sx} ${sy}) scale(${s})`}>
          <g className={hot ? 'ao-flash' : undefined}>
            {hot && <circle className="ao-ring" r="7.5" fill="none" stroke="#FFE9A8" strokeWidth=".8" />}
            <circle cx=".7" cy=".9" r="6.2" fill="rgba(4,10,24,.5)" />
            <circle r="6" fill="#FFF6E2" stroke="#1D1626" strokeWidth=".8" /><circle r="4.6" fill="none" stroke={hot ? ringHot : ring} strokeWidth="1.5" />
            <text y="2.1" textAnchor="middle" fontFamily={FN} fontWeight={800} fontSize="5.8" fill="#1D1626">{c.limit}</text>
          </g>
        </g>
      </g>
    )
  })

  const lamps: ReactNode[] = []
  const nl = minimal ? 0 : 16
  for (let i = 0; i < nl; i++) {
    const q = g.at((i + 0.5) / nl), n = nrm(q.a), s = i % 2 ? 1 : -1
    const x = q.x + n.x * 8.3 * s, y = q.y + n.y * 8.3 * s
    lamps.push(<g key={i}><circle className="au-tick" style={{ ['--dl' as string]: `${-i * 0.35}s`, animationDelay: `${-i * 0.35}s` }} cx={x} cy={y} r="3.6" fill={usa ? 'rgba(255,176,90,.22)' : 'rgba(255,236,170,.2)'} /><circle cx={x} cy={y} r="1.1" fill={usa ? '#FFD27A' : '#FFF0B8'} /><circle cx={x} cy={y} r=".5" fill="#FFF8DC" /></g>)
  }

  const fin = g.at(0), fn = nrm(fin.a), fdeg = (fin.a * 180) / Math.PI
  const checks: ReactNode[] = []
  for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) {
    const off = (k - 3.5) * 1.4, along = (r - 0.5) * 1.4
    const cx = fin.x + fn.x * off + Math.cos(fin.a) * along, cy = fin.y + fn.y * off + Math.sin(fin.a) * along
    checks.push(<rect key={`${r}${k}`} x={cx - 0.7} y={cy - 0.7} width="1.4" height="1.4" fill={(r + k) % 2 ? '#1D1626' : '#FFF6E2'} transform={`rotate(${fdeg} ${cx} ${cy})`} />)
  }
  const a1 = { x: fin.x + fn.x * 7.6, y: fin.y + fn.y * 7.6 }, a2 = { x: fin.x - fn.x * 7.6, y: fin.y - fn.y * 7.6 }
  const beam = usa ? '#D03A2A' : '#8A5A3A', beamHi = usa ? '#FFB48A' : '#F3E0B8', post = usa ? '#B02A1E' : '#6A4128'
  const arch = (
    <g>
      <line x1={a1.x + .8} y1={a1.y + 1} x2={a2.x + .8} y2={a2.y + 1} stroke="rgba(4,10,24,.45)" strokeWidth="2.4" strokeLinecap="round" />
      <line x1={a1.x} y1={a1.y} x2={a2.x} y2={a2.y} stroke={beam} strokeWidth="2" strokeLinecap="round" />
      <line x1={a1.x} y1={a1.y} x2={a2.x} y2={a2.y} stroke={beamHi} strokeWidth=".5" strokeLinecap="round" />
      {[a1, a2].map((p, i) => <g key={i}><circle cx={p.x + .6} cy={p.y + .8} r="1.8" fill="rgba(4,10,24,.45)" /><circle cx={p.x} cy={p.y} r="1.6" fill={post} stroke="#2A0C08" strokeWidth=".4" /><circle cx={p.x - .4} cy={p.y - .4} r=".6" fill={beamHi} /></g>)}
    </g>
  )

  const cars = showCars ? state.seatOrder.map((id) => state.players[id]).filter(Boolean).sort((a, b) => a.dist - b.dist) : []
  const road = usa ? { fill: '#3A4A5E', under: '#2D3B4C', rail: '#DCE4EA', railO: 0.75, line: '#FFC866', edge: 'rgba(255,244,214,.5)' } : { fill: '#BDB4A0', under: '#8E8674', rail: '#7A5A3A', railO: 0.95, line: '#FFFFFF', edge: 'rgba(90,70,50,.55)' }

  return (
    <svg width={W} height={H} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} style={{ display: 'block', borderRadius: Math.max(8, W * 0.04), flex: 'none', overflow: 'hidden' }} role="img" aria-label={`${t.name} map`}>
      <defs>
        <radialGradient id={`gr${uid}`} cx=".4" cy=".3" r="1.05">{usa ? <><stop offset="0" stopColor="#2C6A74" /><stop offset=".6" stopColor="#173F55" /><stop offset="1" stopColor="#0C2236" /></> : <><stop offset="0" stopColor="#9CC8BC" /><stop offset=".55" stopColor="#5E9488" /><stop offset="1" stopColor="#2F6460" /></>}</radialGradient>
        <clipPath id={`cl${uid}`}><rect x={v.x} y={v.y} width={v.w} height={v.h} /></clipPath>
      </defs>
      <g clipPath={`url(#cl${uid})`}>
        <rect x={v.x} y={v.y} width={v.w} height={v.h} fill={`url(#gr${uid})`} />
        {terr}
        {!usa && <rect x={v.x} y={v.y + v.h * 0.55} width={v.w} height={v.h * 0.45} fill="rgba(235,245,250,.16)" className="au-tick" />}
        <path d={g.d} fill="none" stroke="rgba(4,10,24,.5)" strokeWidth="14.4" transform="translate(.8 1.5)" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={road.rail} strokeOpacity={road.railO} strokeWidth="14.2" strokeLinejoin="round" strokeDasharray={usa ? '1.4 1.2' : '0.7 2'} strokeLinecap="round" />
        <path d={g.d} fill="none" stroke={road.under} strokeWidth="12.8" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={road.fill} strokeWidth="11" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={road.edge} strokeWidth=".5" strokeLinejoin="round" transform="translate(-4.4 0)" />
        <path d={g.d} fill="none" stroke={road.edge} strokeWidth=".5" strokeLinejoin="round" transform="translate(4.4 0)" />
        <path d={g.d} fill="none" stroke={road.line} strokeWidth=".55" strokeDasharray="2.2 2.2" opacity=".9" />
        {lamps}
        {checks}
        {arch}
        {corners}
        {cars.map((p) => {
          const q = g.at((spaceOf(t, p.dist) - 0.5 + (p.lane === 0 ? 0.18 : -0.12)) / N)
          const deg = (q.a * 180) / Math.PI + 90
          const lx = p.lane === 0 ? -2.3 : 2.3
          const on = activeId === p.id, me = meId === p.id
          return (
            <g key={p.id} transform={`translate(${q.x} ${q.y}) rotate(${deg})`}>
              <g transform={`translate(${lx} 0)`}>
                {[0, 1, 2].map((i) => <circle key={i} className="ao-puff" cx={(i - 1) * 1.1} cy={5.6} r="1.9" fill={usa ? '#EAD9F0' : '#FFFFFF'} style={{ ['--dl' as string]: `${-i * 0.4}s`, ['--px' as string]: `${(i - 1) * 2}px` }} />)}
                <path d="M-1.8 -5 L-3.8 -13 L3.8 -13 L1.8 -5Z" fill="rgba(255,236,170,.2)" />
                {on && <circle className="ao-ring" r="8" fill="rgba(255,220,150,.26)" stroke="#FFF6E2" strokeWidth="1.2" />}
                <g transform={`scale(${minimal ? 0.82 : 0.96})`}><CarShape color={colorOf(p.seatIndex)} number={p.seatIndex + 1} /></g>
              </g>
              {me && <g transform={`rotate(${-deg}) translate(0 -9)`}><rect x="-3.8" y="-2.1" width="7.6" height="4.2" rx="2.1" fill={usa ? '#3B0F14' : '#12304A'} stroke="#FBE6A2" strokeWidth=".4" /><text y="1.1" textAnchor="middle" fontFamily={FL} fontWeight={800} fontSize="3.2" fill="#FBE6A2" letterSpacing=".3">YOU</text></g>}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
