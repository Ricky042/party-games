// DC Comics Deck-Building Game (base set): the cards and the room's state. The rules engine is
// src/utils/dcLogic.ts. Firebase: optional keys are left out, never set to undefined.

/** The types the rules care about. A Super-Villain is a Villain (`superVillain: true`); a Weakness has no type. */
export type DcCardType = 'hero' | 'villain' | 'superPower' | 'equipment' | 'location' | 'starter' | 'weakness'

export interface DcCard {
  id: string
  name: string
  type: DcCardType
  cost: number
  /** null: worked out at the end of the game (Green Arrow, Bizarro, Suicide Squad, Utility Belt) */
  vp: number | null
  /** in the box; one for each Super-Villain */
  copies: number
  /** as printed; lines split with \n */
  text: string
  defense?: true
  attack?: true
  superVillain?: true
  /** a Super-Villain's First Appearance – Attack, as printed */
  firstAppearance?: string
}

/** The oversized hero cards: an ability that works every turn. */
export interface DcSuperHero {
  id: string
  name: string
  text: string
}

// ── The room ────────────────────────────────────────────────────────────────────────────────────────────────────
// Every physical card is an instance id, `<cardId>#<n>` (`kick#3`, `rasAlGhul#0`), so copies can be told apart.
// Piles are lists of instance ids. A deck's top is index 0; a discard pile's top is its last entry.

export type DcPhase = 'lobby' | 'playing' | 'ended'

export interface DcPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  /** a DcSuperHero id; '' in the lobby */
  hero: string
  deck: string[]
  hand: string[]
  discard: string[]
  /** Locations played: they stay in front of the player for the rest of the game */
  locations: string[]
  /** put under the hero by Atrocitus's First Appearance; back on top of the deck when Atrocitus is defeated */
  underHero: string[]
  /** turned face down by Captain Cold's First Appearance until he is defeated: the hero's ability is off */
  heroDown?: true
}

/** Something a card asks one player to decide. The screens show it only to that player. */
export interface DcPrompt {
  /** defend: an Attack is coming (cards are your Defenses; none chosen = take it). choose: pick cards. option: pick one option */
  kind: 'defend' | 'choose' | 'option'
  /** the card asking (a card id, not an instance) */
  cardId: string
  /** who played it ('' for a Super-Villain's First Appearance) */
  by: string
  /** what to do, in a sentence */
  text: string
  /** the instances that can be picked */
  cards: string[]
  min: number
  max: number
  /** the counts allowed, when not every count from min to max is (Darkseid: none or two) */
  counts?: number[]
  options?: { id: string; label: string }[]
}

export interface DcAnswer {
  cards: string[]
  option?: string
}

/** Where the engine picks up once a prompt is answered: a card's handler and the step within it. */
export interface DcCont {
  card: string
  step: string
  by: string
  /** step data; lists may come back from Firebase missing when empty (read them through the engine's helpers) */
  data?: Record<string, unknown>
}

/** Prompts out to one or more players at once. When everyone has answered, the engine carries on. */
export interface DcPending {
  id: number
  prompts: Record<string, DcPrompt>
  answers: Record<string, DcAnswer>
  cont: DcCont
}

/** Work the engine still has to do, in order (a card's effect waits behind a prompt; its "after" step behind that). */
export type DcOp =
  | { k: 'play'; pid: string; inst: string; replay?: true }
  | { k: 'after'; pid: string; draws: number; logN?: number; p0?: number; srcs?: string[] }
  | { k: 'cont'; cont: DcCont }

/** A card borrowed for the turn: played without becoming yours. From the Line-Up (Emerald Knight) it goes back to its slot. */
export interface DcBorrowed {
  inst: string
  slot: number
}

export interface DcTurn {
  pid: string
  /** Power left to spend */
  power: number
  /** the player's own cards played this turn (Locations go straight to `locations`) */
  played: string[]
  /** every card played this turn, borrowed and replayed ones too, in order (by card id): for "first", "other", Clayface */
  playedIds: string[]
  /** instances played this turn, any source, for Clayface */
  playedInsts: string[]
  borrowed: DcBorrowed[]
  /** card types played so far, for Locations ("your first Hero each turn") and High-Tech Hero */
  types: DcCardType[]
  /** a card with cost 2 or 3 has been played (Titans Tower) */
  played23: boolean
  /** bought or gained this turn (instances), for Dark Knight, Aquaman, Aquaman's Trident, Solomon Grundy */
  gained: string[]
  /** Villains bought or gained this turn (Wonder Woman) */
  villains: number
  /** The Flash: a card has told you to draw this turn; the extra card is owed until the card has resolved */
  flashUsed: boolean
  flashOwed: boolean
  /** Green Arrow's Bow: off the next Super-Villain's cost */
  svDiscount: number
  /** Aquaman's Trident: cards bought or gained this turn that may go on top of the deck */
  topDeck: number
  /** High-Tech Hero played before any Super Power or Equipment: +2 each when one is played */
  highTechOwed: number
  /** Dark Knight played before Catwoman */
  darkKnightOwed: number
  /** The Riddler's ability chosen: pay 3 Power to gain the top card of the main deck, any number of times */
  riddler: boolean
  /** Green Lantern's +3 has been given; Cyborg's two bonuses have been given */
  lanternDone: boolean
  cyborgPower: boolean
  cyborgDraw: boolean
  /** a Super-Villain was defeated this turn */
  defeated: boolean
  /** End turn has been pressed: the clean-up, refill and any First Appearance are under way */
  ending: boolean
}

/** One thing that happened, for the other players' view and for motion (§6 of the handoff). */
export interface DcLogEntry {
  n: number
  kind: 'turn' | 'play' | 'buy' | 'gain' | 'defeat' | 'reveal' | 'attack' | 'defend' | 'hit' | 'destroy' | 'end'
    | 'draw' | 'discard' | 'shuffle' | 'refill' | 'cleanup' | 'topdeck' | 'freeze' | 'thaw' | 'undo'
    /** Atrocitus: `card` went from by's hand under their hero (tuck), or from under it onto their deck (untuck) */
    | 'tuck' | 'untuck'
    /** `card` from the top of by's deck turned over for everyone to see, by `source` (Power Ring, X-Ray Vision, …) */
    | 'show'
  by: string
  card?: string
  /** a second player, or a detail */
  to?: string
  /** where `card` came from (buy, gain, destroy, discard, topdeck) */
  from?: 'hand' | 'deck' | 'discard' | 'played' | 'lineUp' | 'kick' | 'superVillain' | 'weakness' | 'mainDeck' | 'destroyed' | 'locations'
  /** the Line-Up slot, when from is 'lineUp' */
  slot?: number
  /** draw: how many */
  count?: number
  /** refill: the slots refilled, left to right */
  slots?: number[]
  /** play: the Power the card made (its hero bonus included) */
  power?: number
  /** play: the part of that Power the player's hero ability added */
  bonus?: number
  /** draw: what made it: a card or Location instance (`kidFlash#0`, `watchtower#0`) or a hero id (`cyborg`, `flash`) */
  source?: string
  /** show: what came of it ("+3 Power", "Discarded · gains a Weakness") */
  note?: string
}

export interface DcScore {
  pid: string
  vp: number
  superVillains: number
  weaknesses: number
}

export interface DcState {
  gameType: 'dc'
  roomCode: string
  phase: DcPhase
  hostId: string
  createdAt: number
  players: Record<string, DcPlayer>
  seatOrder: string[]

  /** the engine's random number state: every phone resolving the same state gets the same result */
  seed: number
  mainDeck: string[]
  /** five slots ('' empty until the end of the turn); The Anti-Monitor's First Appearance can add more */
  lineUp: string[]
  kicks: string[]
  weaknesses: string[]
  /** top is index 0 */
  superVillains: string[]
  /** whether the top Super-Villain is face up (it's flipped at the end of the turn it's defeated in) */
  svFaceUp: boolean
  destroyed: string[]

  turn?: DcTurn
  queue: DcOp[]
  pending?: DcPending
  /** counts prompts, so each has its own id */
  promptCount: number
  log: DcLogEntry[]
  logCount: number
  /** Old rooms only: undo snapshots once kept in the room. Undo now lives on the acting phone (DcGameScreen); a room
   *  still carrying these drops them on its next move. */
  undo?: Record<string, string>
  /** at the end */
  scores?: DcScore[]
  winners?: string[]
}
