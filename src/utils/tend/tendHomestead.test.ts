import { describe, expect, it } from 'vitest'
import { diePips, hedgeBushes, homesteadCell, offSheetSquares } from './tendHomestead'

describe('Homestead board layout', () => {
  it('fits the whole farm to the width when the height allows', () => {
    expect(homesteadCell(386, 600, 54)).toBe(35)
    expect(homesteadCell(426, 700, 54)).toBe(38)
  })
  it('shrinks the squares when the height is short', () => {
    expect(homesteadCell(371, 420, 54)).toBe(30)
  })
  it('never goes below a usable square', () => {
    expect(homesteadCell(100, 100, 54)).toBe(16)
  })
  it('puts one, two or three pips on number faces and none on X or R', () => {
    expect(diePips('1')).toHaveLength(1)
    expect(diePips('2')).toHaveLength(2)
    expect(diePips('3')).toHaveLength(3)
    expect(diePips('X')).toEqual([])
    expect(diePips('R')).toEqual([])
  })
  it('finds the 25 squares off the sheet and a bush for each, inside its square', () => {
    const off = offSheetSquares()
    expect(off).toHaveLength(11 * 12 - 107)
    const bushes = hedgeBushes()
    expect(bushes).toHaveLength(off.length)
    bushes.forEach(([x, y], i) => {
      expect(Math.floor(x)).toBe(off[i][1])
      expect(Math.floor(y)).toBe(off[i][0])
    })
  })
})
