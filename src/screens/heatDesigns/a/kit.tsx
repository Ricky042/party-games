// Design A, "Grand Prix '66": the shared kit. Cream programme paper, oil black, racing red, Gulf blue; orange only for Heat.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { HeatCard, HeatPlayer, HeatState } from '../../../types/heat'
import type { HeatTrack } from '../../../types/heatData'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { viewH, viewW } from '../../../design/simulate'
import './a.css'

export const C = { paper: '#efe6d0', paper2: '#e2d6b6', paper3: '#d6c8a2', ink: '#15130f', red: '#c8281e', blue: '#3d8fc6', blueDeep: '#1f5c8c', orange: '#f08a1c', cream: '#f8f1de' }
export const F = { disp: "'Barlow Condensed','Arial Narrow',Impact,sans-serif", body: 'Figtree,system-ui,sans-serif' }

/** Six liveries that carry their numbers: body, stripe, race number. */
export const LIV = [
  { bg: '#c8281e', stripe: '#f8f1de', no: 7, name: 'Rosso', dark: true },
  { bg: '#3d8fc6', stripe: '#f8f1de', no: 12, name: 'Gulf', dark: true },
  { bg: '#2e6b49', stripe: '#e3b422', no: 3, name: 'British', dark: true },
  { bg: '#e3b422', stripe: '#15130f', no: 24, name: 'Ochre', dark: false },
  { bg: '#1c1a16', stripe: '#c8281e', no: 9, name: 'Noir', dark: true },
  { bg: '#b6bbbd', stripe: '#1f5c8c', no: 18, name: 'Argent', dark: false },
]
export const livOf = (p: HeatPlayer) => LIV[p.seatIndex % LIV.length]

export function useBox() {
  const ref = useRef<HTMLDivElement>(null)
  const [b, setB] = useState({ w: viewW(), h: viewH() })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const f = () => setB((o) => (o.w === el.clientWidth && o.h === el.clientHeight ? o : { w: el.clientWidth, h: el.clientHeight }))
    f()
    const ro = new ResizeObserver(f)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, b] as const
}

/** The page: paper, grain, safe areas. Children lay out in a column. */
export function Page({ children }: { children: (b: { w: number; h: number; compact: boolean; tight: boolean }) => ReactNode }) {
  const [ref, b] = useBox()
  const compact = b.h < 760
  return (
    <div ref={ref} className="ga-root">
      <div style={{ position: 'relative', zIndex: 2, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', paddingBottom: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))' }}>
        {children({ w: b.w, h: b.h, compact, tight: b.w < 400 })}
      </div>
    </div>
  )
}

export const Chequer = ({ h = 12, style }: { h?: number; style?: CSSProperties }) => (
  <div style={{ height: h, flex: 'none', backgroundImage: `conic-gradient(${C.ink} 25%, ${C.cream} 0 50%, ${C.ink} 0 75%, ${C.cream} 0)`, backgroundSize: `${h}px ${h}px`, ...style }} />
)

/** A car's roundel: livery body, two stripes, the race number on a cream disc. */
export function Roundel({ liv, size = 28, ring = false, dim = false }: { liv: (typeof LIV)[number]; size?: number; ring?: boolean; dim?: boolean }) {
  const id = `rd${liv.no}-${size}`
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ flex: 'none', opacity: dim ? 0.45 : 1, overflow: 'visible' }}>
      <defs><clipPath id={id}><circle cx="20" cy="20" r="18" /></clipPath></defs>
      <circle cx="20" cy="20" r="18" fill={liv.bg} />
      <g clipPath={`url(#${id})`}><rect x="9" y="0" width="4" height="40" fill={liv.stripe} /><rect x="27" y="0" width="4" height="40" fill={liv.stripe} /></g>
      <circle cx="20" cy="20" r="18" fill="none" stroke={C.ink} strokeWidth="2.4" />
      <circle cx="20" cy="20" r="11.5" fill={C.cream} stroke={C.ink} strokeWidth="1.4" />
      <text x="20" y="20.6" textAnchor="middle" dominantBaseline="middle" fontFamily={F.disp} fontStyle="italic" fontWeight="800" fontSize={liv.no > 9 ? 15 : 18} fill={C.ink}>{liv.no}</text>
      {ring && <circle cx="20" cy="20" r="22" fill="none" stroke={C.red} strokeWidth="2.6" />}
    </svg>
  )
}

// ── circuit geometry ───────────────────────────────────────────────────────────────────────────────────
export interface Circuit {
  d: string
  total: number
  at: (f: number) => { x: number; y: number; tx: number; ty: number }
  box: { x: number; y: number; w: number; h: number }
  cx: number
  cy: number
}
const cache = new Map<string, Circuit>()
export function circuit(t: HeatTrack): Circuit {
  const hit = cache.get(t.id)
  if (hit) return hit
  const P = t.path, n = P.length, S = 14
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n]
    for (let s = 0; s < S; s++) {
      const u = s / S, u2 = u * u, u3 = u2 * u
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3)
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  const m = pts.length
  const cum = [0]
  for (let i = 1; i <= m; i++) { const a = pts[i - 1], b = pts[i % m]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const total = cum[m]
  const at = (f: number) => {
    const d = (((f % 1) + 1) % 1) * total
    let lo = 0, hi = m
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid }
    const a = pts[lo], b = pts[(lo + 1) % m]
    const seg = cum[lo + 1] - cum[lo] || 1
    const u = (d - cum[lo]) / seg
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
    return { x: a[0] + dx * u, y: a[1] + dy * u, tx: dx / l, ty: dy / l }
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const pad = 13
  const c: Circuit = {
    d: 'M' + pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L') + 'Z', total, at,
    box: { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 },
    cx: (minX + maxX) / 2, cy: (minY + maxY) / 2,
  }
  cache.set(t.id, c)
  return c
}
/** Where a car stands on the printed map: the middle of its space, the race line (lane 0) ahead and to one side. */
export function carPoint(c: Circuit, t: HeatTrack, dist: number, lane: number) {
  const f = (spaceOf(t, dist) - 0.5) / t.spaces
  const p = c.at(f)
  const side = lane === 0 ? 2.5 : -2.5, along = lane === 0 ? 1.1 : -1.1
  return { x: p.x - p.ty * side + p.tx * along, y: p.y + p.tx * side + p.ty * along, tx: p.tx, ty: p.ty }
}

export interface MapProps {
  state: HeatState
  track: HeatTrack
  me: string
  /** the car being watched (ring and a trail from `trailFrom`) */
  active?: string
  trailFrom?: number
  nextCorner?: number
  /** corners crossed this move, lit up */
  lit?: number[]
  mini?: boolean
}
export function TrackMap({ state, track, me, active, trailFrom, nextCorner, lit = [], mini }: MapProps) {
  const c = circuit(track)
  const N = track.spaces
  const b = c.box
  const ticks: ReactNode[] = []
  if (!mini) {
    for (let k = 0; k < N; k++) {
      const p = c.at(k / N)
      ticks.push(<line key={k} x1={p.x + p.ty * 4.1} y1={p.y - p.tx * 4.1} x2={p.x - p.ty * 4.1} y2={p.y + p.tx * 4.1} stroke={C.ink} strokeWidth={k % 10 === 0 ? 0.55 : 0.28} opacity={k % 10 === 0 ? 0.8 : 0.45} />)
    }
  }
  // finish line: two rows of squares across the road
  const fp = c.at(0)
  const rot = (Math.atan2(fp.ty, fp.tx) * 180) / Math.PI
  const fin: ReactNode[] = []
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const lat = -3.75 + i * 1.5, lon = (r - 0.5) * 1.5
    fin.push(<rect key={`${r}${i}`} x={-0.75} y={-0.75} width={1.5} height={1.5} fill={(r + i) % 2 ? C.cream : C.ink} stroke={C.ink} strokeWidth={0.12} transform={`translate(${fp.x - fp.ty * lat + fp.tx * lon} ${fp.y + fp.tx * lat + fp.ty * lon}) rotate(${rot})`} />)
  }
  const cars = state.seatOrder.map((id) => state.players[id]).filter(Boolean)
  const weight = (p: HeatPlayer) => (p.id === me ? 1 : 0) + (p.id === active ? 2 : 0)
  const sorted = [...cars].sort((a, z) => weight(a) - weight(z))
  let trail: ReactNode = null
  if (!mini && active && trailFrom !== undefined) {
    const a = state.players[active]
    const pts: string[] = []
    for (let d = trailFrom; d <= a.dist; d++) { const q = carPoint(c, track, d, d === a.dist ? a.lane : 0); pts.push(`${q.x.toFixed(2)},${q.y.toFixed(2)}`) }
    const g = carPoint(c, track, trailFrom, 0)
    trail = (
      <g>
        <polyline points={pts.join(' ')} fill="none" stroke={C.cream} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
        <polyline className="ga-flow" points={pts.join(' ')} fill="none" stroke={C.red} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 3" />
        <circle cx={g.x} cy={g.y} r={3.2} fill="none" stroke={C.ink} strokeWidth={0.7} strokeDasharray="1.2 1.2" />
      </g>
    )
  }
  const road = mini ? 7 : 11
  return (
    <svg viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ display: 'block', overflow: 'visible' }}>
      <path d={c.d} fill="none" stroke={C.red} strokeWidth={road + 1.5} strokeDasharray="2.6 2.6" strokeLinejoin="round" />
      <path d={c.d} fill="none" stroke={C.ink} strokeWidth={road} strokeLinejoin="round" />
      <path d={c.d} fill="none" stroke={C.paper3} strokeWidth={road - 2} strokeLinejoin="round" />
      {!mini && <path d={c.d} fill="none" stroke={C.cream} strokeWidth={0.5} strokeDasharray="1.6 2.2" opacity={0.9} />}
      {ticks}
      {fin}
      {track.corners.map((cn, i) => {
        const p = c.at((cn.at - 1) / N)
        const out = ((p.x - c.cx) * -p.ty + (p.y - c.cy) * p.tx) >= 0 ? 1 : -1
        const sx = p.x - p.ty * out * 11.2, sy = p.y + p.tx * out * 11.2
        const on = nextCorner === i, isLit = lit.includes(i)
        return (
          <g key={i}>
            <line x1={p.x + p.ty * (road / 2)} y1={p.y - p.tx * (road / 2)} x2={p.x - p.ty * (road / 2)} y2={p.y + p.tx * (road / 2)} stroke={C.red} strokeWidth={mini ? 1 : 1.5} />
            {!mini && (
              <g>
                <line x1={p.x - p.ty * out * 5.6} y1={p.y + p.tx * out * 5.6} x2={sx} y2={sy} stroke={C.ink} strokeWidth={0.5} />
                {(on || isLit) && <circle className="ga-pulse" cx={sx} cy={sy} r={7.4} fill="none" stroke={C.red} strokeWidth={1.1} />}
                <circle cx={sx} cy={sy} r={5} fill={isLit ? C.red : C.cream} stroke={isLit ? C.ink : C.red} strokeWidth={1.5} />
                <text x={sx} y={sy + 0.4} textAnchor="middle" dominantBaseline="middle" fontFamily={F.disp} fontWeight="800" fontStyle="italic" fontSize={cn.limit > 9 ? 5.2 : 6.4} fill={isLit ? C.cream : C.ink}>{cn.limit}</text>
              </g>
            )}
          </g>
        )
      })}
      {trail}
      {!mini && sorted.map((p) => {
        const q = carPoint(c, track, p.dist, p.lane)
        const l = livOf(p)
        const isMe = p.id === me, isAct = p.id === active
        return (
          <g key={p.id} transform={`translate(${q.x} ${q.y})`} opacity={p.rank ? 0.5 : 1}>
            {isAct && <circle className="ga-pulse" r={6.2} fill="none" stroke={C.red} strokeWidth={1.4} />}
            {isMe && <circle r={4.7} fill="none" stroke={C.ink} strokeWidth={0.8} />}
            <circle r={3.1} fill={l.bg} stroke={C.cream} strokeWidth={0.8} />
            <circle r={3.45} fill="none" stroke={C.ink} strokeWidth={0.55} />
            <text y={0.25} textAnchor="middle" dominantBaseline="middle" fontFamily={F.disp} fontStyle="italic" fontWeight="800" fontSize={l.no > 9 ? 3.7 : 4.3} fill={l.dark ? C.cream : C.ink}>{l.no}</text>
          </g>
        )
      })}
    </svg>
  )
}

// ── Heat dial ─────────────────────────────────────────────────────────────────────────────────────────
export function HeatDial({ engine, max, label = true }: { engine: number; max: number; label?: boolean }) {
  const cx = 60, cy = 62, r = 44
  const ang = (v: number) => Math.PI - (v / max) * Math.PI
  const xy = (v: number, rr: number): [number, number] => [cx + Math.cos(ang(v)) * rr, cy - Math.sin(ang(v)) * rr]
  const arc = (a: number, z: number, rr: number) => { const s = xy(a, rr), e = xy(z, rr); return `M${s[0]},${s[1]} A${rr},${rr} 0 0 1 ${e[0]},${e[1]}` }
  const marks = Array.from({ length: max + 1 }, (_, i) => i)
  const tip = xy(Math.min(engine, max), r + 2)
  return (
    <svg viewBox="0 0 120 84" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ display: 'block', overflow: 'visible' }}>
      <path d={`M${cx - r - 9},${cy} A${r + 9},${r + 9} 0 0 1 ${cx + r + 9},${cy} Z`} fill={C.cream} stroke={C.ink} strokeWidth={2} />
      <path d={arc(0, max, r)} fill="none" stroke={C.paper3} strokeWidth={8} />
      {engine > 0 && <path d={arc(0, Math.min(engine, max), r)} fill="none" stroke={C.orange} strokeWidth={8} />}
      {marks.map((v) => {
        const a = xy(v, r + 6), b = xy(v, r - 6), t = xy(v, r - 14)
        return (
          <g key={v}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.ink} strokeWidth={1.4} />
            <text x={t[0]} y={t[1]} textAnchor="middle" dominantBaseline="middle" fontFamily={F.disp} fontWeight="700" fontStyle="italic" fontSize="8.5" fill={C.ink}>{v}</text>
          </g>
        )
      })}
      <line x1={cx} y1={cy} x2={tip[0]} y2={tip[1]} stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={6} fill={C.ink} /><circle cx={cx} cy={cy} r={2} fill={C.orange} />
      {label && <text x={cx} y={cy + 17} textAnchor="middle" fontFamily={F.disp} fontWeight="800" fontStyle="italic" fontSize="12" letterSpacing="1.2" fill={C.ink}>HEAT</text>}
    </svg>
  )
}

// ── cards ─────────────────────────────────────────────────────────────────────────────────────────────
const SPD: Record<HeatCard, number> = { s1: 1, s2: 2, s3: 3, s4: 4, u0: 0, u5: 5, H: 0, X: 0 }
export function CardFace({ k, w, selected, dim, flip, onClick }: { k: HeatCard; w: number; selected?: boolean; dim?: boolean; flip?: boolean; onClick?: () => void }) {
  const h = Math.round(w * 1.42)
  const v = SPD[k]
  const isUp = k === 'u0' || k === 'u5'
  const bg = k === 'H' ? C.orange : k === 'X' ? C.ink : isUp ? '#cfe3f1' : C.cream
  const fg = k === 'X' ? C.cream : C.ink
  const num = Math.round(w * 0.66)
  return (
    <button
      onClick={onClick} disabled={!onClick || dim}
      style={{ width: w, height: h, flex: 'none', position: 'relative', borderRadius: Math.max(4, w * 0.1), background: bg, color: fg, border: `${w > 40 ? 2 : 1.5}px solid ${C.ink}`, boxShadow: selected ? `0 0 0 2.5px ${C.red}, 0 ${w * 0.16}px 0 ${C.ink}` : `${w * 0.05}px ${w * 0.07}px 0 ${C.ink}`, transform: selected ? `translateY(${-w * 0.3}px)` : undefined, transition: 'transform .14s, box-shadow .14s', opacity: dim ? 0.38 : 1, overflow: 'hidden', fontFamily: F.disp, fontStyle: 'italic', fontWeight: 800 }}
    >
      {k === 'X' && <div style={{ position: 'absolute', inset: 0, backgroundImage: `repeating-linear-gradient(-45deg, transparent 0 ${w * 0.1}px, rgba(200,40,30,.55) ${w * 0.1}px ${w * 0.17}px)` }} />}
      {(k === 's1' || k === 's2' || k === 's3' || k === 's4' || isUp) && (
        <>
          <span style={{ position: 'absolute', left: w * 0.1, top: w * 0.04, fontSize: w * 0.24, lineHeight: 1 }}>{v}</span>
          <span style={{ position: 'absolute', left: 0, right: 0, top: h * 0.2, textAlign: 'center', fontSize: num, lineHeight: 1, color: isUp ? C.blueDeep : C.ink }}>{v}</span>
          <span style={{ position: 'absolute', left: 0, right: 0, bottom: w * 0.07, display: 'flex', justifyContent: 'center' }}>
            {isUp ? <span style={{ fontSize: w * 0.2, letterSpacing: '.08em', color: C.blueDeep }}>{k === 'u0' ? 'IDLE' : 'BOOST'}</span> : Array.from({ length: v }).map((_, i) => <svg key={i} width={w * 0.16} height={w * 0.2} viewBox="0 0 8 10"><path d="M1 0 L6 5 L1 10 L3 10 L8 5 L3 0Z" fill={C.red} /></svg>)}
          </span>
        </>
      )}
      {k === 'H' && (
        <>
          <svg viewBox="0 0 24 30" style={{ position: 'absolute', left: '18%', top: '12%', width: '64%' }}><path d="M12 1 C13 8 20 11 20 19 A8 8 0 0 1 4 19 C4 14 8 12 8 7 C10 8 11 9 12 1Z" fill={C.ink} /><path d="M12 14 C13 18 16 19 16 22 A4 4 0 0 1 8 22 C8 19 11 18 12 14Z" fill={C.cream} /></svg>
          <span style={{ position: 'absolute', left: 0, right: 0, bottom: w * 0.06, textAlign: 'center', fontSize: w * 0.22, letterSpacing: '.06em' }}>HEAT</span>
        </>
      )}
      {k === 'X' && (
        <>
          <span style={{ position: 'absolute', left: 0, right: 0, top: h * 0.14, textAlign: 'center', fontSize: num * 1.05, lineHeight: 1, color: C.cream, textShadow: `0 0 ${w * 0.06}px ${C.ink}, ${w * 0.03}px ${w * 0.03}px 0 ${C.red}` }}>X</span>
          <span style={{ position: 'absolute', left: 0, right: 0, bottom: w * 0.06, textAlign: 'center', fontSize: w * 0.2, letterSpacing: '.05em', color: C.cream }}>STRESS</span>
        </>
      )}
      {flip && <span style={{ position: 'absolute', right: 0, top: 0, background: C.red, color: C.cream, fontSize: Math.max(7, w * 0.17), padding: '0 3px', borderBottomLeftRadius: 4 }}>FLIP</span>}
    </button>
  )
}

export const Btn = ({ children, onClick, disabled, kind = 'red', style }: { children: ReactNode; onClick?: () => void; disabled?: boolean; kind?: 'red' | 'ink' | 'cream'; style?: CSSProperties }) => {
  const bg = kind === 'red' ? C.red : kind === 'ink' ? C.ink : C.cream
  const fg = kind === 'cream' ? C.ink : C.cream
  return (
    <button className="ga-btn ga-disp" onClick={onClick} disabled={disabled} style={{ background: disabled ? C.paper3 : bg, color: disabled ? '#8b7f62' : fg, border: `2.5px solid ${C.ink}`, borderRadius: 6, boxShadow: disabled ? `0 1px 0 ${C.ink}` : `0 4px 0 ${C.ink}`, fontSize: 22, fontWeight: 900, letterSpacing: '.05em', padding: '0 14px', ...style }}>{children}</button>
  )
}

/** A small printed caption: "NEXT CORNER", "STANDINGS". */
export const Cap = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div className="ga-disp" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.14em', color: C.ink, opacity: 0.72, whiteSpace: 'nowrap', ...style }}>{children}</div>
)

/** Masthead strip used on every screen: chequer top, then a printed running head. */
export function Masthead({ left, mid, right }: { left: ReactNode; mid?: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ flex: 'none' }}>
      <Chequer h={10} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 14px 4px', borderBottom: `2px solid ${C.ink}`, gap: 8 }}>
        <div className="ga-disp" style={{ fontSize: 17, fontWeight: 900, letterSpacing: '.04em', display: 'flex', alignItems: 'center', gap: 6 }}>{left}</div>
        {mid && <div className="ga-disp" style={{ fontSize: 14, fontWeight: 700, letterSpacing: '.12em', opacity: 0.8 }}>{mid}</div>}
        <div className="ga-disp" style={{ fontSize: 17, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 6 }}>{right}</div>
      </div>
    </div>
  )
}
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][Math.min(n % 10, 4) % 4] ?? 'th'}`
