// Design D, "Cartographer's Map": shared craft. Parchment, leather and brass materials, the inked circuit,
// wax-seal cars and printed playing cards. Pure drawing; nothing here writes to a game.
import { useMemo } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { HeatCard, HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { mod, spaceOf } from '../../../utils/heat/heatTrack'

export const P = {
  parch: '#EBDDB8', parchHi: '#F4EACB', parchLo: '#D3BE8C', parchDeep: '#B89E66',
  ink: '#2C1D11', sepia: '#6A4727', sepiaSoft: '#8C6A43',
  leather: '#2B1810', leatherHi: '#432919', leatherLo: '#1B0F09',
  brass: '#C79A47', brassHi: '#EBCB82', brassLo: '#8A6322',
  wax: '#9B2B22', waxHi: '#C0473A', green: '#3F6E5C', indigo: '#2F4E7C', ochre: '#C58A1E', plum: '#6B3A70',
}
export const F = { title: "'Cinzel', 'Forum', serif", body: "'Forum', 'Cinzel', serif", hand: "'Bodoni Moda', 'Forum', serif" }
export const SEAL = ['#9B2B22', '#2F4E7C', '#3F6E5C', '#C58A1E', '#6B3A70', '#3A3A40']
export const sealColor = (seat: number) => SEAL[mod(seat, SEAL.length)]

const noise = (r: number, g: number, b: number, a: number) =>
  `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} 0 0 0 ${a} 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`

export const parchmentBg: CSSProperties = {
  backgroundColor: P.parch,
  backgroundImage: `${noise(0.36, 0.23, 0.1, 0.34)}, radial-gradient(ellipse at 50% 38%, ${P.parchHi} 0%, ${P.parch} 46%, ${P.parchLo} 82%, ${P.parchDeep} 100%)`,
}
export const leatherBg: CSSProperties = {
  backgroundColor: P.leather,
  backgroundImage: `${noise(0.9, 0.62, 0.38, 0.16)}, linear-gradient(180deg, ${P.leatherHi} 0%, ${P.leather} 30%, ${P.leatherLo} 100%)`,
}

export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

/** The phone: parchment ground with a darkened rim, filling the lab frame. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', color: P.ink, fontFamily: F.body, ...parchmentBg }}>
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: 'inset 0 0 70px rgba(70,40,12,.55), inset 0 0 14px rgba(40,20,5,.5)' }} />
      {children}
    </div>
  )
}

function Rivet({ x, y }: { x: number | 'r'; y: number | 'r' }) {
  const pos: CSSProperties = {}
  if (x === 'r') pos.right = 7; else pos.left = x
  if (y === 'r') pos.bottom = 7; else pos.top = y
  return <span style={{ position: 'absolute', width: 7, height: 7, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${P.brassHi}, ${P.brass} 55%, ${P.brassLo})`, boxShadow: '0 1px 1px rgba(0,0,0,.6)', ...pos }} />
}

/** A brass-edged leather panel with stitching and rivets. */
export function Leather({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ position: 'relative', ...leatherBg, borderTop: `2px solid ${P.brass}`, boxShadow: `0 -3px 0 ${P.brassLo}, 0 -10px 18px rgba(30,15,5,.45)`, ...style }}>
      <div style={{ position: 'absolute', inset: 4, border: '1px dashed rgba(235,203,130,.35)', borderRadius: 6, pointerEvents: 'none' }} />
      <Rivet x={7} y={7} /><Rivet x={7} y="r" /><Rivet x="r" y={7} /><Rivet x="r" y="r" />
      {children}
    </div>
  )
}

export function BrassButton({ children, onClick, disabled, kind = 'brass', style }: { children: ReactNode; onClick?: () => void; disabled?: boolean; kind?: 'brass' | 'wax' | 'ghost'; style?: CSSProperties }) {
  const bg = kind === 'wax' ? `radial-gradient(ellipse at 35% 25%, ${P.waxHi}, ${P.wax} 55%, #5E1812)`
    : kind === 'ghost' ? 'linear-gradient(180deg, rgba(235,203,130,.14), rgba(235,203,130,.04))'
    : `linear-gradient(180deg, ${P.brassHi}, ${P.brass} 48%, ${P.brassLo})`
  const col = kind === 'brass' ? P.leatherLo : kind === 'wax' ? '#F6E7C6' : P.brassHi
  return (
    <button onClick={onClick} disabled={disabled} style={{
      font: `700 13px ${F.title}`, letterSpacing: '.06em', color: col, background: bg, borderRadius: 9, cursor: disabled ? 'default' : 'pointer',
      border: kind === 'ghost' ? `1px solid ${P.brassLo}` : `1px solid ${kind === 'wax' ? '#4A120D' : P.leatherLo}`,
      boxShadow: kind === 'ghost' ? 'none' : `inset 0 1px 0 rgba(255,244,210,.55), 0 2px 0 ${kind === 'wax' ? '#3D0E0A' : '#5C3F12'}, 0 4px 8px rgba(0,0,0,.45)`,
      opacity: disabled ? 0.45 : 1, textShadow: kind === 'brass' ? '0 1px 0 rgba(255,235,180,.5)' : '0 1px 1px rgba(0,0,0,.5)', ...style,
    }}>{children}</button>
  )
}

// ── The seal ────────────────────────────────────────────────────────────────────────────────────────────────────

const sealPath = (r: number, wob = 0.09) => {
  let d = ''
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2
    const rr = r * (1 + wob * Math.sin(a * 7 + 0.6) + 0.03 * Math.sin(a * 3))
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(2)} ${(Math.sin(a) * rr).toFixed(2)}`
  }
  return d + 'Z'
}

/** A wax seal car, drawn inside an <svg> at the origin. */
export function SealSvg({ color, letter, r = 3.4, ring }: { color: string; letter: string; r?: number; ring?: boolean }) {
  return (
    <g>
      {ring && <circle r={r * 1.5} fill="none" stroke={P.brassLo} strokeWidth={0.7} strokeDasharray="1.2 0.9" />}
      <path d={sealPath(r)} fill="rgba(30,15,5,.4)" transform="translate(.5 .8)" />
      <path d={sealPath(r)} fill={color} stroke="rgba(0,0,0,.45)" strokeWidth={0.3} />
      <circle r={r * 0.68} fill="none" stroke="rgba(255,235,200,.45)" strokeWidth={0.35} />
      <ellipse cx={-r * 0.35} cy={-r * 0.4} rx={r * 0.38} ry={r * 0.22} fill="rgba(255,255,255,.28)" transform={`rotate(-30 ${-r * 0.35} ${-r * 0.4})`} />
      <text y={r * 0.34} textAnchor="middle" fontFamily={F.title} fontWeight={700} fontSize={r * 0.95} fill="rgba(255,238,210,.95)" stroke="rgba(0,0,0,.35)" strokeWidth={0.12}>{letter}</text>
    </g>
  )
}
/** The same seal as a plain HTML badge. */
export function Seal({ color, letter, size = 28, ring }: { color: string; letter: string; size?: number; ring?: boolean }) {
  return <svg width={size} height={size} viewBox="-5.4 -5.4 10.8 10.8" style={{ flex: 'none', overflow: 'visible' }}><SealSvg color={color} letter={letter} r={4} ring={ring} /></svg>
}

// ── Track geometry ──────────────────────────────────────────────────────────────────────────────────────────────

type V = [number, number]
export interface Geo { pts: V[]; cum: number[]; total: number; cx: number; cy: number }
export function buildGeo(path: V[]): Geo {
  const n = path.length, pts: V[] = []
  for (let i = 0; i < n; i++) {
    const p0 = path[mod(i - 1, n)], p1 = path[i], p2 = path[(i + 1) % n], p3 = path[(i + 2) % n]
    for (let s = 0; s < 28; s++) {
      const t = s / 28, t2 = t * t, t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  const cum = [0]
  for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const cx = path.reduce((s, p) => s + p[0], 0) / n, cy = path.reduce((s, p) => s + p[1], 0) / n
  return { pts, cum, total: cum[cum.length - 1], cx, cy }
}
export interface At { x: number; y: number; tx: number; ty: number; nx: number; ny: number }
export function pointAt(g: Geo, frac: number): At {
  const L = mod(frac, 1) * g.total
  let lo = 0, hi = g.cum.length - 1
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (g.cum[m] <= L) lo = m; else hi = m }
  const a = g.pts[lo % g.pts.length], b = g.pts[(lo + 1) % g.pts.length]
  const seg = g.cum[lo + 1] - g.cum[lo] || 1, u = (L - g.cum[lo]) / seg
  const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u
  const tx = (b[0] - a[0]) / seg, ty = (b[1] - a[1]) / seg
  let nx = -ty, ny = tx
  if ((x - g.cx) * nx + (y - g.cy) * ny < 0) { nx = -nx; ny = -ny }
  return { x, y, tx, ty, nx, ny }
}
export const fracOfDist = (t: HeatTrack, dist: number) => (spaceOf(t, dist) - 0.5) / t.spaces
const geoCache = new Map<string, Geo>()
export const geoOf = (t: HeatTrack) => { let g = geoCache.get(t.id); if (!g) { g = buildGeo(t.path); geoCache.set(t.id, g) } return g }

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

export interface MapProps {
  state: HeatState
  track: HeatTrack
  focus?: string
  /** a hollow marker where the plan would end */
  ghost?: number
  /** a dashed trail for the car that is moving */
  trail?: { from: number; to: number }
  names?: boolean
}

export function TrackMap({ state, track, focus, ghost, trail, names = true }: MapProps) {
  const g = geoOf(track)
  const N = track.spaces
  const d = useMemo(() => 'M' + g.pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L') + 'Z', [g])
  const deco = useMemo(() => {
    const dist = (x: number, y: number) => { let m = 1e9; for (let i = 0; i < g.pts.length; i += 2) m = Math.min(m, Math.hypot(g.pts[i][0] - x, g.pts[i][1] - y)); return m }
    let best = { x: 50, y: 80, r: 0 }
    for (let x = 20; x <= 80; x += 3) for (let y = 30; y <= 140; y += 3) { const r = dist(x, y); if (r > best.r) best = { x, y, r } }
    const compass = { x: best.x, y: best.y, r: Math.min(12, Math.max(6, best.r - 5)) }
    const rnd = seeded(track.id === 'usa' ? 11 : 29)
    const marks: { x: number; y: number; k: number }[] = []
    for (let i = 0; i < 80 && marks.length < 11; i++) {
      const x = -6 + rnd() * 112, y = 8 + rnd() * 146
      if (dist(x, y) > 12 && Math.hypot(x - compass.x, y - compass.y) > compass.r + 7 && marks.every((m) => Math.hypot(m.x - x, m.y - y) > 12)) marks.push({ x, y, k: rnd() < 0.5 ? 0 : 1 })
    }
    return { compass, marks }
  }, [g, track.id])

  const ticks = useMemo(() => Array.from({ length: N }, (_, i) => pointAt(g, (i + 1) / N)), [g, N])
  const fin = pointAt(g, 0)
  const cars = Object.values(state.players).sort((a, b) => a.dist - b.dist || b.lane - a.lane)
  const trailD = trail ? (() => {
    const lo = Math.min(trail.from, trail.to), hi = Math.max(trail.from, trail.to)
    const s: string[] = []
    for (let k = lo; k <= hi; k++) { const a = pointAt(g, fracOfDist(track, k)); s.push(`${s.length ? 'L' : 'M'}${a.x.toFixed(2)} ${a.y.toFixed(2)}`) }
    return s.join('')
  })() : ''
  const c = deco.compass

  return (
    <svg viewBox="-12 0 124 160" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <filter id="dd-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4" result="t" /><feDisplacementMap in="SourceGraphic" in2="t" scale="1.1" /></filter>
        <filter id="dd-soft"><feGaussianBlur stdDeviation=".6" /></filter>
      </defs>
      <rect x={-10} y={2} width={120} height={156} rx={1.5} fill="none" stroke={P.ink} strokeWidth={0.7} opacity={0.75} filter="url(#dd-rough)" />
      <rect x={-8.6} y={3.4} width={117.2} height={153.2} rx={1} fill="none" stroke={P.sepia} strokeWidth={0.25} opacity={0.7} />
      <g opacity={0.55} stroke={P.sepia} fill="none" strokeWidth={0.4} strokeLinecap="round">
        {deco.marks.map((m, i) => m.k === 0
          ? <g key={i} transform={`translate(${m.x} ${m.y})`}><path d="M-4 2.5L0-3.5L4 2.5M-1.6-.6L0 1L1.4-.9M1 2.5L4-1.8L7 2.5" /><path d="M-3 1.5l1 .4M0 0l.8 1.6M4-.5l1.2.6" opacity={0.6} /></g>
          : <g key={i} transform={`translate(${m.x} ${m.y})`}><circle cx={0} cy={-1.4} r={2} /><circle cx={2.4} cy={-0.6} r={1.5} /><path d="M0 .6V3.2M2.4 .9V3" /></g>)}
      </g>
      <path d={d} fill="none" stroke="rgba(60,35,10,.3)" strokeWidth={10.4} filter="url(#dd-soft)" transform="translate(.6 1)" />
      <path d={d} fill="none" stroke={P.ink} strokeWidth={8.6} strokeLinejoin="round" filter="url(#dd-rough)" />
      <path d={d} fill="none" stroke={P.parchHi} strokeWidth={7} strokeLinejoin="round" />
      <path d={d} fill="none" stroke={P.sepiaSoft} strokeWidth={0.3} strokeDasharray="1.6 1.4" opacity={0.8} />
      {ticks.map((a, i) => (
        <line key={i} x1={a.x - a.nx * 3.5} y1={a.y - a.ny * 3.5} x2={a.x + a.nx * 3.5} y2={a.y + a.ny * 3.5} stroke={P.ink} strokeWidth={i % 10 === 9 ? 0.5 : 0.22} opacity={i % 10 === 9 ? 0.7 : 0.4} />
      ))}
      {track.corners.map((cn, i) => {
        const a = pointAt(g, (cn.at - 1) / N)
        const w = cn.name.length * 1.78 + 9
        // the banner sits outside the loop; if the margin is too narrow it goes inside
        let sg = 1
        { const ox = a.x + a.nx * 9.5; const goesLeft = a.nx < 0; const fits = goesLeft ? ox - w + 3 >= -9 : ox - 3 + w <= 109; if (!fits) sg = -1 }
        const bx = a.x + a.nx * 9.5 * sg, by = a.y + a.ny * 9.5 * sg
        const left = a.nx * sg < 0
        const rx = Math.min(109 - w, Math.max(-9, left ? bx - w + 3 : bx - 3))
        return (
          <g key={i}>
            <line x1={a.x - a.nx * 3.7} y1={a.y - a.ny * 3.7} x2={a.x + a.nx * 3.7} y2={a.y + a.ny * 3.7} stroke={P.wax} strokeWidth={1.3} />
            <line x1={a.x + a.nx * 3.8 * sg} y1={a.y + a.ny * 3.8 * sg} x2={bx} y2={by} stroke={P.ink} strokeWidth={0.3} />
            {names && <>
              <path d={`M${rx} ${by - 2.7}h${w}l-1.8 2.7l1.8 2.7h-${w}l1.8-2.7z`} fill={P.parchHi} stroke={P.ink} strokeWidth={0.4} />
              <text x={left ? rx + (w - 6) / 2 + 1 : rx + 6 + (w - 6) / 2 - 1} y={by + 1.05} textAnchor="middle" fontFamily={F.hand} fontStyle="italic" fontWeight={600} fontSize={3.1} fill={P.ink}>{cn.name}</text>
            </>}
            <circle cx={bx} cy={by} r={3.1} fill={P.wax} stroke={P.ink} strokeWidth={0.4} />
            <circle cx={bx} cy={by} r={2.3} fill="none" stroke="rgba(255,230,190,.6)" strokeWidth={0.25} />
            <text x={bx} y={by + 1.35} textAnchor="middle" fontFamily={F.title} fontWeight={700} fontSize={3.7} fill="#F6E7C6">{cn.limit}</text>
          </g>
        )
      })}
      <g>
        {[0, 1].map((k) => <line key={k} x1={fin.x - fin.nx * 3.5 + fin.tx * (k ? 0.9 : -0.9)} y1={fin.y - fin.ny * 3.5 + fin.ty * (k ? 0.9 : -0.9)} x2={fin.x + fin.nx * 3.5 + fin.tx * (k ? 0.9 : -0.9)} y2={fin.y + fin.ny * 3.5 + fin.ty * (k ? 0.9 : -0.9)} stroke={P.ink} strokeWidth={1.8} strokeDasharray="1.75 1.75" strokeDashoffset={k ? 1.75 : 0} />)}
        <text x={fin.x - fin.nx * 7.2} y={fin.y - fin.ny * 7.2 + 1} textAnchor="middle" fontFamily={F.hand} fontStyle="italic" fontSize={3} fill={P.ink}>Finish</text>
      </g>
      <g transform={`translate(${c.x} ${c.y})`} opacity={0.9}>
        <circle r={c.r} fill="none" stroke={P.ink} strokeWidth={0.4} />
        <circle r={c.r * 0.82} fill="none" stroke={P.sepia} strokeWidth={0.22} strokeDasharray="0.6 0.9" />
        {[0, 90, 180, 270].map((a) => <path key={a} transform={`rotate(${a})`} d={`M0 ${-c.r * 0.96}L${c.r * 0.17} 0L0 ${c.r * 0.17}L${-c.r * 0.17} 0Z`} fill={a === 0 ? P.wax : P.ink} stroke={P.ink} strokeWidth={0.2} />)}
        {[45, 135, 225, 315].map((a) => <path key={a} transform={`rotate(${a})`} d={`M0 ${-c.r * 0.6}L${c.r * 0.09} 0L${-c.r * 0.09} 0Z`} fill={P.sepia} opacity={0.8} />)}
        <circle r={c.r * 0.09} fill={P.brass} stroke={P.ink} strokeWidth={0.2} />
        <text y={-c.r - 1.2} textAnchor="middle" fontFamily={F.title} fontWeight={700} fontSize={3.4} fill={P.ink}>N</text>
      </g>
      {trailD && <path d={trailD} fill="none" stroke={P.wax} strokeWidth={1.1} strokeLinecap="round" strokeDasharray="0.1 2" opacity={0.9} />}
      {ghost !== undefined && (() => { const a = pointAt(g, fracOfDist(track, ghost)); return <g transform={`translate(${a.x} ${a.y})`}><circle r={4.4} fill="rgba(199,154,71,.25)" stroke={P.brassLo} strokeWidth={0.6} strokeDasharray="1.2 .9" /><path d="M-1.6 0h3.2M0-1.6v3.2" stroke={P.brassLo} strokeWidth={0.5} /></g> })()}
      {cars.map((p) => {
        const a = pointAt(g, fracOfDist(track, p.dist))
        const off = p.lane ? 2.2 : -0.6
        const isF = p.id === focus
        return (
          <g key={p.id} transform={`translate(${(a.x + a.nx * off).toFixed(2)} ${(a.y + a.ny * off).toFixed(2)})`}>
            <SealSvg color={sealColor(p.seatIndex)} letter={p.name[0] ?? '?'} r={isF ? 4.1 : 3.3} ring={isF} />
          </g>
        )
      })}
    </svg>
  )
}

// ── Cards ───────────────────────────────────────────────────────────────────────────────────────────────────────

export const cardName = (c: HeatCard) => (c === 'H' ? 'Heat' : c === 'X' ? 'Stress' : c === 'u0' ? 'Idle' : c === 'u5' ? 'Surge' : 'Speed')
const cardNum = (c: HeatCard) => (c === 'u0' ? '0' : c === 'u5' ? '5' : c[1])
const cardCol = (c: HeatCard) => ({ s1: '#7A5B30', s2: P.green, s3: P.indigo, s4: P.wax, u0: '#55555B', u5: '#A87A12', H: '#B3321F', X: P.plum } as Record<string, string>)[c] ?? '#55555B'

/** A printed playing card. Everything inside scales with the card's own width. */
export function PlayCard({ card, selected, dim, onClick }: { card: HeatCard; selected?: boolean; dim?: boolean; onClick?: () => void }) {
  const col = cardCol(card)
  const num = cardNum(card)
  const sym = card !== 'H' && card !== 'X'
  return (
    <div onClick={onClick} style={{
      containerType: 'inline-size', width: '100%', aspectRatio: '5 / 7.2', position: 'relative', borderRadius: '9cqw', cursor: onClick ? 'pointer' : 'default',
      background: 'linear-gradient(160deg, #FBF3DA, #EFE0B4 60%, #E2CF9C)', border: `1px solid ${P.ink}`,
      boxShadow: selected ? `0 0 0 2px ${P.brassHi}, 0 0 14px 2px rgba(235,203,130,.75), 0 8px 10px rgba(0,0,0,.5)` : '0 3px 5px rgba(20,10,3,.5)',
      transform: `translateY(${selected ? -12 : 0}px)`, transition: 'transform .18s, box-shadow .18s', opacity: dim ? 0.5 : 1, filter: dim ? 'saturate(.5)' : undefined,
    }}>
      <div style={{ position: 'absolute', inset: '5cqw', border: `1.5px solid ${col}`, borderRadius: '5cqw' }} />
      <div style={{ position: 'absolute', inset: '8.5cqw', border: `.6px solid ${col}`, borderRadius: '3cqw', opacity: 0.7 }} />
      <svg viewBox="-50 -72 100 144" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <g opacity={0.22} stroke={col} strokeWidth={1.2}>{Array.from({ length: 18 }, (_, i) => <line key={i} x1={0} y1={-6} x2={Math.cos(i * 0.349) * 44} y2={-6 + Math.sin(i * 0.349) * 44} />)}</g>
        <g transform="translate(0 -6)">
          <circle r={27} fill="#FBF3DA" stroke={col} strokeWidth={2} />
          <circle r={23} fill="none" stroke={col} strokeWidth={0.8} strokeDasharray="1.4 2" />
          {card === 'H' && <g fill={col}><path d="M0-19C7-9 14-4 12 6C11 14 4 19 0 19C-6 19-12 13-11 5C-10-1-5-3-4-11C-1-8 0-12 0-19Z" /><path d="M0-4C4 1 7 4 5 9C4 12 1 13 0 13C-3 13-5 10-4 6C-3 3 0 2 0-4Z" fill="#F6C84A" /></g>}
          {card === 'X' && <g fill="none" stroke={col} strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round"><path d="M5-21L-9 3H2L-5 21" /><path d="M-15-12L-9-6M14 8L9 3" strokeWidth={2.2} /></g>}
          {sym && <text y={13} textAnchor="middle" fontFamily={F.title} fontWeight={700} fontSize={36} fill={col}>{num}</text>}
        </g>
        {sym && [1, -1].map((s) => (
          <g key={s} transform={`scale(${s}) translate(-33 -55)`}>
            <text textAnchor="middle" fontFamily={F.title} fontWeight={700} fontSize={19} fill={col}>{num}</text>
            <path d="M-4 5.5l4-3.6l4 3.6l-4 3.6z" fill={col} />
          </g>
        ))}
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: '9cqw', textAlign: 'center', font: `italic 600 15cqw ${F.hand}`, color: col }}>{cardName(card)}</div>
    </div>
  )
}

/** Heat in the engine: flame lamps. */
export function HeatLamps({ n, of = 6, size = 14 }: { n: number; of?: number; size?: number }) {
  return (
    <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
      {Array.from({ length: Math.max(of, n) }, (_, i) => {
        const on = i < n
        return (
          <svg key={i} width={size} height={size * 1.25} viewBox="-8 -11 16 20" style={{ overflow: 'visible' }}>
            <path d="M0-10C4-4 8-1 7 4C6 8 3 9 0 9C-4 9-7 7-7 3C-7-1-3-3-2-7C-1-5 0-7 0-10Z" fill={on ? '#E0561F' : 'rgba(255,235,190,.08)'} stroke={on ? '#FFC24A' : P.brassLo} strokeWidth={1} />
            {on && <path d="M0-2C2 1 4 2 3 5C2 7 1 7 0 7C-2 7-3 6-3 4C-3 2-1 1 0-2Z" fill="#FFD36A" />}
          </svg>
        )
      })}
    </div>
  )
}
