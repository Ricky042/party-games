// 7 Wonders Duel: the room's state as the design reads it (final_A/sevenwonders/HANDOFF_SEVENWONDERS.md §10).
// The brief's §5 shape, settled. The rules engine is Claude Code's; this is what the presentational components are
// drawn against. Firebase: optional keys are left out, never set to undefined.

export type Resource = 'wood' | 'stone' | 'clay' | 'glass' | 'papyrus'
/** black: Agora's Politicians and Conspirators */
export type CardColour = 'brown' | 'grey' | 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'black'
/** The seven science symbols. `law` is the scales (also on the Law progress token); `plumb` is the plumb line. */
export type Science = 'wheel' | 'quill' | 'mortar' | 'sundial' | 'astrolabe' | 'plumb' | 'law'
export type Mythology = 'greek' | 'egyptian' | 'mesopotamian' | 'phoenician' | 'roman'
export type Age = 1 | 2 | 3
export type Expansion = 'pantheon' | 'agora'

/** What a card, a Wonder, a progress token or a Divinity does. One card can do several (a list). */
export type Effect =
  | { kind: 'produce'; resources: Resource[] }                 // each listed resource, once a turn ("2 wood" = ['wood','wood'])
  | { kind: 'choice'; resources: Resource[] }                  // one of these, each turn
  | { kind: 'points'; n: number }
  | { kind: 'coins'; n: number }
  | { kind: 'coinsPer'; n: number; per: CardColour | 'wonder' } // n coins for each card of that colour you hold (now)
  | { kind: 'shields'; n: number }
  | { kind: 'science'; symbol: Science }
  | { kind: 'trade'; resources: Resource[] }                   // these cost you 1 coin each from the bank
  | { kind: 'guild'; per: CardColour | 'brownGrey' | 'wonder' | 'coins'; points: number; coins?: number } // for the city with the most
  | { kind: 'playAgain' }
  | { kind: 'destroy'; colour: CardColour }
  | { kind: 'opponentLoses'; n: number }
  | { kind: 'fromDiscard' }
  | { kind: 'progressFromBox' }
  | { kind: 'senators'; n: number; move?: boolean }            // Agora: place n (or move one)
  | { kind: 'conspire' }                                       // Agora: place senators OR prepare a Conspiracy
  | { kind: 'text'; text: string }                             // anything else, in words (progress tokens, Divinities)

export interface Cost { coins?: number; resources?: Resource[] }

export interface Card {
  id: string
  name: string
  age: Age
  colour: CardColour
  cost: Cost
  /** the chain symbol this card gives (a later card with the same `chainFrom` is free) */
  chainTo?: string
  /** the chain symbol that makes this card free */
  chainFrom?: string
  effects: Effect[]
  /** which box it's from (base when absent) */
  expansion?: Expansion
}

export interface Wonder { id: string; name: string; cost: Resource[]; effects: Effect[]; expansion?: Expansion }
export interface ProgressToken { id: string; name: string; effects: Effect[]; /** one line for the token's face */ short: string }
export interface Divinity { id: string; name: string; mythology: Mythology; effects: Effect[]; gate?: true }

/** One card position in an Age's structure (components/duel/structure.ts gives the shapes). */
export interface StructureSlot {
  cardId: string
  row: number
  /** position across, in half-card units from the structure's left edge (0, 1, 2… for a full row; .5 offsets) */
  x: number
  faceUp: boolean
  taken: boolean
  /** indices (into the structure) of the slots that cover this one */
  coveredBy: number[]
  /** Pantheon: a mythology token on this (face-down) slot, or an offering token's discount */
  mythology?: Mythology
  offering?: number
}

export interface DuelPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  /** a bot seat: the host's phone plays it (omit the key for a person) */
  bot?: true
  coins: number
  /** card ids built, in order */
  city: string[]
  /** four each; `builtWith` is the card tucked under it */
  wonders: { wonderId: string; builtWith?: string; /** out of the game: the seventh Wonder was built before it */ out?: true }[]
  progress: string[]
  /** Pantheon: offering tokens held (their discount values) and Divinities activated */
  offerings?: number[]
  divinities?: string[]
  /** Agora: SECRET from the opponent. Stored under private/{playerId}; the public state only says how many. */
  conspiracies?: { id: string; prepared: boolean; used: boolean }[]
  conspiracyCount?: number
}

export type PendingKind =
  | 'progress' | 'destroy' | 'fromDiscard' | 'progressFromBox' | 'chooseStarter' | 'playAgain'
  | 'divinity' | 'senators' | 'conspiracy' | 'moveSenator'

export interface DuelState {
  gameType: 'duel'
  roomCode: string
  phase: 'lobby' | 'draft' | 'playing' | 'ended'
  hostId: string
  createdAt: number
  players: Record<string, DuelPlayer>
  expansions: { pantheon: boolean; agora: boolean }
  /** who picks first in the wonder draft: 'random' (default) or a seat */
  draftStarts: 'random' | 'host' | 'guest'
  age: Age
  seatOrder: [string, string]
  turn: string
  draft?: { round: 1 | 2; offer: string[]; picksLeft: 1 | 2; picker: string }
  structure: StructureSlot[]
  discard: string[]
  /** −9 … 9; negative is towards seatOrder[0]'s capital */
  pawn: number
  militaryTokens: { at: number; coins: 2 | 5 }[]
  progressOnBoard: string[]
  /** Pantheon board spaces, left to right */
  pantheon?: { divinityId: string | null; faceUp: boolean; cost: number }[]
  /** Agora: six chambers, senators per player id; the decree on it (face up or not) */
  senate?: { senators: Record<string, number>; decree?: string; decreeFaceUp?: boolean }[]
  pending?: { kind: PendingKind; for: string; options: string[] }
  winner?: { id: string | null; by: 'military' | 'science' | 'politics' | 'civilian'; tieBreak?: boolean }
  /** engine (step 3): the player who moves keeps the turn once the pending choice is made (a Wonder's Play again) */
  again?: boolean
  /** engine: the five progress tokens not on the board (the Great Library draws three of them) */
  progressBox?: string[]
  /** engine: the four Wonders for the draft's second round */
  wonderPool?: string[]
  /** the last thing that happened, for the caption and the replay */
  last?: { by: string; what: 'construct' | 'discard' | 'wonder' | 'divinity'; cardId?: string; wonderId?: string; coins?: number }
}
