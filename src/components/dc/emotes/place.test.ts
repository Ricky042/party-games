import { describe, expect, it } from 'vitest'
import { emoteSize, placeBubble, placeEmote, replaceEmotes } from './place'

describe('DC table talk: where emotes and bubbles go', () => {
  it('sizes an emote at 75% of min(40% of the width, 20% of the height), 80% of that from three at once', () => {
    expect(emoteSize(390, 844, 1)).toBe(117)
    expect(emoteSize(430, 932, 1)).toBe(129)
    expect(emoteSize(375, 667, 1)).toBe(100)
    expect(emoteSize(390, 844, 3)).toBe(94)
  })
  it('hangs an emote 16 under the strip, under its seat, kept 12 from the edges, its tail on the seat', () => {
    const e = placeEmote('p4', { cx: 370, cy: 70, r: 15 }, 156, [], 390, 88)
    expect(e.top).toBe(104)
    expect(e.left + 156).toBe(390 - 12)
    expect(e.left + e.tail).toBe(370)
  })
  it('slides a second emote along row 1 when it fits, else drops it to row 2', () => {
    const a = placeEmote('p1', { cx: 100, cy: 70, r: 15 }, 125, [], 390, 88)
    const b = placeEmote('p2', { cx: 200, cy: 70, r: 15 }, 125, [a], 390, 88)
    expect(b.row).toBe(0)
    expect(b.left).toBeGreaterThanOrEqual(a.left + a.size + 2)
    const c = placeEmote('p3', { cx: 125, cy: 70, r: 15 }, 125, [a, b], 390, 88)
    expect(c.row).toBe(1)
    expect(c.top).toBe(88 + 16 + Math.round(125 * 0.9))
  })
  it('hangs a bubble 14 under its own seat’s emote, and steps one from another seat under an emote it would overlap', () => {
    const e = placeEmote('p1', { cx: 100, cy: 70, r: 15 }, 156, [], 390, 88)
    expect(placeBubble('p1', { cx: 100, cy: 70, r: 15 }, 120, [e], 390, 88).top).toBe(e.top + 156 + 14)
    expect(placeBubble('p2', { cx: 140, cy: 70, r: 15 }, 120, [e], 390, 88).top).toBe(e.top + 156 + 14)
    expect(placeBubble('p3', { cx: 330, cy: 70, r: 15 }, 100, [e], 390, 88).top).toBe(104)
  })
  it('moves an emote pushed to row 2 back to the top once the one above it has gone', () => {
    const seat = { cx: 150, cy: 70, r: 15 }
    const a = placeEmote('p1', seat, 125, [], 390, 88)
    const b = placeEmote('p1', seat, 125, [a], 390, 88)
    expect(b.row).toBe(1)
    const [again] = replaceEmotes([{ from: 'p1', seat, size: 125, h: 125 }], 390, 88)
    expect(again.row).toBe(0)
    expect(again.top).toBe(104)
  })
})
