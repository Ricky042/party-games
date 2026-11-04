// The DC screens' frame and display pieces (HANDOFF_DC.md §2–§3): a full-height column on newsprint or ink, from
// safeTop to the bottom bar; rays for takeovers; the gold display words (INCOMING!, NEW SUPER-VILLAIN!).
import type React from 'react'
import { viewH } from '../../design/simulate'
import { color, font, ground, night, onGround, rays, space } from './tokens'
import { useDcNight } from './night'
import { rwSafeTop, useDcDirect } from './rework/theme'

/** Every DC screen: one vertical flex column, 12 px sides, the notch + 5 at the top, the bottom bar at the foot. */
export function DcFrame({ children, on = 'newsprint', style, className }: {
  children: React.ReactNode; on?: 'newsprint' | 'ink' | 'none'; style?: React.CSSProperties; className?: string
}) {
  const dark = useDcNight()
  // the Rework's Direct Edition: at least 28 at the top (a phone with no notch), the notch + 5 otherwise (README §1.4)
  const direct = useDcDirect()
  // the night edition: the newsprint ground becomes ink, and what's drawn on it turns light (README §1)
  const nightGround = dark && on === 'newsprint'
  const bg = on === 'none' ? {} : nightGround ? { ...ground.ink, background: night.ground } : ground[on]
  const vars = dark ? { '--dc-ground-muted': color.mutedOnInk, '--dc-ground-dash': 'rgba(143,211,208,.55)', '--dc-bar': night.bar } as React.CSSProperties : {}
  return (
    <div className={className} style={{ ...vars,
      position: 'relative', height: 'var(--pg-app-h, 100dvh)', overflow: 'hidden', boxSizing: 'border-box',
      paddingTop: direct ? rwSafeTop : 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 5px)', paddingLeft: space.edge, paddingRight: space.edge,
      display: 'flex', flexDirection: 'column', gap: direct && viewH() < 740 ? 8 : space.block, color: on === 'ink' || nightGround ? color.card : color.ink, ...bg, ...style,
    }}>
      {children}
    </div>
  )
}

/** Conic rays filling their parent (attack: alarm; Super-Villain: villain banner; heroes: ink), turning for as long
 *  as the screen is up. A square of 1.2 × the screen's longer side, centred: enough to cover a phone's diagonal (at
 *  most 1.1 × its longer side) as it turns. Twice the side was a huge texture to rotate every frame on a 3× screen. */
export function RaysLayer({ a, b, spin = true, style }: { a: string; b: string; spin?: boolean; style?: React.CSSProperties }) {
  return (
    <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: '120vmax', height: '120vmax', margin: '-60vmax 0 0 -60vmax', pointerEvents: 'none' }}>
      <div className={spin ? 'dc-spin-loop' : undefined} style={{ position: 'absolute', inset: 0, background: rays(a, b), willChange: spin ? 'transform' : undefined, ...style }} />
    </div>
  )
}

/** A display word: gold with an ink outline and offset shadow (legible on any rays). */
export function Shout({ children, size = 60, className, style }: { children: React.ReactNode; size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={className} style={{
      fontFamily: font.shout, fontSize: size, lineHeight: 0.95, letterSpacing: '.03em', color: color.gold,
      WebkitTextStroke: (size >= 40 ? 2 : 1.5) + 'px ' + color.ink, textShadow: (size >= 40 ? 4 : 3) + 'px ' + (size >= 40 ? 4 : 3) + 'px 0 ' + color.ink, ...style,
    }}>{children}</div>
  )
}

/** A white caption box with an ink border and a hard shadow. */
export function Caption({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: color.white, border: '2.5px solid ' + color.ink, boxShadow: '4px 4px 0 ' + color.ink, padding: '7px 10px',
      fontFamily: font.body, fontWeight: 700, fontSize: 15, lineHeight: 1.25, color: color.ink, ...style }}>{children}</div>
  )
}

/** A section label: Bangers 18, with an optional note on the right. */
export function Label({ children, note, onInk }: { children: React.ReactNode; note?: React.ReactNode; onInk?: boolean }) {
  return (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, minHeight: 22 }}>
      <div style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.05em', lineHeight: 1 }}>{children}</div>
      {note ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.1, color: onInk ? color.mutedOnInk : onGround.muted, textAlign: 'right' }}>{note}</div> : null}
    </div>
  )
}

/** A pill button drawn ~30 high with a 44 hit area (§11 Q10). */
export function Pill({ children, onPress, dark }: { children: React.ReactNode; onPress?: () => void; dark?: boolean }) {
  return (
    // TODO(DC Q10): drawn about 30 high; the padding gives it a 44 hit area.
    <button onClick={onPress} style={{ minHeight: 44, padding: 0, background: 'transparent', border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', flex: 'none' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, height: 30, padding: '0 11px', borderRadius: 20, border: '2px solid ' + (dark ? color.card : color.ink),
        color: dark ? color.card : color.ink, background: dark ? 'transparent' : color.card, fontFamily: font.display, fontSize: 16, letterSpacing: '.04em' }}>{children}</span>
    </button>
  )
}

/** Haptics: an attack buzzes 60-40-60 (one pulse under reduced motion). */
export function buzz(pattern: number[] = [60, 40, 60]) {
  try {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    navigator.vibrate?.(reduced ? [60] : pattern)
  } catch { /* no vibration on this device */ }
}

/** Custom properties for the motion classes in motion-dc.css. */
export const mo = (vars: Record<string, string | number>): React.CSSProperties => vars as React.CSSProperties
