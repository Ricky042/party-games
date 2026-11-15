// Tend: a player's sheets as a whole. A fresh sheet, tracks, neighbor gifts, energy bars, the cargo manifest,
// selling goods, scoring and the numbers task-card conditions ask about. Pure: sheet in, sheet out (or null if illegal).
import {
  CHOP_TRACK, FARM_COLS, FARM_PRINTED_FENCES, FARM_PRINTED_TILLED, FARM_ROWS, LEFT_NEIGHBOR_TRACK, MANIFEST_ROW_TASKS,
  MANIFEST_STALLS, MINE_TRACK, RIGHT_NEIGHBOR_TRACK, TEND_AREAS,
} from '../../data/tend/sheets'
import { TEND_ITEM_BY_ID } from '../../data/tend/items'
import type { TendFamily, TendTask } from '../../types/tendData'
import type { TendSheet } from '../../types/tend'
import { completedLines, unlockCount } from './tendAreas'
import type { TendMetrics } from './tendConditions'
import {
  MANIFEST_COLS, MANIFEST_ROWS, completedColumns, completedRows, coveredBoxes, orientations, placeShape, shapeCells,
  type Cell, type Manifest, type ManifestBox,
} from './tendShapes'

// ---------------------------------------------------------------- a fresh sheet

const FAMILY_CODE: Record<TendFamily, string> = { farm: 'f', mining: 'm', fish: 'h', social: 's', badge: 'b' }
const CODE_FAMILY: Record<string, TendFamily> = { f: 'farm', m: 'mining', h: 'fish', s: 'social', b: 'badge' }

export function decodeManifest(rows: string[]): Manifest {
  return Array.from({ length: MANIFEST_ROWS }, (_, r) =>
    Array.from({ length: MANIFEST_COLS }, (_, c): ManifestBox => CODE_FAMILY[rows[r]?.[c] ?? ''] ?? ''))
}
export const encodeManifest = (m: Manifest): string[] => m.map((row) => row.map((b) => (b ? FAMILY_CODE[b] : '.')).join(''))

function printedFarm(): string[] {
  const g = Array.from({ length: FARM_ROWS }, () => Array<string>(FARM_COLS).fill('.'))
  for (const [r, c] of FARM_PRINTED_FENCES) g[r][c] = '='
  for (const [r, c] of FARM_PRINTED_TILLED) g[r][c] = '~'
  return g.map((row) => row.join(''))
}

export function newSheet(): TendSheet {
  return {
    marks: {},
    farm: printedFarm(),
    dice: {},
    trellis: {},
    chop: 0,
    mine: 0,
    left: '0'.repeat(8),
    right: '0'.repeat(8),
    energy: '000',
    manifest: encodeManifest(decodeManifest([])),
    rowsPaid: '0'.repeat(MANIFEST_ROWS),
    goods: {},
    scratch: { seed: 0, woods: '0'.repeat(49), mines: '0'.repeat(49) },
    locations: {},
    doubled: '',
  }
}

/** Rebuild what Firebase drops (empty maps, empty strings) and repair anything malformed. */
export function normalizeSheet(raw: Partial<TendSheet> | null | undefined): TendSheet {
  const base = newSheet()
  if (!raw) return base
  const str = (v: unknown, len: number, fill: string) => (typeof v === 'string' && v.length === len ? v : fill.repeat(len))
  const farm = Array.from({ length: FARM_ROWS }, (_, r) => {
    const row = Array.isArray(raw.farm) ? raw.farm[r] : (raw.farm as Record<string, string> | undefined)?.[r]
    return typeof row === 'string' && row.length === FARM_COLS ? row : base.farm[r]
  })
  const manifestRaw = raw.manifest as unknown
  const manifest = Array.from({ length: MANIFEST_ROWS }, (_, r) => {
    const row = Array.isArray(manifestRaw) ? manifestRaw[r] : (manifestRaw as Record<string, string> | undefined)?.[r]
    return typeof row === 'string' && row.length === MANIFEST_COLS ? row : '.'.repeat(MANIFEST_COLS)
  })
  return {
    marks: { ...(raw.marks ?? {}) },
    farm,
    dice: { ...(raw.dice ?? {}) },
    trellis: { ...(raw.trellis ?? {}) },
    chop: Math.max(0, Math.min(10, raw.chop ?? 0)),
    mine: Math.max(0, Math.min(10, raw.mine ?? 0)),
    left: str(raw.left, 8, '0'),
    right: str(raw.right, 8, '0'),
    energy: str(raw.energy, 3, '0'),
    manifest,
    rowsPaid: str(raw.rowsPaid, MANIFEST_ROWS, '0'),
    goods: { ...(raw.goods ?? {}) },
    scratch: {
      seed: typeof raw.scratch?.seed === 'number' ? raw.scratch.seed : 0,
      woods: str(raw.scratch?.woods, 49, '0'),
      mines: str(raw.scratch?.mines, 49, '0'),
    },
    locations: { ...(raw.locations ?? {}) },
    doubled: raw.doubled ?? '',
  }
}

// ---------------------------------------------------------------- tracks, gifts, energy

/** Chop or mine level up: cross the next box. Returns the good printed there ('coin' for a coin). */
export function levelUp(sheet: TendSheet, which: 'chop' | 'mine'): { sheet: TendSheet; good: string } | null {
  const track = which === 'chop' ? CHOP_TRACK : MINE_TRACK
  const lvl = sheet[which]
  if (lvl >= track.length) return null
  return { sheet: { ...sheet, [which]: lvl + 1 }, good: track[lvl] }
}

/** Gift a neighbor card: cross `bonus` boxes of that side's track; the goods printed in them are gained at once. */
export function giftNeighbor(sheet: TendSheet, side: 'left' | 'right', bonus: number): { sheet: TendSheet; goods: string[] } {
  const track = side === 'left' ? LEFT_NEIGHBOR_TRACK : RIGHT_NEIGHBOR_TRACK
  const chars = sheet[side].split('')
  const goods: string[] = []
  for (let i = 0; i < chars.length && goods.length < bonus; i++) {
    if (chars[i] === '0') { chars[i] = '1'; goods.push(track[i]) }
  }
  return { sheet: { ...sheet, [side]: chars.join('') }, goods }
}

export const energyBarsOwned = (sheet: TendSheet) => [1, 2, 3].filter((n) => unlockCount(sheet, `energy-${n}`) > 0).length
export const energyUsesLeft = (sheet: TendSheet) =>
  [1, 2, 3].reduce((n, b) => n + (unlockCount(sheet, `energy-${b}`) > 0 ? 2 - Number(sheet.energy[b - 1]) : 0), 0)

/** Spend one energy bar use (+1 action for the current task; only one per task, which the caller enforces). */
export function useEnergy(sheet: TendSheet): TendSheet | null {
  for (let b = 1; b <= 3; b++) {
    const used = Number(sheet.energy[b - 1])
    if (unlockCount(sheet, `energy-${b}`) > 0 && used < 2) {
      const e = sheet.energy.split('')
      e[b - 1] = String(used + 1)
      return { ...sheet, energy: e.join('') }
    }
  }
  return null
}

/** Actions a task gives: 1, +1 for the upgraded tool, +1 for an energy bar if `withEnergy`. Fish also gets lures. */
export function actionsFor(sheet: TendSheet, task: TendTask, withEnergy: boolean): number {
  const tool = task === 'fish'
    ? (unlockCount(sheet, 'lure-a') + unlockCount(sheet, 'lure-b') > 0 ? 1 : 0)
    : unlockCount(sheet, `tools-${task}`) > 0 ? 1 : 0
  return 1 + tool + (withEnergy ? 1 : 0)
}

export function fishingRod(sheet: TendSheet): 'base' | 'rod-1' | 'rod-2' {
  return unlockCount(sheet, 'rod-2') > 0 ? 'rod-2' : unlockCount(sheet, 'rod-1') > 0 ? 'rod-1' : 'base'
}

export function fishingLocations(sheet: TendSheet): Array<'pond' | 'river' | 'lake' | 'grotto'> {
  const out: Array<'pond' | 'river' | 'lake' | 'grotto'> = ['pond']
  if (unlockCount(sheet, 'river') > 0) out.push('river')
  if (sheet.locations.lake) out.push('lake')
  if (sheet.locations.grotto) out.push('grotto')
  return out
}

// ---------------------------------------------------------------- goods: sell or place

export const sellValue = (itemId: string): number => TEND_ITEM_BY_ID[itemId]?.coins ?? 0

const norm = (cells: Cell[]) => {
  const r0 = Math.min(...cells.map((c) => c[0]))
  const c0 = Math.min(...cells.map((c) => c[1]))
  return cells.map(([r, c]) => `${r - r0},${c - c0}`).sort().join(';')
}

/** Place a good in the manifest on exactly these squares (a rotation or flip of its printed shape). Null if illegal. */
export function placeGood(sheet: TendSheet, itemId: string, cells: Cell[]): TendSheet | null {
  const item = TEND_ITEM_BY_ID[itemId]
  if (!item || !item.shape || item.family === 'wood') return null
  const shapeCellsN = shapeCells(item.shape).length
  if (cells.length !== shapeCellsN) return null
  const want = new Set(orientations(item.shape).map((o) => norm(o)))
  if (!want.has(norm(cells))) return null
  const placed = placeShape(decodeManifest(sheet.manifest), cells, item.family)
  if (!placed) return null
  const sorted = [...cells].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const goods = { ...sheet.goods, [`${sorted[0][0]}_${sorted[0][1]}`]: `${itemId}|${sorted.map(([r, c]) => `${r},${c}`).join(';')}` }
  return { ...sheet, manifest: encodeManifest(placed), goods }
}

export interface PlacedGood { itemId: string; family: TendFamily; cells: Cell[] }

/** The goods placed in the manifest, read back from the sheet. */
export function placedGoods(sheet: TendSheet): PlacedGood[] {
  const out: PlacedGood[] = []
  for (const v of Object.values(sheet.goods)) {
    const [itemId, rest] = v.split('|')
    const item = TEND_ITEM_BY_ID[itemId]
    if (!item || !rest || item.family === 'wood') continue
    out.push({ itemId, family: item.family, cells: rest.split(';').map((p) => p.split(',').map(Number) as Cell) })
  }
  return out
}

/** Rows newly complete and not yet claimed: each gives one free task of the row's printed kind. */
export function claimRowTasks(sheet: TendSheet): { sheet: TendSheet; tasks: TendTask[] } {
  const paid = sheet.rowsPaid.split('')
  const tasks: TendTask[] = []
  for (const r of completedRows(decodeManifest(sheet.manifest))) {
    if (paid[r] === '0') { paid[r] = '1'; tasks.push(MANIFEST_ROW_TASKS[r]) }
  }
  return { sheet: { ...sheet, rowsPaid: paid.join('') }, tasks }
}

// ---------------------------------------------------------------- scoring

/** Points of each stall: every filled box is worth 1, except boxes of the stall's family, worth its printed value. */
export function stallScores(sheet: TendSheet): number[] {
  const m = decodeManifest(sheet.manifest)
  return MANIFEST_STALLS.map((s) => {
    let pts = 0
    for (let r = 0; r < MANIFEST_ROWS; r++) {
      for (let c = s.cols[0]; c <= s.cols[1]; c++) {
        const b = m[r][c]
        if (b) pts += b === s.family ? s.value : 1
      }
    }
    return pts
  })
}

export function earnedBadges(sheet: TendSheet): Array<{ id: string; points: number }> {
  return TEND_AREAS.filter((a) => a.badge && completedLines(sheet, a) >= 2).map((a) => ({ id: a.id, points: a.badge!.points }))
}

/** Badge points; the Seasoned Explorer doubles one earned badge (the one chosen, else the best). */
export function badgePoints(sheet: TendSheet): number {
  const badges = earnedBadges(sheet)
  const total = badges.reduce((n, b) => n + b.points, 0)
  if (!TEND_AREAS.some((a) => a.id === 'explorer' && completedLines(sheet, a) > 0)) return total
  const chosen = badges.find((b) => b.id === sheet.doubled)
  const best = chosen ?? badges.reduce<{ id: string; points: number } | null>((m, b) => (!m || b.points > m.points ? b : m), null)
  return total + (best?.points ?? 0)
}

const countOnes = (s: string) => s.split('1').length - 1

/** 3 points for each of your crossed boxes that the neighbor's matching track lacks (all of them if there is no neighbor). */
export function neighborPoints(sheet: TendSheet, leftNeighbor: TendSheet | null, rightNeighbor: TendSheet | null, solo = false): number {
  if (solo) return 3 * (countOnes(sheet.left) + countOnes(sheet.right))
  let pts = 0
  for (let i = 0; i < 8; i++) {
    if (sheet.left[i] === '1' && leftNeighbor?.right[i] !== '1') pts += 3
    if (sheet.right[i] === '1' && rightNeighbor?.left[i] !== '1') pts += 3
  }
  return pts
}

// ---------------------------------------------------------------- what task cards ask about

export function sheetMetrics(sheet: TendSheet): TendMetrics {
  const m = decodeManifest(sheet.manifest)
  let boxesFarm = 0, boxesMining = 0, boxesFish = 0
  for (const row of m) for (const b of row) {
    if (b === 'farm') boxesFarm++
    else if (b === 'mining') boxesMining++
    else if (b === 'fish') boxesFish++
  }
  const medals = { woods: 0, mines: 0, fishing: 0, plants: 0, animals: 0, generalist: 0 }
  let projects = 0
  const groups = { basicWoods: false, basicMines: false, advWoods: false, advMines: false, fishing: false, plants: false, animals: false }
  for (const a of TEND_AREAS.filter((x) => x.sheet === 'cargo')) {
    const done = completedLines(sheet, a)
    projects += done
    if (!a.badge) continue
    medals[a.badge.group] += done
    if (done >= 2) {
      const g = a.badge.group
      if (g === 'woods') groups[a.badge.advanced ? 'advWoods' : 'basicWoods'] = true
      else if (g === 'mines') groups[a.badge.advanced ? 'advMines' : 'basicMines'] = true
      else if (g === 'fishing' || g === 'plants' || g === 'animals') groups[g] = true
    }
  }
  const tilled = sheet.farm.reduce((n, row) => n + row.split('~').length - 1, 0)
  const animals = unlockCount(sheet, 'animal-s') + unlockCount(sheet, 'animal-m') + unlockCount(sheet, 'animal-l')
  return {
    chopLevels: sheet.chop,
    mineLevels: sheet.mine,
    animals,
    trellises: unlockCount(sheet, 'trellis'),
    tilled,
    cargoColumns: completedColumns(m).length,
    cargoRows: completedRows(m).length,
    cargoBoxes: coveredBoxes(m),
    boxesFarm,
    boxesMining,
    boxesFish,
    neighborRewards: countOnes(sheet.left) + countOnes(sheet.right),
    energyBars: energyBarsOwned(sheet),
    rod: unlockCount(sheet, 'rod-1') + unlockCount(sheet, 'rod-2') > 0,
    lure: unlockCount(sheet, 'lure-a') + unlockCount(sheet, 'lure-b') > 0,
    river: unlockCount(sheet, 'river') > 0,
    lake: !!sheet.locations.lake,
    grotto: !!sheet.locations.grotto,
    upgradedEquipment: ['tend', 'chop', 'mine'].filter((t) => unlockCount(sheet, `tools-${t}`) > 0).length,
    badges: earnedBadges(sheet).length,
    projects,
    medals,
    badgeGroups: groups,
  }
}
