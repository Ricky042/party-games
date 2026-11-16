// Design G: the circuit as a paper shadowbox. A cream ribbon winds through stacked paper hills; corner limits are pinned flags;
// cars are folded paper models that slide along the ribbon.
import { useMemo, type ReactNode } from 'react'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import type { HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { C, CAR_COLORS, FD, colorOf, deepOf, seeded, useTween } from './kit'

interface Geo { pts: { x: number; y: number }[]; cum: number[]; len: number; d: string; cx: number; cy: number; at: (frac: number) => { x: number; y: number; a: number } }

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
  for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y)) }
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
  return { pts, cum, len, d: `M${pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}z`, cx, cy, at }
}

const near = (g: Geo, x: number, y: number) => { let m = 1e9; for (let i = 0; i < g.pts.length; i += 2) m = Math.min(m, Math.hypot(g.pts[i].x - x, g.pts[i].y - y)); return m }
export const mapView = (land: boolean) => (land ? { x: 4, y: -6, w: 152, h: 112 } : { x: -6, y: 4, w: 112, h: 152 })

const blob = (cx: number, cy: number, r: number, rnd: () => number): string => {
  const n = 9
  const p = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = r * (0.72 + rnd() * 0.5); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.78] as const })
  const mid = (a: readonly [number, number], b: readonly [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  let d = `M${mid(p[n - 1], p[0]).join(' ')}`
  for (let i = 0; i < n; i++) d += ` Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${mid(p[i], p[(i + 1) % n]).map((v) => v.toFixed(1)).join(' ')}`
  return `${d}Z`
}

function terrain(g: Geo, land: boolean, seed: number): ReactNode[] {
  const v = mapView(land)
  const rnd = seeded(seed)
  const out: ReactNode[] = []
  const cols: [string, string][] = [['#BFE8D0', '#8ED3B0'], ['#FFE2B8', '#F6C98C'], ['#D9CFF3', '#B9A6EA'], ['#CFEFE8', '#9ADBC0']]
  for (let i = 0; i < 9; i++) {
    const x = v.x + rnd() * v.w, y = v.y + rnd() * v.h, r = 16 + rnd() * 14
    const [a, b] = cols[i % cols.length]
    out.push(
      <g key={`b${i}`}>
        <path d={blob(x + 1, y + 2, r, seeded(i * 7 + seed))} fill="rgba(31,42,68,.2)" />
        <path d={blob(x, y, r, seeded(i * 7 + seed))} fill={a} />
        <path d={blob(x, y - 1, r * 0.62, seeded(i * 11 + seed))} fill={b} opacity={0.9} />
      </g>,
    )
  }
  // a pond of nested paper rings
  const px = v.x + v.w * (0.2 + rnd() * 0.6), py = v.y + v.h * (0.3 + rnd() * 0.4)
  if (near(g, px, py) > 18) out.push(<g key="pond"><ellipse cx={px + 1} cy={py + 2} rx={10} ry={6.4} fill="rgba(31,42,68,.22)" /><ellipse cx={px} cy={py} rx={10} ry={6.4} fill={C.sky} /><ellipse cx={px} cy={py} rx={7} ry={4.2} fill="#A5DBF7" /><ellipse cx={px} cy={py} rx={3.6} ry={2.1} fill="#D6F0FC" /></g>)
  for (let i = 0; i < 26; i++) {
    const x = v.x + 4 + rnd() * (v.w - 8), y = v.y + 5 + rnd() * (v.h - 9)
    if (near(g, x, y) < 10 || Math.hypot(x - px, y - py) < 12) continue
    const s = 0.8 + rnd() * 0.7, c = [C.green, C.mintDeep, C.teal, '#6CCB8A'][i % 4]
    out.push(
      <g key={`t${i}`} transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={1.1} cy={1.6} rx={2.6} ry={1} fill="rgba(31,42,68,.25)" />
        <rect x={-0.5} y={-0.4} width={1} height={2} fill="#9A6A4A" />
        <polygon points="0,-8 -3.6,-0.6 3.6,-0.6" fill={c} /><polygon points="0,-8 0,-0.6 3.6,-0.6" fill="rgba(0,0,0,.16)" />
        <polygon points="0,-10.4 -2.6,-4.4 2.6,-4.4" fill={c} /><polygon points="0,-10.4 0,-4.4 2.6,-4.4" fill="rgba(0,0,0,.16)" />
      </g>,
    )
  }
  return out
}

export interface CircuitProps {
  state: HeatState; w: number; h: number; land?: boolean; meId?: string; activeId?: string; nextCorner?: number
  trackId?: 'usa' | 'gb'; minimal?: boolean; showCars?: boolean
  /** Plan: a dashed paper ghost of your car where this speed would take it */
  ghostDist?: number
  /** Resolve: the active car slides from here to its place and leaves a trail */
  moveFrom?: number
  flashCorners?: number[]
}

export function Circuit({ state, w, h, land = false, meId, activeId, nextCorner, trackId, minimal, showCars = true, ghostDist, moveFrom, flashCorners = [] }: CircuitProps) {
  const t = HEAT_TRACKS[trackId ?? state.settings.track]
  const g = useMemo(() => buildGeo(t, land), [t, land])
  const terr = useMemo(() => terrain(g, land, t.id === 'usa' ? 5 : 19), [g, land, t.id])
  const v = mapView(land)
  const scale = Math.min(w / v.w, h / v.h)
  const W = Math.floor(v.w * scale), H = Math.floor(v.h * scale)
  const N = t.spaces
  const normal = (a: number) => ({ x: -Math.sin(a), y: Math.cos(a) })
  const RW = minimal ? 11 : 12.5
  const frac = (d: number, lane = 0) => (((d - 1) % N) + N) % N / N + (0.5 + (lane === 0 ? 0.18 : -0.12)) / N

  const ticks = useMemo(() => Array.from({ length: N }, (_, s) => { const p = g.at(s / N), n = normal(p.a); return <line key={s} x1={p.x - n.x * (RW / 2 - 0.4)} y1={p.y - n.y * (RW / 2 - 0.4)} x2={p.x - n.x * (RW / 2 - 1.8)} y2={p.y - n.y * (RW / 2 - 1.8)} stroke={C.edge} strokeWidth={0.4} /> }), [g, N, RW])

  const cornerEls = t.corners.map((c, i) => {
    const p = g.at((c.at - 1) / N), n = normal(p.a)
    let out = (p.x - g.cx) * n.x + (p.y - g.cy) * n.y >= 0 ? 1 : -1
    const inView = (o: number) => { const x = p.x + n.x * o * 13, y = p.y + n.y * o * 13; return x > v.x + 6 && x < v.x + v.w - 6 && y > v.y + 6 && y < v.y + v.h - 6 }
    if (!inView(out) && inView(-out)) out = -out
    const sx = p.x + n.x * out * 13, sy = p.y + n.y * out * 13
    const hot = nextCorner === i, fl = flashCorners.includes(i)
    return (
      <g key={i}>
        <line x1={p.x - n.x * RW * 0.5} y1={p.y - n.y * RW * 0.5} x2={p.x + n.x * RW * 0.5} y2={p.y + n.y * RW * 0.5} stroke={hot || fl ? C.marigold : C.coral} strokeWidth={1.3} strokeDasharray="1.7 1.1" />
        {!minimal && <line x1={p.x + n.x * out * (RW / 2)} y1={p.y + n.y * out * (RW / 2)} x2={sx} y2={sy} stroke={C.ink} strokeWidth={0.5} opacity={0.55} />}
        <g transform={`translate(${sx} ${sy})`}>
          {(hot || fl) && <circle r={6.6} fill={C.marigold} opacity={0.5} style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: fl ? 'g-flash .5s ease-in-out 4' : 'g-ring 1.6s ease-out infinite' }} />}
          <g style={{ transformOrigin: '0 3px', animation: !minimal ? 'g-flag 3.4s ease-in-out infinite' : undefined, animationDelay: `${i * 0.4}s` }}>
            <circle r={minimal ? 3.5 : 4.9} cx={0.7} cy={1.3} fill="rgba(31,42,68,.3)" />
            <circle r={minimal ? 3.5 : 4.9} fill={C.cream} stroke={C.coral} strokeWidth={minimal ? 1 : 1.4} />
            <circle r={minimal ? 3.5 : 4.9} fill="none" stroke={C.coral} strokeWidth={0.4} strokeDasharray="1 1" transform="scale(.7)" />
            <text y={minimal ? 1.4 : 2} textAnchor="middle" fontFamily={FD} fontWeight={900} fontSize={minimal ? 4.2 : 5.8} fill={C.ink} style={{ fontVariationSettings: "'CASL' 1" }}>{c.limit}</text>
          </g>
        </g>
      </g>
    )
  })

  const fin = g.at(0), fn = normal(fin.a)
  const checks: ReactNode[] = []
  for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) {
    const off = (k - 3.5) * (RW / 8), along = (r - 0.5) * (RW / 8)
    const cx = fin.x + fn.x * off + Math.cos(fin.a) * along, cy = fin.y + fn.y * off + Math.sin(fin.a) * along
    checks.push(<rect key={`${r}${k}`} x={cx - RW / 16} y={cy - RW / 16} width={RW / 8} height={RW / 8} fill={(r + k) % 2 ? C.ink : C.cream} transform={`rotate(${(fin.a * 180) / Math.PI} ${cx} ${cy})`} />)
  }

  const activeP = activeId ? state.players[activeId] : undefined
  const activeDist = useTween(activeP?.dist ?? 0, moveFrom ?? activeP?.dist ?? 0, 1500)
  const ghost = useTween(ghostDist ?? 0, ghostDist ?? 0, 600)
  const cars = showCars ? state.seatOrder.map((id) => state.players[id]).filter(Boolean) : []
  const sorted = [...cars].sort((a, b) => a.dist - b.dist)

  const carAt = (dist: number, lane: number) => { const q = g.at(frac(dist, lane)); return { q, deg: (q.a * 180) / Math.PI + 90, lx: lane === 0 ? -2.4 : 2.4 } }
  const trail = (() => {
    if (moveFrom === undefined || !activeP) return null
    const a = moveFrom, b = Math.max(a + 0.01, activeDist)
    const pts: string[] = []
    for (let s = 0; s <= 24; s++) { const q = g.at(frac(a + ((b - a) * s) / 24, activeP.lane)); pts.push(`${q.x.toFixed(2)} ${q.y.toFixed(2)}`) }
    return <path d={`M${pts.join('L')}`} fill="none" stroke={C.marigold} strokeWidth={2} strokeLinecap="round" strokeDasharray="0.1 3" opacity={0.95} />
  })()

  const me = meId ? state.players[meId] : undefined
  return (
    <svg width={W} height={H} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} style={{ display: 'block', borderRadius: Math.max(10, W * 0.05), overflow: 'hidden', flex: 'none' }} role="img" aria-label={`${t.name} circuit`}>
      <defs><clipPath id={`gclip-${t.id}-${land ? 'l' : 'p'}${minimal ? 'm' : ''}`}><rect x={v.x} y={v.y} width={v.w} height={v.h} /></clipPath></defs>
      <g clipPath={`url(#gclip-${t.id}-${land ? 'l' : 'p'}${minimal ? 'm' : ''})`}>
        <rect x={v.x} y={v.y} width={v.w} height={v.h} fill="#EFF8E4" />
        {terr}
        <path d={g.d} fill="none" stroke="rgba(31,42,68,.3)" strokeWidth={RW + 1} transform="translate(0.9 1.7)" strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={C.edge} strokeWidth={RW + 0.8} strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={C.cream} strokeWidth={RW - 0.6} strokeLinejoin="round" />
        <path d={g.d} fill="none" stroke={C.lilac} strokeWidth={0.4} strokeDasharray="1.4 1" transform="translate(0 0)" opacity={0.0} />
        <path d={g.d} fill="none" stroke={C.coral} strokeWidth={0.5} strokeDasharray="2.2 1.8" strokeLinecap="round" opacity={0.85} />
        {ticks}
        {checks}
        {cornerEls}
        {trail}
        {ghostDist !== undefined && me && (() => { const { q, deg, lx } = carAt(ghost, me.lane); return (
          <g transform={`translate(${q.x} ${q.y}) rotate(${deg})`}>
            <g transform={`translate(${lx} 0) scale(.34)`}>
              <rect x={-9} y={-16} width={18} height={32} rx={6} fill="none" stroke={C.ink} strokeWidth={1.8} strokeDasharray="3 2.5" opacity={0.8} />
              <path d="M0 -12 L-4 -4 L4 -4Z" fill={C.ink} opacity={0.5} />
            </g>
          </g>
        ) })()}
        {sorted.map((p) => {
          const d = p.id === activeId ? activeDist : p.dist
          const { q, deg, lx } = carAt(d, p.lane)
          const on = activeId === p.id
          const you = meId === p.id
          const lit = colorOf(p.seatIndex), deep = deepOf(p.seatIndex)
          return (
            <g key={p.id} transform={`translate(${q.x} ${q.y}) rotate(${deg})`}>
              {on && <circle r={8} fill="none" stroke={C.marigold} strokeWidth={1.2} style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: 'g-ring 1.3s ease-out infinite' }} />}
              {on && <circle r={6} fill={C.marigold} opacity={0.35} />}
              <g transform={`translate(${lx} 0) scale(${minimal ? 0.3 : 0.34})`}>
                <ellipse cx={1.6} cy={2.5} rx={8} ry={14} fill="rgba(31,42,68,.35)" />
                <g fill={C.ink}><rect x={-9.4} y={-9.5} width={3.4} height={6} rx={1} /><rect x={6} y={-9.5} width={3.4} height={6} rx={1} /><rect x={-9.4} y={6.5} width={3.4} height={6.4} rx={1} /><rect x={6} y={6.5} width={3.4} height={6.4} rx={1} /></g>
                <polygon points="-8,-11 8,-11 7,-8.6 -7,-8.6" fill={C.cream} stroke={deep} strokeWidth={0.8} />
                <polygon points="-7.4,11 7.4,11 7.4,14.4 -7.4,14.4" fill={C.cream} stroke={deep} strokeWidth={0.8} />
                <polygon points="0,-15 -3.6,-7 -5,3 -4,11 0,10" fill={lit} /><polygon points="0,-15 3.6,-7 5,3 4,11 0,10" fill={deep} />
                <polygon points="0,-15 -3.6,-7 0,-5" fill="rgba(255,255,255,.5)" />
                <polygon points="0,-4 -2.6,3 2.6,3" fill={C.cream} /><circle cy={0.4} r={1.5} fill={C.ink} />
              </g>
              {you && <g transform={`rotate(${-deg}) translate(0 -9.4)`}><path d="M-4.4 -2.2 H4.4 L4.4 1.6 L0 3.4 L-4.4 1.6Z" fill={C.ink} /><text y={0.7} textAnchor="middle" fontFamily={FD} fontWeight={900} fontSize={2.9} fill={C.marigold}>YOU</text></g>}
            </g>
          )
        })}
      </g>
    </svg>
  )
}

export { CAR_COLORS }
