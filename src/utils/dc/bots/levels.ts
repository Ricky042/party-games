// How well a bot plays: a seat's level, in the order the lobby's chip cycles through them.
import type { DcPlayer } from '../../../types/dc'

export type BotLevel = NonNullable<DcPlayer['bot']>
export const BOT_LEVELS: BotLevel[] = ['easy', 'medium', 'hard', 'expert', 'master']
/** The levels a room's lobby offers. Master (the simulator league's best, 2026-11-24) and Champion (the self-play net,
 *  #483) are War of Light's own. */
export const levelsFor = (wol: boolean): BotLevel[] => (wol ? [...BOT_LEVELS, 'champion'] : BOT_LEVELS.filter(l => l !== 'master'))
/** The level a seat shows in this lobby: one the set doesn't offer (War of Light turned off since) reads, and plays, as
 *  Expert. The seat keeps its own, so turning the set back on brings it back. */
export const levelIn = (level: BotLevel, wol: boolean): BotLevel => (levelsFor(wol).includes(level) ? level : 'expert')
