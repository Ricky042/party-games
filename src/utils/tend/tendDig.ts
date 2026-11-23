// Tend "Valley Road": what the Woods and Mines stops show on the scratch card, worked out from the sheet. Pure and
// read-only: digging is still tendTask dig() through usePlay's tapDig; this says how a square looks now (open, can be
// dug, reachable but too dear, covered), what a find is drawn with and where it travels when it is scratched off.
import type { TendSheet } from '../../types/tend'
import { actionCost, canReveal, isRevealed, SCRATCH_COLS, type ScratchArea, type ScratchCell } from './tendScratch'

export type DigLook = 'open' | 'can' | 'reachable' | 'covered'

/**
 * How a square looks. `left` is the running task's actions (null with no Chop or Mine task here): 'can' is a square
 * that can be dug now and paid for; 'reachable' could be dug but costs more than is left (or no task runs).
 */
export function digLook(sheet: TendSheet, area: ScratchArea, r: number, c: number, left: number | null): DigLook {
  if (isRevealed(sheet, area, r, c)) return 'open'
  if (!canReveal(sheet, area, r, c)) return 'covered'
  return left !== null && left >= actionCost(r) ? 'can' : 'reachable'
}

/** How many squares of an area are open. */
export const openCount = (sheet: TendSheet, area: ScratchArea): number => sheet.scratch[area].split('').filter((v) => v === '1').length

/** Squares (as indexes r * 7 + c) open in `after` that were covered in `before`. */
export function newlyOpened(before: string, after: string): number[] {
  const out: number[] = []
  for (let i = 0; i < after.length; i++) if (after[i] === '1' && before[i] !== '1') out.push(i)
  return out
}

/** Where a find travels when scratched off: goods to the hand, extra actions to the task card (a square with the level-up arrow also sends an arrow to the Shop stop). */
export type FindTo = 'hand' | 'shop' | 'task' | null

/** Each find: its drawing (a valley icon id), its spoken name and where it goes. */
export const FIND: Record<ScratchCell, { icon: string | null; name: string; to: FindTo }> = {
  w: { icon: 'wood', name: 'a log', to: 'hand' },
  s: { icon: 'exo-wood', name: 'a stump', to: 'hand' },
  f: { icon: 'fossil', name: 'a fossil', to: 'hand' },
  b: { icon: 'bone', name: 'a bone', to: 'hand' },
  j: { icon: 'pink-jar', name: 'a jar of sap', to: 'hand' },
  o: { icon: 'geode', name: 'a geode', to: 'hand' },
  r: { icon: 'blue-rock', name: 'a teal rock', to: 'hand' },
  n: { icon: 'orange-rock', name: 'an orange ore', to: 'hand' },
  p: { icon: 'purple-crystal', name: 'a blue crystal', to: 'hand' },
  g: { icon: 'blue-gem', name: 'a blue gem', to: 'hand' },
  e: { icon: 'orange-shell', name: 'an orange shell', to: 'hand' },
  a: { icon: 'rainbow-rock', name: 'a rainbow rock', to: 'hand' },
  '1': { icon: 'plus1', name: '+1 action', to: 'task' },
  '2': { icon: 'plus2', name: '+2 actions', to: 'task' },
}

/** A square's index on the card and back. */
export const digIndex = (r: number, c: number) => r * SCRATCH_COLS + c
export const digCell = (i: number): [number, number] => [Math.floor(i / SCRATCH_COLS), i % SCRATCH_COLS]
