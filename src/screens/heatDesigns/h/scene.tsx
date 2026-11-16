// Design H: the arcade backdrop: banded night sky, stars, a striped sun, mountains and a faux-3D road whose stripes cycle through four frames.
import { memo } from 'react'
import { C } from './kit'

const SKY = ['#07010f', '#10033a', '#1b0a55', '#2d0c6e', '#4a0f84', '#7a1594', '#b01c8f', '#e0287f', '#ff4f6a', '#ff8a3d']
const noise = (i: number) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s) }

export const Backdrop = memo(function Backdrop({ w, h, hz, road = true, rate = 'fast', dim = 0 }: { w: number; h: number; hz: number; road?: boolean; rate?: 'fast' | 'slow'; dim?: number }) {
  const band = Math.ceil(hz / SKY.length)
  const sunR = Math.min(w * 0.2, hz * 0.46)
  const sx = w * 0.5, sy = hz - sunR * 0.55
  const rows: JSX.Element[] = []
  const step = Math.max(3, Math.round(sunR / 14))
  for (let y = -sunR; y < sunR; y += step) {
    const half = Math.floor(Math.sqrt(Math.max(0, sunR * sunR - (y + step / 2) * (y + step / 2))) / step) * step
    const idx = (y + sunR) / step
    if (y > sunR * 0.05 && Math.floor(idx) % 3 === 2) continue
    const t = (y + sunR) / (2 * sunR)
    rows.push(<rect key={y} x={sx - half} y={sy + y} width={half * 2} height={step} fill={t < 0.4 ? '#ffe14a' : t < 0.65 ? '#ffb23a' : t < 0.85 ? '#ff6a4a' : '#ff2e88'} />)
  }
  const stars = Array.from({ length: 34 }, (_, i) => ({ x: Math.floor(noise(i) * (w / 4)) * 4, y: Math.floor(noise(i + 50) * (hz * 0.62) / 4) * 4, o: i % 3 }))
  const colW = 8
  const m1: JSX.Element[] = [], m2: JSX.Element[] = []
  for (let x = 0; x < w + colW; x += colW) {
    const i = x / colW
    const a = hz * (0.14 + 0.1 * Math.sin(i * 0.33 + 1) + 0.07 * Math.sin(i * 0.9) + 0.05 * noise(i))
    const b = hz * (0.07 + 0.06 * Math.sin(i * 0.5 + 3) + 0.04 * noise(i + 9))
    const ha = Math.max(8, Math.round(a / 4) * 4), hb = Math.max(4, Math.round(b / 4) * 4)
    m1.push(<rect key={`a${i}`} x={x} y={hz - ha} width={colW} height={ha} fill="#2a0a5e" />, <rect key={`al${i}`} x={x} y={hz - ha} width={colW} height={3} fill="#6d3fe0" />)
    m2.push(<rect key={`b${i}`} x={x} y={hz - hb} width={colW} height={hb} fill="#12033a" />, <rect key={`bl${i}`} x={x} y={hz - hb} width={colW} height={2} fill="#19e3ff" opacity={0.55} />)
  }
  const n = 14, rh = h - hz
  const ys = Array.from({ length: n + 1 }, (_, i) => hz + rh * Math.pow(i / n, 2.1))
  const hw = (y: number) => w * 0.018 + ((y - hz) / rh) * w * 0.72
  const phases = [0, 1, 2, 3].map((k) => {
    const els: JSX.Element[] = []
    for (let i = 0; i < n; i++) {
      const lit = (((i - k) % 4) + 4) % 4 < 2
      const y0 = ys[i], y1 = ys[i + 1] + 0.5
      const h0 = hw(y0), h1 = hw(y1), r0 = h0 * 1.14, r1 = h1 * 1.14
      els.push(<rect key={`g${i}`} x={0} y={y0} width={w} height={y1 - y0} fill={lit ? '#14a04a' : '#0f7d3a'} />)
      for (const sgn of [-1, 1]) {
        els.push(<polygon key={`r${i}${sgn}`} fill={lit ? C.red : C.white} points={`${X(sgn * r0)},${y0} ${X(sgn * h0)},${y0} ${X(sgn * h1)},${y1} ${X(sgn * r1)},${y1}`} />)
      }
      els.push(<polygon key={`p${i}`} fill={lit ? '#403a6e' : '#332e58'} points={`${X(-h0)},${y0} ${X(h0)},${y0} ${X(h1)},${y1} ${X(-h1)},${y1}`} />)
      if (lit) els.push(<polygon key={`d${i}`} fill={C.yellow} points={`${X(-h0 * 0.035)},${y0} ${X(h0 * 0.035)},${y0} ${X(h1 * 0.035)},${y1} ${X(-h1 * 0.035)},${y1}`} />)
      for (const sgn of [-1, 1]) els.push(<polygon key={`e${i}${sgn}`} fill={C.white} opacity={0.5} points={`${X(sgn * h0 * 0.94)},${y0} ${X(sgn * h0 * 0.9)},${y0} ${X(sgn * h1 * 0.9)},${y1} ${X(sgn * h1 * 0.94)},${y1}`} />)
    }
    return els
  })
  function X(dx: number) { return (w / 2 + dx).toFixed(1) }
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" style={{ position: 'absolute', left: 0, top: 0, display: 'block' }}>
      {SKY.map((c, i) => <rect key={i} x={0} y={i * band} width={w} height={band + 1} fill={c} />)}
      {stars.map((s, i) => <rect key={i} className={s.o === 0 ? 'hx-star' : undefined} x={s.x} y={s.y} width={i % 4 === 0 ? 4 : 2} height={i % 4 === 0 ? 4 : 2} fill={i % 5 === 0 ? C.cyan : C.white} opacity={s.o === 1 ? 0.5 : 0.9} style={{ animationDelay: `${(i % 7) * 0.23}s` }} />)}
      <g>{rows}</g>
      <g>{m1}</g>
      <g>{m2}</g>
      <rect x={0} y={hz - 2} width={w} height={4} fill={C.cyan} opacity={0.8} />
      {road && phases.map((els, k) => <g key={k} className={`hx-ph ${k === 0 ? 'hx-ph0' : ''} ${rate === 'slow' ? 'hx-slow' : ''}`} style={{ animationDelay: `${k * (rate === 'slow' ? 0.35 : 0.11)}s` }}>{els}</g>)}
      {!road && <rect x={0} y={hz} width={w} height={h - hz} fill="#0d0221" />}
      {dim > 0 && <rect x={0} y={0} width={w} height={h} fill="#0d0221" opacity={dim} />}
    </svg>
  )
})
