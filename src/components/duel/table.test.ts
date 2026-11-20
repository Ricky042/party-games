import { describe, it, expect } from 'vitest'
import { planTable } from './Play'
import { frontRowRects, miniPlan, treeWidth } from './Pieces'
import type { Age } from '../../types/duel'

const SIZES = [
  { W: 430, H: 932, inset: { top: 59, bottom: 34 } },
  { W: 390, H: 844, inset: { top: 47, bottom: 34 } },
  { W: 375, H: 667, inset: { top: 20, bottom: 0 } },
]

describe('the table with the tree large enough to read', () => {
  for (const { W, H, inset } of SIZES) {
    const P = planTable(W, H, inset)
    it(`${W} x ${H}: six open cards stay at 82 px or more (the card is taller now: 1.57)`, () => {
      expect(frontRowRects(6, P.row.w, P.row.h).w).toBeGreaterThanOrEqual(82)
    })
    for (const age of [1, 2, 3] as Age[]) {
      it(`${W} x ${H}, Age ${age}: the tree fits its place, each strip shows an icon`, () => {
        const m = miniPlan(age, treeWidth(P.map.w), P.map.h)
        expect(m.height).toBeLessThanOrEqual(P.map.h)
        expect(m.width).toBeLessThanOrEqual(treeWidth(P.map.w))
        expect(m.band).toBeGreaterThanOrEqual(12)
        expect(m.w).toBeGreaterThanOrEqual(30)
      })
    }
  }
})
