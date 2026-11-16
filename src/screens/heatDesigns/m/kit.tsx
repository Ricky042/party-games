// Design M "Neon Rain City": the shared craft. A painted night city in the rain (Scene), glass and brushed alloy with neon
// edge-light for every panel, neon cars, LED-segment dials, glass cards. Motion lives in ./neon.css.
import { useId, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import type { HeatCard } from '../../../types/heat'
import { seeded, useSize } from '../f/kit'
import './neon.css'

export { useSize, seeded }
export const FD = `'Chakra Petch', 'Barlow Condensed', 'Figtree', system-ui, sans-serif`
export const FU = `'Figtree', system-ui, sans-serif`
export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

export const C = {
  night: '#07041A', ink: '#0D0828', violet: '#1B0F45', violet2: '#2D1768', violet3: '#4A2A94',
  mag: '#FF2E93', magSoft: '#FF8CC6', cyan: '#19E3F0', cyanSoft: '#9AF4FA', amber: '#FFB020', amberSoft: '#FFDA8C',
  white: '#F6F2FF', mute: '#A99EDB', red: '#FF4466', green: '#3CFFB0', alloy: '#C9C6E2', alloyLit: '#F1F0FF', alloyDeep: '#6C679A',
} as const
export const CAR_COLORS = ['#FF2E93', '#19E3F0', '#FFB020', '#9B7BFF', '#3CFFB0', '#F6F2FF'] as const
export const colorOf = (i: number) => CAR_COLORS[((i % 6) + 6) % 6]
export const glowText = (c: string, k = 1) => `0 0 ${4 * k}px ${c}, 0 0 ${12 * k}px ${c}99, 0 0 ${26 * k}px ${c}55`

/* ------------------------------------------------------------------ surfaces */

/** Tinted glass: blurs the street behind it, with a neon hairline and a lit top edge. */
export const glassStyle: CSSProperties = {
  background: 'linear-gradient(158deg, rgba(74,42,148,.46), rgba(14,8,42,.68) 62%, rgba(40,10,70,.6))',
  backdropFilter: 'blur(10px) saturate(1.5)', WebkitBackdropFilter: 'blur(10px) saturate(1.5)',
  borderRadius: 16, color: C.white,
  boxShadow: '0 0 0 1px rgba(154,244,250,.3), inset 0 1px 0 rgba(255,255,255,.28), inset 0 0 26px rgba(255,46,147,.1), 0 10px 26px rgba(4,0,20,.55)',
}
/** Darker, denser glass for wells (hand tray, gear slot). */
export const wellStyle: CSSProperties = {
  background: 'linear-gradient(180deg, rgba(4,2,20,.72), rgba(20,8,50,.6))',
  boxShadow: 'inset 0 4px 12px rgba(0,0,0,.7), inset 0 0 0 1px rgba(154,244,250,.16), 0 1px 0 rgba(255,255,255,.1)',
}
/** Brushed alloy plate. */
export const alloyStyle: CSSProperties = {
  background: `linear-gradient(180deg, rgba(255,255,255,.4), rgba(255,255,255,0) 40%, rgba(20,10,60,.22)), repeating-linear-gradient(90deg, rgba(255,255,255,.12) 0 1px, transparent 1px 3px), linear-gradient(${C.alloyLit}, ${C.alloy} 55%, ${C.alloyDeep})`,
  borderRadius: 12, color: C.night,
  boxShadow: `0 3px 0 #3A3566, 0 0 18px rgba(25,227,240,.25), 0 10px 18px rgba(4,0,20,.55), inset 0 1.5px 0 rgba(255,255,255,.85), inset 0 0 0 1px rgba(40,30,100,.4)`,
}

/** neon corner brackets on a glass panel: cyan top left, magenta bottom right */
export const Brackets = ({ inset = 3, size = 11 }: { inset?: number; size?: number }) => (
  <>
    <i style={{ position: 'absolute', left: inset, top: inset, width: size, height: size, borderLeft: `2px solid ${C.cyan}`, borderTop: `2px solid ${C.cyan}`, borderTopLeftRadius: 5, filter: `drop-shadow(0 0 3px ${C.cyan})`, pointerEvents: 'none' }} />
    <i style={{ position: 'absolute', right: inset, bottom: inset, width: size, height: size, borderRight: `2px solid ${C.mag}`, borderBottom: `2px solid ${C.mag}`, borderBottomRightRadius: 5, filter: `drop-shadow(0 0 3px ${C.mag})`, pointerEvents: 'none' }} />
  </>
)
export const Bolt = ({ style }: { style?: CSSProperties }) => (
  <i style={{ position: 'absolute', width: 6, height: 6, borderRadius: 6, background: 'radial-gradient(circle at 35% 30%, #fff, #A9AEC6 45%, #50537A)', boxShadow: '0 1px 1px rgba(0,0,0,.55)', ...style }} />
)

/* ------------------------------------------------------------------ small icons */

export function Flame({ size = 22, still, hot = true }: { size?: number; still?: boolean; hot?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 24 28" style={{ display: 'block', overflow: 'visible' }}>
      <defs><linearGradient id={`fl${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={hot ? '#FF2E93' : '#C21E70'} /><stop offset=".5" stopColor="#FF7A3A" /><stop offset="1" stopColor="#FFE08A" /></linearGradient></defs>
      <g className={still ? undefined : 'dm-flame'} style={{ filter: 'drop-shadow(0 0 4px rgba(255,80,140,.8))' }}>
        <path d="M12 1c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 1.6-5 3-6.6C9 11 10 12 11 12c-1.2-3.4-.6-7 1-11z" fill={`url(#fl${id})`} />
        <path d="M12 12c.6 3 3.6 4.4 3.6 7.6a3.6 3.6 0 0 1-7.2 0c0-2 1.2-3 2-4.4.5.8 1 1.2 1.6 1.2-.6-1.6-.4-3.2 0-4.4z" fill="#FFF6D8" opacity=".95" />
      </g>
    </svg>
  )
}
export const Snow = ({ size = 20, color = '#9AF4FA' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" /></svg>
)
export const Chevrons = ({ size = 22, color = C.night }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6l7 6-7 6M12 6l7 6-7 6" /></svg>
)
export const Pulse = ({ size = 22, color = C.night }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 13h4l2.5-7 4 14 3-9 1.5 2H22" /></svg>
)

/* ------------------------------------------------------------------ cars */

/** A neon street racer seen from above, nose up, drawn in a 5 x 10 box centred on 0,0 (units of the circuit map). */
export function CarShape({ color, number }: { color: string; number?: number }) {
  return (
    <g>
      <ellipse cx="0" cy="0.4" rx="3.9" ry="6.2" fill={color} opacity=".22" />
      {[[-2.6, -3.1], [2.6, -3.1], [-2.7, 3.2], [2.7, 3.2]].map(([x, y], i) => <rect key={i} x={x - 0.65} y={y - 1.2} width="1.3" height="2.4" rx=".5" fill="#05020F" />)}
      <path d="M-2.2 -4.4 Q0 -5.6 2.2 -4.4 L2.5 -1.6 L2.4 3.6 Q2.4 4.7 0 4.8 Q-2.4 4.7 -2.4 3.6 L-2.5 -1.6 Z" fill="#150C36" stroke={color} strokeWidth=".55" />
      <path d="M-2.1 -3.6 Q0 -4.6 2.1 -3.6 L2.2 -1.6 L-2.2 -1.6Z" fill={color} opacity=".85" />
      <path d="M-1.6 -1.7 L1.6 -1.7 L1.35 0.7 L-1.35 0.7 Z" fill="#0A0620" stroke="rgba(255,255,255,.35)" strokeWidth=".25" />
      <path d="M-1.4 -1.5 L-0.1 -1.5 L-0.6 0.3 L-1.1 0.3 Z" fill="rgba(255,255,255,.3)" />
      <rect x="-.4" y="-4.4" width=".8" height="9" fill={color} opacity=".7" />
      <rect x="-2.4" y="4" width="4.8" height=".9" rx=".4" fill="#FF3355" />
      <circle cx="0" cy="2.4" r="1.15" fill="#F6F2FF" opacity=".95" />
      {number !== undefined && <text x="0" y="2.85" textAnchor="middle" fontFamily={FD} fontWeight={700} fontSize="1.6" fill="#0D0828">{number}</text>}
      <circle cx="-1.6" cy="-4.7" r=".55" fill="#FFF8D0" /><circle cx="1.6" cy="-4.7" r=".55" fill="#FFF8D0" />
    </g>
  )
}
export const CarIcon = ({ color, size = 20 }: { color: string; size?: number }) => (
  <svg width={size * 0.58} height={size} viewBox="-3.6 -6.6 7.2 13.2" style={{ display: 'block', flex: 'none', overflow: 'visible', filter: `drop-shadow(0 0 3px ${color}aa)` }}><CarShape color={color} /></svg>
)

/* ------------------------------------------------------------------ the painted night city */

interface Win { x: number; y: number; w: number; h: number; c: string; blink?: boolean }
interface Bld { x: number; w: number; h: number; wins: Win[]; antenna?: boolean; sign?: { c: string; y: number; sw: number; sh: number }; step?: number; round?: boolean }

const WIN_COL = ['#FFB020', '#FFD98A', '#19E3F0', '#FF2E93', '#FFF2D0', '#9B7BFF']
function skyline(seed: number, W: number, hMin: number, hMax: number, wMin: number, wMax: number, density: number, blinks: number, signs: number): Bld[] {
  const r = seeded(seed)
  const out: Bld[] = []
  let x = -r() * wMin * 0.5
  let nb = 0
  while (x < W) {
    let w = wMin + r() * (wMax - wMin)
    if (x + w > W - 4 && x + w < W + 12) w = W - x
    if (x + w + wMin * 0.8 > W && x + w < W) w = W - x
    const h = hMin + Math.pow(r(), 1.5) * (hMax - hMin)
    const wins: Win[] = []
    const ww = Math.max(2.4, w / 8), gap = ww * 1.8, hh = ww * 1.5, gy = hh * 1.8
    for (let wx = x + gap * 0.7; wx + ww < x + w - gap * 0.4; wx += gap) {
      for (let wy = 6 + r() * 4; wy + hh < h - 4; wy += gy) {
        if (r() > density) continue
        wins.push({ x: wx, y: wy, w: ww, h: hh, c: WIN_COL[Math.floor(r() * r() * WIN_COL.length)] })
      }
    }
    nb++
    out.push({ x, w, h, wins, antenna: r() < 0.28, step: r() < 0.4 ? 0.7 + r() * 0.15 : undefined, round: r() < 0.12 })
    x += w - (r() < 0.3 ? w * 0.15 : 0)
  }
  // a few blinking windows and neon signs
  for (let i = 0; i < blinks; i++) { const b = out[Math.floor(r() * out.length)]; if (b.wins.length) b.wins[Math.floor(r() * b.wins.length)].blink = true }
  for (let i = 0; i < signs; i++) {
    const b = out[Math.floor(r() * out.length)]
    if (b.w > 16 && b.h > 60 && !b.sign) b.sign = { c: [C.mag, C.cyan, C.amber][i % 3], y: 14 + r() * (b.h * 0.4), sw: 5 + r() * 3, sh: 22 + r() * 22 }
  }
  void nb
  return out
}

function SkylineSvg({ blds, W, H, fill, edge, uid, signGlow = true }: { blds: Bld[]; W: number; H: number; fill: string; edge?: string; uid: string; signGlow?: boolean }) {
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ flex: 'none', display: 'block' }}>
      {blds.map((b, i) => {
        const top = H - b.h
        const body = b.step
          ? `M${b.x} ${H}V${top + b.h * 0.15}H${b.x + b.w * (1 - b.step) / 2}V${top}H${b.x + b.w - b.w * (1 - b.step) / 2}V${top + b.h * 0.15}H${b.x + b.w}V${H}Z`
          : b.round ? `M${b.x} ${H}V${top + 8}Q${b.x + b.w / 2} ${top - 8} ${b.x + b.w} ${top + 8}V${H}Z`
            : `M${b.x} ${H}V${top}H${b.x + b.w}V${H}Z`
        return (
          <g key={i}>
            <path d={body} fill={fill} />
            {edge && <path d={`M${b.x} ${H}V${top}H${b.x + b.w}`} fill="none" stroke={edge} strokeWidth="1.1" opacity=".7" />}
            {b.antenna && <g><rect x={b.x + b.w / 2 - 0.6} y={top - 16} width="1.2" height="16" fill={fill} /><circle className="dm-blink" cx={b.x + b.w / 2} cy={top - 16} r="1.6" fill="#FF3355" style={{ ['--dl' as string]: `${-(i % 5) * 0.4}s`, filter: 'drop-shadow(0 0 3px #FF3355)' }} /></g>}
            {b.wins.map((w, k) => <rect key={k} className={w.blink ? 'dm-win' : undefined} x={w.x} y={top + w.y} width={w.w} height={w.h} fill={w.c} opacity={0.92} style={w.blink ? { ['--d' as string]: `${3 + (k % 4)}s`, ['--dl' as string]: `${-k * 0.7}s` } : undefined} />)}
            {b.sign && ((sg) => (
              <g className="dm-flick" style={{ ['--dl' as string]: `${-i * 0.9}s`, filter: signGlow ? `drop-shadow(0 0 4px ${sg.c}) drop-shadow(0 0 10px ${sg.c})` : undefined }}>
                <rect x={b.x + b.w - sg.sw - 2} y={top + sg.y} width={sg.sw} height={sg.sh} rx="1.4" fill="none" stroke={sg.c} strokeWidth="1.4" />
                {[0.2, 0.45, 0.7].map((f) => <path key={f} d={`M${b.x + b.w - sg.sw} ${top + sg.y + sg.sh * f}h${sg.sw - 4}`} stroke={sg.c} strokeWidth="1.2" strokeLinecap="round" />)}
              </g>
            ))(b.sign)}
          </g>
        )
      })}
      <defs><linearGradient id={`hz${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,60,160,0)" /><stop offset="1" stopColor="rgba(255,60,160,.28)" /></linearGradient></defs>
      <rect x="0" y={H * 0.45} width={W} height={H * 0.55} fill={`url(#hz${uid})`} style={{ mixBlendMode: 'screen' }} />
    </svg>
  )
}

export interface SceneProps { horizon?: number; dim?: number }

/** The full-bleed painted backdrop: violet sky and neon haze, a blimp, three skyline layers drifting at different speeds with
 *  glowing windows and flickering signs, an elevated train, a wet street that mirrors it all, rain, puddle ripples, steam. */
export function Scene({ horizon = 0.3, dim = 0.4 }: SceneProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const uid = useId().replace(/:/g, '')
  const hz = Math.round(h * horizon)
  const farH = Math.round(Math.min(hz * 0.62, 190)), midH = Math.round(Math.min(hz * 0.9, 290)), nearH = Math.round(Math.min(hz * 0.8, 250))
  const far = useMemo(() => (w ? skyline(4, w, farH * 0.35, farH * 0.95, 14, 30, 0.35, 0, 0) : []), [w, farH])
  const mid = useMemo(() => (w ? skyline(12, w, midH * 0.3, midH * 0.98, 20, 44, 0.62, 10, 6) : []), [w, midH])
  const near = useMemo(() => (w ? skyline(31, w, nearH * 0.25, nearH, 26, 62, 0.3, 4, 3) : []), [w, nearH])
  const drops = useMemo(() => { const r = seeded(77); return Array.from({ length: 44 }, () => ({ x: r() * 112 - 6, l: 12 + r() * 26, d: 0.65 + r() * 0.5, dl: -r() * 1.2, o: 0.35 + r() * 0.5 })) }, [])
  const ripples = useMemo(() => { const r = seeded(5); return Array.from({ length: 9 }, () => ({ x: r(), y: r(), s: 16 + r() * 34, d: 1.8 + r() * 1.6, dl: -r() * 3 })) }, [])
  const streaks = useMemo(() => { const r = seeded(21); return Array.from({ length: 12 }, (_, i) => ({ x: r(), l: 40 + r() * 140, c: [C.mag, C.cyan, C.amber][i % 3], w: 3 + r() * 6, d: 2.4 + r() * 3, dl: -r() * 4 })) }, [])
  const layer = (blds: Bld[], H: number, fill: string, edge: string | undefined, dur: number, key: string, opacity = 1, reflect = 0.3) => (
    <div className="dm-drift" style={{ top: hz - H, width: w * 2, height: H * 2, ['--d' as string]: `${dur}s`, opacity }}>
      <div style={{ display: 'flex', height: H }}>{[0, 1].map((i) => <SkylineSvg key={i} blds={blds} W={w} H={H} fill={fill} edge={edge} uid={`${uid}${key}${i}`} />)}</div>
      <div style={{ height: H, opacity: reflect, filter: 'blur(1.4px)', WebkitMaskImage: 'linear-gradient(180deg, #000, transparent 88%)', maskImage: 'linear-gradient(180deg, #000, transparent 88%)' }}>
        <div style={{ display: 'flex', height: H, transform: 'scaleY(-1)' }}>{[0, 1].map((i) => <SkylineSvg key={i} blds={blds} W={w} H={H} fill={fill} uid={`${uid}${key}r${i}`} signGlow={false} />)}</div>
      </div>
    </div>
  )
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.night, pointerEvents: 'none' }} aria-hidden>
      {w > 0 && (
        <>
          {/* sky */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hz + 2, background: 'linear-gradient(180deg, #14083F 0%, #2E1275 22%, #5A1A92 46%, #B02A92 74%, #FF4FA0 100%)' }} />
          <div className="dm-halo" style={{ position: 'absolute', left: w * 0.12, top: hz * 0.2, width: w * 1.1, height: hz * 1.5, background: 'radial-gradient(closest-side, rgba(255,80,170,.5), rgba(255,46,147,0) 72%)' }} />
          <div className="dm-halo" style={{ position: 'absolute', left: w * 0.5, top: hz * 0.5, width: w * 0.9, height: hz * 1.1, background: 'radial-gradient(closest-side, rgba(25,227,240,.28), rgba(25,227,240,0) 72%)', animationDelay: '-2.4s' }} />
          {/* low clouds lit from below */}
          <div className="dm-drift" style={{ top: hz * 0.3, width: w * 2, height: hz * 0.5, ['--d' as string]: '150s', opacity: 0.7 }}>
            {[0, 1].map((i) => <svg key={i} width={w} height={hz * 0.5} viewBox="0 0 100 40" preserveAspectRatio="none" style={{ position: 'absolute', left: i * w, top: 0 }}>
              <defs><linearGradient id={`cl${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A0E5C" stopOpacity=".0" /><stop offset=".6" stopColor="#7A1F8F" stopOpacity=".55" /><stop offset="1" stopColor="#FF4FA0" stopOpacity=".45" /></linearGradient></defs>
              <path d="M0 30Q8 18 18 26T38 24T58 28T78 22T100 30V40H0Z" fill={`url(#cl${uid})`} /><path d="M0 36Q12 28 26 34T54 33T80 31T100 36V40H0Z" fill="#3A1070" opacity=".5" />
            </svg>)}
          </div>
          {/* a blimp with an ad panel and blinking lights */}
          <div className="dm-blimp" style={{ top: hz * 0.2, ['--d' as string]: '80s', ['--dl' as string]: '-22s' }}>
            <svg width="74" height="30" viewBox="0 0 74 30" style={{ display: 'block' }}>
              <ellipse cx="34" cy="13" rx="32" ry="10" fill="#1A0F45" stroke="#6A4AC0" strokeWidth=".8" />
              <ellipse cx="30" cy="9" rx="22" ry="3.4" fill="rgba(255,255,255,.1)" />
              <rect x="14" y="8" width="30" height="8" rx="2" fill="#2A0A3A" stroke={C.mag} strokeWidth=".8" style={{ filter: 'drop-shadow(0 0 3px #FF2E93)' }} />
              <path d="M18 12h22" stroke={C.mag} strokeWidth="1.6" strokeLinecap="round" opacity=".9" />
              <path d="M62 8l10-5v10zM62 18l10 5v-10z" fill="#1A0F45" stroke="#6A4AC0" strokeWidth=".6" />
              <rect x="28" y="22" width="12" height="4" rx="1.5" fill="#150C36" />
              <circle className="dm-blink" cx="4" cy="13" r="1.8" fill="#FF3355" style={{ filter: 'drop-shadow(0 0 4px #FF3355)' }} />
              <circle className="dm-blink" cx="70" cy="3" r="1.4" fill="#3CFFB0" style={{ ['--dl' as string]: '-.8s', filter: 'drop-shadow(0 0 4px #3CFFB0)' }} />
            </svg>
          </div>
          {/* ground: the wet street */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: hz, bottom: 0, background: 'linear-gradient(180deg, #3A0F5E 0%, #1E0B45 14%, #120733 46%, #0A041F 100%)' }} />
          {layer(far, farH, '#3B1A7A', undefined, 360, 'f', 0.95, 0.22)}
          {/* elevated train: a lit string of windows crossing behind the mid skyline */}
          <div className="dm-blimp" style={{ top: hz - midH * 0.42, ['--d' as string]: '16s', ['--dl' as string]: '-5s' }}>
            <svg width="150" height="8" viewBox="0 0 150 8" style={{ display: 'block', filter: 'drop-shadow(0 0 4px rgba(255,220,140,.9))' }}>
              {[0, 1, 2].map((k) => <g key={k}><rect x={k * 50} y="0" width="47" height="7" rx="2" fill="#241050" />{Array.from({ length: 8 }, (_, j) => <rect key={j} x={k * 50 + 3 + j * 5.5} y="1.6" width="3.6" height="3" fill="#FFE9A8" />)}</g>)}
            </svg>
          </div>
          {layer(mid, midH, '#170B3E', '#B060FF', 190, 'm', 1, 0.34)}
          {layer(near, nearH, '#07031A', '#FF2E93', 110, 'n', 1, 0.26)}
          {/* kerb light: the horizon line of the street */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: hz - 1, height: 2, background: `linear-gradient(90deg, ${C.mag}, ${C.cyan} 50%, ${C.mag})`, boxShadow: `0 0 10px 2px rgba(255,46,147,.7), 0 0 26px 5px rgba(25,227,240,.35)`, opacity: 0.9 }} />
          {/* long coloured reflections of the signs in the wet road */}
          {streaks.map((s, i) => <i key={i} className="dm-streak" style={{ position: 'absolute', left: `${s.x * 100}%`, top: hz + 2, width: s.w, height: s.l, background: `linear-gradient(180deg, ${s.c}cc, ${s.c}00)`, filter: 'blur(2.5px)', opacity: 0.55, ['--d' as string]: `${s.d}s`, ['--dl' as string]: `${s.dl}s` }} />)}
          {/* wet sheen across the tarmac */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: hz + 8, bottom: 0, background: 'repeating-linear-gradient(180deg, rgba(160,190,255,.05) 0 2px, transparent 2px 9px), linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(160,200,255,.09) 46%, rgba(255,255,255,0) 60%)' }} />
          {/* steam from the street vents */}
          {[0.14, 0.82].map((x, vi) => (
            <div key={vi} style={{ position: 'absolute', left: `${x * 100}%`, top: hz + 24 + vi * 40, width: 0, height: 0 }}>
              {[0, 1, 2].map((k) => <i key={k} className="dm-steam" style={{ left: -9, top: -9, width: 22, height: 22, ['--d' as string]: '4.6s', ['--dl' as string]: `${-k * 1.5 - vi}s`, ['--sx' as string]: `${(vi ? -1 : 1) * (8 + k * 6)}px` }} />)}
            </div>
          ))}
          {/* puddle ripples */}
          {ripples.map((p, i) => <i key={i} className="dm-ripple" style={{ left: `${p.x * 92}%`, top: hz + 26 + p.y * Math.max(10, h - hz - 40), width: p.s, height: p.s * 0.32, ['--d' as string]: `${p.d}s`, ['--dl' as string]: `${p.dl}s` }} />)}
          {/* the lower dark: panels sit here */}
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: hz + 20, background: `linear-gradient(180deg, rgba(7,4,26,0), rgba(7,4,26,${dim}) 45%, rgba(7,4,26,${dim + 0.2}))` }} />
          {/* rain, lit by the signs */}
          <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', ['--H' as string]: `${h}px` }}>
            {drops.map((d, i) => <i key={i} className="dm-rain" style={{ left: `${d.x}%`, height: d.l, opacity: d.o, ['--d' as string]: `${d.d}s`, ['--dl' as string]: `${d.dl}s`, animationName: 'dm-rainfall' }} />)}
          </div>
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 90% at 50% 40%, rgba(0,0,0,0) 52%, rgba(4,1,18,.6) 100%)' }} />
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ an LED dial with a springing needle */

export function Dial({ value, max, size, label, display, sub, redTo, range, hot }: { value: number; max: number; size: number; label: string; display: string; sub?: string; redTo?: number; range?: [number, number]; hot?: boolean }) {
  const id = useId().replace(/:/g, '')
  const A0 = -130, A1 = 130
  const segs = max > 8 ? 20 : max
  const ang = (v: number) => A0 + (Math.max(0, Math.min(max, v)) / max) * (A1 - A0)
  const pol = (a: number, r: number) => [50 + r * Math.sin((a * Math.PI) / 180), 50 - r * Math.cos((a * Math.PI) / 180)] as const
  const arc = (a: number, b: number, r: number) => { const [x0, y0] = pol(a, r), [x1, y1] = pol(b, r); return `M${x0} ${y0}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1} ${y1}` }
  const lit = Math.round((Math.max(0, Math.min(max, value)) / max) * segs)
  const mix = (t: number) => (hot ? (t <= (redTo ?? 0) / max ? C.red : C.amber) : t < 0.5 ? C.cyan : t < 0.8 ? '#C57BFF' : C.mag)
  return (
    <div style={{ width: size, flex: 'none', position: 'relative', textAlign: 'center' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <linearGradient id={`bz${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F4F2FF" /><stop offset=".3" stopColor="#9A94C8" /><stop offset=".55" stopColor="#E2E0F6" /><stop offset=".8" stopColor="#6C679A" /><stop offset="1" stopColor="#3A3566" /></linearGradient>
          <radialGradient id={`fc${id}`} cx=".5" cy=".4" r=".75"><stop offset="0" stopColor="#2C1A6E" /><stop offset="1" stopColor="#07031A" /></radialGradient>
        </defs>
        <circle cx="50" cy="53" r="48" fill="rgba(4,0,20,.55)" />
        <circle cx="50" cy="50" r="48" fill={`url(#bz${id})`} />
        <circle cx="50" cy="50" r="42.5" fill="#0A0524" />
        <circle cx="50" cy="50" r="41" fill={`url(#fc${id})`} stroke={hot ? 'rgba(255,176,32,.55)' : 'rgba(25,227,240,.55)'} strokeWidth="1" />
        {Array.from({ length: segs }, (_, i) => {
          const a = A0 + (i / segs) * (A1 - A0), b = A0 + ((i + 0.78) / segs) * (A1 - A0)
          const on = i < lit, c = mix(i / segs)
          const inRange = range && range[1] > range[0] && (i + 1) / segs > range[0] / max && i / segs < range[1] / max && !on
          return <path key={i} className="dm-seg" d={arc(a, b, 35)} fill="none" strokeLinecap="butt" strokeWidth={max > 8 ? 5.5 : 6.5}
            stroke={on ? c : inRange ? '#FFFFFF' : 'rgba(255,255,255,.09)'} opacity={inRange ? 0.55 : 1} style={{ filter: on ? `drop-shadow(0 0 2.2px ${c})` : undefined }} />
        })}
        <text x="50" y="72" textAnchor="middle" fontFamily={FD} fontWeight={700} fontSize={sub ? 17 : 21} fill="#FFFFFF" style={{ letterSpacing: 0.5, filter: 'drop-shadow(0 0 3px rgba(154,244,250,.8))' }}>{display}</text>
        <text x="50" y="84" textAnchor="middle" fontFamily={FD} fontWeight={600} fontSize="7.4" fill={hot ? C.amberSoft : C.cyanSoft} style={{ letterSpacing: 2 }}>{label}</text>
        <g className="dm-needle" style={{ transform: `rotate(${ang(value)}deg)` }}>
          <path d="M49.2 52 L50 20 L50.8 52Z" fill="#fff" style={{ filter: `drop-shadow(0 0 2px ${C.mag})` }} /><circle cx="50" cy="19.5" r="1.7" fill={C.mag} style={{ filter: `drop-shadow(0 0 3px ${C.mag})` }} />
        </g>
        <circle cx="50" cy="50" r="5" fill="#150C36" stroke="#C9C6E2" strokeWidth="1.6" /><circle cx="49" cy="49" r="1.5" fill="rgba(255,255,255,.8)" />
        <path d="M14 34 A40 40 0 0 1 46 11" fill="none" stroke="rgba(255,255,255,.3)" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </div>
  )
}

/* ------------------------------------------------------------------ cards */

const FACE: Record<string, { a: string; bg: string; n: number }> = {
  s1: { a: '#19E3F0', bg: 'linear-gradient(165deg, #0E4A63, #091A3A 70%)', n: 1 },
  s2: { a: '#8FA0FF', bg: 'linear-gradient(165deg, #2B2F8A, #0F0D3A 70%)', n: 2 },
  s3: { a: '#FFB020', bg: 'linear-gradient(165deg, #6A3B10, #240F20 70%)', n: 3 },
  s4: { a: '#FF2E93', bg: 'linear-gradient(165deg, #7A1260, #200A3A 70%)', n: 4 },
}

/** One playing card: tinted glass with an edge-light and an LED speed bar, brushed alloy for the 0 and 5 upgrades, a black
 *  ember card for Heat, a hazard-striped crackling card for Stress. */
export function HeatCardFace({ kind, w, selected, order, dim, delay = 0, rot = 0, onClick, still, lift = 0 }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; delay?: number; rot?: number; onClick?: () => void; still?: boolean; lift?: number }) {
  const h = Math.round(w * 1.42)
  const f = FACE[kind]
  const big = w >= 40
  const metal = kind === 'u0' || kind === 'u5'
  const accent = kind === 'H' ? '#FF5A8A' : kind === 'X' ? '#FFB020' : metal ? '#F1F0FF' : f.a
  const num = kind === 'u0' ? '0' : kind === 'u5' ? '5' : kind.startsWith('s') ? kind.slice(1) : ''
  const r = w * 0.13
  const inner: ReactNode = (() => {
    if (kind === 'H') return (
      <>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(90% 70% at 50% 62%, rgba(255,60,140,.6), transparent 70%)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: '14%', display: 'flex', justifyContent: 'center' }}><Flame size={w * 0.58} still={still} /></div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '10%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.2, letterSpacing: 2, color: '#FFD0E4', textShadow: glowText('#FF2E93', 0.5) }}>HEAT</div>}
      </>
    )
    if (kind === 'X') return (
      <>
        {[0, 1].map((k) => <div key={k} style={{ position: 'absolute', left: 0, right: 0, [k ? 'bottom' : 'top']: 0, height: '15%', overflow: 'hidden', background: '#FFB020' }}><div className="dm-hazard" style={{ position: 'absolute', inset: '0 -24px', background: 'repeating-linear-gradient(-45deg, #1A0B2E 0 6px, transparent 6px 12px)' }} /></div>)}
        <svg viewBox="0 0 40 52" style={{ position: 'absolute', left: '12%', top: '20%', width: '76%', height: '60%' }}>
          <path d="M20 1 L15 14 L24 20 L13 32 L22 38 L17 51" fill="none" stroke="#FF2E93" strokeWidth="2.6" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 3px #FF2E93)' }} /><path d="M20 1 L15 14 L24 20 L13 32 L22 38 L17 51" fill="none" stroke="#FFF3D0" strokeWidth=".9" strokeLinejoin="round" />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '37%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.46, lineHeight: 1, color: '#FFF3D0', textShadow: glowText('#FFB020', 0.5) }}>?</div>
        {big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '19%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.14, letterSpacing: 1.6, color: '#FFD9A0' }}>STRESS</div>}
      </>
    )
    const col = metal ? '#1D1450' : '#fff'
    return (
      <>
        <div style={{ position: 'absolute', left: w * 0.09, top: h * 0.05, fontFamily: FD, fontWeight: 700, fontSize: w * 0.23, lineHeight: 1, color: metal ? '#3A3270' : accent }}>{num}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '14%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.76, lineHeight: 1, color: col, textShadow: metal ? '0 1px 0 rgba(255,255,255,.8)' : glowText(accent, w / 60) }}>{num}</div>
        {!metal && <div style={{ position: 'absolute', left: '16%', right: '16%', bottom: '8%', display: 'flex', gap: Math.max(1, w * 0.03) }}>{Array.from({ length: f.n }, (_, k) => <i key={k} style={{ flex: 1, height: Math.max(3, w * 0.07), borderRadius: 2, background: accent, boxShadow: `0 0 6px ${accent}` }} />)}</div>}
        {metal && <div style={{ position: 'absolute', left: '16%', right: '16%', bottom: '9%', height: Math.max(3, w * 0.07), borderRadius: 3, background: 'repeating-linear-gradient(90deg, #3A3270 0 3px, transparent 3px 6px)', opacity: 0.7 }} />}
        {metal && big && <div style={{ position: 'absolute', left: 0, right: 0, bottom: '16%', textAlign: 'center', fontFamily: FD, fontWeight: 700, fontSize: w * 0.13, letterSpacing: 1.6, color: '#3A3270' }}>UPGRADE</div>}
        {metal && <><Bolt style={{ left: 3, top: 3, transform: 'scale(.7)' }} /><Bolt style={{ right: 3, top: 3, transform: 'scale(.7)' }} /></>}
      </>
    )
  })()
  const bg = kind === 'H' ? 'linear-gradient(180deg, #22103C, #07031A)' : kind === 'X' ? 'linear-gradient(180deg, #4A1740, #1A0B2E)' : metal ? `repeating-linear-gradient(90deg, rgba(255,255,255,.18) 0 1px, transparent 1px 3px), linear-gradient(160deg, ${C.alloyLit}, ${C.alloy} 55%, ${C.alloyDeep})` : f.bg
  return (
    <button type="button" disabled={!onClick} onClick={onClick} className={still ? undefined : 'dm-card'} aria-label={`card ${kind}`}
      style={{ ['--i' as string]: delay, ['--rot' as string]: `${rot}deg`, ['--ty' as string]: `${selected ? -Math.max(10, w * 0.28) : lift}px`, position: 'relative', width: w, height: h, flex: 'none', padding: 0, border: 0, background: 'none', cursor: onClick ? 'pointer' : 'default', transformOrigin: '50% 100%',
        transform: still ? `translateY(${selected ? -w * 0.28 : lift}px) rotate(${rot}deg)` : undefined, zIndex: selected ? 5 : 1, filter: dim ? 'saturate(.3) brightness(.65)' : undefined }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: r, background: bg, overflow: 'hidden',
        boxShadow: selected ? `0 0 0 2px #fff, 0 0 0 4px ${accent}, 0 0 22px 6px ${accent}aa, 0 12px 16px rgba(4,0,20,.55)` : `0 0 0 1.5px ${accent}cc, 0 0 10px ${accent}55, 0 5px 8px rgba(4,0,20,.55), inset 0 0 14px ${accent}33` }}>
        {inner}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(118deg, rgba(255,255,255,.2), rgba(255,255,255,0) 36%), radial-gradient(60% 40% at 25% 6%, rgba(255,255,255,.22), transparent 70%)', pointerEvents: 'none' }} />
      </div>
      {selected && order !== undefined && order > 0 && <span style={{ position: 'absolute', top: -8, right: -5, width: 19, height: 19, borderRadius: 19, background: C.mag, color: '#fff', fontFamily: FD, fontWeight: 700, fontSize: 12, lineHeight: '19px', textAlign: 'center', boxShadow: `0 0 10px ${C.mag}, 0 0 0 1.5px #fff`, zIndex: 2 }}>{order}</span>}
    </button>
  )
}

/* ------------------------------------------------------------------ buttons */

export function NeonButton({ children, big, tone = 'hot', disabled, onClick, style }: { children: ReactNode; big?: boolean; tone?: 'hot' | 'cyan' | 'alloy' | 'glass'; disabled?: boolean; onClick?: () => void; style?: CSSProperties }) {
  const bg = tone === 'hot' ? 'linear-gradient(180deg, #FF7AC0, #FF2E93 48%, #C2166E)' : tone === 'cyan' ? 'linear-gradient(180deg, #B8FBFF, #19E3F0 50%, #0A9DB8)' : tone === 'glass' ? 'linear-gradient(180deg, rgba(120,90,220,.45), rgba(30,14,80,.7))' : `linear-gradient(180deg, ${C.alloyLit}, ${C.alloy} 60%, ${C.alloyDeep})`
  const glow = tone === 'hot' ? C.mag : tone === 'cyan' ? C.cyan : tone === 'glass' ? C.cyanSoft : C.alloy
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="dm-btn"
      style={{ position: 'relative', overflow: 'hidden', border: 0, borderRadius: big ? 16 : 12, minHeight: big ? 52 : 44, padding: big ? '0 18px' : '0 12px', fontFamily: FD, fontWeight: 700, fontSize: big ? 20 : 17, letterSpacing: big ? 1.4 : 0.8, textTransform: 'uppercase', cursor: disabled ? 'default' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: tone === 'hot' ? '#fff' : tone === 'cyan' ? '#04122A' : tone === 'glass' ? C.white : '#1D1450', background: disabled ? 'linear-gradient(180deg, #3A3566, #241E4A)' : bg,
        boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.5), 0 0 0 1px rgba(255,255,255,.08)' : `0 0 0 1.5px ${glow}, 0 0 18px 2px ${glow}88, 0 5px 0 rgba(4,0,20,.55), inset 0 1.5px 0 rgba(255,255,255,.6)`,
        textShadow: disabled ? 'none' : tone === 'hot' ? '0 0 8px rgba(255,255,255,.7), 0 1px 2px rgba(80,0,40,.6)' : 'none', opacity: disabled ? 0.8 : 1, ...(disabled ? { color: '#7C76A8' } : null), ...style }}>
      {!disabled && (tone === 'hot' || tone === 'cyan') && <span className="dm-sheen" />}
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>{children}</span>
    </button>
  )
}

/** A speed-limit roundel: a neon amber ring around the corner's Heat-free speed. */
export const LimitSign = ({ n, size = 38, hot }: { n: number | string; size?: number; hot?: boolean }) => (
  <span className={hot ? 'dm-flash' : undefined} style={{ position: 'relative', width: size, height: size, flex: 'none', display: 'inline-block' }}>
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ filter: `drop-shadow(0 0 4px ${C.amber})` }}><circle cx="20" cy="20" r="17" fill="#0D0828" stroke={C.amber} strokeWidth="3.4" /><circle cx="20" cy="20" r="13" fill="none" stroke="rgba(255,176,32,.4)" strokeWidth="1" strokeDasharray="2 2.4" /></svg>
    <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FD, fontWeight: 700, fontSize: size * 0.48, color: C.amberSoft, lineHeight: 1, textShadow: glowText(C.amber, 0.4) }}>{n}</span>
  </span>
)

export const sectionLabel: CSSProperties = { fontFamily: FD, fontWeight: 700, fontSize: 12, letterSpacing: 2.2, textTransform: 'uppercase' }
