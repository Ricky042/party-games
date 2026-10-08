import { describe, it, expect } from 'vitest'
import { boardLayout, indexAt, axialOf, neighbours, rotateAxial, patternSpaces, fitHexSize, SPACE_COUNT } from './hexGrid'

describe('hexGrid', () => {
  it('has 23 spaces on side A and 25 on side B, indexed column by column', () => {
    expect(boardLayout('A', 30).spaces).toHaveLength(SPACE_COUNT.A)
    expect(boardLayout('B', 30).spaces).toHaveLength(SPACE_COUNT.B)
    const a = boardLayout('A', 30).spaces
    expect(a[5]).toMatchObject({ col: 1, row: 0 })
    expect(a[22]).toMatchObject({ col: 4, row: 4 })
  })

  it('round-trips index ↔ axial on both sides', () => {
    for (const side of ['A', 'B'] as const) {
      for (let i = 0; i < SPACE_COUNT[side]; i++) {
        const [q, r] = axialOf(side, i)
        expect(indexAt(side, q, r)).toBe(i)
      }
    }
  })

  it('gives the right neighbours (side A)', () => {
    expect(neighbours('A', 0).sort((x, y) => x - y)).toEqual([1, 5])        // top-left corner
    expect(neighbours('A', 7).sort((x, y) => x - y)).toEqual([2, 3, 6, 8, 11, 12]) // a middle space of column 1
    // drawn neighbours are one hex apart (√3·s between centres)
    const L = boardLayout('A', 30).spaces
    for (const n of neighbours('A', 11)) expect(Math.hypot(L[n].x - L[11].x, L[n].y - L[11].y)).toBeCloseTo(Math.sqrt(3) * 30, 5)
  })

  it('turns a pattern six times back to where it started', () => {
    expect(rotateAxial(1, 0, 1)).toEqual([0, 1])
    expect(rotateAxial(2, -1, 6)).toEqual([2, -1])
    expect(patternSpaces('A', 11, [{ dq: 0, dr: 0 }, { dq: 1, dr: 0 }], 0)).toEqual([11, 16])
    expect(patternSpaces('A', 0, [{ dq: 0, dr: 0 }, { dq: 0, dr: -1 }], 0)).toBeNull()
  })

  it('fits side A at 60 px hexes in 262 px of height', () => {
    expect(fitHexSize('A', 343, 262)).toBe(30)
    expect(fitHexSize('B', 343, 262)).toBe(31)
  })
})
