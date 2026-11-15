import { describe, expect, it } from 'vitest'
import { FARM_LAYOUT } from '../../data/tend/sheets'
import { newSheet } from './tendSheet'
import { grow, groundskeeping, isFenced, placeAnimal, placeTrellis, plant, plantingProblem, till, water, countTilled } from './tendFarm'
import { spendOn } from './tendAreas'
import type { TendSheet } from '../../types/tend'

const sq = (r: number, c: number, h: number, w: number): Array<[number, number]> =>
  Array.from({ length: h * w }, (_, i) => [r + Math.floor(i / w), c + (i % w)] as [number, number])

function tilledSheet(): TendSheet {
  let s = newSheet()
  s = till(s, sq(2, 2, 2, 3))!
  s = till(s, sq(4, 2, 2, 3))!
  s = till(s, sq(6, 2, 2, 3))!
  return s
}

describe('farm layout', () => {
  it('has 107 squares; a fresh sheet has 6 tilled squares and 7 fences', () => {
    expect(FARM_LAYOUT.join('').split('#').length - 1).toBe(107)
    const s = newSheet()
    expect(countTilled(s)).toBe(6)
    expect(s.farm.join('').split('=').length - 1).toBe(7)
  })
})

describe('tilling', () => {
  it('needs exactly six empty squares on the board', () => {
    const s = newSheet()
    expect(till(s, sq(2, 2, 2, 2))).toBeNull()
    expect(till(s, sq(2, 2, 2, 3))).not.toBeNull()
    expect(till(s, [[0, 0], ...sq(2, 2, 1, 5)])).toBeNull() // a fence square
    expect(till(s, [[11, 0], ...sq(2, 2, 1, 5)])).toBeNull() // off the board
  })
  it('groundskeeping: a coin tills one square, copper builds up to four fences', () => {
    const s = newSheet()
    expect(countTilled(groundskeeping(s, 'coin', 'till', [[5, 5]])!)).toBe(7)
    expect(groundskeeping(s, 'coin', 'till', [[5, 5], [5, 6]])).toBeNull()
    expect(groundskeeping(s, 'orange-rock', 'fence', sq(5, 0, 1, 4))).not.toBeNull()
    expect(groundskeeping(s, 'orange-rock', 'fence', sq(5, 0, 1, 5))).toBeNull()
    expect(groundskeeping(s, 'orange-rock', 'till', [[5, 5]])).toBeNull()
    expect(groundskeeping(s, 'bone', 'fence', [[5, 5]])).toBeNull()
  })
})

describe('crops', () => {
  it('a block needs tilled soil all over', () => {
    const s = tilledSheet()
    expect(plantingProblem(s, 'crop-s', 2, 2)).toBeNull()
    expect(plantingProblem(s, 'crop-s', 2, 4)).toBe('needs tilled soil')
    expect(plantingProblem(s, 'crop-m', 2, 2)).toBeNull() // 3x3 at rows 2-4, cols 2-4
    expect(plantingProblem(s, 'crop-l', 2, 2)).toBe('needs tilled soil') // 4x4 would need a fourth column
  })
  it('does not plant over another crop, and a berry needs a trellis', () => {
    let s = tilledSheet()
    s = plant(s, 'crop-s', 2, 2)!
    expect(plant(s, 'crop-s', 3, 3)).toBeNull()
    expect(plantingProblem(s, 'crop-t', 4, 2)).toBe('needs a trellis')
  })
  it('a trellis is bought first, then drawn on an open 2x2', () => {
    let s = tilledSheet()
    expect(placeTrellis(s, 4, 2)).toBeNull()
    for (const g of ['wood', 'wood', 'coin']) s = spendOn(s, 'trellis', 0, g)!.sheet
    const t = placeTrellis(s, 4, 2)!
    expect(plantingProblem(t, 'crop-t', 4, 2)).toBeNull()
    expect(placeTrellis(t, 6, 2)).toBeNull() // none left to place
  })
  it('growth harvests on white faces and returns a finished crop', () => {
    const s = plant(till(tilledSheet(), sq(2, 5, 6, 1))!, 'crop-m', 2, 2)
    expect(s).not.toBeNull()
    const a = grow(s!)
    expect(a.goods).toEqual(['pink-lotus']) // 1 to 2 (white)
    const b = grow(a.sheet)
    expect(b.goods).toEqual(['pink-lotus']) // 2 to X (white): the die goes back
    expect(Object.keys(b.sheet.dice)).toHaveLength(0)
  })
  it('watering ticks the crop and the crops beside it', () => {
    let s = tilledSheet()
    s = plant(s, 'crop-s', 2, 2)!
    s = plant(s, 'crop-s', 4, 2)!
    s = plant(s, 'crop-s', 6, 2)!
    const w = water(s, 4, 2)! // touches the crop above and the crop below
    expect(w.goods).toEqual(['pineapple', 'pineapple', 'pineapple'])
    const top = water(s, 2, 2)! // touches only the middle one
    expect(top.goods).toHaveLength(2)
    expect(water(s, 9, 9)).toBeNull()
  })
})

describe('animals', () => {
  /** A 2x2 pen at rows 6-7, cols 4-5, fenced all round. */
  function penSheet(): TendSheet {
    let s = newSheet()
    s = groundskeeping(s, 'purple-crystal', 'fence', [[5, 3], [5, 4], [5, 5], [5, 6], [6, 3]])!
    s = groundskeeping(s, 'purple-crystal', 'fence', [[7, 3], [8, 3], [8, 4], [8, 5], [8, 6]])!
    s = groundskeeping(s, 'purple-crystal', 'fence', [[6, 6], [7, 6]])!
    for (const g of ['coin', 'coin']) s = spendOn(s, 'animals-s', 0, g)!.sheet
    return s
  }
  it('is fenced only when closed all round', () => {
    expect(isFenced(penSheet(), 6, 4, 2)).toBe(true)
    expect(isFenced(newSheet(), 6, 4, 2)).toBe(false)
  })
  it('places a bought animal in a pen, once per purchase', () => {
    const s = penSheet()
    const p = placeAnimal(s, 'animal-s', 6, 4)!
    expect(p).not.toBeNull()
    expect(placeAnimal(p, 'animal-s', 6, 4)).toBeNull()
    expect(placeAnimal(s, 'animal-m', 6, 4)).toBeNull() // none of that size bought
    expect(placeAnimal(newSheet(), 'animal-s', 6, 4)).toBeNull()
  })
  it('an egg animal gives at 2 and at the reset, which sends it back to 1', () => {
    const s = placeAnimal(penSheet(), 'animal-s', 6, 4)!
    const g1 = grow(s)
    expect(g1.goods).toEqual(['tiny-orange-sprout'])
    const g2 = grow(g1.sheet)
    expect(g2.goods).toEqual([])
    const g3 = grow(g2.sheet)
    expect(g3.goods).toEqual(['tiny-orange-sprout'])
    expect(g3.sheet.dice['6_4'].v).toBe(0)
  })
})
