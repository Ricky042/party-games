// Design H kit: pixel sprites (rects, crisp edges), palette, fonts, pixel boxes, LED bits and card faces.
import { useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { HeatCard } from '../../../types/heat'
import { speedOf } from '../../../utils/heat/heatDeck'
import './h.css'

export const PX = "'Press Start 2P', 'Courier New', monospace"
export const SL = "'Silkscreen', 'Press Start 2P', 'Courier New', monospace"
export const C = {
  bg: '#0d0221', bg2: '#1b0a3f', panel: '#150833', panel2: '#241052', line: '#5b2bd1',
  pink: '#ff2e88', cyan: '#19e3ff', yellow: '#ffe14a', orange: '#ff9a1f', red: '#ff3b30', green: '#3dff7a', mag: '#ff4fd8',
  white: '#f4f1ff', dim: '#8d7fc4', dark: '#07010f', asph: '#34304f',
}
export const SEAT = ['#ff3b30', '#19e3ff', '#ffe14a', '#3dff7a', '#ff4fd8', '#ff9a1f']
export const colorOf = (seat: number) => SEAT[seat % SEAT.length]
export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

export function mix(hex: string, to: string, t: number) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16)
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t)
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`
}

/** Load the arcade fonts once. */
let fontsDone = false
export function useFonts() {
  useEffect(() => {
    if (fontsDone || typeof document === 'undefined') return
    fontsDone = true
    const l = document.createElement('link')
    l.rel = 'stylesheet'
    l.href = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Silkscreen:wght@400;700&display=swap'
    document.head.appendChild(l)
  }, [])
}

export function useSize(ref: RefObject<HTMLElement | null>): { w: number; h: number } {
  const [s, setS] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setS((o) => (o.w === el.clientWidth && o.h === el.clientHeight ? o : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return s
}

/* ------------------------------------------------------------------ sprites */

export type Sprite = string[]
/** rasterise a sprite into merged horizontal runs of rects. `pal` maps a char to a colour. */
export function SpriteRects({ s, pal }: { s: Sprite; pal: Record<string, string> }) {
  const out: ReactNode[] = []
  s.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      if (ch === '.' || !pal[ch]) { x++; continue }
      let e = x
      while (e + 1 < row.length && row[e + 1] === ch) e++
      out.push(<rect key={`${x}-${y}`} x={x} y={y} width={e - x + 1} height={1} fill={pal[ch]} />)
      x = e + 1
    }
  })
  return <>{out}</>
}

const carPal = (c: string): Record<string, string> => ({ b: c, h: mix(c, '#ffffff', 0.55), d: mix(c, '#000000', 0.45), k: '#0a0314', w: '#1a1230', g: '#aef3ff', t: '#403a5c', y: '#ffe14a' })

/** rear view, 17 x 11 (the lobby grid) */
const REAR: Sprite = [
  '..hhhhhhhhhhhhh..',
  '..bbbbbbbbbbbbb..',
  '..dd.........dd..',
  'kkk..hhhhhhh..kkk',
  'kwk.bbbbbbbbb.kwk',
  'kwk.bgggggggb.kwk',
  'kwkdbbbbbbbbbdkwk',
  'kwkdbbddbddbbdkwk',
  'kkkdbbbbbbbbbdkkk',
  '.kk.dddddddddd.kk',
  '..yy..kkkkk..yy..',
]
/** top view, 5 x 7 (the map) */
const TOP: Sprite = ['.bhb.', 'wbgbw', '.bbb.', 'wbdbw', 'wbbbw', '.bbb.', 'kbbbk']
/** big top view, 9 x 13 (the order strip and standings) */
const TOPL: Sprite = [
  '...bhb...', '..bbhbb..', 'wwbgggbww', 'wwbgggbww', '..bbbbb..', '..bdddb..', '..bdddb..', 'wwbbbbbww', 'wwbbbbbww', '..bbbbb..', '.kbbbbbk.', 'kkbbbbbkk', 'kk.....kk',
]
const FLAME: Sprite = ['...r...', '...r...', '..rro..', '.rroor.', '.rooyor', 'rooyyyr', 'rooyyyr', '.rooyr.', '..rrr..']
const FLAME2: Sprite = ['..r....', '..rr...', '..rro..', '.rrooo.', 'rrooyor', 'rooyyyr', 'rooyyyr', '.rooyr.', '..rrr..']
const flamePal = { r: '#ff3b30', o: '#ff9a1f', y: '#ffe14a' }

export function RearCar({ color, w, ghost }: { color: string; w: number; ghost?: boolean }) {
  return (
    <svg width={w} height={Math.round((w * 11) / 17)} viewBox="0 0 17 11" shapeRendering="crispEdges" style={{ display: 'block', opacity: ghost ? 0.3 : 1, filter: ghost ? 'grayscale(1)' : undefined }}>
      <SpriteRects s={REAR} pal={carPal(color)} />
    </svg>
  )
}
export function TopCar({ color, h, big, rot = 0 }: { color: string; h: number; big?: boolean; rot?: number }) {
  const s = big ? TOPL : TOP
  const cw = s[0].length, ch = s.length
  return (
    <svg width={Math.round((h * cw) / ch)} height={h} viewBox={`0 0 ${cw} ${ch}`} shapeRendering="crispEdges" style={{ display: 'block', transform: rot ? `rotate(${rot}deg)` : undefined }}>
      <SpriteRects s={s} pal={carPal(color)} />
    </svg>
  )
}
export function Flame({ size = 14, anim = true, dim }: { size?: number; anim?: boolean; dim?: boolean }) {
  const pal = dim ? { r: '#3a2748', o: '#4a3358', y: '#5a4268' } : flamePal
  return (
    <span style={{ position: 'relative', display: 'inline-block', width: Math.round((size * 7) / 9), height: size, flex: 'none' }}>
      <svg width="100%" height="100%" viewBox="0 0 7 9" shapeRendering="crispEdges" className={anim && !dim ? 'hx-fl1' : undefined} style={{ position: 'absolute', inset: 0 }}><SpriteRects s={FLAME} pal={pal} /></svg>
      {anim && !dim && <svg width="100%" height="100%" viewBox="0 0 7 9" shapeRendering="crispEdges" className="hx-fl2" style={{ position: 'absolute', inset: 0 }}><SpriteRects s={FLAME2} pal={pal} /></svg>}
    </span>
  )
}

/* ------------------------------------------------------------------ pixel boxes and text */

/** A box with notched pixel corners: border colour b, fill bg, unit u. */
export function pbox(b: string, bg: string, u = 3, extra: CSSProperties = {}): CSSProperties {
  return { position: 'relative', background: bg, margin: u, boxShadow: `${-u}px 0 0 0 ${b}, ${u}px 0 0 0 ${b}, 0 ${-u}px 0 0 ${b}, 0 ${u}px 0 0 ${b}`, ...extra }
}
export const label: CSSProperties = { fontFamily: SL, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase' }

export function Bulbs({ n, w, color = C.yellow }: { n: number; w: number; color?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', width: w }}>
      {Array.from({ length: n }, (_, i) => <i key={i} className={i % 2 ? 'hx-bulbA' : 'hx-bulbB'} style={{ width: 5, height: 5, background: color, boxShadow: `0 0 4px ${color}`, display: 'block' }} />)}
    </div>
  )
}

type Tone = 'yellow' | 'green' | 'pink' | 'cyan' | 'dark'
const TONES: Record<Tone, [string, string, string]> = { yellow: [C.yellow, '#b88a00', C.dark], green: [C.green, '#0f8a3a', C.dark], pink: [C.pink, '#8e0a4c', C.white], cyan: [C.cyan, '#07788c', C.dark], dark: [C.panel2, '#0a0420', C.dim] }

export function ArcadeBtn({ children, tone = 'yellow', disabled, onClick, style, small, blink, on }: { children: ReactNode; tone?: Tone; disabled?: boolean; onClick?: () => void; style?: CSSProperties; small?: boolean; blink?: boolean; on?: boolean }) {
  const t = TONES[tone]
  const u = 3
  const f = disabled ? '#241a45' : t[0]
  const s = disabled ? '#120a2a' : t[1]
  return (
    <button className={`hx-btn ${blink && !disabled ? 'hx-flash' : ''}`} disabled={disabled} onClick={onClick} style={{
      border: 0, margin: u, padding: small ? '8px 8px' : '11px 12px', fontFamily: PX, fontSize: small ? 9 : 11, lineHeight: 1.25, color: disabled ? '#5d4f8a' : t[2], background: f,
      boxShadow: `${-u}px 0 0 0 ${on ? C.white : f}, ${u}px 0 0 0 ${on ? C.white : f}, 0 ${-u}px 0 0 ${on ? C.white : f}, 0 ${u}px 0 0 ${on ? C.white : f}, 0 ${u * 2 + 1}px 0 0 ${s}, ${-u}px ${u * 2 - 1}px 0 0 ${s}, ${u}px ${u * 2 - 1}px 0 0 ${s}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, ...style,
    }}>{children}</button>
  )
}

/* ------------------------------------------------------------------ card faces */

export const CARD_COL: Record<HeatCard, { c: string; d: string; label: string }> = {
  s1: { c: '#3a9bff', d: '#14407a', label: 'SPEED' }, s2: { c: '#3dff7a', d: '#0f6a30', label: 'SPEED' }, s3: { c: '#ffe14a', d: '#8a6a00', label: 'SPEED' }, s4: { c: '#ff7a2a', d: '#7a2a00', label: 'SPEED' },
  u0: { c: '#9d94c8', d: '#3b3560', label: 'ZERO' }, u5: { c: '#c06bff', d: '#4e1a80', label: 'BOOST' }, H: { c: '#ff3b30', d: '#7a0e0a', label: 'HEAT' }, X: { c: '#ffe14a', d: '#222', label: 'STRESS' },
}
export const cardNum = (k: HeatCard) => (k === 'H' ? '' : k === 'X' ? '?' : String(speedOf(k)))

export function PixelCard({ kind, w, selected, order, dim, onClick, delay = 0, anim = 'deal', dx = 0 }: { kind: HeatCard; w: number; selected?: boolean; order?: number; dim?: boolean; onClick?: () => void; delay?: number; anim?: 'deal' | 'flip' | 'none'; dx?: number }) {
  const h = Math.round(w * 1.42)
  const k = CARD_COL[kind]
  const u = w < 42 ? 2 : 3
  const num = cardNum(kind)
  const big = Math.max(8, Math.round((w * (w < 44 ? 0.38 : 0.34)) / 8) * 8)
  const lift = selected ? -Math.round(w * 0.24) : 0
  const edge = selected ? C.white : '#0a0314'
  const stripe = kind === 'X' ? 'repeating-linear-gradient(135deg, #ffe14a 0 5px, #15101f 5px 10px)' : undefined
  const pips = kind === 'u0' ? 0 : kind === 'u5' ? 5 : kind[0] === 's' ? speedOf(kind) : 0
  return (
    <div className={anim === 'deal' ? 'hx-deal' : anim === 'flip' ? 'hx-flip' : undefined} style={{ ['--dx' as string]: `${dx}px`, animationDelay: `${delay}ms`, flex: 'none', width: w, height: h, margin: u, transformOrigin: 'center' }}>
      <button className="hx-btn" disabled={!onClick} onClick={onClick} aria-label={`${k.label} ${num}`} style={{
        position: 'relative', width: '100%', height: '100%', padding: 0, border: 0, display: 'block', color: C.dark, transform: `translateY(${lift}px)`, transition: 'transform .18s steps(3)', opacity: dim ? 0.38 : 1, filter: dim ? 'saturate(.3)' : undefined,
        background: stripe ?? k.c, boxShadow: `${-u}px 0 0 0 ${edge}, ${u}px 0 0 0 ${edge}, 0 ${-u}px 0 0 ${edge}, 0 ${u}px 0 0 ${edge}, 0 ${u * 2 + 1}px 0 0 ${k.d}` + (selected ? `, 0 0 14px 3px ${k.c}` : ''),
      }}>
        {kind !== 'X' && <span style={{ position: 'absolute', left: 3, right: 3, top: 3, bottom: 3, background: `linear-gradient(${mix(k.c, '#ffffff', 0.25)} 0 22%, ${k.c} 22%)`, boxShadow: `inset 0 0 0 2px ${k.d}` }} />}
        {kind === 'X' && <span style={{ position: 'absolute', left: 4, right: 4, top: 4, bottom: 4, background: '#15101f', boxShadow: 'inset 0 0 0 2px #ffe14a' }} />}
        <span style={{ position: 'absolute', top: 5, left: 0, right: 0, textAlign: 'center', fontFamily: PX, fontSize: w < 44 ? 5 : 6, color: kind === 'X' ? C.yellow : k.d }}>{kind === 'H' ? '' : k.label.slice(0, w < 44 ? 3 : 5)}</span>
        {kind === 'H' ? (
          <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Flame size={Math.round(h * 0.46)} /></span>
        ) : (
          <span style={{ position: 'absolute', left: 0, right: 0, top: '50%', transform: 'translateY(-38%)', textAlign: 'center', fontFamily: PX, fontSize: big, lineHeight: 1, color: kind === 'X' ? C.yellow : C.dark, textShadow: kind === 'X' ? '0 0 8px #ffe14a' : `2px 2px 0 ${mix(k.c, '#ffffff', 0.4)}` }}>{num}</span>
        )}
        <span style={{ position: 'absolute', bottom: 4, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 2 }}>
          {Array.from({ length: pips }, (_, i) => <i key={i} style={{ width: 3, height: 3, background: k.d, display: 'block' }} />)}
        </span>
        {order ? <span className="hx-pop" style={{ position: 'absolute', top: -u - 7, right: -u - 5, width: 16, height: 16, background: C.pink, color: C.white, fontFamily: PX, fontSize: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 0 2px ${C.dark}, 0 0 8px ${C.pink}` }}>{order}</span> : null}
      </button>
    </div>
  )
}
