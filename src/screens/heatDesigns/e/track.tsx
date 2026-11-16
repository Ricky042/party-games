// Design E: the circuit as a gilded road through a dark vellum page, drawn from the track path and spaces.
import { useMemo } from 'react'
import type { HeatTrack } from '../../../types/heatData'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { C, F, SEAL, sealInk } from './kit'

type P = [number, number]
interface Line { pts: P[]; cum: number[]; len: number }

function closedSpline(ctrl: P[], per = 24): P[] {
  const n = ctrl.length
  const out: P[] = []
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n]
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)) as P)
    }
  }
  return out
}
const cache = new Map<string, Line>()
function lineOf(t: HeatTrack): Line {
  const hit = cache.get(t.id)
  if (hit) return hit
  const pts = closedSpline(t.path)
  const cum = [0]
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length]
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  const l = { pts, cum, len: cum[cum.length - 1] }
  cache.set(t.id, l)
  return l
}
/** Point and unit tangent at fraction f (0..1) round the lap. */
function at(l: Line, f: number): { x: number; y: number; tx: number; ty: number } {
  const d = (((f % 1) + 1) % 1) * l.len
  let lo = 0, hi = l.cum.length - 1
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (l.cum[m] <= d) lo = m; else hi = m }
  const a = l.pts[lo % l.pts.length], b = l.pts[(lo + 1) % l.pts.length]
  const seg = l.cum[lo + 1] - l.cum[lo] || 1
  const u = (d - l.cum[lo]) / seg
  const tx = (b[0] - a[0]) / seg, ty = (b[1] - a[1]) / seg
  return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, tx, ty }
}
const frac = (t: HeatTrack, space: number) => (space - 0.5) / t.spaces

export interface TrackCar { id: string; name: string; dist: number; lane: number; seat: number; me?: boolean; active?: boolean }

/** A stretch of the road drawn bright: from one dist to another (the move this turn). */
function stretch(t: HeatTrack, l: Line, from: number, to: number): string {
  if (to <= from) return ''
  let d = ''
  const steps = Math.max(2, Math.min(80, Math.round(to - from) * 3))
  for (let i = 0; i <= steps; i++) {
    const f = (from + (to - from) * (i / steps) - 0.5) / t.spaces
    const p = at(l, f)
    d += `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`
  }
  return d
}

export function Circuit({ track, cars, trail, hot, showLimits = true, pulse }: { track: HeatTrack; cars: TrackCar[]; trail?: { from: number; to: number }; hot?: number; showLimits?: boolean; pulse?: boolean }) {
  const l = useMemo(() => lineOf(track), [track])
  const road = useMemo(() => l.pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('') + 'Z', [l])
  const beads = useMemo(() => Array.from({ length: track.spaces }, (_, i) => at(l, frac(track, i + 1))), [l, track])
  const cx = useMemo(() => l.pts.reduce((s, p) => s + p[0], 0) / l.pts.length, [l])
  const cy = useMemo(() => l.pts.reduce((s, p) => s + p[1], 0) / l.pts.length, [l])
  const corners = track.corners.map((c, i) => {
    const p = at(l, (c.at - 1) / track.spaces)
    const nx = -p.ty, ny = p.tx
    const out = (p.x - cx) * nx + (p.y - cy) * ny >= 0 ? 1 : -1
    return { c, i, p, nx: nx * out, ny: ny * out }
  })
  const fin = at(l, 0)
  const trailD = trail ? stretch(track, l, trail.from, trail.to) : ''
  const placed = cars.map((car) => {
    const sp = spaceOf(track, car.dist)
    const p = at(l, frac(track, sp))
    const off = car.lane === 0 ? -2.3 : 2.3
    return { car, x: p.x + -p.ty * off, y: p.y + p.tx * off }
  })
  // draw the moving car last, then me
  placed.sort((a, b) => Number(!!a.car.active) - Number(!!b.car.active) || Number(!!a.car.me) - Number(!!b.car.me))
  return (
    <svg viewBox="0 0 100 160" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ display: 'block', overflow: 'visible' }} aria-label={`${track.name} circuit`}>
      <defs>
        <filter id="e-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      {/* the infield: a faint illuminated medallion */}
      <circle cx={cx} cy={cy} r="20" fill="none" stroke={C.goldLo} strokeWidth=".4" strokeDasharray="1 2.2" opacity=".6" />
      <circle cx={cx} cy={cy} r="14" fill="none" stroke={C.goldLo} strokeWidth=".35" opacity=".45" />
      {[0, 45, 90, 135].map((a) => <line key={a} x1={cx - 20} y1={cy} x2={cx + 20} y2={cy} stroke={C.goldLo} strokeWidth=".3" opacity=".35" transform={`rotate(${a} ${cx} ${cy})`} />)}
      <path d={road} fill="none" stroke={C.ink} strokeWidth="13.4" strokeLinejoin="round" />
      <path d={road} fill="none" stroke="url(#eg-gold)" strokeWidth="11.2" strokeLinejoin="round" />
      <path d={road} fill="none" stroke="#17100a" strokeWidth="9" strokeLinejoin="round" />
      <path d={road} fill="none" stroke="rgba(255,235,170,.05)" strokeWidth="6" strokeLinejoin="round" />
      {trailD && (
        <g>
          <path d={trailD} fill="none" stroke={C.redHi} strokeWidth="6.4" strokeLinecap="round" opacity=".85" filter="url(#e-glow)" />
          <path d={trailD} fill="none" stroke={C.goldHi} strokeWidth="1.2" strokeLinecap="round" strokeDasharray="1.6 2.4" />
        </g>
      )}
      {beads.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={(i + 1) % 10 === 0 ? 0.85 : 0.5} fill={(i + 1) % 10 === 0 ? C.goldHi : C.goldLo} opacity={(i + 1) % 10 === 0 ? 0.95 : 0.8} />)}
      {/* finish: a chequered band across the road */}
      <g transform={`translate(${fin.x} ${fin.y}) rotate(${(Math.atan2(fin.ty, fin.tx) * 180) / Math.PI})`}>
        {[0, 1, 2, 3].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={-1.6 + c * 1.6} y={-4.4 + r * 2.2} width="1.6" height="2.2" fill={(r + c) % 2 ? C.cream : C.ink} />))}
        <rect x="-1.6" y="-4.4" width="3.2" height="8.8" fill="none" stroke={C.goldHi} strokeWidth=".35" />
      </g>
      {/* corners: a rubric bar across the road and a numeral roundel beyond it */}
      {corners.map(({ c, i, p, nx, ny }) => {
        const hotC = hot === i
        const rx = p.x + nx * 11.2, ry = p.y + ny * 11.2
        return (
          <g key={i}>
            <g transform={`translate(${p.x} ${p.y}) rotate(${(Math.atan2(p.ty, p.tx) * 180) / Math.PI})`}>
              <rect x="-.55" y="-4.8" width="1.1" height="9.6" fill={hotC ? C.goldHi : C.redHi} stroke={C.ink} strokeWidth=".3" />
            </g>
            {showLimits && (
              <g filter={hotC ? 'url(#e-glow)' : undefined}>
                <line x1={p.x + nx * 5} y1={p.y + ny * 5} x2={rx - nx * 3.4} y2={ry - ny * 3.4} stroke={C.goldLo} strokeWidth=".5" />
                <circle cx={rx} cy={ry} r="4.3" fill={hotC ? C.goldHi : C.redDk} stroke={C.gold} strokeWidth=".9" />
                <circle cx={rx} cy={ry} r="3.2" fill="none" stroke={hotC ? C.ink : C.goldLo} strokeWidth=".35" strokeDasharray=".5 .9" />
                <text x={rx} y={ry + 2.1} textAnchor="middle" fontFamily={F.cap} fontWeight="700" fontSize="5.8" fill={hotC ? C.ink : C.goldHi}>{c.limit}</text>
              </g>
            )}
          </g>
        )
      })}
      {/* the cars: wax seals */}
      {placed.map(({ car, x, y }) => {
        const col = SEAL[car.seat % SEAL.length]
        const r = car.active ? 4.6 : car.me ? 4.1 : 3.5
        return (
          <g key={car.id} transform={`translate(${x} ${y})`}>
            {car.active && <circle r={r + 2.6} fill="none" stroke={C.goldHi} strokeWidth=".7" style={{ transformOrigin: 'center', transformBox: 'fill-box', animation: pulse === false ? undefined : 'hEpulse 1.4s ease-in-out infinite' }} />}
            <circle r={r + 0.8} fill={C.ink} />
            <circle r={r} fill={col} stroke={car.me || car.active ? C.goldHi : C.goldLo} strokeWidth={car.me || car.active ? 1.1 : 0.7} />
            <circle r={r - 1.2} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth=".35" />
            <text y={r * 0.36} textAnchor="middle" fontFamily={F.cap} fontWeight="700" fontSize={r * 1.15} fill={sealInk(car.seat % SEAL.length)}>{car.name.slice(0, 1).toUpperCase()}</text>
          </g>
        )
      })}
    </svg>
  )
}

/** A tiny plate of the circuit, for the picker. */
export function MiniCircuit({ track, w = 40 }: { track: HeatTrack; w?: number }) {
  const l = useMemo(() => lineOf(track), [track])
  const d = useMemo(() => l.pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('') + 'Z', [l])
  return (
    <svg viewBox="0 0 100 160" width={w} height={w * 1.6} style={{ display: 'block', flexShrink: 0 }} aria-hidden>
      <path d={d} fill="none" stroke={C.ink} strokeWidth="16" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="url(#eg-gold)" strokeWidth="11" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#17100a" strokeWidth="5.5" strokeLinejoin="round" />
    </svg>
  )
}
