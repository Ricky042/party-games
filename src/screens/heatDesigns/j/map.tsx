// Design J: the circuit as a painted peninsula. The track's own path becomes a coastal road on a sandy headland with
// kerbs, a grandstand at the finish, villas and cypress, and yachts in the turquoise water around it. Cars run in on mount.
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import type { HeatState } from '../../../types/heat'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { C, CarShape, FD, FU, anim, colorOf, seeded } from './kit'

interface Geo { pts: { x: number; y: number }[]; d: string; cx: number; cy: number; at: (f: number) => { x: number; y: number; a: number } }

function buildGeo(path: [number, number][]): Geo {
  const n = path.length
  const pts: { x: number; y: number }[] = []
  const K = 24
  for (let i = 0; i < n; i++) {
    const p0 = path[(i + n - 1) % n], p1 = path[i], p2 = path[(i + 1) % n], p3 = path[(i + 2) % n]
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
  return { pts, d: `M${pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}z`, cx: pts.reduce((s, p) => s + p.x, 0) / pts.length, cy: pts.reduce((s, p) => s + p.y, 0) / pts.length, at }
}

const V = { x: -14, y: -4, w: 128, h: 168 }
export const MAP_RATIO = V.w / V.h
const dist = (g: Geo, x: number, y: number) => { let m = 1e9; for (let i = 0; i < g.pts.length; i += 2) m = Math.min(m, Math.hypot(g.pts[i].x - x, g.pts[i].y - y)); return m }
const inside = (g: Geo, x: number, y: number) => { let c = false; const p = g.pts; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > y) !== (p[j].y > y) && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) c = !c; return c }

function buildDecor(g: Geo, seed: number) {
  const rnd = seeded(seed)
  const land: ReactNode[] = [], sea: ReactNode[] = []
  const roofs = ['#D9593B', '#C94A32', '#E4793F', '#B8452F']
  const walls = ['#FFF1D2', '#F7D3A4', '#F4B98A', '#FFE3B8']
  for (let i = 0; i < 160 && land.length < 46; i++) {
    const x = V.x + 4 + rnd() * (V.w - 8), y = V.y + 4 + rnd() * (V.h - 8)
    const d = dist(g, x, y), ins = inside(g, x, y)
    const onLand = d < 12.6 || ins
    if (!onLand || d < 7.2) continue
    const k = rnd()
    if (k < 0.34) land.push(<g key={`v${i}`} transform={`translate(${x} ${y})`}><rect x={-2.6} y={-1.6} width={5.2} height={3.6} fill={walls[Math.floor(rnd() * 4)]} /><path d="M-3.3 -1.6L0 -4.4L3.3 -1.6z" fill={roofs[Math.floor(rnd() * 4)]} /><rect x={-0.5} y={0.2} width={1} height={1.8} fill="#7B3F3A" opacity={0.7} /></g>)
    else if (k < 0.62) land.push(<path key={`c${i}`} d={`M${x} ${y + 2}q-1.8 -5 0 -10q1.8 5 0 10z`} fill="#2F5636" />)
    else land.push(<g key={`t${i}`}><circle cx={x + 0.6} cy={y + 0.8} r={2.7} fill="rgba(20,50,30,.3)" /><circle cx={x} cy={y} r={2.6} fill="#5E8A4C" /><circle cx={x - 0.6} cy={y - 0.8} r={1.5} fill="#8DB464" /></g>)
  }
  for (let i = 0; i < 120 && sea.length < 10; i++) {
    const x = V.x + 6 + rnd() * (V.w - 12), y = V.y + 6 + rnd() * (V.h - 12)
    if (dist(g, x, y) < 19 || inside(g, x, y)) continue
    const s = 0.8 + rnd() * 0.5
    sea.push(
      <g key={`b${i}`} transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={0.6} cy={1.4} rx={5.4} ry={1.4} fill="rgba(4,40,60,.3)" />
        <g className="jc-a" style={anim('jc-bob', 3 + rnd() * 2, -rnd() * 3)}>
          <path d="M-4.5 0.6L4.5 0.6L3 3L-3.2 3z" fill="#FFF8E8" /><path d="M-0.4 0L-0.4 -7.4L3.6 -0.2z" fill="#FFFBEE" /><path d="M-1.2 0L-1.2 -4.6L-4 0z" fill="#FFE2B0" /><rect x={-4.5} y={0.4} width={9} height={0.7} fill={i % 2 ? C.coral : C.navy2} />
        </g>
      </g>,
    )
  }
  const glints: ReactNode[] = []
  for (let i = 0; i < 24; i++) {
    const x = V.x + rnd() * V.w, y = V.y + rnd() * V.h
    if (dist(g, x, y) < 17 || inside(g, x, y)) continue
    glints.push(<path key={i} d={`M${x} ${y}h${2 + rnd() * 3}`} stroke="#fff" strokeWidth={0.5} strokeLinecap="round" className="jc-a" style={anim('jc-tw', 2 + rnd() * 2.5, -rnd() * 3)} />)
  }
  return { land, sea, glints }
}

export interface JMapProps {
  state: HeatState
  w: number
  h: number
  meId?: string
  activeId?: string
  nextCorner?: number
  showCars?: boolean
  trackId?: 'usa' | 'gb'
  minimal?: boolean
}

export function JMap({ state, w, h, meId, activeId, nextCorner, showCars = true, trackId, minimal }: JMapProps) {
  const id = useId().replace(/:/g, '')
  const t = HEAT_TRACKS[trackId ?? state.settings.track]
  const g = useMemo(() => buildGeo(t.path), [t])
  const decor = useMemo(() => buildDecor(g, t.id === 'usa' ? 21 : 42), [g, t.id])
  const [run, setRun] = useState(0)
  useEffect(() => {
    if (!showCars || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setRun(1); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => { const u = Math.min(1, (now - t0) / 1500); setRun(1 - Math.pow(1 - u, 3)); if (u < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [showCars, t.id])
  const scale = Math.min(w / V.w, h / V.h)
  const W = Math.floor(V.w * scale), H = Math.floor(V.h * scale)
  const N = t.spaces
  const nrm = (a: number) => ({ x: -Math.sin(a), y: Math.cos(a) })
  const away = (p: { x: number; y: number; a: number }) => { const n = nrm(p.a); return (p.x - g.cx) * n.x + (p.y - g.cy) * n.y >= 0 ? 1 : -1 }

  const ticks = useMemo(() => {
    const out: ReactNode[] = []
    for (let s = 0; s < N; s++) { const p = g.at(s / N), n = nrm(p.a); out.push(<line key={s} x1={p.x - n.x * 3.4} y1={p.y - n.y * 3.4} x2={p.x + n.x * 3.4} y2={p.y + n.y * 3.4} stroke="#fff" strokeOpacity={0.22} strokeWidth={0.3} />) }
    return out
  }, [g, N])

  const fin = g.at(0), fn = nrm(fin.a), fs = away(fin)
  const checks: ReactNode[] = []
  for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) {
    const off = (k - 2.5) * 1.3, along = (r - 0.5) * 1.3
    const cx = fin.x + fn.x * off + Math.cos(fin.a) * along, cy = fin.y + fn.y * off + Math.sin(fin.a) * along
    checks.push(<rect key={`${r}${k}`} x={cx - 0.65} y={cy - 0.65} width={1.3} height={1.3} fill={(r + k) % 2 ? '#14283A' : '#fff'} transform={`rotate(${(fin.a * 180) / Math.PI} ${cx} ${cy})`} />)
  }
  const deg = (fin.a * 180) / Math.PI
  const stand = (
    <g transform={`translate(${fin.x + fn.x * fs * 10.5} ${fin.y + fn.y * fs * 10.5}) rotate(${deg})`}>
      <rect x={-7} y={-3.2} width={14} height={6.4} rx={0.8} fill="#2A3B52" /><rect x={-7} y={-3.2} width={14} height={1.7} fill={C.coral} /><rect x={-7} y={-1.5} width={14} height={1.1} fill="#fff" opacity={0.85} />
      {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={-6 + i * 0.92} cy={0.6 + (i % 2) * 1.3} r={0.42} fill={['#FFC857', '#FF6B57', '#fff', '#27C2BE'][i % 4]} />)}
      <rect x={-7} y={2.6} width={14} height={0.7} fill="rgba(0,0,0,.3)" />
    </g>
  )

  const corners = t.corners.map((c, i) => {
    const p = g.at((c.at - 1) / N), n = nrm(p.a)
    let out = away(p)
    const inView = (o: number) => { const x = p.x + n.x * o * 12, y = p.y + n.y * o * 12; return x > V.x + 6 && x < V.x + V.w - 6 && y > V.y + 6 && y < V.y + V.h - 6 }
    if (!inView(out) && inView(-out)) out = -out
    const sx = p.x + n.x * out * 12, sy = p.y + n.y * out * 12
    const hot = nextCorner === i
    const r = minimal ? 3.5 : 4.9
    return (
      <g key={i}>
        <line x1={p.x - n.x * 4.6} y1={p.y - n.y * 4.6} x2={p.x + n.x * 4.6} y2={p.y + n.y * 4.6} stroke={hot ? C.gold : C.coral} strokeWidth={1.2} strokeDasharray="1.4 1" />
        {!minimal && <line x1={p.x + n.x * out * 5} y1={p.y + n.y * out * 5} x2={sx} y2={sy} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.5} />}
        <g transform={`translate(${sx} ${sy})`}>
          {hot && <circle r={r} fill="none" stroke={C.gold} strokeWidth={1.1} className="jc-a" style={{ animation: 'jc-ring 1.6s ease-out infinite', transformBox: 'fill-box', transformOrigin: 'center' }} />}
          <circle r={r} cy={0.9} fill="rgba(4,30,50,.4)" />
          <circle r={r} fill="#FFFBEE" stroke={hot ? C.gold : C.coral} strokeWidth={minimal ? 1 : 1.4} className={hot ? 'jc-a' : undefined} style={hot ? anim('jc-flash', 1.2) : undefined} />
          <text y={r * 0.36} textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={r * 1.15} fill={C.ink}>{c.limit}</text>
        </g>
      </g>
    )
  })

  const cars = showCars ? state.seatOrder.map((pid) => state.players[pid]).filter(Boolean).sort((a, b) => a.dist - b.dist) : []

  return (
    <svg width={W} height={H} viewBox={`${V.x} ${V.y} ${V.w} ${V.h}`} style={{ display: 'block', flex: 'none' }} role="img" aria-label={`${t.name} circuit`}>
      <defs>
        <radialGradient id={`s${id}`} cx=".5" cy=".5" r=".75"><stop offset="0" stopColor="#35C7C0" /><stop offset=".6" stopColor="#139BB0" /><stop offset="1" stopColor="#0B6489" /></radialGradient>
        <filter id={`bl${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4.5" /></filter>
        <clipPath id={`c${id}`}><rect x={V.x} y={V.y} width={V.w} height={V.h} /></clipPath>
      </defs>
      <g clipPath={`url(#c${id})`}>
        <rect x={V.x} y={V.y} width={V.w} height={V.h} fill={`url(#s${id})`} />
        <path d={g.d} fill="#7CE6D2" stroke="#7CE6D2" strokeWidth={50} strokeLinejoin="round" opacity={0.5} filter={`url(#bl${id})`} />
        {decor.glints}
        <path d={g.d} fill="none" stroke="#F4FFF6" strokeWidth={30} strokeLinejoin="round" strokeDasharray="3 4.5" opacity={0.55} className="jc-a" style={{ animation: 'jc-foam 5s linear infinite' }} />
        <path d={g.d} fill="none" stroke="#fff" strokeWidth={27.6} strokeLinejoin="round" opacity={0.85} />
        <path d={g.d} fill="#9FB868" stroke="#EDCB8C" strokeWidth={25} strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#F8E3AC" strokeWidth={19.5} strokeLinejoin="round" opacity={0.7} />
        {decor.land}
        {decor.sea}
        <path d={g.d} fill="none" stroke="rgba(10,30,45,.35)" strokeWidth={10.4} strokeLinejoin="round" transform="translate(0.6 1.2)" />
        <path d={g.d} fill="none" stroke="#fff" strokeWidth={10} strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={C.coral} strokeWidth={10} strokeLinejoin="round" strokeDasharray="2.2 2.2" />
        <path d={g.d} fill="none" stroke="#2A384B" strokeWidth={7.8} strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke="#3E5068" strokeWidth={5} strokeLinejoin="round" opacity={0.55} />
        <path d={g.d} fill="none" stroke={C.goldHi} strokeWidth={0.4} strokeDasharray="1.6 1.8" opacity={0.8} />
        {!minimal && ticks}
        {stand}{checks}{corners}
        {cars.map((p) => {
          const frac = (spaceOf(t, p.dist) - 0.5 + (p.lane === 0 ? 0.18 : -0.12)) / N - (1 - run) * 0.06
          const q = g.at(frac)
          const dg = (q.a * 180) / Math.PI + 90
          const lx = p.lane === 0 ? -1.9 : 1.9
          const on = activeId === p.id
          const you = meId === p.id
          const sc = minimal ? 0.8 : 0.95
          return (
            <g key={p.id} transform={`translate(${q.x} ${q.y}) rotate(${dg})`}>
              {on && <><circle r={6} fill={C.gold} opacity={0.28} /><circle r={6} fill="none" stroke={C.goldHi} strokeWidth={1} className="jc-a" style={{ animation: 'jc-ring 1.4s ease-out infinite', transformBox: 'fill-box', transformOrigin: 'center' }} /></>}
              <g transform={`translate(${lx} 0) scale(${sc})`}><CarShape color={colorOf(p.seatIndex)} /></g>
              {you && !minimal && <g transform={`rotate(${-dg}) translate(0 -8.6)`}><path d="M-2.4 -2.2h4.8l-2.4 3.6z" fill={C.gold} transform="translate(0 1.6)" /><rect x={-3.6} y={-3.6} width={7.2} height={3.4} rx={1.7} fill={C.navy} /><text y={-1.1} textAnchor="middle" fontFamily={FU} fontWeight={900} fontSize={2.5} fill={C.goldHi}>YOU</text></g>}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
