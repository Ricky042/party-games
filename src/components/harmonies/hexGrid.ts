// Harmonies: the board's geometry, pure (final_A/harmonies/HANDOFF_HARMONIES.md §9, spec/harmonies-geometry.md §2).
// The engine and the drawing share this file, so "which space is which" can't drift.
//
// The hexes are FLAT-TOPPED and the boards are made of COLUMNS:
//   side A: 23 spaces, 5 columns of 5, 4, 5, 4, 5
//   side B: 25 spaces, 7 columns of 4, 3, 4, 3, 4, 3, 4
// Long columns start at the top; short columns sit half a hex lower, between them.
//
// Index: column by column, left to right, each column top to bottom.
//   side A:  col 0 = 0–4, col 1 = 5–8, col 2 = 9–13, col 3 = 14–17, col 4 = 18–22
//   side B:  col 0 = 0–3, col 1 = 4–6, col 2 = 7–10, col 3 = 11–13, col 4 = 14–17, col 5 = 18–20, col 6 = 21–24
// Axial coordinates (q, r), "odd-q" offset: q = col, r = row − (col − (col & 1)) / 2.
// The six neighbours of (q, r): (q+1, r), (q+1, r−1), (q, r−1), (q−1, r), (q−1, r+1), (q, r+1).
// Pattern offsets on animal cards (dq, dr) are axial, so a pattern can be turned with rotateAxial.

import type { BoardSide } from '../../types/harmonies'

export const COLUMNS: Record<BoardSide, number[]> = {
  A: [5, 4, 5, 4, 5],
  B: [4, 3, 4, 3, 4, 3, 4],
}
export const SPACE_COUNT: Record<BoardSide, number> = { A: 23, B: 25 }

const SQ3 = Math.sqrt(3)

export interface HexSpace {
  i: number
  col: number
  row: number
  q: number
  r: number
  /** centre in board px for hex size `s` (centre to corner), origin top-left of the board's box */
  x: number
  y: number
}

export interface BoardLayout {
  side: BoardSide
  /** hex size: centre to corner. A hex is 2s wide and √3·s tall. */
  s: number
  width: number
  height: number
  spaces: HexSpace[]
}

/** Every space of a side, with its centre for hex size `s`. */
export function boardLayout(side: BoardSide, s: number): BoardLayout {
  const cols = COLUMNS[side]
  const rows = Math.max(...cols)
  const spaces: HexSpace[] = []
  let i = 0
  cols.forEach((n, col) => {
    const short = n < rows
    for (let row = 0; row < n; row++) {
      const q = col
      const r = row - (col - (col & 1)) / 2
      spaces.push({ i: i++, col, row, q, r, x: s + col * 1.5 * s, y: (SQ3 * s) / 2 + (row + (short ? 0.5 : 0)) * SQ3 * s })
    }
  })
  return { side, s, width: s * (1.5 * (cols.length - 1) + 2), height: SQ3 * s * rows, spaces }
}

/** The largest hex size (whole px, at most `max`) whose board fits in w × h. */
export function fitHexSize(side: BoardSide, w: number, h: number, max = 40): number {
  const cols = COLUMNS[side]
  const rows = Math.max(...cols)
  const byW = w / (1.5 * (cols.length - 1) + 2)
  const byH = h / (SQ3 * rows)
  return Math.max(8, Math.min(max, Math.floor(Math.min(byW, byH))))
}

/** A flat-topped hex outline round (0, 0), size s, as an SVG path. `inset` pulls it in (px). */
export function hexPath(s: number, inset = 0): string {
  const k = s - inset
  const pts = [0, 60, 120, 180, 240, 300].map(a => {
    const t = (a * Math.PI) / 180
    return `${(k * Math.cos(t)).toFixed(2)} ${(k * Math.sin(t)).toFixed(2)}`
  })
  return `M${pts.join('L')}Z`
}

export const AXIAL_DIRS: ReadonlyArray<readonly [number, number]> = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]

/** Index of the space at (q, r) on a side, or -1. */
export function indexAt(side: BoardSide, q: number, r: number): number {
  const cols = COLUMNS[side]
  if (q < 0 || q >= cols.length) return -1
  const row = r + (q - (q & 1)) / 2
  if (row < 0 || row >= cols[q]) return -1
  let i = 0
  for (let c = 0; c < q; c++) i += cols[c]
  return i + row
}

/** Axial coordinates of a space index. */
export function axialOf(side: BoardSide, index: number): [number, number] {
  const cols = COLUMNS[side]
  let i = index
  for (let col = 0; col < cols.length; col++) {
    if (i < cols[col]) return [col, i - (col - (col & 1)) / 2]
    i -= cols[col]
  }
  return [-1, -1]
}

/** The neighbouring indices of a space (2 to 6 of them). */
export function neighbours(side: BoardSide, index: number): number[] {
  const [q, r] = axialOf(side, index)
  return AXIAL_DIRS.map(([dq, dr]) => indexAt(side, q + dq, r + dr)).filter(n => n >= 0)
}

/** Turn an axial offset 60° clockwise, `times` times. */
export function rotateAxial(dq: number, dr: number, times: number): [number, number] {
  let q = dq, r = dr
  for (let k = 0; k < ((times % 6) + 6) % 6; k++) { const nq = -r, nr = q + r; q = nq; r = nr }
  return [q || 0, r || 0]
}

/** The indices a pattern covers when its first space sits on `anchor`, turned `turns` × 60°; null if any falls off. */
export function patternSpaces(side: BoardSide, anchor: number, offsets: ReadonlyArray<{ dq: number; dr: number }>, turns: number): number[] | null {
  const [q, r] = axialOf(side, anchor)
  const out: number[] = []
  for (const o of offsets) {
    const [dq, dr] = rotateAxial(o.dq, o.dr, turns)
    const i = indexAt(side, q + dq, r + dr)
    if (i < 0) return null
    out.push(i)
  }
  return out
}

/** Pixel offset of an axial step (dq, dr) for hex size s (for drawing a pattern diagram). */
export function axialToPixel(dq: number, dr: number, s: number): [number, number] {
  return [1.5 * s * dq, SQ3 * s * (dr + dq / 2)]
}
