// Duel for Middle-earth's frame (design's U.F, final_A/lotr/v2/ui.js): every screen is laid out in the phone's own px.
// Design drew three sizes: 430 × 932 (big), 390 × 844 and 375 × 667 (compact). Widths of 420 and up take the big
// layout; heights under 700 take the compact one. `st` and `sb` are the safe areas (design: 59 / 47 / 20 and 34 / 0).
import { useEffect, useState } from 'react'
import { viewH, viewW } from '../../design/simulate'

export interface Frame {
  W: number
  H: number
  /** safe top, px */
  st: number
  /** safe bottom, px */
  sb: number
  /** compact: 375 × 667 and other short phones */
  c: boolean
  /** big: 430 wide */
  big: boolean
}

/** The safe areas in px, read from a probe element styled with the app's safe-area variables. */
function readSafe(): { st: number; sb: number } {
  if (typeof document === 'undefined') return { st: 0, sb: 0 }
  const p = document.createElement('div')
  p.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:var(--pg-safe-top, env(safe-area-inset-top, 0px));padding-bottom:var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
  document.body.appendChild(p)
  const cs = getComputedStyle(p)
  const r = { st: parseFloat(cs.paddingTop) || 0, sb: parseFloat(cs.paddingBottom) || 0 }
  p.remove()
  return r
}

export function makeFrame(W: number, H: number, st: number, sb: number): Frame {
  return { W, H, st, sb, c: H < 700, big: W >= 420 }
}

export function useFrame(): Frame {
  const get = () => { const s = readSafe(); return makeFrame(viewW(), viewH(), s.st, s.sb) }
  const [f, setF] = useState(get)
  useEffect(() => {
    const on = () => setF(get())
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) }
  }, [])
  return f
}
