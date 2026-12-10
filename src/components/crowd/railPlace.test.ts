import { describe, expect, it } from 'vitest'
import { BURST_H, CHIP_MS, EDGE, JITTER, PAD, TILT, band, perSide, pushBurst } from './railPlace'
import type { Burst } from './railPlace'

// the band at each phone: a strip about 60 down (DC's, with the safe area), the bar's top where DC puts it (102 tall)
const SIZES = [
  { name: '430 x 932', h: 932, stripBottom: 118, barTop: 932 - 102 },
  { name: '390 x 844', h: 844, stripBottom: 114, barTop: 844 - 102 },
  { name: '375 x 667', h: 667, stripBottom: 80, barTop: 667 - 80 },
]
/** dice that play back a list, round and round */
const dice = (...v: number[]) => { let i = 0; return () => v[i++ % v.length] }

describe('the crowd emotes: where they go', () => {
  for (const s of SIZES) {
    it(`stay between the strip and the bar, near an edge, a little tilted (${s.name})`, () => {
      let list: Burst[] = []
      const es = ['pow', 'wow', 'haha', 'oof', 'gg', 'clutch'] as const
      es.forEach((e, i) => { list = pushBurst(list, e, 1000 + i, s, i) })
      for (const b of list) {
        expect(b.y).toBeGreaterThanOrEqual(s.stripBottom + PAD - 1)
        expect(b.y + BURST_H).toBeLessThanOrEqual(s.barTop - PAD + 1)
        expect(b.x).toBeGreaterThanOrEqual(EDGE)
        expect(b.x).toBeLessThanOrEqual(EDGE + JITTER)
        expect(Math.abs(b.tilt)).toBeLessThanOrEqual(TILT)
      }
      expect(list.filter(b => b.side === 'left').length).toBeLessThanOrEqual(perSide(s.h))
      expect(list.filter(b => b.side === 'right').length).toBeLessThanOrEqual(perSide(s.h))
    })
  }
  it('takes turns between the sides, and lands somewhere different each time', () => {
    let list: Burst[] = []
    for (const [i, e] of (['pow', 'wow', 'haha', 'oof'] as const).entries()) list = pushBurst(list, e, 1000 + i, SIZES[0], i)
    expect(list.filter(b => b.side === 'left')).toHaveLength(2)
    expect(list.filter(b => b.side === 'right')).toHaveLength(2)
    const a = pushBurst([], 'pow', 0, SIZES[0], 1, dice(0.1, 0.2, 0.3, 0.9))[0]
    const b = pushBurst([], 'pow', 0, SIZES[0], 1, dice(0.7, 0.8, 0.6, 0.1))[0]
    expect([a.side, a.y, a.x, a.tilt]).not.toEqual([b.side, b.y, b.x, b.tilt])
  })
  it('keeps clear of the others on its side when it can', () => {
    const s = SIZES[0]
    const first = pushBurst([], 'pow', 0, s, 1, dice(0.1, 0.0))
    // the same side again (the right is taken, so the left has one fewer: force it by filling the right)
    const second = pushBurst(first, 'wow', 1, s, 2)
    const third = pushBurst(second, 'haha', 2, s, 3)
    const sameSide = third.filter(b => b.side === third[2].side)
    if (sameSide.length > 1) expect(Math.abs(sameSide[0].y - sameSide[1].y)).toBeGreaterThanOrEqual(BURST_H * 0.5)
  })
  it('has no room when the band cannot hold one', () => {
    expect(band({ h: 932, stripBottom: 100, barTop: 150 })).toBeNull()
    expect(pushBurst([], 'pow', 0, { h: 932, stripBottom: 100, barTop: 150 }, 1)).toEqual([])
  })
})

describe('the crowd emotes: repeats and time', () => {
  const v = SIZES[1]
  it('merges a repeat of one still up as x2, x3, in place', () => {
    let c: Burst[] = []
    c = pushBurst(c, 'pow', 1000, v, 1)
    const where = [c[0].side, c[0].y]
    c = pushBurst(c, 'gg', 1300, v, 2)
    c = pushBurst(c, 'pow', 1900, v, 3)
    c = pushBurst(c, 'pow', 2200, v, 4)
    expect(c.map(x => [x.e, x.n])).toEqual([['pow', 3], ['gg', 1]])
    expect([c[0].side, c[0].y]).toEqual(where)
    expect(c[0].touch).toBe(2)
  })
  it('does not merge into one whose time has gone', () => {
    let c = pushBurst([], 'pow', 1000, v, 1)
    c = pushBurst(c, 'pow', 1000 + CHIP_MS + 10, v, 2)
    expect(c.map(x => [x.id, x.n])).toEqual([[2, 1]])
  })
  it('drops the oldest on a full side to make room', () => {
    const s = SIZES[2]
    let c: Burst[] = []
    for (const [i, e] of (['pow', 'wow', 'haha', 'oof', 'gg'] as const).entries()) c = pushBurst(c, e, 1000 + i, s, i)
    expect(c.length).toBeLessThanOrEqual(perSide(s.h) * 2)
    expect(c.map(b => b.e)).toContain('gg')
  })
})
