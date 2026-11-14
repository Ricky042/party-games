// The numbers a planner bot plays by (the user, 2026-11-13: tune them automatically). Every field is a plain number so a
// tuner can nudge it; `clampWeights` keeps each inside its range. The defaults are the numbers the first planner used.
export interface BotWeights {
  /** buys made before the deck is judged to have a plan */
  openingBuys: number
  /** the deck's main colour: bonus for a card of it, penalty (as a positive number) for any other */
  colourOn: number
  colourOff: number
  /** the hero's colour counts this many points of cost toward the deck's main colour */
  heroColour: number
  /** each card with a keyword the deck already has (up to three of each) */
  tagFit: number
  /** a payoff card, for each enabler or Madness card in the deck (capped at 2 in all) */
  payoff: number
  /** value of a draw, of an Attack, of a surveil, of a Resurrect */
  draw: number
  attack: number
  surveil: number
  resurrect: number
  /** a card with its own ability or trigger, an Undying card */
  use: number
  undying: number
  /** a Victory Point is bought when the best Line-Up card is worth less than this, or this many Super-Villains are left */
  vpBelow: number
  vpLateSv: number
  /** a card is junk at or below this (for discarding and destroying) */
  junk: number
  /** a Dredge card: bonus while the deck has fewer than two, and half again for a deck that wants cards destroyed */
  dredge: number
  /** a card with the tags the hero's commander rewards counts as this many owned cards with them */
  heroTag: number
  /** a draw card in a deck short of draws (per missing draw, up to two) */
  balance: number
  /** a card's Victory Points, as the Super-Villains run out */
  lateVp: number
  /** an ability is used while the hand has a card worth up to this much over junk to pay with */
  useSlack: number
}

export const DEFAULT_WEIGHTS: BotWeights = {
  openingBuys: 4, colourOn: 2.5, colourOff: 1.5, heroColour: 6, tagFit: 0.4, payoff: 0.15,
  draw: 1.4, attack: 1.5, surveil: 0.4, resurrect: 1.2, use: 2, undying: 0.8, vpBelow: 2.2, vpLateSv: 2, junk: 1.2, dredge: 1.2, heroTag: 2, balance: 0.8, lateVp: 1.5, useSlack: 0.8,
}

/** [min, max, step] for each weight: the tuner's search space. */
export const WEIGHT_RANGES: Record<keyof BotWeights, [number, number, number]> = {
  openingBuys: [0, 10, 1], colourOn: [0, 6, 0.4], colourOff: [0, 6, 0.4], heroColour: [0, 14, 1], tagFit: [0, 1.5, 0.1],
  payoff: [0, 0.6, 0.05], draw: [0.4, 3, 0.2], attack: [0, 4, 0.3], surveil: [0, 1.5, 0.15], resurrect: [0, 3, 0.25],
  use: [0, 5, 0.4], undying: [0, 3, 0.25], vpBelow: [0, 5, 0.3], vpLateSv: [0, 5, 1], junk: [0.2, 3, 0.2], dredge: [0, 4, 0.3], heroTag: [0, 5, 0.5], balance: [0, 2.5, 0.25], lateVp: [0, 4, 0.4], useSlack: [0, 2.5, 0.3],
}

export function clampWeights(w: Partial<BotWeights>): BotWeights {
  const out = { ...DEFAULT_WEIGHTS }
  for (const k of Object.keys(WEIGHT_RANGES) as (keyof BotWeights)[]) {
    const [lo, hi] = WEIGHT_RANGES[k]
    const x = w[k]
    if (typeof x === 'number' && Number.isFinite(x)) out[k] = Math.min(hi, Math.max(lo, x))
  }
  return out
}
