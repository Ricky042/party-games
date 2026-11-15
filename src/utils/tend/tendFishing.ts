// Tend: fishing and geodes. Pure: a `TendPlay` in, the next one out (or null when the move isn't allowed).
// Rules (rulebook p.18): choose an unlocked location and roll the black and white dice once per fish task. The black die
// picks the row, the white die the column of the location's 5x5 table; a T (the Tend logo face) is wild and picks any row or
// column. A rod widens the catch area around that square (plus, then 3x3; only one rod applies). Each fishing action
// catches the good on one square of the area, never the same square twice in a task. Lures and energy bars add actions.
// A geode (from a scratch-off square or a track) is resolved with the same dice on the Geode card, costing no action.
// The die's faces are 1-2-3-4-5-T (the user). The rulebook says "1 is wild" but the user reads the T as the wild face. Unconfirmed: that a square with nothing printed can't be caught.
import { FISH_CARDS } from '../../data/tend/fishing'
import { ROD_AREAS } from '../../data/tend/sheets'
import type { TendFishCard } from '../../types/tendData'
import { fishingLocations, fishingRod } from './tendSheet'
import type { TendPlay } from './tendTask'

export const FISH_BY_ID: Record<string, TendFishCard> = Object.fromEntries(FISH_CARDS.map((c) => [c.id, c]))
export type FishLocation = 'pond' | 'river' | 'lake' | 'grotto'
export const GRID = 5

/** A die face: 1-5, or T (the Tend logo, wild: it names any row or column). */
export type Die = 1 | 2 | 3 | 4 | 5 | 'T'
export const DIE_FACES: Die[] = [1, 2, 3, 4, 5, 'T']
export const rollDie = (rand: () => number): Die => DIE_FACES[Math.floor(rand() * 6)]

/** The squares a roll can name: a number picks its row/column, a 1 picks any. Squares are [row, col], 0-based. */
export function centresFor(black: Die, white: Die): Array<[number, number]> {
  const rows = black === 'T' ? [0, 1, 2, 3, 4] : [black - 1]
  const cols = white === 'T' ? [0, 1, 2, 3, 4] : [white - 1]
  return rows.flatMap((r) => cols.map((c) => [r, c] as [number, number]))
}

/** The catch area for a centre square, clipped to the grid, for the player's best rod. */
export function catchArea(rod: 'base' | 'rod-1' | 'rod-2', r: number, c: number): Array<[number, number]> {
  return ROD_AREAS[rod].map(([dr, dc]) => [r + dr, c + dc] as [number, number]).filter(([y, x]) => y >= 0 && x >= 0 && y < GRID && x < GRID)
}

// work.fish = `${location}:${row}${col}:${25 marks of caught squares}`
export interface FishState { loc: string; r: number; c: number; caught: string }
export function parseFish(s: string | undefined): FishState | null {
  const m = s ? /^([a-z]+):(\d)(\d):([01]{25})$/.exec(s) : null
  return m ? { loc: m[1], r: Number(m[2]), c: Number(m[3]), caught: m[4] } : null
}

export const fishUnlocked = (p: TendPlay): FishLocation[] => fishingLocations(p.sheet)

/** Fix the roll for this fish task: location and the chosen centre square. Only once per task, only for a fish task. */
export function setFishTarget(p: TendPlay, loc: FishLocation, black: Die, white: Die, r: number, c: number): TendPlay | null {
  if (!p.work || p.work.task !== 'fish' || p.work.fish) return null
  if (!fishUnlocked(p).includes(loc)) return null
  if (!centresFor(black, white).some(([y, x]) => y === r && x === c)) return null
  return { ...p, work: { ...p.work, fish: `${loc}:${r}${c}:${'0'.repeat(25)}` } }
}

/** Squares you may still catch from: inside the area, not yet caught, with a good printed there. */
export function catchable(p: TendPlay): Array<[number, number]> {
  const f = parseFish(p.work?.fish)
  if (!f) return []
  const grid = FISH_BY_ID[f.loc]?.grid
  if (!grid) return []
  return catchArea(fishingRod(p.sheet), f.r, f.c).filter(([y, x]) => f.caught[y * GRID + x] === '0' && grid[y][x])
}

/** Spend one fishing action to catch the good on a square of the area. */
export function catchFish(p: TendPlay, r: number, c: number): { play: TendPlay; good: string } | null {
  const f = parseFish(p.work?.fish)
  if (!p.work || !f || p.work.left < 1 || !catchable(p).some(([y, x]) => y === r && x === c)) return null
  const good = FISH_BY_ID[f.loc].grid[r][c]!
  const marks = f.caught.split('')
  marks[r * GRID + c] = '1'
  return { play: { ...p, tray: [...p.tray, good], work: { ...p.work, left: p.work.left - 1, fish: `${f.loc}:${f.r}${f.c}:${marks.join('')}` } }, good }
}

/** Resolve one geode from the tray on the Geode card (no action, no rod). Null if there is none, or the square is not named. */
export function resolveGeode(p: TendPlay, black: Die, white: Die, r: number, c: number): { play: TendPlay; good: string | null } | null {
  const at = p.tray.indexOf('geode')
  if (at < 0 || !centresFor(black, white).some(([y, x]) => y === r && x === c)) return null
  const good = FISH_BY_ID.geode.grid[r][c]
  const tray = p.tray.filter((_g, i) => i !== at)
  return { play: { ...p, tray: good ? [...tray, good] : tray }, good }
}
