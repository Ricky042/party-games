import { describe, expect, it } from 'vitest'
import {
  completedColumns, completedRows, coveredBoxes, emptyManifest, legalPlacements, orientations,
  placeShape, placementProblem, MANIFEST_COLS, MANIFEST_ROWS,
} from './tendShapes'

const L = [[1, 0], [1, 1]] // L-tromino
const I3 = [[1, 1, 1]]
const O = [[1, 1], [1, 1]]
const T = [[0, 1, 0], [1, 1, 1]]

describe('orientations', () => {
  it('counts distinct rotations and mirrors', () => {
    expect(orientations([[1]])).toHaveLength(1)
    expect(orientations([[1, 1]])).toHaveLength(2) // domino
    expect(orientations(O)).toHaveLength(1)
    expect(orientations(I3)).toHaveLength(2)
    expect(orientations(L)).toHaveLength(4) // L-tromino
    expect(orientations(T)).toHaveLength(4)
    expect(orientations([[1, 1, 0], [0, 1, 1]])).toHaveLength(4) // S-tetromino: 2 rotations x mirror
  })
})

describe('placement', () => {
  it('fills boxes of the chosen family', () => {
    const m = placeShape(emptyManifest(), [[0, 0], [0, 1]], 'fish')!
    expect(m[0][0]).toBe('fish')
    expect(coveredBoxes(m)).toBe(2)
  })

  it('refuses a box that is filled, or off the grid', () => {
    const m = placeShape(emptyManifest(), [[0, 0]], 'farm')!
    expect(placementProblem(m, [[0, 0]], 'fish')).toBe('box already filled')
    expect(placementProblem(m, [[-1, 0]], 'fish')).toBe('off the manifest')
    expect(placementProblem(m, [[0, MANIFEST_COLS]], 'fish')).toBe('off the manifest')
  })

  it('refuses touching the same type, allows touching another type or diagonals', () => {
    const m = placeShape(emptyManifest(), [[3, 3]], 'fish')!
    expect(placementProblem(m, [[3, 4]], 'fish')).toBe('touches the same type')
    expect(placementProblem(m, [[2, 3]], 'fish')).toBe('touches the same type')
    expect(placementProblem(m, [[3, 4]], 'farm')).toBeNull()
    expect(placementProblem(m, [[4, 4]], 'fish')).toBeNull()
  })

  it('does not count a piece as touching itself', () => {
    expect(placeShape(emptyManifest(), [[0, 0], [0, 1], [0, 2]], 'mining')).not.toBeNull()
  })

  it('enumerates every legal placement', () => {
    // a single box fits in every empty cell
    expect(legalPlacements(emptyManifest(), [[1]], 'farm')).toHaveLength(MANIFEST_ROWS * MANIFEST_COLS)
    // a horizontal+vertical domino
    const dominoes = (MANIFEST_ROWS * (MANIFEST_COLS - 1)) + ((MANIFEST_ROWS - 1) * MANIFEST_COLS)
    expect(legalPlacements(emptyManifest(), [[1, 1]], 'farm')).toHaveLength(dominoes)
  })
})

describe('rows and columns', () => {
  it('finds completed rows and columns', () => {
    let m = emptyManifest()
    // alternate families so no same-type touching is needed for this check: write directly
    m = m.map((row, r) => (r === 2 ? row.map(() => 'farm' as const) : row))
    expect(completedRows(m)).toEqual([2])
    expect(completedColumns(m)).toEqual([])
    // column 4 filled in every row but the last is not complete; the last row completes it
    m = m.map((row, r) => row.map((b, c) => (c === 4 && r < MANIFEST_ROWS - 1 ? 'fish' as const : b)))
    expect(completedColumns(m)).toEqual([])
    m[MANIFEST_ROWS - 1][4] = 'fish'
    expect(completedColumns(m)).toEqual([4])
  })
})
