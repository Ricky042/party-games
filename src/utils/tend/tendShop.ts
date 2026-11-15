// Tend "Valley Road": what the Commissary (the Shop stop) and the sheets show, worked out from the sheet. Pure, and
// read-only: crossing a box is still usePlay's crossBox (tendAreas spendOn); this only says which boxes the hand can pay
// now, which tray good would pay a line, how a long line wraps into rows, and the numbers a task card's condition asks for.
import type { TendCondition, TendCostArea } from '../../types/tendData'
import type { TendSheet } from '../../types/tend'
import { areaMarks, blocked, lineStart } from './tendAreas'
import { payment } from './tendCross'
import type { TendMetrics } from './tendConditions'

/** The slots of a line (by index within the line) that a good in hand could cross right now. */
export function payableSlots(sheet: TendSheet, tray: string[], area: TendCostArea, line: number): number[] {
  if (blocked(sheet, area, line)) return []
  const marks = areaMarks(sheet, area)
  const s = lineStart(area, line)
  return area.lines[line].slots.map((_g, i) => i).filter((i) => marks[s + i] === '0' && !!payment(tray, area, area.lines[line].slots[i]))
}

/**
 * What crossBox would spend on a line, in the same order it looks: the first open slot a good in hand pays, and that
 * good's place in the tray. Null when nothing in hand pays (Edit then crosses the next box with nothing spent).
 */
export function linePayment(sheet: TendSheet, tray: string[], area: TendCostArea, line: number): { slot: number; from: number; good: string } | null {
  if (blocked(sheet, area, line)) return null
  const marks = areaMarks(sheet, area)
  const s = lineStart(area, line)
  const slots = area.lines[line].slots
  for (let i = 0; i < slots.length; i++) {
    if (marks[s + i] !== '0') continue
    const pay = payment(tray, area, slots[i])
    if (pay) return { slot: i, from: pay.index, good: tray[pay.index] }
  }
  return null
}

/** Slot indexes (within the area) that are crossed in `after` but were open in `before`. */
export function newlyCrossed(before: string, after: string): number[] {
  const out: number[] = []
  for (let i = 0; i < after.length; i++) if (after[i] === '1' && before[i] !== '1') out.push(i)
  return out
}

/** A line of boxes in rows on a shopfront: up to `max` a row, a longer line split as evenly as it goes (6 is 3 + 3, 8 is 4 + 4). */
export function lineRows(n: number, max = 4): number[] {
  if (n <= max) return [n]
  const rows = Math.ceil(n / max)
  const base = Math.floor(n / rows)
  const extra = n - base * rows
  return Array.from({ length: rows }, (_v, i) => base + (i < extra ? 1 : 0))
}

/** How far a player is towards a task card's condition ("you have 2"), or null where the card's text isn't modelled. */
export function conditionHave(c: TendCondition, m: TendMetrics): number | null {
  switch (c.kind) {
    case 'chopLevels': return m.chopLevels
    case 'mineLevels': return m.mineLevels
    case 'animals': return m.animals
    case 'trellises': return m.trellises
    case 'cargoColumns': return m.cargoColumns
    case 'cargoBoxes': return m.cargoBoxes
    case 'neighborRewards': return m.neighborRewards
    case 'energyBars': return m.energyBars
    case 'rodUpgrade': return m.rod ? 1 : 0
    case 'other': return null
  }
}
