// Tend: the scratch-off card (woods and mines, 7 wide and 8 tall each, 4 rows to a layer). The printed cards are 100 fixed layouts we can't copy, so
// each sheet gets a random layout made from a seed (same seed, same card). Every layout has a route from the top row to
// the bottom row (the printed "fastest route"), so Lake and Grotto fishing can always be unlocked.
// Rules (rulebook): reveal a square in the top row or beside a revealed one; the top half costs 1 action, the bottom 2;
// the reward is collected on reveal. The finds of each half are counted from the user's printed card.
import type { TendSheet } from '../../types/tend'

export const SCRATCH_COLS = 7
export const SCRATCH_ROWS = 8
export const SCRATCH_CELLS = SCRATCH_COLS * SCRATCH_ROWS
export const TOP_ROWS = 4
export type ScratchArea = 'woods' | 'mines'

/** What a square hides, one letter each. Finds: w log, s stump, f fossil (brown holey rock), b bone, j jar (sap), o geode
 *  (blue swirl rock); mines only: r teal rock, n orange ore, p blue crystal chunk, g small crystals (blue gem), e orange
 *  shell, a rainbow rock. 1 and 2 are extra actions. A square with the level-up arrow is the same letter in capitals
 *  (W, F, ...): it is a find AND a step up the Chop or Mine track; extra actions never carry the arrow. */
export type ScratchCell = 'w' | 's' | 'f' | 'b' | 'j' | 'o' | 'r' | 'n' | 'p' | 'g' | 'e' | 'a' | '1' | '2'

/** A card character as a find and whether it carries the level-up arrow. */
export const cellOf = (ch: string): { cell: ScratchCell; up: boolean } => ({ cell: ch.toLowerCase() as ScratchCell, up: ch !== ch.toLowerCase() })

export interface ScratchCard { woods: string[]; mines: string[]; woodsPath: Array<[number, number]>; minesPath: Array<[number, number]> }

/** Small seeded generator (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The printed "quickest route": from a top-row square near the middle, down one row at a time, never leaving the middle
 *  three columns, ending in the bottom row. It always jogs sideways at least twice (once in each half, a third time half the
 *  time), so it can never be walked straight down one column. */
function makePath(rand: () => number): Array<[number, number]> {
  const mid = Math.floor(SCRATCH_COLS / 2)
  const jogRows = new Set<number>()
  jogRows.add(Math.floor(rand() * TOP_ROWS)) // a jog among rows 1-4
  jogRows.add(TOP_ROWS + Math.floor(rand() * (SCRATCH_ROWS - 1 - TOP_ROWS))) // and one among rows 5-7
  if (rand() < 0.5) jogRows.add(Math.floor(rand() * (SCRATCH_ROWS - 1))) // sometimes a third
  const path: Array<[number, number]> = []
  let c = mid + (rand() < 0.5 ? 0 : rand() < 0.5 ? -1 : 1)
  for (let r = 0; r < SCRATCH_ROWS; r++) {
    path.push([r, c])
    if (r < SCRATCH_ROWS - 1 && jogRows.has(r)) {
      c += c < mid ? 1 : c > mid ? -1 : rand() < 0.5 ? -1 : 1
      path.push([r, c])
    }
  }
  return path
}

/** What each half of a card hides, counted from the user's fully scratched printed card (2026-11-23): every card of an
 *  area has the same count of each find in each half, only the places differ. Each half is 28 squares. The route carries
 *  the 3 '+1' of the top half and the 2 '+2' of the bottom half, and no level-up arrow. */
export const SCRATCH_MIX: Record<ScratchArea, { top: Partial<Record<ScratchCell, number>>; bottom: Partial<Record<ScratchCell, number>> }> = {
  woods: { top: { w: 17, s: 4, f: 4, '1': 3 }, bottom: { s: 15, b: 4, j: 4, o: 3, '2': 2 } },
  mines: { top: { r: 12, n: 10, p: 3, '1': 3 }, bottom: { p: 5, e: 4, f: 2, o: 7, b: 2, g: 4, a: 2, '2': 2 } },
}
/** Squares carrying the level-up arrow in each half of a card: 11 in the top half and 13 in the bottom (the user counted them on their printed card, 2026-11-23). */
export const SCRATCH_UPS: Record<'top' | 'bottom', number> = { top: 11, bottom: 13 }

function shuffle<T>(rand: () => number, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

function makeArea(rand: () => number, area: ScratchArea) {
  const path = makePath(rand)
  const onPath = new Set(path.map(([r, c]) => r * SCRATCH_COLS + c))
  const grid: string[][] = Array.from({ length: SCRATCH_ROWS }, () => Array<string>(SCRATCH_COLS).fill('w'))
  for (const half of ['top', 'bottom'] as const) {
    const rows = half === 'top' ? [0, TOP_ROWS] : [TOP_ROWS, SCRATCH_ROWS]
    const mix = SCRATCH_MIX[area][half]
    const goods: string[] = []
    const extras: string[] = []
    for (const [cell, n] of Object.entries(mix) as Array<[ScratchCell, number]>) for (let i = 0; i < n; i++) (cell === '1' || cell === '2' ? extras : goods).push(cell)
    shuffle(rand, goods)
    // the route's squares in this half: the extra actions first, then finds
    const mine = shuffle(rand, path.filter(([r]) => r >= rows[0] && r < rows[1]))
    mine.forEach(([r, c], i) => { grid[r][c] = i < extras.length ? extras[i] : goods.pop()! })
    // the other squares: the rest of the finds, ten of them with the level-up arrow
    const free: Array<[number, number]> = []
    for (let r = rows[0]; r < rows[1]; r++) for (let c = 0; c < SCRATCH_COLS; c++) if (!onPath.has(r * SCRATCH_COLS + c)) free.push([r, c])
    shuffle(rand, free).forEach(([r, c], i) => { const f = goods.pop()!; grid[r][c] = i < SCRATCH_UPS[half] ? f.toUpperCase() : f })
  }
  return { rows: grid.map((row) => row.join('')), path }
}

/** The whole card for a seed. */
export function generateScratchCard(seed: number): ScratchCard {
  const rand = rng(seed || 1)
  const woods = makeArea(rand, 'woods')
  const mines = makeArea(rand, 'mines')
  return { woods: woods.rows, mines: mines.rows, woodsPath: woods.path, minesPath: mines.path }
}

export const actionCost = (row: number) => (row < TOP_ROWS ? 1 : 2)

const revealedOf = (sheet: TendSheet, area: ScratchArea) => sheet.scratch[area]
const idx = (r: number, c: number) => r * SCRATCH_COLS + c
export const isRevealed = (sheet: TendSheet, area: ScratchArea, r: number, c: number) => revealedOf(sheet, area)[idx(r, c)] === '1'

/** Can this square be revealed now: in the top row, or beside a revealed square, and not revealed yet. */
export function canReveal(sheet: TendSheet, area: ScratchArea, r: number, c: number): boolean {
  if (r < 0 || c < 0 || r >= SCRATCH_ROWS || c >= SCRATCH_COLS || isRevealed(sheet, area, r, c)) return false
  if (r === 0) return true
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => {
    const y = r + dr, x = c + dc
    return y >= 0 && x >= 0 && y < SCRATCH_ROWS && x < SCRATCH_COLS && isRevealed(sheet, area, y, x)
  })
}

export interface RevealResult {
  sheet: TendSheet
  cost: number // actions spent
  cell: ScratchCell
  /** Good ids gained at once ('wood', 'exo-wood', 'blue-gem', ...); the level-up arrow, extra actions and geodes are separate. */
  goods: string[]
  /** The square carries the level-up arrow (on top of its find). */
  levelUp: boolean
  extraActions: number
  geode: boolean
  /** The reveal reached the bottom row: the fishing location opened. */
  unlocked?: 'lake' | 'grotto'
}

const CELL_GOOD: Partial<Record<ScratchCell, string>> = { w: 'wood', s: 'exo-wood', f: 'fossil', b: 'bone', j: 'pink-jar', r: 'blue-rock', n: 'orange-rock', p: 'purple-crystal', g: 'blue-gem', e: 'orange-shell', a: 'rainbow-rock' }

/** Reveal a square. Null if it can't be revealed. The caller spends `cost` actions and applies a level up with levelUp(). */
export function reveal(sheet: TendSheet, area: ScratchArea, r: number, c: number): RevealResult | null {
  if (!canReveal(sheet, area, r, c)) return null
  const card = generateScratchCard(sheet.scratch.seed)
  const { cell, up } = cellOf(card[area][r][c])
  const marks = revealedOf(sheet, area).split('')
  marks[idx(r, c)] = '1'
  let next: TendSheet = { ...sheet, scratch: { ...sheet.scratch, [area]: marks.join('') } }
  let unlocked: 'lake' | 'grotto' | undefined
  const loc = area === 'woods' ? 'lake' : 'grotto'
  if (r === SCRATCH_ROWS - 1 && !next.locations[loc]) {
    next = { ...next, locations: { ...next.locations, [loc]: 1 } }
    unlocked = loc
  }
  const good = CELL_GOOD[cell]
  return {
    sheet: next,
    cost: actionCost(r),
    cell,
    goods: good ? [good] : [],
    levelUp: up,
    extraActions: cell === '1' ? 1 : cell === '2' ? 2 : 0,
    geode: cell === 'o',
    unlocked,
  }
}

/** Give a sheet a fresh card. */
export const withScratchSeed = (sheet: TendSheet, seed: number): TendSheet => ({
  ...sheet,
  scratch: { seed, woods: '0'.repeat(SCRATCH_CELLS), mines: '0'.repeat(SCRATCH_CELLS) },
})
