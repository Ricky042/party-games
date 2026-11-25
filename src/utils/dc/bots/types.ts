// The bots' types (#113): shared by the app and the simulator. Nothing in the app imports src/sim.
import type { DcBuy } from '../../dcLogic'
import type { DcAnswer, DcLogEntry, DcPrompt, DcState } from '../../../types/dc'
import type { Rng } from './rng'

/** The DC sets a bot can play. */
export type BotSet = 'base' | 'bn' | 'bnPrinted' | 'wol' | 'jld'

/** One thing a player can do: a move on their turn, or an answer to a prompt put to them. */
export type Move =
  | { kind: 'play'; pid: string; inst: string }
  | { kind: 'buy'; pid: string; buy: DcBuy }
  /** an ability key as dcAbilities lists it, or with its parameters as the screen builds it ('rise:<inst>|<pay>') */
  | { kind: 'ability'; pid: string; key: string }
  /** The Riddler's pay 3: gain the main deck's top card */
  | { kind: 'riddler'; pid: string }
  /** War of Light's Cycle */
  | { kind: 'cycle'; pid: string }
  | { kind: 'end'; pid: string }
  | { kind: 'answer'; pid: string; answer: DcAnswer }

/** What one player can see: their own hand, everything public, and only the size of what's hidden. */
export interface View {
  me: string
  set: BotSet
  hand: readonly string[]
  /** every card I own that is in my deck, hand, discard pile, in play or in front of me, unordered (my deck's order stays hidden) */
  owned: readonly string[]
  /** the cards in my deck (unordered: the order is hidden), my discard pile and my cards in play */
  myDeckSize: number
  /** the top of my deck that I saw go there (a surveil I kept, a card I put on top), top first: my seat's own knowledge, never a foe's */
  deckTop: readonly string[]
  /** my Tide count this turn (cards that went from my deck or hand to my pile, with Aquaman's extra); 0 on a foe's turn */
  tide: number
  /** the cards in my Crypt (public) */
  crypt: readonly string[]
  /** the cards I have played this turn (public; empty on a foe's turn) */
  played: readonly string[]
  discard: readonly string[]
  locations: readonly string[]
  power: number
  myTurn: boolean
  lineUp: readonly string[]
  /** the top Super-Villain, when face up */
  superVillain: string | null
  superVillainsLeft: number
  mainDeckSize: number
  kicksLeft: number
  players: { pid: string; hero: string; handSize: number; deckSize: number; discard: readonly string[]; locations: readonly string[] }[]
  /** the log's latest entries (public) */
  log: readonly DcLogEntry[]
}

/** Picks a move on the player's turn from the legal ones (never empty). */
export type Policy = (view: View, moves: readonly Move[], rng: Rng) => Move
/** Answers a prompt put to the player. */
export type AnswerPolicy = (view: View, prompt: DcPrompt, rng: Rng) => DcAnswer

/** `plan`: a bot that looks ahead with the engine takes the whole room's state (and must read only what its seat can
 *  see); it returns its move, null to leave it to `move`, or 'wait' when it wants nothing until the others have answered. */
export interface Bot { name: string; move: Policy; answer: AnswerPolicy; plan?: (st: DcState, pid: string, legal: readonly Move[], rng: Rng) => Move | null | 'wait' }

export type { DcState }
