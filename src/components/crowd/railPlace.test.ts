import { describe, expect, it } from 'vitest'
import { CHIP_H, CHIP_MS, PAD, pushChip, railPlace } from './railPlace'
import type { Chip } from './railPlace'

// the band at each phone: a strip about 60 down (DC's, with the safe area), the bar's top where DC puts it (102 tall)
const SIZES = [
  { name: '430 x 932', h: 932, stripBottom: 118, barTop: 932 - 102 },
  { name: '390 x 844', h: 844, stripBottom: 114, barTop: 844 - 102 },
  { name: '375 x 667', h: 667, stripBottom: 80, barTop: 667 - 80 },
]

describe('the crowd rail: where it goes', () => {
  it('has three slots at 430 x 932 and 390 x 844, two at 375 x 667', () => {
    expect(railPlace(SIZES[0]).slots).toBe(3)
    expect(railPlace(SIZES[1]).slots).toBe(3)
    expect(railPlace(SIZES[2]).slots).toBe(2)
  })
  for (const s of SIZES) {
    it(`keeps the stack between the strip and the bar, on the right edge (${s.name})`, () => {
      const p = railPlace(s)
      const bottom = p.top + p.slots * CHIP_H + (p.slots - 1) * p.gap
      expect(p.top).toBeGreaterThanOrEqual(s.stripBottom + PAD)
      expect(bottom).toBeLessThanOrEqual(s.barTop - PAD)
      expect(p.width).toBe(52)
      expect(p.right).toBeLessThanOrEqual(8)
    })
  }
  it('drops slots when the band is squeezed, and none when it cannot hold one', () => {
    expect(railPlace({ h: 932, stripBottom: 100, barTop: 100 + PAD * 2 + CHIP_H * 2 + 8 }).slots).toBe(2)
    expect(railPlace({ h: 932, stripBottom: 100, barTop: 150 }).slots).toBe(0)
  })
})

describe('the crowd rail: the stack', () => {
  const t0 = 1000
  it('adds a chip per new emote, and merges a repeat of one still up as x2, x3', () => {
    let c: Chip[] = []
    c = pushChip(c, 'pow', t0, 3, 1)
    c = pushChip(c, 'gg', t0 + 300, 3, 2)
    c = pushChip(c, 'pow', t0 + 900, 3, 3)
    c = pushChip(c, 'pow', t0 + 1200, 3, 4)
    expect(c.map(x => [x.e, x.n])).toEqual([['pow', 3], ['gg', 1]])
    expect(c[0].touch).toBe(2)
  })
  it('does not merge into a chip whose time has gone', () => {
    let c = pushChip([], 'pow', t0, 3, 1)
    c = pushChip(c, 'pow', t0 + CHIP_MS + 10, 3, 2)
    expect(c.map(x => [x.id, x.n])).toEqual([[2, 1]])
  })
  it('keeps only the newest chips that fit, and none with no slots', () => {
    let c: Chip[] = []
    for (const [i, e] of (['pow', 'wow', 'haha', 'oof'] as const).entries()) c = pushChip(c, e, t0 + i, 3, i)
    expect(c.map(x => x.e)).toEqual(['wow', 'haha', 'oof'])
    expect(pushChip(c, 'gg', t0 + 10, 0, 9)).toEqual([])
  })
})
