// Design F "Painted Valley": the shared craft. Warm printed paper, painted hills, lacquered toy cars, a wooden dashboard
// with brass dials. Flat painted shapes with a little soft light, in the spirit of Tend's Valley Road.
import { useEffect, useId, useLayoutEffect, useRef, useMemo, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { HeatCard } from '../../../types/heat'

export const FD = `'Bricolage Grotesque', 'Figtree', system-ui, sans-serif`
export const FU = `'Figtree', system-ui, sans-serif`

export const P = {
  ink: '#2B2233', inkSoft: '#5A4B5C', cream: '#F7F1E3', paper: '#F3E7CE', paperDeep: '#E6D3AC', edge: '#D9C197',
  wood: '#8E5C3C', woodDark: '#5E3A28', woodDeep: '#3B2418', woodLit: '#B27D55',
  brass: '#D9A441', brassLit: '#F4D88A', brassDark: '#8F6A1E',
  gold: '#FFE27A', goldShadow: '#B98A10',
  red: '#E5524E', blue: '#4C9BD6', green: '#5FAE6C', plum: '#9A78B4', asphalt: '#6E6070', dirt: '#E7C39E', dirtDeep: '#C99A72',
} as const
export const CAR_COLORS = ['#E5524E', '#4C9BD6', '#F2B84B', '#5FAE6C', '#9A78B4', '#EF8A4B'] as const
export const SKY = ['#5E5AA6', '#7C63AE', '#A870B0', '#D27FA6', '#F09A92', '#F7B88C', '#FBD69A']

export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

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

/* ------------------------------------------------------------------ surfaces */

export const paperStyle: CSSProperties = {
  background: `radial-gradient(120% 90% at 20% 0%, #FBF6EA, ${P.cream} 55%, ${P.paper})`,
  border: `1.5px solid ${P.edge}`, borderRadius: 14,
  boxShadow: '0 3px 0 rgba(150,112,60,.35), 0 10px 20px rgba(46,30,70,.28)',
  color: P.ink,
}

export const woodStyle: CSSProperties = {
  background: `repeating-linear-gradient(92deg, rgba(40,20,10,.08) 0 1px, transparent 1px 9px), repeating-linear-gradient(88deg, rgba(255,230,190,.05) 0 3px, transparent 3px 17px), linear-gradient(${P.woodLit}, ${P.wood} 18%, ${P.woodDark})`,
  color: P.cream,
}

/** A brass screw head. */
export const Screw = ({ style }: { style?: CSSProperties }) => (
  <i style={{ position: 'absolute', width: 7, height: 7, borderRadius: 7, background: `radial-gradient(circle at 35% 30%, ${P.brassLit}, ${P.brass} 55%, ${P.brassDark})`, boxShadow: '0 1px 1px rgba(0,0,0,.45)', ...style }} />
)

export function Plate({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ ...paperStyle, ...style }}>{children}</div>
}

/* ------------------------------------------------------------------ toy cars */

/** A lacquered toy car seen from above, nose up, centred on 0,0 (about 6 wide, 10 tall). */
export function CarShape({ color, ring = true }: { color: string; ring?: boolean }) {
  return (
    <g>
      <ellipse cx={0.5} cy={1} rx={4} ry={6} fill="rgba(46,30,70,.28)" />
      {ring && <rect x={-3.5} y={-5.8} width={7} height={11.6} rx={2.6} fill={P.cream} />}
      <rect x={-3.5} y={-3.8} width={1.5} height={2.8} rx={0.6} fill={P.ink} />
      <rect x={2} y={-3.8} width={1.5} height={2.8} rx={0.6} fill={P.ink} />
      <rect x={-3.5} y={1.9} width={1.5} height={3} rx={0.6} fill={P.ink} />
      <rect x={2} y={1.9} width={1.5} height={3} rx={0.6} fill={P.ink} />
      <rect x={-2.5} y={-5} width={5} height={10} rx={2.2} fill={color} />
      <rect x={-0.5} y={-5} width={1} height={10} fill={P.cream} opacity={0.55} />
      <path d="M-1.8 -1.2 L1.8 -1.2 L1.4 1.2 L-1.4 1.2z" fill={P.ink} opacity={0.82} />
      <rect x={-2.6} y={3.9} width={5.2} height={1} rx={0.4} fill={P.ink} opacity={0.75} />
      <path d="M-2.1 -4 Q-2.1 -4.7 -1.2 -4.7 L-1.2 -2.6 Q-2.1 -2.6 -2.1 -4z" fill="#fff" opacity={0.35} />
    </g>
  )
}

export function CarIcon({ color, size = 28, rot = 0, style }: { color: string; size?: number; rot?: number; style?: CSSProperties }) {
  return (
    <svg width={size * 0.8} height={size} viewBox="-5.5 -7 11 14" style={{ display: 'block', overflow: 'visible', flex: 'none', transform: `rotate(${rot}deg)`, ...style }}>
      <CarShape color={color} />
    </svg>
  )
}

export const colorOf = (seat: number) => CAR_COLORS[seat % CAR_COLORS.length]

/* ------------------------------------------------------------------ icons */

export const Flame = ({ size = 14, color = P.red, style }: { size?: number; color?: string; style?: CSSProperties }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block', flex: 'none', ...style }}>
    <path d="M10 1.5c.8 3.2 4.6 5 4.6 9.6A4.6 4.6 0 0 1 10 17.5a4.6 4.6 0 0 1-4.6-4.6c0-1.9.9-3 1.7-3.9.2 1.4.9 2 1.6 2.2C8.4 8 8.9 4.2 10 1.5z" fill={color} />
    <path d="M10 10.2c.4 1.5 2 2.1 2 3.7a2 2 0 0 1-4 0c0-1.2.9-1.8 1.2-2.6.3.5.5.6.8.6-.1-.5 0-1.1 0-1.7z" fill={P.gold} />
  </svg>
)

const Speedo = ({ size = 12, color = P.ink }: { size?: number; color?: string }) => (
  <svg width={size} height={size * 0.75} viewBox="0 0 24 18" style={{ display: 'block' }}>
    <path d="M3 16A9 9 0 1 1 21 16" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" opacity={0.85} />
    <path d="M12 14L17 6" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
    <circle cx={12} cy={14} r={2.2} fill={color} />
  </svg>
)

const Knot = ({ size = 18, color = P.ink }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block' }}>
    <path d="M12 12c0-3 3-4 4.5-2.5S16 14 13 14.5 7.5 13 8 9.5 11 4 14.5 4.5 20 9 19 13.5" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <path d="M5 19l4-3M18 20l-3-3.5M4 12l3 .5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
  </svg>
)

/* ------------------------------------------------------------------ printed cards */

export const CARD_LOOK: Record<HeatCard, { tint: string; deep: string; big: string; name: string }> = {
  s1: { tint: '#CDEABC', deep: '#4E9A5C', big: '1', name: 'Speed' },
  s2: { tint: '#C6E4F4', deep: '#3C88C2', big: '2', name: 'Speed' },
  s3: { tint: '#FBE3AE', deep: '#C98A1E', big: '3', name: 'Speed' },
  s4: { tint: '#F6C4C1', deep: '#D2443F', big: '4', name: 'Speed' },
  u0: { tint: '#D9C2E3', deep: '#7A4A9A', big: '0', name: 'Upgrade' },
  u5: { tint: '#D9C2E3', deep: '#7A4A9A', big: '5', name: 'Upgrade' },
  H: { tint: '#F9CDB0', deep: '#D2442E', big: '', name: 'Heat' },
  X: { tint: '#D8D3DF', deep: '#5A4B7C', big: '', name: 'Stress' },
}

/** A warm printed card. `w` sets the size; everything inside scales with it. */
export function PrintedCard({ kind, w, selected, dim, order, style, onClick }: { kind: HeatCard; w: number; selected?: boolean; dim?: boolean; order?: number; style?: CSSProperties; onClick?: () => void }) {
  const L = CARD_LOOK[kind]
  const h = Math.round(w * 1.42)
  const hot = kind === 'H' || kind === 'X'
  return (
    <button
      onClick={onClick}
      aria-label={`${L.name} ${L.big}`}
      style={{
        position: 'relative', width: w, height: h, flex: 'none', padding: 0, borderRadius: w * 0.14, cursor: onClick ? 'pointer' : 'default',
        background: `linear-gradient(180deg, ${L.tint}, #FBF6EA 62%)`, border: `${Math.max(1.5, w * 0.035)}px solid ${selected ? P.gold : '#FFFBF0'}`,
        boxShadow: selected ? `0 0 0 2px ${P.goldShadow}, 0 ${w * 0.18}px ${w * 0.3}px rgba(46,30,70,.45)` : `0 2px 0 rgba(120,86,40,.4), 0 ${w * 0.1}px ${w * 0.2}px rgba(46,30,70,.3)`,
        transform: selected ? `translateY(${-w * 0.2}px)` : 'none', transition: 'transform .18s cubic-bezier(.3,1.4,.5,1), box-shadow .18s', opacity: dim ? 0.45 : 1,
        filter: dim ? 'saturate(.5)' : 'none', overflow: 'hidden', fontFamily: FD, color: L.deep, ...style,
      }}
    >
      <span style={{ position: 'absolute', inset: w * 0.06, borderRadius: w * 0.09, border: `1px solid ${L.deep}55` }} />
      <span style={{ position: 'absolute', top: w * 0.1, left: w * 0.13, fontSize: w * 0.2, fontWeight: 800, lineHeight: 1 }}>{hot ? '' : L.big}</span>
      <span style={{ position: 'absolute', top: '50%', left: 0, right: 0, textAlign: 'center', transform: 'translateY(-54%)', fontSize: hot ? 0 : w * 0.62, fontWeight: 800, lineHeight: 1, letterSpacing: -1 }}>{hot ? '' : L.big}</span>
      {kind === 'H' && <span style={{ position: 'absolute', left: 0, right: 0, top: '22%', display: 'flex', justifyContent: 'center' }}><Flame size={w * 0.62} /></span>}
      {kind === 'X' && <span style={{ position: 'absolute', left: 0, right: 0, top: '24%', display: 'flex', justifyContent: 'center' }}><Knot size={w * 0.6} color={L.deep} /></span>}
      <span style={{ position: 'absolute', left: 0, right: 0, bottom: w * 0.11, display: 'flex', justifyContent: 'center' }}>
        {kind[0] === 's' ? <Speedo size={w * 0.34} color={L.deep} /> : <span style={{ fontSize: w * 0.17, fontWeight: 800, letterSpacing: 0.6, textTransform: 'uppercase', opacity: 0.85 }}>{L.name}</span>}
      </span>
      {selected && order !== undefined && (
        <span style={{ position: 'absolute', top: -1, right: -1, width: w * 0.36, height: w * 0.36, borderRadius: '0 0 0 100%', background: P.gold, color: P.ink, fontSize: w * 0.2, fontWeight: 800, display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end', padding: `${w * 0.04}px ${w * 0.07}px` }}>{order}</span>
      )}
    </button>
  )
}

/* ------------------------------------------------------------------ brass dial */

export function Dial({ value, max, size, label, display, redFrom, ticks, sub }: { value: number; max: number; size: number; label: string; display: string; redFrom?: number; ticks?: number; sub?: boolean }) {
  const id = useId().replace(/:/g, '')
  const a0 = 135, sweep = 270
  const ang = (v: number) => ((a0 + (Math.max(0, Math.min(max, v)) / max) * sweep) * Math.PI) / 180
  const pt = (v: number, r: number): [number, number] => [50 + r * Math.cos(ang(v)), 50 + r * Math.sin(ang(v))]
  const n = ticks ?? max
  const [nx, ny] = pt(value, 31)
  const arc = (from: number, to: number, r: number) => {
    const [x1, y1] = pt(from, r), [x2, y2] = pt(to, r)
    return `M${x1} ${y1}A${r} ${r} 0 ${((to - from) / max) * sweep > 180 ? 1 : 0} 1 ${x2} ${y2}`
  }
  return (
    <div style={{ width: size, flex: 'none', textAlign: 'center' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', filter: 'drop-shadow(0 3px 3px rgba(20,8,0,.5))' }}>
        <defs>
          <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={P.brassLit} /><stop offset=".5" stopColor={P.brass} /><stop offset="1" stopColor={P.brassDark} /></linearGradient>
          <radialGradient id={`f${id}`} cx=".4" cy=".3" r=".9"><stop offset="0" stopColor="#FFFBEF" /><stop offset="1" stopColor="#E8D5AC" /></radialGradient>
        </defs>
        <circle cx={50} cy={50} r={49} fill={`url(#b${id})`} />
        <circle cx={50} cy={50} r={43} fill={P.woodDeep} />
        <circle cx={50} cy={50} r={41} fill={`url(#f${id})`} />
        {redFrom !== undefined && <path d={arc(redFrom, max, 37)} stroke={P.red} strokeWidth={4} fill="none" strokeLinecap="butt" opacity={0.85} />}
        {Array.from({ length: n + 1 }, (_, i) => {
          const v = (i / n) * max
          const [x1, y1] = pt(v, 33), [x2, y2] = pt(v, 38.5)
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={P.ink} strokeWidth={i % (n > 8 ? 5 : 1) === 0 ? 1.8 : 1} strokeLinecap="round" opacity={0.8} />
        })}
        <line x1={50} y1={50} x2={nx} y2={ny} stroke={P.red} strokeWidth={2.6} strokeLinecap="round" style={{ transition: 'all .35s cubic-bezier(.3,1.4,.5,1)' }} />
        <circle cx={50} cy={50} r={5} fill={`url(#b${id})`} stroke={P.brassDark} strokeWidth={0.8} />
        <text x={50} y={88.5} textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={8.5} fill={P.inkSoft} letterSpacing={1.4}>{label}</text>
        <rect x={27} y={56} width={46} height={20} rx={5} fill={P.woodDeep} opacity={0.94} />
        <text x={50} y={71.5} textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={sub ? 14 : 16.5} fill={P.gold}>{display}</text>
        <path d="M14 38A38 38 0 0 1 44 12" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.28} />
      </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ painted buttons */

export function PaintedButton({ children, onClick, disabled, tone = 'gold', style, big }: { children: ReactNode; onClick?: () => void; disabled?: boolean; tone?: 'gold' | 'green' | 'wood' | 'red' | 'paper'; style?: CSSProperties; big?: boolean }) {
  const T = {
    gold: { bg: `linear-gradient(${P.gold}, #F4C94E)`, sh: P.goldShadow, fg: P.ink },
    green: { bg: 'linear-gradient(#8ED08A, #5FAE6C)', sh: '#2F6B3F', fg: '#10301B' },
    red: { bg: 'linear-gradient(#F1807A, #E5524E)', sh: '#8E2622', fg: '#fff' },
    wood: { bg: `linear-gradient(${P.woodLit}, ${P.wood})`, sh: P.woodDeep, fg: P.cream },
    paper: { bg: `linear-gradient(#FFFBF0, ${P.paper})`, sh: P.edge, fg: P.ink },
  }[tone]
  return (
    <button
      onClick={onClick} disabled={disabled}
      style={{
        position: 'relative', border: 0, borderRadius: big ? 18 : 13, padding: big ? '0 18px' : '0 10px', minHeight: big ? 50 : 40, fontFamily: FD, fontWeight: 800, fontSize: big ? 18 : 14, letterSpacing: 0.2,
        color: disabled ? '#8B7A6A' : T.fg, background: disabled ? 'linear-gradient(#E4D6BC, #D3C3A5)' : T.bg, boxShadow: disabled ? '0 3px 0 #B5A283' : `0 4px 0 ${T.sh}, 0 9px 14px rgba(30,16,40,.35), inset 0 2px 0 rgba(255,255,255,.55)`,
        cursor: disabled ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, ...style,
      }}
    >{children}</button>
  )
}

/* ------------------------------------------------------------------ the painted valley (full-screen backdrop) */

/** A sunset valley, layered hills, patchwork farmland in perspective, a lake and hedgerows. `road` adds the road down to the bottom. */
export function Scene({ road = false, horizon = 0.5 }: { road?: boolean; horizon?: number }) {
  const W = 430, H = 932
  const Y0 = Math.round(H * horizon)
  const art = useMemo(() => {
    const rnd = seeded(41)
    const cells: ReactNode[] = []
    const rows = 9, cols = 14
    const yAt = (r: number) => Y0 + (H - Y0) * Math.pow(r / rows, 1.7)
    const sc = (y: number) => 0.2 + ((y - Y0) / (H - Y0)) * 2.1
    const pal = ['#E9C46A', '#B9D277', '#8FC27F', '#D9B25A', '#A7CB7A', '#7DBB8E', '#E3CF86', '#9CC9A0']
    for (let r = 0; r < rows; r++) {
      const ya = yAt(r), yb = yAt(r + 1)
      for (let c = 0; c < cols; c++) {
        const xa = 215 + (c - cols / 2) * 64 * sc(ya), xb = 215 + (c + 1 - cols / 2) * 64 * sc(ya)
        const xc = 215 + (c + 1 - cols / 2) * 64 * sc(yb), xd = 215 + (c - cols / 2) * 64 * sc(yb)
        const col = pal[Math.floor(rnd() * pal.length)]
        cells.push(<path key={`c${r}-${c}`} d={`M${xa} ${ya}L${xb} ${ya}L${xc} ${yb}L${xd} ${yb}z`} fill={col} stroke="#4E8A58" strokeWidth={0.8 + sc(ya) * 0.9} strokeLinejoin="round" opacity={0.96} />)
        if (rnd() < 0.55) {
          for (let k = 1; k < 4; k++) {
            const f = k / 4
            cells.push(<path key={`l${r}-${c}-${k}`} d={`M${xa + (xd - xa) * f} ${ya + (yb - ya) * f}L${xb + (xc - xb) * f} ${ya + (yb - ya) * f}`} stroke="#fff" strokeOpacity={0.16} strokeWidth={0.8 + sc(ya)} />)
          }
        }
      }
    }
    const trees: ReactNode[] = []
    for (let i = 0; i < 34; i++) {
      const t = Math.pow(rnd(), 1.5)
      const y = Y0 + 8 + t * (H - Y0 - 30)
      const s = sc(y) * 0.9
      const x = 215 + (rnd() - 0.5) * 520 * (0.3 + t)
      trees.push(
        <g key={`t${i}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <ellipse cx={4} cy={2} rx={13} ry={4} fill="rgba(46,30,70,.25)" />
          <rect x={-1.6} y={-5} width={3.2} height={7} fill="#7A4A2E" />
          <circle cx={0} cy={-13} r={10.5} fill="#3E7A62" />
          <circle cx={3} cy={-15} r={7.5} fill="#5FA07C" />
        </g>,
      )
    }
    return { cells, trees }
  }, [Y0])

  // the road: a centreline that wanders from the horizon to the bottom
  const roadArt = useMemo(() => {
    if (!road) return null
    const n = 44
    const L: [number, number][] = [], R: [number, number][] = [], Li: [number, number][] = [], Ri: [number, number][] = []
    const mid: { x: number; y: number; w: number }[] = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const y = Y0 + Math.pow(t, 1.55) * (H - Y0 + 40)
      const x = 215 + Math.sin(t * 5.2 + 0.4) * 78 * Math.pow(t, 0.8)
      const w = 3 + t * t * 120
      mid.push({ x, y, w })
      L.push([x - w * 1.5, y]); R.push([x + w * 1.5, y]); Li.push([x - w, y]); Ri.push([x + w, y])
    }
    const poly = (a: [number, number][], b: [number, number][]) => `M${a.map((p) => p.join(' ')).join('L')}L${[...b].reverse().map((p) => p.join(' ')).join('L')}z`
    const dashes: ReactNode[] = []
    for (let i = 0; i < n; i += 2) {
      const a = mid[i], b = mid[i + 1]
      dashes.push(<path key={i} d={`M${a.x - a.w * 0.06} ${a.y}L${a.x + a.w * 0.06} ${a.y}L${b.x + b.w * 0.06} ${b.y}L${b.x - b.w * 0.06} ${b.y}z`} fill={P.cream} opacity={0.9} />)
    }
    return { dirt: poly(L, R), asphalt: poly(Li, Ri), dashes }
  }, [road, Y0])

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} aria-hidden>
      {SKY.map((c, i) => <rect key={i} x={0} y={(i * Y0) / SKY.length} width={W} height={Y0 / SKY.length + 1} fill={c} />)}
      <circle cx={305} cy={Y0 - 96} r={92} fill="#FFE9A8" opacity={0.16} />
      <circle cx={305} cy={Y0 - 96} r={58} fill="#FFE9A8" opacity={0.28} />
      <circle cx={305} cy={Y0 - 96} r={34} fill="#FFF3C8" />
      <g fill="#FFD9CC" opacity={0.85}>
        <path d={`M40 ${Y0 - 190}q12-22 36-12 14-16 34-2 22-4 24 14H34q-2-4 6 0z`} />
        <path d={`M240 ${Y0 - 250}q10-18 30-10 12-12 28-2 18-2 20 12h-84q-2-2 6 0z`} />
      </g>
      <path d={`M0 ${Y0 - 40}L56 ${Y0 - 108} 118 ${Y0 - 66} 190 ${Y0 - 150} 262 ${Y0 - 70} 330 ${Y0 - 118} 390 ${Y0 - 74} 430 ${Y0 - 96}V${Y0 + 4}H0z`} fill="#D88FA6" />
      <path d={`M190 ${Y0 - 150}l32 52-14 6zM56 ${Y0 - 108}l22 38-10 4zM330 ${Y0 - 118}l26 40-10 5z`} fill="#F3B9A8" />
      <path d={`M0 ${Y0 - 14}Q70 ${Y0 - 86} 150 ${Y0 - 44}T300 ${Y0 - 50}T430 ${Y0 - 40}V${Y0 + 6}H0z`} fill="#B583B6" />
      <path d={`M0 ${Y0 - 4}Q90 ${Y0 - 52} 180 ${Y0 - 22}T430 ${Y0 - 26}V${Y0 + 6}H0z`} fill="#9A78B4" />
      <g fill="#8565A6">{[40, 70, 330, 360, 392].map((x, i) => <path key={i} d={`M${x} ${Y0 - 8}l-9 0 9-30 9 30z`} />)}</g>
      <rect x={0} y={Y0} width={W} height={H - Y0} fill="#8FC27F" />
      {art.cells}
      <path d={`M-10 ${Y0 + 104}Q40 ${Y0 + 80} 120 ${Y0 + 96}T250 ${Y0 + 104}Q150 ${Y0 + 138} 40 ${Y0 + 128}Q-10 ${Y0 + 124} -10 ${Y0 + 104}z`} fill="#F7F1E3" opacity={0.7} />
      <path d={`M-4 ${Y0 + 106}Q40 ${Y0 + 86} 118 ${Y0 + 100}T236 ${Y0 + 106}Q146 ${Y0 + 130} 40 ${Y0 + 122}Q-4 ${Y0 + 118} -4 ${Y0 + 106}z`} fill="#6FB8DE" />
      <path d={`M30 ${Y0 + 108}Q90 ${Y0 + 98} 160 ${Y0 + 108}`} stroke="#FFF3C8" strokeWidth={2.4} fill="none" opacity={0.7} strokeLinecap="round" />
      {roadArt && (
        <g>
          <path d={roadArt.dirt} fill={P.dirt} />
          <path d={roadArt.asphalt} fill={P.asphalt} />
          {roadArt.dashes}
        </g>
      )}
      {art.trees}
    </svg>
  )
}
