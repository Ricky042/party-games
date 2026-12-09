// Emerald Dawn's newsroom ground for the choice screens: a deep green with a fine dot screen and a black ribbon that
// names the choice, so Recall, Surveil, Resurrect and the pick bands read as one set (the user, 2026-12-09: keep the
// newsstand style, more detail, the art first). Other sets keep their own grounds: isEd() is false there.
import { wlPoolKey } from '../../utils/dc/wolPatch'
import { color, font } from './tokens'

export const isEd = (): boolean => wlPoolKey() === 'balanced'
export const ED_A = '#12372a'
export const ED_B = '#1b4d39'

/** A fine halftone over a ground (put it right after the rays). */
export function EdDots() {
  return <span aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,.08) 1px, transparent 1.6px)', backgroundSize: '6px 6px', pointerEvents: 'none' }} />
}

/** The black ribbon in a ground's top-left corner: ★ and the choice's name. */
export function EdKicker({ label }: { label: string }) {
  return <span aria-hidden style={{ position: 'absolute', left: 0, top: 0, height: 15, padding: '0 10px 0 8px', background: color.ink, color: color.gold, borderBottomRightRadius: 6, fontFamily: font.display, fontSize: 11, letterSpacing: '.12em', lineHeight: '15px', zIndex: 2 }}>★ {label.toUpperCase()}</span>
}
