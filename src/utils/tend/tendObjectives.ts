// Tend: scoring of the 27 season objective cards. Each card is a function from a player's sheet to points.
// Readings that the printed text leaves open (see docs/games/tend.md "Unconfirmed"): a "type of good" is a family
// (farm, mining, fish, social, badge); an "edge" is a square on the manifest's outer rim; "neighbor request completed"
// is a crossed box on either neighbor track; "medal" is a completed badge line; an "empty area" is a group of empty
// squares joined side to side.
import { OBJECTIVE_CARDS } from '../../data/tend/objectives'
import { MANIFEST_STALLS } from '../../data/tend/sheets'
import type { TendFamily } from '../../types/tendData'
import type { TendSheet } from '../../types/tend'
import { unlockCount } from './tendAreas'
import { MANIFEST_COLS, MANIFEST_ROWS, completedColumns, completedRows } from './tendShapes'
import { decodeManifest, earnedBadges, energyBarsOwned, fishingLocations, placedGoods, sheetMetrics } from './tendSheet'

const ALL_FAMILIES: TendFamily[] = ['farm', 'mining', 'fish', 'social', 'badge']
const stallOfCol = (c: number) => MANIFEST_STALLS.findIndex((s) => c >= s.cols[0] && c <= s.cols[1])
const ones = (s: string) => s.split('1').length - 1

/** Sizes of the groups of empty manifest squares (side-joined). */
export function emptyAreaSizes(sheet: TendSheet): number[] {
  const m = decodeManifest(sheet.manifest)
  const seen = m.map((row) => row.map(() => false))
  const sizes: number[] = []
  for (let r = 0; r < MANIFEST_ROWS; r++) for (let c = 0; c < MANIFEST_COLS; c++) {
    if (m[r][c] || seen[r][c]) continue
    let n = 0
    const stack: Array<[number, number]> = [[r, c]]
    seen[r][c] = true
    while (stack.length) {
      const [y, x] = stack.pop()!
      n++
      for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ny = y + dy, nx = x + dx
        if (ny < 0 || nx < 0 || ny >= MANIFEST_ROWS || nx >= MANIFEST_COLS || m[ny][nx] || seen[ny][nx]) continue
        seen[ny][nx] = true
        stack.push([ny, nx])
      }
    }
    sizes.push(n)
  }
  return sizes
}

const stallFamilies = (sheet: TendSheet, stall: number): Set<TendFamily> => {
  const out = new Set<TendFamily>()
  const m = decodeManifest(sheet.manifest)
  const [c0, c1] = MANIFEST_STALLS[stall].cols
  for (let r = 0; r < MANIFEST_ROWS; r++) for (let c = c0; c <= c1; c++) if (m[r][c]) out.add(m[r][c] as TendFamily)
  return out
}

const stallFull = (sheet: TendSheet, stall: number): boolean => {
  const m = decodeManifest(sheet.manifest)
  const [c0, c1] = MANIFEST_STALLS[stall].cols
  for (let r = 0; r < MANIFEST_ROWS; r++) for (let c = c0; c <= c1; c++) if (!m[r][c]) return false
  return true
}

const edgeFilled = (sheet: TendSheet, edge: 'left' | 'right' | 'top' | 'bottom'): boolean => {
  const m = decodeManifest(sheet.manifest)
  if (edge === 'left') return m.every((row) => !!row[0])
  if (edge === 'right') return m.every((row) => !!row[MANIFEST_COLS - 1])
  const row = m[edge === 'top' ? 0 : MANIFEST_ROWS - 1]
  return row.every((b) => !!b)
}

const goodsOfSize = (sheet: TendSheet, test: (n: number) => boolean) => placedGoods(sheet).filter((g) => test(g.cells.length)).length
const emptyOfSize = (sheet: TendSheet, size: number) => emptyAreaSizes(sheet).filter((n) => n === size).length
const levels = (sheet: TendSheet) => sheet.chop + sheet.mine

const SCORERS: Record<string, (s: TendSheet) => number> = {
  'obj-s1-left-sampler': (s) => 6 * stallFamilies(s, 0).size,
  'obj-s1-socialite': (s) => 3 * (ones(s.left) + ones(s.right)),
  'obj-s1-edges': (s) => {
    const m = decodeManifest(s.manifest)
    let n = 0
    for (let r = 0; r < MANIFEST_ROWS; r++) for (let c = 0; c < MANIFEST_COLS; c++) {
      if (m[r][c] && (r === 0 || c === 0 || r === MANIFEST_ROWS - 1 || c === MANIFEST_COLS - 1)) n++
    }
    return 2 * n
  },
  'obj-s1-medal-bonus': (s) => 5 * Object.values(sheetMetrics(s).medals).reduce((a, b) => a + b, 0),
  'obj-s1-spacer': (s) => 4 * emptyOfSize(s, 1),
  'obj-s1-cruncher': (s) => 4 * energyBarsOwned(s),
  'obj-s1-clearer': (s) => 2 * levels(s),
  'obj-s1-wide-spacer': (s) => 5 * emptyOfSize(s, 2),
  'obj-s1-loner': (s) => 3 * goodsOfSize(s, (n) => n === 1),
  'obj-s2-cross-over': (s) => 4 * placedGoods(s).filter((g) => new Set(g.cells.map(([, c]) => stallOfCol(c))).size > 1).length,
  'obj-s2-minimalist': (s) => 6 * emptyOfSize(s, 3),
  'obj-s2-moderate': (s) => 4 * goodsOfSize(s, (n) => n === 3),
  'obj-s2-center-sampler': (s) => 3 * stallFamilies(s, 1).size,
  'obj-s2-animal-handler': (s) =>
    5 * (['animal-s', 'animal-m', 'animal-l'].filter((a) => unlockCount(s, a) > 0).length + fishingLocations(s).filter((l) => l !== 'pond').length),
  'obj-s2-organizer': (s) => 8 * completedColumns(decodeManifest(s.manifest)).length,
  'obj-s2-merit-earner': (s) => 5 * earnedBadges(s).length,
  'obj-s2-shrimp': (s) => 4 * goodsOfSize(s, (n) => n === 2),
  'obj-s2-borders': (s) => (edgeFilled(s, 'left') && edgeFilled(s, 'right') ? 15 : 0),
  'obj-s3-righty': (s) => (stallFull(s, 2) ? 20 : 0),
  'obj-s3-variety-pack': (s) => 12 * MANIFEST_STALLS.filter((_, i) => ALL_FAMILIES.every((f) => stallFamilies(s, i).has(f))).length,
  'obj-s3-true-friend': (s) => 10 * [s.left, s.right].filter((t) => t === '1'.repeat(8)).length,
  'obj-s3-centrist': (s) => (stallFull(s, 1) ? 20 : 0),
  'obj-s3-biggen': (s) => 4 * goodsOfSize(s, (n) => n >= 4),
  'obj-s3-cargo-master': (s) => 8 * completedRows(decodeManifest(s.manifest)).length,
  'obj-s3-lefty': (s) => (stallFull(s, 0) ? 20 : 0),
  'obj-s3-packed': (s) => (['left', 'right', 'top', 'bottom'] as const).every((e) => edgeFilled(s, e)) ? 20 : 0,
  'obj-s3-seasoned-worker': (s) => levels(s),
}

/** Points a sheet scores on one objective card (0 for an unknown id). */
export function objectiveScore(id: string, sheet: TendSheet): number {
  return SCORERS[id]?.(sheet) ?? 0
}

/** Objective cards of one season. */
export const objectivesOfSeason = (season: 1 | 2 | 3) => OBJECTIVE_CARDS.filter((c) => c.season === season)

/** A season's scoring: one objective drawn for that season, scored for each sheet. */
export function seasonScore(season: 1 | 2 | 3, objectiveId: string, sheet: TendSheet): number {
  const card = OBJECTIVE_CARDS.find((c) => c.id === objectiveId)
  return card && card.season === season ? objectiveScore(objectiveId, sheet) : 0
}

export const OBJECTIVE_IDS_WITH_SCORER = Object.keys(SCORERS)
