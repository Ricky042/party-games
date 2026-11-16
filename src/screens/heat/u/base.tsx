// Design O "Autumn Touge": the shared craft. A painted mountain pass at dusk (Scene: sky, sun, ridges, maple canopies, mist,
// a roadside arch, a winding road, falling leaves), lacquer / washi / brass surfaces, drift cars, lantern, dials, cards,
// brass buttons. Motion lives in ./autumn.css.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { HeatCard } from '../../../types/heat'
import './autumn.css'

export function useSize(ref: RefObject<HTMLElement | null>): { w: number; h: number } {
  const [s, setS] = useState({ w: 0, h: 0 })
  const seen = useRef<{ el: HTMLElement | null; ro: ResizeObserver | null }>({ el: null, ro: null })
  // runs every render: the element may mount later than the hook (children drawn after a first measure)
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
  useEffect(() => () => { seen.current.ro?.disconnect(); seen.current.el = null }, []) // StrictMode mounts twice: forget the element so the next render observes it again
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
export const FD = `'Cinzel', 'Forum', 'Figtree', serif`
export const FL = `'Barlow Condensed', 'Archivo Narrow', 'Figtree', system-ui, sans-serif`
export const FN = `'Bodoni Moda', 'Libre Caslon Display', serif`
export const FU = `'Figtree', system-ui, sans-serif`
export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

export const C = {
  ink: '#1D1626', inkSoft: '#5B4757', night: '#0B1F2E', teal: '#15394A', teal2: '#235468', violet: '#4B3A7A', plum: '#2A1730',
  maple: '#C8321F', maple2: '#E04A2C', orange: '#E8782A', gold: '#F2B83A', ginkgo: '#F7D452', amber: '#FFB45E', pink: '#F08FA6',
  lacq: '#3B0F14', lacqLit: '#6A1D22', lacqDeep: '#1C0709', brass: '#D4A94E', brassLit: '#FBE6A2', brassDeep: '#7A5A18',
  washi: '#F7EBD0', washiDeep: '#E6D2A6', cream: '#FFF6E2', moss: '#5C7A55', jade: '#2E9E7C', red: '#E2412B', slate: '#2C3B4A',
} as const
export const CAR_COLORS = ['#E2412B', '#3E8FE0', '#F2B83A', '#2DB99A', '#D8559B', '#EFE7D4'] as const
export const colorOf = (i: number) => CAR_COLORS[((i % 6) + 6) % 6]

/* ------------------------------------------------------------------ surfaces */

const fibres = `repeating-linear-gradient(17deg, rgba(120,80,30,.05) 0 1px, transparent 1px 5px), repeating-linear-gradient(-63deg, rgba(120,80,30,.04) 0 1px, transparent 1px 7px)`
const woodgrain = `repeating-linear-gradient(92deg, rgba(255,170,130,.045) 0 1px, transparent 1px 6px), repeating-linear-gradient(88deg, rgba(0,0,0,.08) 0 2px, transparent 2px 11px)`

/** Red-black lacquer, glossy, with a thin brass line just inside the edge (draw it with <Brassline>). */
export const lacquerStyle: CSSProperties = {
  background: `linear-gradient(172deg, rgba(255,255,255,.16) 0, rgba(255,255,255,0) 22%), ${woodgrain}, radial-gradient(130% 110% at 20% 0%, ${C.lacqLit}, ${C.lacq} 50%, ${C.lacqDeep})`,
  borderRadius: 16, color: C.cream,
  boxShadow: `0 4px 0 ${C.lacqDeep}, 0 14px 26px rgba(6,10,30,.55), inset 0 1.5px 0 rgba(255,190,150,.35), inset 0 -10px 18px rgba(0,0,0,.35)`,
}
/** Washi paper: warm cream with visible fibres. */
export const washiStyle: CSSProperties = {
  background: `${fibres}, radial-gradient(130% 100% at 22% 0%, ${C.cream}, ${C.washi} 55%, ${C.washiDeep})`,
  borderRadius: 14, color: C.ink,
  boxShadow: `0 3px 0 rgba(90,50,20,.5), 0 12px 22px rgba(6,10,30,.45), inset 0 0 0 1.5px rgba(180,130,60,.4)`,
}
/** A lantern-lit brass plate. */
export const brassStyle: CSSProperties = {
  background: `linear-gradient(180deg, rgba(255,255,255,.4), rgba(255,255,255,0) 40%, rgba(70,40,0,.2)), linear-gradient(${C.brassLit}, ${C.brass} 55%, ${C.brassDeep})`,
  borderRadius: 12, color: '#2D1A05',
  boxShadow: `0 3px 0 ${C.brassDeep}, 0 10px 18px rgba(6,10,30,.5), inset 0 1.5px 0 rgba(255,255,255,.8), inset 0 0 0 1px rgba(90,55,5,.4)`,
}
/** Thin brass border drawn just inside a lacquer panel. */
export const Brassline = ({ inset = 4, radius = 12, color = 'rgba(232,190,100,.55)' }: { inset?: number; radius?: number; color?: string }) => (
  <i style={{ position: 'absolute', inset, borderRadius: radius, border: `1.2px solid ${color}`, pointerEvents: 'none' }} />
)
export const Stud = ({ style }: { style?: CSSProperties }) => (
  <i style={{ position: 'absolute', width: 7, height: 7, borderRadius: 7, background: 'radial-gradient(circle at 35% 30%, #FFF6C8, #D4A94E 50%, #6A4A10)', boxShadow: '0 1px 1px rgba(0,0,0,.6)', ...style }} />
)

/* ------------------------------------------------------------------ small art */

export const MAPLE = 'M0 -11 L2.3 -6.4 L6.4 -8.6 L5.4 -3.4 L10.5 -2.4 L6.4 1.8 L8.4 6.6 L2.4 5.4 L1 10.5 L0 6.6 L-1 10.5 L-2.4 5.4 L-8.4 6.6 L-6.4 1.8 L-10.5 -2.4 L-5.4 -3.4 L-6.4 -8.6 L-2.3 -6.4Z'
export const GINKGO = 'M0 9 L-1.2 2.5 Q-11 0.5 -10 -7 Q-5 -11 0 -8.4 Q5 -11 10 -7 Q11 0.5 1.2 2.5Z'

export function Leaf({ kind = 'maple', color, size = 16 }: { kind?: 'maple' | 'ginkgo'; color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24">
      <path d={kind === 'maple' ? MAPLE : GINKGO} fill={color} stroke="rgba(60,10,10,.35)" strokeWidth=".7" strokeLinejoin="round" />
      <path d={kind === 'maple' ? 'M0 8V-8M0 0L-5 -4M0 0L5 -4' : 'M0 9V-3M0 2L-5 -4M0 2L5 -4'} stroke="rgba(255,235,190,.5)" strokeWidth=".8" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function Flame({ size = 22, hot = true, still }: { size?: number; hot?: boolean; still?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 24 28" style={{ display: 'block', overflow: 'visible' }}>
      <defs><linearGradient id={`fl${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={hot ? '#E2301B' : '#C8501F'} /><stop offset=".55" stopColor="#FF9A2E" /><stop offset="1" stopColor="#FFE680" /></linearGradient></defs>
      <g className={still ? undefined : 'ao-flame'}>
        <path d="M12 1c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 1.6-5 3-6.6C9 11 10 12 11 12c-1.2-3.4-.6-7 1-11z" fill={`url(#fl${id})`} />
        <path d="M12 12c.6 3 3.6 4.4 3.6 7.6a3.6 3.6 0 0 1-7.2 0c0-2 1.2-3 2-4.4.5.8 1 1.2 1.6 1.2-.6-1.6-.4-3.2 0-4.4z" fill="#FFF6D6" opacity=".95" />
      </g>
    </svg>
  )
}
export const Snow = ({ size = 20, color = '#DFF3FF' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" /></svg>
)
export const Chevrons = ({ size = 22, color = C.ink }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6l7 6-7 6M12 6l7 6-7 6" /></svg>
)
export const Pulse = ({ size = 22, color = C.ink }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 13h4l2.5-7 4 14 3-9 1.5 2H22" /></svg>
)

/** A paper lantern that swings on its cord and breathes light. */
export function Lantern({ size = 30, hue = C.maple2, cord = 14, delay = 0, style }: { size?: number; hue?: string; cord?: number; delay?: number; style?: CSSProperties }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className="ao-swing" style={{ position: 'absolute', width: size, height: cord + size * 1.25, ['--dl' as string]: `${delay}s`, ['--d' as string]: `${3.2 + (delay % 1.3)}s`, pointerEvents: 'none', ...style }}>
      <i style={{ position: 'absolute', left: '50%', top: 0, width: 1.2, height: cord, background: '#2A1A12' }} />
      <i className="ao-lit" style={{ position: 'absolute', left: '50%', top: cord + size * 0.6, width: size * 2.6, height: size * 2.6, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,190,100,.5), rgba(255,140,70,0) 68%)', ['--dl' as string]: `${delay}s` }} />
      <svg width={size} height={size * 1.25} viewBox="0 0 24 30" style={{ position: 'absolute', left: 0, top: cord }}>
        <defs><radialGradient id={`ln${id}`} cx=".5" cy=".5" r=".6"><stop offset="0" stopColor="#FFF0B8" /><stop offset=".55" stopColor={hue} /><stop offset="1" stopColor="#7A1C10" /></radialGradient></defs>
        <rect x="7" y="1" width="10" height="3" rx="1" fill="#2A1A12" />
        <path d="M7 4 Q-1 15 7 26 H17 Q25 15 17 4Z" fill={`url(#ln${id})`} stroke="#4A1208" strokeWidth=".8" />
        <path d="M7 9H17M5 15H19M7 21H17" stroke="rgba(80,15,5,.45)" strokeWidth=".7" />
        <rect x="7" y="26" width="10" height="3" rx="1" fill="#2A1A12" />
      </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ cars */

/** A touge drift car from above, nose up, in a 5 x 10 box centred on 0,0: low coupe, livery stripe, lit headlights. */
export function CarShape({ color, number }: { color: string; number?: number }) {
  return (
    <g>
      <ellipse cx="0.5" cy="1.2" rx="3.3" ry="5.5" fill="rgba(10,10,40,.4)" />
      {[[-2.65, -3], [2.65, -3], [-2.75, 3.3], [2.75, 3.3]].map(([x, y], i) => <rect key={i} x={x - 0.7} y={y - 1.25} width="1.4" height="2.5" rx=".55" fill="#120D1C" />)}
      <path d="M-2.1 -4.7 Q0 -5.8 2.1 -4.7 L2.55 -2 L2.45 3.5 Q2.4 4.8 0 4.9 Q-2.4 4.8 -2.45 3.5 L-2.55 -2 Z" fill={color} stroke="rgba(25,8,30,.6)" strokeWidth=".3" />
      <path d="M-1.9 -4.2 Q0 -5 1.9 -4.2 L1.95 -2.7 L-1.95 -2.7Z" fill="rgba(255,255,255,.3)" />
      <path d="M-1.65 -1.8 L1.65 -1.8 L1.4 0.8 L-1.4 0.8Z" fill="#17162E" /><path d="M-1.5 -1.6 L-.1 -1.6 L-.6 .2 L-1.2 .2Z" fill="rgba(255,255,255,.3)" />
      <rect x="-.45" y="-4.6" width=".9" height="9.4" fill="rgba(255,244,220,.55)" /><rect x="-.9" y="-4.6" width=".25" height="9.4" fill="rgba(30,8,20,.3)" />
      <path d="M-2.5 4 H2.5 V4.7 Q0 5.1 -2.5 4.7Z" fill="rgba(20,8,24,.85)" />
      <circle cx="0" cy="2.4" r="1.1" fill="#FFF6E2" opacity=".95" />
      {number !== undefined && <text x="0" y="2.85" textAnchor="middle" fontFamily={FL} fontWeight={800} fontSize="1.55" fill="#1D1626">{number}</text>}
      <ellipse cx="-1.55" cy="-4.8" rx=".55" ry=".35" fill="#FFF3B0" /><ellipse cx="1.55" cy="-4.8" rx=".55" ry=".35" fill="#FFF3B0" />
    </g>
  )
}
export const CarIcon = ({ color, size = 20 }: { color: string; size?: number }) => (
  <svg width={size * 0.58} height={size} viewBox="-3.4 -6.4 6.8 12.8" style={{ display: 'block', flex: 'none', overflow: 'visible' }}><CarShape color={color} /></svg>
)

/* ------------------------------------------------------------------ the painted pass */

const TILE = 600
const LEAF = ['#C8321F', '#E04A2C', '#E8782A', '#F2B83A', '#F7D452', '#B3261E', '#D95F2A']

function ridge(seed: number, vbH: number, base: number, amp: number, n: number, plateau?: [number, number, number]): string {
  const r = seeded(seed)
  const ys: number[] = []
  for (let i = 0; i < n; i++) ys.push(base - amp * (0.2 + 0.8 * r()))
  ys.push(ys[0])
  let d = `M0 ${vbH}L0 ${ys[0]}`
  for (let i = 1; i <= n; i++) {
    const x0 = ((i - 1) / n) * TILE, x1 = (i / n) * TILE
    const peak = Math.min(ys[i - 1], ys[i]) - amp * (0.15 + 0.35 * r())
    d += `Q${x0 + (x1 - x0) * 0.45} ${peak} ${x1} ${ys[i]}`
  }
  void plateau
  return `${d}L${TILE} ${vbH}Z`
}

function trees(seed: number, baseY: number, rMin: number, rMax: number, count: number, tone: 'far' | 'near', trunk = true): ReactNode[] {
  const r = seeded(seed)
  const out: ReactNode[] = []
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.3 + r() * 0.5) / count) * TILE
    const R = rMin + r() * (rMax - rMin)
    const y = baseY - R * (0.7 + r() * 0.5)
    const c1 = LEAF[Math.floor(r() * LEAF.length)]
    const c2 = LEAF[Math.floor(r() * LEAF.length)]
    const far = tone === 'far'
    out.push(
      <g key={i} opacity={far ? 0.85 : 1}>
        {trunk && <path d={`M${x - R * 0.06} ${baseY + R * 0.4} L${x - R * 0.04} ${y + R * 0.4} L${x + R * 0.04} ${y + R * 0.4} L${x + R * 0.07} ${baseY + R * 0.4}Z`} fill={far ? '#4B2A3E' : '#2A1418'} />}
        <circle cx={x} cy={y + R * 0.12} r={R * 0.95} fill={far ? '#6B2C46' : '#5A1818'} />
        <circle cx={x - R * 0.5} cy={y + R * 0.2} r={R * 0.62} fill={c1} />
        <circle cx={x + R * 0.5} cy={y + R * 0.15} r={R * 0.66} fill={c2} />
        <circle cx={x} cy={y - R * 0.22} r={R * 0.7} fill={c1} />
        <circle cx={x + R * 0.3} cy={y - R * 0.38} r={R * 0.42} fill={far ? '#FFB86E' : '#FFD46A'} opacity=".78" />
        <circle cx={x + R * 0.12} cy={y + R * 0.1} r={R * 0.28} fill="rgba(255,236,170,.35)" />
      </g>,
    )
  }
  return out
}

export interface SceneProps { horizon?: number; dim?: number; sunX?: number; arch?: boolean }

/** The full-bleed painted backdrop. Fills its parent. */
export function Scene({ horizon = 0.3, dim = 0.3, sunX = 0.7, arch = true }: SceneProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const uid = useId().replace(/:/g, '')
  const far = useMemo(() => ridge(5, 120, 118, 78, 7), [])
  const mid = useMemo(() => ridge(17, 150, 148, 86, 6), [])
  const hills = useMemo(() => ridge(31, 100, 98, 40, 5), [])
  const farTrees = useMemo(() => trees(7, 70, 9, 15, 15, 'far', false), [])
  const nearTrees = useMemo(() => trees(23, 74, 13, 22, 16, 'near'), [])
  const stars = useMemo(() => { const r = seeded(3); return Array.from({ length: 22 }, () => ({ x: r(), y: r() * 0.55, d: 2.5 + r() * 4, dl: -r() * 5 })) }, [])
  const hz = h * horizon
  const sunR = Math.max(34, Math.min(w * 0.16, hz * 0.5))
  const farH = Math.min(hz * 0.62, 130), midH = Math.min(hz * 0.75, 160)
  const tile = (inner: ReactNode, vbH: number, height: number, top: number, dur: number, opacity = 1) => {
    const tw = (TILE * height) / vbH
    const n = Math.ceil(w / tw) + 1
    return (
      <div className="ao-drift" style={{ top, height, opacity, ['--d' as string]: `${dur}s`, ['--tw' as string]: `${tw}px` }}>
        {Array.from({ length: n }, (_, i) => <svg key={i} width={tw} height={height} viewBox={`0 0 ${TILE} ${vbH}`} style={{ flex: 'none', display: 'block' }}>{inner}</svg>)}
      </div>
    )
  }
  const treeH = Math.min(h * 0.17, 150), farTreeH = Math.min(hz * 0.4, 70)
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.night, pointerEvents: 'none' }} aria-hidden>
      {w > 0 && (
        <>
          <svg width="0" height="0" style={{ position: 'absolute' }}><defs>
            <linearGradient id={`fm${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3C4F87" /><stop offset=".7" stopColor="#B86A98" /><stop offset="1" stopColor="#F2A58E" /></linearGradient>
            <linearGradient id={`mm${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1F4660" /><stop offset=".6" stopColor="#58588A" /><stop offset="1" stopColor="#C77A98" /></linearGradient>
            <linearGradient id={`hl${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A3C4C" /><stop offset="1" stopColor="#4A3A66" /></linearGradient>
          </defs></svg>
          {/* teal-and-ink sky into a low pink-violet sunset */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hz + 4, background: 'linear-gradient(180deg, #081826 0%, #123246 24%, #3D3E7C 50%, #A4578F 72%, #F08C93 90%, #FFC48A 100%)' }} />
          {stars.map((s, i) => <i key={i} className="ao-star" style={{ left: `${s.x * 100}%`, top: s.y * hz, ['--d' as string]: `${s.d}s`, ['--dl' as string]: `${s.dl}s` }} />)}
          <div className="ao-glow" style={{ left: w * sunX, top: hz * 0.9, width: sunR * 5.2, height: sunR * 5.2, background: 'radial-gradient(circle, rgba(255,214,150,.8) 0%, rgba(255,140,120,.36) 30%, rgba(240,100,140,0) 66%)' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hz + 4, overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: w * sunX - sunR, top: hz * 0.9 - sunR, width: sunR * 2, height: sunR * 2, borderRadius: '50%', background: 'radial-gradient(circle at 42% 38%, #FFF4D0 0%, #FFD39A 40%, #FF9A78 80%, #F0707E 100%)', boxShadow: '0 0 34px 10px rgba(255,170,130,.6)' }} />
            {[0, 1, 2].map((i) => <i key={i} className="ao-cloud" style={{ left: `${-10 + i * 38}%`, top: hz * (0.3 + i * 0.17), width: w * (0.6 - i * 0.08), height: 8 + i * 3, background: `linear-gradient(90deg, transparent, rgba(255,${170 + i * 20},${170 + i * 10},${0.42 - i * 0.07}), transparent)`, filter: 'blur(2px)', ['--d' as string]: `${70 + i * 25}s`, ['--dl' as string]: `${-i * 17}s` }} />)}
          </div>
          {tile(<path d={far} fill={`url(#fm${uid})`} />, 120, farH, hz - farH + 1, 320)}
          {tile(<g>{farTrees}</g>, 70, farTreeH, hz - farTreeH * 0.55, 260, 0.9)}
          {/* the mid ridge, with the roadside arch and stone lanterns lit on the shoulder */}
          {tile(
            <g>
              <path d={mid} fill={`url(#mm${uid})`} />
              {arch && (
                <g transform="translate(402 86)">
                  <ellipse cx="0" cy="62" rx="70" ry="64" fill="#244A60" />
                  <g fill="#D03A2A" stroke="#5A0F0A" strokeWidth=".8">
                    <rect x="-26" y="-6" width="5.5" height="58" /><rect x="20.5" y="-6" width="5.5" height="58" />
                    <path d="M-36 -10 Q0 -2 36 -10 L38 -17 Q0 -9 -38 -17Z" /><rect x="-28" y="3" width="56" height="4.5" />
                  </g>
                  <path d="M-36 -10 Q0 -2 36 -10" stroke="#FFC48A" strokeOpacity=".5" fill="none" strokeWidth="1" />
                  {[-44, 44].map((x) => <g key={x} transform={`translate(${x} 34)`}><rect x="-3" y="0" width="6" height="18" fill="#3A3A58" /><rect x="-6" y="-9" width="12" height="9" fill="#FFC66A" /><path d="M-8 -9 L0 -15 L8 -9Z" fill="#3A3A58" /></g>)}
                  <circle cx="-44" cy="25" r="16" fill="rgba(255,190,100,.28)" /><circle cx="44" cy="25" r="16" fill="rgba(255,190,100,.28)" />
                </g>
              )}
            </g>,
            150, midH, hz - midH + 2, 210,
          )}
          <div style={{ position: 'absolute', left: 0, right: 0, top: hz, bottom: 0, background: 'linear-gradient(180deg, #5E4A78 0%, #2E3E64 14%, #17303F 42%, #0E1E2C 78%, #0A1520 100%)' }} />
          {/* valley mist */}
          {[0, 1, 2].map((i) => <i key={i} className="ao-mist" style={{ top: hz - 14 + i * 12, height: 30 - i * 4, background: 'radial-gradient(ellipse at 50% 50%, rgba(246,196,214,.55), rgba(230,160,200,0) 70%)', ['--d' as string]: `${22 + i * 7}s`, ['--dl' as string]: `${-i * 6}s` }} />)}
          {tile(<path d={hills} fill={`url(#hl${uid})`} />, 100, Math.min(h * 0.12, 100), hz + 2, 150)}
          {tile(<g>{nearTrees}</g>, 100, Math.min(h * 0.13, 110), hz - Math.min(h * 0.13, 110) * 0.38, 100, 1)}
          {/* a roadside maple grove and a warm fog glow, so the gap between panels is never empty */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: h * 0.5, height: h * 0.3, background: 'radial-gradient(ellipse at 50% 60%, rgba(240,140,160,.3), rgba(240,140,160,0) 70%)' }} />
          {tile(<g>{trees(58, 150, 28, 44, 8, 'near')}</g>, 150, Math.min(h * 0.2, 200), h * 0.7 - Math.min(h * 0.2, 200), 120, 0.95)}
          {/* the road, winding down the pass */}
          <Road w={w} y0={hz + treeH * 0.55} h={h} uid={uid} />
          {tile(<g>{trees(41, 150, 26, 42, 7, 'near')}</g>, 150, treeH * 1.1, h - treeH * 0.95, 70, 0.95)}
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: hz + treeH * 0.4, background: `linear-gradient(180deg, rgba(8,16,28,0), rgba(8,16,28,${dim * 0.5}) 55%, rgba(8,16,28,${dim + 0.1}))` }} />
          <i className="ao-mist" style={{ top: hz + treeH * 0.3, height: 34, background: 'radial-gradient(ellipse at 50% 50%, rgba(255,200,220,.5), rgba(255,200,220,0) 70%)', ['--d' as string]: '30s' }} />
          <Leaves w={w} h={h} count={18} seed={11} />
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 90% at 50% 40%, rgba(0,0,0,0) 55%, rgba(5,8,24,.55) 100%)' }} />
        </>
      )}
    </div>
  )
}

/** Swirling leaves. `front` ones are larger and sit above the panels. */
export function Leaves({ w, h, count, seed, front }: { w: number; h: number; count: number; seed: number; front?: boolean }) {
  const items = useMemo(() => {
    const r = seeded(seed)
    return Array.from({ length: count }, (_, i) => ({
      x: r() * w, d: front ? 11 + r() * 8 : 9 + r() * 12, dl: -r() * 20, sw: 14 + r() * 34, sd: 2.2 + r() * 2.6, td: 3 + r() * 4,
      dx: -(60 + r() * 220), size: front ? 18 + r() * 12 : 9 + r() * 12, c: LEAF[i % LEAF.length], k: (i % 3 === 2 ? 'ginkgo' : 'maple') as 'maple' | 'ginkgo', r0: r() * 360, y: r() * h,
    }))
  }, [w, h, count, seed, front])
  return (
    <>
      {items.map((l, i) => (
        <div key={i} className="ao-leaf" style={{ left: l.x, ['--H' as string]: `${h + 60}px`, ['--dx' as string]: `${l.dx}px`, ['--d' as string]: `${l.d}s`, ['--dl' as string]: `${l.dl}s`, ['--y' as string]: `${l.y}px`, ['--r0' as string]: `${l.r0}deg`, ['--sw' as string]: `${l.sw}px`, ['--sd' as string]: `${l.sd}s`, ['--td' as string]: `${l.td}s`, opacity: front ? 0.9 : 0.8, pointerEvents: 'none' }}>
          <i><Leaf kind={l.k} color={l.c} size={l.size} /></i>
        </div>
      ))}
    </>
  )
}

/** A hairpin road laid down the lower half of the backdrop, in perspective, with guard rail and moving centre line. */
function Road({ w, y0, h, uid }: { w: number; y0: number; h: number; uid: string }) {
  const H = h - y0
  if (H < 40) return null
  const N = 28
  const cx = (t: number) => w * (0.5 + 0.34 * Math.sin(t * 6.3 + 0.9) * (0.25 + t))
  const hw = (t: number) => 4 + t * w * 0.2
  const py = (t: number) => y0 + H * t ** 1.4
  const L: string[] = [], R: string[] = [], Cn: string[] = [], GL: string[] = [], GR: string[] = [], posts: ReactNode[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = cx(t), y = py(t), q = hw(t)
    L.push(`${x - q},${y}`); R.push(`${x + q},${y}`); Cn.push(`${x},${y}`)
    GL.push(`${x - q * 1.18 - 2},${y - 2 - t * 5}`); GR.push(`${x + q * 1.18 + 2},${y - 2 - t * 5}`)
    if (i % 4 === 2) for (const s of [-1, 1]) posts.push(<g key={`l${i}${s}`}><circle cx={x + s * (q * 1.18 + 2)} cy={y - 6 - t * 8} r={6 + t * 10} fill="rgba(255,176,90,.22)" /><circle cx={x + s * (q * 1.18 + 2)} cy={y - 6 - t * 8} r={1.6 + t * 2.4} fill="#FFD27A" /></g>)
    if (i % 2 === 0 && i > 1) for (const s of [-1, 1]) posts.push(<line key={`${i}${s}`} x1={x + s * (q * 1.18 + 2)} y1={y - 2 - t * 5} x2={x + s * (q * 1.18 + 2)} y2={y + 2 + t * 5} stroke="#C9D3DC" strokeWidth={1 + t * 2} strokeOpacity=".7" />)
  }
  return (
    <svg style={{ position: 'absolute', left: 0, top: 0 }} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <defs><linearGradient id={`rd${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={y0} x2="0" y2={h}><stop offset="0" stopColor="#6C5C86" /><stop offset=".35" stopColor="#34405C" /><stop offset="1" stopColor="#1B2638" /></linearGradient></defs>
      <polygon points={`${L.join(' ')} ${R.slice().reverse().join(' ')}`} fill={`url(#rd${uid})`} />
      <polyline points={L.join(' ')} fill="none" stroke="#E9D9B0" strokeOpacity=".55" strokeWidth="1.4" />
      <polyline points={R.join(' ')} fill="none" stroke="#E9D9B0" strokeOpacity=".55" strokeWidth="1.4" />
      {posts}
      <polyline points={GL.join(' ')} fill="none" stroke="#DCE4EA" strokeOpacity=".6" strokeWidth="2.2" />
      <polyline points={GR.join(' ')} fill="none" stroke="#DCE4EA" strokeOpacity=".6" strokeWidth="2.2" />
      <polyline className="ao-roadline" points={Cn.join(' ')} fill="none" stroke="#FFC866" strokeOpacity=".7" strokeWidth="2" strokeDasharray="14 16" />
    </svg>
  )
}

/* ------------------------------------------------------------------ a washi gauge with a springing needle */

export function Dial({ value, max, size, label, display, sub, redTo, range, glow }: { value: number; max: number; size: number; label: string; display: string; sub?: string; redTo?: number; range?: [number, number]; glow?: boolean }) {
  const id = useId().replace(/:/g, '')
  const A0 = -130, A1 = 130
  const ang = (v: number) => A0 + (Math.max(0, Math.min(max, v)) / max) * (A1 - A0)
  const pol = (a: number, r: number) => [50 + r * Math.sin((a * Math.PI) / 180), 50 - r * Math.cos((a * Math.PI) / 180)] as const
  const arc = (a: number, b: number, r: number) => { const [x0, y0] = pol(a, r), [x1, y1] = pol(b, r); return `M${x0} ${y0}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1} ${y1}` }
  const major = max > 8 ? max / 4 : 1
  const ticks: number[] = []
  for (let v = 0; v <= max + 0.001; v += max > 8 ? max / 20 : 1) ticks.push(v)
  return (
    <div style={{ width: size, flex: 'none', position: 'relative', textAlign: 'center' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <radialGradient id={`bz${id}`} cx=".3" cy=".22" r=".95"><stop offset="0" stopColor="#FFF4C8" /><stop offset=".4" stopColor="#D4A94E" /><stop offset="1" stopColor="#5E4210" /></radialGradient>
          <radialGradient id={`fc${id}`} cx=".5" cy=".38" r=".75"><stop offset="0" stopColor="#FFF8E6" /><stop offset="1" stopColor="#E3CD9C" /></radialGradient>
        </defs>
        {glow && <circle cx="50" cy="50" r="52" fill="rgba(255,170,90,.28)" />}
        <circle cx="50" cy="52" r="48" fill="rgba(5,8,24,.5)" />
        <circle cx="50" cy="50" r="48" fill={`url(#bz${id})`} />
        <circle cx="50" cy="50" r="43" fill="#2A1318" />
        <circle cx="50" cy="50" r="41" fill={`url(#fc${id})`} />
        {redTo !== undefined && <path d={arc(A0, ang(redTo), 36)} fill="none" stroke={C.maple2} strokeWidth="4.2" strokeLinecap="round" opacity=".9" />}
        {range && range[1] > range[0] && <path d={arc(ang(range[0]), ang(range[1]), 33)} fill="none" stroke="#2E9E7C" strokeOpacity=".85" strokeWidth="3.6" strokeLinecap="round" />}
        {ticks.map((v, i) => { const M = Number.isInteger(v / major); const [x0, y0] = pol(ang(v), 38.5), [x1, y1] = pol(ang(v), M ? 31 : 34.6); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={M ? C.ink : 'rgba(29,22,38,.55)'} strokeWidth={M ? 1.7 : 1} strokeLinecap="round" /> })}
        <circle cx="50" cy="34" r="0" />
        <text x="50" y="72" textAnchor="middle" fontFamily={FN} fontWeight={800} fontSize={sub ? 16 : 21} fill={C.ink}>{display}</text>
        <text x="50" y="84.5" textAnchor="middle" fontFamily={FD} fontWeight={700} fontSize="7.4" fill={C.maple} style={{ letterSpacing: 1.6 }}>{label}</text>
        <g className="ao-needle" style={{ transform: `rotate(${ang(value)}deg)` }}>
          <path d="M48.5 57 L50 13 L51.5 57Z" fill="#D12A18" /><path d="M50 13 L51.5 57 H50Z" fill="#8A1408" />
        </g>
        <circle cx="50" cy="50" r="5.6" fill="#2A1318" stroke="#D4A94E" strokeWidth="1.8" /><circle cx="49" cy="49" r="1.6" fill="rgba(255,255,255,.7)" />
        <path d="M13 38 A40 40 0 0 1 48 10" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ cards */

const FACE: Record<string, { top: string; bot: string; num: string; seal: string }> = {
  s1: { top: '#F6EED6', bot: '#DCE0B8', num: '#4E6A44', seal: '#8FB07A' },
  s2: { top: '#FBF0C4', bot: '#F0D36C', num: '#7A5A08', seal: '#F2B83A' },
  s3: { top: '#FCE2BC', bot: '#EE9A52', num: '#7C310C', seal: '#E8782A' },
  s4: { top: '#F9C9B0', bot: '#D4452E', num: '#FFF4DC', seal: '#8A1A12' },
}

/** One card: washi for speed (the maple deepens with speed), a brass plate for the 0 and 5 upgrades, a black lacquer Heat card, a red lightning Stress card. */
export function HeatCardFace({ kind, w, selected, order, dim, delay = 0, rot = 0, onClick, still, lift = 0 }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; delay?: number; rot?: number; onClick?: () => void; still?: boolean; lift?: number }) {
  const h = Math.round(w * 1.42)
  const f = FACE[kind]
  const big = w >= 40
  const num = kind === 'u0' ? '0' : kind === 'u5' ? '5' : kind.startsWith('s') ? kind.slice(1) : ''
  const r = w * 0.12
  const metal = kind === 'u0' || kind === 'u5'
  const inner: ReactNode = (() => {
    if (kind === 'H') return (
      <>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(90% 70% at 50% 64%, rgba(255,120,40,.6), transparent 70%)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: '15%', display: 'flex', justifyContent: 'center' }}><Flame size={w * 0.56} still={still} /></div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '10%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.17, letterSpacing: 1.6, color: '#FFE0A8' }}>HEAT</div>}
      </>
    )
    if (kind === 'X') return (
      <>
        <svg viewBox="0 0 40 52" style={{ position: 'absolute', left: '22%', top: '9%', width: '56%', height: '46%' }}>
          <path d="M23 1 L11 27 L20 27 L15 51 L31 21 L22 21 L28 1Z" fill="#FFD460" stroke="#FFF6D6" strokeWidth=".8" strokeLinejoin="round" />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '56%', textAlign: 'center', fontFamily: FN, fontWeight: 800, fontSize: w * 0.3, lineHeight: 1, color: '#FFF1C8' }}>?</div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '9%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.15, letterSpacing: 1.4, color: '#FFD9A0' }}>STRESS</div>}
      </>
    )
    return (
      <>
        {!metal && <div style={{ position: 'absolute', left: '50%', top: '47%', width: w * 0.82, height: w * 0.82, marginLeft: -w * 0.41, marginTop: -w * 0.41, borderRadius: '50%', background: f.seal, opacity: kind === 's4' ? 0.45 : 0.28 }} />}
        {metal && <><Stud style={{ left: 3, top: 3, transform: 'scale(.8)' }} /><Stud style={{ right: 3, top: 3, transform: 'scale(.8)' }} /><Stud style={{ left: 3, bottom: 3, transform: 'scale(.8)' }} /><Stud style={{ right: 3, bottom: 3, transform: 'scale(.8)' }} /></>}
        {!metal && <div style={{ position: 'absolute', left: w * 0.06, top: h * 0.04 }}><Leaf kind={kind === 's2' ? 'ginkgo' : 'maple'} color={f.seal} size={w * 0.22} /></div>}
        <div style={{ position: 'absolute', left: 0, right: 0, top: '15%', textAlign: 'center', fontFamily: FN, fontWeight: 800, fontSize: w * 0.76, lineHeight: 1, color: metal ? '#2C2210' : f.num, textShadow: metal ? '0 1px 0 rgba(255,255,255,.7)' : kind === 's4' ? '0 2px 0 rgba(0,0,0,.4)' : '0 2px 0 rgba(255,255,255,.4)' }}>{num}</div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '8%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.13, letterSpacing: 1.8, color: metal ? '#5A3E08' : f.num, opacity: 0.8 }}>{metal ? 'UPGRADE' : 'SPEED'}</div>}
      </>
    )
  })()
  const bg = kind === 'H' ? 'linear-gradient(180deg, #34121A, #0D0509)' : kind === 'X' ? 'linear-gradient(180deg, #B52B22, #5A0F18)' : metal ? `linear-gradient(135deg, ${C.brassLit}, ${C.brass} 55%, ${C.brassDeep})` : `${fibres}, linear-gradient(180deg, ${f.top}, ${f.bot})`
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className={still ? undefined : 'ao-card'} aria-label={`card ${kind}`}
      style={{ ['--i' as string]: delay, ['--rot' as string]: `${rot}deg`, ['--ty' as string]: `${selected ? -Math.max(10, w * 0.28) : lift}px`, position: 'relative', width: w, height: h, flex: 'none', padding: 0, border: 0, background: 'none', cursor: onClick ? 'pointer' : 'default', transformOrigin: '50% 100%',
        transform: still ? `translateY(${selected ? -w * 0.28 : lift}px) rotate(${rot}deg)` : undefined, zIndex: selected ? 5 : 1, filter: dim ? 'saturate(.35) brightness(.65)' : undefined }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: r, background: bg, overflow: 'hidden',
        boxShadow: selected ? `0 0 0 2.5px ${C.brassLit}, 0 0 22px 6px rgba(255,170,80,.75), 0 10px 14px rgba(6,10,30,.5)` : `0 0 0 1.5px ${kind === 'H' || kind === 'X' ? '#D4A94E' : C.lacqDeep}, 0 4px 6px rgba(6,10,30,.5), inset 0 0 0 ${Math.max(2, w * 0.045)}px ${kind === 'H' || kind === 'X' ? 'rgba(212,169,78,.0)' : 'rgba(212,169,78,.0)'}` }}>
        {inner}
        <i style={{ position: 'absolute', inset: Math.max(2.5, w * 0.05), borderRadius: Math.max(2, r - 2), border: `1px solid ${metal ? 'rgba(90,55,5,.55)' : 'rgba(212,169,78,.8)'}`, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 40% at 25% 8%, rgba(255,255,255,.32), transparent 70%)', pointerEvents: 'none' }} />
      </div>
      {selected && order !== undefined && order > 0 && <span style={{ position: 'absolute', top: -7, right: -4, width: 18, height: 18, borderRadius: 18, background: C.maple, color: C.cream, fontFamily: FL, fontWeight: 800, fontSize: 12, lineHeight: '18px', textAlign: 'center', boxShadow: `0 0 0 1.5px ${C.brassLit}, 0 0 8px rgba(255,150,80,.9)`, zIndex: 2 }}>{order}</span>}
    </button>
  )
}

/* ------------------------------------------------------------------ buttons */

export function BrassButton({ children, big, tone = 'sun', disabled, onClick, style }: { children: ReactNode; big?: boolean; tone?: 'sun' | 'jade' | 'lacquer' | 'slate'; disabled?: boolean; onClick?: () => void; style?: CSSProperties }) {
  const bg = tone === 'sun' ? `linear-gradient(180deg, #FFF0B8, ${C.brass} 48%, #B8862A)` : tone === 'jade' ? 'linear-gradient(180deg, #A8EBCF, #3DBB92 50%, #1D7D62)' : tone === 'lacquer' ? `linear-gradient(180deg, ${C.lacqLit}, ${C.lacq} 70%)` : 'linear-gradient(180deg, #8FA3B6, #55697C 60%, #36475A)'
  const edge = tone === 'sun' ? '#6E4A0C' : tone === 'jade' ? '#0C4A3A' : tone === 'lacquer' ? '#12040A' : '#1F2D3B'
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="ao-btn"
      style={{ position: 'relative', overflow: 'hidden', border: 0, borderRadius: big ? 16 : 12, minHeight: big ? 52 : 44, padding: big ? '0 20px' : '0 12px', fontFamily: FD, fontWeight: 800, fontSize: big ? 17 : 15, letterSpacing: big ? 1.4 : 0.8, textTransform: 'uppercase', cursor: disabled ? 'default' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: tone === 'lacquer' || tone === 'slate' ? C.brassLit : disabled ? '#7A7390' : tone === 'jade' ? '#06291F' : '#3A1A02', background: disabled ? 'linear-gradient(180deg, #6E6A86, #4A4668)' : bg,
        boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.4)' : `0 4px 0 ${edge}, 0 10px 18px rgba(6,10,30,.5), inset 0 1.5px 0 rgba(255,255,255,.75), inset 0 0 0 1px ${tone === 'lacquer' ? 'rgba(232,190,100,.5)' : 'rgba(255,255,255,.2)'}`, textShadow: disabled || tone === 'lacquer' || tone === 'slate' ? 'none' : '0 1px 0 rgba(255,255,255,.55)', ...style }}>
      {!disabled && tone === 'sun' && <span className="ao-sheen" />}
      <Stud style={{ left: 6, top: '50%', marginTop: -3.5, transform: 'scale(.75)' }} /><Stud style={{ right: 6, top: '50%', marginTop: -3.5, transform: 'scale(.75)' }} />
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>{children}</span>
    </button>
  )
}

/** A hairpin warning sign: a round lacquer plaque with a white rim and the Heat-free speed. */
export const Plaque = ({ n, size = 38, hot }: { n: number | string; size?: number; hot?: boolean }) => (
  <span className={hot ? 'ao-flash' : undefined} style={{ position: 'relative', width: size, height: size, flex: 'none', display: 'inline-block' }}>
    <svg width={size} height={size} viewBox="0 0 40 40"><circle cx="20" cy="20" r="18.5" fill="#FFF6E2" stroke="#1D1626" strokeWidth="1.4" /><circle cx="20" cy="20" r="15" fill="none" stroke="#D12A18" strokeWidth="3.6" /></svg>
    <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FN, fontWeight: 800, fontSize: size * 0.46, color: C.ink, lineHeight: 1 }}>{n}</span>
  </span>
)

export const sectionLabel: CSSProperties = { fontFamily: FD, fontWeight: 700, fontSize: 11, letterSpacing: 1.8, textTransform: 'uppercase' }
