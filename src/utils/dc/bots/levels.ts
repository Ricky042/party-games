// How well a bot plays: a seat's level, in the order the lobby's chip cycles through them.
import type { DcPlayer } from '../../../types/dc'
import type { BotSet } from './types'

export type BotLevel = NonNullable<DcPlayer['bot']>
export const BOT_LEVELS: BotLevel[] = ['easy', 'medium', 'hard', 'expert', 'master']
/** The sets that have a self-play net for Champion (War of Light, #483). The base set's Champion is to be a net too (the
 *  user, 2026-12-02), and joins this list when its weights ship; until then a base lobby stops at Master. */
export const CHAMPION_SETS: readonly BotSet[] = ['wol']
/** The levels a room's lobby offers. Master is the search bot's league-tuned best and Champion the self-play net: War of
 *  Light has both; the base set has Master (2026-12-02); the other sets stop at Expert. */
export function levelsFor(set: BotSet): BotLevel[] {
  if (set === 'wol') return [...BOT_LEVELS, ...(CHAMPION_SETS.includes('wol') ? ['champion' as const] : [])]
  if (set === 'base') return [...BOT_LEVELS, ...(CHAMPION_SETS.includes('base') ? ['champion' as const] : [])]
  return BOT_LEVELS.filter(l => l !== 'master')
}
/** The level a seat shows in this lobby: one the set doesn't offer reads, and plays, as the set's best below it (Champion
 *  as Master where there is a Master, else Expert). The seat keeps its own, so switching the set back brings it back. */
export function levelIn(level: BotLevel, set: BotSet): BotLevel {
  const levels = levelsFor(set)
  if (levels.includes(level)) return level
  return level === 'champion' && levels.includes('master') ? 'master' : 'expert'
}
/** A room's set as the bots name it, from what the lobby holds (drive.ts' botSetOf, without the bots). */
export function lobbySetOf(gs: { wol?: unknown; set?: string; bn?: unknown }): BotSet {
  if (gs.wol) return 'wol'
  if (gs.set === 'jld') return 'jld'
  return gs.bn ? 'bn' : 'base'
}
