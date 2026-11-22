// Tend's animation timings, shared by the animations and (later) the sound, so the two never drift apart.
// All values are milliseconds.

/** Stamp (stamp.tsx): the good's flight from the hand to its cost box before the cross lands. */
export const STAMP_FLIGHT_MS = 420

/** Pond cast (PondBoard): the dice tumble, one face change every CAST_TICK_MS... */
export const CAST_TICK_MS = 70
/** Pond cast (PondBoard): ...for this long before the dice settle and the beams wipe. */
export const CAST_MS = 600

/** Scratch (DigBoard): the foil's clip-path wipe. */
export const DIG_WIPE_MS = 320
/** Scratch (DigBoard): when a find's icon pops, after the wipe starts. */
export const DIG_FIND_AT_MS = 320

/** Morning Post deal (MorningPost): the gap between one card leaving the deck and the next. */
export const DEAL_STEP_MS = 40
/** Morning Post deal: how long each card takes to settle. */
export const DEAL_MS = 360
/** Morning Post deal: the delay of card n's flight. */
export const dealAt = (n: number): number => n * DEAL_STEP_MS
/** Morning Post deal: when card n starts turning over (after all four settle, plus a beat), staggered like the deal. */
export const flipAt = (n: number): number => DEAL_MS + 4 * DEAL_STEP_MS + 120 + n * DEAL_STEP_MS

/** Scoring (Scoring): when the total starts counting up. */
export const SCORE_COUNT_AT = 1000
/** Scoring: how long the total's count-up lasts. */
export const SCORE_COUNT_MS = 700
