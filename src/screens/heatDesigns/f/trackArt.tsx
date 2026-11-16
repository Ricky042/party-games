// Design F: the circuit as a painted diorama. The track's own path becomes a smooth closed road (dirt shoulder, asphalt,
// dashed line), set in patchwork fields, hedgerows, trees and a lake; the cars are lacquered toys on their spaces.
import { useMemo, type ReactNode } from 'react'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import type { HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { CarShape, P, FD, colorOf, seeded } from './kit'

interface Geo {
  pts: { x: number; y: number }[]
  cum: number[]
  len: number
  d: string
  cx: number
  cy: number
  at: (frac: number) => { x: number; y: number; a: number }
}

const rotate = (p: [number, number], land: boolean): [number, number] => (land ? [p[1], 100 - p[0]] : p)

function buildGeo(t: HeatTrack, land: boolean): Geo {
  const P0 = t.path.map((p) => rotate(p, land))
  const n = P0.length
  const pts: { x: number; y: number }[] = []
  const K = 28
  for (let i = 0; i < n; i++) {
    const p0 = P0[(i + n - 1) % n], p1 = P0[i], p2 = P0[(i + 1) % n], p3 = P0[(i + 2) % n]
    for (let k = 0; k < K; k++) {
      const u = k / K, u2 = u * u, u3 = u2 * u
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3)
      pts.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) })
    }
  }
  const cum = [0]
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length]
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y))
  }
  const len = cum[cum.length - 1]
  const at = (frac: number) => {
    const f = ((frac % 1) + 1) % 1
    const target = f * len
    let lo = 0, hi = cum.length - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= target) lo = m; else hi = m }
    const a = pts[lo], b = pts[(lo + 1) % pts.length]
    const u = (target - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo])
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, a: Math.atan2(b.y - a.y, b.x - a.x) }
  }
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length
  const d = `M${pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}z`
  return { pts, cum, len, d, cx, cy, at }
}

const distToPath = (g: Geo, x: number, y: number) => {
  let m = 1e9
  for (let i = 0; i < g.pts.length; i += 2) m = Math.min(m, Math.hypot(g.pts[i].x - x, g.pts[i].y - y))
  return m
}

export const mapView = (land: boolean) => (land ? { x: 4, y: -6, w: 152, h: 112 } : { x: -6, y: 4, w: 112, h: 152 })

interface Terrain { fields: ReactNode[]; hills: ReactNode[]; trees: ReactNode[]; lake: ReactNode }

function buildTerrain(g: Geo, land: boolean, seed: number): Terrain {
  const v = mapView(land)
  const rnd = seeded(seed)
  const fieldCols = ['#E9C46A', '#B9D277', '#9CCB82', '#D9B25A', '#C5D77F', '#86BF8A', '#E8D48C']
  const fields: ReactNode[] = []
  for (let i = 0; i < 26; i++) {
    const x = v.x + rnd() * v.w, y = v.y + rnd() * v.h
    const w = 22 + rnd() * 30, h = 14 + rnd() * 22, r = (rnd() - 0.5) * 70
    const col = fieldCols[Math.floor(rnd() * fieldCols.length)]
    fields.push(
      <g key={`f${i}`} transform={`translate(${x} ${y}) rotate(${r})`}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={2} fill={col} stroke="#5E9A62" strokeWidth={0.7} />
        {Array.from({ length: Math.floor(h / 3.6) }, (_, k) => <line key={k} x1={-w / 2 + 1} x2={w / 2 - 1} y1={-h / 2 + 2.2 + k * 3.6} y2={-h / 2 + 2.2 + k * 3.6} stroke="#fff" strokeOpacity={0.2} strokeWidth={0.8} />)}
      </g>,
    )
  }
  const hills: ReactNode[] = []
  for (let i = 0; i < 7; i++) {
    const x = v.x + rnd() * v.w, y = v.y + rnd() * v.h, rx = 14 + rnd() * 16, ry = rx * 0.55
    if (distToPath(g, x, y) < 12) continue
    hills.push(
      <g key={`h${i}`}>
        <ellipse cx={x + 2} cy={y + 3} rx={rx} ry={ry} fill="rgba(46,30,70,.18)" />
        <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#6FB083" />
        <ellipse cx={x - rx * 0.12} cy={y - ry * 0.18} rx={rx * 0.82} ry={ry * 0.7} fill="#9AD08F" />
        <ellipse cx={x - rx * 0.2} cy={y - ry * 0.3} rx={rx * 0.4} ry={ry * 0.3} fill="#C5E5A4" opacity={0.7} />
      </g>,
    )
  }
  // the lake sits where the circuit leaves the most room
  let best = { x: g.cx, y: g.cy, d: 0 }
  for (let gx = v.x + 10; gx < v.x + v.w - 10; gx += 3) for (let gy = v.y + 10; gy < v.y + v.h - 10; gy += 3) {
    const d = distToPath(g, gx, gy)
    if (d > best.d) best = { x: gx, y: gy, d }
  }
  const lr = Math.min(18, Math.max(5, best.d - 9))
  const lake = (
    <g>
      <ellipse cx={best.x} cy={best.y} rx={lr * 1.25 + 1.4} ry={lr * 0.85 + 1.4} fill="#F7F1E3" />
      <ellipse cx={best.x} cy={best.y} rx={lr * 1.25} ry={lr * 0.85} fill="#6FB8DE" />
      <ellipse cx={best.x - lr * 0.2} cy={best.y - lr * 0.2} rx={lr * 0.8} ry={lr * 0.4} fill="#93CDEA" />
      <path d={`M${best.x - lr * 0.7} ${best.y + lr * 0.1}q${lr * 0.4} -${lr * 0.2} ${lr * 0.9} 0`} stroke="#FFF3C8" strokeWidth={0.9} fill="none" strokeLinecap="round" />
    </g>
  )
  const trees: ReactNode[] = []
  for (let i = 0; i < 70 && trees.length < 34; i++) {
    const x = v.x + 3 + rnd() * (v.w - 6), y = v.y + 3 + rnd() * (v.h - 6)
    if (distToPath(g, x, y) < 10 || Math.hypot((x - best.x) / (lr * 1.4), (y - best.y) / (lr * 1.0)) < 1.2) continue
    const s = 0.8 + rnd() * 0.6
    trees.push(
      <g key={`t${i}`} transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={1.6} cy={1.4} rx={3.6} ry={1.4} fill="rgba(46,30,70,.25)" />
        <circle cx={0} cy={-2.2} r={3.3} fill="#3E7A62" />
        <circle cx={0.9} cy={-3} r={2.2} fill="#6FB088" />
      </g>,
    )
  }
  return { fields, hills, trees, lake }
}

export interface TrackMapProps {
  state: HeatState
  /** the box this may fill, in pixels */
  w: number
  h: number
  land?: boolean
  meId?: string
  activeId?: string
  /** corner index to mark as "next" */
  nextCorner?: number
  showCars?: boolean
  trackId?: 'usa' | 'gb'
  minimal?: boolean
}

export function TrackMap({ state, w, h, land = false, meId, activeId, nextCorner, showCars = true, trackId, minimal }: TrackMapProps) {
  const t = HEAT_TRACKS[trackId ?? state.settings.track]
  const g = useMemo(() => buildGeo(t, land), [t, land])
  const terr = useMemo(() => buildTerrain(g, land, t.id === 'usa' ? 11 : 23), [g, land, t.id])
  const v = mapView(land)
  const scale = Math.min(w / v.w, h / v.h)
  const W = Math.floor(v.w * scale), H = Math.floor(v.h * scale)
  const N = t.spaces
  const clipId = `clip-${t.id}-${land ? 'l' : 'p'}${minimal ? 'm' : ''}`
  const normal = (a: number) => ({ x: -Math.sin(a), y: Math.cos(a) })

  const ticks = useMemo(() => {
    const out: ReactNode[] = []
    for (let s = 0; s < N; s++) {
      const p = g.at(s / N), n = normal(p.a)
      out.push(<line key={s} x1={p.x - n.x * 4.2} y1={p.y - n.y * 4.2} x2={p.x + n.x * 4.2} y2={p.y + n.y * 4.2} stroke={P.cream} strokeOpacity={0.3} strokeWidth={0.35} />)
    }
    return out
  }, [g, N])

  const corners = t.corners.map((c, i) => {
    const p = g.at((c.at - 1) / N), n = normal(p.a)
    let out = (p.x - g.cx) * n.x + (p.y - g.cy) * n.y >= 0 ? 1 : -1
    const inView = (o: number) => { const x = p.x + n.x * o * 11.5, y = p.y + n.y * o * 11.5; return x > v.x + 6 && x < v.x + v.w - 6 && y > v.y + 6 && y < v.y + v.h - 6 }
    if (!inView(out) && inView(-out)) out = -out
    const sx = p.x + n.x * out * 11.5, sy = p.y + n.y * out * 11.5
    const hot = nextCorner === i
    return (
      <g key={i}>
        <line x1={p.x - n.x * 5.8} y1={p.y - n.y * 5.8} x2={p.x + n.x * 5.8} y2={p.y + n.y * 5.8} stroke={hot ? P.gold : P.red} strokeWidth={1.1} strokeDasharray="1.6 1.2" />
        {!minimal && <line x1={p.x + n.x * out * 6} y1={p.y + n.y * out * 6} x2={sx} y2={sy} stroke={P.woodDark} strokeWidth={0.8} />}
        <g transform={`translate(${sx} ${sy})`}>
          {hot && <circle r={6.6} fill="none" stroke={P.gold} strokeWidth={1}><animate attributeName="r" values="5.4;7.4;5.4" dur="1.6s" repeatCount="indefinite" /></circle>}
          <circle r={minimal ? 3.3 : 4.5} cy={0.8} fill="rgba(46,30,70,.3)" />
          <circle r={minimal ? 3.3 : 4.5} fill={P.cream} stroke={P.red} strokeWidth={minimal ? 0.9 : 1.2} />
          <text y={minimal ? 1.3 : 1.9} textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={minimal ? 3.9 : 5.4} fill={P.ink}>{c.limit}</text>
        </g>
      </g>
    )
  })

  const fin = g.at(0), fn = normal(fin.a)
  const checks: ReactNode[] = []
  for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) {
    const off = (k - 3) * 1.55, along = (r - 0.5) * 1.55
    const cx = fin.x + fn.x * off + Math.cos(fin.a) * along, cy = fin.y + fn.y * off + Math.sin(fin.a) * along
    checks.push(<rect key={`${r}${k}`} x={cx - 0.78} y={cy - 0.78} width={1.56} height={1.56} fill={(r + k) % 2 ? P.ink : P.cream} transform={`rotate(${(fin.a * 180) / Math.PI} ${cx} ${cy})`} />)
  }

  const cars = showCars ? state.seatOrder.map((id) => state.players[id]).filter(Boolean) : []
  // draw the cars of the ones behind first so the leaders sit on top
  const carsSorted = [...cars].sort((a, b) => a.dist - b.dist)

  return (
    <svg width={W} height={H} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} style={{ display: 'block', borderRadius: Math.max(10, W * 0.05), overflow: 'hidden', flex: 'none' }} role="img" aria-label={`${t.name} circuit`}>
      <defs><clipPath id={clipId}><rect x={v.x} y={v.y} width={v.w} height={v.h} /></clipPath></defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x={v.x} y={v.y} width={v.w} height={v.h} fill="#8FC27F" />
        {terr.fields}
        {terr.hills}
        {terr.lake}
        <path d={g.d} fill="none" stroke="rgba(46,30,70,.25)" strokeWidth={14.8} transform="translate(0.8 1.4)" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={P.dirt} strokeWidth={15} strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={P.dirtDeep} strokeWidth={0.5} strokeDasharray="0.6 2" opacity={0.5} />
        <path d={g.d} fill="none" stroke={P.cream} strokeWidth={11.6} strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={P.asphalt} strokeWidth={10.8} strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={P.cream} strokeWidth={0.55} strokeDasharray="2.2 2.2" opacity={0.85} />
        {ticks}
        {terr.trees}
        {checks}
        {corners}
        {carsSorted.map((p) => {
          const lapFrac = (spaceOf(t, p.dist) - 0.5 + (p.lane === 0 ? 0.18 : -0.12)) / N
          const q = g.at(lapFrac)
          const deg = (q.a * 180) / Math.PI + 90
          const lx = p.lane === 0 ? -2.3 : 2.3
          const on = activeId === p.id
          const me = meId === p.id
          return (
            <g key={p.id} transform={`translate(${q.x} ${q.y}) rotate(${deg})`}>
              {on && <circle r={7} fill="none" stroke={P.gold} strokeWidth={1.3}><animate attributeName="r" values="6;8.4;6" dur="1.3s" repeatCount="indefinite" /></circle>}
              {on && <circle r={5.4} fill={P.gold} opacity={0.35} />}
              <g transform={`translate(${lx} 0) scale(${minimal ? 0.82 : 0.95})`}>
                <CarShape color={colorOf(p.seatIndex)} />
              </g>
              {me && <g transform={`rotate(${-deg}) translate(0 -8.8)`}><rect x={-3.6} y={-2.1} width={7.2} height={4.2} rx={2.1} fill={P.ink} /><text y={1.1} textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={3} fill={P.gold}>YOU</text></g>}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
