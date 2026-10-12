// 7 Wonders Duel: the three Ages' structures (final_A/sevenwonders/spec/sevenwonders-geometry.md §3).
// Positions are in units of one card's pitch across (x) and one row (row), so the engine and the drawing agree.
// Rows are listed top to bottom; within a row, cards left to right. Slot index = reading order (row by row).
//   Age I    2 3 4 5 6           a pyramid opening downwards
//   Age II   6 5 4 3 2           the reverse
//   Age III  2 3 4 2 4 3 2       tall and narrow; the row of two sits over the gaps
// A card is covered by every card in the next row down that overlaps it (|x difference| = 0.5).
// Rows alternate face up and face down, starting face up at the top. The bottom row is face up and accessible.

import type { Age } from '../../types/duel'

export interface ShapeSlot { row: number; x: number }

const row = (r: number, xs: number[]): ShapeSlot[] => xs.map(x => ({ row: r, x }))

export const AGE_SHAPES: Record<Age, ShapeSlot[]> = {
  1: [
    ...row(0, [2, 3]),
    ...row(1, [1.5, 2.5, 3.5]),
    ...row(2, [1, 2, 3, 4]),
    ...row(3, [0.5, 1.5, 2.5, 3.5, 4.5]),
    ...row(4, [0, 1, 2, 3, 4, 5]),
  ],
  2: [
    ...row(0, [0, 1, 2, 3, 4, 5]),
    ...row(1, [0.5, 1.5, 2.5, 3.5, 4.5]),
    ...row(2, [1, 2, 3, 4]),
    ...row(3, [1.5, 2.5, 3.5]),
    ...row(4, [2, 3]),
  ],
  3: [
    ...row(0, [1, 2]),
    ...row(1, [0.5, 1.5, 2.5]),
    ...row(2, [0, 1, 2, 3]),
    ...row(3, [0.5, 2.5]),
    ...row(4, [0, 1, 2, 3]),
    ...row(5, [0.5, 1.5, 2.5]),
    ...row(6, [1, 2]),
  ],
}

/** Cards across at the widest row, and rows down. */
export const AGE_SPAN: Record<Age, { cols: number; rows: number }> = { 1: { cols: 6, rows: 5 }, 2: { cols: 6, rows: 5 }, 3: { cols: 4, rows: 7 } }

/** For each slot, the slots in the next row that cover it. */
export function coverMap(age: Age): number[][] {
  const s = AGE_SHAPES[age]
  return s.map(a => s.map((b, j) => (b.row === a.row + 1 && Math.abs(b.x - a.x) === 0.5 ? j : -1)).filter(j => j >= 0))
}

/** Face up at the start of the Age: even rows (0, 2, 4, 6). */
export const startsFaceUp = (slot: ShapeSlot) => slot.row % 2 === 0

/** Which slots can be taken now: not taken, and every slot covering it already taken. */
export function accessible(age: Age, taken: boolean[]): boolean[] {
  const cover = coverMap(age)
  return cover.map((c, i) => !taken[i] && c.every(j => taken[j]))
}

/** Pixel layout of a structure for a card size and gaps: each slot's top-left, and the whole box. */
export function structureLayout(age: Age, w: number, h: number, gapX = 4, step = Math.round(h * 0.5)) {
  const s = AGE_SHAPES[age]
  const { cols, rows } = AGE_SPAN[age]
  const pitch = w + gapX
  return {
    width: cols * pitch - gapX,
    height: (rows - 1) * step + h,
    slots: s.map(p => ({ left: Math.round(p.x * pitch), top: p.row * step })),
  }
}
