// Tend "Valley Road" motion (SPEC.md section 5): the same curves and helpers as Duel for Middle-earth's toolkit.
// Only transform, opacity and clip-path animate; reduced motion turns travel into a snap and stops the loops.
export { EASE, reduced, an, T, transient, arc, boxIn, useOnChange, Fx, type Ease } from '../../lotr/motion'

/** Moment timings in ms (SPEC.md section 5). */
export const MS = {
  travel: 900,
  boardFade: 500,
  boardRise: 320,
  sky: 600,
  cloudA: 58_000,
  cloudB: 74_000,
  sway: 3_600,
  bob: 2_400,
} as const
