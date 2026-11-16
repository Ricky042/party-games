// Design B "Night Circuit": shared pieces. Near-black blue, neon cyan track lines, sodium-orange Heat, mono telemetry.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { HeatCard, HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { spaceOf } from '../../../utils/heat/heatTrack'

export const K = {
  bg: '#04060d', deep: '#081022', panel: 'rgba(10,20,44,.72)', edge: 'rgba(86,150,255,.22)',
  cyan: '#36e3ff', blue: '#4f7bff', violet: '#9a7bff', orange: '#ff9420', red: '#ff3a5c', green: '#5cffae', text: '#d6e6ff', dim: '#6f86b3', faint: '#34476e',
}
export const mono = "ui-monospace, 'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace"
export const disp = "Bahnschrift, 'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', system-ui, sans-serif"
const CARS = ['#36e3ff', '#ff4fd0', '#b9ff3c', '#ffd23f', '#9a7bff', '#ff6b5a']
export const carColor = (seat: number) => CARS[((seat % CARS.length) + CARS.length) % CARS.length]
export const glow = (c: string, a = 0.55, r = 10) => `0 0 ${r}px ${c}${Math.round(a * 255).toString(16).padStart(2, '0')}`

/** Size of the element (the lab frame or a real phone) so the design can go compact on short screens. */
export function useBox() {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 390, h: 844 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, ...box, compact: box.h < 720, wide: box.w >= 410 }
}

const CSS = `
@keyframes nc-pulse{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes nc-blink{0%,49%{opacity:1}50%,100%{opacity:.25}}
@keyframes nc-sweep{0%{transform:translateY(-100%)}100%{transform:translateY(100%)}}
.nc-root *{box-sizing:border-box}
.nc-root button{font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.nc-root button:disabled{cursor:default}
.nc-pulse{animation:nc-pulse 1.6s ease-in-out infinite}
.nc-blink{animation:nc-blink 1s steps(1) infinite}
`

/** The page: near-black, deep blue bloom at the top, orange ember at the bottom, scanlines over everything. */
export function Stage({ children, boxRef }: { children: ReactNode; boxRef: React.RefObject<HTMLDivElement> }) {
  return (
    <div ref={boxRef} className="nc-root" style={{
      position: 'absolute', inset: 0, overflow: 'hidden', color: K.text, fontFamily: mono, background: K.bg,
      backgroundImage: `radial-gradient(120% 60% at 50% -8%, rgba(54,110,255,.34), transparent 60%), radial-gradient(90% 40% at 100% 100%, rgba(255,148,32,.14), transparent 70%), radial-gradient(70% 40% at 0% 70%, rgba(54,227,255,.08), transparent 70%)`,
      userSelect: 'none',
    }}>
      <style>{CSS}</style>
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
        paddingTop: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 8px)',
        paddingBottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 10px)', paddingLeft: 12, paddingRight: 12,
      }}>{children}</div>
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 1px, transparent 1px 3px)', mixBlendMode: 'multiply' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: 'inset 0 0 80px rgba(0,0,0,.65)' }} />
    </div>
  )
}

export const Label = ({ children, color = K.dim, style }: { children: ReactNode; color?: string; style?: CSSProperties }) => (
  <div style={{ fontSize: 9, letterSpacing: '.2em', textTransform: 'uppercase', color, fontWeight: 700, ...style }}>{children}</div>
)

export function Panel({ children, style, accent }: { children: ReactNode; style?: CSSProperties; accent?: string }) {
  return (
    <div style={{
      position: 'relative', background: K.panel, border: `1px solid ${accent ? accent + '55' : K.edge}`, borderRadius: 10,
      boxShadow: accent ? `0 0 18px ${accent}22, inset 0 0 18px ${accent}12` : 'inset 0 0 18px rgba(60,110,255,.06)', ...style,
    }}>
      {/* corner brackets */}
      <i style={{ position: 'absolute', top: -1, left: -1, width: 8, height: 8, borderTop: `2px solid ${accent ?? K.blue}`, borderLeft: `2px solid ${accent ?? K.blue}`, borderTopLeftRadius: 10 }} />
      <i style={{ position: 'absolute', bottom: -1, right: -1, width: 8, height: 8, borderBottom: `2px solid ${accent ?? K.blue}`, borderRight: `2px solid ${accent ?? K.blue}`, borderBottomRightRadius: 10 }} />
      {children}
    </div>
  )
}

export function TopBar({ left, right, sub }: { left: string; right: ReactNode; sub?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: '0 0 auto', marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span className="nc-blink" style={{ width: 7, height: 7, borderRadius: 4, background: K.red, boxShadow: glow(K.red, 0.9, 8) }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: disp, fontWeight: 800, fontSize: 15, letterSpacing: '.14em', color: '#fff', textShadow: glow(K.cyan, 0.7, 12), whiteSpace: 'nowrap' }}>{left}</div>
          {sub && <div style={{ fontSize: 8.5, letterSpacing: '.22em', color: K.dim, marginTop: 1, whiteSpace: 'nowrap' }}>{sub}</div>}
        </div>
      </div>
      <div style={{ fontSize: 11, color: K.text, textAlign: 'right', whiteSpace: 'nowrap' }}>{right}</div>
    </div>
  )
}

/** A row of LED segments. `lit` lit from the left (or the bottom when vertical). */
export function Led({ n, lit, color, tint, height = 10, gap = 2, marker, off = 'rgba(80,120,200,.14)' }: {
  n: number; lit: number; color: (i: number) => string; tint?: boolean; height?: number; gap?: number; marker?: number; off?: string
}) {
  void tint
  return (
    <div style={{ position: 'relative', display: 'flex', gap, height, width: '100%' }}>
      {Array.from({ length: n }, (_, i) => {
        const on = i < lit
        const c = color(i)
        return <div key={i} style={{ flex: 1, borderRadius: 1.5, background: on ? c : off, boxShadow: on ? `0 0 6px ${c}aa` : 'none', transition: 'background .15s' }} />
      })}
      {marker !== undefined && marker >= 0 && marker < n && (
        <div style={{ position: 'absolute', top: -3, bottom: -3, left: `calc(${((marker + 1) / n) * 100}% - 1px)`, width: 2, background: K.orange, boxShadow: glow(K.orange, 0.9, 6) }} />
      )}
    </div>
  )
}

/** Big glowing numerals. */
export const Digits = ({ v, size = 28, color = '#fff', style }: { v: ReactNode; size?: number; color?: string; style?: CSSProperties }) => (
  <span style={{ fontFamily: mono, fontWeight: 800, fontSize: size, lineHeight: 1, color, textShadow: glow(color, 0.65, size * 0.5), fontVariantNumeric: 'tabular-nums', letterSpacing: '-.02em', ...style }}>{v}</span>
)

export function NeonButton({ children, color = K.cyan, onClick, disabled, style, solid }: { children: ReactNode; color?: string; onClick?: () => void; disabled?: boolean; style?: CSSProperties; solid?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} style={{
      border: `1.5px solid ${disabled ? K.faint : color}`, borderRadius: 10, padding: '0 12px', color: disabled ? K.faint : solid ? '#02060f' : color,
      background: disabled ? 'rgba(20,34,66,.5)' : solid ? color : `${color}14`, boxShadow: disabled ? 'none' : `${glow(color, solid ? 0.6 : 0.35, solid ? 22 : 12)}, inset 0 0 12px ${color}${solid ? '55' : '1a'}`,
      fontFamily: disp, fontWeight: 800, letterSpacing: '.16em', textTransform: 'uppercase', fontSize: 14, ...style,
    }}>{children}</button>
  )
}

// ---------- track geometry ----------

interface Geom { pts: [number, number][]; cum: number[]; total: number; d: string; cx: number; cy: number }
const cache = new Map<string, Geom>()

export function geom(t: HeatTrack): Geom {
  const hit = cache.get(t.id)
  if (hit) return hit
  const P = t.path, n = P.length, S = 36
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n]
    for (let k = 0; k < S; k++) {
      const u = k / S, u2 = u * u, u3 = u2 * u
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3)
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  const cum = [0]
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length]
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  const total = cum[cum.length - 1]
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('') + 'Z'
  const cx = P.reduce((s, p) => s + p[0], 0) / n, cy = P.reduce((s, p) => s + p[1], 0) / n
  const g = { pts, cum, total, d, cx, cy }
  cache.set(t.id, g)
  return g
}

/** Point, tangent and normal at a fraction (0..1) round the lap, finish line at 0. */
export function at(g: Geom, frac: number) {
  const f = (((frac % 1) + 1) % 1) * g.total
  let lo = 0, hi = g.cum.length - 1
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (g.cum[m] <= f) lo = m; else hi = m }
  const a = g.pts[lo % g.pts.length], b = g.pts[(lo + 1) % g.pts.length]
  const seg = g.cum[hi] - g.cum[lo] || 1, u = (f - g.cum[lo]) / seg
  const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1
  return { x: a[0] + tx * u, y: a[1] + ty * u, tx: tx / tl, ty: ty / tl, nx: -ty / tl, ny: tx / tl }
}

export interface TrackCar { id: string; dist: number; lane: number; color: string; me?: boolean; active?: boolean; label?: string }

/** The circuit as a glowing neon ribbon with corner limits, the finish line, and cars as dots with trails. */
export function TrackSvg({ track, cars, mini, style }: { track: HeatTrack; cars?: TrackCar[]; mini?: boolean; style?: CSSProperties }) {
  const g = geom(track), N = track.spaces
  const frac = (dist: number) => (spaceOf(track, dist) - 0.5) / N
  const road = mini ? 7 : 8.6
  const ticks = mini ? [] : Array.from({ length: N }, (_, i) => at(g, (i + 0.5) / N))
  const gid = `g-${track.id}-${mini ? 'm' : 'f'}`
  const outward = (p: ReturnType<typeof at>) => ((p.x - g.cx) * p.nx + (p.y - g.cy) * p.ny >= 0 ? 1 : -1)
  const fin = at(g, 0)
  return (
    <svg viewBox="-3 -4 106 168" style={{ display: 'block', width: '100%', height: '100%', overflow: 'visible', ...style }} preserveAspectRatio="xMidYMid meet">
      <defs>
        <filter id={gid} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={mini ? 1.4 : 1.8} /></filter>
        <filter id={gid + 'c'} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.3" /></filter>
      </defs>
      <path d={g.d} fill="none" stroke={K.cyan} strokeWidth={road + 1.2} strokeLinejoin="round" opacity=".7" filter={`url(#${gid})`} />
      <path d={g.d} fill="none" stroke={K.cyan} strokeWidth={road + 0.8} strokeLinejoin="round" opacity=".95" />
      <path d={g.d} fill="none" stroke="#050b1c" strokeWidth={road - 0.9} strokeLinejoin="round" />
      <path d={g.d} fill="none" stroke="rgba(120,170,255,.22)" strokeWidth=".35" strokeDasharray="1.2 2" />
      {ticks.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r=".3" fill="rgba(160,200,255,.4)" />)}
      {/* corner lines + limits */}
      {track.corners.map((c, i) => {
        const p = at(g, (c.at - 1) / N), w = road / 2 + 0.5, s = outward(p)
        const lx = p.x + p.nx * s * (w + (mini ? 4.4 : 5.6)), ly = p.y + p.ny * s * (w + (mini ? 4.4 : 5.6))
        return (
          <g key={i}>
            <line x1={p.x - p.nx * w} y1={p.y - p.ny * w} x2={p.x + p.nx * w} y2={p.y + p.ny * w} stroke={K.orange} strokeWidth="1.1" />
            <line x1={p.x - p.nx * w} y1={p.y - p.ny * w} x2={p.x + p.nx * w} y2={p.y + p.ny * w} stroke={K.orange} strokeWidth="2.6" opacity=".5" filter={`url(#${gid}c)`} />
            {!mini && <>
              <circle cx={lx} cy={ly} r="4.1" fill="#150b02" stroke={K.orange} strokeWidth=".7" />
              <text x={lx} y={ly + 1.9} textAnchor="middle" fontSize="5.4" fontWeight="800" fontFamily={mono} fill="#ffc27a">{c.limit}</text>
            </>}
          </g>
        )
      })}
      {/* finish line */}
      {[-2, -1, 0, 1, 2].map((k) => [0, 1].map((r) => {
        const w = road / 5
        const cx = fin.x + fin.nx * k * w + fin.tx * (r - 0.5) * w, cy = fin.y + fin.ny * k * w + fin.ty * (r - 0.5) * w
        return <rect key={`${k}${r}`} x={cx - w / 2} y={cy - w / 2} width={w} height={w} fill={(k + r) % 2 ? '#fff' : '#0a0f1e'} opacity=".95" transform={`rotate(${(Math.atan2(fin.ty, fin.tx) * 180) / Math.PI} ${cx} ${cy})`} />
      }))}
      {/* cars: trails first, then dots */}
      {(cars ?? []).map((c) => {
        const lane = c.lane ? 1 : -1
        const place = (dist: number) => { const p = at(g, frac(dist)); return { x: p.x + p.nx * lane * 1.75, y: p.y + p.ny * lane * 1.75 } }
        return <g key={c.id + 't'}>{[4, 3, 2, 1].map((j) => { const q = place(c.dist - j); return <circle key={j} cx={q.x} cy={q.y} r={1.9 - j * 0.28} fill={c.color} opacity={0.5 - j * 0.1} /> })}</g>
      })}
      {(cars ?? []).map((c) => {
        const lane = c.lane ? 1 : -1, p = at(g, frac(c.dist))
        const x = p.x + p.nx * lane * 1.75, y = p.y + p.ny * lane * 1.75
        return (
          <g key={c.id}>
            <circle cx={x} cy={y} r="5" fill={c.color} opacity=".55" filter={`url(#${gid}c)`} />
            <circle cx={x} cy={y} r="2.4" fill={c.color} />
            <circle cx={x} cy={y} r="1" fill="#fff" />
            {c.me && <circle cx={x} cy={y} r="3.9" fill="none" stroke="#fff" strokeWidth=".6" />}
            {c.active && <circle cx={x} cy={y} r="4.4" fill="none" stroke={c.color} strokeWidth=".9"><animate attributeName="r" values="3.6;8;3.6" dur="1.6s" repeatCount="indefinite" /><animate attributeName="opacity" values="1;0;1" dur="1.6s" repeatCount="indefinite" /></circle>}
            {c.label && (
              <text x={x + (p.x > 55 ? -5.5 : 5.5)} y={y - 3.4} textAnchor={p.x > 55 ? 'end' : 'start'} fontSize="5.2" fontWeight="800" fontFamily={mono} fill="#fff" stroke="#04060d" strokeWidth="1.2" paintOrder="stroke">{c.label}</text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

// ---------- cards ----------

const CARD: Record<HeatCard, { c: string; big: string; tag: string }> = {
  s1: { c: K.cyan, big: '1', tag: 'SPD' }, s2: { c: K.cyan, big: '2', tag: 'SPD' }, s3: { c: K.cyan, big: '3', tag: 'SPD' }, s4: { c: K.cyan, big: '4', tag: 'SPD' },
  u0: { c: K.violet, big: '0', tag: 'UPG' }, u5: { c: K.violet, big: '5', tag: 'UPG' }, H: { c: K.orange, big: '', tag: 'HEAT' }, X: { c: K.red, big: '', tag: 'STRESS' },
}

export function CardB({ kind, selected, dim, onClick, w, h, mini }: { kind: HeatCard; selected?: boolean; dim?: boolean; onClick?: () => void; w: number; h: number; mini?: boolean }) {
  const d = CARD[kind]
  const num = Math.round(h * 0.42)
  return (
    <button onClick={onClick} disabled={!onClick} style={{
      position: 'relative', width: w, height: h, padding: 0, borderRadius: mini ? 5 : 8, overflow: 'hidden', flex: '0 0 auto',
      border: `1.5px solid ${d.c}${selected ? '' : '88'}`, color: d.c,
      background: `linear-gradient(180deg, ${d.c}${selected ? '30' : '16'}, rgba(5,10,24,.92) 70%)`,
      boxShadow: selected ? `${glow(d.c, 0.7, 16)}, inset 0 0 14px ${d.c}44` : `inset 0 0 10px ${d.c}14`,
      transform: selected ? 'translateY(-9px)' : 'none', transition: 'transform .15s, box-shadow .15s', opacity: dim ? 0.35 : 1,
    }}>
      {kind === 'X' && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 6, backgroundImage: `repeating-linear-gradient(135deg, ${K.red} 0 4px, #1a0309 4px 8px)`, opacity: 0.85 }} />}
      {!mini && <div style={{ position: 'absolute', top: kind === 'X' ? 9 : 4, left: 0, right: 0, textAlign: 'center', fontSize: Math.max(7, Math.round(w * 0.14)), letterSpacing: '.12em', fontWeight: 800, opacity: 0.8 }}>{d.tag}</div>}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: mini ? 0 : 6 }}>
        {kind === 'H' ? <Flame s={num * 0.9} /> : kind === 'X' ? <Bolt s={num * 0.8} /> : <Digits v={d.big} size={num} color={d.c} style={{ fontFamily: disp }} />}
      </div>
      {!mini && !['H', 'X'].includes(kind) && (
        <div style={{ position: 'absolute', left: 5, right: 5, bottom: 5, height: 3, borderRadius: 2, background: `linear-gradient(90deg, ${d.c}, ${d.c}22)`, opacity: 0.8 }} />
      )}
    </button>
  )
}

const Flame = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" style={{ filter: `drop-shadow(0 0 5px ${K.orange})` }}>
    <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" fill={K.orange} />
    <path d="M12 12c1 1.6 2.6 2.4 2.6 4a2.6 2.6 0 0 1-5.2 0c0-1.4 1.4-2 2.6-4z" fill="#ffe0a0" />
  </svg>
)
const Bolt = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" style={{ filter: `drop-shadow(0 0 5px ${K.red})` }}>
    <path d="M13.5 2 5 14h6l-1.5 8L19 9.5h-6z" fill={K.red} />
  </svg>
)

export const nameOf = (st: HeatState, id: string) => st.players[id]?.name ?? '?'
