import { describe, expect, it } from 'vitest'
import { newSheet } from './tendSheet'
import { dieAtSquare, coveredSquares, spotCovering, spotsFor } from './tendFarmView'
import { plant } from './tendFarm'

describe('tendFarmView', () => {
  it('finds the die under any square of its block', () => {
    const s = plant(newSheet(), 'crop-s', 10, 4)!
    expect(dieAtSquare(s, 11, 5)?.key).toBe('10_4')
    expect(dieAtSquare(s, 10, 6)).toBeNull()
  })
  it('lists legal crop spots on the printed tilled squares', () => {
    const spots = spotsFor(newSheet(), 'crop-s')
    expect(spots.length).toBeGreaterThan(0)
    expect(spots.every(([r]) => r >= 10)).toBe(true)
    expect(coveredSquares(spots, 2).has('11,6')).toBe(true)
  })
  it('lets a tap anywhere on a block pick its spot', () => {
    const spots = spotsFor(newSheet(), 'crop-s')
    expect(spotCovering(spots, 2, 11, 5)).not.toBeNull()
    expect(spotCovering(spots, 2, 0, 8)).toBeNull()
  })
  it('has no animal spot before one is bought', () => {
    expect(spotsFor(newSheet(), 'animal-s')).toEqual([])
  })
})
