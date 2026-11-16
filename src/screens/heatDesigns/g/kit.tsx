// Design G, "Papercraft Rally": the shared craft. Everything is cut paper: stacked layers with soft drop shadows, scalloped and
// stitched edges, folded corners, cars folded from card. Motion is paper motion: layers drift, cards slide in and flip, tabs pop.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { HeatCard } from '../../../types/heat'

export const FD = `'Recursive', 'Figtree', system-ui, sans-serif`
export const FB = `'Figtree', system-ui, sans-serif`
/** Recursive in its casual, heavy setting reads like marker-cut paper letters */
export const dispFont: CSSProperties = { fontFamily: FD, fontVariationSettings: `'CASL' 1, 'MONO' 0`, fontWeight: 900 }

export const C = {
  ink: '#1F2A44', inkSoft: '#56608A', cream: '#FFF8EC', cream2: '#F6E9D2', edge: '#E4D2B0',
  coral: '#FF6B5B', coralDeep: '#CF4A3E', marigold: '#FFB627', marigoldDeep: '#CC8A00',
  teal: '#1FA6A0', tealDeep: '#0E7377', tealNight: '#0A4F5C', mint: '#9ADBC0', mintDeep: '#5DBF98',
  lilac: '#B9A6EA', lilacDeep: '#7F68C9', sky: '#76C6F2', skyDeep: '#2E8FD0', pink: '#FF9EC2', pinkDeep: '#D6608F',
  green: '#3DB57B', greenDeep: '#217F55',
} as const
export const CAR_COLORS = [C.coral, C.sky, C.marigold, C.green, C.lilac, C.pink] as const
export const CAR_DEEP = [C.coralDeep, C.skyDeep, C.marigoldDeep, C.greenDeep, C.lilacDeep, C.pinkDeep] as const
export const colorOf = (seat: number) => CAR_COLORS[seat % 6]
export const deepOf = (seat: number) => CAR_DEEP[seat % 6]

export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

export function useSize(ref: RefObject<HTMLElement | null>): { w: number; h: number } {
  const [s, setS] = useState({ w: 0, h: 0 })
  const seen = useRef<{ el: HTMLElement | null; ro: ResizeObserver | null }>({ el: null, ro: null })
  useLayoutEffect(() => {
    const el = ref.current
    if (el === seen.current.el) return
    seen.current.ro?.disconnect()
    seen.current.el = el
    if (!el) return
    const read = () => setS((o) => (o.w === el.clientWidth && o.h === el.clientHeight ? o : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    seen.current.ro = ro
  })
  useEffect(() => () => seen.current.ro?.disconnect(), [])
  return s
}

export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Eases a number toward its target (paper cars slide along the road). */
export function useTween(target: number, init = target, ms = 900): number {
  const [v, setV] = useState(init)
  const cur = useRef(init)
  useEffect(() => {
    if (reduced()) { cur.current = target; setV(target); return }
    const from = cur.current
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms)
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      cur.current = from + (target - from) * e
      setV(cur.current)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

/* ------------------------------------------------------------------ css */

export function GCss() {
  return (
    <style>{`
.g-root { -webkit-tap-highlight-color: transparent; }
.g-root button { font-family: inherit; }
@keyframes g-driftA { 0%,100% { transform: translateX(-2.5%) } 50% { transform: translateX(2.5%) } }
@keyframes g-driftB { 0%,100% { transform: translateX(2%) } 50% { transform: translateX(-2%) } }
@keyframes g-cloud { from { transform: translateX(-30%) } to { transform: translateX(130vw) } }
@keyframes g-spin { to { transform: rotate(360deg) } }
@keyframes g-bob { 0%,100% { transform: translateY(0) rotate(-1.2deg) } 50% { transform: translateY(-2.5px) rotate(1.2deg) } }
@keyframes g-flick { 0%,100% { transform: scale(1,1) rotate(-2deg) } 30% { transform: scale(.94,1.1) rotate(2deg) } 60% { transform: scale(1.05,.95) rotate(-1deg) } }
@keyframes g-ring { 0% { transform: scale(.5); opacity: .9 } 100% { transform: scale(1.9); opacity: 0 } }
@keyframes g-deal { 0% { transform: translateY(150px) rotate(16deg) scale(.8); opacity: 0 } 60% { opacity: 1 } 100% { transform: none; opacity: 1 } }
@keyframes g-flip { 0% { transform: perspective(400px) rotateY(95deg) translateY(-10px); opacity: .2 } 100% { transform: perspective(400px) rotateY(0) } }
@keyframes g-pop { 0% { transform: translateY(14px) scale(.9); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes g-flag { 0%,100% { transform: rotate(-5deg) } 50% { transform: rotate(5deg) } }
@keyframes g-flash { 0%,100% { opacity: .15 } 50% { opacity: .95 } }
@keyframes g-sway { 0%,100% { transform: rotate(-2deg) } 50% { transform: rotate(2deg) } }
@keyframes g-slide { from { transform: translateX(-14px); opacity: 0 } to { transform: none; opacity: 1 } }
.g-driftA { animation: g-driftA 15s ease-in-out infinite; }
.g-driftB { animation: g-driftB 19s ease-in-out infinite; }
.g-driftC { animation: g-driftA 24s ease-in-out infinite reverse; }
.g-flick { animation: g-flick .7s ease-in-out infinite; transform-origin: 50% 90%; transform-box: fill-box; }
.g-bob { animation: g-bob 3.2s ease-in-out infinite; }
.g-press { transition: transform .12s, filter .12s; }
.g-press:active:not(:disabled) { transform: translateY(3px) scale(.985); }
@media (prefers-reduced-motion: reduce) { .g-root *, .g-root *::before { animation: none !important; transition: none !important; } }
`}</style>
  )
}

/* ------------------------------------------------------------------ paper shapes */

/** A path that wanders along a hill line with a scalloped (die-cut) or smooth top, closed at the bottom of a 400 x 100 box. */
export function hillPath(seed: number, base: number, amp: number, scallop?: number): string {
  const r = seeded(seed)
  const pts: [number, number][] = []
  const n = 7
  for (let i = 0; i <= n; i++) pts.push([(i / n) * 400, base + (r() - 0.5) * 2 * amp])
  let d = `M0 100 L0 ${pts[0][1].toFixed(1)}`
  if (scallop) {
    const n2 = Math.round(400 / scallop)
    const seg = 400 / n2
    for (let i = 0; i < n2; i++) {
      const x0 = i * seg, x1 = x0 + seg
      const y = (x: number) => { const f = (x / 400) * n, k = Math.min(n - 1, Math.floor(f)); return pts[k][1] + (pts[k + 1][1] - pts[k][1]) * (f - k) }
      d += ` L${x0.toFixed(1)} ${y(x0).toFixed(1)} A${(seg / 2).toFixed(2)} ${(seg / 2).toFixed(2)} 0 0 1 ${x1.toFixed(1)} ${y(x1).toFixed(1)}`
    }
  } else {
    for (let i = 1; i <= n; i++) {
      const [px, py] = pts[i - 1], [x, y] = pts[i]
      d += ` C${(px + (x - px) / 2).toFixed(1)} ${py.toFixed(1)} ${(px + (x - px) / 2).toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`
    }
  }
  return `${d} L400 100 Z`
}

/** The perimeter of a die-cut box: a row of paper bumps. */
export function scallopRect(w: number, h: number, r: number): string {
  const fit = (len: number) => { const n = Math.max(1, Math.round(len / (2 * r))); return { n, s: len / n } }
  const ax = fit(w - 2 * r), ay = fit(h - 2 * r)
  let d = `M${r} ${r}`
  for (let i = 0; i < ax.n; i++) d += ` A${ax.s / 2} ${ax.s / 2} 0 0 1 ${r + (i + 1) * ax.s} ${r}`
  for (let i = 0; i < ay.n; i++) d += ` A${ay.s / 2} ${ay.s / 2} 0 0 1 ${w - r} ${r + (i + 1) * ay.s}`
  for (let i = 0; i < ax.n; i++) d += ` A${ax.s / 2} ${ax.s / 2} 0 0 1 ${w - r - (i + 1) * ax.s} ${h - r}`
  for (let i = 0; i < ay.n; i++) d += ` A${ay.s / 2} ${ay.s / 2} 0 0 1 ${r} ${h - r - (i + 1) * ay.s}`
  return `${d}Z`
}

/** A scalloped sheet of paper that sizes itself to its content. */
export function Scallop({ fill, under, stitch = true, r = 5, children, style, shadow = true }: { fill: string; under?: string; stitch?: boolean; r?: number; children?: ReactNode; style?: CSSProperties; shadow?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  return (
    <div ref={ref} style={{ position: 'relative', ...style }}>
      {w > 0 && (
        <svg width={w} height={h} style={{ position: 'absolute', inset: 0, filter: shadow ? 'drop-shadow(0 3px 2px rgba(31,42,68,.28)) drop-shadow(0 8px 8px rgba(31,42,68,.16))' : undefined, pointerEvents: 'none' }}>
          {under && <path d={scallopRect(w, h, r)} fill={under} transform="translate(1.5 2.5)" />}
          <path d={scallopRect(w, h, r)} fill={fill} />
          {stitch && <rect x={r + 3} y={r + 3} width={w - 2 * r - 6} height={h - 2 * r - 6} rx={5} fill="none" stroke="rgba(31,42,68,.28)" strokeWidth={1.2} strokeDasharray="4 3.5" strokeLinecap="round" />}
        </svg>
      )}
      <div style={{ position: 'relative', height: '100%' }}>{children}</div>
    </div>
  )
}

/** A plain sheet: rounded paper with a stitched border and a thin edge of thickness. */
export function Sheet({ children, color = C.cream, edge = C.edge, style, stitch = true, rot = 0, tab }: { children?: ReactNode; color?: string; edge?: string; style?: CSSProperties; stitch?: boolean; rot?: number; tab?: boolean }) {
  return (
    <div style={{ position: 'relative', borderRadius: 14, background: color, color: C.ink, transform: rot ? `rotate(${rot}deg)` : undefined, boxShadow: `0 1.5px 0 ${edge}, 0 3px 0 ${edge}, 0 7px 10px rgba(31,42,68,.26), 0 14px 18px rgba(31,42,68,.12)`, ...style }}>
      {stitch && <div style={{ position: 'absolute', inset: 3.5, borderRadius: 11, border: '1.3px dashed rgba(31,42,68,.26)', pointerEvents: 'none' }} />}
      {tab && <span style={{ position: 'absolute', top: 0, right: 0, width: 16, height: 16, background: `linear-gradient(225deg, ${C.cream} 50%, ${edge} 50%)`, borderTopRightRadius: 14, pointerEvents: 'none' }} />}
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ the diorama behind everything */

export type DioTone = 'dawn' | 'day' | 'dusk'
const SKIES: Record<DioTone, [string, string, string]> = {
  dawn: ['#FFE3C9', '#FFC4B4', '#FFA9B8'],
  day: ['#D3F0F6', '#B6E4EF', '#FFE9C9'],
  dusk: ['#FFD3B6', '#F9A9B9', '#B79BE0'],
}
const Cloud = ({ w = 90, o = 0.95 }: { w?: number; o?: number }) => (
  <svg width={w} height={w * 0.42} viewBox="0 0 100 42" style={{ filter: 'drop-shadow(0 3px 2px rgba(31,42,68,.16))', opacity: o }}>
    <path d="M12 38 A12 12 0 0 1 14 17 A16 16 0 0 1 44 10 A15 15 0 0 1 72 14 A14 14 0 0 1 90 38 Z" fill="#FFFDF7" />
    <path d="M12 38 H90" stroke="#F0E3CB" strokeWidth={4} />
  </svg>
)

export function Dio({ tone = 'dawn', sunY = 0.14 }: { tone?: DioTone; sunY?: number }) {
  const [a, b, c] = SKIES[tone]
  const layers: { y: number; fill: string; shade: string; seed: number; sc?: number; cls: string }[] = [
    { y: 0.5, fill: C.lilac, shade: C.lilacDeep, seed: 3, cls: 'g-driftB' },
    { y: 0.6, fill: C.mint, shade: C.mintDeep, seed: 8, sc: 14, cls: 'g-driftA' },
    { y: 0.72, fill: C.teal, shade: C.tealDeep, seed: 12, cls: 'g-driftC' },
    { y: 0.84, fill: C.tealDeep, shade: C.tealNight, seed: 21, sc: 18, cls: 'g-driftB' },
  ]
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: `linear-gradient(${a}, ${b} 55%, ${c})` }}>
      <div style={{ position: 'absolute', left: '70%', top: `${sunY * 100}%`, width: 96, height: 96, marginLeft: -48 }}>
        <svg viewBox="-50 -50 100 100" width="100%" height="100%" style={{ animation: 'g-spin 90s linear infinite', filter: 'drop-shadow(0 4px 3px rgba(31,42,68,.2))' }}>
          <path d={Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * Math.PI * 2, t2 = ((i + 0.5) / 24) * Math.PI * 2; return `${i ? 'L' : 'M'}${(Math.cos(t) * 48).toFixed(1)} ${(Math.sin(t) * 48).toFixed(1)} L${(Math.cos(t2) * 38).toFixed(1)} ${(Math.sin(t2) * 38).toFixed(1)}` }).join('') + 'Z'} fill="#FFD36A" />
          <circle r={30} fill="#FFB627" /><circle r={30} fill="none" stroke="#FFF1C2" strokeWidth={1.4} strokeDasharray="3 3" transform="scale(.82)" />
        </svg>
      </div>
      <div style={{ position: 'absolute', top: '9%', left: 0, animation: 'g-cloud 70s linear infinite', animationDelay: '-18s' }}><Cloud w={84} /></div>
      <div style={{ position: 'absolute', top: '19%', left: 0, animation: 'g-cloud 95s linear infinite', animationDelay: '-60s' }}><Cloud w={64} o={0.85} /></div>
      {layers.map((l, i) => (
        <div key={i} className={l.cls} style={{ position: 'absolute', left: '-6%', right: '-6%', bottom: 0, top: `${l.y * 100}%`, willChange: 'transform' }}>
          <svg viewBox="0 0 400 100" preserveAspectRatio="none" width="100%" height="100%" style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 -3px 3px rgba(31,42,68,.2))' }}>
            <path d={hillPath(l.seed, 14, 9, l.sc)} fill={l.fill} />
            <path d={hillPath(l.seed, 24, 9, l.sc)} fill="none" stroke="rgba(255,255,255,.4)" strokeWidth={0.8} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            <path d={hillPath(l.seed + 40, 60, 14)} fill={l.shade} opacity={0.35} />
          </svg>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ cars: folded paper models */

export function CarPaper({ seat, size = 30, flat }: { seat: number; size?: number; flat?: boolean }) {
  const lit = colorOf(seat), deep = deepOf(seat)
  return (
    <svg width={size * 0.62} height={size} viewBox="-10 -16 20 32" style={{ overflow: 'visible', flex: 'none' }}>
      {!flat && <ellipse cx={1} cy={2} rx={8} ry={14} fill="rgba(31,42,68,.28)" />}
      <g fill={C.ink}>
        <rect x={-9.4} y={-9.5} width={3.4} height={6} rx={1} /><rect x={6} y={-9.5} width={3.4} height={6} rx={1} />
        <rect x={-9.4} y={6.5} width={3.4} height={6.4} rx={1} /><rect x={6} y={6.5} width={3.4} height={6.4} rx={1} />
      </g>
      <polygon points="-8,-11 8,-11 7,-8.6 -7,-8.6" fill={C.cream} stroke={deep} strokeWidth={0.7} strokeLinejoin="round" />
      <polygon points="-7.4,11 7.4,11 7.4,14.4 -7.4,14.4" fill={C.cream} stroke={deep} strokeWidth={0.7} strokeLinejoin="round" />
      <polygon points="0,-15 -3.6,-7 -5,3 -4,11 0,10" fill={lit} />
      <polygon points="0,-15 3.6,-7 5,3 4,11 0,10" fill={deep} />
      <polygon points="0,-15 -3.6,-7 0,-5" fill="rgba(255,255,255,.45)" />
      <polygon points="0,-4 -2.6,3 2.6,3" fill={C.cream} /><polygon points="0,-4 2.6,3 0,3" fill={C.edge} />
      <circle cx={0} cy={0.4} r={1.5} fill={C.ink} />
      <line x1={0} y1={-15} x2={0} y2={10} stroke="rgba(31,42,68,.35)" strokeWidth={0.5} />
    </svg>
  )
}

/* ------------------------------------------------------------------ cards */

export const cardColors: Record<HeatCard, { bg: string; deep: string; num: string }> = {
  s1: { bg: C.sky, deep: C.skyDeep, num: '1' },
  s2: { bg: C.mint, deep: C.mintDeep, num: '2' },
  s3: { bg: '#FFD25E', deep: C.marigoldDeep, num: '3' },
  s4: { bg: '#FF8C7A', deep: C.coralDeep, num: '4' },
  u0: { bg: '#D9D4EE', deep: C.lilacDeep, num: '0' },
  u5: { bg: '#FFE58F', deep: C.marigoldDeep, num: '5' },
  H: { bg: '#FF7A45', deep: '#B93A1A', num: '' },
  X: { bg: C.cream, deep: C.lilacDeep, num: '' },
}

export const Flame = ({ size = 20, fill = 'url(#gflame)', inner = true, flick = true, style }: { size?: number; fill?: string; inner?: boolean; flick?: boolean; style?: CSSProperties }) => (
  <svg width={size * 0.84} height={size} viewBox="0 0 20 24" style={{ overflow: 'visible', flex: 'none', ...style }}>
    <defs><linearGradient id="gflame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#FF4F3D" /><stop offset=".6" stopColor="#FF9A2E" /><stop offset="1" stopColor="#FFD25E" /></linearGradient></defs>
    <g className={flick ? 'g-flick' : undefined}>
      <path d="M10 0 C13 6 18 10 18 16 A8 8 0 0 1 2 16 C2 11 5 9 6.5 5 C8 7.2 9 5 10 0Z" fill={fill} />
      {inner && <path d="M10 10 C12 13 14 14 14 17 A4 4 0 0 1 6 17 C6 14.5 8.6 13.5 10 10Z" fill="#FFF3C4" />}
    </g>
  </svg>
)

const Speedo = ({ c }: { c: string }) => (
  <svg width="62%" viewBox="0 0 24 14" style={{ display: 'block' }}>
    <path d="M2 13 A10 10 0 0 1 22 13" fill="none" stroke={c} strokeWidth={2.4} strokeLinecap="round" />
    <path d="M12 13 L17 6.5" stroke={c} strokeWidth={2.2} strokeLinecap="round" />
  </svg>
)

export function PCard({ kind, w, selected, order, dim, onClick, deal, flip, tilt = 0 }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; onClick?: () => void; deal?: number; flip?: number; tilt?: number }) {
  const k = cardColors[kind]
  const h = Math.round(w * 1.42)
  const big = w * (kind === 'X' || kind === 'H' ? 0.5 : 0.62)
  const anim = deal !== undefined ? `g-deal .62s cubic-bezier(.2,.9,.25,1.12) ${deal}ms both` : flip !== undefined ? `g-flip .55s cubic-bezier(.3,1.2,.5,1) ${flip}ms both` : undefined
  return (
    <div style={{ width: w, height: h, flex: 'none', animation: anim, transform: tilt ? `rotate(${tilt}deg)` : undefined, transformOrigin: '50% 100%' }}>
      <button onClick={onClick} disabled={!onClick} aria-pressed={selected} className="g-press"
        style={{ position: 'relative', display: 'block', width: w, height: h, padding: 0, border: 0, borderRadius: Math.max(5, w * 0.14), cursor: onClick ? 'pointer' : 'default', color: C.ink, overflow: 'hidden',
          background: kind === 'X' ? `repeating-linear-gradient(-45deg, ${C.cream} 0 6px, #EDE5FA 6px 12px)` : `linear-gradient(160deg, ${k.bg}, ${k.bg} 60%, ${k.deep}55)`,
          transform: selected ? `translateY(-${Math.round(w * 0.34)}px) rotate(-2.5deg)` : 'none', transition: 'transform .34s cubic-bezier(.3,1.6,.5,1), box-shadow .3s, opacity .2s, filter .2s',
          opacity: dim ? 0.38 : 1, filter: dim ? 'grayscale(.5)' : undefined,
          boxShadow: selected ? `0 0 0 2px ${C.ink}, 0 2px 0 ${k.deep}, 0 12px 12px rgba(31,42,68,.34)` : `0 1.5px 0 ${k.deep}, 0 3px 0 ${k.deep}99, 0 5px 6px rgba(31,42,68,.3)` }}>
        <span style={{ position: 'absolute', inset: 2.5, borderRadius: Math.max(4, w * 0.11), border: `1.2px dashed ${C.ink}44`, pointerEvents: 'none' }} />
        <span style={{ position: 'absolute', top: 0, right: 0, width: w * 0.26, height: w * 0.26, background: `linear-gradient(225deg, ${C.cream} 50%, ${k.deep}88 50%)` }} />
        {kind === 'H' ? (
          <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: w * 0.08 }}><Flame size={big * 1.3} fill="#FFF3C4" inner={false} /></span>
        ) : kind === 'X' ? (
          <span style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
            <svg width={big} height={big} viewBox="0 0 24 24"><path d="M12 2 L22 20 H2 Z" fill={C.lilac} stroke={C.ink} strokeWidth={1.6} strokeLinejoin="round" /><path d="M12 9 V14 M12 16.5 V17.5" stroke={C.ink} strokeWidth={2.2} strokeLinecap="round" /></svg>
            <span style={{ ...dispFont, fontSize: Math.max(7, w * 0.17), letterSpacing: 0.4 }}>Flip</span>
          </span>
        ) : (
          <>
            <span style={{ ...dispFont, position: 'absolute', top: w * 0.07, left: w * 0.12, fontSize: Math.max(9, w * 0.22), lineHeight: 1 }}>{k.num}</span>
            <span style={{ ...dispFont, position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: big, lineHeight: 1, paddingBottom: w * 0.12, textShadow: `0 ${Math.max(1.5, w * 0.04)}px 0 ${k.deep}66` }}>{k.num}</span>
            <span style={{ position: 'absolute', left: 0, right: 0, bottom: w * 0.1, display: 'flex', justifyContent: 'center', opacity: kind === 's1' || kind === 's2' || kind === 's3' || kind === 's4' ? 0.75 : 0.9 }}>
              {kind === 'u5' ? <span style={{ fontSize: Math.max(8, w * 0.2), color: C.marigoldDeep }}>★</span> : kind === 'u0' ? <span style={{ fontSize: Math.max(7, w * 0.17), fontWeight: 800, color: C.lilacDeep }}>upgrade</span> : <Speedo c={C.ink} />}
            </span>
          </>
        )}
        {selected && order ? <span style={{ position: 'absolute', bottom: 3, right: 4, width: w * 0.3, height: w * 0.3, borderRadius: 99, background: C.ink, color: C.cream, ...dispFont, fontSize: w * 0.2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{order}</span> : null}
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ gauges */

/** A paper speedometer: three stacked arcs, a needle on a brass brad, and the figure on a little tag. */
export function PaperDial({ value, lo, hi, max = 20, w, display, sub }: { value: number; lo?: number; hi?: number; max?: number; w: number; display: string; sub?: string }) {
  const R = w / 2 - 4, cx = w / 2, cy = R + 4
  const ang = (v: number) => Math.PI * (1 - Math.min(max, Math.max(0, v)) / max)
  const pt = (v: number, r: number) => `${(cx + Math.cos(ang(v)) * r).toFixed(1)} ${(cy - Math.sin(ang(v)) * r).toFixed(1)}`
  const arc = (a: number, b: number, r: number) => `M${pt(a, r)} A${r} ${r} 0 0 1 ${pt(b, r)}`
  const bands = [[0, 8, C.mint], [8, 14, '#FFD25E'], [14, 20, C.coral]] as const
  const needleDeg = -90 + (Math.min(max, Math.max(0, value)) / max) * 180
  return (
    <div style={{ position: 'relative', width: w, height: R + 12, flex: 'none' }}>
      <svg width={w} height={R + 12} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <path d={`M${cx - R - 3} ${cy} A${R + 3} ${R + 3} 0 0 1 ${cx + R + 3} ${cy} Z`} fill={C.cream} style={{ filter: 'drop-shadow(0 3px 2px rgba(31,42,68,.3))' }} />
        <path d={`M${cx - R + 1} ${cy} A${R - 1} ${R - 1} 0 0 1 ${cx + R - 1} ${cy} Z`} fill="none" stroke="rgba(31,42,68,.25)" strokeWidth={1} strokeDasharray="3 3" />
        {bands.map(([a, b, col], i) => <path key={i} d={arc(a, b, R - 9)} fill="none" stroke={col} strokeWidth={9} />)}
        {Array.from({ length: 11 }, (_, i) => <line key={i} x1={cx + Math.cos(ang(i * 2)) * (R - 2)} y1={cy - Math.sin(ang(i * 2)) * (R - 2)} x2={cx + Math.cos(ang(i * 2)) * (R - 5.5)} y2={cy - Math.sin(ang(i * 2)) * (R - 5.5)} stroke={C.ink} strokeWidth={i % 5 === 0 ? 1.6 : 0.9} />)}
        {lo !== undefined && hi !== undefined && hi > lo && <path d={arc(lo, hi, R - 15)} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" strokeDasharray="1 4.5" />}
        <g style={{ transform: `translate(${cx}px, ${cy}px) rotate(${needleDeg}deg)`, transition: 'transform .75s cubic-bezier(.34,1.6,.5,1)' }}>
          <polygon points={`-2.6,0 2.6,0 0,${-(R - 6)}`} fill={C.coralDeep} /><polygon points={`0,0 2.6,0 0,${-(R - 6)}`} fill={C.coral} />
        </g>
        <circle cx={cx} cy={cy} r={5.4} fill={C.marigold} stroke={C.marigoldDeep} strokeWidth={1.2} /><circle cx={cx - 1} cy={cy - 1} r={1.6} fill="#FFF1B8" />
      </svg>
      <div style={{ position: 'absolute', left: '50%', bottom: -2, transform: 'translateX(-50%)', background: C.ink, color: C.cream, borderRadius: 8, padding: '0 8px', ...dispFont, fontSize: Math.max(15, w * 0.17), lineHeight: 1.22, boxShadow: '0 2px 0 rgba(0,0,0,.25)', whiteSpace: 'nowrap' }}>
        {display}{sub ? <span style={{ fontSize: 9, marginLeft: 3, opacity: 0.75, fontWeight: 700 }}>{sub}</span> : null}
      </div>
    </div>
  )
}

/** The engine: six die-cut slots, a paper flame in each Heat card still there. */
export function HeatSlots({ n, max = 6, size = 20, hot }: { n: number; max?: number; size?: number; hot?: number }) {
  return (
    <div style={{ display: 'flex', gap: 3, alignItems: 'flex-end' }}>
      {Array.from({ length: max }, (_, i) => {
        const on = i < n
        return (
          <span key={i} style={{ width: size * 0.9, height: size * 1.12, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', background: on ? 'rgba(255,255,255,.42)' : 'rgba(31,42,68,.12)', boxShadow: on ? 'inset 0 1px 0 rgba(255,255,255,.6)' : 'inset 0 2px 3px rgba(31,42,68,.3)', border: on ? 'none' : '1.2px dashed rgba(31,42,68,.3)' }}>
            {on && <span style={{ display: 'flex', animationDelay: `${i * 90}ms`, opacity: hot !== undefined && i >= n - hot ? 0.35 : 1 }}><Flame size={size * 0.86} /></span>}
          </span>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ buttons */

const TONES = {
  coral: { bg: C.coral, deep: C.coralDeep, fg: C.cream },
  teal: { bg: C.teal, deep: C.tealDeep, fg: C.cream },
  marigold: { bg: C.marigold, deep: C.marigoldDeep, fg: C.ink },
  cream: { bg: C.cream, deep: C.edge, fg: C.ink },
  green: { bg: C.green, deep: C.greenDeep, fg: C.cream },
} as const

export function PBtn({ tone = 'coral', big, disabled, onClick, children, style, label }: { tone?: keyof typeof TONES; big?: boolean; disabled?: boolean; onClick?: () => void; children: ReactNode; style?: CSSProperties; label?: string }) {
  const t = TONES[tone]
  return (
    <button disabled={disabled} onClick={onClick} aria-label={label} className="g-press"
      style={{ position: 'relative', border: 0, borderRadius: 14, minHeight: big ? 50 : 42, padding: '0 14px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: disabled ? 'default' : 'pointer', overflow: 'hidden',
        ...dispFont, fontSize: big ? 18 : 15, letterSpacing: 0.2, color: disabled ? '#8D91A8' : t.fg, background: disabled ? '#D7D4DE' : `linear-gradient(${t.bg}, ${t.bg})`,
        boxShadow: disabled ? 'inset 0 2px 3px rgba(31,42,68,.25)' : `0 4px 0 ${t.deep}, 0 9px 12px rgba(31,42,68,.3)`, ...style }}>
      <span style={{ position: 'absolute', inset: 3.5, borderRadius: 11, border: `1.3px dashed ${disabled ? '#B5B2C2' : t.fg}55`, pointerEvents: 'none' }} />
      {!disabled && <span style={{ position: 'absolute', top: 0, right: 0, width: 15, height: 15, background: `linear-gradient(225deg, transparent 50%, ${t.deep} 50%)`, opacity: 0.85 }} />}
      <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8 }}>{children}</span>
    </button>
  )
}

/** The root of a screen: measured, with the diorama behind and a column on top. */
export function Root({ children, tone, sunY }: { children: (s: { w: number; h: number }) => ReactNode; tone?: DioTone; sunY?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <div ref={ref} className="g-root" style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FB, color: C.ink }}>
      <GCss />
      <Dio tone={tone} sunY={sunY} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
    </div>
  )
}
