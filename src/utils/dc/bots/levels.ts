// How well a bot plays: a seat's level, in the order the lobby's chip cycles through them.
import type { DcPlayer } from '../../../types/dc'

export type BotLevel = NonNullable<DcPlayer['bot']>
export const BOT_LEVELS: BotLevel[] = ['easy', 'medium', 'hard', 'expert']
