// Where the crowd's emotes go (decision 639, then the user's call: "random positions on both sides, each time a little
// different"): each one pops up at the left or right edge, at a random height in the band between the seat strip and the
// bottom bar, a little in from the edge and a little tilted, clear of the others on its side when it can be. Pure numbers
// in, numbers out (the dice passed in), so it can be tested at the three phone sizes.
import type { CrowdEmote } from '../../hooks/talkStore'

/** a sticker and its word */
export const BURST_W = 78
export const BURST_H = 86
/** the band's gap from the strip and the bar; the least gap from the screen's edge, and how much further in it may sit */
export const PAD = 10
export const EDGE = 4
export const JITTER = 14
/** the most tilt either way, in degrees */
export const TILT = 12
/** how long one stays, and how long a repeat of the same emote still merges into it ("x3") */
export const CHIP_MS = 2400
/** short phones (375 × 667) hold two a side, the rest three */
export const SHORT_H = 700

export interface RailView {
  /** the window's height */
  h: number
  /** the bottom of the seat strip (or the top bar's bottom, when a game has no strip) */
  stripBottom: number
  /** the top of the bottom bar (or the safe area's top edge, when a game has none) */
  barTop: number
}
export type Side = 'left' | 'right'
export interface Burst {
  id: number; e: CrowdEmote; n: number
  /** when it last arrived (ms) */
  at: number
  /** goes up on each merge, to restart its time with a bump */
  touch: number
  side: Side
  /** from its own edge, and from the top of the window */
  x: number; y: number
  tilt: number
}

export const perSide = (h: number) => (h < SHORT_H ? 2 : 3)

/** The band a burst's top may sit in; null when not even one fits. */
export function band(v: RailView): { top: number; bottom: number } | null {
  const top = v.stripBottom + PAD, bottom = v.barTop - PAD - BURST_H
  return bottom >= top ? { top: Math.round(top), bottom: Math.round(bottom) } : null
}

/** A new emote among those up: the same emote still up merges into it ("x3"); otherwise it goes to the side with fewer
 *  (either, at even), at a random height clear of that side's others if one of a few tries is, else the clearest; the
 *  oldest on a full side makes room. Those past their time are dropped. */
export function pushBurst(list: Burst[], e: CrowdEmote, now: number, v: RailView, nextId: number, rand: () => number = Math.random): Burst[] {
  const live = list.filter(b => now - b.at < CHIP_MS)
  const same = live.find(b => b.e === e)
  if (same) return live.map(b => (b === same ? { ...b, n: b.n + 1, at: now, touch: b.touch + 1 } : b))
  const room = band(v)
  if (!room) return []
  const count = (s: Side) => live.filter(b => b.side === s).length
  const l = count('left'), r = count('right')
  const side: Side = l < r ? 'left' : r < l ? 'right' : rand() < 0.5 ? 'left' : 'right'
  let keep = live
  const mine = live.filter(b => b.side === side)
  if (mine.length >= perSide(v.h)) keep = live.filter(b => b !== mine[0])
  const others = keep.filter(b => b.side === side)
  const gap = (y: number) => others.reduce((m, b) => Math.min(m, Math.abs(b.y - y)), Infinity)
  let y = room.top, best = -1
  for (let i = 0; i < 10; i++) {
    const cand = Math.round(room.top + rand() * (room.bottom - room.top))
    const g = gap(cand)
    if (g > best) { best = g; y = cand }
    if (g >= BURST_H * 0.9) break
  }
  const x = Math.round(EDGE + rand() * JITTER)
  const tilt = Math.round((rand() * 2 - 1) * TILT)
  return [...keep, { id: nextId, e, n: 1, at: now, touch: 0, side, x, y, tilt }]
}
