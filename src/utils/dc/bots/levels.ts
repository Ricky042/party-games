// How well a bot plays: a seat's level, in the order the lobby's chip cycles through them.
import type { DcPlayer } from '../../../types/dc'

export type BotLevel = NonNullable<DcPlayer['bot']>
export const BOT_LEVELS: BotLevel[] = ['easy', 'medium', 'hard', 'expert', 'master']
/** The levels a room's lobby offers: Master is War of Light's own (the simulator league's best, 2026-11-24). */
export const levelsFor = (wol: boolean): BotLevel[] => (wol ? BOT_LEVELS : BOT_LEVELS.filter(l => l !== 'master'))
