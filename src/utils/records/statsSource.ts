// Where Clocktower's Stats screen gets its numbers (docs/phase1-plan.md): the player's own history when it holds any
// Clocktower games, otherwise the old device-id stats. Pure. Once the history rules are deployed and the migration has
// run, the fallback (and WinScreen's old writes) can go.
import { summarize } from '../stats'
import type { StatsSummary } from '../stats'
import { myDevices, toLegacyGames } from './legacy'
import type { GameRecordV1 } from './types'

/** The summary of the history's Clocktower games (only once the migration of the old stats is stamped), with `me` as this player's key; null when it has none (or couldn't be
 *  read), and the screen falls back to the old stats. */
export function historySummary(records: Record<string, GameRecordV1> | null | undefined, me: string, migrated: boolean): StatsSummary | null {
  // until the old stats have been moved over, one new record would hide every older game: keep showing the old stats
  if (!migrated) return null
  const games = toLegacyGames(records ?? {})
  if (Object.keys(games).length === 0) return null
  return summarize(games, myDevices(records ?? {}, me))
}
