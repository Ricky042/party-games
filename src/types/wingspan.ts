// Wingspan Pocket (Pokémon theme): the room's state (docs/games/wingspan.md). The engine is src/utils/wingspan/.
// Firebase: optional keys are left out, never set to undefined; empty lists come back missing and
// normalizeWingspan puts them back. Words: Party = Flock, Bag = Reserve, Day Care = Nest, Tall Grass = Supply.
import type { Atom } from '../utils/wingspan/powers'

export type WingspanPhase = 'lobby' | 'playing' | 'ended'

export interface WingspanPartyMember {
  card: string
  eggs: number
  /** the cards trained (tucked) behind it, 1 point each: the screens show xp.length */
  xp: string[]
}

export interface WingspanBagCard {
  card: string
  side: 'bird' | 'food'
}

export interface WingspanPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  /** eggs on the Day Care card (it holds 3) */
  dayCareEggs: number
  /** left to right; a new Pokémon goes on the right end; six at most */
  party: WingspanPartyMember[]
  bag: WingspanBagCard[]
  /** advanced (goals on): the six cards dealt, until the player picks the two to keep as Pokémon */
  starting?: string[]
}

/** The four item decks, top card first. An object, not a list, so an empty deck can't shift the others. */
export interface WingspanDecks {
  d0: string[]
  d1: string[]
  d2: string[]
  d3: string[]
}
export type DeckKey = keyof WingspanDecks
export const DECK_KEYS: DeckKey[] = ['d0', 'd1', 'd2', 'd3']

/**
 * One thing a power asks for, in the order it's done. Kept in Firebase while it waits, so a reconnecting phone
 * shows the same question.
 *   option   choose one of `options` ("or")
 *   pay      pay one of `atoms` (an arrow); if it isn't paid, every `gated` task after it is dropped
 *   atom     do `atoms[0]`
 *   allDeck  choose a deck: every player, the active one first, takes its top card (`atoms[0]` says which side)
 *   copyOwn  choose another of your Pokémon with a Move to copy · copyRight: one in the right player's Party
 */
export interface WingspanTask {
  /** who answers (the active player, or another player for an "all players" egg) */
  who: string
  /** the acting Pokémon's place in the active player's Party (tucks and "this Pokémon" go there) */
  at: number
  /** the card whose power this is (the copied card, for a copy) */
  card: string
  t: 'option' | 'pay' | 'atom' | 'allDeck' | 'copyOwn' | 'copyRight'
  atoms?: Atom[]
  options?: Atom[][]
  gated?: boolean
}

export interface WingspanTurn {
  player: string
  /** action: one Nest action · powers: stepping through the Party's Moves left to right */
  step: 'action' | 'powers'
  /** the Nest action chosen (draw stays open until both cards are drawn) */
  action?: 'play' | 'draw' | 'eggs' | 'pass'
  drawsLeft?: number
  /** powers: the next Party place to step to */
  marker: number
  /** the question waiting for an answer */
  pending?: WingspanTask
  /** what's still to come of the power being used */
  queue: WingspanTask[]
  /** the Lyrebird's Ability this turn: the green Pokémon copied (owner and Party place) */
  copiedGreen?: { owner: string; at: number }
}

export type WingspanLogKind =
  | 'play' | 'draw' | 'drawFood' | 'eggs' | 'pass' | 'clear' | 'power' | 'skipPower' | 'tuck' | 'huntWin' | 'huntMiss'
  | 'layEgg' | 'discard' | 'gain' | 'copyGreen' | 'final' | 'reshuffle' | 'end' | 'skipTurn'

/** One line of the log, short so it's cheap to store; wingspanView.logLine reads it. */
export interface WingspanLogEntry {
  p: string
  k: WingspanLogKind
  /** a card id */
  c?: string
  /** a number (cards, eggs, a deck) */
  n?: number
}

export interface WingspanState {
  gameType: 'wingspan'
  roomCode: string
  phase: WingspanPhase
  hostId: string
  createdAt: number
  players: Record<string, WingspanPlayer>
  /** turn order; the first player sits first */
  seatOrder: string[]

  /** goals: the advanced game (two goals, and everyone picks their two starting Pokémon) */
  settings: { goals: boolean }

  /** the shuffle's state, so every reshuffle mid-game is the same on every phone */
  seed: number
  decks: WingspanDecks
  /** the Tall Grass: four face-up Pokémon, one beside each deck ('' for a gap until the turn ends) */
  faceUp: string[]
  /** item side up, bottom first */
  discard: string[]
  /** indices into WINGSPAN_GOALS (advanced only) */
  goals: number[]
  turn?: WingspanTurn
  /** turns everyone has finished */
  round: number
  /** the end is coming: who triggered it and why ('party': a sixth Pokémon; 'decks': the decks ran dry) */
  finalRound?: { by: string; why: 'party' | 'decks' }
  log: WingspanLogEntry[]
}
