// The Helper: tips and pointers in a real game (first game), and "what's new" for players who've played before.
// Not Learn to play (src/tutorial): that is a scripted table that blocks wrong moves; the Helper never blocks a tap
// and never writes to the room. See docs/helper.md.
import type { Aim } from '../tutorial/types'

export type HelperGame = 'tend' | 'dc' | 'wol' | 'saltroad'

/** What the screen tells the Helper about the moment: the game's phase, whose turn, and named situations. */
export interface HelperCtx {
  phase: string
  myTurn: boolean
  flags: Record<string, boolean | number | string>
}

export interface HelperTip {
  id: string
  title: string
  /** two short lines at most on a 375 x 667 phone */
  text: string
  /** pure: does this tip fit the moment */
  when: (c: HelperCtx) => boolean
  /** selectors to ring, first one on screen wins */
  aim?: Aim[]
  /** the content version that added it: shown even to a player who skipped the tutorial */
  since?: number
}

export interface WhatsNewItem {
  version: number
  title: string
  text: string
  /** the tip "Show me" queues */
  tipId?: string
}

export interface HelperContent {
  game: HelperGame
  title: string
  /** bump with every change a player would notice, and add a news item */
  version: number
  /** the version a phone is taken to have when its player says they have played before (the offer's "I've played"): a game nobody has played since an update sets it below `version` so the news shows. */
  baseline?: number
  /** in priority order */
  tips: HelperTip[]
  news: WhatsNewItem[]
}

export interface HelperSaved {
  /** the answer to the first-game offer */
  offer?: 'on' | 'off'
  seen: string[]
  /** the content version last seen */
  version: number
  /** rooms played on this phone */
  plays: number
  /** tips queued by a news card's "Show me" */
  queued?: string[]
}
