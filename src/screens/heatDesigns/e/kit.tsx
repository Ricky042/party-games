// Design E, "Illuminated Manuscript": the shared craft. Ink-black vellum, gold leaf, rubricated red, gilded borders,
// knotwork rules, numeral roundels, illuminated initials and tarot-like card faces.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { HeatCard } from '../../../types/heat'
import { viewH, viewW } from '../../../design/simulate'

export const C = {
  ink: '#0a0806', ink2: '#120e09', vel: '#1b140c', vel2: '#251b10',
  gold: '#d9ad4f', goldHi: '#f7de92', goldLo: '#8a6218', goldDk: '#4a3410',
  red: '#a62a1e', redHi: '#d9472f', redDk: '#5c130d',
  cream: '#f1e5c7', mut: '#b5a67f', dim: '#7d714f',
  lapis: '#1f3a72', green: '#2c6a47', umber: '#3a2c1c', violet: '#3b2552',
}
export const F = {
  disp: "'Cinzel Decorative','Cinzel','Bodoni Moda',serif",
  cap: "'Cinzel','Bodoni Moda',serif",
  body: "'IM Fell English','Bodoni Moda','Libre Caslon Display',Georgia,serif",
}
/** Pigments for the cars, by seat. */
export const SEAL = ['#c8382a', '#2f64b0', '#3f9560', '#dcA22e'.toLowerCase(), '#8352a8', '#e9dcbc']
export const sealInk = (i: number) => (i === 5 || i === 3 ? '#1a1208' : '#fbf1d6')

export const GOLD_TEXT: CSSProperties = {
  background: `linear-gradient(180deg, ${C.goldHi} 0%, ${C.gold} 45%, ${C.goldLo} 100%)`,
  WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent',
}

const NOISE = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' seed='4'/><feColorMatrix values='0 0 0 0 .85  0 0 0 0 .7  0 0 0 0 .45  0 0 0 .55 0'/></filter><rect width='180' height='180' filter='url(#n)'/></svg>`)}")`

export const FONT_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700;900&family=IM+Fell+English:ital@0;1&display=swap');
.hE button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.hE *{box-sizing:border-box}
@keyframes hEpulse{0%,100%{opacity:.35;transform:scale(1)}50%{opacity:1;transform:scale(1.18)}}
@keyframes hEflick{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-.6px) scale(1.06)}}
@keyframes hEshim{0%{background-position:-120% 0}100%{background-position:220% 0}}
`

/** Measure the box this screen is drawn in (the lab frame, or the phone). */
export function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [b, setB] = useState({ w: viewW(), h: viewH() })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setB({ w: el.clientWidth || viewW(), h: el.clientHeight || viewH() })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, b] as const
}

const SAFE_T = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
const SAFE_B = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

function Defs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        <linearGradient id="eg-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.goldHi} /><stop offset=".5" stopColor={C.gold} /><stop offset="1" stopColor={C.goldLo} />
        </linearGradient>
        <linearGradient id="eg-goldh" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={C.goldLo} /><stop offset=".5" stopColor={C.goldHi} /><stop offset="1" stopColor={C.goldLo} />
        </linearGradient>
        <pattern id="eg-knot" width="24" height="12" patternUnits="userSpaceOnUse">
          <path d={KNOT.a} fill="none" stroke={C.ink} strokeWidth="4.2" />
          <path d={KNOT.a} fill="none" stroke="url(#eg-gold)" strokeWidth="2" />
          <path d={KNOT.b} fill="none" stroke={C.ink} strokeWidth="4.2" />
          <path d={KNOT.b} fill="none" stroke="url(#eg-gold)" strokeWidth="2" />
          <path d={KNOT.aOver} fill="none" stroke={C.ink} strokeWidth="4.2" />
          <path d={KNOT.aOver} fill="none" stroke="url(#eg-gold)" strokeWidth="2" />
        </pattern>
      </defs>
    </svg>
  )
}

const KNOT = (() => {
  const W = 24, A = 3.6, Y = 6
  const pts = (f: number, x0: number, x1: number) => {
    let d = ''
    for (let x = x0; x <= x1 + 0.01; x += 0.5) d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${(Y + f * A * Math.sin((2 * Math.PI * x) / W)).toFixed(2)}`
    return d
  }
  return { a: pts(1, -1, 25), b: pts(-1, -1, 25), aOver: pts(1, 9, 15) }
})()

/** A woven gold rule. */
export function Knot({ h = 12, style }: { h?: number; style?: CSSProperties }) {
  return (
    <svg width="100%" height={h} style={{ display: 'block', flexShrink: 0, ...style }} aria-hidden>
      <g transform={`scale(${h / 12})`}>
        <rect width="4000" height="12" fill="url(#eg-knot)" />
      </g>
    </svg>
  )
}

/** A rule with a little lozenge in the middle, for tighter spots. */
export function Rule({ style }: { style?: CSSProperties }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, ...style }} aria-hidden>
      <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
      <div style={{ width: 6, height: 6, transform: 'rotate(45deg)', background: C.gold, boxShadow: `0 0 0 1.5px ${C.ink}, 0 0 0 2.5px ${C.goldLo}` }} />
      <div style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold})` }} />
    </div>
  )
}

function Corner({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  const [v, h] = pos === 'tl' ? [0, 0] : pos === 'tr' ? [0, 1] : pos === 'bl' ? [1, 0] : [1, 1]
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" style={{ position: 'absolute', [v ? 'bottom' : 'top']: 1, [h ? 'right' : 'left']: 1, transform: `scale(${h ? -1 : 1}, ${v ? -1 : 1})` }} aria-hidden>
      <path d="M2 24 V9 Q2 2 9 2 H24" fill="none" stroke="url(#eg-gold)" strokeWidth="1.6" />
      <path d="M6 24 V11 Q6 6 11 6 H24" fill="none" stroke={C.goldLo} strokeWidth=".9" />
      <circle cx="7" cy="7" r="3.2" fill={C.red} stroke="url(#eg-gold)" strokeWidth="1.2" />
      <circle cx="7" cy="7" r="1" fill={C.goldHi} />
    </svg>
  )
}

/** The page: ink vellum, gilded double border with corner roundels. `children` gets the measured box. */
export function Page({ pad = 14, children }: { pad?: number; children: (b: { w: number; h: number }) => ReactNode }) {
  const [ref, b] = useBox<HTMLDivElement>()
  return (
    <div ref={ref} className="hE" style={{ position: 'absolute', inset: 0, overflow: 'hidden', color: C.cream, fontFamily: F.body, background: `radial-gradient(120% 80% at 50% 0%, ${C.vel2} 0%, ${C.ink2} 55%, ${C.ink} 100%)` }}>
      <style>{FONT_CSS}</style>
      <Defs />
      <div style={{ position: 'absolute', inset: 0, backgroundImage: NOISE, opacity: 0.16, mixBlendMode: 'screen', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(100% 70% at 50% 50%, transparent 55%, rgba(0,0,0,.55) 100%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', inset: 4, border: `1.5px solid ${C.gold}`, borderRadius: 6, boxShadow: `inset 0 0 0 1px ${C.ink}, inset 0 0 0 2px ${C.goldLo}, 0 0 14px rgba(217,173,79,.12)`, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', inset: 8, pointerEvents: 'none' }}>
        <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
      </div>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: `calc(${SAFE_T} + ${pad}px) ${pad + 4}px calc(${SAFE_B} + ${pad}px)`, minHeight: 0 }}>
        {b.w > 0 && children(b)}
      </div>
    </div>
  )
}

/** A numeral roundel: double gold ring, beaded inner ring, a numeral or letter. */
export function Roundel({ d, label, tone = 'ink', on, dim, size, font = F.cap, glow, children }: { d: number; label?: ReactNode; tone?: 'ink' | 'red' | 'gold' | 'lapis' | 'green' | 'violet'; on?: boolean; dim?: boolean; size?: number; font?: string; glow?: boolean; children?: ReactNode }) {
  const fill = tone === 'red' ? [C.redHi, C.redDk] : tone === 'gold' ? [C.goldHi, C.goldLo] : tone === 'lapis' ? ['#35609f', '#122447'] : tone === 'green' ? ['#3f8a5e', '#123a24'] : tone === 'violet' ? ['#6a3f93', '#241338'] : ['#2b2013', '#0b0805']
  const ink = tone === 'gold' ? C.ink : C.goldHi
  const gid = `rg-${tone}`
  const fs = size ?? d * 0.46
  return (
    <div style={{ width: d, height: d, position: 'relative', flexShrink: 0, opacity: dim ? 0.38 : 1, filter: glow ? `drop-shadow(0 0 ${d * 0.18}px rgba(247,222,146,.65))` : undefined }}>
      <svg width={d} height={d} viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <defs><radialGradient id={gid} cx=".35" cy=".3" r=".9"><stop offset="0" stopColor={fill[0]} /><stop offset="1" stopColor={fill[1]} /></radialGradient></defs>
        <circle cx="50" cy="50" r="47" fill={C.ink} />
        <circle cx="50" cy="50" r="46" fill="none" stroke={on ? C.goldHi : 'url(#eg-gold)'} strokeWidth="4" />
        <circle cx="50" cy="50" r="40" fill={`url(#${gid})`} />
        <circle cx="50" cy="50" r="36" fill="none" stroke={C.goldLo} strokeWidth="1.6" strokeDasharray="1.2 4.2" strokeLinecap="round" />
        <circle cx="50" cy="50" r="40" fill="none" stroke={C.ink} strokeWidth="1.4" />
        {on && <circle cx="50" cy="50" r="49" fill="none" stroke={C.goldHi} strokeWidth="1.5" opacity=".8" />}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font, fontWeight: 700, fontSize: fs, lineHeight: 1, color: ink, textShadow: tone === 'gold' ? '0 1px 0 rgba(255,255,255,.35)' : `0 1px 2px ${C.ink}` }}>
        {children ?? label}
      </div>
    </div>
  )
}

/** An illuminated initial: a rubric square under gold, with a vine in the corners. */
export function Initial({ letter, d, tone = 'red' }: { letter: string; d: number; tone?: 'red' | 'lapis' | 'green' }) {
  const g = tone === 'lapis' ? ['#2c4f93', '#0f1f44'] : tone === 'green' ? ['#2f7a52', '#0f3320'] : [C.redHi, C.redDk]
  return (
    <div style={{ width: d, height: d, position: 'relative', flexShrink: 0 }}>
      <svg width={d} height={d} viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <defs><linearGradient id={`in-${tone}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={g[0]} /><stop offset="1" stopColor={g[1]} /></linearGradient></defs>
        <rect x="2" y="2" width="96" height="96" rx="4" fill={C.ink} stroke="url(#eg-gold)" strokeWidth="3" />
        <rect x="8" y="8" width="84" height="84" rx="2" fill={`url(#in-${tone})`} stroke={C.goldLo} strokeWidth="1.2" />
        <g stroke={C.gold} strokeWidth="1.3" fill="none" opacity=".75" strokeLinecap="round">
          <path d="M10 28 q8 -2 8 -10 q0 -6 6 -8" /><circle cx="26" cy="12" r="2" fill={C.gold} />
          <path d="M90 72 q-8 2 -8 10 q0 6 -6 8" /><circle cx="74" cy="88" r="2" fill={C.gold} />
          <path d="M90 28 q-6 -1 -8 -8" /><path d="M10 72 q6 1 8 8" />
        </g>
        <g fill={C.gold} opacity=".55">{[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={14 + i * 18} cy="94" r="1" />)}</g>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.disp, fontWeight: 900, fontSize: d * 0.66, lineHeight: 1, paddingBottom: d * 0.04, ...GOLD_TEXT, filter: 'drop-shadow(0 1px 0 rgba(0,0,0,.7))' }}>{letter}</div>
    </div>
  )
}

/** Gilt (or rubric) button with an engraved inner line. */
export function Btn({ children, onClick, tone = 'gold', disabled, h = 48, style, sub }: { children: ReactNode; onClick?: () => void; tone?: 'gold' | 'red' | 'ink'; disabled?: boolean; h?: number; style?: CSSProperties; sub?: ReactNode }) {
  const bg = tone === 'gold' ? `linear-gradient(180deg, ${C.goldHi}, ${C.gold} 52%, ${C.goldLo})`
    : tone === 'red' ? `linear-gradient(180deg, ${C.redHi}, ${C.red} 55%, ${C.redDk})`
    : `linear-gradient(180deg, ${C.vel2}, ${C.ink2})`
  const fg = tone === 'gold' ? C.ink : tone === 'red' ? C.goldHi : C.gold
  return (
    <button onClick={disabled ? undefined : onClick} style={{
      height: h, borderRadius: 7, background: bg, color: fg, fontFamily: F.cap, fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase',
      fontSize: Math.max(11, Math.min(15, h * 0.3)), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
      border: `1.5px solid ${tone === 'gold' ? '#3e2a07' : C.gold}`, outline: `1px solid ${tone === 'gold' ? 'rgba(46,28,4,.55)' : 'rgba(217,173,79,.5)'}`, outlineOffset: -5,
      boxShadow: `0 3px 0 ${tone === 'gold' ? '#3a2606' : '#000'}, 0 6px 16px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.35)`,
      opacity: disabled ? 0.42 : 1, filter: disabled ? 'grayscale(.6)' : undefined, cursor: disabled ? 'default' : 'pointer', textShadow: tone === 'gold' ? '0 1px 0 rgba(255,255,255,.4)' : '0 1px 2px #000', ...style,
    }}>
      <span style={{ lineHeight: 1 }}>{children}</span>
      {sub && <span style={{ fontFamily: F.body, fontStyle: 'italic', textTransform: 'none', letterSpacing: 0, fontWeight: 400, fontSize: 11, opacity: 0.85, lineHeight: 1 }}>{sub}</span>}
    </button>
  )
}

/** A gilded panel on the vellum: thin double border, soft inner shade. */
export function Plate({ children, style, tone = 'vel' }: { children: ReactNode; style?: CSSProperties; tone?: 'vel' | 'deep' | 'red' }) {
  const bg = tone === 'red' ? `linear-gradient(180deg, #2a0f0b, #170806)` : tone === 'deep' ? `linear-gradient(180deg, #0e0a06, #080604)` : `linear-gradient(180deg, ${C.vel2}, ${C.vel})`
  return (
    <div style={{ position: 'relative', background: bg, border: `1px solid ${C.gold}`, borderRadius: 6, boxShadow: `inset 0 0 0 2px ${C.ink}, inset 0 0 0 3px ${C.goldLo}, inset 0 0 22px rgba(0,0,0,.55), 0 4px 14px rgba(0,0,0,.5)`, ...style }}>
      {children}
    </div>
  )
}

export function Flame({ w = 14, color = C.redHi, lit = true }: { w?: number; color?: string; lit?: boolean }) {
  return (
    <svg width={w} height={w * 1.25} viewBox="0 0 24 30" aria-hidden style={{ flexShrink: 0, animation: lit ? 'hEflick 1.8s ease-in-out infinite' : undefined }}>
      <path d="M12 1 C13 7 21 11 21 19 A9 9 0 0 1 3 19 C3 14 6 12 7 8 C9 10 10 10 10.5 6 C11 4 11.5 2.5 12 1 Z" fill={lit ? color : 'none'} stroke={lit ? C.goldHi : C.dim} strokeWidth="1.5" strokeLinejoin="round" opacity={lit ? 1 : 0.55} />
      {lit && <path d="M12 12 C13 16 16 17 16 21 A4 4 0 0 1 8 21 C8 18 11 17 12 12 Z" fill={C.goldHi} opacity=".9" />}
    </svg>
  )
}

/** Cards as gilded tarot faces: 5 : 7. */
export const CARD_NAME: Record<HeatCard, string> = { s1: 'Crawl', s2: 'Cruise', s3: 'Surge', s4: 'Fury', u0: 'Idle', u5: 'Zenith', H: 'Heat', X: 'Stress' }
const CARD_VAL: Record<HeatCard, string> = { s1: '1', s2: '2', s3: '3', s4: '4', u0: '0', u5: '5', H: '', X: '?' }
export function CardFace({ kind, w, selected, dim, lift, count }: { kind: HeatCard; w: number; selected?: boolean; dim?: boolean; lift?: boolean; count?: number }) {
  const h = Math.round(w * 1.42)
  const ground: Record<HeatCard, [string, string]> = {
    s1: ['#27487f', '#0c1a38'], s2: ['#27487f', '#0c1a38'], s3: ['#27487f', '#0c1a38'], s4: ['#27487f', '#0c1a38'],
    u0: ['#4a3b27', '#1a130b'], u5: ['#2f7a52', '#0b2a19'], H: ['#b4321f', '#4a0f08'], X: ['#4a2f69', '#150b24'],
  }
  const g = ground[kind]
  const big = w >= 62
  const mid = w >= 46
  const v = CARD_VAL[kind]
  const sp = kind === 's1' || kind === 's2' || kind === 's3' || kind === 's4' ? Number(v) : 0
  const emblem = w * 0.62
  return (
    <div style={{
      width: w, height: h, borderRadius: Math.max(4, w * 0.09), position: 'relative', flexShrink: 0, opacity: dim ? 0.4 : 1,
      transform: lift ? `translateY(${-w * 0.22}px)` : undefined, transition: 'transform .18s',
      background: `linear-gradient(160deg, ${g[0]}, ${g[1]})`,
      boxShadow: selected ? `0 0 0 1.5px ${C.goldHi}, 0 0 0 3px ${C.ink}, 0 0 16px rgba(247,222,146,.7), 0 8px 12px rgba(0,0,0,.6)` : `0 0 0 1px ${C.ink}, 0 4px 8px rgba(0,0,0,.6)`,
      border: `${Math.max(1.5, w * 0.03)}px solid ${selected ? C.goldHi : C.gold}`, overflow: 'hidden', fontFamily: F.cap, color: C.goldHi,
    }}>
      <div style={{ position: 'absolute', inset: Math.max(2, w * 0.045), border: `1px solid ${C.goldLo}`, borderRadius: Math.max(2, w * 0.05), pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', inset: 0, backgroundImage: NOISE, opacity: 0.12, mixBlendMode: 'screen' }} />
      {mid && <div style={{ position: 'absolute', left: w * 0.1, top: w * 0.07, fontWeight: 700, fontSize: w * 0.2, lineHeight: 1 }}>{v || '·'}</div>}
      {mid && <div style={{ position: 'absolute', right: w * 0.1, bottom: w * 0.07, fontWeight: 700, fontSize: w * 0.2, lineHeight: 1, transform: 'rotate(180deg)' }}>{v || '·'}</div>}
      <div style={{ position: 'absolute', left: 0, right: 0, top: h * 0.2, height: h * 0.56, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width={emblem} height={emblem} viewBox="0 0 60 60" aria-hidden>
          {(sp > 0 || kind === 'u5' || kind === 'u0') && (
            <>
              <circle cx="30" cy="30" r="26" fill="rgba(0,0,0,.28)" stroke="url(#eg-gold)" strokeWidth="2.4" />
              <circle cx="30" cy="30" r="21" fill="none" stroke={C.goldLo} strokeWidth="1" strokeDasharray="1 3.4" strokeLinecap="round" />
              {kind !== 'u0' && Array.from({ length: kind === 'u5' ? 5 : sp }).map((_, i, arr) => (
                <circle key={i} cx={30 + (i - (arr.length - 1) / 2) * 6.2} cy={9 + Math.abs(i - (arr.length - 1) / 2) * 1.2} r="1.9" fill={C.goldHi} />
              ))}
              <text x="30" y="40" textAnchor="middle" fontFamily={F.disp} fontWeight="900" fontSize="26" fill="url(#eg-gold)" stroke={C.ink} strokeWidth=".6" paintOrder="stroke">{v}</text>
              {kind === 'u0' && <path d="M14 46 L46 14" stroke={C.red} strokeWidth="3" strokeLinecap="round" opacity=".9" />}
            </>
          )}
          {kind === 'H' && (
            <>
              <circle cx="30" cy="30" r="26" fill="rgba(0,0,0,.35)" stroke="url(#eg-gold)" strokeWidth="2.4" />
              <path d="M30 6 C32 17 47 22 47 38 A17 17 0 0 1 13 38 C13 28 20 24 21 15 C25 19 27 18 28 12 C28.5 9 29.4 7.5 30 6 Z" fill={C.red} stroke={C.goldHi} strokeWidth="2" strokeLinejoin="round" />
              <path d="M30 26 C32 33 38 35 38 42 A8 8 0 0 1 22 42 C22 36 28 34 30 26 Z" fill={C.goldHi} />
            </>
          )}
          {kind === 'X' && (
            <>
              <circle cx="30" cy="30" r="26" fill="rgba(0,0,0,.35)" stroke="url(#eg-gold)" strokeWidth="2.4" />
              <path d="M6 30 Q30 8 54 30 Q30 52 6 30 Z" fill="#0b0613" stroke={C.goldHi} strokeWidth="2" />
              <circle cx="30" cy="30" r="8.5" fill={C.violet} stroke={C.goldHi} strokeWidth="1.6" />
              <path d="M30 22 L26 31 L32 31 L28 39" fill="none" stroke={C.goldHi} strokeWidth="2" strokeLinejoin="round" />
            </>
          )}
        </svg>
      </div>
      {big ? (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: h * 0.06, textAlign: 'center', fontSize: w * 0.125, letterSpacing: '.18em', textTransform: 'uppercase', fontWeight: 600, color: C.gold }}>{CARD_NAME[kind]}</div>
      ) : null}
      {count && count > 1 ? <div style={{ position: 'absolute', top: 2, right: 3, fontSize: 10, fontWeight: 700, color: C.cream }}>×{count}</div> : null}
    </div>
  )
}

/** The engine's heat: a row of sockets, each a flame when it holds one. `pending` flames are about to be paid. */
export function HeatGauge({ n, max, pending = 0, size = 16 }: { n: number; max: number; pending?: number; size?: number }) {
  const slots = Math.max(max, n)
  return (
    <div style={{ display: 'flex', gap: Math.max(1, size * 0.12), alignItems: 'flex-end' }}>
      {Array.from({ length: slots }).map((_, i) => {
        const lit = i < n
        const paying = lit && i >= n - pending
        return (
          <div key={i} style={{ position: 'relative', width: size * 0.95, height: size * 1.4, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, background: lit ? 'rgba(166,42,30,.18)' : 'rgba(0,0,0,.4)', boxShadow: `inset 0 0 0 1px ${lit ? C.goldLo : '#3a2d18'}` }}>
            <Flame w={size * 0.74} lit={lit} color={paying ? '#ff8a4a' : C.redHi} />
            {paying && <div style={{ position: 'absolute', inset: -1, borderRadius: 4, boxShadow: `0 0 0 1.5px ${C.goldHi}`, animation: 'hEpulse 1.2s infinite' }} />}
          </div>
        )
      })}
    </div>
  )
}

/** Small-caps label. */
export const Label = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div style={{ fontFamily: F.cap, fontWeight: 600, fontSize: 10, letterSpacing: '.2em', textTransform: 'uppercase', color: C.gold, lineHeight: 1, ...style }}>{children}</div>
)

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX']
export const roman = (n: number) => ROMAN[n] ?? String(n)
