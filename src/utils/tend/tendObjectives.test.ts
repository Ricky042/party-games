import { describe, expect, it } from 'vitest'
import { OBJECTIVE_CARDS } from '../../data/tend/objectives'
import { OBJECTIVE_IDS_WITH_SCORER, emptyAreaSizes, objectiveScore, objectivesOfSeason, seasonScore } from './tendObjectives'
import { newSheet, placeGood, placedGoods } from './tendSheet'
import { actionCost, canReveal, generateScratchCard, reveal, withScratchSeed, SCRATCH_ROWS } from './tendScratch'

describe('objectives', () => {
  it('every card has a scorer, nine per season', () => {
    expect(OBJECTIVE_CARDS).toHaveLength(27)
    expect(OBJECTIVE_CARDS.map((c) => c.id).sort()).toEqual([...OBJECTIVE_IDS_WITH_SCORER].sort())
    for (const s of [1, 2, 3] as const) expect(objectivesOfSeason(s)).toHaveLength(9)
  })
  it('a fresh sheet scores nothing except empty-area cards (whole manifest is one area)', () => {
    const s = newSheet()
    for (const c of OBJECTIVE_CARDS) expect(objectiveScore(c.id, s), c.id).toBe(0)
    expect(emptyAreaSizes(s)).toEqual([96])
  })
  it('counts goods by size and records them on the sheet', () => {
    let s = newSheet()
    s = placeGood(s, 'blue-rock', [[0, 0]])!
    s = placeGood(s, 'bone', [[2, 0], [2, 1], [2, 2]])!
    expect(placedGoods(s)).toHaveLength(2)
    expect(objectiveScore('obj-s1-loner', s)).toBe(3)
    expect(objectiveScore('obj-s2-moderate', s)).toBe(4)
    expect(objectiveScore('obj-s1-left-sampler', s)).toBe(6) // one family in stall 1
  })
  it('a good across two stalls pays Cross Over', () => {
    const s = placeGood(newSheet(), 'bone', [[0, 3], [0, 4], [0, 5]])!
    expect(objectiveScore('obj-s2-cross-over', s)).toBe(4)
  })
  it('empty areas of size 1 are counted', () => {
    let s = newSheet()
    s = placeGood(s, 'blue-rock', [[0, 1]])!
    s = placeGood(s, 'blue-sea-creature', [[1, 0]])!
    expect(emptyAreaSizes(s).includes(1)).toBe(true)
    expect(objectiveScore('obj-s1-spacer', s)).toBe(4 * emptyAreaSizes(s).filter((n) => n === 1).length)
  })
  it('only the drawn season card scores in its season', () => {
    expect(seasonScore(1, 'obj-s2-shrimp', newSheet())).toBe(0)
  })
})

describe('scratch-off card', () => {
  it('is the same for a seed and has a route from top to bottom', () => {
    const a = generateScratchCard(42), b = generateScratchCard(42)
    expect(a).toEqual(b)
    for (const path of [a.woodsPath, a.minesPath]) {
      expect(path[0][0]).toBe(0)
      expect(path[path.length - 1][0]).toBe(SCRATCH_ROWS - 1)
      for (let i = 1; i < path.length; i++) expect(Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1])).toBe(1)
    }
    expect(a.woods).toHaveLength(8)
    expect(a.woods.every((r) => r.length === 7)).toBe(true)
  })
  it('reveals from the top row or beside a revealed square, and costs 1 then 2 actions', () => {
    let s = withScratchSeed(newSheet(), 7)
    expect(canReveal(s, 'woods', 3, 3)).toBe(false)
    expect(reveal(s, 'woods', 3, 3)).toBeNull()
    const r = reveal(s, 'woods', 0, 3)!
    expect(r.cost).toBe(1)
    s = r.sheet
    expect(reveal(s, 'woods', 0, 3)).toBeNull()
    expect(canReveal(s, 'woods', 1, 3)).toBe(true)
    expect(actionCost(3)).toBe(1)
    expect(actionCost(4)).toBe(2)
  })
  it('reaching the bottom row unlocks the fishing location', () => {
    let s = withScratchSeed(newSheet(), 9)
    let unlocked: string | undefined
    for (let r = 0; r < SCRATCH_ROWS; r++) {
      const res = reveal(s, 'mines', r, 0)!
      s = res.sheet
      unlocked = res.unlocked
    }
    expect(unlocked).toBe('grotto')
    expect(s.locations.grotto).toBe(1)
  })
})
