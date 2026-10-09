// Harmonies (final_A/harmonies/HANDOFF_HARMONIES.md §9): the room's state as the design reads it.
// The rules engine is Claude Code's; this is the shape the presentational components are drawn against.
// Firebase: optional keys are left out, never set to undefined.

/** The six tokens, by what they build. stack[0] is the bottom of a stack. */
export type TokenColour = 'water' | 'mountain' | 'trunk' | 'foliage' | 'field' | 'building'

export type BoardSide = 'A' | 'B'
export type BotLevel = 'easy' | 'medium' | 'hard'

/** One space of a player's board, indexed as in components/harmonies/hexGrid.ts (column by column, top down). */
export interface Space {
  stack: TokenColour[]
  /** the animal card id whose cube sits on this space (nothing can be built on it any more) */
  cube?: string
}

export interface HeldCard {
  cardId: string
  /** cubes still on the card; the score showing is card.scores[scores.length - cubesLeft - 1] (none while all are on) */
  cubesLeft: number
}

export interface HarmoniesPlayer {
  id: string
  name: string
  isHost: boolean
  /** a bot seat: its level. The host owns a bot's moves. */
  bot?: BotLevel
  connected: boolean
  seatIndex: number
  /** one Space per board index; length 23 (side A) or 25 (side B) */
  board: Space[]
  /** up to four unfinished cards */
  cards: HeldCard[]
  /** finished cards (every cube placed), in the order they were finished */
  finished: string[]
  spiritId?: string
  /** Nature's Spirits: the two offered at the start, until one is picked */
  spiritChoice?: [string, string]
}

/** One space of an animal card's habitat pattern. Axial offsets from the pattern's first space (dq, dr), the
 *  stack it needs (bottom first; the top token is what has to match), and whether the animal goes there. */
export interface PatternSpace {
  dq: number
  dr: number
  stack: TokenColour[]
  animal?: boolean
}

export interface AnimalCard {
  id: string
  name: string
  /** a key of ANIMAL_GLYPHS (components/harmonies/art.ts) */
  glyph: string
  pattern: PatternSpace[]
  /** the score ladder, lowest first; one cube per value */
  scores: number[]
}

/**
 * What a Nature's Spirit can count on your board:
 *   bush, tree (two high), tallTree (three high) · water (each space) · mountain1 / mountain2 / mountain3 (by
 *   height, touching another or not) · fieldAny (each field, even of one), field1 / field2 / field3plus (fields of
 *   exactly one, exactly two, three or more) · buildingGroupAny (each building or group of touching buildings),
 *   buildingGroup2plus (groups of two or more) · waterGroup2plus (groups of two or more touching water spaces)
 */
export type SpiritBonus =
  | 'bush' | 'tree' | 'tallTree' | 'water' | 'mountain1' | 'mountain2' | 'mountain3'
  | 'fieldAny' | 'field1' | 'field2' | 'field3plus' | 'buildingGroupAny' | 'buildingGroup2plus' | 'waterGroup2plus'

/** Nature's Spirit: an animal card with one cube and a scoring rule instead of a ladder (§7.4). */
export interface SpiritCard {
  id: string
  name: string
  glyph: string
  pattern: PatternSpace[]
  /** one short sentence, shown on the card */
  rule: string
  /** the headline number (the card shows `badge`, or "{points} each" without one) */
  points: number
  /** a few characters for the foot of the card, e.g. "+3 · +3 · +1" */
  badge?: string
  /** what it pays for at the end, once the spirit's cube is on your board: each line is points per thing counted */
  bonus: { count: SpiritBonus; points: number }[]
}

export type HarmoniesPhase = 'lobby' | 'spirits' | 'playing' | 'lastRound' | 'ended'

/** The current player's turn in progress, so a reconnecting phone shows the same hand. */
export interface TurnInProgress {
  /** the supply spot taken (0–4), or none yet */
  spot?: number
  /** the three tokens taken, in the order shown in the hand */
  tokens: TokenColour[]
  /** board indices placed so far, one per placed token (same order as `placedFrom`); -1 for a token that had no
   *  legal space and went back in the box */
  placed: number[]
  /** which hand slot each placement came from */
  placedFrom: number[]
  /** cubes placed this turn: card id and board index (for Undo) */
  cubes: { cardId: string; space: number }[]
  /** a card taken this turn */
  tookCard?: string
  /** the row slot it came from (Undo puts it back there) */
  tookFrom?: number
  /** everything done this turn, in order, so Undo steps back exactly (engine) */
  log: ('token' | 'cube' | 'card')[]
}

export interface HarmoniesState {
  gameType: 'harmonies'
  roomCode: string
  phase: HarmoniesPhase
  hostId: string
  createdAt: number
  players: Record<string, HarmoniesPlayer>
  seatOrder: string[]

  // settings (host, lobby)
  side: BoardSide
  spirits: boolean
  runningScores: boolean

  // the table
  turn: string
  /** turns everyone has finished; the turn counter for "the same number of turns" */
  round: number
  /** five spots of up to three tokens */
  supply: TokenColour[][]
  bagCount: number
  /** the bag's tokens in draw order, and the deck's card ids (engine; the screens only show the counts) */
  bag: TokenColour[]
  deck: string[]
  /** five face-up animal card ids ('' for an empty slot when the deck runs out) */
  row: string[]
  deckCount: number
  hand?: TurnInProgress
  /** set when the end is triggered: the player who triggered it, and why */
  endTrigger?: { by: string; why: 'bag' | 'board' }
  /** the last move, for the bot replay and for the "what happened" line (§4.9) */
  lastMove?: { by: string; spot: number; spaces: number[]; tookCard?: string; cubes: number }
}
