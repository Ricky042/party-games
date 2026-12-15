// How well a bot plays: a seat's level, in the order the lobby's chip cycles through them.
import type { DcPlayer } from '../../../types/dc'
import type { BotSet } from './types'

export type BotLevel = NonNullable<DcPlayer['bot']>
export const BOT_LEVELS: BotLevel[] = ['easy', 'medium', 'hard', 'expert', 'master']
/** The sets that have a self-play net for Champion: War of Light (#483) and the base set (2026-12-03: the user wanted its
 *  Champion to be a net, run bppo1). */
export const CHAMPION_SETS: readonly BotSet[] = ['wol', 'base']
/** The levels a room's lobby offers. Master is the search bot's league-tuned best and Champion the self-play net: War of
 *  Light has both; the base set has Master (2026-12-02); the other sets stop at Expert. */
export function levelsFor(set: BotSet, ages = false, balanced = false): BotLevel[] {
  // War of Light Balanced (2026-12-09): the bots were trained on the original cards, so only the two that don't lean on them,
  // and its own Champion net (Emerald Dawn, run ppo7b, decision 655; the user: skip Hard, Expert and Master for it)
  if (set === 'wol' && balanced) return ['easy', 'medium', 'champion']
  // Lantern Ages: the net was trained on the five-card Line-Up, so Champion stops at Master
  if (set === 'wol' && ages) return [...BOT_LEVELS]
  if (set === 'wol') return [...BOT_LEVELS, ...(CHAMPION_SETS.includes('wol') ? ['champion' as const] : [])]
  if (set === 'base') return [...BOT_LEVELS, ...(CHAMPION_SETS.includes('base') ? ['champion' as const] : [])]
  return BOT_LEVELS.filter(l => l !== 'master')
}
/** The level a seat shows in this lobby: one the set doesn't offer reads, and plays, as the set's best below it (Champion
 *  as Master where there is a Master, else Expert). The seat keeps its own, so switching the set back brings it back. */
export function levelIn(level: BotLevel, set: BotSet, ages = false, balanced = false): BotLevel {
  const levels = levelsFor(set, ages, balanced)
  if (levels.includes(level)) return level
  if (balanced && set === 'wol') return 'medium'
  return level === 'champion' && levels.includes('master') ? 'master' : 'expert'
}
/** A room's set as the bots name it, from what the lobby holds (drive.ts' botSetOf, without the bots). */
export function lobbySetOf(gs: { wol?: unknown; set?: string; bn?: unknown; wlPool?: unknown }): BotSet {
  if (gs.wol && gs.wlPool === 'saltroad') return 'saltroad'
  if (gs.wol) return 'wol'
  if (gs.set === 'jld') return 'jld'
  return gs.bn ? 'bn' : 'base'
}
