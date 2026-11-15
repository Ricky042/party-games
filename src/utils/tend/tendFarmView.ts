// Tend: what the farm sheet screen needs to find on the grid (which die is under a finger, where a block can go).
// Pure and read-only; the moves themselves are in tendFarm.ts.
import { FARM_COLS, FARM_ROWS, TEND_DICE } from '../../data/tend/sheets'
import type { TendDieKind } from '../../types/tendData'
import type { TendDie, TendSheet } from '../../types/tend'
import { animalProblem, dieKey, moveAnimal, onBoard, placeTrellis, plantingSpots, type AnimalKind, type CropKind } from './tendFarm'

export type Spot = [row: number, col: number]
export type Placing = 'trellis' | CropKind | AnimalKind

export const sizeOf = (kind: Placing): number => (kind === 'trellis' ? 2 : TEND_DICE[kind].size)

/** The die standing on a square, with its top-left key. */
export function dieAtSquare(sheet: TendSheet, r: number, c: number): { key: string; die: TendDie } | null {
  for (const [key, die] of Object.entries(sheet.dice)) {
    const [dr, dc] = key.split('_').map(Number)
    const size = TEND_DICE[die.k as TendDieKind].size
    if (r >= dr && r < dr + size && c >= dc && c < dc + size) return { key, die }
  }
  return null
}

/** Every top-left square where this block can go right now. */
export function spotsFor(sheet: TendSheet, kind: Placing): Spot[] {
  if (kind === 'trellis') {
    const out: Spot[] = []
    for (let r = 0; r < FARM_ROWS; r++) for (let c = 0; c < FARM_COLS; c++) if (onBoard(r, c) && placeTrellis(sheet, r, c)) out.push([r, c])
    return out
  }
  if (kind.startsWith('crop')) return plantingSpots(sheet, kind as CropKind)
  const out: Spot[] = []
  for (let r = 0; r < FARM_ROWS; r++) for (let c = 0; c < FARM_COLS; c++) if (onBoard(r, c) && !animalProblem(sheet, kind as AnimalKind, r, c)) out.push([r, c])
  return out
}

/** Where a tamed animal die could be moved to (same size, fenced). */
export function moveSpots(sheet: TendSheet, fromKey: string): Spot[] {
  const out: Spot[] = []
  for (let r = 0; r < FARM_ROWS; r++) for (let c = 0; c < FARM_COLS; c++) if (onBoard(r, c) && moveAnimal(sheet, fromKey, r, c)) out.push([r, c])
  return out
}

/** The spot whose block covers this square. A tap on the exact corner wins; otherwise the first block that covers it. */
export function spotCovering(spots: Spot[], size: number, r: number, c: number): Spot | null {
  const exact = spots.find(([sr, sc]) => sr === r && sc === c)
  if (exact) return exact
  return spots.find(([sr, sc]) => r >= sr && r < sr + size && c >= sc && c < sc + size) ?? null
}

/** The squares every spot's block would cover, as 'r,c' strings (to show where things can go). */
export function coveredSquares(spots: Spot[], size: number): Set<string> {
  const out = new Set<string>()
  for (const [sr, sc] of spots) for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) out.add(`${sr + i},${sc + j}`)
  return out
}

export { dieKey }
