// Where the crowd rail goes (decision 639): a column of chips on the right edge, in the band between the seat strip and the
// bottom bar, centred in it. Pure numbers in, numbers out, so it can be tested at the three phone sizes.
import type { CrowdEmote } from '../../hooks/talkStore'

export const CHIP_W = 52
export const CHIP_H = 58
export const CHIP_GAP = 8
/** the rail's gap from the strip, the bar, and the right edge */
export const PAD = 10
export const EDGE = 6
/** how long a chip stays, and how long a repeat of the same emote still merges into it ("x3") */
export const CHIP_MS = 2400
/** short phones (375 × 667) get two slots, the rest three */
export const SHORT_H = 700

export interface RailView {
  /** the window's height */
  h: number
  /** the bottom of the seat strip (or the top bar's bottom, when a game has no strip) */
  stripBottom: number
  /** the top of the bottom bar (or the safe area's top edge, when a game has none) */
  barTop: number
}
export interface RailPlace { slots: number; top: number; right: number; width: number; chipH: number; gap: number }

/** How many chips fit between the strip and the bar (at most 3; at most 2 on a short phone), and where the stack of them starts. */
export function railPlace(v: RailView): RailPlace {
  const avail = v.barTop - v.stripBottom - PAD * 2
  const fit = Math.floor((avail + CHIP_GAP) / (CHIP_H + CHIP_GAP))
  const slots = Math.max(0, Math.min(v.h < SHORT_H ? 2 : 3, fit))
  const full = slots * CHIP_H + Math.max(0, slots - 1) * CHIP_GAP
  return { slots, top: Math.round(v.stripBottom + PAD + (avail - full) / 2), right: EDGE, width: CHIP_W, chipH: CHIP_H, gap: CHIP_GAP }
}

export interface Chip { id: number; e: CrowdEmote; n: number; /** when it last arrived (ms) */ at: number; /** goes up on each merge, to restart the fade */ touch: number }

/** A new emote joins the stack: the same emote still up merges into its chip ("x3"), otherwise a new chip at the bottom.
 *  Chips past their time are dropped, and only the newest `slots` stay. */
export function pushChip(chips: Chip[], e: CrowdEmote, now: number, slots: number, nextId: number): Chip[] {
  const live = chips.filter(c => now - c.at < CHIP_MS)
  const same = live.find(c => c.e === e)
  const out = same ? live.map(c => (c === same ? { ...c, n: c.n + 1, at: now, touch: c.touch + 1 } : c)) : [...live, { id: nextId, e, n: 1, at: now, touch: 0 }]
  return slots > 0 ? out.slice(-slots) : []
}
