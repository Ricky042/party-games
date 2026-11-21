// 7 Wonders Duel, round 2: the scene and the game's own controls (HANDOFF_SEVENWONDERS.md §3).
// The whole game sits in one full-bleed scene: a sky over a plain, the Age in the light. Its own bar, buttons and
// panels replace the app's TopStrip / ActionTray / Sheet. Sized to --pg-app-h, never vh.

import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Age } from '../../types/duel'
import type { Skin } from './skin'
import { HORIZON, skinVars, TYPE } from './skin'
import { WONDER_ART } from './art'
import { Glyph } from './glyphs'

const SkinCtx = createContext<Skin>(HORIZON)
export const SkinProvider = SkinCtx.Provider
export const useSkin = () => useContext(SkinCtx)

/** Measure a box (the screen sizes everything from it). */
export function useBox<T extends HTMLElement>(): [React.RefObject<T>, { w: number; h: number }] {
  const ref = useRef<T>(null)
  const [s, set] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const on = () => set({ w: el.clientWidth, h: el.clientHeight })
    on()
    const ro = new ResizeObserver(on)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, s]
}

/** The scene's root: fixed to the app's height, the skin's faces and ink. */
export function SceneRoot({ children, style, className }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  const skin = useSkin()
  return (
    <div className={className} style={{ position: 'fixed', top: 'var(--pg-solo-top, 0px)', left: 0, right: 0, height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))',
      overflow: 'hidden', background: skin.ages[1].ground[1], paddingTop: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', boxSizing: 'border-box', ...skinVars(skin), ...style }}>
      {children}
    </div>
  )
}

/** The far skyline on the horizon: the seven wonders' silhouettes, tiny, in the haze (decoration). */
const FAR = ['pyramids', 'greatLighthouse', 'colossus', 'templeOfArtemis', 'mausoleum', 'hangingGardens', 'statueOfZeus']

/**
 * The sky and the plain. `horizon` is the y (px) where they meet. Ages cross-fade: render two Backdrops and fade
 * the new one in (pg-7w-age-in). Horizon draws the sun and the far wonders; Carved a stone wall; Plans a grid.
 */
export function Backdrop({ age, horizon, className, style, plain }: { age: Age; horizon: number; className?: string; style?: CSSProperties
  /** no far wonders: a real city stands on this horizon */
  plain?: boolean }) {
  const skin = useSkin()
  const m = skin.ages[age]
  const sky = `linear-gradient(180deg, ${m.sky[0]} 0%, ${m.sky[1]} 62%, ${m.sky[2]} 100%)`
  const ground = `linear-gradient(180deg, ${m.ground[0]} 0%, ${m.ground[1]} 55%)`
  const base: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none', ...style }
  if (skin.id === 'carved') {
    // ashlar masonry: courses 46 px tall, blocks 92 wide, every other course offset half a block; torch/day/dusk light from one side
    return (
      <div aria-hidden className={className} style={{ ...base, background: `radial-gradient(120% 70% at ${m.sun.x * 100}% 10%, ${m.sun.colour}30, transparent 70%), linear-gradient(180deg, rgba(0,0,0,.25) 0 1.5px, transparent 1.5px) 0 0/100% 46px, linear-gradient(90deg, rgba(0,0,0,.22) 0 1.5px, transparent 1.5px) 0 0/92px 92px, linear-gradient(90deg, transparent 0 46px, rgba(0,0,0,.22) 46px 47.5px, transparent 47.5px) 0 46px/92px 92px, linear-gradient(180deg, ${m.sky[2]}, ${m.ground[1]})` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: horizon - 50, height: 50, background: 'linear-gradient(180deg, rgba(255,255,255,.06), rgba(0,0,0,.18))', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.12), inset 0 -2px 0 rgba(0,0,0,.35)' }} />
      </div>
    )
  }
  if (skin.id === 'plans') {
    return (
      <div aria-hidden className={className} style={{ ...base, background: `repeating-linear-gradient(0deg, rgba(234,242,255,.07) 0 1px, transparent 1px 16px), repeating-linear-gradient(90deg, rgba(234,242,255,.07) 0 1px, transparent 1px 16px), repeating-linear-gradient(0deg, rgba(234,242,255,.12) 0 1px, transparent 1px 80px), repeating-linear-gradient(90deg, rgba(234,242,255,.12) 0 1px, transparent 1px 80px), linear-gradient(180deg, ${m.sky[0]}, ${m.ground[1]})` }} />
    )
  }
  const sunR = 26
  return (
    <div aria-hidden className={className} style={base}>
      {/* the scene starts below the safe areas; the sky's top colour and the ground's bottom colour run on behind them */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 'calc(-1 * var(--pg-safe-top, env(safe-area-inset-top, 0px)))', height: 'var(--pg-safe-top, env(safe-area-inset-top, 0px))', background: m.sky[0] }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 'calc(-1 * var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', height: 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))', background: m.ground[1] }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: horizon, background: sky }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: horizon, bottom: 0, background: ground }} />
      {/* the sun: a disc and a soft halo (static gradients; the Age change fades whole layers) */}
      {/* clipped to the sky: the sun never sits on the ground, the front line or the cards */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: horizon, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: `calc(${m.sun.x * 100}% - ${sunR * 3}px)`, top: horizon - sunR - m.sun.y * (horizon - 2 * sunR) - sunR * 2, width: sunR * 6, height: sunR * 6, borderRadius: '50%', background: `radial-gradient(closest-side, ${m.sun.colour}66, ${m.sun.colour}00)` }} />
      <div style={{ position: 'absolute', left: `calc(${m.sun.x * 100}% - ${sunR}px)`, top: horizon - sunR - m.sun.y * (horizon - 2 * sunR), width: sunR * 2, height: sunR * 2, borderRadius: '50%', background: m.sun.colour, opacity: 0.8 }} />
      </div>
      {/* the far wonders on the horizon, tiny, in the haze */}
      {!plain && <svg width="100%" height={22} style={{ position: 'absolute', left: 0, top: horizon - 21 }} viewBox="0 0 375 22" preserveAspectRatio="xMidYMax slice">
        {FAR.map((w, i) => <path key={w} d={WONDER_ART[w]} transform={`translate(${12 + i * 52} 1) scale(0.85)`} fill="none" stroke={m.far} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} />)}
      </svg>}
      <div style={{ position: 'absolute', left: 0, right: 0, top: horizon - 1, height: 2, background: m.haze, opacity: 0.55 }} />
    </div>
  )
}

// ── controls ──────────────────────────────────────────────────────────────────────────────────────
export function SideMark2({ side, size = 14, style }: { side: 'you' | 'them'; size?: number; style?: CSSProperties }) {
  const skin = useSkin()
  const s = side === 'you' ? skin.you : skin.them
  return <span aria-hidden style={{ width: size, height: size, flex: 'none', display: 'inline-block', background: s.colour, borderRadius: s.shape === 'circle' ? '50%' : 2, boxShadow: `0 0 0 1.5px ${s.deep}`, ...style }} />
}

export function IconButton2({ d, label, onClick, style, dark, sfx }: { d: string; label: string; onClick?: () => void; style?: CSSProperties; dark?: boolean; /** the cue its tap plays (data-sfx) */ sfx?: string }) {
  const skin = useSkin()
  return (
    <button type="button" className="pg-focus" aria-label={label} title={label} onClick={onClick} data-sfx={sfx}
      style={{ width: 44, height: 44, flex: 'none', border: 'none', borderRadius: 12, background: 'transparent', color: dark ? skin.card.ink : skin.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'manipulation', ...style }}>
      <Glyph d={d} size={22} sw={2} />
    </button>
  )
}
export const ICON = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  rules: 'M5 4.5h10.5a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM5 16.5a3 3 0 0 1 3-3h10.5M9 8h6',
  leave: 'M14 4h4.5a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 8l-4 4 4 4M6 12h10',
  skip: 'M5 6l7 6-7 6zM13 6l7 6-7 6z',
}

/** Your one primary action (the skin's "you" colour), a secondary, or a quiet text button. Never under 52 tall. */
export function Btn({ kind = 'secondary', label, sub, onClick, disabled, style, ariaLabel, sfx }: {
  kind?: 'primary' | 'secondary' | 'quiet'; label: ReactNode; sub?: ReactNode; onClick?: () => void; disabled?: boolean; style?: CSSProperties; ariaLabel?: string; /** the cue its tap plays (data-sfx) */ sfx?: string
}) {
  const skin = useSkin()
  const c = kind === 'primary' ? skin.primary : skin.secondary
  return (
    <button type="button" className="pg-focus pg-press" onClick={onClick} disabled={disabled} aria-label={ariaLabel} data-sfx={sfx}
      style={{ minHeight: kind === 'quiet' ? 44 : 52, width: '100%', boxSizing: 'border-box', padding: '6px 16px', borderRadius: 14, border: 'none', cursor: disabled ? 'default' : 'pointer', touchAction: 'manipulation',
        background: kind === 'quiet' ? 'transparent' : c.bg, color: kind === 'quiet' ? skin.inkSoft : c.ink, opacity: disabled ? 0.5 : 1,
        boxShadow: kind === 'primary' ? `inset 0 -3px 0 ${c.edge}` : kind === 'secondary' ? `inset 0 0 0 1.5px ${c.edge}` : undefined,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, fontFamily: skin.ui, ...style }}>
      <span style={{ fontSize: TYPE.lead, lineHeight: '22px', fontWeight: 700 }}>{label}</span>
      {sub && <span style={{ fontSize: TYPE.small, lineHeight: '18px', fontWeight: 500, opacity: 0.85 }}>{sub}</span>}
    </button>
  )
}

/** The top bar: the Age (and its light), the room code, the menu. */
export function Bar({ age, onMenu, code, title, right }: { age: Age; onMenu?: () => void; code: string; title?: string; right?: ReactNode }) {
  const skin = useSkin()
  const m = skin.ages[age]
  return (
    <div style={{ height: 48, display: 'flex', alignItems: 'center', gap: 8, padding: '0 6px 0 16px', background: 'transparent', position: 'relative', zIndex: 5 }}>
      <span style={{ ...skin.display, fontSize: 24, lineHeight: '28px', color: skin.ink }}>{title ?? `Age ${['', 'I', 'II', 'III'][age]}`}</span>
      {!title && <span style={{ fontSize: TYPE.small, color: skin.inkSoft, fontWeight: 500 }}>{m.name}</span>}
      <span style={{ flex: 1 }} />
      {right}
      <span aria-label={'Room code ' + code.split('').join(' ')} style={{ fontSize: TYPE.small, fontWeight: 700, letterSpacing: '0.12em', color: skin.ink, padding: '3px 8px', borderRadius: 8, boxShadow: `inset 0 0 0 1.5px ${skin.inkSoft}66` }}>{code}</span>
      <IconButton2 d={ICON.menu} label="Menu: rules, leave the room" onClick={onMenu} sfx="menuOpen" />
    </div>
  )
}

/** A panel that rises from the bottom (the game's own sheet): a stone plate, a handle, a title, a close. */
/** The game's own bottom sheet. `footer` stays pinned under the scrolling body (the sheet's one action is never scrolled away). */
export function Panel({ title, onClose, children, footer, maxHeight = '86%', className, closeSfx = 'sheetClose' }: { title: string; onClose?: () => void; /** the cue the close x and the dim play */ closeSfx?: string; children: ReactNode; footer?: ReactNode; maxHeight?: string; className?: string }) {
  const skin = useSkin()
  return (
    // the scene stops at the safe areas; a panel runs past them to the screen's own edges (it pads itself)
    <div style={{ position: 'fixed', left: 0, right: 0, top: 'var(--pg-solo-top, 0px)', height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))', zIndex: 40 }}>
      <div onClick={onClose} data-sfx={closeSfx} style={{ position: 'absolute', inset: 0, background: 'rgba(8,5,6,.6)' }} />
      <div role="dialog" aria-modal="true" aria-label={title} className={className ?? 'pg-7w-panel'} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight, display: 'flex', flexDirection: 'column',
        background: skin.plate, borderRadius: '22px 22px 0 0', boxShadow: `0 -1px 0 ${skin.plateEdge}`, padding: '10px 16px calc(16px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', boxSizing: 'border-box', color: skin.plateInk }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: skin.plateEdge, margin: '0 auto 8px' }} />
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2 style={{ ...skin.display, fontSize: 28, lineHeight: '32px', margin: 0, flex: 1, color: skin.plateInk }}>{title}</h2>
          {onClose && <IconButton2 d={ICON.close} label="Close" onClick={onClose} sfx={closeSfx} />}
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingTop: 8, paddingBottom: 14, WebkitMaskImage: 'linear-gradient(to bottom, #000 calc(100% - 14px), transparent)', maskImage: 'linear-gradient(to bottom, #000 calc(100% - 14px), transparent)' }}>{children}</div>
        {footer && <div style={{ paddingTop: 12 }}>{footer}</div>}
      </div>
    </div>
  )
}

/** A moment: a short title over the scene ("Age II", "A pair!", "Ana's turn"). */
export function Moment({ title, line, children, className, style, tone = 'plain' }: { title: string; line?: ReactNode; children?: ReactNode; className?: string; style?: CSSProperties; tone?: 'plain' | 'alert' | 'gold' }) {
  const skin = useSkin()
  return (
    <div style={{ position: 'absolute', left: 16, right: 16, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 30, ...style }}>
      <div role="status" className={className} style={{ padding: '14px 20px', borderRadius: 18, background: skin.plate, boxShadow: `0 0 0 1.5px ${tone === 'alert' ? skin.danger : tone === 'gold' ? skin.you.colour : skin.plateEdge}, 0 18px 40px rgba(0,0,0,.45)`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center', maxWidth: 340 }}>
        <span style={{ ...skin.display, fontSize: 34, lineHeight: '38px', color: tone === 'gold' ? skin.you.colour : skin.plateInk }}>{title}</span>
        {children}
        {line && <span style={{ fontSize: TYPE.body, lineHeight: '22px', color: skin.plateInk }}>{line}</span>}
      </div>
    </div>
  )
}
