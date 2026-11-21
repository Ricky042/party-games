// 7 Wonders Duel: which animation beats of the table make a sound and when, from the table's own numbers (the settle's
// flips, rises, re-flow and coin bump; the Age's deal). Pure, so it is tested; DuelGameScreen plays the results from the
// same effects that start the animations.
import type { TimedCue } from '../audio/derive/duelShow'

/** Each tile of a group sounds this long after the last one. */
export const BEAT_STAGGER_MS = 60

export interface SettleInfo {
  /** the slot taken, and the front row before the move and after it (slot numbers, in drawn order) */
  slot: number
  openBefore: number[]
  openNow: number[]
  flipped: number[]
  risen: number[]
  coins: { you: boolean; them: boolean }
}

/** Whether the cards that stay in the front row slide to new places. */
export function rowReflows(s: Pick<SettleInfo, 'slot' | 'openBefore' | 'openNow'>): boolean {
  const stay = s.openBefore.filter(i => i !== s.slot && s.openNow.includes(i))
  if (!stay.length) return false
  if (s.openNow.length !== s.openBefore.length) return true
  return stay.some(i => s.openBefore.indexOf(i) !== s.openNow.indexOf(i))
}

/** The cues at the start of a take's settle, ms after it begins: a flip per turned tile, a rise per card new in the row, one re-flow, the coin bump. */
export function settleCues(s: SettleInfo): TimedCue[] {
  const out: TimedCue[] = []
  s.flipped.forEach((_, k) => out.push({ at: k * BEAT_STAGGER_MS, cue: 'flip' }))
  s.risen.forEach((_, k) => out.push({ at: k * BEAT_STAGGER_MS, cue: 'rise' }))
  if (rowReflows(s)) out.push({ at: 0, cue: 'reflow' })
  if (s.coins.you || s.coins.them) out.push({ at: 0, cue: 'coinBump' })
  return out.sort((a, b) => a.at - b.at)
}

/** The Age's deal, ms after its light starts: `ageStart` at once, a `dealTile` per tile as each leaves the deck, one `dealRow` as the front row's cards go out. */
export function dealCues(o: { tiles: number; base: number; tileMs: number }): TimedCue[] {
  const out: TimedCue[] = [{ at: 0, cue: 'ageStart' }]
  for (let k = 0; k < o.tiles; k++) out.push({ at: o.base + k * o.tileMs, cue: 'dealTile' })
  out.push({ at: o.base + o.tiles * o.tileMs + 120, cue: 'dealRow' })
  return out
}
