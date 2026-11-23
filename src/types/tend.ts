// Tend: one player's marked-up sheets (farm and cargo). Lives at games/{room}/players/{id}/sheet; only that player's
// phone writes it. Everything is strings, numbers and maps so Firebase keeps it intact (it drops empty arrays and
// objects: normalizeSheet() in utils/tend/tendSheet.ts rebuilds them).

export interface TendDie {
  k: string // TendDieKind
  v: number // index into the die's faces
}

/** The task a player is performing now (one at a time): where it came from and how many actions are left. */
export interface TendWork {
  task: string // TendTask
  from: 'c0' | 'c1' | 'free'
  left: number
  /** An energy bar use has been spent on this task (only one per task). */
  energy: number
  /** Fishing: the location, centre square and caught squares of this task's roll (tendFishing.ts); absent until rolled. */
  fish?: string
}

export interface TendSheet {
  /** Cost areas: area id -> one '0'/'1' per slot, the lines laid end to end. A '1' is crossed out. */
  marks: Record<string, string>
  /** Farm area, FARM_ROWS strings of FARM_COLS: '.' empty, '~' tilled soil, '=' fence. Off-board squares stay '.'. */
  farm: string[]
  /** Crop and animal dice by the top-left square they cover, 'row_col'. */
  dice: Record<string, TendDie>
  /** Trellises by the top-left square of the 2x2 they sit on, 'row_col'. */
  trellis: Record<string, 1>
  chop: number // chop track levels reached (0-10)
  mine: number
  /** Neighbor reward tracks, 8 chars of '0'/'1' each. */
  left: string
  right: string
  /** Energy bar uses spent, one digit (0-2) per bar. */
  energy: string
  /** Cargo manifest, MANIFEST_ROWS strings of MANIFEST_COLS: '.' empty, else a family letter (see FAMILY_CODE). */
  manifest: string[]
  /** One '0'/'1' per manifest row: the free row task has been claimed. */
  rowsPaid: string
  /** Goods placed in the manifest, keyed by their first square 'row_col' (row-major): 'itemId|r,c;r,c;...'. */
  goods: Record<string, string>
  /** Scratch-off card: the layout seed and which squares are revealed (56 chars of '0'/'1', row by row, each). */
  scratch: { seed: number; woods: string; mines: string }
  /** Fishing locations unlocked from the scratch-off card ('lake', 'grotto'); the river comes from the bridge. */
  locations: Record<string, 1>
  /** Single-use medals doubled by the Seasoned Explorer: id of the badge area, or '' */
  doubled: string
}

// ---------------------------------------------------------------- the room

export interface TendPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  sheet: TendSheet
  /** The two task cards chosen this round (ids). */
  picks: string[]
  /** The last round this player finished the task phase (0 before the first). */
  doneRound: number
  /** Points taken at each season's scoring (seasons 1-3). */
  seasonPoints: number[]
  /** Neighbor cards held beside the two tracks: ids, left track first; '' for an empty place. */
  hand: string[]
  /** Cards given away, [to the left neighbor, to the right neighbor]: 'cardId@round', '' for none. The receiver redeems it. */
  gifted: string[]
  /** The last gift redeemed from [the left neighbor, the right neighbor] (the same 'cardId@round' strings). */
  taken: string[]
  /** Two neighbor cards drawn and waiting for this player to keep one (empty when none). */
  offer: string[]
  /** The last round this player finished the neighbor phase (0 before the first). */
  nbRound: number
  /** Goods in hand: item ids, 'coin', 'wild', 'geode'. Spent at once on the sheets; whatever is left when the round is finished is lost. */
  tray: string[]
  /** The task being performed, or null. */
  work: TendWork | null
  /** Which halves of the two chosen cards are claimed: 4 chars, [card 0 top, card 0 bottom, card 1 top, card 1 bottom]. */
  cards: string
  /** Free tasks waiting to be done ('tend' | 'fish' | 'mine' | 'chop' | 'any'). */
  free: string[]
}

export interface TendState {
  gameType: 'tend'
  roomCode: string
  phase: 'lobby' | 'playing' | 'ended'
  hostId: string
  createdAt: number
  players: Record<string, TendPlayer>
  seatOrder: string[]
  settings: { advanced: boolean }
  /** The shared table, written by the host; absent in the lobby. */
  table?: import('../utils/tend/tendRound').TendGame
}
