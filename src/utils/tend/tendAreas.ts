// Tend: crossing out the printed cost boxes (trellis, animals, upgrades, projects, badges). Pure: sheet in, sheet out.
// A good is spent on one slot of one line; a line crossed out completely gives its reward once.
import { TEND_AREAS, TEND_AREA_BY_ID } from '../../data/tend/sheets'
import type { TendCostArea, TendLineReward } from '../../types/tendData'
import type { TendSheet } from '../../types/tend'

export const slotCount = (a: TendCostArea) => a.lines.reduce((n, l) => n + l.slots.length, 0)

export function lineStart(a: TendCostArea, line: number) {
  let s = 0
  for (let i = 0; i < line; i++) s += a.lines[i].slots.length
  return s
}

export const emptyMarks = (a: TendCostArea) => '0'.repeat(slotCount(a))

export function areaMarks(sheet: TendSheet, a: TendCostArea): string {
  const m = sheet.marks[a.id]
  return m && m.length === slotCount(a) ? m : emptyMarks(a)
}

export function lineFilled(sheet: TendSheet, a: TendCostArea, line: number): number {
  const s = lineStart(a, line)
  return areaMarks(sheet, a).slice(s, s + a.lines[line].slots.length).split('1').length - 1
}

export const lineDone = (sheet: TendSheet, a: TendCostArea, line: number) => lineFilled(sheet, a, line) === a.lines[line].slots.length

export function completedLines(sheet: TendSheet, a: TendCostArea): number {
  return a.lines.reduce((n, _l, i) => n + (lineDone(sheet, a, i) ? 1 : 0), 0)
}

/** How many times an unlock key has been earned ('animal-s' can be 4; 'rod-1' is 0 or 1). */
export function unlockCount(sheet: TendSheet, key: string): number {
  let n = 0
  for (const a of TEND_AREAS) {
    a.lines.forEach((l, i) => { if (l.reward.unlock === key && lineDone(sheet, a, i)) n++ })
  }
  return n
}

/** The slot a good would fill in a line, or -1. 'wild' fills any item slot of a badge project. */
function slotFor(sheet: TendSheet, a: TendCostArea, line: number, good: string): number {
  const marks = areaMarks(sheet, a)
  const s = lineStart(a, line)
  const slots = a.lines[line].slots
  for (let j = 0; j < slots.length; j++) {
    if (marks[s + j] !== '0') continue
    if (slots[j] === good) return j
    if (good === 'wild' && a.badge && slots[j] !== 'coin') return j
  }
  return -1
}

/** A line that takes no more boxes: crossed out, or the other line of a choose-one area is started. */
export function blocked(sheet: TendSheet, a: TendCostArea, line: number): boolean {
  if (lineDone(sheet, a, line)) return true
  if (a.exclusive) return a.lines.some((_l, i) => i !== line && lineFilled(sheet, a, i) > 0)
  return false
}

export interface OpenSlot { areaId: string; line: number }

/** Every line a good could go into right now. */
export function openSlots(sheet: TendSheet, good: string): OpenSlot[] {
  const out: OpenSlot[] = []
  for (const a of TEND_AREAS) {
    a.lines.forEach((_l, i) => {
      if (!blocked(sheet, a, i) && slotFor(sheet, a, i, good) >= 0) out.push({ areaId: a.id, line: i })
    })
  }
  return out
}

export interface SpendResult { sheet: TendSheet; reward?: TendLineReward }

/** Cross out one slot of a line with a good. Null when it does not fit. */
export function spendOn(sheet: TendSheet, areaId: string, line: number, good: string): SpendResult | null {
  const a = TEND_AREA_BY_ID[areaId]
  if (!a || line < 0 || line >= a.lines.length) return null
  if (blocked(sheet, a, line)) return null
  const j = slotFor(sheet, a, line, good)
  if (j < 0) return null
  const marks = areaMarks(sheet, a)
  const at = lineStart(a, line) + j
  const next: TendSheet = { ...sheet, marks: { ...sheet.marks, [a.id]: marks.slice(0, at) + '1' + marks.slice(at + 1) } }
  return lineDone(next, a, line) ? { sheet: next, reward: a.lines[line].reward } : { sheet: next }
}
