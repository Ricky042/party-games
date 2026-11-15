// Tend "Valley Road": the Homestead board's layout sums (SPEC.md section 4, group 1). Pure: the farm's square size
// from the room it has, where a die's pips go, and the bushes drawn on the squares off the sheet.
import { FARM_COLS, FARM_LAYOUT, FARM_ROWS } from '../../data/tend/sheets'

/** The square size in px: the whole farm (11 x 12) fits the width and the height left after `reserved` (the belt). */
export function homesteadCell(width: number, height: number, reserved: number): number {
  const byW = Math.floor(width / FARM_COLS)
  const byH = Math.floor((height - reserved) / FARM_ROWS)
  return Math.max(16, Math.min(byW, byH))
}

/** A die face's pips as [x, y] in a unit square (1, 2 and 3 are pips; X and R are drawn as marks, so no pips). */
export function diePips(label: string): Array<[number, number]> {
  switch (label) {
    case '1': return [[0.5, 0.5]]
    case '2': return [[0.3, 0.3], [0.7, 0.7]]
    case '3': return [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]]
    default: return []
  }
}

/** The squares off the sheet (the grass border), row by row. */
export function offSheetSquares(): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let r = 0; r < FARM_ROWS; r++) for (let c = 0; c < FARM_COLS; c++) if (FARM_LAYOUT[r][c] !== '#') out.push([r, c])
  return out
}

/** One bush per off-sheet square, nudged so they read as a hedge rather than a grid: [x, y, r] in squares. */
export function hedgeBushes(): Array<[number, number, number]> {
  return offSheetSquares().map(([r, c], i) => {
    const j = ((r * 7 + c * 13 + i * 5) % 10) / 10
    return [c + 0.35 + j * 0.3, r + 0.4 + ((j * 7) % 1) * 0.25, 0.26 + j * 0.1]
  })
}
