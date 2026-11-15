// Tend "Valley Road" motion (SPEC.md section 5): the same curves and helpers as Duel for Middle-earth's toolkit.
// Only transform, opacity and clip-path animate; reduced motion turns travel into a snap and stops the loops.
import { useEffect, useState } from 'react'
import { ambientState, AMBIENT } from '../../../utils/tend/tendValley'
import { reduced } from '../../lotr/motion'
export { EASE, reduced, an, T, transient, arc, boxIn, useOnChange, Fx, type Ease } from '../../lotr/motion'

/** Moment timings in ms (SPEC.md section 5; the golden hour's loops from tendValley's AMBIENT). */
export const MS = {
  travel: 900,
  boardFade: 500,
  boardRise: 320,
  sky: 600,
  cloudA: AMBIENT.cloudA,
  cloudB: AMBIENT.cloudB,
  sway: AMBIENT.sway,
  mill: AMBIENT.mill,
  bob: 2_400,
} as const

/**
 * The golden hour's state for this phone: 'off' under reduced motion, 'paused' while the tab is hidden, else
 * 'running'. Put it on a container as `data-amb` and the AMBIENT_CSS rules stop or pause every loop inside.
 */
export function useAmbient(): 'off' | 'paused' | 'running' {
  const read = () => ambientState(reduced(), typeof document !== 'undefined' && document.hidden)
  const [s, setS] = useState(read)
  useEffect(() => {
    const on = () => setS(read())
    document.addEventListener('visibilitychange', on)
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    mq?.addEventListener?.('change', on)
    return () => { document.removeEventListener('visibilitychange', on); mq?.removeEventListener?.('change', on) }
  }, [])
  return s
}

/**
 * Every valley loop (clouds, sway, the windmill) is marked `.tv-amb`: paused while the tab is hidden and gone under
 * reduced motion. Under reduced motion transitions on the stage snap too (dice faces, cards lifting, switches), so the
 * only motion left is the 120 ms fades of SPEC.md section 5.
 */
export const AMBIENT_CSS = `
[data-amb="paused"] .tv-amb{animation-play-state:paused!important}
[data-amb="off"] .tv-amb{animation:none!important}
@media (prefers-reduced-motion: reduce){
  .tv-amb{animation:none!important}
  .tv-stage *{transition:none!important}
}
`
