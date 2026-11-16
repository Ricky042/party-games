// Design C "Pit Wall": shared drafting-table pieces (colours, frame, stamps, gauge, spec-sheet cards, the track drawing).
import type { CSSProperties, ReactNode } from 'react'
import type { HeatCard, HeatState } from '../../../types/heat'
import { trackOf } from '../../../utils/heat/heatLogic'
import { spaceOf } from '../../../utils/heat/heatTrack'

export const K = {
  bg: '#0c3a78', bgDeep: '#082a5a', line: '#e9f3ff', dim: 'rgba(233,243,255,0.62)', faint: 'rgba(233,243,255,0.18)',
  yellow: '#ffd21f', red: '#ff6a55', cyan: '#7fe3ff', green: '#a6f2a0', ink: '#0a2447',
}
export const CAR = ['#ffd21f', '#ff6a55', '#7fe3ff', '#a6f2a0', '#ff9ee0', '#ffffff']
export const F_TECH = "'Chakra Petch', 'Archivo Narrow', system-ui, sans-serif"
export const F_BIG = "'Barlow Condensed', 'Archivo Narrow', Impact, sans-serif"

const GRID = `linear-gradient(${K.faint} 1px, transparent 1px) 0 0/ 64px 64px, linear-gradient(90deg, ${K.faint} 1px, transparent 1px) 0 0/ 64px 64px, linear-gradient(rgba(233,243,255,0.07) 1px, transparent 1px) 0 0/ 16px 16px, linear-gradient(90deg, rgba(233,243,255,0.07) 1px, transparent 1px) 0 0/ 16px 16px`

/** The sheet: fills the lab frame (or the phone), blueprint paper with a drawing border and a title block. */
export function Sheet({ children, sheet, title }: { children: ReactNode; sheet: string; title: string }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: `${GRID}, radial-gradient(120% 90% at 50% 0%, #1250a0 0%, ${K.bg} 55%, ${K.bgDeep} 100%)`, color: K.line, fontFamily: F_TECH, overflow: 'hidden', userSelect: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', paddingBottom: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))', boxSizing: 'border-box' }}>
        <div style={{ flex: 1, minHeight: 0, margin: 7, border: `1.5px solid ${K.line}`, position: 'relative', display: 'flex', flexDirection: 'column' }}>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y], i) => (
            <span key={i} style={{ position: 'absolute', [x < 0 ? 'left' : 'right']: -5, [y < 0 ? 'top' : 'bottom']: -5, width: 9, height: 9, borderTop: `1.5px solid ${K.yellow}`, borderLeft: `1.5px solid ${K.yellow}`, transform: `rotate(${x < 0 && y < 0 ? 0 : x > 0 && y < 0 ? 90 : x > 0 ? 180 : 270}deg)` }} />
          ))}
          <TitleBlock sheet={sheet} title={title} />
          {children}
        </div>
      </div>
    </div>
  )
}

function TitleBlock({ sheet, title }: { sheet: string; title: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', borderBottom: `1.5px solid ${K.line}`, height: 36, flexShrink: 0, background: 'rgba(8,42,90,0.55)' }}>
      <div style={{ flex: 1, padding: '0 10px', display: 'flex', flexDirection: 'column', justifyContent: 'center', lineHeight: 1, minWidth: 0 }}>
        <span style={{ fontSize: 8, letterSpacing: 2, color: K.dim }}>PIT WALL / HEAT: PEDAL TO THE METAL</span>
        <span style={{ fontFamily: F_BIG, fontSize: 20, fontWeight: 800, letterSpacing: 1.5, marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
      </div>
      <div style={{ borderLeft: `1.5px solid ${K.line}`, width: 54, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', lineHeight: 1 }}>
        <span style={{ fontSize: 7, letterSpacing: 1.5, color: K.dim }}>SHEET</span>
        <span style={{ fontFamily: F_BIG, fontSize: 20, fontWeight: 800, color: K.yellow, marginTop: 2 }}>{sheet}</span>
      </div>
    </div>
  )
}

export const Label = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <span style={{ fontSize: 8, letterSpacing: 1.6, color: K.dim, textTransform: 'uppercase', lineHeight: 1, ...style }}>{children}</span>
)

/** A rubber stamp: rotated, double border. */
export function Stamp({ children, color = K.yellow, rot = -4, size = 11 }: { children: ReactNode; color?: string; rot?: number; size?: number }) {
  return (
    <span style={{ display: 'inline-block', transform: `rotate(${rot}deg)`, color, border: `1.5px solid ${color}`, outline: `1px solid ${color}`, outlineOffset: 2, borderRadius: 2, padding: '2px 6px', fontFamily: F_BIG, fontWeight: 800, fontSize: size, letterSpacing: 1.5, textTransform: 'uppercase', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{children}</span>
  )
}

/** Half-dial gauge for the engine's Heat, 0..max. */
export function Gauge({ value, max, size = 84 }: { value: number; max: number; size?: number }) {
  const cx = 50, cy = 48, r = 36
  const pt = (f: number, rr = r) => { const a = Math.PI * (1 - f); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)] }
  const f = Math.max(0, Math.min(1, value / max))
  const [nx, ny] = pt(f, 29)
  const arc = (a: number, b: number) => { const [x1, y1] = pt(a), [x2, y2] = pt(b); return `M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}` }
  return (
    <svg viewBox="0 0 100 62" width={size} height={size * 0.62} style={{ display: 'block' }}>
      <path d={arc(0, 1)} fill="none" stroke={K.line} strokeWidth="1.2" />
      <path d={arc(0.7, 1)} fill="none" stroke={K.red} strokeWidth="4" opacity="0.9" />
      <path d={arc(0, Math.max(0.001, f))} fill="none" stroke={K.yellow} strokeWidth="4" />
      {Array.from({ length: max + 1 }, (_, i) => { const [x1, y1] = pt(i / max, r + 4), [x2, y2] = pt(i / max, r - 5); const [tx, ty] = pt(i / max, r + 10); return <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={K.line} strokeWidth="1" /><text x={tx} y={ty + 2} fontSize="7" fill={K.dim} textAnchor="middle" fontFamily={F_TECH}>{i}</text></g> })}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={K.line} strokeWidth="2" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="4" fill={K.bg} stroke={K.line} strokeWidth="1.5" />
      <text x={cx} y="61" fontSize="13" fontWeight="800" fill={K.yellow} textAnchor="middle" fontFamily={F_BIG}>{value}</text>
    </svg>
  )
}

const CARD_INFO: Record<HeatCard, { big: string; tag: string; code: string }> = {
  s1: { big: '1', tag: 'SPEED', code: 'S-01' }, s2: { big: '2', tag: 'SPEED', code: 'S-02' }, s3: { big: '3', tag: 'SPEED', code: 'S-03' }, s4: { big: '4', tag: 'SPEED', code: 'S-04' },
  u0: { big: '0', tag: 'UPGRADE', code: 'U-00' }, u5: { big: '5', tag: 'UPGRADE', code: 'U-05' }, H: { big: 'H', tag: 'HEAT', code: 'H-XX' }, X: { big: '?', tag: 'STRESS', code: 'X-??' },
}

/** A card as a spec sheet. */
export function Spec({ card, w, h, selected, dim, onClick }: { card: HeatCard; w: number; h: number; selected?: boolean; dim?: boolean; onClick?: () => void }) {
  const i = CARD_INFO[card]
  const col = card === 'X' ? K.red : card === 'H' ? '#ff9a3c' : card === 'u0' || card === 'u5' ? K.cyan : K.line
  return (
    <button onClick={onClick} style={{ width: w, height: h, padding: 0, position: 'relative', flexShrink: 0, background: selected ? 'rgba(255,210,31,0.2)' : 'rgba(8,42,90,0.86)', border: `1.5px solid ${selected ? K.yellow : col}`, color: selected ? K.yellow : col, fontFamily: F_TECH, cursor: onClick ? 'pointer' : 'default', transform: selected ? 'translateY(-8px)' : 'none', transition: 'transform .15s', opacity: dim ? 0.35 : 1, boxShadow: selected ? '0 8px 14px rgba(0,0,0,.35)' : 'none', clipPath: 'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%)', overflow: 'hidden' }}>
      {card === 'X' && <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}><defs><pattern id="hx" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke={K.red} strokeWidth="1" opacity="0.45" /></pattern></defs><rect width="100%" height="100%" fill="url(#hx)" /></svg>}
      <span style={{ position: 'absolute', top: 2, left: 3, fontSize: 6, letterSpacing: 0.4, opacity: 0.85 }}>{i.code}</span>
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F_BIG, fontWeight: 800, fontSize: Math.min(h * 0.5, w * 1.0), lineHeight: 1, paddingTop: 3 }}>
        {card === 'H' ? <Flame size={Math.min(h * 0.4, w * 0.7)} /> : i.big}
      </span>
      <span style={{ position: 'absolute', bottom: 2, left: 0, right: 0, textAlign: 'center', fontSize: 6, letterSpacing: 0.8 }}>{i.tag}</span>
      {(card === 's1' || card === 's2' || card === 's3' || card === 's4') && <span style={{ position: 'absolute', top: 3, right: 10, width: 5, height: 5, borderRadius: '50%', border: `1px solid ${col}` }} />}
    </button>
  )
}

export const Flame = ({ size = 14, color = '#ff9a3c' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 20 24"><path d="M10 1C11 7 17 9 17 16a7 7 0 0 1-14 0c0-4 3-5 3-9 2 1 3 3 3 4 1-3 0-7 1-10z" fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" /></svg>
)

// ---------- the track drawing ----------

type Pt = [number, number]
/** Closed Catmull-Rom spline through the path, as sampled points. */
function sample(path: Pt[], per = 24): Pt[] {
  const n = path.length, out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const p0 = path[(i - 1 + n) % n], p1 = path[i], p2 = path[(i + 1) % n], p3 = path[(i + 2) % n]
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)) as Pt)
    }
  }
  return out
}
export interface Geo { d: string; at: (f: number, lane?: number) => { x: number; y: number } }
const geoCache = new Map<string, Geo>()
export function geoOf(id: string, path: Pt[]): Geo {
  const hit = geoCache.get(id)
  if (hit) return hit
  const pts = sample(path), n = pts.length
  const cum = [0]
  for (let i = 1; i <= n; i++) { const a = pts[i - 1], b = pts[i % n]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const total = cum[n]
  const d = 'M' + pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L') + 'Z'
  const at = (f: number, lane = 0) => {
    const L = (((f % 1) + 1) % 1) * total
    let lo = 0, hi = n
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= L) lo = m; else hi = m }
    const a = pts[lo], b = pts[(lo + 1) % n]
    const u = (L - cum[lo]) / Math.max(1e-6, cum[lo + 1] - cum[lo])
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1
    return { x: a[0] + dx * u + (-dy / len) * lane, y: a[1] + dy * u + (dx / len) * lane }
  }
  const g = { d, at }
  geoCache.set(id, g)
  return g
}

export interface TrackProps {
  state: HeatState
  me: string
  /** highlight this car's route: from its space forward `span` spaces */
  route?: { pid: string; span: number; color?: string } | null
  focus?: string
}

/** The circuit as a technical drawing, with cars as markers. Fills its box. */
export function TrackDrawing({ state, me, route, focus }: TrackProps) {
  const t = trackOf(state), N = t.spaces
  const g = geoOf(t.id, t.path)
  const frac = (space: number) => (space - 0.5) / N
  const cars = state.seatOrder.map((id) => ({ id, p: state.players[id], space: spaceOf(t, state.players[id].dist) }))
  const rp = route ? state.players[route.pid] : null
  const startF = rp ? (spaceOf(t, rp.dist) - 0.5) / N : 0
  const lineAt = (space: number) => (space - 1) / N
  const fl0 = g.at(0, 5), fl1 = g.at(0, -5), ft = g.at(0, -11)
  return (
    <svg viewBox="-4 1 104 158" preserveAspectRatio="xMidYMid meet" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <pattern id="infield" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><line x1="0" y1="0" x2="0" y2="4" stroke={K.line} strokeWidth="0.25" opacity="0.22" /></pattern>
      </defs>
      <path d={g.d} fill="url(#infield)" stroke="none" />
      <path d={g.d} fill="none" stroke={K.line} strokeWidth="9.2" strokeLinejoin="round" />
      <path d={g.d} fill="none" stroke={K.bgDeep} strokeWidth="8" strokeLinejoin="round" />
      <path d={g.d} pathLength={N} fill="none" stroke={K.line} strokeWidth="8" strokeDasharray="0.06 0.94" opacity="0.5" />
      <path d={g.d} pathLength={N} fill="none" stroke={K.line} strokeWidth="8.8" strokeDasharray="0.14 4.86" opacity="0.85" />
      <path d={g.d} pathLength={N} fill="none" stroke={K.faint} strokeWidth="0.3" strokeDasharray="0.5 0.5" />
      {rp && route && <path d={g.d} pathLength={N} fill="none" stroke={route.color ?? K.yellow} strokeWidth="1.5" strokeDasharray={`${Math.min(N - 0.01, route.span)} ${N}`} strokeDashoffset={-(startF * N)} />}
      <line x1={fl0.x} y1={fl0.y} x2={fl1.x} y2={fl1.y} stroke={K.yellow} strokeWidth="1.5" />
      <line x1={fl0.x} y1={fl0.y} x2={fl1.x} y2={fl1.y} stroke={K.bgDeep} strokeWidth="1.5" strokeDasharray="1.2 1.2" />
      <text x={ft.x} y={ft.y + 1} fontSize="3.4" fill={K.yellow} textAnchor="middle" fontFamily={F_TECH} fontWeight="700">START/FIN</text>
      {t.corners.map((c, i) => {
        const f = lineAt(c.at), a = g.at(f, 5), b = g.at(f, -5), lab = g.at(f, 11), edge = g.at(f, 5.2)
        return (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={K.red} strokeWidth="1.1" />
            <line x1={edge.x} y1={edge.y} x2={lab.x} y2={lab.y} stroke={K.red} strokeWidth="0.35" />
            <circle cx={lab.x} cy={lab.y} r="4.2" fill={K.bgDeep} stroke={K.red} strokeWidth="0.9" />
            <circle cx={lab.x} cy={lab.y} r="3.3" fill="none" stroke={K.red} strokeWidth="0.3" />
            <text x={lab.x} y={lab.y + 2.3} fontSize="6.4" fontWeight="800" fill={K.line} textAnchor="middle" fontFamily={F_BIG}>{c.limit}</text>
            <text x={lab.x} y={lab.y - 5.4} fontSize="3.1" fill={K.dim} textAnchor="middle" fontFamily={F_TECH}>T{i + 1}</text>
          </g>
        )
      })}
      {[...cars].sort((a, b) => (a.id === focus ? 1 : 0) - (b.id === focus ? 1 : 0)).map(({ id, p, space }) => {
        const pos = g.at(frac(space), p.lane === 0 ? 1.8 : -1.8)
        const col = CAR[p.seatIndex % CAR.length], isFocus = id === focus
        const r = isFocus ? 4.2 : 3.3
        return (
          <g key={id}>
            {isFocus && <circle cx={pos.x} cy={pos.y} r={r + 2.2} fill="none" stroke={col} strokeWidth="0.55" strokeDasharray="1 1" />}
            <circle cx={pos.x} cy={pos.y} r={r} fill={col} stroke={K.bgDeep} strokeWidth="0.9" />
            {id === me && <circle cx={pos.x} cy={pos.y} r={r + 1} fill="none" stroke={K.line} strokeWidth="0.5" />}
            <text x={pos.x} y={pos.y + 1.7} fontSize="4.6" fontWeight="800" textAnchor="middle" fill={K.ink} fontFamily={F_BIG}>{p.name.slice(0, 1).toUpperCase()}</text>
          </g>
        )
      })}
    </svg>
  )
}

export const PRIMARY: CSSProperties = { background: K.yellow, color: K.ink, border: 'none', fontFamily: F_BIG, fontWeight: 800, letterSpacing: 2.5, textTransform: 'uppercase', cursor: 'pointer', clipPath: 'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))' }
export const GHOST: CSSProperties = { background: 'rgba(8,42,90,0.75)', color: K.line, border: `1.5px solid ${K.line}`, fontFamily: F_BIG, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', cursor: 'pointer' }
