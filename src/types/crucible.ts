// Crucible: a drafting engine-builder (docs/games/crucible.md). One room document at games/{roomCode}, gameType 'crucible'.
import type { Ess } from '../data/crucible/types'

export type CrPhase = 'lobby' | 'draft' | 'brew' | 'over'
export type CrBotLevel = 'easy' | 'medium'
export type EssMap = Record<Ess, number>

export interface CrDelivered { id: string; vp: number; size: number; age: number }

export interface CrPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  /** a bot seat: its level. The host's phone makes its moves. */
  bot?: CrBotLevel
  deck: string[]
  hand: string[]
  discard: string[]
  /** drafted cards waiting: Recipes to recruit, Apparatus to build, private orders to deliver */
  reserve: string[]
  /** built Apparatus, at most 5 */
  apparatus: string[]
  /** essence: during your turn what you have made; between turns, what your Crucible kept */
  pool: EssMap
  /** Sour: this many of the first essence you make on your next turn are lost */
  sour: number
  delivered: CrDelivered[]
  /** delivered an order on their last turn */
  deliveredLast: boolean
  /** this draft round's pick, written by the player's phone and cleared when the round is resolved */
  pick: string[]
  /** a card thrown away with the pick (the Reserve was full) */
  toss: string[]
  /** takes two on the first pick of this Age (the catch-up) */
  takeTwo: boolean
}

/** The active turn (one seat at a time in the Brew). */
export interface CrTurn {
  pid: string
  /** turns each seat has taken this Age */
  taken: Record<string, number>
  /** cards played this turn (instances), in order */
  played: string[]
  /** colours: how many Recipes played this turn made each */
  made: EssMap
  keep: number
  ease: number
  delivered: boolean
  /** foes Spoiled this turn */
  spoiled: string[]
  /** Apparatus tapped, and Apparatus whose `after` has fired, this turn */
  tapped: string[]
  fired: string[]
  /** Sour still to take from the essence made this turn */
  sourLeft: number
  /** what the Crucible held at the start of the turn */
  crucibleStart: number
}

export interface CrBoardOrder { id: string; bonus: number }

export interface CrSettings { turnsPerAge: 3 | 4; pickClock: 0 | 30 | 60 }

export interface CrLogEntry { t: string; by?: string }

export interface CrState {
  gameType: 'crucible'
  roomCode: string
  phase: CrPhase
  hostId: string
  createdAt: number
  players: Record<string, CrPlayer>
  seatOrder: string[]
  settings: CrSettings
  seed: number
  /** 0 in the lobby, then 1 to 3 */
  age: number
  /** what is left to deal: the draft pool and the public orders of each Age */
  pools: { draft1: string[]; draft2: string[]; draft3: string[]; pub1: string[]; pub2: string[]; pub3: string[] }
  /** the draft: each seat's pack in front of it now (by player id), the round, and when the pick clock runs out */
  packs: Record<string, string[]>
  draftRound: number
  pickEndsAt: number
  /** public orders on the board */
  board: CrBoardOrder[]
  /** the first seat this Age (rotates) */
  firstSeat: number
  turn: CrTurn | null
  log: CrLogEntry[]
  /** the order of the final ranking, once over */
  ranking: string[]
}
