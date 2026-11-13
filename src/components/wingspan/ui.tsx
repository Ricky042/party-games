// Wingspan Pocket's own screen furniture: the Field Pokédex shell. A dark glass screen with a faint scanline and sheen,
// red-shell buttons and tags, ball-shaped seat tokens and slots, and a bottom sheet in the same glass.
// Nothing here says anything by colour alone: every state also has a word or a shape.
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { viewH, viewW } from '../../design/simulate'
import type { WingspanFood } from '../../data/wingspanCards'
import { FoodMark } from './marks'
import { WS, WS_FONT, WS_FOOD } from './theme'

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

/** The full-phone glass screen. Children lay out in a column up to 480 wide. */
export function WsScreen({ children }: { children: ReactNode }) {
  return (
    <div style={{
      position: 'fixed', top: 'var(--pg-solo-top, 0px)', left: 0, right: 0, height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))',
      background: `radial-gradient(120% 70% at 50% 0%, #143038 0%, ${WS.glass} 60%)`, color: WS.ink, fontFamily: WS_FONT.ui,
      overflow: 'hidden', paddingTop: SAFE_TOP, paddingBottom: SAFE_BOTTOM, boxSizing: 'border-box',
    }}>
      {/* the glass: scanlines and a sheen, never over the controls */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0,
        backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,.028) 0 1px, transparent 1px 3px), linear-gradient(155deg, rgba(108,245,194,.07) 0%, transparent 32%)' }} />
      <div style={{ position: 'relative', zIndex: 1, maxWidth: 480, margin: '0 auto', height: '100%', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
        {children}
      </div>
    </div>
  )
}

/** A small caption in the dot-matrix face. */
export function Cap({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ fontFamily: WS_FONT.dot, fontSize: 15, letterSpacing: '.1em', color: WS.glowDim, lineHeight: 1, textTransform: 'uppercase', ...style }}>{children}</div>
}

type BtnKind = 'shell' | 'glass' | 'ghost'

/** A button. Disabled ones stay tappable when `onDisabled` is given, so the reason can be told. */
export function Btn({ kind = 'shell', children, onClick, disabled, onDisabled, small, style, label }: {
  kind?: BtnKind; children: ReactNode; onClick?: () => void; disabled?: boolean; onDisabled?: () => void; small?: boolean; style?: CSSProperties; label?: string
}) {
  const base: CSSProperties = {
    appearance: 'none', cursor: disabled && !onDisabled ? 'default' : 'pointer', fontFamily: WS_FONT.ui, fontWeight: 700, letterSpacing: '.04em',
    width: '100%', minHeight: small ? 44 : 48, padding: small ? '0 14px' : '0 14px', borderRadius: 12, fontSize: small ? 13 : 14, lineHeight: 1.1,
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, textAlign: 'center',
    boxSizing: 'border-box', WebkitTapHighlightColor: 'transparent',
  }
  const look: CSSProperties = kind === 'shell'
    ? { background: `linear-gradient(180deg, ${WS.shellHi} 0%, ${WS.shell} 55%, ${WS.shellDeep} 100%)`, color: WS.paper, border: `1px solid ${WS.shellDeep}`, boxShadow: `inset 0 1px 0 #ffffff55, 0 2px 0 #4a0f0e` }
    : kind === 'glass'
      ? { background: WS.glassRaised, color: WS.ink, border: `1px solid ${WS.glassLine}`, boxShadow: 'inset 0 1px 0 #ffffff12' }
      : { background: 'transparent', color: WS.inkDim, border: `1px solid ${WS.glassLine}` }
  return (
    <button type="button" aria-label={label} aria-disabled={disabled || undefined}
      onClick={() => { if (disabled) onDisabled?.(); else onClick?.() }}
      style={{ ...base, ...look, ...(disabled ? { background: '#16262c', color: '#A9C7C0', border: `1px dashed ${WS.glowDim}`, boxShadow: 'none' } : null), ...style }}>
      {children}
    </button>
  )
}

/** A small tag: YOU, TURN, HOST, AWAY. The turn tag carries a lit lamp (a shape, not just a colour). */
export function Tag({ kind, children }: { kind: 'you' | 'turn' | 'host' | 'away' | 'win'; children?: ReactNode }) {
  const text = children ?? (kind === 'you' ? 'YOU' : kind === 'turn' ? 'TURN' : kind === 'host' ? 'HOST' : kind === 'win' ? 'WINNER' : 'AWAY')
  const look: Record<string, CSSProperties> = {
    you: { background: WS.paper, color: '#1d1512' },
    turn: { background: WS.shell, color: WS.paper, border: `1px solid ${WS.shellHi}` },
    host: { background: 'transparent', color: WS.inkDim, border: `1px solid ${WS.glassLine}` },
    away: { background: 'transparent', color: WS.warn, border: `1px dashed ${WS.warn}` },
    win: { background: WS.glow, color: WS.glass },
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontFamily: WS_FONT.ui, fontWeight: 700, fontSize: 9, letterSpacing: '.08em', lineHeight: 1, padding: '2px 5px', borderRadius: 6, whiteSpace: 'nowrap', ...look[kind] }}>
      {kind === 'turn' && <span aria-hidden style={{ width: 6, height: 6, borderRadius: '50%', background: '#FFE9B0', boxShadow: '0 0 5px 1px #FFD36E' }} />}
      {text}
    </span>
  )
}

/** A ball-shaped seat token: a ball, its initial on the button, and an optional ring when it's their turn. */
export function Ball({ size = 30, letter, lit, dim }: { size?: number; letter?: string; lit?: boolean; dim?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ display: 'block', flex: 'none', opacity: dim ? 0.5 : 1, filter: lit ? `drop-shadow(0 0 5px ${WS.shellHi})` : undefined }}>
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

/** An outline ball: an empty Party slot or an open seat. */
export function BallOutline({ size = 30, stroke = WS.glassLine }: { size?: number; stroke?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <circle cx="20" cy="20" r="17" fill="none" stroke={stroke} strokeWidth="2" strokeDasharray="4 3" />
      <path d="M3 20 H15 M25 20 H37" stroke={stroke} strokeWidth="2" strokeDasharray="4 3" fill="none" />
      <circle cx="20" cy="20" r="5" fill="none" stroke={stroke} strokeWidth="2" />
    </svg>
  )
}

/** A bottom sheet in the glass. */
export function WsSheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 80, fontFamily: WS_FONT.ui }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(3,10,12,.72)' }} />
      <div role="dialog" aria-modal="true" aria-label={title} style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, margin: '0 auto', maxWidth: 480, boxSizing: 'border-box',
        maxHeight: 'calc(var(--pg-app-h, 100dvh) * 0.9)', height: tall ? 'calc(var(--pg-app-h, 100dvh) * 0.9)' : undefined, display: 'flex', flexDirection: 'column',
        background: `linear-gradient(180deg, ${WS.glassRaised}, ${WS.glass})`, borderRadius: '18px 18px 0 0', color: WS.ink,
        borderTop: `3px solid ${WS.shell}`, boxShadow: `0 -1px 0 ${WS.shellHi}, 0 -12px 30px #000a`, padding: `10px 16px calc(14px + ${SAFE_BOTTOM})`,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none', marginBottom: 8 }}>
          <div style={{ flex: 1, fontFamily: WS_FONT.dot, fontSize: 24, letterSpacing: '.06em', color: WS.glow, lineHeight: 1, textTransform: 'uppercase' }}>{title}</div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ appearance: 'none', background: WS.glassRaised, color: WS.ink, border: `1px solid ${WS.glassLine}`, borderRadius: 10, minWidth: 64, height: 44, fontFamily: WS_FONT.ui, fontWeight: 700, fontSize: 12, letterSpacing: '.06em', cursor: 'pointer' }}>CLOSE</button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>{children}</div>
      </div>
    </div>
  )
}

/** A tapped card: a real button with a focus ring when it's a target. */
/** An item card's face as a chip: each item it pays as, drawn clearly ("Honey or Apricorn"). */
export function ItemChip({ foods, on, dim }: { foods: WingspanFood[]; on?: boolean; dim?: boolean }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 44, padding: '0 9px', boxSizing: 'border-box', borderRadius: 10, opacity: dim ? 0.55 : 1,
      background: `linear-gradient(160deg, ${WS.shellHi}, ${WS.shell} 60%, ${WS.shellDeep})`, border: `2px solid ${on ? WS.glow : WS.shellDeep}`, color: WS.paper }}>
      {foods.map((f, i) => (
        <span key={f} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {i > 0 && <span style={{ fontFamily: WS_FONT.dot, fontSize: 15, lineHeight: 1 }}>OR</span>}
          <FoodMark food={f} size={24} />
          <span style={{ fontFamily: WS_FONT.dot, fontSize: 14, lineHeight: 1 }}>{WS_FOOD[f].short}</span>
        </span>
      ))}
    </div>
  )
}

/** The lab / solo test seat switcher: a slim strip above the screen (the screens start below it), never over content. */
export function WsSoloBar({ players, activeId, onSelect, onExit }: { players: { id: string; name: string }[]; activeId: string | null; onSelect: (id: string) => void; onExit?: () => void }) {
  return (
    <div style={{ position: 'fixed', top: SAFE_TOP, left: 0, right: 0, height: SOLO_BAR, zIndex: 50, display: 'flex', alignItems: 'center', gap: 4, padding: '0 6px', boxSizing: 'border-box',
      background: 'repeating-linear-gradient(135deg, #1D1A17 0 6px, #2C2824 6px 12px)', fontFamily: WS_FONT.ui }}>
      <span style={{ fontSize: 10, color: '#cfc7bd', marginRight: 2 }}>SOLO TEST</span>
      {players.map(p => (
        <button key={p.id} type="button" onClick={() => onSelect(p.id)} aria-pressed={p.id === activeId}
          style={{ appearance: 'none', height: 44, padding: '0 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: 'none', background: p.id === activeId ? '#F1ECE0' : 'transparent', color: p.id === activeId ? '#1d1512' : '#F1ECE0' }}>{p.name}</button>
      ))}
      <div style={{ flex: 1 }} />
      {onExit && <button type="button" onClick={onExit} style={{ appearance: 'none', height: 44, padding: '0 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: '1px solid #F1ECE066', background: 'transparent', color: '#F1ECE0' }}>Leave</button>}
    </div>
  )
}
export const SOLO_BAR = 44

export function Hit({ onClick, label, children, style, ...rest }: { onClick?: () => void; label: string; children: ReactNode; style?: CSSProperties; 'data-bag'?: number }) {
  return (
    <button type="button" aria-label={label} {...rest} onClick={onClick} disabled={!onClick}
      style={{ appearance: 'none', background: 'none', border: 'none', padding: 0, margin: 0, cursor: onClick ? 'pointer' : 'default', color: 'inherit', font: 'inherit', flex: 'none', WebkitTapHighlightColor: 'transparent', ...style }}>
      {children}
    </button>
  )
}
