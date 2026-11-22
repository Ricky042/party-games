// Ordering one game's leaderboard. Pure. Everyone with a rated game is on the board data; the view lists a player once
// they have played enough games of it, and marks the early ratings as provisional.
import type { Tally } from './tally'

/** Rated games before a player is listed. */
export const LISTED_AFTER = 5
/** Rated games before the rating stops being marked provisional. */
export const SETTLED_AFTER = 10

/** `boards/<game>/<uid>`. */
export interface BoardEntry extends Tally {
  uid: string
  name: string
}

export interface RankedEntry extends BoardEntry {
  /** 1 is top; players level on rating and games share a place */
  place: number
  provisional: boolean
}

/** What a player's own rating line says about where they stand: early under 10 rated games, listed from 5. */
export function ratingStatus(g: number): string {
  if (g < LISTED_AFTER) {
    const to = LISTED_AFTER - g
    return `Early rating, ${to} to be listed`
  }
  return g < SETTLED_AFTER ? 'Early rating, listed' : 'Listed'
}

export const isListed = (e: Pick<Tally, 'g'>): boolean => e.g >= LISTED_AFTER
export const isProvisional = (e: Pick<Tally, 'g'>): boolean => e.g < SETTLED_AFTER

/** Listed players by rating, then more games, then the more recent, then name. Optionally only the `only` uids. */
export function rankBoard(entries: BoardEntry[], only?: ReadonlySet<string>): RankedEntry[] {
  const list = entries
    .filter(e => isListed(e) && (!only || only.has(e.uid)))
    .sort((a, b) => b.rating - a.rating || b.g - a.g || b.last - a.last || a.name.localeCompare(b.name) || (a.uid < b.uid ? -1 : 1))
  let place = 0
  return list.map((e, i) => {
    const prev = list[i - 1]
    if (!prev || prev.rating !== e.rating || prev.g !== e.g) place = i + 1
    return { ...e, place, provisional: isProvisional(e) }
  })
}
