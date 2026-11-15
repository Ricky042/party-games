// Tend: the scratch-off card (woods and mines, 7 x 7 each). The printed cards are 100 fixed layouts we can't copy, so
// each sheet gets a random layout made from a seed (same seed, same card). Every layout has a route from the top row to
// the bottom row (the printed "fastest route"), so Lake and Grotto fishing can always be unlocked.
// Rules (rulebook): reveal a square in the top row or beside a revealed one; the top half costs 1 action, the bottom 2;
// the reward is collected on reveal. Unconfirmed: where the halves split (here rows 0-2 / 3-6) and the exact mix.
import type { TendSheet } from '../../types/tend'

export const SCRATCH_SIZE = 7
export const TOP_ROWS = 3
export type ScratchArea = 'woods' | 'mines'

/** One character per square. '.' nothing; woods: w log, s stump, m mushroom; mines: f fossil, b bone, g gem, o geode;
 * both: u level up (chop / mine track), 1 and 2 extra actions. */
export type ScratchCell = '.' | 'w' | 's' | 'm' | 'f' | 'b' | 'g' | 'o' | 'u' | '1' | '2'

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

const pick = <T,>(rand: () => number, items: Array<[T, number]>): T => {
  const total = items.reduce((n, [, w]) => n + w, 0)
  let x = rand() * total
  for (const [v, w] of items) { if ((x -= w) < 0) return v }
  return items[items.length - 1][0]
}

/** A route down: from a top-row square, step down or sideways, one square per row at least, ending in the bottom row. */
function makePath(rand: () => number): Array<[number, number]> {
  const path: Array<[number, number]> = []
  let c = Math.floor(rand() * SCRATCH_SIZE)
  for (let r = 0; r < SCRATCH_SIZE; r++) {
    path.push([r, c])
    if (r < SCRATCH_SIZE - 1 && rand() < 0.35) {
      const dir = c === 0 ? 1 : c === SCRATCH_SIZE - 1 ? -1 : rand() < 0.5 ? -1 : 1
      c += dir
      path.push([r, c])
    }
  }
  return path
}

function makeArea(rand: () => number, area: ScratchArea) {
  const grid: ScratchCell[][] = Array.from({ length: SCRATCH_SIZE }, () => Array<ScratchCell>(SCRATCH_SIZE).fill('.'))
  const path = makePath(rand)
  const level: ScratchCell = 'u'
  for (let r = 0; r < SCRATCH_SIZE; r++) for (let c = 0; c < SCRATCH_SIZE; c++) {
    const top = r < TOP_ROWS
    grid[r][c] = area === 'woods'
      ? pick<ScratchCell>(rand, top ? [['.', 3], ['w', 4], ['m', 2], ['s', 1], [level, 1], ['1', 1]] : [['.', 2], ['w', 3], ['s', 3], ['m', 2], [level, 1.5], ['1', 1], ['2', 1]])
      : pick<ScratchCell>(rand, top ? [['.', 3], ['f', 3], ['b', 2], ['g', 1], [level, 1], ['1', 1]] : [['.', 2], ['f', 2], ['b', 2], ['g', 3], ['o', 1.5], [level, 1.5], ['1', 1], ['2', 1]])
  }
  // The printed route pays: a few extra-action icons sit on it, so the quickest way down is also a fair way down.
  for (const [r, c] of path) if (grid[r][c] === '.' && rand() < 0.4) grid[r][c] = '1'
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
const idx = (r: number, c: number) => r * SCRATCH_SIZE + c
export const isRevealed = (sheet: TendSheet, area: ScratchArea, r: number, c: number) => revealedOf(sheet, area)[idx(r, c)] === '1'

/** Can this square be revealed now: in the top row, or beside a revealed square, and not revealed yet. */
export function canReveal(sheet: TendSheet, area: ScratchArea, r: number, c: number): boolean {
  if (r < 0 || c < 0 || r >= SCRATCH_SIZE || c >= SCRATCH_SIZE || isRevealed(sheet, area, r, c)) return false
  if (r === 0) return true
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => {
    const y = r + dr, x = c + dc
    return y >= 0 && x >= 0 && y < SCRATCH_SIZE && x < SCRATCH_SIZE && isRevealed(sheet, area, y, x)
  })
}

export interface RevealResult {
  sheet: TendSheet
  cost: number // actions spent
  cell: ScratchCell
  /** Good ids gained at once ('wood', 'exo-wood', 'blue-gem', ...); level ups, extra actions and geodes are separate. */
  goods: string[]
  levelUp: boolean
  extraActions: number
  geode: boolean
  mushroom: boolean
  /** The reveal reached the bottom row: the fishing location opened. */
  unlocked?: 'lake' | 'grotto'
}

const CELL_GOOD: Partial<Record<ScratchCell, string>> = { w: 'wood', s: 'exo-wood', f: 'fossil', b: 'bone', g: 'blue-gem' }

/** Reveal a square. Null if it can't be revealed. The caller spends `cost` actions and applies a level up with levelUp(). */
export function reveal(sheet: TendSheet, area: ScratchArea, r: number, c: number): RevealResult | null {
  if (!canReveal(sheet, area, r, c)) return null
  const card = generateScratchCard(sheet.scratch.seed)
  const cell = card[area][r][c] as ScratchCell
  const marks = revealedOf(sheet, area).split('')
  marks[idx(r, c)] = '1'
  let next: TendSheet = { ...sheet, scratch: { ...sheet.scratch, [area]: marks.join('') } }
  let unlocked: 'lake' | 'grotto' | undefined
  const loc = area === 'woods' ? 'lake' : 'grotto'
  if (r === SCRATCH_SIZE - 1 && !next.locations[loc]) {
    next = { ...next, locations: { ...next.locations, [loc]: 1 } }
    unlocked = loc
  }
  const good = CELL_GOOD[cell]
  return {
    sheet: next,
    cost: actionCost(r),
    cell,
    goods: good ? [good] : [],
    levelUp: cell === 'u',
    extraActions: cell === '1' ? 1 : cell === '2' ? 2 : 0,
    geode: cell === 'o',
    mushroom: cell === 'm',
    unlocked,
  }
}

/** Give a sheet a fresh card. */
export const withScratchSeed = (sheet: TendSheet, seed: number): TendSheet => ({
  ...sheet,
  scratch: { seed, woods: '0'.repeat(SCRATCH_SIZE * SCRATCH_SIZE), mines: '0'.repeat(SCRATCH_SIZE * SCRATCH_SIZE) },
})
