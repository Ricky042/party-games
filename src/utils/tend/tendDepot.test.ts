import { describe, expect, it } from 'vitest'
import { boxesFilled, labelCell, nearestRow, newlyPaidRows, outlineSides, rowFill } from './tendDepot'
import { decodeManifest, placedGoods, placeGood, claimRowTasks } from './tendSheet'
import { buildLabRowSheet, buildLabSheet } from './tendLabSheet'
import { emptyManifest } from './tendShapes'

describe('tendDepot', () => {
  it('counts rows and boxes', () => {
    const m = decodeManifest(buildLabSheet().manifest)
    const fill = rowFill(m)
    expect(fill).toHaveLength(8)
    expect(boxesFilled(m)).toBe(fill.reduce((a, b) => a + b, 0))
    expect(boxesFilled(emptyManifest())).toBe(0)
  })

  it('finds the row nearest to full, topmost on a tie, null when all are full', () => {
    expect(nearestRow(emptyManifest())).toEqual({ row: 0, filled: 0 })
    const m = emptyManifest()
    m[3] = m[3].map(() => 'farm')
    m[5][0] = 'fish'
    expect(nearestRow(m)).toEqual({ row: 5, filled: 1 })
    expect(nearestRow(emptyManifest().map((row) => row.map(() => 'fish' as const)))).toBeNull()
  })

  it('labels a piece on its middle box in reading order', () => {
    expect(labelCell([[0, 0]])).toEqual([0, 0])
    expect(labelCell([[1, 2], [1, 0], [1, 1]])).toEqual([1, 1])
    expect(labelCell([[0, 0], [0, 1]])).toEqual([0, 0])
  })

  it('outlines only the sides a piece does not share with itself', () => {
    const pieceOf = new Map([['0,0', 0], ['0,1', 0], ['1,0', 1]])
    expect(outlineSides(pieceOf, 0, 0)).toEqual({ top: true, right: false, bottom: true, left: true })
    expect(outlineSides(pieceOf, 0, 1)).toEqual({ top: true, right: true, bottom: true, left: false })
  })

  it('names the rows just paid', () => {
    expect(newlyPaidRows('00000000', '10000100')).toEqual([0, 5])
    expect(newlyPaidRows('10000000', '10000000')).toEqual([])
  })

  it('the lab row sheet has row 1 at 11 of 12 and a Red card completes it for a free Tend', () => {
    const s = buildLabRowSheet()
    expect(rowFill(decodeManifest(s.manifest))[0]).toBe(11)
    expect(placedGoods(s).length).toBeGreaterThan(placedGoods(buildLabSheet()).length)
    const next = placeGood(s, 'red-card', [[0, 11]])
    expect(next).not.toBeNull()
    expect(claimRowTasks(next!).tasks).toEqual(['tend'])
  })
})
