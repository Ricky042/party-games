// Design K "Alpine Pass": the shared craft. A cold blue mountain pass at dusk: layered misty peaks, pine forests, snow banks,
// a lit mountain hut with string lights, drifting fog and falling snow. Panels are frosted glass, controls polished steel,
// Heat is the one warm orange. All motion is CSS/SMIL and switches off under prefers-reduced-motion.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { HeatCard } from '../../../types/heat'
import { HEAT_TRACKS } from '../../../data/heat/tracks'

export const FD = `'Barlow Condensed', 'Archivo Narrow', system-ui, sans-serif`
export const FU = `'Figtree', system-ui, sans-serif`

export const C = {
  ink: '#06101C', night: '#0B1C30', slate: '#143049', slate2: '#1F4460', teal: '#2E8C96', ice: '#BFE4F5', ice2: '#EAF6FF', frost: '#8FB9D3',
  snow: '#E3F0F8', orange: '#FF8A2A', ember: '#FFB347', fire: '#E5481F', win: '#FFCB6B', red: '#FF5A4E', green: '#3DDC97',
} as const
export const CAR = ['#FF5A4E', '#4FB4FF', '#FFD23F', '#3DDC97', '#B58CFF', '#F2F5F8'] as const
export const carColor = (seat: number) => CAR[seat % CAR.length]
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

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ------------------------------------------------------------------ CSS (keyframes and glass) */

export const KCSS = `
.kroot{font-family:${FU};color:${C.ice2};-webkit-font-smoothing:antialiased}
.kroot *{box-sizing:border-box}
.kroot button{font-family:inherit;-webkit-tap-highlight-color:transparent}
@keyframes kfall{0%{transform:translate3d(0,-14px,0);opacity:0}8%{opacity:var(--o)}92%{opacity:var(--o)}100%{transform:translate3d(var(--dx),var(--h),0);opacity:0}}
@keyframes kdrift{0%{transform:translateX(0)}100%{transform:translateX(var(--dr,-9%))}}
@keyframes kdrift2{0%{transform:translateX(var(--dr,-9%))}100%{transform:translateX(0)}}
@keyframes ktwinkle{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes kglow{0%,100%{opacity:.75}45%{opacity:1}70%{opacity:.88}}
@keyframes ksmoke{0%{transform:translate(0,0) scale(.5);opacity:0}20%{opacity:.5}100%{transform:translate(10px,-34px) scale(1.7);opacity:0}}
@keyframes kflame{0%{transform:scale(1,1) skewX(0)}30%{transform:scale(.93,1.12) skewX(4deg)}60%{transform:scale(1.05,.94) skewX(-3deg)}100%{transform:scale(.97,1.08) skewX(2deg)}}
@keyframes krise{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}
@keyframes kdeal{from{opacity:0;transform:translate(var(--fx,0),70px) rotate(calc(var(--rot,0deg) * 3)) scale(.7)}to{opacity:1;transform:none}}
@keyframes kflip{0%{opacity:0;transform:perspective(500px) rotateY(100deg) translateY(10px)}60%{opacity:1}100%{opacity:1;transform:perspective(500px) rotateY(0)}}
@keyframes kring{0%{transform:scale(.55);opacity:.9}100%{transform:scale(2.1);opacity:0}}
@keyframes kcorner{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes kshine{0%,55%{transform:translateX(-140%) skewX(-18deg)}100%{transform:translateX(420%) skewX(-18deg)}}
@keyframes kpop{0%{transform:scale(.6)}60%{transform:scale(1.18)}100%{transform:scale(1)}}
.kglass{background:linear-gradient(158deg,rgba(214,236,250,.20),rgba(110,160,200,.07) 55%,rgba(14,36,60,.30));border:1px solid rgba(214,238,255,.30);-webkit-backdrop-filter:blur(10px) saturate(1.25);backdrop-filter:blur(10px) saturate(1.25);box-shadow:inset 0 1px 0 rgba(255,255,255,.38),inset 0 -1px 0 rgba(0,0,0,.25),0 10px 26px rgba(2,8,20,.5)}
.ksteel{background:linear-gradient(180deg,#F4F9FC 0%,#BCD0DE 38%,#7F97AB 52%,#B4C8D6 100%);color:${C.ink};box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 rgba(20,40,60,.25),0 3px 0 #4A6277,0 8px 14px rgba(2,8,20,.5)}
.kfire{background:linear-gradient(180deg,#FFD08A 0%,#FF9A33 42%,#E5481F 100%);color:#2A0E02;box-shadow:inset 0 1px 0 rgba(255,255,255,.7),inset 0 -2px 0 rgba(120,20,0,.35),0 3px 0 #8C2A0D,0 0 22px rgba(255,138,42,.55),0 8px 14px rgba(2,8,20,.5)}
.kin{animation:krise .55s cubic-bezier(.2,.9,.3,1) backwards;animation-delay:var(--d,0s)}
.kbtn{cursor:pointer;border:0;transition:transform .12s,filter .12s}
.kbtn:active:not(:disabled){transform:translateY(2px) scale(.985);filter:brightness(.95)}
.kbtn:disabled{cursor:default}
@media (prefers-reduced-motion:reduce){.kroot *,.kroot *::before{animation:none!important;transition:none!important}}
`

/* ------------------------------------------------------------------ icons */

export function Flame({ size = 18, color = C.orange, lit = true, style }: { size?: number; color?: string; lit?: boolean; style?: CSSProperties }) {
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 20 24" style={{ display: 'block', overflow: 'visible', ...style }} aria-hidden>
      <g style={{ transformBox: 'fill-box', transformOrigin: '50% 100%', animation: lit ? 'kflame .9s ease-in-out infinite alternate' : undefined }}>
        <path d="M10 1c1 4 6 6.5 6 13 0 4.4-2.7 8-6 8s-6-3.6-6-8c0-2.8 1.4-4.4 2.6-5.8C7.6 6.8 9.4 5.2 10 1z" fill={color} />
        <path d="M10 10c.6 2.4 3.2 3.8 3.2 7 0 2.6-1.4 4.4-3.2 4.4S6.8 19.6 6.8 17c0-2 1.2-2.8 1.8-4C9.2 12 9.8 11.4 10 10z" fill="#FFE9B0" opacity=".92" />
      </g>
    </svg>
  )
}

/** The car body in a 34x19 box, nose pointing right. */
function CarGlyph({ color }: { color: string }) {
  return (
    <g>
      <ellipse cx="17" cy="17" rx="14" ry="2.2" fill="rgba(0,0,0,.4)" />
      <rect x="6.2" y="0.6" width="6" height="3.4" rx="1.2" fill="#05090F" /><rect x="6.2" y="15" width="6" height="3.4" rx="1.2" fill="#05090F" />
      <rect x="23" y="0.6" width="6" height="3.4" rx="1.2" fill="#05090F" /><rect x="23" y="15" width="6" height="3.4" rx="1.2" fill="#05090F" />
      <path d="M2 9.5c0-3 1.6-4.7 4.4-5.2L24 3.6c4.6.3 8 2.6 8 5.9s-3.4 5.6-8 5.9L6.4 14.7C3.6 14.2 2 12.5 2 9.5z" fill={color} stroke="#05090F" strokeWidth="1.2" />
      <path d="M2 9.5c0-3 1.6-4.7 4.4-5.2L24 3.6c1.5.1 2.9.4 4 .9L8 6.2C4.6 6.6 3.2 7.8 2 9.5z" fill="#fff" opacity=".4" />
      <path d="M15 5.4l5 .3c1 .8 1.5 2 1.5 3.8s-.5 3-1.5 3.8l-5 .3c-1-1.1-1.4-2.4-1.4-4.1S14 6.5 15 5.4z" fill="#0F2236" />
      <rect x="29.5" y="6.2" width="2.2" height="1.8" rx=".8" fill="#FFF3C4" /><rect x="29.5" y="11" width="2.2" height="1.8" rx=".8" fill="#FFF3C4" />
    </g>
  )
}

export function CarIcon({ color, size = 28, style }: { color: string; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size * 0.56} viewBox="0 0 34 19" style={{ display: 'block', overflow: 'visible', ...style }} aria-hidden><CarGlyph color={color} /></svg>
}

/* ------------------------------------------------------------------ scenery */

type Pt = [number, number]
function ridge(seed: number, w: number, base: number, amp: number, step: number): Pt[] {
  const r = rng(seed)
  const pts: Pt[] = []
  let x = -20
  let peak = false
  while (x < w + 40) {
    pts.push([x, peak ? base - amp * (0.45 + r() * 0.55) : base - amp * (0.04 + r() * 0.2)])
    x += step * (0.6 + r() * 0.8)
    peak = !peak
  }
  return pts
}

function Mountains({ w, h: h0, k }: { w: number; h: number; k: number }) {
  const h = h0
  const layers = useMemo(() => {
    const defs = [
      { seed: 4, base: h * 0.46 * k, amp: h * 0.2, step: 90, top: '#4A79A0', bot: '#7FAAC8', shade: '#335F84', cap: '#F2FAFF', dr: -4, mist: 0.1 },
      { seed: 9, base: h * 0.52 * k, amp: h * 0.17, step: 74, top: '#315C80', bot: '#5586A6', shade: '#1E4465', cap: '#D5EAF7', dr: -7, mist: 0.14 },
      { seed: 17, base: h * 0.59 * k, amp: h * 0.13, step: 60, top: '#1E4261', bot: '#336380', shade: '#122E45', cap: '#B2D3E8', dr: -10, mist: 0.1 },
    ]
    return defs.map((d) => {
      const pts = ridge(d.seed, w * 1.3, d.base, d.amp, d.step)
      const area = `M${pts.map((p) => p.join(' ')).join('L')}L${w * 1.3 + 40} ${h}L-20 ${h}Z`
      const shades: string[] = []
      const caps: string[] = []
      // pts alternate valley (even), peak (odd)
      for (let i = 1; i < pts.length - 1; i += 2) {
        const [px, py] = pts[i], [rx, ry] = pts[i + 1], [lx, ly] = pts[i - 1]
        shades.push(`M${px} ${py}L${rx} ${ry + 40}L${px + (rx - px) * 0.3} ${py + (ry - py) * 0.9 + 40}Z`)
        const k = 0.3
        caps.push(`M${px} ${py}L${px + (lx - px) * k} ${py + (ly - py) * k}L${px + (lx - px) * k * 0.4} ${py + (ly - py) * k + 6}L${px + (rx - px) * k * 0.5} ${py + (ry - py) * k + 8}L${px + (rx - px) * k} ${py + (ry - py) * k}Z`)
      }
      return { ...d, area, shades: shades.join(''), caps: caps.join('') }
    })
  }, [w, h, k])
  return (
    <>
      {layers.map((l, i) => (
        <svg key={i} width={w * 1.3} height={h} viewBox={`0 0 ${w * 1.3} ${h}`} style={{ position: 'absolute', left: 0, top: 0, animation: `${i % 2 ? 'kdrift2' : 'kdrift'} ${70 + i * 25}s ease-in-out infinite alternate`, ['--dr' as string]: `${l.dr}%` }} aria-hidden>
          <defs><linearGradient id={`kmt${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={l.top} /><stop offset=".62" stopColor={l.bot} /></linearGradient></defs>
          <path d={l.area} fill={`url(#kmt${i})`} />
          <path d={l.shades} fill={l.shade} opacity=".5" />
          <path d={l.caps} fill={l.cap} opacity=".85" />
          <rect x="-20" y={l.base - 6} width={w * 1.3 + 40} height={h * 0.16} fill={`rgba(190,222,240,${l.mist})`} />
        </svg>
      ))}
    </>
  )
}

function Mist({ w, y, tone = 'rgba(200,228,245,.5)', dur = 60, rev = false, hgt = 70, id }: { w: number; y: number; tone?: string; dur?: number; rev?: boolean; hgt?: number; id: string }) {
  return (
    <svg width={w * 1.5} height={hgt} viewBox={`0 0 ${w * 1.5} ${hgt}`} style={{ position: 'absolute', left: -w * 0.2, top: y, animation: `${rev ? 'kdrift2' : 'kdrift'} ${dur}s ease-in-out infinite alternate`, ['--dr' as string]: '-14%', pointerEvents: 'none' }} aria-hidden>
      <defs><radialGradient id={id}><stop offset="0" stopColor={tone} /><stop offset="1" stopColor="rgba(200,228,245,0)" /></radialGradient></defs>
      {[0.12, 0.38, 0.62, 0.88].map((f, i) => <ellipse key={i} cx={w * 1.5 * f} cy={hgt / 2 + (i % 2 ? 6 : -6)} rx={w * 0.34} ry={hgt * (0.34 + (i % 3) * 0.06)} fill={`url(#${id})`} />)}
    </svg>
  )
}

function Pines({ w, h, y, size, seed, tone, count, tip }: { w: number; h: number; y: number; size: number; seed: number; tone: string; count: number; tip: string }) {
  const trees = useMemo(() => {
    const r = rng(seed)
    return Array.from({ length: count }, (_, i) => ({ x: (i / count) * (w + 40) - 20 + r() * (w / count), s: size * (0.7 + r() * 0.6), j: r() * 10 })).map((t) => {
      const s = t.s
      const tier = (cy: number, k: number) => `M${t.x} ${cy - s * 0.5 * k}L${t.x + s * 0.3 * k} ${cy}L${t.x - s * 0.3 * k} ${cy}Z`
      const base = y + t.j
      return { d: tier(base - s * 0.5, 1.1) + tier(base - s * 0.2, 1.35) + tier(base + s * 0.1, 1.6), tipd: `M${t.x} ${base - s * 1.05}L${t.x + s * 0.12} ${base - s * 0.8}L${t.x - s * 0.12} ${base - s * 0.8}Z`, trunk: `M${t.x - 1.2} ${base + s * 0.1}h2.4v${s * 0.2}h-2.4z` }
    })
  }, [w, y, size, seed, count])
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
      <path d={trees.map((t) => t.trunk).join('')} fill="#0A1620" />
      <path d={trees.map((t) => t.d).join('')} fill={tone} />
      <path d={trees.map((t) => t.tipd).join('')} fill={tip} opacity=".85" />
    </svg>
  )
}

function Hut({ x, y, s, glow = 1 }: { x: number; y: number; s: number; glow?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="2" rx="46" ry="5" fill="rgba(190,225,245,.45)" />
      <circle cx="2" cy="-12" r="44" fill="url(#khutglow)" opacity={0.55 * glow} style={{ animation: 'kglow 3.4s ease-in-out infinite' }} />
      <rect x="12" y="-40" width="6" height="14" fill="#2A1C18" />
      {[0, 1, 2].map((i) => <circle key={i} cx="15" cy="-42" r="3.4" fill="rgba(220,236,248,.7)" style={{ animation: `ksmoke 4.8s ease-out ${i * 1.6}s infinite`, transformBox: 'fill-box', transformOrigin: 'center' }} />)}
      <path d="M-27 -2V-20L0 -42L27 -20V-2Z" fill="#5A3A28" /><path d="M0 -42L27 -20V-2H4Z" fill="#3E271B" />
      <path d="M-32 -18L0 -48L32 -18L26 -16L0 -39L-26 -16Z" fill="#E8F3FA" />
      <rect x="-19" y="-17" width="11" height="10" rx="1" fill={C.win} /><rect x="-19" y="-17" width="11" height="10" rx="1" fill="url(#khutwin)" style={{ animation: 'kglow 2.7s ease-in-out infinite' }} /><path d="M-13.5 -17v10M-19 -12h11" stroke="#5A3A28" strokeWidth="1" />
      <rect x="7" y="-17" width="11" height="10" rx="1" fill="url(#khutwin)" style={{ animation: 'kglow 3.1s ease-in-out .5s infinite' }} /><path d="M12.5 -17v10M7 -12h11" stroke="#5A3A28" strokeWidth="1" />
      <path d="M-4 -2V-8a3.5 3.5 0 0 1 7 0V-2Z" fill="#2A1A12" />
    </g>
  )
}

function StringLights({ x1, y1, x2, y2, sag, n = 9, seed = 3 }: { x1: number; y1: number; x2: number; y2: number; sag: number; n?: number; seed?: number }) {
  const cols = [C.orange, C.win, C.ice, '#FFE9B0', C.ember]
  const r = rng(seed)
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n
    return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t + Math.sin(Math.PI * t) * sag, c: cols[i % cols.length], d: r() * 3 }
  })
  return (
    <g>
      <path d={`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}`} fill="none" stroke="#0B1822" strokeWidth="1" />
      {pts.map((p, i) => (
        <g key={i} style={{ animation: `ktwinkle ${1.8 + (i % 3) * 0.6}s ease-in-out ${p.d}s infinite` }}>
          <circle cx={p.x} cy={p.y + 2} r="6" fill={p.c} opacity=".28" /><circle cx={p.x} cy={p.y + 2} r="2.2" fill={p.c} />
        </g>
      ))}
    </g>
  )
}

function Snowfall({ h, n = 26, seed = 5 }: { h: number; n?: number; seed?: number }) {
  const flakes = useMemo(() => {
    const r = rng(seed)
    return Array.from({ length: n }, () => ({ x: r() * 100, s: 1.5 + r() * 3, dur: 9 + r() * 11, del: -r() * 18, dx: (r() - 0.35) * 70, o: 0.35 + r() * 0.55 }))
  }, [n, seed])
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }} aria-hidden>
      {flakes.map((f, i) => (
        <i key={i} style={{ position: 'absolute', left: `${f.x}%`, top: 0, width: f.s, height: f.s, borderRadius: '50%', background: '#fff', boxShadow: f.s > 3 ? '0 0 4px rgba(255,255,255,.8)' : undefined, animation: `kfall ${f.dur}s linear ${f.del}s infinite`, ['--dx' as string]: `${f.dx}px`, ['--h' as string]: `${h + 20}px`, ['--o' as string]: f.o }} />
      ))}
    </div>
  )
}

/** The whole painted world behind a screen. `hutY` places the lit mountain hut (0..1 down the screen); `dark` deepens the lower part so panels read. */
export function Scene({ w, h, hutY = 0.36, hutScale = 1, dark = 0.55, veil = 0.12, k = 1, hutX = 0.74, moon = true }: { w: number; h: number; hutY?: number; hutScale?: number; dark?: number; veil?: number; k?: number; hutX?: number; moon?: boolean }) {
  const stars = useMemo(() => { const r = rng(21); return Array.from({ length: 34 }, () => ({ x: r() * 100, y: r() * 30, s: 0.6 + r() * 1.3, d: r() * 4 })) }, [])
  const hx = w * hutX
  const hy = h * hutY
  const hs = hutScale * Math.min(1.35, Math.max(0.7, w / 390))
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: `linear-gradient(180deg,#070F22 0%,#10294A ${26 * k}%,#2A5C86 ${44 * k}%,#8FBAD4 ${56 * k}%,#C9E1EE ${62 * k}%,#7FA9C4 ${66 * k}%,#16334D 100%)` }}>
      <div style={{ position: 'absolute', left: '-10%', right: '-10%', top: '2%', height: '34%', background: 'radial-gradient(60% 70% at 30% 40%,rgba(60,200,190,.28),transparent 70%),radial-gradient(50% 60% at 75% 30%,rgba(110,120,255,.22),transparent 70%)', animation: 'kglow 9s ease-in-out infinite', pointerEvents: 'none' }} />
      {stars.map((s, i) => <i key={i} style={{ position: 'absolute', left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, borderRadius: '50%', background: '#fff', animation: `ktwinkle ${2.5 + s.d}s ease-in-out ${s.d}s infinite` }} />)}
      {moon && <div style={{ position: 'absolute', left: '5%', top: '10%', width: Math.max(26, w * 0.09), height: Math.max(26, w * 0.09), borderRadius: '50%', background: 'radial-gradient(circle at 38% 35%,#fff,#DCEBF7 60%,#B5CCE0)', boxShadow: '0 0 30px 12px rgba(190,225,255,.35),0 0 90px 40px rgba(120,170,230,.18)' }} />}
      <Mountains w={w} h={h} k={k} />
      <Mist id="kmist1" w={w} y={h * 0.43 * k} dur={80} hgt={h * 0.1} />
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
        <defs>
          <radialGradient id="khutglow"><stop offset="0" stopColor="#FFC56A" stopOpacity=".95" /><stop offset=".4" stopColor="#FF9A3A" stopOpacity=".35" /><stop offset="1" stopColor="#FF9A3A" stopOpacity="0" /></radialGradient>
          <linearGradient id="khutwin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF3C4" /><stop offset="1" stopColor="#FFB347" /></linearGradient>
        </defs>
        <ellipse cx={hx} cy={hy + 6 * hs} rx={64 * hs} ry={9 * hs} fill="#DCEBF5" opacity=".85" /><ellipse cx={hx} cy={hy + 4 * hs} rx={50 * hs} ry={5 * hs} fill="#fff" opacity=".6" />
        <Hut x={hx} y={hy} s={hs} />
        <StringLights x1={hx - 50 * hs} y1={hy - 26 * hs} x2={hx + 52 * hs} y2={hy - 24 * hs} sag={8} n={8} seed={2} />
      </svg>
      <Pines w={w} h={h} y={h * 0.58 * k} size={h * 0.075} seed={31} tone="#0F3441" tip="#CFE6F2" count={Math.round(w / 22)} />
      <Mist id="kmist2" w={w} y={h * 0.55 * k} tone="rgba(190,225,242,.55)" dur={55} rev hgt={h * 0.1} />
      <Pines w={w} h={h} y={h * (0.7 - (1 - k) * 0.35)} size={h * 0.13} seed={77} tone="#0A242F" tip="#B7D6E8" count={Math.round(w / 38)} />
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg,rgba(5,14,28,${veil}) 0%,rgba(5,14,28,${veil}) ${30 * k}%,rgba(5,14,28,${dark}) ${62 * k}%,rgba(4,10,22,${Math.min(0.95, dark + 0.3)}) 100%)`, pointerEvents: 'none' }} />
      <Snowfall h={h} />
    </div>
  )
}

/* ------------------------------------------------------------------ the circuit */

export interface Geo { pts: { x: number; y: number; s: number }[]; L: number; d: string; at: (t: number) => { x: number; y: number; a: number; nx: number; ny: number } }
const geoCache = new Map<string, Geo>()
export function geoOf(id: 'usa' | 'gb'): Geo {
  const hit = geoCache.get(id)
  if (hit) return hit
  const P = HEAT_TRACKS[id].path
  const n = P.length
  const pts: { x: number; y: number; s: number }[] = []
  let L = 0
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n]
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      const x = f(p0[0], p1[0], p2[0], p3[0]), y = f(p0[1], p1[1], p2[1], p3[1])
      if (pts.length) { const q = pts[pts.length - 1]; L += Math.hypot(x - q.x, y - q.y) }
      pts.push({ x, y, s: L })
    }
  }
  const closing = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y)
  L += closing
  const at = (t: number) => {
    const m = ((t % 1) + 1) % 1
    const s = m * L
    let lo = 0, hi = pts.length - 1
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (pts[mid].s <= s) lo = mid; else hi = mid }
    const a = pts[lo], b = pts[(lo + 1) % pts.length]
    const bs = lo + 1 >= pts.length ? L : b.s
    const seg = Math.max(1e-6, bs - a.s)
    const u = (s - a.s) / seg
    const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
    return { x, y, a: (Math.atan2(dy, dx) * 180) / Math.PI, nx: -dy / len, ny: dx / len }
  }
  const g: Geo = { pts, L, d: `M${pts.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}Z`, at }
  geoCache.set(id, g)
  return g
}

function forestFor(id: 'usa' | 'gb') {
  const g = geoOf(id)
  const r = rng(id === 'usa' ? 11 : 12)
  const out: { x: number; y: number; s: number }[] = []
  for (let tries = 0; tries < 520 && out.length < 60; tries++) {
    const x = 4 + r() * 92, y = 4 + r() * 152
    if (g.pts.every((p, i) => i % 3 || Math.hypot(p.x - x, p.y - y) > 10.5) && out.every((o) => Math.hypot(o.x - x, o.y - y) > 5.5)) out.push({ x, y, s: 3.4 + r() * 2.6 })
  }
  return out.sort((a, b) => a.y - b.y)
}

export interface MapCar { id: string; color: string; dist: number; lane: number; you?: boolean; active?: boolean }

/** The circuit as a switchback pass in a frosted window: forest, snow banks, asphalt, space ticks, corner signs, finish, cars. */
export function PassMap({ trackId, w, h, cars = [], corners = [], nextCorner, spaces, minimal, runners = 0 }: { trackId: 'usa' | 'gb'; w: number; h: number; cars?: MapCar[]; corners?: { at: number; limit: number }[]; nextCorner?: number; spaces: number; minimal?: boolean; runners?: number }) {
  const g = geoOf(trackId)
  const trees = useMemo(() => forestFor(trackId), [trackId])
  const pos = (dist: number, lane: number) => {
    const sp = ((((dist - 1) % spaces) + spaces) % spaces) + 1
    const q = g.at((sp - 0.5) / spaces)
    const off = lane === 0 ? 1.55 : -1.55
    return { x: q.x + q.nx * off, y: q.y + q.ny * off, a: q.a }
  }
  const fin = g.at(0)
  const id = `kpm${trackId}${minimal ? 'm' : ''}`
  return (
    <svg width={w} height={h} viewBox="0 0 100 160" preserveAspectRatio="xMidYMid meet" style={{ display: 'block', overflow: 'visible' }} aria-label="The circuit">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5E8FB0" /><stop offset=".55" stopColor="#3C6C8E" /><stop offset="1" stopColor="#274C6A" /></linearGradient>
        <radialGradient id={`${id}v`} cx=".5" cy=".5" r=".75"><stop offset=".55" stopColor="rgba(6,16,30,0)" /><stop offset="1" stopColor="rgba(6,16,30,.5)" /></radialGradient>
        <pattern id={`${id}c`} width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="#fff" /><rect width="1" height="1" fill="#111" /><rect x="1" y="1" width="1" height="1" fill="#111" /></pattern>
      </defs>
      <rect x="0" y="0" width="100" height="160" rx="7" fill={`url(#${id}g)`} />
      <g>{[20, 52, 96, 128].map((y, i) => <ellipse key={i} cx={i % 2 ? 78 : 24} cy={y} rx="30" ry="10" fill="#9BC2DA" opacity=".15" />)}</g>
      {trees.map((t, i) => (
        <g key={i} transform={`translate(${t.x} ${t.y})`}>
          <ellipse cx="0.8" cy={t.s * 0.55} rx={t.s * 0.45} ry={t.s * 0.14} fill="rgba(4,14,26,.35)" />
          <path d={`M0 ${-t.s * 0.9}L${t.s * 0.36} ${-t.s * 0.2}H${-t.s * 0.36}ZM0 ${-t.s * 0.55}L${t.s * 0.46} ${t.s * 0.2}H${-t.s * 0.46}ZM0 ${-t.s * 0.2}L${t.s * 0.56} ${t.s * 0.55}H${-t.s * 0.56}Z`} fill="#0F3A47" />
          <path d={`M0 ${-t.s * 0.9}L${t.s * 0.16} ${-t.s * 0.6}H${-t.s * 0.16}Z`} fill="#DCEBF5" opacity=".9" />
        </g>
      ))}
      <path d={g.d} fill="none" stroke="rgba(4,14,26,.4)" strokeWidth="11.6" strokeLinejoin="round" transform="translate(.5 1)" />
      <path d={g.d} fill="none" stroke="#DCEBF5" strokeWidth="10.6" strokeLinejoin="round" />
      <path d={g.d} fill="none" stroke="#15222F" strokeWidth="8.4" strokeLinejoin="round" />
      <path d={g.d} fill="none" stroke="rgba(190,225,245,.22)" strokeWidth="8.2" strokeDasharray={`0.3 ${g.L / spaces - 0.3}`} />
      {!minimal && <path d={g.d} fill="none" stroke="rgba(190,225,245,.5)" strokeWidth=".45" strokeDasharray="1.6 2.2" />}
      {corners.map((c, i) => {
        const q = g.at((c.at - 1) / spaces)
        const hot = i === nextCorner
        const sx = q.x + q.nx * 9.8, sy = q.y + q.ny * 9.8
        return (
          <g key={i}>
            <line x1={q.x - q.nx * 4.2} y1={q.y - q.ny * 4.2} x2={q.x + q.nx * 4.2} y2={q.y + q.ny * 4.2} stroke={hot ? C.orange : '#FF6B5E'} strokeWidth={hot ? 1.3 : 0.9} style={hot ? { animation: 'kcorner 1.1s ease-in-out infinite' } : undefined} />
            {hot && !minimal && <circle cx={sx} cy={sy} r="5.6" fill="none" stroke={C.orange} strokeWidth=".9" style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: 'kring 1.6s ease-out infinite' }} />}
            <g transform={`translate(${sx} ${sy})`}>
              <circle r={minimal ? 3.5 : 4.2} fill="#fff" stroke={hot ? C.orange : '#E5483F'} strokeWidth={minimal ? 1.1 : 1.4} />
              <text y={minimal ? 1.5 : 1.8} textAnchor="middle" fontSize={minimal ? 4.6 : 5.4} fontWeight="800" fontFamily={FD} fill="#0B1420">{c.limit}</text>
            </g>
          </g>
        )
      })}
      <g transform={`translate(${fin.x} ${fin.y}) rotate(${fin.a})`}>
        <rect x="-1.2" y="-4.6" width="2.4" height="9.2" fill={`url(#${id}c)`} />
        <rect x="-1.2" y="-4.6" width="2.4" height="9.2" fill="none" stroke="#fff" strokeWidth=".3" />
        {!minimal && <g><rect x="-0.6" y="-7.8" width="1.2" height="3.2" fill="#C8D8E4" /><rect x="-0.6" y="4.6" width="1.2" height="3.2" fill="#C8D8E4" /><rect x="-1.6" y="-8.4" width="3.2" height="1.2" rx=".5" fill={C.orange} /></g>}
      </g>
      {cars.map((c) => {
        const q = pos(c.dist, c.lane)
        return (
          <g key={c.id} style={{ transform: `translate(${q.x}px,${q.y}px) rotate(${q.a}deg)`, transition: 'transform .9s cubic-bezier(.3,.8,.3,1)' }}>
            {c.active && <circle r="4.8" fill="none" stroke={C.orange} strokeWidth=".9" style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: 'kring 1.3s ease-out infinite' }} />}
            {c.active && <circle r="4.2" fill={C.orange} opacity=".22" />}
            {c.you && <circle r="4" fill="none" stroke="#fff" strokeWidth=".6" strokeDasharray="1 1" />}
            <g transform="scale(.19) translate(-17 -9.5)"><CarGlyph color={c.color} /></g>
          </g>
        )
      })}
      {Array.from({ length: runners }, (_, i) => (
        <g key={i}><g transform="scale(.19) translate(-17 -9.5)"><CarGlyph color={carColor(i * 2 + 1)} /></g>
          <animateMotion dur={`${9 + i * 1.7}s`} repeatCount="indefinite" rotate="auto" path={g.d} begin={`${-i * 3}s`} /></g>
      ))}
      <rect x="0" y="0" width="100" height="160" rx="7" fill={`url(#${id}v)`} pointerEvents="none" />
    </svg>
  )
}

/* ------------------------------------------------------------------ gauge */

export function Gauge({ value, max, size, label, display, sub, redFrom, warm = false }: { value: number; max: number; size: number; label: string; display: string; sub?: boolean; redFrom?: number; warm?: boolean }) {
  const c = size / 2, r = size * 0.4
  const pol = (deg: number, rad: number) => { const a = ((deg - 90) * Math.PI) / 180; return [c + Math.cos(a) * rad, c + Math.sin(a) * rad] as const }
  const arc = (a0: number, a1: number, rad: number) => { const [x0, y0] = pol(a0, rad), [x1, y1] = pol(a1, rad); return `M${x0} ${y0}A${rad} ${rad} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}` }
  const f = Math.max(0, Math.min(1, value / max))
  const deg = -135 + f * 270
  const rf = redFrom != null ? -135 + (redFrom / max) * 270 : null
  const ticks = Array.from({ length: 11 }, (_, i) => -135 + (i / 10) * 270)
  const id = `kg${label}${size}`
  return (
    <div style={{ width: size, flex: 'none', textAlign: 'center' }}>
      <svg width={size} height={size * 0.92} viewBox={`0 0 ${size} ${size * 0.92}`} style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <radialGradient id={id} cx=".5" cy=".4" r=".7"><stop offset="0" stopColor={warm ? '#3A1C10' : '#1B3A55'} /><stop offset="1" stopColor="#060F1A" /></radialGradient>
          <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4F9FC" /><stop offset=".5" stopColor="#8DA5B8" /><stop offset="1" stopColor="#D0DEE8" /></linearGradient>
        </defs>
        <circle cx={c} cy={c} r={size * 0.485} fill={`url(#${id}b)`} />
        <circle cx={c} cy={c} r={size * 0.45} fill={`url(#${id})`} />
        <path d={arc(-135, 135, r)} fill="none" stroke="rgba(190,225,245,.18)" strokeWidth={size * 0.07} strokeLinecap="round" />
        <path d={arc(-135, Math.max(-134, deg), r)} fill="none" stroke={warm ? C.orange : C.ice} strokeWidth={size * 0.07} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 3px ${warm ? C.orange : C.ice})` }} />
        {rf != null && <path d={arc(rf, 135, size * 0.355)} fill="none" stroke={C.red} strokeWidth={size * 0.03} strokeLinecap="round" opacity=".9" />}
        {ticks.map((a, i) => { const [x0, y0] = pol(a, size * 0.43), [x1, y1] = pol(a, size * (i % 5 === 0 ? 0.37 : 0.4)); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke="rgba(234,246,255,.55)" strokeWidth={i % 5 === 0 ? 1.4 : 0.8} /> })}
        <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: `${c}px ${c}px`, transition: 'transform .7s cubic-bezier(.3,1.5,.5,1)' }}>
          <path d={`M${c - 1.7} ${c + 4}L${c} ${c - r * 1.02}L${c + 1.7} ${c + 4}Z`} fill={warm ? C.ember : '#fff'} style={{ filter: `drop-shadow(0 0 2px ${warm ? C.orange : '#fff'})` }} />
        </g>
        <circle cx={c} cy={c} r={size * 0.06} fill="#B8CCDA" stroke="#05090F" strokeWidth="1" />
        <text x={c} y={c + size * 0.3} textAnchor="middle" fontFamily={FD} fontWeight="800" fontSize={sub ? size * 0.19 : size * 0.25} fill={C.ice2}>{display}</text>
      </svg>
      <div style={{ marginTop: size * 0.02, fontFamily: FD, fontWeight: 700, fontSize: 12, letterSpacing: 2, color: warm ? C.ember : C.ice }}>{label}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ cards */

const CARD_H = 1.46
export const cardLabel = (c: HeatCard) => (c === 'H' ? 'Heat' : c === 'X' ? 'Stress' : c === 'u0' ? '0' : c === 'u5' ? '5' : c.slice(1))

function SpeedoIcon({ w, tone }: { w: number; tone: string }) {
  return (
    <svg width={w} height={w * 0.5} viewBox="0 0 40 20" style={{ display: 'block' }} aria-hidden>
      <path d="M4 18A16 16 0 0 1 36 18" fill="none" stroke={tone} strokeWidth="2.4" strokeLinecap="round" opacity=".5" />
      {[0, 1, 2, 3, 4].map((i) => { const a = Math.PI + (i / 4) * Math.PI; return <line key={i} x1={20 + Math.cos(a) * 12.5} y1={18 + Math.sin(a) * 12.5} x2={20 + Math.cos(a) * 16} y2={18 + Math.sin(a) * 16} stroke={tone} strokeWidth="1.8" strokeLinecap="round" /> })}
      <path d="M20 18L28 9" stroke={tone} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** A card face: speed 1 to 4 brushed steel with a speedo, 0 and 5 frosted ice, Heat orange glass, Stress cracked dark glass. */
export function KCard({ kind, w, selected, order, dim, onClick, i = 0, deal = false, flip = false, rot = 0 }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; onClick?: () => void; i?: number; deal?: boolean; flip?: boolean; rot?: number }) {
  const h = Math.round(w * CARD_H)
  const heat = kind === 'H', stress = kind === 'X', up = kind === 'u0' || kind === 'u5'
  const num = cardLabel(kind)
  const bg = heat ? 'linear-gradient(165deg,#FFC878 0%,#FF8A2A 45%,#C23A12 100%)' : stress ? 'linear-gradient(165deg,#31405A 0%,#16213A 60%,#2B1530 100%)' : up ? 'linear-gradient(165deg,#F4FBFF 0%,#BFE4F5 50%,#7DC4DC 100%)' : 'linear-gradient(165deg,#F6FAFD 0%,#C5D6E3 42%,#8CA3B6 56%,#C9D9E5 100%)'
  const ink = heat ? '#2A0E02' : stress ? '#EAF6FF' : '#0B2033'
  const fs = Math.round(w * (heat || stress ? 0.2 : 0.62))
  return (
    <div style={{ flex: 'none', width: w, height: h, position: 'relative', animation: deal ? `kdeal .6s cubic-bezier(.2,1,.3,1) ${i * 0.06}s backwards` : flip ? `kflip .55s cubic-bezier(.3,1,.4,1) ${i * 0.13}s backwards` : undefined, ['--rot' as string]: `${rot}deg`, ['--fx' as string]: `${(3 - i) * 14}px` }}>
      <button className="kbtn" onClick={onClick} disabled={!onClick} aria-pressed={selected} aria-label={`${cardLabel(kind)} card`}
        style={{ position: 'absolute', inset: 0, padding: 0, borderRadius: Math.round(w * 0.16), background: bg, overflow: 'hidden', fontFamily: FD, color: ink, opacity: dim ? 0.42 : 1, filter: dim ? 'saturate(.5)' : undefined,
          transform: selected ? `translateY(-${Math.round(w * 0.3)}px) scale(1.06)` : `rotate(${rot}deg)`, transition: 'transform .28s cubic-bezier(.3,1.5,.5,1), box-shadow .2s',
          boxShadow: selected ? `0 0 0 2px ${C.ice2}, 0 0 20px 4px rgba(150,215,255,.65), 0 14px 20px rgba(2,8,20,.55)` : '0 0 0 1px rgba(255,255,255,.45), inset 0 1px 0 rgba(255,255,255,.7), 0 6px 10px rgba(2,8,20,.5)' }}>
        {!heat && !stress && <span style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(100deg,rgba(255,255,255,.14) 0 1px,transparent 1px 3px)', opacity: 0.6 }} />}
        <span style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '46%', background: 'linear-gradient(180deg,rgba(255,255,255,.4),rgba(255,255,255,0))' }} />
        {stress && (
          <svg viewBox="0 0 40 58" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden>
            <path d="M22 0L17 14L25 20L15 34L24 40L18 58" fill="none" stroke="#FF5A6E" strokeWidth="1.4" strokeLinejoin="round" opacity=".95" />
            <path d="M17 14L7 20M25 20L35 17M15 34L5 40M24 40L34 45" fill="none" stroke="#9EC6E6" strokeWidth=".7" opacity=".7" />
          </svg>
        )}
        {heat ? (
          <span style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
            <Flame size={w * 0.5} color="#FFF3C4" style={{ filter: 'drop-shadow(0 0 5px #FFB347)' }} />
            <b style={{ fontSize: fs, letterSpacing: 1.5, fontWeight: 800 }}>HEAT</b>
          </span>
        ) : stress ? (
          <span style={{ position: 'absolute', left: 0, right: 0, bottom: '9%', textAlign: 'center', fontSize: fs, fontWeight: 800, letterSpacing: 1.2 }}>STRESS</span>
        ) : (
          <>
            <span style={{ position: 'absolute', left: '11%', top: '5%', fontSize: w * 0.22, fontWeight: 800, lineHeight: 1 }}>{num}</span>
            <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: fs, fontWeight: 800, lineHeight: 1, paddingBottom: '12%', textShadow: '0 1px 0 rgba(255,255,255,.7)' }}>{num}</span>
            {!up && <span style={{ position: 'absolute', left: 0, right: 0, bottom: '8%', display: 'flex', justifyContent: 'center' }}><SpeedoIcon w={w * 0.52} tone="#0B2033" /></span>}
            {up && <span style={{ position: 'absolute', left: 0, right: 0, bottom: '8%', textAlign: 'center', fontSize: Math.max(8, w * 0.15), fontWeight: 700, letterSpacing: 1, opacity: 0.7 }}>UPGRADE</span>}
          </>
        )}
      </button>
      {selected && order != null && order > 0 && <span style={{ position: 'absolute', top: -Math.round(w * 0.3) - 9, left: '50%', marginLeft: -9, width: 18, height: 18, borderRadius: 18, background: C.ice2, color: C.ink, fontFamily: FD, fontWeight: 800, fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 8px rgba(160,220,255,.9)', animation: 'kpop .3s ease-out', pointerEvents: 'none' }}>{order}</span>}
    </div>
  )
}

/* ------------------------------------------------------------------ small controls */

export function Glass({ children, style, delay = 0 }: { children: ReactNode; style?: CSSProperties; delay?: number }) {
  return <div className="kglass kin" style={{ borderRadius: 16, ['--d' as string]: `${delay}s`, ...style }}>{children}</div>
}

export function Eyebrow({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: FD, fontWeight: 700, fontSize: 12.5, letterSpacing: 2, textTransform: 'uppercase', color: C.ice, opacity: 0.92 }}><span>{children}</span>{right && <span style={{ letterSpacing: 1, opacity: 0.85 }}>{right}</span>}</div>
}

export function LimitSign({ n, size = 36 }: { n: number; size?: number }) {
  return <span style={{ width: size, height: size, borderRadius: size, flex: 'none', background: 'radial-gradient(circle at 35% 30%,#fff,#DDE9F2)', border: `${Math.max(3, size * 0.11)}px solid #E5483F`, boxShadow: '0 2px 6px rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FD, fontWeight: 800, fontSize: size * 0.52, color: C.ink, lineHeight: 1 }}>{n}</span>
}

export function BigButton({ children, tone = 'fire', disabled, onClick, style }: { children: ReactNode; tone?: 'fire' | 'steel'; disabled?: boolean; onClick?: () => void; style?: CSSProperties }) {
  return (
    <button className={`kbtn ${tone === 'fire' ? 'kfire' : 'ksteel'}`} disabled={disabled} onClick={onClick}
      style={{ position: 'relative', overflow: 'hidden', minHeight: 46, borderRadius: 14, padding: '0 16px', fontFamily: FD, fontWeight: 800, fontSize: 21, letterSpacing: 1.6, textTransform: 'uppercase', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9, filter: disabled ? 'grayscale(.9) brightness(.55)' : undefined, ...style }}>
      {!disabled && <span style={{ position: 'absolute', top: 0, bottom: 0, width: '30%', left: 0, background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.6),transparent)', animation: 'kshine 4.2s ease-in-out infinite', pointerEvents: 'none' }} />}
      {children}
    </button>
  )
}
