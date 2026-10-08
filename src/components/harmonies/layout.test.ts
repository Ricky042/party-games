import { describe, it, expect } from 'vitest'
import { layoutPlan, MIN_HEX, GOOD_HEX } from './Layout'
import { ANIMAL_CARDS, SPIRIT_CARDS } from '../../data/harmoniesCards'
import { AXIAL_DIRS } from './hexGrid'

describe('layoutPlan', () => {
  it('gives side A its full layout at 375 × 812 (731 tall inside the safe areas)', () => {
    const p = layoutPlan(731, 375, 'A')
    expect(p).toMatchObject({ row: 'mini', held: 'held', dish: 60 })
    expect(p.s).toBeGreaterThanOrEqual(GOOD_HEX)
  })
  it('steps the parts down on a short phone (375 × 667), and never takes the hexes under 26', () => {
    const p = layoutPlan(647, 375, 'A')
    expect(p.row).not.toBe('mini')
    expect(p.s).toBeGreaterThanOrEqual(MIN_HEX)
    const n = layoutPlan(647, 375, 'A', { notice: true })
    expect(n.notice).toBe('line')
    expect(n.s).toBeGreaterThanOrEqual(MIN_HEX)
  })
  it('grows the board, and only the board, while the dishes are folded', () => {
    for (const h of [731, 726, 647]) {
      const open = layoutPlan(h, 375, 'A')
      const folded = layoutPlan(h, 375, 'A', { folded: true })
      expect({ ...folded, s: 0 }).toEqual({ ...open, s: 0 })
      expect(folded.s).toBeGreaterThan(open.s)
    }
  })
})

describe('the example cards', () => {
  it('have one animal space, a connected habitat and rising scores', () => {
    for (const c of [...ANIMAL_CARDS, ...SPIRIT_CARDS]) {
      expect(c.pattern.filter(p => p.animal)).toHaveLength(1)
      c.pattern.slice(1).forEach(p => {
        const touches = c.pattern.some(o => o !== p && AXIAL_DIRS.some(([dq, dr]) => o.dq + dq === p.dq && o.dr + dr === p.dr))
        expect(touches).toBe(true)
      })
    }
    for (const c of ANIMAL_CARDS) expect([...c.scores].sort((a, b) => a - b)).toEqual(c.scores)
  })
})
