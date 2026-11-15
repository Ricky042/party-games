// Tend "Valley Road": what the Depot stop's manifest shows, worked out from the sheet. Pure and read-only: placing a
// good is still tendShapes / tendSheet placeGood through usePlay's placeInCargo; this only counts rows and boxes, picks
// the box a placed piece wears its icon on, says which sides of a box get a piece's ink outline and which rows were
// just paid (the full-row flourish).
import { MANIFEST_COLS, type Cell, type Manifest } from './tendShapes'

/** How many boxes of each row are filled. */
export const rowFill = (m: Manifest): number[] => m.map((row) => row.filter((b) => b !== '').length)

/** How many boxes of the whole manifest are filled. */
export const boxesFilled = (m: Manifest): number => rowFill(m).reduce((a, b) => a + b, 0)

/** The row nearest to full that isn't full yet (the topmost on a tie), or null when every row is full. */
export function nearestRow(m: Manifest): { row: number; filled: number } | null {
  let best: { row: number; filled: number } | null = null
  rowFill(m).forEach((n, row) => {
    if (n >= MANIFEST_COLS) return
    if (!best || n > best.filled) best = { row, filled: n }
  })
  return best
}

/** The box a placed piece shows its good on: the middle of its boxes in reading order. */
export function labelCell(cells: Cell[]): Cell {
  const sorted = [...cells].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  return sorted[Math.floor((sorted.length - 1) / 2)]
}

/** Which sides of a box get its piece's outline: every side whose neighbour is not the same piece. */
export function outlineSides(pieceOf: ReadonlyMap<string, number>, r: number, c: number): { top: boolean; right: boolean; bottom: boolean; left: boolean } {
  const p = pieceOf.get(`${r},${c}`)
  const other = (rr: number, cc: number) => p === undefined || pieceOf.get(`${rr},${cc}`) !== p
  return { top: other(r - 1, c), right: other(r, c + 1), bottom: other(r + 1, c), left: other(r, c - 1) }
}

/** Rows paid in `after` that were not in `before` (the sheet's rowsPaid strings): each just gave its free task. */
export function newlyPaidRows(before: string, after: string): number[] {
  const out: number[] = []
  for (let i = 0; i < after.length; i++) if (after[i] === '1' && before[i] !== '1') out.push(i)
  return out
}
