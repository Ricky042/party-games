// A player's standing in one game, recomputed from their verified results in order (no increments, so a replayed report
// can't count twice). Pure. The server (api/board.js) stores a snapshot of the field's ratings on each verified row, so
// this needs nothing but the player's own rows.
import { START_RATING, eloDelta } from './elo'
import type { EloEntry, Res } from './elo'

/** `verified/<uid>/<gameId>`: one game as the server counted it for this player. */
export interface VerifiedRow {
  id: string
  at: number
  res: Res
  /** this player's finish (1 best) and side */
  rank: number
  team?: string
  /** everyone else at the table, with the rating each had going in */
  others: { rating: number; rank: number; team?: string }[]
}

/** `boards/<game>/<uid>` (the name is added when it's written). */
export interface Tally {
  rating: number
  /** rated games played */
  g: number
  w: number
  d: number
  l: number
  /** the current run of wins */
  streak: number
  /** the longest run of wins */
  best: number
  /** when the last game was played */
  last: number
}

export const EMPTY_TALLY: Tally = { rating: START_RATING, g: 0, w: 0, d: 0, l: 0, streak: 0, best: 0, last: 0 }

/** The rows in the order they were played (time, then id, so two phones agree). */
export function inOrder(rows: VerifiedRow[]): VerifiedRow[] {
  return [...rows].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** Plays one more game onto a tally. */
export function applyRow(t: Tally, row: VerifiedRow): Tally {
  const me: EloEntry = { id: 'me', rating: t.rating, games: t.g, rank: row.rank, team: row.team }
  const field: EloEntry[] = row.others.map((o, i) => ({ id: `o${i}`, rating: o.rating, games: 0, rank: o.rank, team: o.team }))
  const delta = eloDelta(me, [me, ...field])
  const streak = row.res === 'w' ? t.streak + 1 : 0
  return {
    rating: t.rating + delta,
    g: t.g + 1,
    w: t.w + (row.res === 'w' ? 1 : 0),
    d: t.d + (row.res === 'd' ? 1 : 0),
    l: t.l + (row.res === 'l' ? 1 : 0),
    streak,
    best: Math.max(t.best, streak),
    last: Math.max(t.last, row.at),
  }
}

/** The tally from all of a player's verified rows. The same id twice counts once. */
export function tally(rows: VerifiedRow[]): Tally {
  const seen = new Set<string>()
  let t = EMPTY_TALLY
  for (const row of inOrder(rows)) {
    if (seen.has(row.id)) continue
    seen.add(row.id)
    t = applyRow(t, row)
  }
  return t
}
