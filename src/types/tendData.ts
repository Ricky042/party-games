// Tend: printed content (cards, boards, tables). Transcribed from the user's physical copy.
// State lives in src/types/tend.ts; nothing here is written to Firebase.

export type TendTask = 'tend' | 'fish' | 'mine' | 'chop'

/** The five goods families on the Corporate Commissary. 'badge' goods are the purple medals. */
export type TendFamily = 'farm' | 'mining' | 'fish' | 'social' | 'badge'

/** Rows of the Corporate Commissary; one item id = one printed icon. */
export interface TendItem {
  id: string // kebab-case, from what the icon is (e.g. 'wood', 'exo-wood', 'pumpkin'); keep stable
  name: string // plain-English name of the icon, best guess
  family: TendFamily | 'wood' // wood and exo-wood have a coin value but no manifest shape
  coins: number // value when sold (0 where the board shows a dash)
  shape: number[][] | null // polyomino, rows of 0/1; null where the board shows a dash
  note?: string
}

/** A reward or cost made of goods, coins and extras. All counts are per card/box. */
export interface TendGain {
  items?: string[] // TendItem ids, each gained once (repeat an id for two)
  anyOf?: string[][] // 'A OR B': choose one set
  coins?: number
  task?: TendTask | 'any' // execute a free task (any = 'execute any 1 of the 4 main tasks')
  /** Choose exactly one of these gains ('execute the trowel task OR gain the fire creature'). */
  options?: TendGain[]
  /** Cross out one good in your projects: any project, the generalist badge, or the fishing/farming badges. */
  cross?: 'projects' | 'generalist' | 'fishing-farming'
  other?: string // anything else, in words (flag it for review)
}

/** Condition on the bottom half of a conditional task card. */
export type TendCondition =
  | { kind: 'chopLevels' | 'mineLevels'; atLeast: number }
  | { kind: 'animals'; atLeast: number }
  | { kind: 'trellises'; atLeast: number }
  | { kind: 'cargoColumns'; atLeast: number } // completed columns in the manifest
  | { kind: 'cargoBoxes'; atLeast: number } // boxes covered in the manifest
  | { kind: 'neighborRewards'; atLeast: number } // neighbor reward boxes completed
  | { kind: 'energyBars'; atLeast: number }
  | { kind: 'rodUpgrade' } // either fishing rod upgrade unlocked
  | { kind: 'other'; text: string } // printed text we did not model: keep verbatim

export interface TendTaskCard {
  id: string // 'starter-tending-1', 's1-farm-fisher'
  name: string
  deck: 'starter' | 's1' | 's2' | 's3'
  advanced: boolean // printed ADVANCED: left out of a first game
  top: Array<TendTask | { gain: TendGain }> // joined by OR; a lone entry is a basic card
  condition?: TendCondition // absent on basic cards
  bottom?: TendGain // reward when the condition is met
  topNote?: string // anything printed on the top half that the fields above can't say
  copies: number // how many printed (starters repeat)
  confidence: 'sure' | 'check' // 'check' = a human should compare with the card
}

export interface TendObjectiveCard {
  id: string
  name: string
  season: 1 | 2 | 3
  text: string // printed rule, verbatim as far as readable
  points: string // the scoring in words ('Gain 4 points for each energy bar collected')
  confidence: 'sure' | 'check'
}

export interface TendNeighborCard {
  id: string
  items: string[] // TendItem ids on the card; two ids = 'OR'
  bonus: 1 | 2 // the printed NEIGHBOR BONUS
  copies: number
  confidence: 'sure' | 'check'
}

export interface TendFishCard {
  id: 'pond' | 'lake' | 'river' | 'grotto' | 'geode'
  name: string
  unlock: string // how it is unlocked, verbatim
  /** 5 rows (black die 1..5) by 5 columns (white die 1..5); each cell is a TendItem id, or null if empty. */
  grid: Array<Array<string | null>>
  confidence: 'sure' | 'check'
}

// ---- Sheets: farm sheet and cargo sheet (printed layout, costs, tracks) ----

/** What completing a line of a cost area gives. */
export interface TendLineReward {
  unlock?: string // 'trellis', 'animal-s', 'tools-tend', 'rod-1', 'lure-a', 'river', 'energy-1' ...
  goods?: string[] // item ids gained now (and used at once)
  coins?: number
  tasks?: TendTask[] | 'any' // a free task: the listed ones are alternatives, 'any' = any of the four
  medal?: string // badge-family item id (a medal), gained now
  wild?: boolean // one good of the player's choice, for a badge slot (Buyback Program)
  doubleBadge?: boolean // Seasoned Explorer
}

/**
 * A printed block of boxes. Each line is a set of slots; a slot is 'coin' or an item id, crossed out by spending
 * that good. A line that is fully crossed out gives its reward once. 'exclusive' areas allow only one line.
 */
export interface TendCostArea {
  id: string
  title: string
  sheet: 'farm' | 'cargo'
  exclusive?: boolean
  badge?: { points: number; group: 'woods' | 'mines' | 'fishing' | 'plants' | 'animals' | 'generalist'; advanced: boolean }
  lines: Array<{ slots: string[]; reward: TendLineReward }>
  confidence: 'sure' | 'check'
}

export type TendDieKind = 'crop-s' | 'crop-m' | 'crop-l' | 'crop-t' | 'animal-s' | 'animal-m' | 'animal-l'

export interface TendDieFace {
  label: '1' | '2' | '3' | 'X' | 'R' // X = harvest and return to supply, R = harvest and reset to 1
  yields: boolean // a white symbol: ticking up to it gives the good
}

export interface TendDieDef {
  kind: TendDieKind
  size: 2 | 3 | 4 // tilled or fenced squares needed: size x size
  good: string // item id gained at each white face
  faces: TendDieFace[]
  animal: boolean
}
