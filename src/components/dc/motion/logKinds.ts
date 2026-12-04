// The new log kinds and fields the motion reads. Merge into src/types/dc.ts. Every field is optional: when one is
// missing the beat works it out from the change between two states, or plays a plainer version.
import type { DcLogEntry } from '../../../types/dc'

export type DcPile = 'hand' | 'deck' | 'discard' | 'played' | 'lineUp' | 'kick' | 'superVillain' | 'weakness' | 'mainDeck' | 'destroyed' | 'locations' | 'scorePile' | 'transformZone' | 'crypt'
  /** Saltroad: a player's Reserve */
  | 'reserve'

export type DcMotionKind = DcLogEntry['kind']
  | 'draw'     // by drew `count` cards (or: the new cards in their hand)
  | 'discard'  // by discarded `card` (from hand unless `from`)
  | 'shuffle'  // by's discard pile became their deck
  | 'refill'   // the Line-Up slots in `slots` were refilled from the main deck (end of turn)
  | 'cleanup'  // by's played cards and hand went to their discard pile (end of turn)
  | 'topdeck'  // by put `card` on top of their deck (from `from`)
  | 'freeze'   // every hero turned face down (Captain Cold's First Appearance)
  | 'thaw'     // heroes face up again (Captain Cold defeated)
  | 'tuck'     // Atrocitus: by's `card` went from their hand under their hero
  | 'untuck'   // Atrocitus defeated: by's `card` went from under their hero onto their deck
  | 'show'     // `card` from the top of by's deck turned over for all to see, by `source`, with a `note`

export interface DcMotionEntry extends Omit<DcLogEntry, 'kind'> {
  kind: DcMotionKind
  /** where `card` came from: buy / gain / destroy / discard / topdeck */
  from?: DcPile
  /** the Line-Up slot, when from is 'lineUp' */
  slot?: number
  /** draw: how many */
  count?: number
  /** refill: the slots refilled, left to right */
  slots?: number[]
  /** play: the Power the card made (shown as a +N tag flying to the burst) */
  power?: number
  /** play: the part of `power` the hero's ability added (its own tag, from the hero) */
  bonus?: number
  /** draw: what made it: a card or Location instance, or a hero id */
  source?: string
}
