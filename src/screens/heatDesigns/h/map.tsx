// Design H: the circuit drawn at low resolution in a canvas and scaled up with hard pixels, with sprite cars on top.
import { useEffect, useMemo, useRef } from 'react'
import type { HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import { C, PX, TopCar, colorOf } from './kit'

interface Geo { pts: { x: number; y: number }[]; cum: number[]; len: number; cx: number; cy: number; at: (f: number) => { x: number; y: number; a: number } }
const geoCache = new Map<string, Geo>()
export function geoOf(t: HeatTrack, land = false): Geo {
  const key = t.id + (land ? 'L' : 'P')
  const hit = geoCache.get(key)
  if (hit) return hit
  const P0 = land ? t.path.map((p) => [p[1], 100 - p[0]] as [number, number]) : t.path, n = P0.length, K = 28
  const pts: { x: number; y: number }[] = []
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
    const f = ((frac % 1) + 1) % 1, target = f * len
    let lo = 0, hi = cum.length - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= target) lo = m; else hi = m }
    const a = pts[lo], b = pts[(lo + 1) % pts.length]
    const u = (target - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo])
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, a: Math.atan2(b.y - a.y, b.x - a.x) }
  }
  const g = { pts, cum, len, cx: pts.reduce((s, p) => s + p.x, 0) / pts.length, cy: pts.reduce((s, p) => s + p.y, 0) / pts.length, at }
  geoCache.set(key, g)
  return g
}

const VBP = { x: -6, y: 2, w: 112, h: 158 }, VBL = { x: 2, y: -8, w: 160, h: 114 }
export const MAP_ASPECT = VBP.w / VBP.h
export const LAND_ASPECT = VBL.w / VBL.h
const hash = (a: number, b: number) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295 }

type RGB = number[]
const cols: Record<string, RGB> = { g1: [26, 120, 52], g2: [33, 136, 60], g3: [18, 92, 44], dk: [12, 70, 38], road: [58, 54, 86], road2: [68, 63, 100], r: [255, 59, 48], wh: [244, 241, 255], dash: [255, 225, 74], sand: [190, 160, 90], blk: [20, 14, 36] }

export function PixelTrack({ track, w, h, ps = 3, land = false }: { track: HeatTrack; w: number; h: number; ps?: number; land?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const lw = Math.max(20, Math.floor(w / ps)), lh = Math.max(20, Math.floor(h / ps))
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    cv.width = lw; cv.height = lh
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const VB = land ? VBL : VBP
    const g = geoOf(track, land)
    const img = ctx.createImageData(lw, lh)
    const sc = lw / VB.w
    const N = g.pts.length
    const road = 6.3, kerb = 8.2, wide = 11
    for (let py = 0; py < lh; py++) {
      for (let px = 0; px < lw; px++) {
        const x = VB.x + (px + 0.5) / sc, y = VB.y + (py + 0.5) / sc
        let best = 1e9, bi = 0
        for (let i = 0; i < N; i += 2) { const dx = g.pts[i].x - x, dy = g.pts[i].y - y, d = dx * dx + dy * dy; if (d < best) { best = d; bi = i } }
        const d = Math.sqrt(best)
        let c = cols.g1
        if (d < road) {
          c = (bi >> 2) % 2 ? cols.road : cols.road2
          if (d < 0.8 && Math.floor(bi / 5) % 3 === 0) c = cols.dash
          const f = g.cum[bi] / g.len
          if ((f < 0.012 || f > 0.988)) c = (Math.floor(x * sc / 2) + Math.floor(y * sc / 2)) % 2 ? cols.wh : cols.blk
        } else if (d < kerb) c = Math.floor(bi / 3) % 2 ? cols.r : cols.wh
        else if (d < wide) c = cols.sand
        else {
          const r = hash(px, py)
          c = (px + py) % 2 ? cols.g1 : cols.g2
          if (r > 0.93) c = cols.g3
        }
        const o = (py * lw + px) * 4
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    for (let i = 0; i < 30; i++) {
      const px = Math.floor(hash(i, 3) * (lw - 4)) + 1, py = Math.floor(hash(i, 9) * (lh - 4)) + 1
      const x = VB.x + (px + 0.5) / sc, y = VB.y + (py + 0.5) / sc
      let best = 1e9
      for (let k = 0; k < N; k += 3) { const dx = g.pts[k].x - x, dy = g.pts[k].y - y; best = Math.min(best, dx * dx + dy * dy) }
      if (Math.sqrt(best) < 15) continue
      ctx.fillStyle = '#0c5a2a'; ctx.fillRect(px, py, 3, 3); ctx.fillStyle = '#1aa04a'; ctx.fillRect(px, py, 2, 2); ctx.fillStyle = '#4a2a1a'; ctx.fillRect(px + 1, py + 3, 1, 1)
    }
  }, [track, lw, lh, land])
  return <canvas ref={ref} width={lw} height={lh} style={{ width: w, height: h, display: 'block', imageRendering: 'pixelated' }} />
}

const frac = (t: HeatTrack, dist: number) => (dist - 0.5) / t.spaces
const norm = (a: number) => ({ nx: -Math.sin(a), ny: Math.cos(a) })

export function MapView({ state, w, h, meId, activeId, nextCorner, spinId, trackId, bare, land = false }: { state: HeatState; w: number; h: number; meId?: string; activeId?: string; nextCorner?: number; spinId?: string; trackId?: 'usa' | 'gb'; bare?: boolean; land?: boolean }) {
  const t = HEAT_TRACKS[trackId ?? state.settings.track]
  const VB = land ? VBL : VBP
  const g = geoOf(t, land)
  const sx = w / VB.w
  const ps = w > 190 ? 3 : 2
  const P = (x: number, y: number) => ({ x: (x - VB.x) * sx, y: (y - VB.y) * sx })
  const cars = useMemo(() => state.seatOrder.map((id) => state.players[id]), [state])
  const car = Math.max(19, Math.round(sx * 9.6))
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      <PixelTrack track={t} w={w} h={h} ps={ps} land={land} />
      {!bare && (
        <svg width={w} height={h} style={{ position: 'absolute', inset: 0, overflow: 'visible' }} shapeRendering="crispEdges">
          {t.corners.map((c, i) => {
            const q = g.at((c.at - 1) / t.spaces), n = norm(q.a)
            const away = (q.x - g.cx) * n.nx + (q.y - g.cy) * n.ny >= 0 ? 1 : -1
            const p0 = P(q.x + n.nx * 11.5 * away, q.y + n.ny * 11.5 * away), pr = P(q.x + n.nx * 8 * away, q.y + n.ny * 8 * away)
            const pa = P(q.x - n.nx * 6.3, q.y - n.ny * 6.3), pb = P(q.x + n.nx * 6.3, q.y + n.ny * 6.3)
            const hot = nextCorner === i
            const sz = Math.max(18, Math.round(sx * 7.6))
            return (
              <g key={i}>
                <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke={hot ? C.yellow : '#ffffff'} strokeWidth={2} strokeDasharray="3 3" opacity={hot ? 1 : 0.75} className={hot ? 'hx-blink-f' : undefined} />
                <line x1={pr.x} y1={pr.y} x2={p0.x} y2={p0.y} stroke="#0a0314" strokeWidth={2} />
                <g className={hot ? 'hx-flash' : undefined}>
                  <rect x={p0.x - sz / 2 - 2} y={p0.y - sz / 2 - 2} width={sz + 4} height={sz + 4} fill="#0a0314" />
                  <rect x={p0.x - sz / 2} y={p0.y - sz / 2} width={sz} height={sz} fill={hot ? C.yellow : '#f4f1ff'} />
                  <rect x={p0.x - sz / 2 + 2} y={p0.y - sz / 2 + 2} width={sz - 4} height={sz - 4} fill="none" stroke={C.red} strokeWidth={2} />
                  <text x={p0.x} y={p0.y + 3.5} textAnchor="middle" fontFamily={PX} fontSize={c.limit > 9 ? 7 : 8} fill="#0a0314">{c.limit}</text>
                </g>
              </g>
            )
          })}
          {(() => { const q = g.at(0), p = P(q.x, q.y); return <g><rect x={p.x - 20} y={p.y - sx * 10.5} width={40} height={11} fill="#0a0314" /><text x={p.x} y={p.y - sx * 10.5 + 8.5} textAnchor="middle" fontFamily={PX} fontSize={7} fill={C.yellow}>FINISH</text></g> })()}
        </svg>
      )}
      {!bare && cars.map((p) => {
        const q = g.at(frac(t, p.dist)), n = norm(q.a)
        const off = p.lane === 0 ? 1.7 : -1.7
        const pos = P(q.x + n.nx * off, q.y + n.ny * off)
        const rot = Math.round(((q.a * 180) / Math.PI + 90) / 45) * 45
        const you = p.id === meId, act = p.id === activeId, spin = p.id === spinId
        return (
          <div key={p.id} className="hx-drive" style={{ position: 'absolute', left: 0, top: 0, transform: `translate(${pos.x - car * 0.36}px, ${pos.y - car * 0.5}px)`, zIndex: act ? 5 : you ? 4 : 3, width: car * 0.72, height: car }}>
            {act && <span className="hx-ring" style={{ position: 'absolute', left: -car * 0.14, top: car * 0.1, width: car * 1, height: car * 0.8, border: `2px solid ${C.yellow}` }} />}
            <div className={spin ? 'hx-spinc' : act ? 'hx-bob' : undefined}><TopCar color={colorOf(p.seatIndex)} h={car} rot={rot} /></div>
            {(you || act) && <span className={act ? 'hx-blink-f' : undefined} style={{ position: 'absolute', left: '50%', top: -12, transform: 'translateX(-50%)', fontFamily: PX, fontSize: 7, color: act ? C.yellow : C.white, textShadow: '1px 1px 0 #000', whiteSpace: 'nowrap' }}>{act ? '▼' : 'YOU'}</span>}
            {spin && <Boom size={car * 2.2} />}
          </div>
        )
      })}
    </div>
  )
}

/** the pixel explosion of a spin-out: stepped bursts and particles */
export function Boom({ size = 44 }: { size?: number }) {
  const bits = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]
  return (
    <span style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, pointerEvents: 'none', zIndex: 9 }}>
      {([['hx-boom', C.yellow], ['hx-boom2', C.red]] as const).map(([cls, col]) => (
        <span key={col} className={cls} style={{ position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size }}>
          {bits.map(([dx, dy], i) => <i key={i} style={{ position: 'absolute', left: size / 2 - 3 + dx * size * 0.34, top: size / 2 - 3 + dy * size * 0.34, width: i % 2 ? 5 : 7, height: i % 2 ? 5 : 7, background: i % 3 ? col : C.orange, display: 'block', boxShadow: '0 0 4px #ff9a1f' }} />)}
          <i style={{ position: 'absolute', left: size / 2 - 7, top: size / 2 - 7, width: 14, height: 14, background: C.white, display: 'block' }} />
        </span>
      ))}
    </span>
  )
}
