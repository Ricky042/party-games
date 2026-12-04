// Crucible's card data: what a card is, as data the rules read (src/utils/crucible/ops.ts) and the text is written from
// (crText in ./index.ts). Only `flavor` is written by hand, so a card's text can never drift from what it does.

export type Ess = 'ember' | 'tide' | 'bloom' | 'gold'
export const ESSES: readonly Ess[] = ['ember', 'tide', 'bloom', 'gold']
/** Colours pay for orders; Gold is the workshop's money. */
export const COLOURS: readonly Ess[] = ['ember', 'tide', 'bloom']
/** An amount of essence. `any` is an essence of the player's choice (made) or of any kind (paid). */
export type Pips = Partial<Record<Ess | 'any', number>>
export type Shell = 'core' | 'brewer' | 'shop' | 'collector' | 'transmuter' | 'saboteur'

export type CrCond =
  /** you have already played another Recipe this turn that makes this colour */
  | { chain: Ess }
  /** at least this many other Recipes played this turn */
  | { playedMin: number }
  /** you hold a private Commission in your Reserve */
  | { reservePrivate: true }
  /** your Crucible (what you kept from last turn) holds at least this many */
  | { crucibleMin: number }
  /** you delivered an order on your last turn */
  | { deliveredLastTurn: true }
  /** you have Spoiled a foe this turn */
  | { spoiledThisTurn: true }

export type CrOp =
  | { make: Pips }
  | { draw: number }
  /** a price: lose N essence of your choice (if you have them) */
  | { lose: number }
  /** change essence of one kind into another: up to n (or all of one kind); ratio [give, get], default 1:1 */
  | { convert: { n: number | 'all'; ratio?: [number, number] } }
  /** Curdle: remove essence from a foe's Crucible. Sour: the foe loses the first essence they make next turn. */
  | { spoil: { curdle?: number; sour?: number } }
  /** your Crucible holds N more at the end of this turn */
  | { keep: number }
  /** this turn's delivery needs N fewer colour pips (never Gold) */
  | { ease: number }
  | { if: CrCond; then: CrOp[] }

interface CrBase { id: string; name: string; age: 0 | 1 | 2 | 3; shells: Shell[]; flavor?: string }

export interface CrRecipe extends CrBase { kind: 'recipe'; cost: Pips; fx: CrOp[] }
export interface CrApparatus extends CrBase {
  kind: 'apparatus'; cost: Pips
  /** each Spoil against you is this much smaller (all your Wards together: at most 2) */
  ward?: number
  /** your Crucible holds this many more */
  keep?: number
  /** your Reserve holds this many more */
  reserve?: number
  /** at the start of your turn */
  start?: CrOp[]
  /** once a turn, when you choose: pay, then this */
  tap?: { pay?: Pips; fx: CrOp[] }
  /** once a turn, after you do this */
  after?: { on: 'deliver' | 'spoil' | 'recruit'; maxSize?: number; fx: CrOp[] }
}
export interface CrCommission extends CrBase {
  kind: 'commission'; scope: 'public' | 'private'; need: Pips; vp: number
  /** can be delivered only when this holds */
  cond?: CrCond
}
export type CrCard = CrRecipe | CrApparatus | CrCommission
