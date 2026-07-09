// Shared visual primitives for "Prey" — its own art-deco / retro-futurism sub-brand (Poiret
// One / Rajdhani), distinct from the rest of the app. Prey rides the exact same BotC lobby/
// night/day engine as Trouble Brewing and Bad Moon Rising (see PREY_SCRIPT_DESIGN.md) — this
// file only supplies the re-skin, not a separate screen tree.
import type { CSSProperties, ReactNode } from 'react'

export const PREY_FONT_DISPLAY = '"Poiret One", cursive'   // headers, badges, CTA labels
export const PREY_FONT_BODY = '"Rajdhani", sans-serif'      // body copy, labels, data readouts

export const PREY = {
  brass: '#c9a227',
  brassLight: '#e8c766',
  brassDeep: '#8a6f1c',
  teal: '#2f6f6f',
  tealLight: '#5fa3a3',
  tealDeep: '#163838',
  bgA: '#1a1712',
  bgB: '#07080a',
  ink: '#12100c',
  cream: '#e8dfc8',
  muted: '#8a8270',
  danger: '#9c3b3b',
  dangerLight: '#c25454',
}

export const BG_PREY = `radial-gradient(ellipse 120% 60% at 50% -8%, ${PREY.bgA} 0%, ${PREY.bgB} 58%)`

// Geometric corner brackets (art-deco sunburst-style) framing a block of content — used around
// hero panels (room code, role card) instead of the base app's plain rounded borders.
export function DecoFrame({ children, style, accent = PREY.brass }: {
  children: ReactNode; style?: CSSProperties; accent?: string
}) {
  const corner = (rotate: number, top?: number, bottom?: number, left?: number, right?: number) => (
    <svg
      width="18" height="18" viewBox="0 0 18 18"
      style={{ position: 'absolute', top, bottom, left, right, transform: `rotate(${rotate}deg)`, opacity: 0.85 }}
    >
      <path d="M1 1 H9 M1 1 V9" stroke={accent} strokeWidth="2" fill="none" />
      <circle cx="1" cy="1" r="1.5" fill={accent} />
    </svg>
  )
  return (
    <div style={{ position: 'relative', border: `1px solid ${accent}44`, borderRadius: 4, ...style }}>
      {corner(0, -1, undefined, -1, undefined)}
      {corner(90, -1, undefined, undefined, -1)}
      {corner(270, undefined, -1, -1, undefined)}
      {corner(180, undefined, -1, undefined, -1)}
      {children}
    </div>
  )
}

// The brass-gradient CTA button (Create Room / Start Game / etc.) — Prey's equivalent of the
// base app's GoldCTA.
export function PreyCTA({ label, onClick, disabled, fontSize = 16 }: {
  label: string; onClick?: () => void; disabled?: boolean; fontSize?: number
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full touch-manipulation active:scale-[.97] transition-transform"
      style={{
        height: 52, borderRadius: 4,
        background: disabled ? 'rgba(201,162,39,.2)' : `linear-gradient(145deg, ${PREY.brassLight}, ${PREY.brassDeep})`,
        color: disabled ? 'rgba(232,223,200,.4)' : PREY.ink,
        fontFamily: PREY_FONT_DISPLAY, fontSize, letterSpacing: 2,
        border: `1px solid ${PREY.brass}88`,
        boxShadow: disabled ? 'none' : `0 8px 22px ${PREY.brass}44`,
      }}
    >
      {label}
    </button>
  )
}

// A thin animated scanline sweep — retro-futurism CRT/monitor flavor, used as a subtle overlay
// behind hero content (matches the base app's `.starfield` usage pattern).
export function ScanlineOverlay() {
  return (
    <div
      className="prey-scanline"
      style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: `repeating-linear-gradient(0deg, rgba(201,162,39,.035) 0px, rgba(201,162,39,.035) 1px, transparent 1px, transparent 3px)`,
      }}
    />
  )
}
