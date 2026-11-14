// Wingspan Pocket's own screen furniture, drawn in the handheld menu look (looks.ts). Nothing here says anything by
// colour alone: every state also has a word or a shape.
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { viewH, viewW } from '../../design/simulate'
import type { WingspanFood } from '../../data/wingspanCards'
import { FoodMark } from './marks'
import { WS, WS_FONT, WS_FOOD, R, dz } from './theme'
import { getLook } from './looks'

/** The phone's size, kept up to date (resize, rotation, the simulated phone in Development tools). */
export function useBox() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick(n => n + 1)
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  const vw = viewW(), vh = viewH()
  return { w: Math.min(480, vw), vw, vh }
}

export const SAFE_TOP = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const SAFE_BOTTOM = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

/** The handheld's motion: stepped, never smooth (it moves in frames). All of it stops for reduced motion. */
const WS_CSS = `
@keyframes ws-blink { 0%,100% { transform: translateY(0) } 50% { transform: translateY(2px) } }
@keyframes ws-cursor { 0%,100% { transform: translateY(-50%) translateX(0) } 50% { transform: translateY(-50%) translateX(3px) } }
@keyframes ws-pop { 0% { transform: scale(.6); opacity: 0 } 60% { transform: scale(1.08); opacity: 1 } 100% { transform: scale(1) } }
@keyframes ws-slide { from { transform: translateY(100%) } to { transform: translateY(0) } }
@keyframes ws-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes ws-hop { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
@keyframes ws-flash { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
.ws-blink { animation: ws-blink .7s steps(2, jump-none) infinite }
.ws-cursor { animation: ws-cursor .6s steps(3, jump-none) infinite }
.ws-pop { animation: ws-pop .28s steps(5, jump-none) both }
.ws-hop { animation: ws-hop .6s steps(4, jump-none) infinite }
.ws-flash { animation: ws-flash .8s steps(2, jump-none) infinite }
.ws-sheet { animation: ws-slide .22s steps(6, jump-none) both }
.ws-scrim { animation: ws-fade .2s linear both }
.ws-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap }
@media (prefers-reduced-motion: reduce) { .ws-blink, .ws-cursor, .ws-pop, .ws-hop, .ws-flash, .ws-sheet, .ws-scrim { animation: none } }
`

/** The full-phone screen. Children lay out in a column up to 480 wide. */
export function WsScreen({ children }: { children: ReactNode }) {
  const S = getLook().s
  return (
    <div style={{
      position: 'fixed', top: 'var(--pg-solo-top, 0px)', left: 0, right: 0, height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))',
      background: S.screenBg, color: WS.ink, fontFamily: WS_FONT.ui,
      overflow: 'hidden', paddingTop: SAFE_TOP, paddingBottom: SAFE_BOTTOM, boxSizing: 'border-box',
    }}>
      <style>{WS_CSS}</style>
      {/* the texture: scanlines, paper lines, pixels or foil, never over the controls */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0, ...S.screenOverlay }} />
      <div style={{ position: 'relative', zIndex: 1, maxWidth: 480, margin: '0 auto', height: '100%', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
        {children}
      </div>
    </div>
  )
}

/** A small caption. */
export function Cap({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const S = getLook().s
  return <div style={{ fontFamily: WS_FONT.head, fontSize: 15 * S.capScale, letterSpacing: S.capTrack ?? (S.capScale === 1 ? '.1em' : '.06em'), color: WS.glowDim, lineHeight: S.capScale === 1 ? 1 : '15px', textTransform: S.capCase, ...style }}>{children}</div>
}

type BtnKind = 'shell' | 'glass' | 'ghost'

const plain = (c: ReactNode): boolean => typeof c === 'string' || typeof c === 'number' || (Array.isArray(c) && c.every(x => typeof x === 'string' || typeof x === 'number'))

/** A button. Disabled ones stay tappable when `onDisabled` is given, so the reason can be told. */
export function Btn({ kind = 'shell', children, onClick, disabled, onDisabled, small, style, label, active }: {
  active?: boolean; kind?: BtnKind; children: ReactNode; onClick?: () => void; disabled?: boolean; onDisabled?: () => void; small?: boolean; style?: CSSProperties; label?: string
}) {
  const B = getLook().s.btn
  const base: CSSProperties = {
    appearance: 'none', cursor: disabled && !onDisabled ? 'default' : 'pointer', fontFamily: B.family, fontWeight: 700, letterSpacing: '.04em',
    width: '100%', minHeight: small ? 44 : 48, padding: small ? '0 14px' : '0 14px', borderRadius: B.radius, fontSize: small ? 13 : 14, lineHeight: 1.1,
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, textAlign: 'center',
    boxSizing: 'border-box', position: 'relative', WebkitTapHighlightColor: 'transparent', ...B.base,
  }
  const look: CSSProperties = B[kind]
  return (
    <button type="button" aria-label={label} aria-disabled={disabled || undefined}
      onClick={() => { if (disabled) onDisabled?.(); else onClick?.() }}
      style={{ ...base, ...look, ...(disabled ? B.disabled : null), ...style }}>
      {B.prefix && ((kind === 'shell' && !disabled) || active) && plain(children) ? <span><span aria-hidden style={{ color: WS.shell }}>{B.prefix}</span>{children}</span> : <>{B.prefix && active && <span aria-hidden style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: WS.shell }}>▶</span>}{children}</>}
    </button>
  )
}

/** A small tag: YOU, TURN, HOST, AWAY. The turn tag carries a lit lamp where the look has one (a shape, not just a colour). A tilted tag keeps its text straight. */
export function Tag({ kind, children }: { kind: 'you' | 'turn' | 'host' | 'away' | 'win'; children?: ReactNode }) {
  const S = getLook().s
  const T = S.tag
  const text = children ?? (kind === 'you' ? 'YOU' : kind === 'turn' ? 'TURN' : kind === 'host' ? 'HOST' : kind === 'win' ? 'WINNER' : 'AWAY')
  const merged: CSSProperties = { ...T.base, ...T[kind] }
  const { transform, ...flat } = merged
  const dot = kind === 'turn' && S.tagDot && <span aria-hidden style={{ width: 6, height: 6, borderRadius: '50%', background: '#FFE9B0', boxShadow: '0 0 5px 1px #FFD36E', position: 'relative' }} />
  const common: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 3, fontFamily: WS_FONT.ui, fontWeight: 700, fontSize: 9, letterSpacing: '.08em', lineHeight: 1, padding: '2px 5px', whiteSpace: 'nowrap' }
  if (!transform) return <span style={{ ...common, ...flat }}>{dot}{text}</span>
  // tilted: only the plate is rotated, the text stays level
  const { color, fontFamily, fontWeight, letterSpacing, textTransform, ...plate } = merged
  return (
    <span style={{ ...common, position: 'relative', border: 'none', color, fontFamily: fontFamily ?? common.fontFamily, fontWeight: fontWeight ?? 700, letterSpacing: letterSpacing ?? common.letterSpacing, textTransform }}>
      <span aria-hidden style={{ position: 'absolute', inset: 0, ...plate, padding: 0, boxSizing: 'border-box' }} />
      {dot}<span style={{ position: 'relative' }}>{text}</span>
    </span>
  )
}

/** An HP-bar style meter: `value` of `max` segments, green when high, yellow when half, red when low. */
export function Meter({ value, max, width = 36, height = 6, label }: { value: number; max: number; width?: number; height?: number; label?: string }) {
  const f = max > 0 ? value / max : 0
  const col = f > 0.5 ? '#2FA84A' : f > 0.25 ? '#E8B820' : '#D8382E'
  const n = Math.max(1, Math.min(max, 10))
  return (
    <div role="img" aria-label={label ?? `${value} of ${max}`} style={{ display: 'flex', gap: 1, width, height, padding: 1, boxSizing: 'border-box', background: '#202020', flex: 'none' }}>
      {Array.from({ length: n }, (_, i) => <div key={i} style={{ flex: 1, background: i < Math.round((value / max) * n) ? col : '#D8D8CA' }} />)}
    </div>
  )
}

/** A seat token: a ball, a sticker, a pixel ball or a chrome token, its initial on it and a lit state when it's their turn. */
export function Ball({ size = 30, letter, lit, dim }: { size?: number; letter?: string; lit?: boolean; dim?: boolean }) {
  const kind = getLook().s.ball
  const wrap = { display: 'block', flex: 'none', opacity: dim ? 0.5 : 1 } as const
  const L = lit
  if (kind === 'neon') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ ...wrap, filter: `drop-shadow(0 0 ${L ? 5 : 2}px ${L ? '#FF2BD6' : '#2CF6FF'})` }}>
        <polygon points="20,2.5 35.5,11.25 35.5,28.75 20,37.5 4.5,28.75 4.5,11.25" fill={L ? '#3A0F36' : '#06171F'} stroke={L ? '#FF2BD6' : '#2CF6FF'} strokeWidth={L ? 3 : 2} />
        {letter && <text x="20" y="25.4" textAnchor="middle" fontFamily={WS_FONT.dot} fontSize="16" fill={L ? '#FFD0F5' : '#E9EEFF'}>{letter}</text>}
      </svg>
    )
  }
  if (kind === 'seal') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ ...wrap, transform: 'rotate(-4deg)' }}>
        <rect x="3" y="3" width="34" height="34" rx="3" fill={L ? '#C42F22' : '#F7EFD9'} stroke="#14110F" strokeWidth={L ? 3.2 : 2.2} />
        <rect x="7" y="7" width="26" height="26" rx="1.5" fill="none" stroke={L ? '#F7EFD9' : '#C42F22'} strokeWidth="1.6" />
        {letter && <text x="20" y="26.5" textAnchor="middle" fontFamily={WS_FONT.head} fontSize="17" fill={L ? '#F7EFD9' : '#A8231A'}>{letter}</text>}
      </svg>
    )
  }
  if (kind === 'leaf') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ ...wrap, filter: 'drop-shadow(0 1.5px 2px rgba(80,100,60,.3))' }}>
        <circle cx="20" cy="21" r="15.5" fill={L ? '#FFF1C2' : '#F3F8E4'} stroke={L ? '#E58F99' : '#8DB86A'} strokeWidth={L ? 3 : 2} />
        <path d="M6 12 C6 5 12 3 17 5 C16 11 11 14 6 12 Z" fill="#9CCB6B" /><path d="M34 12 C34 5 28 3 23 5 C24 11 29 14 34 12 Z" fill="#B6DB86" />
        {L && <circle cx="20" cy="21" r="12.2" fill="none" stroke="#F5D45A" strokeWidth="1.4" strokeDasharray="2 3" />}
        {letter && <text x="20" y="26.6" textAnchor="middle" fontFamily={WS_FONT.head} fontWeight="700" fontSize="17" fill="#33402F">{letter}</text>}
      </svg>
    )
  }
  if (kind === 'burst') {
    const pts = Array.from({ length: 20 }, (_, i) => { const a = (Math.PI * i) / 10 - Math.PI / 2, r = i % 2 ? 15 : 19; return `${(20 + r * Math.cos(a)).toFixed(1)},${(20 + r * Math.sin(a)).toFixed(1)}` }).join(' ')
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={wrap}>
        <polygon points={pts} fill={L ? '#FF2E93' : '#FFFFFF'} stroke="#111" strokeWidth={L ? 2.6 : 2} strokeLinejoin="round" />
        {letter && <text x="20" y="25.6" textAnchor="middle" fontFamily={WS_FONT.dot} fontSize="17" fill="#111">{letter}</text>}
      </svg>
    )
  }
  if (kind === 'block') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden shapeRendering="crispEdges" style={wrap}>
        <rect x="2" y="2" width="36" height="36" fill={L ? '#D02A08' : '#111111'} />
        {letter && <text x="20" y="27.5" textAnchor="middle" fontFamily={WS_FONT.dot} fontWeight="700" fontSize="20" fill="#FFFFFF">{letter}</text>}
      </svg>
    )
  }
  if (kind === 'sticker') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ ...wrap, filter: 'drop-shadow(0 1.5px 1.5px rgba(60,40,10,.35))' }}>
        <circle cx="20" cy="20" r="18.5" fill="#FFFDF4" stroke="#E0D5B6" strokeWidth="1" />
        <circle cx="20" cy="20" r="14.5" fill={L ? '#FFE27A' : '#F7DDD6'} stroke={WS.shell} strokeWidth={L ? 2.6 : 1.4} strokeDasharray={L ? undefined : '3 2.2'} />
        {letter && <text x="20" y="25.4" textAnchor="middle" fontFamily={WS_FONT.head} fontWeight="700" fontSize="17" fill={WS.shellDeep}>{letter}</text>}
      </svg>
    )
  }
  if (kind === 'pixel') {
    // a boxed portrait: white window in a black frame, the initial in it, lit yellow on their turn
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden shapeRendering="crispEdges" style={wrap}>
        <rect x="2" y="2" width="36" height="36" fill="#202020" />
        <rect x="5" y="5" width="30" height="30" fill={L ? '#F8D030' : '#FFFFFF'} />
        <rect x="7" y="7" width="26" height="26" fill="none" stroke="#8E8E7E" strokeWidth="1" />
        {letter && <text x="20" y="27" textAnchor="middle" fontFamily={WS_FONT.dot} fontWeight="700" fontSize="17" fill="#202020">{letter}</text>}
      </svg>
    )
  }
  if (kind === 'chrome') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ ...wrap, filter: L ? 'drop-shadow(0 0 5px #B77CFF)' : 'drop-shadow(0 1px 2px #0008)' }}>
        <defs>
          <radialGradient id={`c${size}`} cx="35%" cy="28%" r="75%"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.45" stopColor="#C9D0E4" /><stop offset="1" stopColor="#6E7694" /></radialGradient>
          <linearGradient id={`g${size}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF3B0" /><stop offset="0.5" stopColor="#D9A92E" /><stop offset="1" stopColor="#FFF3B0" /></linearGradient>
        </defs>
        <circle cx="20" cy="20" r="18.2" fill={`url(#g${size})`} />
        <circle cx="20" cy="20" r="15.4" fill={`url(#c${size})`} />
        <ellipse cx="15" cy="12" rx="7" ry="3.6" fill="#fff" opacity="0.55" />
        {L && <circle cx="20" cy="20" r="15.4" fill="none" stroke="#B77CFF" strokeWidth="2" />}
        {letter && <text x="20" y="25.6" textAnchor="middle" fontFamily={WS_FONT.head} fontSize="17" fill="#1B1034">{letter}</text>}
      </svg>
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ ...wrap, filter: lit ? `drop-shadow(0 0 5px ${WS.shellHi})` : undefined }}>
      <defs><clipPath id={`b${size}`}><circle cx="20" cy="20" r="18" /></clipPath></defs>
      <g clipPath={`url(#b${size})`}>
        <rect x="0" y="0" width="40" height="20" fill={WS.shell} />
        <rect x="0" y="20" width="40" height="20" fill={WS.paper} />
        <rect x="0" y="18" width="40" height="4" fill="#161a1c" />
      </g>
      <circle cx="20" cy="20" r="18" fill="none" stroke="#161a1c" strokeWidth="2.4" />
      <circle cx="20" cy="20" r="8.5" fill="#161a1c" />
      <circle cx="20" cy="20" r="6.4" fill={lit ? '#FFE9B0' : WS.paper} />
      {letter && <text x="20" y="24.6" textAnchor="middle" fontFamily={WS_FONT.dot} fontSize="13" fill="#161a1c">{letter}</text>}
    </svg>
  )
}

/** An empty slot mark: an outline ball, a pawprint, a pixel box or a chrome ring. An empty Party slot or an open seat. */
export function BallOutline({ size = 30, stroke = WS.glassLine }: { size?: number; stroke?: string }) {
  const kind = getLook().s.ball
  const wrap = { display: 'block', flex: 'none' } as const
  if (kind === 'neon' || kind === 'seal' || kind === 'leaf' || kind === 'burst' || kind === 'block') {
    const sq = kind === 'seal' || kind === 'block'
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={wrap}>
        {sq ? <rect x="4" y="4" width="32" height="32" rx={kind === 'seal' ? 3 : 0} fill="none" stroke={stroke} strokeWidth="2" strokeDasharray="4 3" />
          : <circle cx="20" cy="20" r="16" fill="none" stroke={stroke} strokeWidth="2" strokeDasharray="4 3" />}
        <path d="M14 20 H26 M20 14 V26" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'sticker') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={wrap}>
        <g fill="none" stroke={WS.glowDim} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.75">
          <path d="M20 21.5 C14 21.5 11.5 27 13.5 30.5 C15.5 33.5 18 31.5 20 31.5 C22 31.5 24.5 33.5 26.5 30.5 C28.5 27 26 21.5 20 21.5 Z" />
          <ellipse cx="11" cy="17" rx="2.4" ry="3.2" transform="rotate(-18 11 17)" /><ellipse cx="17" cy="11.5" rx="2.4" ry="3.4" />
          <ellipse cx="23" cy="11.5" rx="2.4" ry="3.4" /><ellipse cx="29" cy="17" rx="2.4" ry="3.2" transform="rotate(18 29 17)" />
        </g>
      </svg>
    )
  }
  if (kind === 'pixel') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden shapeRendering="crispEdges" style={wrap}>
        <rect x="5" y="5" width="30" height="30" rx="4" fill="none" stroke={stroke} strokeWidth="3" strokeDasharray="5 4" />
        <rect x="16" y="16" width="8" height="8" fill="none" stroke={stroke} strokeWidth="3" />
      </svg>
    )
  }
  if (kind === 'chrome') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={wrap}>
        <circle cx="20" cy="20" r="16" fill="none" stroke={stroke} strokeWidth="2" strokeDasharray="3 3.4" />
        <path d="M20 13 L21.8 18.2 L27 20 L21.8 21.8 L20 27 L18.2 21.8 L13 20 L18.2 18.2 Z" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={wrap}>
      <circle cx="20" cy="20" r="17" fill="none" stroke={stroke} strokeWidth="2" strokeDasharray="4 3" />
      <path d="M3 20 H15 M25 20 H37" stroke={stroke} strokeWidth="2" strokeDasharray="4 3" fill="none" />
      <circle cx="20" cy="20" r="5" fill="none" stroke={stroke} strokeWidth="2" />
    </svg>
  )
}

/** A bottom sheet in the look's own panel. */
export function WsSheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const SH = getLook().s.sheet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 80, fontFamily: WS_FONT.ui }}>
      <div className="ws-scrim" onClick={onClose} style={{ position: 'absolute', inset: 0, background: SH.scrim }} />
      <div role="dialog" aria-modal="true" aria-label={title} className="ws-sheet" style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, margin: '0 auto', maxWidth: 480, boxSizing: 'border-box',
        maxHeight: 'calc(var(--pg-app-h, 100dvh) * 0.9)', height: tall ? 'calc(var(--pg-app-h, 100dvh) * 0.9)' : undefined, display: 'flex', flexDirection: 'column',
        color: WS.ink, padding: `10px 16px calc(14px + ${SAFE_BOTTOM})`, ...SH.panel,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none', marginBottom: 8 }}>
          <div style={{ flex: 1, lineHeight: 1, ...SH.title }}>{SH.titlePrefix && <span aria-hidden style={{ color: WS.shell }}>{SH.titlePrefix}</span>}{title}</div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ appearance: 'none', minWidth: 64, height: 44, fontFamily: WS_FONT.ui, fontWeight: 700, fontSize: 12, letterSpacing: '.06em', cursor: 'pointer', ...SH.close }}>CLOSE</button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>{children}</div>
      </div>
    </div>
  )
}

/** An item card's face as a chip: each item it pays as, drawn clearly ("Honey or Apricorn"). */
export function ItemChip({ foods, on, dim }: { foods: WingspanFood[]; on?: boolean; dim?: boolean }) {
  const S = getLook().s
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 44, padding: '0 9px', boxSizing: 'border-box', borderRadius: R(10), opacity: dim ? 0.55 : 1,
      background: S.itemBg, border: `2px solid ${on ? WS.glow : S.itemEdge}`, color: S.itemInk }}>
      {foods.map((f, i) => (
        <span key={f} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {i > 0 && <span style={{ fontFamily: WS_FONT.dot, fontSize: dz(15), lineHeight: 1 }}>OR</span>}
          <FoodMark food={f} size={24} />
          <span style={{ fontFamily: WS_FONT.dot, fontSize: dz(14), lineHeight: 1 }}>{WS_FOOD[f].short}</span>
        </span>
      ))}
    </div>
  )
}

/** The lab / solo test seat switcher: a slim strip above the screen (the screens start below it), never over content. */
export function WsSoloBar({ players, activeId, onSelect, onExit, trailing }: { trailing?: ReactNode; players: { id: string; name: string }[]; activeId: string | null; onSelect: (id: string) => void; onExit?: () => void }) {
  return (
    <div style={{ position: 'fixed', top: SAFE_TOP, left: 0, right: 0, height: SOLO_BAR, zIndex: 50, display: 'flex', alignItems: 'center', gap: 4, padding: '0 6px', boxSizing: 'border-box',
      background: 'repeating-linear-gradient(135deg, #1D1A17 0 6px, #2C2824 6px 12px)', fontFamily: "'Chakra Petch', system-ui, sans-serif" }}>
      <span style={{ fontSize: 10, color: '#cfc7bd', marginRight: 2 }}>SOLO TEST</span>
      {players.map(p => (
        <button key={p.id} type="button" onClick={() => onSelect(p.id)} aria-pressed={p.id === activeId}
          style={{ appearance: 'none', height: 44, minWidth: 48, padding: '0 9px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: 'none', background: p.id === activeId ? '#F1ECE0' : 'transparent', color: p.id === activeId ? '#1d1512' : '#F1ECE0' }}>{p.name}</button>
      ))}
      <div style={{ flex: 1 }} />
      {trailing}
      {onExit && <button type="button" onClick={onExit} style={{ appearance: 'none', height: 44, padding: '0 9px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: '1px solid #F1ECE066', background: 'transparent', color: '#F1ECE0' }}>Leave</button>}
    </div>
  )
}
export const SOLO_BAR = 44

/** A tapped card: a real button with a focus ring when it's a target. */
export function Hit({ onClick, label, children, style, className, ...rest }: { onClick?: () => void; label: string; children: ReactNode; style?: CSSProperties; className?: string; 'data-bag'?: number }) {
  return (
    <button type="button" aria-label={label} className={className} {...rest} onClick={onClick} disabled={!onClick}
      style={{ appearance: 'none', background: 'none', border: 'none', padding: 0, margin: 0, cursor: onClick ? 'pointer' : 'default', color: 'inherit', font: 'inherit', flex: 'none', WebkitTapHighlightColor: 'transparent', ...style }}>
      {children}
    </button>
  )
}
