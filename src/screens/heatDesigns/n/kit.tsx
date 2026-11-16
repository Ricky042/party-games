// Design N "Volcanic Isle": the shared craft. Carved basalt, bamboo and brass, ember glow: cars, flame, dials with
// springing needles, lava-numeral cards, buttons that breathe. Motion lives in ./isle.css.
import { useId, type CSSProperties, type ReactNode } from 'react'
import type { HeatCard } from '../../../types/heat'
import { seeded, useSize } from '../f/kit'
import './isle.css'

export { useSize, seeded }
export const FD = `'Bricolage Grotesque', 'Figtree', system-ui, sans-serif`
export const FU = `'Figtree', system-ui, sans-serif`
export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

export const C = {
  ink: '#0C0A09', basalt: '#1C1816', basalt2: '#2B2521', basaltLit: '#3E3631',
  jungle: '#06281F', jungle2: '#0E4A38', jungle3: '#1C6B46', fern: '#43A85E',
  lava: '#FF5A1A', lava2: '#FF8A1F', ember: '#FFB63A', glow: '#FFE08A', hot: '#FFF3C4',
  lagoon: '#17BFB0', lagoonLit: '#7FE8D6', lagoonDeep: '#0A5A6A',
  bamboo: '#DDBF70', bambooDeep: '#8F6B2A', brown: '#3A2509', brass: '#E0A94A', brassDeep: '#7A5218',
  bone: '#F6EBD0', boneDim: '#CDBE9C', red: '#FF4B2B', green: '#3DDC97',
} as const
export const CAR_COLORS = ['#FF5A3D', '#3FA0FF', '#FFC83D', '#27D3B5', '#F060A8', '#F3EEDD'] as const
export const colorOf = (i: number) => CAR_COLORS[((i % 6) + 6) % 6]

export const label: CSSProperties = { fontFamily: FD, fontWeight: 800, letterSpacing: 0.2 }

export const Stud = ({ style }: { style?: CSSProperties }) => <i className="n-stud" style={style} />

/* ------------------------------------------------------------------ icons */

export function Flame({ size = 22, still, cool }: { size?: number; still?: boolean; cool?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 24 28" style={{ display: 'block', overflow: 'visible' }}>
      <defs><linearGradient id={`fl${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={cool ? '#8A4A2A' : '#FF4A10'} /><stop offset=".55" stopColor="#FF9A24" /><stop offset="1" stopColor="#FFE680" /></linearGradient></defs>
      <g className={still ? undefined : 'dn-flame'}>
        <path d="M12 1c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 1.6-5 3-6.6C9 11 10 12 11 12c-1.2-3.4-.6-7 1-11z" fill={`url(#fl${id})`} />
        <path d="M12 12c.6 3 3.6 4.4 3.6 7.6a3.6 3.6 0 0 1-7.2 0c0-2 1.2-3 2-4.4.5.8 1 1.2 1.6 1.2-.6-1.6-.4-3.2 0-4.4z" fill={C.hot} opacity=".95" />
      </g>
    </svg>
  )
}
export const Wave = ({ size = 20, color = '#BDF5EA' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8c3-3 5 3 8 0s5 3 8 0 3 0 4-1M2 14c3-3 5 3 8 0s5 3 8 0 3 0 4-1M2 20c3-3 5 3 8 0s5 3 8 0 3 0 4-1" /></svg>
)
export const Chevrons = ({ size = 22, color = C.ink }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6l7 6-7 6M12 6l7 6-7 6" /></svg>
)
export const Bolt = ({ size = 22, color = C.ink }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke={color} strokeWidth="1.2" strokeLinejoin="round"><path d="M13.5 2 5 13.5h6L9.5 22 19 9.5h-6.2z" /></svg>
)
export const Gauge = ({ size = 16, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round"><path d="M3.5 18a9 9 0 1 1 17 0" /><path d="M12 15l4-5" /></svg>
)

/* ------------------------------------------------------------------ cars */

/** A rally car seen from above, nose up, in a 5 x 10 box centred on 0,0 (map units). */
export function CarShape({ color, number }: { color: string; number?: number }) {
  return (
    <g>
      <ellipse cx="0.5" cy="1.1" rx="3.2" ry="5.4" fill="rgba(0,10,10,.42)" />
      {[[-2.6, -3.1], [2.6, -3.1], [-2.7, 3.2], [2.7, 3.2]].map(([x, y], i) => <rect key={i} x={x - 0.65} y={y - 1.2} width="1.3" height="2.4" rx=".5" fill="#0C0A09" />)}
      <path d="M-2.2 -4.4 Q0 -5.6 2.2 -4.4 L2.5 -1.6 L2.4 3.6 Q2.4 4.7 0 4.8 Q-2.4 4.7 -2.4 3.6 L-2.5 -1.6 Z" fill={color} stroke="rgba(10,6,4,.7)" strokeWidth=".3" />
      <path d="M-1.9 -4 Q0 -4.9 1.9 -4 L1.9 -2.6 L-1.9 -2.6 Z" fill="rgba(255,255,255,.3)" />
      <path d="M-1.6 -1.9 L1.6 -1.9 L1.35 0.55 L-1.35 0.55 Z" fill="#0F1B1C" />
      <path d="M-1.5 -1.7 L-0.1 -1.7 L-0.6 0.1 L-1.2 0.1 Z" fill="rgba(160,255,240,.4)" />
      <rect x="-.5" y="-4.5" width="1" height="9.3" fill="rgba(255,255,255,.5)" />
      <rect x="-2.5" y="4" width="5" height="1" rx=".4" fill="rgba(10,6,4,.8)" />
      <circle cx="0" cy="2.3" r="1.1" fill="#fff" opacity=".92" />
      {number !== undefined && <text x="0" y="2.75" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize="1.55" fill="#0C0A09">{number}</text>}
      <circle cx="-1.6" cy="-4.6" r=".5" fill="#FFF3B0" /><circle cx="1.6" cy="-4.6" r=".5" fill="#FFF3B0" />
    </g>
  )
}
export const CarIcon = ({ color, size = 20 }: { color: string; size?: number }) => (
  <svg width={size * 0.58} height={size} viewBox="-3.4 -6.4 6.8 12.8" style={{ display: 'block', flex: 'none', overflow: 'visible' }}><CarShape color={color} /></svg>
)

/** A carved stone corner sign: a hexagon of basalt with a glowing limit. */
export const HexSign = ({ n, size = 38, hot }: { n: number | string; size?: number; hot?: boolean }) => (
  <span className={hot ? 'dn-flash' : undefined} style={{ position: 'relative', width: size, height: size, flex: 'none', display: 'inline-block' }}>
    <svg width={size} height={size} viewBox="0 0 40 40">
      <path d="M20 2 L35.5 11 V29 L20 38 L4.5 29 V11Z" fill="#17120F" stroke="#FF8A1F" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M20 6.5 L31.6 13.2 V26.8 L20 33.5 L8.4 26.8 V13.2Z" fill="#2B2420" stroke="rgba(255,200,120,.35)" strokeWidth="1" />
    </svg>
    <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FD, fontWeight: 800, fontSize: size * 0.5, color: C.glow, textShadow: '0 0 8px rgba(255,140,40,.9)', lineHeight: 1 }}>{n}</span>
  </span>
)

/* ------------------------------------------------------------------ dial with a springing needle */

export function Dial({ value, max, size, label: lab, display, sub, redTo, range, glow }: { value: number; max: number; size: number; label: string; display: string; sub?: string; redTo?: number; range?: [number, number]; glow?: boolean }) {
  const id = useId().replace(/:/g, '')
  const A0 = -128, A1 = 128
  const ang = (v: number) => A0 + (Math.max(0, Math.min(max, v)) / max) * (A1 - A0)
  const pol = (a: number, r: number) => [50 + r * Math.sin((a * Math.PI) / 180), 50 - r * Math.cos((a * Math.PI) / 180)] as const
  const arc = (a: number, b: number, r: number) => { const [x0, y0] = pol(a, r), [x1, y1] = pol(b, r); return `M${x0} ${y0}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1} ${y1}` }
  const step = max > 8 ? max / 4 : 1
  const ticks: number[] = []
  for (let v = 0; v <= max + 0.001; v += max > 8 ? max / 20 : 1) ticks.push(v)
  return (
    <div style={{ width: size, flex: 'none', position: 'relative', textAlign: 'center' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <radialGradient id={`bz${id}`} cx=".35" cy=".25" r=".95"><stop offset="0" stopColor="#FFF0BC" /><stop offset=".4" stopColor="#E0A94A" /><stop offset="1" stopColor="#6A4410" /></radialGradient>
          <radialGradient id={`fc${id}`} cx=".5" cy=".42" r=".7"><stop offset="0" stopColor="#3A302B" /><stop offset="1" stopColor="#0E0B0A" /></radialGradient>
          <linearGradient id={`lv${id}`} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#FF4A10" /><stop offset=".6" stopColor="#FF9A24" /><stop offset="1" stopColor="#FFE680" /></linearGradient>
          <filter id={`gl${id}`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <circle cx="50" cy="53" r="48" fill="rgba(0,0,0,.5)" />
        <circle cx="50" cy="50" r="48" fill={`url(#bz${id})`} />
        <circle cx="50" cy="50" r="48" fill="none" stroke="#3E2808" strokeWidth="1.2" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const [x, y] = pol(i * 45 + 22, 44.5); return <circle key={i} cx={x} cy={y} r="1.5" fill="#6A4410" /> })}
        <circle cx="50" cy="50" r="40" fill={`url(#fc${id})`} stroke="#2A1A08" strokeWidth="1.5" />
        <path d={arc(A0, A1, 33.5)} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="5" strokeLinecap="round" />
        {value > 0 && <path d={arc(A0, ang(value), 33.5)} fill="none" stroke={`url(#lv${id})`} strokeWidth="5" strokeLinecap="round" filter={`url(#gl${id})`} />}
        {redTo !== undefined && <path d={arc(A0, ang(redTo), 33.5)} fill="none" stroke={C.red} strokeWidth="5" strokeLinecap="round" opacity=".95" />}
        {range && range[1] > range[0] && <path d={arc(ang(range[0]), ang(range[1]), 27)} fill="none" stroke={C.glow} strokeOpacity=".85" strokeWidth="2.6" strokeLinecap="round" />}
        {glow && <circle cx="50" cy="50" r="39" fill="none" stroke="#FF8A1F" strokeOpacity=".45" strokeWidth="1.6" />}
        {ticks.map((v, i) => { const [x0, y0] = pol(ang(v), 40), [x1, y1] = pol(ang(v), Number.isInteger(v / step) ? 36.5 : 38); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={Number.isInteger(v / step) ? '#FFE9B8' : 'rgba(255,230,180,.55)'} strokeWidth={Number.isInteger(v / step) ? 1.6 : 1} /> })}
        <text x="50" y="72" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={sub ? 17 : 22} fill={C.hot} style={{ filter: 'drop-shadow(0 0 4px rgba(255,140,40,.9))' }}>{display}</text>
        <text x="50" y="84" textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize="8" fill="#F3B76B" style={{ letterSpacing: 0.6 }}>{lab}</text>
        <g className="dn-needle" style={{ transform: `rotate(${ang(value)}deg)` }}>
          <path d="M48.8 56 L50 17 L51.2 56Z" fill="#FFD27A" /><path d="M50 17 L51.2 56 H50Z" fill="#C8782A" /><circle cx="50" cy="17" r="1.8" fill="#FF5A1A" />
        </g>
        <circle cx="50" cy="50" r="5.2" fill="#1A120C" stroke="#E0A94A" strokeWidth="1.6" /><circle cx="49" cy="49" r="1.5" fill="rgba(255,255,255,.7)" />
        <path d="M14 36 A40 40 0 0 1 50 10" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ cards */

const LEVEL: Record<string, { num: string; glow: string; band: string; pips: string }> = {
  s1: { num: '#C9FFF1', glow: 'rgba(60,230,200,.9)', band: '#17BFB0', pips: '#7FE8D6' },
  s2: { num: '#FFF0A8', glow: 'rgba(255,214,70,.9)', band: '#E8B82C', pips: '#FFE08A' },
  s3: { num: '#FFC080', glow: 'rgba(255,130,30,.95)', band: '#FF7A1F', pips: '#FFB05A' },
  s4: { num: '#FF8C68', glow: 'rgba(255,50,20,1)', band: '#FF3A1A', pips: '#FF6A48' },
}

/** One card, carved: basalt tablet with a glowing numeral that heats up with the speed, brass for the upgrades, molten
 *  lava for a Heat card, cracked obsidian with a green glimmer for Stress. */
export function HeatCardFace({ kind, w, selected, order, dim, delay = 0, rot = 0, onClick, still, lift = 0 }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; delay?: number; rot?: number; onClick?: () => void; still?: boolean; lift?: number }) {
  const h = Math.round(w * 1.42)
  const lv = LEVEL[kind]
  const big = w >= 40
  const r = w * 0.14
  const num = kind === 'u0' ? '0' : kind === 'u5' ? '5' : kind.startsWith('s') ? kind.slice(1) : ''
  const metal = kind === 'u0' || kind === 'u5'
  const inner: ReactNode = (() => {
    if (kind === 'H') return (
      <>
        <svg viewBox="0 0 40 56" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.7 }}><path d="M0 12 L10 18 L8 30 L18 36 L14 56 M40 20 L30 26 L32 40 L24 46 L26 56 M20 0 L22 10 L16 16" fill="none" stroke="#2A0A02" strokeWidth="2.2" /></svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '12%', display: 'flex', justifyContent: 'center' }}><Flame size={w * 0.62} still={still} /></div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '9%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.2, color: '#FFF0C0', textShadow: '0 1px 3px #7A1E04' }}>Heat</div>}
      </>
    )
    if (kind === 'X') return (
      <>
        <svg viewBox="0 0 40 56" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <path d="M20 0 L14 14 L24 22 L12 34 L22 42 L16 56" fill="none" stroke="#17E0A8" strokeWidth="1.6" opacity=".8" /><path d="M0 40 L9 36 L12 44 M40 16 L31 20 L28 12" fill="none" stroke="#17E0A8" strokeWidth="1" opacity=".5" />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '27%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.58, lineHeight: 1, color: '#9CFFE0', textShadow: '0 0 12px rgba(20,230,170,.95)' }}>?</div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '9%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.18, color: '#B8FFE8', textShadow: '0 1px 3px #000' }}>Stress</div>}
      </>
    )
    return (
      <>
        {metal && <><Stud style={{ left: 3, top: 3, transform: 'scale(.8)' }} /><Stud style={{ right: 3, top: 3, transform: 'scale(.8)' }} /><Stud style={{ left: 3, bottom: 3, transform: 'scale(.8)' }} /><Stud style={{ right: 3, bottom: 3, transform: 'scale(.8)' }} /></>}
        {!metal && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '9%', background: lv.band, boxShadow: `0 0 10px ${lv.glow}` }} />}
        <div style={{ position: 'absolute', left: w * 0.09, top: h * 0.09, fontFamily: FD, fontWeight: 800, fontSize: w * 0.22, lineHeight: 1, color: metal ? '#3A2509' : lv.num, opacity: metal ? 0.9 : 0.8 }}>{num}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '16%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.76, lineHeight: 1, color: metal ? '#3A2509' : lv.num, textShadow: metal ? '0 1px 0 rgba(255,255,255,.7)' : `0 0 ${w * 0.2}px ${lv.glow}, 0 0 ${w * 0.4}px ${lv.glow}, 0 2px 0 rgba(0,0,0,.7)` }}>{num}</div>
        {!metal && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '8%', display: 'flex', justifyContent: 'center', gap: Math.max(2, w * 0.05) }}>{Array.from({ length: Number(num) }, (_, i) => <i key={i} style={{ width: Math.max(3, w * 0.1), height: Math.max(3, w * 0.1), borderRadius: 9, background: lv.pips, boxShadow: `0 0 5px ${lv.glow}` }} />)}</div>}
        {metal && big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '9%', textAlign: 'center', fontFamily: FD, fontWeight: 800, fontSize: w * 0.15, color: '#5A3A0E' }}>Upgrade</div>}
      </>
    )
  })()
  const bg = kind === 'H' ? 'radial-gradient(80% 60% at 50% 70%, #FF9A24, #E03A0A 55%, #7A1404)'
    : kind === 'X' ? 'linear-gradient(180deg, #1B1E22, #07090B)'
    : metal ? 'linear-gradient(180deg, #FFE7A8, #E0A94A 55%, #9A6A1E)'
    : 'repeating-linear-gradient(90deg, rgba(255,255,255,.03) 0 1px, transparent 1px 6px), linear-gradient(180deg, #3C3430, #1B1614 70%, #0E0B0A)'
  const frame = kind === 'H' ? '#FFC84A' : kind === 'X' ? '#17E0A8' : metal ? '#4A2F0A' : '#8F6B2A'
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className={still ? undefined : 'dn-card'} aria-label={`card ${kind}`}
      style={{ ['--i' as string]: delay, ['--rot' as string]: `${rot}deg`, ['--ty' as string]: `${selected ? -Math.max(10, w * 0.26) : lift}px`, position: 'relative', width: w, height: h, flex: 'none', padding: 0, border: 0, background: 'none', cursor: onClick ? 'pointer' : 'default', transformOrigin: '50% 100%',
        transform: still ? `translateY(${selected ? -w * 0.26 : lift}px) rotate(${rot}deg)` : undefined, zIndex: selected ? 5 : 1, filter: dim ? 'saturate(.3) brightness(.65)' : undefined }}>
      <div className={selected ? 'dn-sel' : undefined} style={{ position: 'absolute', inset: 0, borderRadius: r, background: bg, overflow: 'hidden',
        boxShadow: selected ? undefined : `0 0 0 1.5px #070504, 0 5px 7px rgba(0,0,0,.55), inset 0 0 0 ${Math.max(1.5, w * 0.03)}px ${frame}, inset 0 0 0 ${Math.max(2.5, w * 0.05)}px rgba(0,0,0,.45)` }}>
        {inner}
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 40% at 25% 6%, rgba(255,255,255,.22), transparent 70%)', pointerEvents: 'none' }} />
      </div>
      {selected && order !== undefined && order > 0 && <span className="n-brass" style={{ position: 'absolute', top: -8, right: -5, width: 19, height: 19, borderRadius: 19, color: '#3A2509', fontFamily: FD, fontWeight: 800, fontSize: 12, lineHeight: '19px', textAlign: 'center', zIndex: 2 }}>{order}</span>}
    </button>
  )
}

/* ------------------------------------------------------------------ buttons */

type Tone = 'lava' | 'lagoon' | 'bamboo' | 'basalt'
export function StoneButton({ children, big, tone = 'lava', disabled, onClick, style }: { children: ReactNode; big?: boolean; tone?: Tone; disabled?: boolean; onClick?: () => void; style?: CSSProperties }) {
  const bg: Record<Tone, string> = {
    lava: 'linear-gradient(180deg, #FFF0A8 0%, #FFB63A 38%, #FF6A1A 78%, #D8400A)',
    lagoon: 'linear-gradient(180deg, #C8FFF1, #4FE0C4 45%, #0F9A8C)',
    bamboo: 'linear-gradient(180deg, #F6E3A0, #DDBF70 45%, #A27A32)',
    basalt: 'linear-gradient(180deg, #4A413B, #2A2420 60%, #171210)',
  }
  const edge: Record<Tone, string> = { lava: '#7A2A08', lagoon: '#06504A', bamboo: '#5C3F13', basalt: '#080605' }
  const ink: Record<Tone, string> = { lava: '#3A1204', lagoon: '#033A34', bamboo: '#3A2509', basalt: C.bone }
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`dn-btn ${tone === 'lava' ? 'dn-lavabtn' : ''}`}
      style={{ position: 'relative', border: 0, borderRadius: big ? 18 : 13, minHeight: big ? 54 : 44, padding: big ? '0 20px' : '0 12px', fontFamily: FD, fontWeight: 800, fontSize: big ? 22 : 18, letterSpacing: 0.2, cursor: disabled ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        color: disabled ? '#756B63' : ink[tone], background: disabled ? 'linear-gradient(180deg, #3A3430, #231E1B)' : bg[tone],
        boxShadow: disabled ? 'inset 0 2px 5px rgba(0,0,0,.6), 0 0 0 1.5px #0A0807' : `0 0 0 1.5px #0A0807, 0 5px 0 ${edge[tone]}, 0 12px 18px rgba(0,0,0,.5), inset 0 1.5px 0 rgba(255,255,255,.75)`,
        textShadow: disabled || tone === 'basalt' ? 'none' : '0 1px 0 rgba(255,255,255,.5)', ...style }}>
      {!disabled && tone === 'lava' && (
        <>
          {[0, 1, 2, 3, 4].map((k) => <i key={k} className="dn-spark" style={{ left: `${14 + k * 18}%`, ['--d' as string]: `${1.5 + (k % 3) * 0.4}s`, ['--dl' as string]: `${-k * 0.5}s`, ['--sx' as string]: `${(k % 2 ? 1 : -1) * (4 + k)}px` }} />)}
          <span style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', overflow: 'hidden', pointerEvents: 'none' }}><span className="dn-sheen" /></span>
        </>
      )}
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>{children}</span>
    </button>
  )
}
