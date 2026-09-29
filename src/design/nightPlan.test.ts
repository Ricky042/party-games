import { describe, it, expect } from 'vitest'
import { planLayout, clockwiseFromLeft, PLAN_MIN_CELL, planRowHeight } from './utils'

// Round 6: the night seating plan (final_A/night/spec/night-screens.md §2)
describe('planLayout', () => {
  it('uses six columns at 375 (343 content) and five at 360 (328)', () => {
    expect(Math.floor(343 / PLAN_MIN_CELL)).toBe(6)
    expect(Math.floor(328 / PLAN_MIN_CELL)).toBe(5)
  })
  it('balances the rows so they differ by at most one', () => {
    expect(planLayout(343, 11, 44)).toMatchObject({ cols: 6, rows: 2 })   // 12 players: 6 + 5
    expect(planLayout(343, 7, 44)).toMatchObject({ cols: 4, rows: 2 })    // 8 players: 4 + 3
    expect(planLayout(343, 4, 44)).toMatchObject({ cols: 4, rows: 1 })    // 5 players
    expect(planLayout(343, 14, 36)).toMatchObject({ cols: 5, rows: 3 })   // 15 players: 5 + 5 + 4
    expect(planLayout(328, 11, 44)).toMatchObject({ cols: 4, rows: 3 })   // 360 wide, 12 players: 4 + 4 + 3
  })
  it('keeps every cell a tappable 52 × 54 or more, and labels 52 to 64 wide', () => {
    for (const w of [328, 343, 398]) for (let n = 4; n <= 14; n++) {
      const L = planLayout(w, n, n + 1 <= 12 ? 44 : 36)
      expect(L.cellWidth).toBeGreaterThanOrEqual(PLAN_MIN_CELL)
      expect(L.labelWidth).toBeGreaterThanOrEqual(52)
      expect(L.labelWidth).toBeLessThanOrEqual(64)
      expect(L.rowHeight).toBeGreaterThanOrEqual(66)
    }
  })
  it('row pitch is 76 for 44 px tokens and 66 for 36', () => {
    expect(planRowHeight(44)).toBe(76)
    expect(planRowHeight(36)).toBe(66)
  })
})

describe('clockwiseFromLeft', () => {
  it('starts with the player after you and ends with the player before you', () => {
    expect(clockwiseFromLeft(['a', 'b', 'c', 'd', 'e'], 'c')).toEqual(['d', 'e', 'a', 'b'])
    expect(clockwiseFromLeft(['a', 'b', 'c'], 'a')).toEqual(['b', 'c'])
    expect(clockwiseFromLeft(['a', 'b', 'c'], 'z')).toEqual(['a', 'b', 'c'])
  })
})
