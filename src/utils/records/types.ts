// The game record kept per player at `history/<uid>/<gameId>`, and the profile at `profiles/<uid>` (docs/phase1-plan.md,
// database.rules.json). Types only: build.ts makes a record, adapters.ts reads each game's state.
import type { GameKey } from '../../hooks/gameDefs'

export type RecordResult = 'win' | 'loss' | 'draw' | 'none'

/** One seat at the table as it ended. The rules allow exactly these keys (name ≤ 20, role/side ≤ 32). */
export interface SeatResult {
  name: string
  won: boolean
  score?: number
  role?: string
  side?: string
  uid?: string
  bot?: true
}

/** One finished game from one player's side. `me` is their seat id, always a key of `players`. */
export interface GameRecordV1 {
  v: 1
  game: GameKey
  /** Clocktower's script, DC's set, What On Earth's mode … */
  variant?: string
  at: number
  /** the room code */
  room: string
  /** seats at the table, 1-20 */
  n: number
  me: string
  result: RecordResult
  /** how it was won: Duel's 'science', Spyfall's 'timeExpired' … */
  by?: string
  score?: number
  rank?: number
  role?: string
  side?: string
  /** the game's length in its own unit: Clocktower's days, Harmonies' rounds, DC's turns */
  len?: number
  /** moved from the old device-id stats */
  src?: 'legacy'
  players: Record<string, SeatResult>
}

/** What buildRecord needs to know about one game's state. */
export interface ResultAdapter<S> {
  /** the game has ended (or, for Spyfall, the round has) */
  isOver: (st: S) => boolean
  /** every seat's result, or null when it can't be read */
  seats: (st: S) => Record<string, SeatResult> | null
  /** the game was drawn. Default: more than one seat and every seat won. */
  draw?: (st: S) => boolean
  /** the game has no winner in its state (Two Rooms): the result is 'none' */
  noResult?: boolean
  /** rank the seats by score (score games where a lower seat finished below the winners) */
  ranked?: (st: S) => boolean
  variant?: (st: S) => string | undefined
  by?: (st: S) => string | undefined
  len?: (st: S) => number | undefined
}

/** `profiles/<uid>` */
export interface Profile {
  v: 1
  name: string
  createdAt: number
  updatedAt?: number
  /** reserved */
  token?: string
  settings?: { mute?: boolean; haptics?: boolean }
  legacy?: { deviceId: string }
  migrated?: { stats?: number }
}
