// Designs U and V: the circuit as a painted map, drawn differently for each track. USA: a dusk-teal mountain with contour
// lines, red maple groves, a snow-capped peak and a mountain pond, a slate road with guard rail and an amber line, lanterns
// and a red arch at the line. Great Britain: a misty morning valley with rice paddies, golden ginkgo, a lake and a temple
// pagoda, a pale gravel road with a rope fence and a white line, paper lanterns and a wooden gate at the line.
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import { HEAT_WEATHER } from '../../../data/heat/weather'
import { trackOf } from '../../../utils/heat/heatRace'
import type { HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { CarShape, colorOf, seeded } from './base'
import { FL, FN, type TrackId } from './theme'
import { driveFrames, type DriveJob } from './drive'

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

/** A closed, soft blob: an ellipse wobbled by two harmonics, smoothed through its midpoints. */
function blob(x: number, y: number, rx: number, ry: number, ph: number, wob = 1): string {
  const n = 12, p: { x: number; y: number }[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, rr = 1 + wob * (0.13 * Math.sin(a * 2 + ph) + 0.08 * Math.sin(a * 3 + ph * 1.7))
    p.push({ x: x + Math.cos(a) * rx * rr, y: y + Math.sin(a) * ry * rr })
  }
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => `${((a.x + b.x) / 2).toFixed(2)} ${((a.y + b.y) / 2).toFixed(2)}`
  let d = `M${mid(p[n - 1], p[0])}`
  for (let i = 0; i < n; i++) d += `Q${p[i].x.toFixed(2)} ${p[i].y.toFixed(2)} ${mid(p[i], p[(i + 1) % n])}`
  return `${d}Z`
}

function treeNode(id: TrackId, key: string, x: number, y: number, R: number, c1: string, c2: string): ReactNode {
  return id === 'usa' ? (
    <g key={key} transform={`translate(${x} ${y})`}>
      <ellipse cx={R * 0.5} cy={R * 0.5} rx={R * 1.1} ry={R * 0.9} fill="rgba(4,14,26,.5)" />
      <circle r={R} fill="#6A1C20" /><circle cx={-R * 0.3} cy={-R * 0.1} r={R * 0.75} fill={c1} /><circle cx={R * 0.35} cy={-R * 0.25} r={R * 0.62} fill={c2} />
      <circle cx={R * 0.1} cy={-R * 0.5} r={R * 0.3} fill="#FFE08A" opacity=".7" />
    </g>
  ) : (
    <g key={key} transform={`translate(${x} ${y})`}>
      <ellipse cx={R * 0.5} cy={R * 0.6} rx={R * 0.9} ry={R * 1.1} fill="rgba(10,40,40,.4)" />
      <ellipse cy={-R * 0.1} rx={R * 0.8} ry={R * 1.05} fill="#B07F1E" /><ellipse cx={-R * 0.25} cy={-R * 0.1} rx={R * 0.5} ry={R * 0.8} fill={c1} /><ellipse cx={R * 0.3} cy={-R * 0.2} rx={R * 0.5} ry={R * 0.75} fill={c2} />
      <ellipse cx={-R * 0.2} cy={-R * 0.55} rx={R * 0.2} ry={R * 0.3} fill="#FFFBD0" opacity=".75" />
    </g>
  )
}

/** A pond that belongs to the valley floor: a wobbled shore, a wet bank melting into the ground, water that holds the sky and the
 *  grove's colours, and ripples. Drawn before the trees so the maples and ginkgo can lean over the bank. */
function lake(x: number, y: number, lr: number, id: TrackId, uid: string, r: () => number, pal: string[]): ReactNode {
  const usa = id === 'usa'
  const ph = r() * 6
  const rx = lr * 1.3, ry = lr * 0.88
  const body = blob(x, y, rx, ry, ph), bank = blob(x, y, rx * 1.16, ry * 1.2, ph), shore = blob(x, y, rx * 1.04, ry * 1.04, ph)
  const dabs = [-0.55, -0.15, 0.3, 0.6].map((o, i) => ({ dx: o * rx, c: pal[(i * 2 + 1) % pal.length], h: 2.2 + r() * 2 }))
  return (
    <g key="lake">
      <path d={bank} fill={usa ? '#12404E' : '#6E9C88'} opacity={usa ? 0.45 : 0.4} filter={`url(#bl2${uid})`} />
      <path d={shore} fill="none" stroke={usa ? 'rgba(255,190,160,.3)' : 'rgba(255,252,236,.6)'} strokeWidth="1.3" filter={`url(#bl1${uid})`} />
      <path d={body} fill={`url(#lk${uid})`} />
      <g clipPath={`url(#lc${uid})`}>
        <ellipse cx={x + rx * 0.25} cy={y - ry * 0.45} rx={rx * 0.9} ry={ry * 0.32} fill={usa ? '#FFB48A' : '#FFF1D0'} opacity=".22" filter={`url(#bl1${uid})`} />
        {dabs.map((d, i) => <ellipse key={i} cx={x + d.dx} cy={y + ry * 0.55} rx={1.6} ry={d.h * 0.45} fill={d.c} opacity=".4" filter={`url(#bl1${uid})`} />)}
        <path d={`M${x - rx * 0.6} ${y + ry * 0.1}h${rx * 0.9}M${x - rx * 0.2} ${y + ry * 0.4}h${rx * 0.7}M${x + rx * 0.1} ${y - ry * 0.15}h${rx * 0.5}`} stroke="rgba(255,255,255,.5)" strokeWidth=".35" strokeLinecap="round" />
        <path d={body} fill="none" stroke="rgba(4,20,34,.55)" strokeWidth="2.2" filter={`url(#bl1${uid})`} />
      </g>
      <path d={body} fill="none" stroke={usa ? 'rgba(255,214,190,.4)' : 'rgba(255,255,255,.6)'} strokeWidth=".4" />
    </g>
  )
}

const nrm = (a: number) => ({ x: -Math.sin(a), y: Math.cos(a) })
/** Where a corner's marker sits: out from the road on the roomier side, kept well inside the map's edge. */
function markerOf(t: HeatTrack, g: Geo, v: { x: number; y: number; w: number; h: number }, at: number) {
  const p = g.at((at - 1) / t.spaces), n = nrm(p.a)
  let out = (p.x - g.cx) * n.x + (p.y - g.cy) * n.y >= 0 ? 1 : -1
  const inView = (o: number) => { const x = p.x + n.x * o * 11, y = p.y + n.y * o * 11; return x > v.x + 11 && x < v.x + v.w - 11 && y > v.y + 9 && y < v.y + v.h - 9 }
  if (!inView(out) && inView(-out)) out = -out
  return { p, n, out, sx: p.x + n.x * out * 11, sy: p.y + n.y * out * 11 }
}

function terrain(g: Geo, land: boolean, id: TrackId, uid: string): ReactNode[] {
  const v = mapView(land), r = seeded(id === 'usa' ? 31 : 77), out: ReactNode[] = []
  const usa = id === 'usa'
  const marks = HEAT_TRACKS[id].corners.map((c) => markerOf(HEAT_TRACKS[id], g, v, c.at))
  const raw = roomy(g, v, 5, 22)
  const room = (p: { x: number; y: number; d: number }) => Math.min(14, p.d - 9, (Math.min(p.x - v.x, v.x + v.w - p.x, p.y - v.y, v.y + v.h - p.y) - 3) / 1.4)
  const spots = [...raw].sort((a, b) => room(b) - room(a))
  const pal = usa ? MAPLE : GINKGO
  const pond = spots[0]
  const lr = pond ? Math.max(4, room(pond)) : 0
  const feat = spots[1]
  const hk = feat ? Math.min(1.3, Math.max(0.6, (feat.d - 6) / 9)) : 0
  const hs = hk * 1.35
  const lx = pond ? pond.x : 0, ly = pond ? pond.y : 0
  out.push(
    <defs key="defs">
      <filter id={`bl1${uid}`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation=".7" /></filter>
      <filter id={`bl2${uid}`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.6" /></filter>
      <linearGradient id={`lk${uid}`} x1="0" y1="0" x2="0" y2="1">{usa ? <><stop offset="0" stopColor="#6F8AA0" /><stop offset=".4" stopColor="#3C7490" /><stop offset="1" stopColor="#1B4D66" /></> : <><stop offset="0" stopColor="#FFE4C6" /><stop offset=".35" stopColor="#B4D0D4" /><stop offset="1" stopColor="#5C9AB2" /></>}</linearGradient>
      {pond && <clipPath id={`lc${uid}`}><path d={blob(lx, ly, lr * 1.3, lr * 0.88, 0)} /></clipPath>}
    </defs>,
  )
  if (usa) {
    for (let k = 0; k < 3; k++) {
      const x = v.x + 10 + r() * (v.w - 20), y = v.y + 10 + r() * (v.h - 20)
      if (dist(g, x, y) < 12) continue
      for (let q = 1; q <= 4; q++) out.push(<ellipse key={`c${k}${q}`} cx={x} cy={y} rx={q * 4.2} ry={q * 3.1} fill="none" stroke="rgba(150,210,220,.22)" strokeWidth=".5" transform={`rotate(${k * 40} ${x} ${y})`} />)
    }
  } else {
    // rice paddies: stepped bands that follow the contour of an open patch
    spots.slice(1, 4).forEach((s, k) => {
      const R = Math.min(15, Math.max(5, s.d - 8))
      for (let q = 4; q >= 1; q--) out.push(<ellipse key={`p${k}${q}`} cx={s.x} cy={s.y} rx={R * 1.2 * (q / 4)} ry={R * 0.8 * (q / 4)} fill={q % 2 ? '#86A860' : '#A9BE6E'} stroke="rgba(255,240,200,.55)" strokeWidth=".35" transform={`rotate(${k * 35 + 10} ${s.x} ${s.y})`} />)
    })
  }
  if (pond) out.push(lake(lx, ly, lr, id, uid, seeded(usa ? 5 : 8), pal))
  // the hill (USA): a painted rise of the valley floor, lit from the sunset side, with no hard outline
  if (usa && feat) {
    out.push(
      <g key="hill" transform={`translate(${feat.x} ${feat.y}) scale(${hs})`}>
        <path d={blob(1.5, 2, 17, 12, 1)} fill="#0F3A4C" opacity=".55" filter={`url(#bl2${uid})`} />
        {[['#17505F', 15, 10.5], ['#1F6370', 11.5, 8], ['#2C7A84', 8, 5.8], ['#43929A', 4.6, 3.4]].map(([c, a, b], i) => <path key={i} d={blob(i * 0.8, -i * 1.1, a as number, b as number, 2.4 + i)} fill={c as string} opacity={0.9} filter={`url(#bl1${uid})`} />)}
        <path d={blob(4, -3, 7, 4.2, 2)} fill="rgba(244,150,170,.2)" filter={`url(#bl1${uid})`} /><path d={blob(-5, 3, 8, 4, 1)} fill="#0B2F40" opacity=".5" filter={`url(#bl2${uid})`} />
        <path d="M-6 0.8 Q-3 -3.2 0 -1.2 Q3 -4.2 7 0.4" fill="none" stroke="rgba(255,214,190,.4)" strokeWidth=".6" strokeLinecap="round" filter={`url(#bl1${uid})`} />
      </g>,
    )
  }
  let c = 0
  for (let i = 0; i < 180 && c < 44; i++) {
    const x = v.x + 3 + r() * (v.w - 6), y = v.y + 3 + r() * (v.h - 6)
    if (marks.some((m) => Math.hypot(m.sx - x, m.sy - y) < 11) || dist(g, x, y) < 10.5 || (pond && Math.hypot((x - lx) / 1.3, (y - ly) / 0.88) < lr * 1.12) || spots.slice(1, 4).some((s) => Math.hypot(s.x - x, s.y - y) < (id === 'gb' ? 14 : 0))) continue
    if (usa && feat && Math.hypot(x - feat.x, y - feat.y) < 14 * hs) continue
    c++
    const R = 2.2 + r() * 2.4, c1 = pal[Math.floor(r() * 5)], c2 = pal[Math.floor(r() * 5)]
    out.push(treeNode(id, `t${i}`, x, y, R, c1, c2))
  }
  if (feat && !usa) {
    out.push(
      <g key="pagoda" transform={`translate(${feat.x} ${feat.y + 6}) scale(${hk * 0.2})`}>
        <ellipse cx="0" cy="3" rx="30" ry="8" fill="rgba(10,40,40,.35)" />
        {[0, 1, 2, 3, 4].map((i) => {
          const w = 30 - i * 4.4, yb = -i * 14 - 3
          return <g key={i}><rect x={-w * 0.36} y={yb - 8} width={w * 0.72} height="8" fill="#8A3F36" /><path d={`M${-w / 2 - 7} ${yb - 7} Q${-w / 2 + 1} ${yb - 8.5} ${-w * 0.36} ${yb - 11} L${w * 0.36} ${yb - 11} Q${w / 2 - 1} ${yb - 8.5} ${w / 2 + 7} ${yb - 7} Q0 ${yb - 6.5} ${-w / 2 - 7} ${yb - 7}Z`} fill="#34445E" /></g>
        })}
        <path d="M0 -70 V-90" stroke="#34445E" strokeWidth="2" /><circle cx="0" cy="-86" r="2.4" fill="#F0C050" />
      </g>,
    )
  }
  return out
}

const SHORT: Record<string, string> = { 'SLIP +1': 'S+1', 'SLIP +2': 'S+2', 'NO SLIP': 'NS', 'COOL +1': 'C+1', 'NO COOL': 'NC', 'FREE BOOST': 'FB' }

export interface CircuitProps {
  state: HeatState; w: number; h: number; land?: boolean; meId?: string; activeId?: string; nextCorner?: number
  showCars?: boolean; trackId?: TrackId; minimal?: boolean; bare?: boolean
  /** a car driving (or spinning) along the road, played as Web Animations on the car and the camera */
  job?: DriveJob | null
  /** cars drawn somewhere other than the state says while an animation is still to play */
  hold?: Record<string, { dist: number; lane: number }>
  /** the corner line (space) a spin out happens at */
  spinAt?: number
  /** pixels at the foot of the map a note card covers: the follow camera keeps the car above them */
  cover?: number
}

/** What a driving car leaves behind: a tyre-smoke trail, whoosh lines in a slipstream, a cloud of smoke in a spin out. In the car's own frame (the car drives up the page). */
function Trail({ job, usa }: { job: DriveJob; usa: boolean }) {
  const smoke = usa ? '#EAD9F0' : '#FFFFFF'
  const ms = `${job.ms}ms`
  if (job.kind === 'spin') {
    return <g>{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} className="ao-puff" cx={(i % 3 - 1) * 2.2} cy={2 + (i % 2) * 3} r={3.2} fill={smoke} style={{ ['--dl' as string]: `${-i * 0.18}s`, ['--px' as string]: `${(i % 3 - 1) * 3}px`, ['--ox' as string]: `${(i % 3 - 1) * 2.2}px`, ['--oy' as string]: `${2 + (i % 2) * 3}px` } as React.CSSProperties} />)}</g>
  }
  return (
    <g>
      <path className="ao-trail" d="M-1.5 5 L-0.5 22 L0.5 22 L1.5 5Z" fill={smoke} style={{ ['--ms' as string]: ms } as React.CSSProperties} />
      {job.slip && [-4.6, 0, 4.6].map((x, i) => <line key={x} className="ao-whoosh" x1={x} y1={-8} x2={x} y2={-17} stroke="#FFF6E2" strokeWidth=".7" strokeLinecap="round" style={{ ['--dl' as string]: `${-i * 0.18}s` } as React.CSSProperties} />)}
    </g>
  )
}

export function Circuit({ state, w, h, land = false, meId, activeId, nextCorner, showCars = true, trackId, minimal, bare, job, hold, spinAt, cover = 0 }: CircuitProps) {
  const t = trackId ? HEAT_TRACKS[trackId] : trackOf(state)
  const printed = HEAT_TRACKS[t.id]
  const usa = t.id === 'usa'
  const g = useMemo(() => buildGeo(t, land), [t, land])
  const uid = `${t.id}${land ? "l" : "p"}${minimal ? "m" : ""}${showCars ? "c" : ""}${bare ? "b" : ""}`
  const terr = useMemo(() => terrain(g, land, t.id, uid), [g, land, t.id, uid])
  const v = mapView(land)
  const sc = Math.min(w / v.w, h / v.h)
  const W = Math.floor(v.w * sc), H = Math.floor(v.h * sc)
  const N = t.spaces
  const ring = usa ? '#D12A18' : '#2D6A8E', ringHot = usa ? '#FF4A2C' : '#E2412B'

  // Road Conditions and Weather: a small tag under the corner whose sector has an effect
  const race = state.race
  const tag = (i: number): string | null => {
    const kind = race?.road[i] ?? -1
    const wet = (kind === 5 && state.settings.modules.weather) || race?.wsec === i
    const w = wet && race && race.weather >= 0 ? HEAT_WEATHER[race.weather].sector : null
    if (w) return w === 'slip2' ? 'SLIP +2' : w === 'noSlip' ? 'NO SLIP' : w === 'cool1' ? 'COOL +1' : 'NO COOL'
    return kind === 3 ? 'SLIP +1' : kind === 4 ? 'FREE BOOST' : null
  }
  // the tags are drawn after the cars, so a car never hides one
  const tags: ReactNode[] = []
  const corners = t.corners.map((c, i) => {
    const { p, n, out, sx, sy } = markerOf(t, g, v, c.at)
    const hot = nextCorner === i
    const s = minimal ? 0.78 : 1
    if (tag(i)) {
            // small maps: a short code in a type size that stays about 10px on screen
            const px = 3.5 * sc * s
            const small = px < 8.5
            const text = small ? SHORT[tag(i)!] : tag(i)!
            const fs = small ? 10 / (sc * s) : 3.5
            const bw = text.length * fs * 0.86 + fs * 1.2
            tags.push(<g key={i} transform={`translate(${sx} ${sy}) scale(${s})`}><g transform="translate(0 9.2)"><rect x={-bw / 2} y={-fs * 0.8} width={bw} height={fs * 1.6} rx={fs * 0.8} fill="#1D3556" stroke="#FFC866" strokeWidth=".4" /><text y={fs * 0.37} textAnchor="middle" fontFamily={FN} fontWeight={800} fontSize={fs} fill="#FFF6E2">{text}</text></g></g>)
    }
    return (
      <g key={i}>
        <line x1={p.x - n.x * 5.4} y1={p.y - n.y * 5.4} x2={p.x + n.x * 5.4} y2={p.y + n.y * 5.4} stroke={hot ? '#FFF1C0' : '#FFC866'} strokeWidth={hot ? 1.5 : 1.1} strokeDasharray="1.6 1.1" />
        <line x1={p.x + n.x * out * 5.6} y1={p.y + n.y * out * 5.6} x2={sx} y2={sy} stroke="rgba(255,236,190,.7)" strokeWidth=".6" />
        <g transform={`translate(${sx} ${sy}) scale(${s})`}>
          <g className={hot ? 'ao-flash-s' : undefined}>
            {hot && <circle className="ao-ring" r="7.5" fill="none" stroke="#FFE9A8" strokeWidth=".8" />}
            <circle cx=".7" cy=".9" r="6.2" fill="rgba(4,10,24,.5)" />
            <circle r="6" fill="#FFF6E2" stroke="#1D1626" strokeWidth=".8" /><circle r="4.6" fill="none" stroke={hot ? ringHot : ring} strokeWidth="1.5" />
            <text y="2.1" textAnchor="middle" fontFamily={FN} fontWeight={800} fontSize="5.8" fill={c.limit > printed.corners[i].limit ? '#1E7A52' : c.limit < printed.corners[i].limit ? '#B02A1A' : '#1D1626'}>{c.limit}</text>
            {c.overheat && <g transform="translate(4.6 -4.6)"><circle r="2.6" fill="#D12A18" stroke="#FFF6E2" strokeWidth=".5" /><text y="1.4" textAnchor="middle" fontFamily={FN} fontWeight={800} fontSize="3.6" fill="#FFF6E2">+1</text></g>}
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
    lamps.push(<g key={i}><circle cx={x} cy={y} r="3.6" fill={usa ? 'rgba(255,176,90,.22)' : 'rgba(255,236,170,.2)'} /><circle cx={x} cy={y} r="1.1" fill={usa ? '#FFD27A' : '#FFF0B8'} /><circle cx={x} cy={y} r=".5" fill="#FFF8DC" /></g>)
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

  const carRefs = useRef<Record<string, SVGGElement | null>>({})
  const camRef = useRef<HTMLDivElement | null>(null)
  // the drive: one Web Animation for the car and one for the camera, both transform only (nothing re-renders per frame)
  useLayoutEffect(() => {
    const el = job ? carRefs.current[job.pid] : null
    if (!job || !el || typeof el.animate !== 'function') return
    const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const scale = W / v.w
    const anims: Animation[] = []
    if (reduced) {
      anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }))
    } else {
      const f = driveFrames(g.at, N, { ...job, corner: spinAt }, { x: v.x, y: v.y }, scale, { w: W, h: H }, job.kind === 'spin' ? 1.6 : 1.4, cover)
      anims.push(el.animate(f.car, { duration: job.ms, easing: 'linear' }))
      if (job.cam && camRef.current) anims.push(camRef.current.animate(f.cam, { duration: job.ms, easing: 'linear' }))
    }
    return () => { for (const a of anims) a.cancel() }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one animation per job
  }, [job?.key])
  const cars = showCars ? state.seatOrder.map((id) => state.players[id]).filter(Boolean).sort((a, b) => a.dist - b.dist) : []
  const road = usa ? { fill: '#3A4A5E', under: '#2D3B4C', rail: '#DCE4EA', railO: 0.75, line: '#FFC866', edge: 'rgba(255,244,214,.5)' } : { fill: '#BDB4A0', under: '#8E8674', rail: '#7A5A3A', railO: 0.95, line: '#FFFFFF', edge: 'rgba(90,70,50,.55)' }

  const vb = `${v.x} ${v.y} ${v.w} ${v.h}`
  // The painted map (terrain with blurred pools, road, arch) never changes during a race, so it is its own svg that React keeps as is;
  // everything that animates or moves (lamps, corner markers, cars) is a second svg on top, so a frame never repaints the blurs.
  const base = useMemo(() => (
    <svg width={W} height={H} viewBox={vb} style={{ display: 'block', position: 'absolute', left: 0, top: 0 }} aria-hidden>
      <defs>
        <radialGradient id={`gr${uid}`} cx=".4" cy=".3" r="1.05">{usa ? <><stop offset="0" stopColor="#2C6A74" /><stop offset=".6" stopColor="#173F55" /><stop offset="1" stopColor="#0C2236" /></> : <><stop offset="0" stopColor="#9CC8BC" /><stop offset=".55" stopColor="#5E9488" /><stop offset="1" stopColor="#2F6460" /></>}</radialGradient>
        <clipPath id={`cl${uid}`}><rect x={v.x} y={v.y} width={v.w} height={v.h} /></clipPath>
      </defs>
      <g clipPath={`url(#cl${uid})`}>
        <rect x={v.x} y={v.y} width={v.w} height={v.h} fill={`url(#gr${uid})`} />
        {terr}
        {!usa && <rect x={v.x} y={v.y + v.h * 0.55} width={v.w} height={v.h * 0.45} fill="rgba(235,245,250,.2)" />}
        <path d={g.d} fill="none" stroke="rgba(4,10,24,.5)" strokeWidth="14.4" transform="translate(.8 1.5)" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={road.rail} strokeOpacity={road.railO} strokeWidth="14.2" strokeLinejoin="round" strokeDasharray={usa ? '1.4 1.2' : '0.7 2'} strokeLinecap="round" />
        <path d={g.d} fill="none" stroke={road.under} strokeWidth="12.8" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={road.fill} strokeWidth="11" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={road.edge} strokeWidth=".5" strokeLinejoin="round" transform="translate(-4.4 0)" />
        <path d={g.d} fill="none" stroke={road.edge} strokeWidth=".5" strokeLinejoin="round" transform="translate(4.4 0)" />
        <path d={g.d} fill="none" stroke={road.line} strokeWidth=".55" strokeDasharray="2.2 2.2" opacity=".9" />
        {checks}
        {arch}
      </g>
    </svg>
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the base depends only on the track, size and uid; checks, arch and road derive from them
  ), [t, g, terr, W, H, vb, uid])
  return (
    <div style={{ position: 'relative', width: W, height: H, flex: 'none', borderRadius: Math.max(8, W * 0.04), overflow: 'hidden' }} role="img" aria-label={`${t.name} map`}>
      <div ref={camRef} style={{ position: 'absolute', inset: 0, transformOrigin: '0 0' }}>
      {base}
      <svg width={W} height={H} viewBox={vb} style={{ display: 'block', position: 'absolute', left: 0, top: 0 }}>
      <g clipPath={`url(#cl${uid})`}>
        <g className="au-tick">{lamps}</g>
        {corners}
        {cars.map((p) => {
          const at = hold?.[p.id] ?? p
          const q = g.at((spaceOf(t, at.dist) - 0.5 + (at.lane === 0 ? 0.18 : -0.12)) / N)
          const deg = (q.a * 180) / Math.PI + 90
          const driving = job?.pid === p.id
          const lx = driving ? 0 : at.lane === 0 ? -2.3 : 2.3
          const on = activeId === p.id
          return (
            <g key={p.id} ref={(el) => { carRefs.current[p.id] = el }} transform={`translate(${q.x} ${q.y}) rotate(${deg})`}>
              <g transform={`translate(${lx} 0)`}>
                {driving && job && <Trail job={job} usa={usa} />}
                {(on || meId === p.id) && [0, 1, 2].map((i) => <circle key={i} className="ao-puff" cx={(i - 1) * 1.1} cy={5.6} r="1.9" fill={usa ? '#EAD9F0' : '#FFFFFF'} style={{ ['--dl' as string]: `${-i * 0.4}s`, ['--px' as string]: `${(i - 1) * 2}px`, ['--ox' as string]: `${(i - 1) * 1.1}px`, ['--oy' as string]: '5.6px' }} />)}
                <path d="M-1.8 -5 L-3.8 -13 L3.8 -13 L1.8 -5Z" fill="rgba(255,236,170,.2)" />
                {on && <circle className="ao-ring" r="8" fill="rgba(255,220,150,.26)" stroke="#FFF6E2" strokeWidth="1.2" />}
                <g transform={`scale(${minimal ? 0.7 : 0.8})`}><CarShape color={colorOf(p.seatIndex)} number={p.seatIndex + 1} /></g>
              </g>
            </g>
          )
        })}
        {tags}
        {/* the YOU tag is drawn after every car, so a neighbour never covers it */}
        {cars.filter((p) => meId === p.id && job?.pid !== p.id).map((p) => {
          const at = hold?.[p.id] ?? p
          const q = g.at((spaceOf(t, at.dist) - 0.5 + (at.lane === 0 ? 0.18 : -0.12)) / N)
          const deg = (q.a * 180) / Math.PI + 90
          return <g key={`you${p.id}`} transform={`translate(${q.x} ${q.y}) rotate(${deg})`}>              <g transform={`rotate(${-deg}) translate(0 -11)`}><rect x="-3.8" y="-2.1" width="7.6" height="4.2" rx="2.1" fill={usa ? '#3B0F14' : '#12304A'} stroke="#FBE6A2" strokeWidth=".4" /><text y="1.1" textAnchor="middle" fontFamily={FL} fontWeight={800} fontSize="3.2" fill="#FBE6A2" letterSpacing=".3">YOU</text></g></g>
        })}
      </g>
      </svg>
      </div>
    </div>
  )
}
