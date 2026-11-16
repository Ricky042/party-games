// Design I, Speed Constructivist: shared pieces. Flat colour fields, huge condensed italic numerals, hard offset shadows.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { HeatCard } from '../../../types/heat'
import './i.css'

export const C = { red: '#E8372B', ink: '#14110F', paper: '#F2EBDC', cream: '#FFF8E8', mustard: '#F4B400', teal: '#17827F', tealDeep: '#0E5E5C', grey: '#8C8578' } as const
export const NUM = `'Barlow Condensed', 'Archivo Narrow', Impact, sans-serif`
export const TXT = `'Work Sans', system-ui, sans-serif`
export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
export const CARS = ['#E8372B', '#2F5BE0', '#FFF8E8', '#22A65A', '#8B46D6', '#FF6FA8'] as const
export const carColor = (seat: number) => CARS[seat % CARS.length]
export const numStyle = (size: number, extra?: CSSProperties): CSSProperties => ({ fontFamily: NUM, fontWeight: 800, fontStyle: 'italic', fontSize: size, lineHeight: 0.84, letterSpacing: -0.5, ...extra })
export const label = (extra?: CSSProperties): CSSProperties => ({ fontFamily: NUM, fontWeight: 700, fontSize: 12, letterSpacing: 1.6, textTransform: 'uppercase', lineHeight: 1, ...extra })
export const hard = (n = 3, c: string = C.ink) => `${n}px ${n}px 0 ${c}`
export const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
export const short = (s: string, n = 9) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
export const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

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

/** 0 to 1 over `dur` ms with a little overshoot at the end; restarts whenever `key` changes. */
export function useSweep(key: number, dur = 1400, delay = 450): number {
  const [k, setK] = useState(reduced() ? 1 : 0)
  useEffect(() => {
    if (reduced()) { setK(1); return }
    setK(0)
    let raf = 0
    const t0 = performance.now() + delay
    const tick = (now: number) => {
      const u = Math.min(1, Math.max(0, (now - t0) / dur))
      setK(1 - Math.pow(1 - u, 3))
      if (u < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [key, dur, delay])
  return k
}

/** A number that rolls to its new value and snaps. */
export function useCount(target: number, dur = 380): number {
  const [v, setV] = useState(target)
  const cur = useRef(target)
  useEffect(() => {
    if (reduced() || cur.current === target) { cur.current = target; setV(target); return }
    const from = cur.current
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / dur)
      const x = Math.round(from + (target - from) * (1 - Math.pow(1 - u, 3)))
      cur.current = x
      setV(x)
      if (u < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, dur])
  return v
}

/** The diagonal wipe that opens every screen: a red slab and an ink slab sweep across and away. */
export const Wipe = () => <div className="hi-wipe"><i /><i /></div>

export function Streaks({ n }: { n: number }) {
  if (!n) return null
  return <div key={n} className="hi-streaks">{[8, 30, 52, 74].map((t, i) => <i key={i} style={{ top: `${t}%`, animationDelay: `${i * 45}ms`, width: `${45 + (i % 2) * 25}%` }} />)}</div>
}

export const Flame = ({ size = 16, color = C.red, flick }: { size?: number; color?: string; flick?: boolean }) => (
  <svg width={size} height={size * 1.2} viewBox="0 0 24 29" style={{ flex: 'none', overflow: 'visible' }}>
    <g className={flick ? 'hi-flick' : undefined}>
      <path d="M12 1c1.2 6 9 9 9 17a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1.6 4.4 3 4.4C9.6 9 10 5 12 1z" fill={color} />
      <path d="M12 15c.6 3 4 4.4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 .2 1 .8 1.6 1.4 1.6-.2-2 0-3.6.6-5.6z" fill={C.mustard} />
    </g>
  </svg>
)

/** A diagonal block with hard shadow: the basic poster brick. */
export const Block = ({ bg, children, style, className, onClick }: { bg: string; children?: ReactNode; style?: CSSProperties; className?: string; onClick?: () => void }) => (
  <div className={className} onClick={onClick} style={{ background: bg, position: 'relative', ...style }}>{children}</div>
)

export interface BtnProps { className?: string; children: ReactNode; onClick?: () => void; disabled?: boolean; bg?: string; fg?: string; style?: CSSProperties; ariaLabel?: string }
export function Btn({ className = "", children, onClick, disabled, bg = C.red, fg = C.paper, style, ariaLabel }: BtnProps) {
  return (
    <button className={`hi-btn ${className}`} aria-label={ariaLabel} disabled={disabled} onClick={onClick}
      style={{ border: `2.5px solid ${C.ink}`, borderRadius: 0, background: disabled ? C.grey : bg, color: disabled ? C.paper : fg, boxShadow: disabled ? 'none' : hard(4), cursor: disabled ? 'default' : 'pointer', fontFamily: NUM, fontWeight: 800, fontStyle: 'italic', textTransform: 'uppercase', letterSpacing: 1, fontSize: 24, padding: '0 14px', minHeight: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, ...style }}>
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ cards: numeral blocks */

const FACE: Record<HeatCard, { bg: string; fg: string; n: string; tag: string }> = {
  s1: { bg: C.paper, fg: C.ink, n: '1', tag: 'SPEED' },
  s2: { bg: C.teal, fg: C.paper, n: '2', tag: 'SPEED' },
  s3: { bg: C.mustard, fg: C.ink, n: '3', tag: 'SPEED' },
  s4: { bg: C.red, fg: C.paper, n: '4', tag: 'SPEED' },
  u0: { bg: C.cream, fg: C.grey, n: '0', tag: 'ZERO' },
  u5: { bg: C.ink, fg: C.mustard, n: '5', tag: 'SPEED' },
  H: { bg: C.ink, fg: C.red, n: '', tag: 'HEAT' },
  X: { bg: C.mustard, fg: C.ink, n: '?', tag: 'STRESS' },
}

export function CardBlock({ kind, w, selected, order, dim, onClick, delay = 0, anim = 'hi-deal' }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; onClick?: () => void; delay?: number; anim?: string }) {
  const f = FACE[kind]
  const h = Math.round(w * 1.42)
  const big = w >= 40
  const stripe = kind === 'H'
    ? `repeating-linear-gradient(135deg, ${C.red} 0 ${w * 0.1}px, ${C.ink} ${w * 0.1}px ${w * 0.2}px)`
    : kind === 'X' ? `repeating-linear-gradient(135deg, ${C.ink} 0 ${w * 0.1}px, ${C.mustard} ${w * 0.1}px ${w * 0.2}px)` : undefined
  return (
    <div className={anim} style={{ ['--d' as string]: `${delay}ms`, flex: 'none', width: w, height: h, position: 'relative' }}>
      <button onClick={onClick} disabled={!onClick} aria-label={`card ${f.n || 'heat'}`}
        style={{ position: 'absolute', inset: 0, padding: 0, border: `2.5px solid ${C.ink}`, borderRadius: 0, background: f.bg, color: f.fg, cursor: onClick ? 'pointer' : 'default', overflow: 'hidden', opacity: dim ? 0.38 : 1, fontFamily: NUM,
          transform: selected ? `translate(${-w * 0.04}px, ${-w * 0.2}px) rotate(-2.5deg)` : 'none', transition: 'transform .22s cubic-bezier(.2, 1.6, .4, 1), box-shadow .2s', boxShadow: selected ? hard(Math.max(3, w * 0.09), C.red) : hard(2) }}>
        <span style={{ position: 'absolute', inset: 0, background: `linear-gradient(115deg, transparent 58%, rgba(0,0,0,.16) 58% 66%, transparent 66%)` }} />
        {kind === 'H' || kind === 'X' ? (
          <span style={{ position: 'absolute', left: 0, right: 0, top: '10%', bottom: kind === 'H' ? '10%' : '16%', background: stripe, opacity: kind === 'H' ? 0.55 : 0.9 }} />
        ) : null}
        {kind === 'H'
          ? <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ background: C.ink, padding: `${w * 0.1}px ${w * 0.12}px`, display: 'flex' }}><Flame size={w * 0.42} /></span></span>
          : <span style={{ ...numStyle(w * (kind === 'X' ? 1.0 : 1.12)), position: 'absolute', left: 0, right: 0, top: '4%', textAlign: 'center', textShadow: kind === 'X' ? `${w * 0.04}px ${w * 0.04}px 0 ${C.mustard}` : undefined, transform: 'skewX(-6deg)' }}>{f.n}</span>}
        {big && <span style={{ ...label({ fontSize: Math.max(7.5, w * 0.17), letterSpacing: 1 }), position: 'absolute', left: 0, right: 0, bottom: 3, textAlign: 'center', color: kind === 'H' ? C.paper : f.fg, background: kind === 'H' ? C.ink : undefined, padding: kind === 'H' ? '1px 0' : undefined, opacity: kind === 'H' ? 1 : 0.8 }}>{f.tag}</span>}
      </button>
      {selected && order ? <span style={{ position: 'absolute', top: -w * 0.34, left: '50%', marginLeft: -w * 0.17, width: w * 0.34, height: w * 0.34, background: C.ink, color: C.paper, fontFamily: NUM, fontWeight: 800, fontSize: w * 0.28, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(45deg)', zIndex: 2, pointerEvents: 'none' }}><span style={{ transform: 'rotate(-45deg)' }}>{order}</span></span> : null}
    </div>
  )
}

/** Six segments of engine Heat: filled bars rise with a stagger; shifted Heat shows as a ghost. */
export function HeatBars({ engine, cap = 6, ghost = 0, h = 40, w = 100, dark }: { engine: number; cap?: number; ghost?: number; h?: number | string; w?: number; dark?: boolean }) {
  const seg = (w - (cap - 1) * 3) / cap
  return (
    <div style={{ display: 'flex', gap: 3, alignItems: 'flex-end', height: h, width: w }}>
      {Array.from({ length: cap }, (_, i) => {
        const on = i < engine - ghost, gh = i < engine && !on
        return (
          <div key={`${i}-${on}`} className={on ? 'hi-bar' : undefined} style={{ ['--d' as string]: `${i * 50}ms`, width: seg, height: `${40 + (i / (cap - 1)) * 60}%`, background: on ? (i >= 4 ? C.red : C.mustard) : gh ? 'transparent' : dark ? 'rgba(20,17,15,.12)' : 'rgba(242,235,220,.14)', border: `2px solid ${gh ? C.red : on ? C.ink : dark ? 'rgba(20,17,15,.35)' : 'rgba(242,235,220,.35)'}`, borderStyle: gh ? 'dashed' : 'solid', transform: 'skewX(-12deg)', position: 'relative' }}>
            {on && i >= 4 && <span style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%) skewX(12deg)' }}><Flame size={seg * 0.6} color={C.ink} /></span>}
          </div>
        )
      })}
    </div>
  )
}
