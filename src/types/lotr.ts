// The Lord of the Rings: Duel for Middle-earth (Repos Production, 2024; Bauza and Cathala). The room's state.
// Rules: docs/games/lotr.md. Firebase: optional keys are left out, never set to undefined.

export type Side = 'fellowship' | 'sauron'
export type Skill = 'ruse' | 'strength' | 'courage' | 'knowledge' | 'leadership'
export type Race = 'elves' | 'ents' | 'hobbits' | 'humans' | 'dwarves' | 'wizards'
export type Region = 'lindon' | 'arnor' | 'rhovanion' | 'enedwaith' | 'rohan' | 'gondor' | 'mordor'
export type Chapter = 1 | 2 | 3
export type CardColour = 'grey' | 'yellow' | 'blue' | 'green' | 'red' | 'purple'
/** A purple card's maneuvers, in the order printed. */
export type Maneuver = 'move' | 'loseCoin' | 'removeUnit'

export interface Card {
  id: string
  chapter: Chapter
  colour: CardColour
  /** coins paid to the reserve */
  coins?: number
  /** skill symbols needed; each one missing costs 1 coin */
  skills?: Skill[]
  /** the chaining symbol in the top-right corner: a later card asking for it is free */
  chainTo?: string
  /** the chaining symbol that makes this card free */
  chainFrom?: string
  /** grey: skills given each turn (all of them); `choice`: one of these each turn */
  gives?: Skill[]
  choice?: Skill[]
  /** yellow: coins taken */
  gain?: number
  /** blue: Quest steps */
  rings?: number
  /** green */
  race?: Race
  /** red: units, in one of two regions */
  units?: number
  regions?: [Region, Region]
  /** purple */
  maneuvers?: Maneuver[]
  /** the picture, in words (cards have no printed names) */
  art: string
}

export interface Landmark {
  id: string
  name: string
  region: Region
  skills: Skill[]
  /** false while the cost is our estimate: only Barad-dûr's is printed anywhere public (rulebook p. 4) */
  costConfirmed: boolean
  /** units placed with the fortress */
  units?: number
  effects: LandmarkEffect[]
}

export type LandmarkEffect =
  | { kind: 'fromDiscard' }
  | { kind: 'moves'; n: number }
  | { kind: 'coins'; n: number }
  | { kind: 'raceTokens' }
  | { kind: 'discardGrey' }
  | { kind: 'quest'; n: number }

/** Each Race's three Alliance tokens. Elves, Dwarves, Hobbits and Humans last the game; Ents and Wizards act once. */
export type TokenPower =
  | 'elvesYellowAgain' | 'elvesRedAnyRegion' | 'elvesAnySkill'
  | 'dwarvesLandmarkNoExtra' | 'dwarvesLandmarkAgain' | 'dwarvesGreenMoves'
  | 'hobbitsEagle' | 'hobbitsBlueUnit' | 'hobbitsChainCoins'
  | 'humansYellowQuest' | 'humansRedExtra' | 'humansDiscardDouble'
  | 'entsAgain' | 'entsRemoveFortress' | 'entsThreeActions'
  | 'wizardsQuest' | 'wizardsUnits' | 'wizardsFromDiscard'

export interface AllianceToken { id: TokenPower; race: Race; text: string }

export interface LotrPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  side?: Side
  coins: number
  /** card ids played, in order */
  cards: string[]
  landmarks: string[]
  tokens: TokenPower[]
  /** the once-a-game alliance of three different Races is used */
  usedTriple?: true
  /** progress on the Quest of the Ring: 0 to 14 (Frodo and Sam reach Mount Doom; the Nazgûl catch them) */
  quest: number
}

/** One card position in a chapter's layout (the shapes of 7 Wonders Duel's Ages). */
export interface Slot {
  cardId: string
  row: number
  x: number
  faceUp: boolean
  taken: boolean
  coveredBy: number[]
}

/** Something a move still has to do, in order. The first one that needs the player's choice waits for it. */
export type Step =
  | { kind: 'coins'; by: string; n: number; why?: 'card' | 'bonus' | 'landmark' }
  | { kind: 'quest'; by: string; n: number }
  | { kind: 'units'; by: string; n: number; regions: Region[] }
  | { kind: 'fortress'; by: string; region: Region }
  | { kind: 'move'; by: string }
  | { kind: 'loseCoin'; by: string }
  | { kind: 'removeUnit'; by: string }
  | { kind: 'removeFortress'; by: string }
  | { kind: 'again'; by: string }
  | { kind: 'tokens'; by: string; options: TokenPower[] }
  | { kind: 'raceTokens'; by: string }
  | { kind: 'discardGrey'; by: string }
  | { kind: 'fromDiscard'; by: string }
  | { kind: 'entsAction'; by: string; left: number }

export type Choice =
  | { region: Region }
  | { from: Region; to: Region }
  | { token: TokenPower }
  | { race: Race }
  | { cardId: string }
  | { action: Maneuver }
  | { skip: true }

/** What happened, in order, so both phones play the same beats (spec H, M1–M16). `n` counts up through the game. */
export type LotrEvent = { n: number } & (
  | { kind: 'take'; by: string; slot: number; cardId: string; what: 'play' | 'discard'; paid: number }
  | { kind: 'reveal'; slots: number[] }
  | { kind: 'coins'; by: string; amount: number; why: 'discard' | 'card' | 'bonus' | 'landmark' | 'chain' }
  | { kind: 'loseCoin'; by: string; victim: string }
  | { kind: 'quest'; by: string; from: number; to: number }
  | { kind: 'bonus'; by: string; at: number; bonus: 'coin' | 'unit' | 'again' | 'removeFortress' }
  | { kind: 'units'; by: string; region: Region; amount: number; fought: number }
  | { kind: 'move'; by: string; from: Region; to: Region; fought: number }
  | { kind: 'removeUnit'; by: string; region: Region }
  | { kind: 'removeFortress'; by: string; region: Region }
  | { kind: 'landmark'; by: string; id: string; paid: number }
  | { kind: 'fortress'; by: string; region: Region }
  | { kind: 'keep'; by: string; token: TokenPower; options: TokenPower[] }
  | { kind: 'discardGrey'; by: string; cardId: string }
  | { kind: 'fromDiscard'; by: string; cardId: string }
  | { kind: 'lit'; by: string; key: string; on: boolean }
  | { kind: 'again'; by: string }
  | { kind: 'chapter'; chapter: Chapter }
)

export interface LotrState {
  gameType: 'lotr'
  roomCode: string
  phase: 'lobby' | 'playing' | 'ended'
  hostId: string
  createdAt: number
  players: Record<string, LotrPlayer>
  /** who plays the Fellowship: decided at random (default) or the host's pick */
  hostSide: 'random' | Side
  seatOrder: string[]
  turn: string
  chapter: Chapter
  layout: Slot[]
  /** face down; the 3 cards set aside each chapter go here too */
  discard: string[]
  /** face up, at most 3 */
  landmarksOpen: string[]
  landmarkStack: string[]
  /** Alliance token stacks, top first */
  tokenStacks: Record<Race, TokenPower[]>
  /** units and fortresses on the board, per player id */
  units: Record<Region, Record<string, number>>
  fortresses: Record<Region, string[]>
  steps: Step[]
  /** the last moves' events (the most recent 60), and the count so far */
  events: LotrEvent[]
  seq: number
  /** the mover keeps the turn when the steps are done */
  again?: true
  winner?: { id: string | null; by: 'quest' | 'races' | 'conquest' | 'regions' }
  /** the last thing that happened, for the caption and the replay */
  last?: { by: string; what: 'play' | 'discard' | 'landmark'; cardId?: string; landmarkId?: string; coins?: number }
}
