// Heat design J, "Golden Coast": the shared craft. A painted seaside grand prix at golden hour: layered sky, sun, rays,
// clouds, a terracotta harbour town, glittering water, yachts and bunting; lacquered navy panels, ivory enamel cards,
// brass-and-gold dials. All motion is CSS keyframes (switched off by prefers-reduced-motion).
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { HeatCard } from '../../../types/heat'

export const FD = `'Bodoni Moda', 'Libre Caslon Display', Georgia, serif`
export const FU = `'Figtree', system-ui, sans-serif`
export const C = {
  navy: '#0A2740', navy2: '#12405F', navy3: '#1D5E80', ivory: '#FFF6E2', ivory2: '#F8E6BF', sand: '#F3DDA6', gold: '#FFC857', goldHi: '#FFEBA8', goldDeep: '#B7801C',
  coral: '#FF6B57', coralDeep: '#D4412D', turq: '#27C2BE', turqDeep: '#0E8A99', olive: '#9DB36A', oliveDeep: '#6E8A4A', terra: '#D9704A', ink: '#14283A', inkSoft: '#506478', green: '#2FAE7B', plum: '#C2417F',
} as const
export const CAR_COLORS = ['#FF5A4F', '#FFC21A', '#F7F3EA', '#2C4FA8', '#D6458F', '#2FB36B'] as const
export const colorOf = (seat: number) => CAR_COLORS[seat % CAR_COLORS.length]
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

/* ------------------------------------------------------------------ motion */

export const CSS = `
.jc *{box-sizing:border-box}
.jc button{font-family:inherit}
@keyframes jc-cloud{from{transform:translateX(-50px)}to{transform:translateX(70px)}}
@keyframes jc-ridge{from{transform:translateX(-8px)}to{transform:translateX(10px)}}
@keyframes jc-bob{0%,100%{transform:translateY(0) rotate(-1.2deg)}50%{transform:translateY(1.6px) rotate(1.2deg)}}
@keyframes jc-tw{0%,100%{opacity:.12}50%{opacity:.95}}
@keyframes jc-flag{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
@keyframes jc-rays{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}
@keyframes jc-wave{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
@keyframes jc-flame{0%,100%{transform:scale(1,1) rotate(-2deg)}30%{transform:scale(.94,1.1) rotate(2deg)}60%{transform:scale(1.05,.95) rotate(-1deg)}}
@keyframes jc-pulse{0%{transform:scale(.7);opacity:.9}100%{transform:scale(1.9);opacity:0}}
@keyframes jc-deal{from{opacity:0;transform:translate(var(--dx,0),70px) rotate(-14deg) scale(.7)}to{opacity:1;transform:none}}
@keyframes jc-pop{0%{opacity:0;transform:translateY(14px) scale(.96)}100%{opacity:1;transform:none}}
@keyframes jc-flip{from{transform:perspective(400px) rotateY(88deg);opacity:0}to{transform:perspective(400px) rotateY(0);opacity:1}}
@keyframes jc-sheen{0%{transform:translateX(-140%) skewX(-18deg)}60%,100%{transform:translateX(260%) skewX(-18deg)}}
@keyframes jc-glow{0%,100%{box-shadow:0 0 0 0 rgba(255,200,87,0),0 8px 18px rgba(212,65,45,.45)}50%{box-shadow:0 0 0 5px rgba(255,200,87,.28),0 8px 22px rgba(255,150,70,.6)}}
@keyframes jc-flash{0%,100%{opacity:.4}50%{opacity:1}}
@keyframes jc-foam{to{stroke-dashoffset:-60}}
@keyframes jc-drift{0%,100%{transform:translateX(0)}50%{transform:translateX(6px)}}
@keyframes jc-ring{0%{transform:scale(.8);opacity:.95}100%{transform:scale(2.1);opacity:0}}
.jc-a{animation-duration:var(--d,3s);animation-delay:var(--l,0s);animation-iteration-count:infinite;animation-timing-function:ease-in-out;transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion:reduce){.jc *{animation:none!important;transition:none!important}}
`

export const anim = (name: string, d: number, l = 0, extra: CSSProperties = {}): CSSProperties =>
  ({ animationName: name, ['--d' as string]: `${d}s`, ['--l' as string]: `${l}s`, ...extra }) as CSSProperties

/* ------------------------------------------------------------------ surfaces */

export const lacquer = (r = 18): CSSProperties => ({
  background: 'linear-gradient(180deg, rgba(34,104,140,.95) 0%, rgba(14,52,82,.97) 46%, rgba(8,32,54,.98) 100%)',
  borderRadius: r, border: '1px solid rgba(255,214,130,.55)', color: C.ivory,
  boxShadow: '0 12px 26px rgba(3,16,30,.55), 0 2px 0 rgba(0,0,0,.25), inset 0 1.5px 0 rgba(255,255,255,.32), inset 0 0 0 3px rgba(255,200,87,.08)',
})
export const enamel = (r = 16): CSSProperties => ({
  background: `linear-gradient(180deg, #FFFCF2 0%, ${C.ivory} 40%, ${C.ivory2} 100%)`, borderRadius: r, border: '1px solid rgba(183,128,28,.45)', color: C.ink,
  boxShadow: '0 10px 22px rgba(3,16,30,.45), 0 2px 0 rgba(150,100,20,.35), inset 0 1.5px 0 #fff',
})
export const chip = (on = false): CSSProperties => ({ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 99, fontWeight: 800, fontSize: 11.5, letterSpacing: 0.3, fontFamily: FU,
  background: on ? `linear-gradient(${C.goldHi}, ${C.gold})` : 'rgba(8,32,54,.74)', color: on ? C.ink : C.ivory, border: '1px solid rgba(255,214,130,.45)', boxShadow: '0 2px 6px rgba(3,16,30,.35)' })

export const eyebrow: CSSProperties = { fontFamily: FU, fontWeight: 800, fontSize: 10, letterSpacing: 1.6, textTransform: 'uppercase' }

/* ------------------------------------------------------------------ the painted scene */

/** Full-bleed golden-hour coast. `hz` is where the horizon sits (0..1 of the height); `dusk` darkens the water for panels. */
export function Scene({ w, h, hz, dusk = 0, seed = 5 }: { w: number; h: number; hz: number; dusk?: number; seed?: number }) {
  const id = useId().replace(/:/g, '')
  const Y = Math.round(h * hz)
  const sunX = w * 0.7
  const sunR = Math.max(18, Math.min(40, Y * 0.17))
  const sunY = Y - sunR * 0.55
  const art = useMemo(() => {
    const rnd = seeded(seed)
    const townH = Math.min(Y * 0.62, 230)
    const bump = (x: number) => Math.exp(-(((x - w * 0.1) / (w * 0.3)) ** 2)) * 0.92 + Math.exp(-(((x - w * 0.34) / (w * 0.12)) ** 2)) * 0.18
    const top = (x: number) => Y - townH * Math.min(1, bump(x))
    const hill = `M-10 ${Y + 2}L-10 ${top(-10)}` + Array.from({ length: 40 }, (_, i) => { const x = (i / 39) * w * 0.7; return `L${x.toFixed(1)} ${top(x).toFixed(1)}` }).join('') + `L${(w * 0.72).toFixed(1)} ${Y + 2}z`
    const cols = ['#FBE3B4', '#F4B98A', '#EE8F70', '#FFF1D2', '#E2A56E', '#F7C9A0', '#D9806A']
    const houses: ReactNode[] = []
    const step = Math.max(11, w / 32)
    for (let x = 4; x < w * 0.68; x += step * (0.8 + rnd() * 0.5)) {
      const t = top(x)
      for (let y = t + 3 + rnd() * 4; y < Y - 6; y += 9 + rnd() * 4) {
        const bw = step * (0.75 + rnd() * 0.35), bh = 8 + rnd() * 5, col = cols[Math.floor(rnd() * cols.length)]
        houses.push(
          <g key={`${x.toFixed(0)}-${y.toFixed(0)}`}>
            <rect x={x} y={y} width={bw} height={bh} fill={col} />
            <rect x={x} y={y + bh * 0.72} width={bw} height={bh * 0.28} fill="rgba(110,50,60,.22)" />
            <path d={`M${x - 1} ${y}L${x + bw / 2} ${y - 4}L${x + bw + 1} ${y}z`} fill={rnd() > 0.35 ? '#C95B3C' : '#B94E3A'} />
            {rnd() > 0.45 && <rect x={x + bw * 0.3} y={y + 2.4} width={2} height={3} fill="#FFD777" opacity={0.95} />}
            {rnd() > 0.6 && <rect x={x + bw * 0.62} y={y + 2.4} width={2} height={3} fill="#FFD777" opacity={0.8} />}
          </g>,
        )
      }
    }
    const cyp: ReactNode[] = []
    for (let i = 0; i < 9; i++) { const x = rnd() * w * 0.66, y = top(x) + 8 + rnd() * 24; cyp.push(<path key={i} d={`M${x} ${y}q-2.2 -9 0 -18q2.2 9 0 18z`} fill="#3B5B3A" />) }
    const tx = w * 0.14, ty = top(tx) + 10
    const dome = (
      <g>
        <rect x={tx} y={ty - 22} width={9} height={26} fill="#FFF3D8" /><rect x={tx + 6} y={ty - 22} width={3} height={26} fill="rgba(150,80,60,.25)" />
        <path d={`M${tx - 1} ${ty - 22}Q${tx + 4.5} ${ty - 36} ${tx + 10} ${ty - 22}z`} fill={C.terra} /><rect x={tx + 4} y={ty - 40} width={1.2} height={6} fill={C.goldDeep} />
        <rect x={tx + 3} y={ty - 15} width={3} height={5} rx={1.5} fill="#7B3F3A" />
      </g>
    )
    const glit: ReactNode[] = []
    const bottom = Math.min(h, Y + Math.max(70, (h - Y) * 0.55))
    for (let i = 0; i < 46; i++) {
      const u = i / 46, y = Y + 3 + u * (bottom - Y)
      const spread = 6 + u * Math.min(90, w * 0.22)
      const x = sunX + (rnd() - 0.5) * 2 * spread
      glit.push(<ellipse key={i} cx={x} cy={y} rx={2 + u * 12 + rnd() * 4} ry={0.7 + u * 0.9} fill="#FFF3C0" className="jc-a" style={anim('jc-tw', 1.8 + rnd() * 2.4, -rnd() * 4)} />)
    }
    const waves: ReactNode[] = []
    for (let i = 0; i < 16; i++) {
      const y = Y + 14 + Math.pow(rnd(), 1.4) * (h - Y - 10), x = rnd() * w, L = 16 + (y - Y) * 0.12
      waves.push(<path key={i} d={`M${x} ${y}q${L / 4} -3 ${L / 2} 0t${L / 2} 0`} fill="none" stroke="#fff" strokeOpacity={0.2 + rnd() * 0.15} strokeWidth={1.1} strokeLinecap="round" className="jc-a" style={anim('jc-wave', 5 + rnd() * 4, -rnd() * 6, { animationDirection: 'alternate' })} />)
    }
    const boats = [[0.52, 0.12, 0.9], [0.86, 0.2, 1.15], [0.38, 0.3, 1.4], [0.94, 0.5, 0.8]].map(([fx, fy, s], i) => ({ x: w * fx, y: Y + 8 + (h - Y) * fy * 0.55, s: s * Math.min(1.25, w / 390), i }))
    const bunting: ReactNode[] = []
    const fl = [C.coral, C.gold, C.ivory, C.turq]
    const nF = Math.round(w / 21)
    for (let i = 0; i < nF; i++) {
      const u = (i + 0.5) / nF, x = u * w, sag = Math.sin(u * Math.PI) * 14
      bunting.push(<path key={i} d="M-6 0L6 0L0 14z" transform={`translate(${x} ${sag + 5})`} fill={fl[i % 4]} stroke="rgba(0,0,0,.14)" strokeWidth={0.5} className="jc-a" style={{ ...anim('jc-flag', 2.4 + (i % 3) * 0.4, -i * 0.3), transformOrigin: '50% 0%' }} />)
    }
    return { hill, houses, cyp, dome, glit, waves, boats, bunting, sag: (u: number) => Math.sin(u * Math.PI) * 14 }
  }, [w, h, Y, sunX, seed])
  if (w <= 0) return null
  const sea = Math.max(0, h - Y)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0, display: 'block' }} aria-hidden>
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2D6F9E" /><stop offset=".38" stopColor="#7DB8CC" /><stop offset=".7" stopColor="#FBD79B" /><stop offset="1" stopColor="#FFA970" />
        </linearGradient>
        <radialGradient id={`sun${id}`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#FFF8D6" stopOpacity="1" /><stop offset=".25" stopColor="#FFE38A" stopOpacity=".85" /><stop offset=".6" stopColor="#FFB86B" stopOpacity=".28" /><stop offset="1" stopColor="#FF9A5A" stopOpacity="0" /></radialGradient>
        <linearGradient id={`sea${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFC98A" /><stop offset=".06" stopColor="#6FD0C4" /><stop offset=".35" stopColor="#1C93A6" /><stop offset=".75" stopColor="#0C5272" /><stop offset="1" stopColor="#082B47" />
        </linearGradient>
        <linearGradient id={`ray${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF3C4" stopOpacity=".55" /><stop offset="1" stopColor="#FFF3C4" stopOpacity="0" /></linearGradient>
        <linearGradient id={`dusk${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#082B47" stopOpacity="0" /><stop offset="1" stopColor="#061E35" stopOpacity="1" /></linearGradient>
      </defs>
      <rect width={w} height={Y + 2} fill={`url(#sky${id})`} />
      <circle cx={sunX} cy={sunY} r={sunR * 5.5} fill={`url(#sun${id})`} />
      <g className="jc-a" style={{ transformOrigin: `${sunX}px ${sunY}px`, transformBox: 'view-box', ...anim('jc-rays', 14, 0, { animationDirection: 'alternate' }) }}>
        {Array.from({ length: 9 }, (_, i) => { const a = -170 + i * 20, L = Math.max(w, Y) * 1.1; return <path key={i} d={`M${sunX} ${sunY}L${sunX + Math.cos((a - 4) * Math.PI / 180) * L} ${sunY + Math.sin((a - 4) * Math.PI / 180) * L}L${sunX + Math.cos((a + 4) * Math.PI / 180) * L} ${sunY + Math.sin((a + 4) * Math.PI / 180) * L}z`} fill={`url(#ray${id})`} opacity={0.5} /> })}
      </g>
      <circle cx={sunX} cy={sunY} r={sunR} fill="#FFF3C0" /><circle cx={sunX} cy={sunY} r={sunR * 0.78} fill="#FFFBE4" />
      {[[0.2, 0.55, 1.1, 60], [0.62, 0.1, 0.8, 80], [0.56, 0.42, 0.9, 70], [0.9, 0.3, 0.7, 90]].map(([fx, fy, s, dd], i) => (
        <g key={i} transform={`translate(${w * fx} ${Math.max(32, Y * fy)}) scale(${s * Math.min(1.2, w / 380)})`}>
          <g className="jc-a" style={anim('jc-cloud', dd, -i * 11, { animationDirection: 'alternate', animationTimingFunction: 'linear' })}>
            <ellipse cx={0} cy={4} rx={44} ry={7} fill="#FF9F7E" opacity={0.65} /><ellipse cx={-14} cy={-1} rx={22} ry={10} fill="#FFF1D8" /><ellipse cx={10} cy={-5} rx={26} ry={12} fill="#FFF8E8" /><ellipse cx={30} cy={0} rx={17} ry={8} fill="#FFE9C8" />
          </g>
        </g>
      ))}
      <g className="jc-a" style={anim('jc-ridge', 40, 0, { animationDirection: 'alternate' })}>
        <path d={`M${w * 0.36} ${Y + 1}Q${w * 0.55} ${Y - Y * 0.2} ${w * 0.72} ${Y - Y * 0.07}T${w + 20} ${Y - Y * 0.18}L${w + 20} ${Y + 1}z`} fill="#B58AA3" opacity={0.7} />
        <path d={`M${w * 0.5} ${Y + 1}Q${w * 0.66} ${Y - Y * 0.1} ${w * 0.84} ${Y - Y * 0.03}T${w + 20} ${Y - Y * 0.08}L${w + 20} ${Y + 1}z`} fill="#8E6E9A" opacity={0.75} />
      </g>
      <path d={art.hill} fill="#C46A48" />
      <path d={art.hill} fill="#E9A76F" opacity={0.3} transform="translate(2 -1)" />
      {art.houses}{art.cyp}{art.dome}
      <rect y={Y} width={w} height={sea} fill={`url(#sea${id})`} />
      <rect y={Y} width={w} height={2} fill="#FFE7B0" opacity={0.75} />
      {art.waves}{art.glit}
      {art.boats.map((b) => (
        <g key={b.i} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
          <ellipse cx={0} cy={9} rx={14} ry={2.2} fill="rgba(255,235,170,.35)" />
          <g className="jc-a" style={anim('jc-bob', 3 + b.i * 0.7, -b.i)}>
            <path d="M-12 4L12 4L8 9L-9 9z" fill="#FFF8E8" /><path d="M-12 4L12 4L11.4 5.4L-11.4 5.4z" fill={b.i % 2 ? C.coral : C.navy2} />
            <path d="M-1 3L-1 -17L9 2z" fill="#FFFBEE" /><path d="M-3 3L-3 -11L-10 3z" fill="#FFE2B0" /><rect x={-1.6} y={-18} width={0.9} height={21} fill="#8A6A44" />
          </g>
        </g>
      ))}
      {dusk > 0 && <rect y={Y * 0.35} width={w} height={h - Y * 0.35} fill={`url(#dusk${id})`} opacity={dusk} />}
      <path d={`M0 5Q${w / 2} ${5 + 28} ${w} 5`} fill="none" stroke="#6B4A33" strokeWidth={1.1} opacity={0.85} />
      {art.bunting}
    </svg>
  )
}

/* ------------------------------------------------------------------ icons */

export const Flame = ({ size = 16, color = C.coral, flicker = true, style }: { size?: number; color?: string; flicker?: boolean; style?: CSSProperties }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" className={flicker ? 'jc-a' : undefined} style={{ display: 'block', flex: 'none', overflow: 'visible', transformOrigin: '50% 90%', ...(flicker ? anim('jc-flame', 0.9 + (size % 5) * 0.07, -(size % 3) * 0.3) : {}), ...style }}>
    <path d="M10 1.2c.9 3.3 4.8 5.1 4.8 9.8A4.8 4.8 0 0 1 10 17.8 4.8 4.8 0 0 1 5.2 13c0-2 .9-3.1 1.8-4 .2 1.5.9 2.1 1.7 2.3C8.3 7.9 8.9 4 10 1.2z" fill={color} />
    <path d="M10 10c.5 1.6 2.1 2.2 2.1 3.9a2.1 2.1 0 0 1-4.2 0c0-1.3.9-1.9 1.3-2.7.3.5.5.6.8.6-.1-.5 0-1.2 0-1.8z" fill={C.goldHi} />
  </svg>
)

export function CarShape({ color }: { color: string }) {
  return (
    <g>
      <ellipse cx={0.6} cy={1.2} rx={4.4} ry={6.6} fill="rgba(5,20,34,.35)" />
      <rect x={-3.9} y={-4.2} width={1.9} height={3.2} rx={0.7} fill="#10202D" /><rect x={2} y={-4.2} width={1.9} height={3.2} rx={0.7} fill="#10202D" />
      <rect x={-3.9} y={2.3} width={1.9} height={3.4} rx={0.7} fill="#10202D" /><rect x={2} y={2.3} width={1.9} height={3.4} rx={0.7} fill="#10202D" />
      <rect x={-3.6} y={-6.2} width={7.2} height={1.2} rx={0.5} fill="#fff" opacity={0.92} />
      <rect x={-3.2} y={5.2} width={6.4} height={1.4} rx={0.5} fill="#fff" opacity={0.92} />
      <path d="M-1.1 -6 L1.1 -6 L1.7 -1 L2.3 3 L2.3 5.2 L-2.3 5.2 L-2.3 3 L-1.7 -1z" fill={color} />
      <path d="M-0.6 -6 L0.6 -6 L0.5 5 L-0.5 5z" fill="#fff" opacity={0.45} />
      <ellipse cx={0} cy={0.6} rx={1.1} ry={1.5} fill="#10202D" /><circle cx={0} cy={0.2} r={0.55} fill={color} />
    </g>
  )
}
export const CarIcon = ({ color, size = 28, style }: { color: string; size?: number; style?: CSSProperties }) => (
  <svg width={size * 0.8} height={size} viewBox="-5.5 -7.5 11 15" style={{ display: 'block', overflow: 'visible', flex: 'none', ...style }}><CarShape color={color} /></svg>
)

/* ------------------------------------------------------------------ cards */

export const CARD: Record<HeatCard, { a: string; b: string; ink: string; n: string; name: string }> = {
  s1: { a: '#6FE0D6', b: '#13A0A8', ink: '#075A66', n: '1', name: 'Speed' },
  s2: { a: '#A5E27E', b: '#38A869', ink: '#12603A', n: '2', name: 'Speed' },
  s3: { a: '#FFE27A', b: '#F2A92A', ink: '#7A4C07', n: '3', name: 'Speed' },
  s4: { a: '#FF9A7E', b: '#E5472F', ink: '#7C1A10', n: '4', name: 'Speed' },
  u0: { a: '#F4A0CC', b: '#B93A84', ink: '#5E1245', n: '0', name: 'Upgrade' },
  u5: { a: '#F4A0CC', b: '#B93A84', ink: '#5E1245', n: '5', name: 'Upgrade' },
  H: { a: '#FF8A5C', b: '#B9231A', ink: '#5E0D0A', n: '', name: 'Heat' },
  X: { a: '#6F86B8', b: '#26396E', ink: '#13204A', n: '', name: 'Stress' },
}

/** A lacquered playing card: ivory enamel with a painted seaside medallion. `w` sizes everything. */
export function JCard({ kind, w, selected, dim, order, deal, flip, onClick, style }: { kind: HeatCard; w: number; selected?: boolean; dim?: boolean; order?: number; deal?: number; flip?: number; onClick?: () => void; style?: CSSProperties }) {
  const L = CARD[kind]
  const h = Math.round(w * 1.44)
  const dark = kind === 'H' || kind === 'X'
  const id = useId().replace(/:/g, '')
  return (
    <button onClick={onClick} aria-label={`${L.name} ${L.n}`} style={{
      position: 'relative', width: w, height: h, flex: 'none', padding: 0, border: 0, borderRadius: w * 0.15, overflow: 'hidden', cursor: onClick ? 'pointer' : 'default',
      background: dark ? `linear-gradient(165deg, ${L.b}, ${L.ink})` : `linear-gradient(180deg, #FFFDF4, ${C.ivory2})`,
      boxShadow: selected ? `0 0 0 ${Math.max(2, w * 0.045)}px ${C.gold}, 0 0 ${w * 0.5}px ${w * 0.1}px rgba(255,200,87,.6), 0 ${w * 0.25}px ${w * 0.4}px rgba(3,16,30,.6)` : `0 0 0 1px rgba(183,128,28,.55), 0 ${w * 0.1}px ${w * 0.22}px rgba(3,16,30,.5), inset 0 1px 0 #fff`,
      transform: selected ? `translateY(${-w * 0.26}px) scale(1.06)` : 'none', transition: 'transform .22s cubic-bezier(.3,1.5,.5,1), box-shadow .22s, opacity .2s',
      opacity: dim ? 0.5 : 1, filter: dim ? 'saturate(.4)' : 'none', fontFamily: FD, color: L.ink, zIndex: selected ? 3 : 1,
      animation: deal !== undefined ? `jc-deal .55s cubic-bezier(.2,1.15,.4,1) ${deal}s both` : flip !== undefined ? `jc-flip .5s ease-out ${flip}s both` : undefined, ...style,
    }}>
      <svg width={w} height={h} viewBox="0 0 100 144" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id={`m${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={L.a} /><stop offset="1" stopColor={L.b} /></linearGradient>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".6" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        <rect x={5} y={5} width={90} height={134} rx={9} fill="none" stroke={dark ? C.gold : C.goldDeep} strokeOpacity={dark ? 0.55 : 0.5} strokeWidth={1.2} />
        <circle cx={50} cy={64} r={34} fill={dark ? 'rgba(0,0,0,.25)' : `url(#m${id})`} />
        {!dark && <>
          <path d="M16 74Q33 66 50 74T84 74L84 90Q50 100 16 90z" fill="#fff" opacity={0.22} />
          <path d="M20 84Q35 78 50 84T80 84" fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.6} />
          <circle cx={50} cy={64} r={34} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} />
          <circle cx={50} cy={64} r={37.5} fill="none" stroke={C.goldDeep} strokeOpacity={0.55} strokeWidth={1} />
          <ellipse cx={42} cy={44} rx={20} ry={9} fill={`url(#g${id})`} transform="rotate(-24 42 44)" />
        </>}
        {kind === 'H' && <g transform="translate(24 36) scale(2.6)"><path d="M10 1.2c.9 3.3 4.8 5.1 4.8 9.8A4.8 4.8 0 0 1 10 17.8 4.8 4.8 0 0 1 5.2 13c0-2 .9-3.1 1.8-4 .2 1.5.9 2.1 1.7 2.3C8.3 7.9 8.9 4 10 1.2z" fill="#FFB347" /><path d="M10 10c.5 1.6 2.1 2.2 2.1 3.9a2.1 2.1 0 0 1-4.2 0c0-1.3.9-1.9 1.3-2.7.3.5.5.6.8.6-.1-.5 0-1.2 0-1.8z" fill="#FFF3C0" /></g>}
        {kind === 'X' && <g stroke="#E8F0FF" strokeWidth={4.2} strokeLinecap="round" fill="none" opacity={0.95}><path d="M30 80Q40 44 50 62T70 44" /><path d="M32 52Q50 84 68 70" opacity={0.7} /><path d="M28 64H72" opacity={0.35} /></g>}
        {kind[0] === 's' && <g transform="translate(40 110)"><path d="M0 12A10 10 0 1 1 20 12" fill="none" stroke={L.ink} strokeWidth={3} strokeLinecap="round" opacity={0.8} /><path d="M10 11L15 4" stroke={L.ink} strokeWidth={2.8} strokeLinecap="round" /><circle cx={10} cy={11} r={2.4} fill={L.ink} /></g>}
        {(kind === 'u0' || kind === 'u5') && <text x={50} y={122} textAnchor="middle" fontFamily={FU} fontWeight={800} fontSize={11} letterSpacing={2} fill={L.ink}>UPGRADE</text>}
        {dark && <text x={50} y={122} textAnchor="middle" fontFamily={FU} fontWeight={800} fontSize={12} letterSpacing={2.5} fill={C.goldHi}>{L.name.toUpperCase()}</text>}
        {!dark && <text x={13} y={26} fontFamily={FD} fontWeight={800} fontSize={20} fill={L.ink}>{L.n}</text>}
        {!dark && <text x={50} y={86} textAnchor="middle" fontFamily={FD} fontStyle="italic" fontWeight={800} fontSize={66} fill="#fff" stroke={L.ink} strokeWidth={1.6} paintOrder="stroke" style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,.25))' }}>{L.n}</text>}
      </svg>
      {(selected || kind === 's4') && <span aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}><span style={{ position: 'absolute', top: 0, bottom: 0, width: '34%', left: 0, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.65), transparent)', animation: `jc-sheen ${selected ? 2.4 : 5}s ease-in-out infinite` }} /></span>}
      {selected && order !== undefined && order > 0 && (
        <span style={{ position: 'absolute', top: w * 0.05, right: w * 0.06, width: w * 0.3, height: w * 0.3, borderRadius: w, background: `linear-gradient(${C.goldHi}, ${C.gold})`, color: C.ink, fontFamily: FU, fontWeight: 900, fontSize: w * 0.2, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,.4)' }}>{order}</span>
      )}
    </button>
  )
}

/* ------------------------------------------------------------------ dial */

export function Dial({ value, max, size, label, display, redFrom, flame }: { value: number; max: number; size: number; label: string; display: string; redFrom?: number; flame?: boolean }) {
  const id = useId().replace(/:/g, '')
  const a0 = 135, sweep = 270
  const ang = (v: number) => ((a0 + (Math.max(0, Math.min(max, v)) / max) * sweep) * Math.PI) / 180
  const pt = (v: number, r: number): [number, number] => [50 + r * Math.cos(ang(v)), 50 + r * Math.sin(ang(v))]
  const arc = (f: number, t: number, r: number) => { const [x1, y1] = pt(f, r), [x2, y2] = pt(t, r); return `M${x1} ${y1}A${r} ${r} 0 ${((t - f) / max) * sweep > 180 ? 1 : 0} 1 ${x2} ${y2}` }
  const rot = a0 + (Math.max(0, Math.min(max, value)) / max) * sweep
  return (
    <div style={{ width: size, flex: 'none', textAlign: 'center', position: 'relative' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', filter: 'drop-shadow(0 4px 5px rgba(3,16,30,.55))' }}>
        <defs>
          <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={C.goldHi} /><stop offset=".5" stopColor={C.gold} /><stop offset="1" stopColor={C.goldDeep} /></linearGradient>
          <radialGradient id={`f${id}`} cx=".4" cy=".3" r=".95"><stop offset="0" stopColor="#2C7FA6" /><stop offset="1" stopColor="#0A2A44" /></radialGradient>
        </defs>
        <circle cx={50} cy={50} r={49} fill={`url(#b${id})`} /><circle cx={50} cy={50} r={43.5} fill="#06192B" /><circle cx={50} cy={50} r={41.5} fill={`url(#f${id})`} />
        {redFrom !== undefined && <path d={arc(redFrom, max, 37)} stroke={C.coral} strokeWidth={4.5} fill="none" opacity={0.95} />}
        {Array.from({ length: max + 1 }, (_, i) => { const big = i % 5 === 0 || max <= 8; const [x1, y1] = pt(i, 33), [x2, y2] = pt(i, big ? 39 : 36.5); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.goldHi} strokeWidth={big ? 1.7 : 1} strokeLinecap="round" opacity={0.9} /> })}
        <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '50px 50px', transition: 'transform .8s cubic-bezier(.3,1.5,.5,1)' }}>
          <path d="M52 48.4L30 49.5L22 50L30 50.5L52 51.6z" fill={C.coral} />
        </g>
        <circle cx={50} cy={50} r={5.5} fill={`url(#b${id})`} /><circle cx={49} cy={49} r={2} fill="#fff" opacity={0.6} />
        <path d="M14 36A40 40 0 0 1 50 10" stroke="#fff" strokeOpacity={0.22} strokeWidth={4} fill="none" strokeLinecap="round" />
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: size * 0.58, fontFamily: FD, fontStyle: 'italic', fontWeight: 800, fontSize: size * (display.length > 3 ? 0.2 : 0.28), lineHeight: 1, color: C.ivory, textShadow: '0 1px 4px rgba(0,0,0,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
        {flame && <Flame size={size * 0.17} color={C.coral} />}{display}
      </div>
      <div style={{ ...eyebrow, fontSize: Math.max(8.5, size * 0.115), marginTop: 1, color: C.goldHi }}>{label}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ buttons */

export function JButton({ children, tone = 'coral', big, disabled, onClick, style }: { children: ReactNode; tone?: 'coral' | 'gold' | 'turq' | 'ivory'; big?: boolean; disabled?: boolean; onClick?: () => void; style?: CSSProperties }) {
  const bg = { coral: `linear-gradient(180deg, #FF9272 0%, ${C.coral} 45%, ${C.coralDeep} 100%)`, gold: `linear-gradient(180deg, ${C.goldHi}, ${C.gold} 55%, #E9A22B)`, turq: `linear-gradient(180deg, #7DEBDD, ${C.turq} 50%, ${C.turqDeep})`, ivory: `linear-gradient(180deg, #fff, ${C.ivory2})` }[tone]
  const fg = tone === 'coral' || tone === 'turq' ? '#fff' : C.ink
  return (
    <button disabled={disabled} onClick={onClick} style={{ position: 'relative', overflow: 'hidden', border: '1px solid rgba(255,235,170,.7)', borderRadius: 99, minHeight: big ? 50 : 42, padding: big ? '0 22px' : '0 14px', fontFamily: FD, fontStyle: 'italic', fontWeight: 800, fontSize: big ? 20 : 17, letterSpacing: 0.3, color: fg, textShadow: fg === '#fff' ? '0 1px 2px rgba(80,20,10,.5)' : 'none', background: disabled ? 'linear-gradient(#5E7A8E,#3E586B)' : bg, opacity: disabled ? 0.65 : 1, cursor: disabled ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      boxShadow: disabled ? 'none' : '0 5px 14px rgba(3,16,30,.5), inset 0 2px 0 rgba(255,255,255,.55), inset 0 -3px 0 rgba(0,0,0,.18)', animation: !disabled && tone === 'coral' && big ? 'jc-glow 2.4s ease-in-out infinite' : undefined, ...style }}>
      <span aria-hidden style={{ position: 'absolute', left: 8, right: 8, top: 2, height: '38%', borderRadius: 99, background: 'linear-gradient(rgba(255,255,255,.5), rgba(255,255,255,0))', pointerEvents: 'none' }} />
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>{children}</span>
    </button>
  )
}
