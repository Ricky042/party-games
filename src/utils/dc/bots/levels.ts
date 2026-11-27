// How well a bot plays: a seat's level, in the order the lobby's chip cycles through them.
import type { DcPlayer } from '../../../types/dc'

export type BotLevel = NonNullable<DcPlayer['bot']>
export const BOT_LEVELS: BotLevel[] = ['easy', 'medium', 'hard', 'expert', 'master']
/** The levels a room's lobby offers: Master is War of Light's own (the simulator league's best, 2026-11-24). `lan` (the
 *  dev server only, decision 480) adds Champion, the newest self-play net, for War of Light. */
export const levelsFor = (wol: boolean, lan = false): BotLevel[] => {
  if (!wol) return BOT_LEVELS.filter(l => l !== 'master')
  return lan ? [...BOT_LEVELS, 'champion'] : BOT_LEVELS
}
