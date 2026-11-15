// Tend: cargo-manifest shapes. A shape is rows of 0/1. Pieces may be rotated or flipped freely.
// A placed piece may not touch (orthogonally) a box of the same family (colour) that belongs to
// another piece; boxes of its own piece touch each other by definition.
import type { TendFamily } from '../../types/tendData'

export type Shape = number[][]
export type Cell = [row: number, col: number]

/** The manifest is 8 rows by 12 columns (three stalls of four). */
export const MANIFEST_ROWS = 8
export const MANIFEST_COLS = 12

/** One manifest box: empty ('') or the family that fills it. */
export type ManifestBox = '' | TendFamily
export type Manifest = ManifestBox[][]

export function emptyManifest(): Manifest {
  return Array.from({ length: MANIFEST_ROWS }, () => Array<ManifestBox>(MANIFEST_COLS).fill(''))
}

/** Cells of a shape as [row, col] offsets from its top-left corner. */
export function shapeCells(shape: Shape): Cell[] {
  const out: Cell[] = []
  shape.forEach((row, r) => row.forEach((v, c) => { if (v) out.push([r, c]) }))
  return out
}

function trim(cells: Cell[]): Cell[] {
  const r0 = Math.min(...cells.map(c => c[0]))
  const c0 = Math.min(...cells.map(c => c[1]))
  return cells
    .map(([r, c]) => [r - r0, c - c0] as Cell)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
}

const key = (cells: Cell[]) => cells.map(c => c.join(',')).join(';')

/** Every distinct orientation (rotations and mirror images), each as trimmed cells. */
export function orientations(shape: Shape): Cell[][] {
  let cells = trim(shapeCells(shape))
  const seen = new Set<string>()
  const out: Cell[][] = []
  for (let flip = 0; flip < 2; flip++) {
    for (let rot = 0; rot < 4; rot++) {
      const k = key(cells)
      if (!seen.has(k)) { seen.add(k); out.push(cells) }
      cells = trim(cells.map(([r, c]) => [c, -r] as Cell)) // rotate 90 degrees
    }
    cells = trim(cells.map(([r, c]) => [r, -c] as Cell)) // mirror
  }
  return out
}

const inBounds = (r: number, c: number) => r >= 0 && r < MANIFEST_ROWS && c >= 0 && c < MANIFEST_COLS

/** Can these absolute cells be filled with this family? Null when fine, else the reason. */
export function placementProblem(manifest: Manifest, cells: Cell[], family: TendFamily): string | null {
  const own = new Set(cells.map(c => c.join(',')))
  for (const [r, c] of cells) {
    if (!inBounds(r, c)) return 'off the manifest'
    if (manifest[r][c] !== '') return 'box already filled'
  }
  for (const [r, c] of cells) {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc
      if (own.has(`${nr},${nc}`) || !inBounds(nr, nc)) continue
      if (manifest[nr][nc] === family) return 'touches the same type'
    }
  }
  return null
}

/** Place cells; returns a new manifest, or null if not allowed. */
export function placeShape(manifest: Manifest, cells: Cell[], family: TendFamily): Manifest | null {
  if (placementProblem(manifest, cells, family)) return null
  const next = manifest.map(row => row.slice())
  for (const [r, c] of cells) next[r][c] = family
  return next
}

/** Every legal absolute placement of a shape (all orientations, all positions). */
export function legalPlacements(manifest: Manifest, shape: Shape, family: TendFamily): Cell[][] {
  const out: Cell[][] = []
  for (const o of orientations(shape)) {
    for (let r = 0; r < MANIFEST_ROWS; r++) {
      for (let c = 0; c < MANIFEST_COLS; c++) {
        const abs = o.map(([dr, dc]) => [r + dr, c + dc] as Cell)
        if (!placementProblem(manifest, abs, family)) out.push(abs)
      }
    }
  }
  return out
}

/** Rows of the manifest that are completely filled (each earns a free bonus task once). */
export function completedRows(manifest: Manifest): number[] {
  return manifest.flatMap((row, i) => (row.every(b => b !== '') ? [i] : []))
}

/** Columns that are completely filled (several task cards ask for these). */
export function completedColumns(manifest: Manifest): number[] {
  const out: number[] = []
  for (let c = 0; c < MANIFEST_COLS; c++) if (manifest.every(row => row[c] !== '')) out.push(c)
  return out
}

export const coveredBoxes = (manifest: Manifest) => manifest.reduce((n, row) => n + row.filter(b => b !== '').length, 0)
