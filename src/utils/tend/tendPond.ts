// Tend "Valley Road": what the Pond stop and the Geode card show, worked out from the sheet and the running task. Pure
// and read-only: the cast and the catches are still tendFishing's setFishTarget / catchFish / resolveGeode through
// usePlay's fishTarget, fishCatch and geodeOpen. This says which places are open (and what opens the others), how a
// square of the water grid looks now, what the dice name and which squares were caught since the last look.
import type { TendSheet } from '../../types/tend'
import { catchArea, centresFor, FISH_BY_ID, GRID, parseFish, type Die, type FishLocation, type FishState } from './tendFishing'
import { fishingLocations } from './tendSheet'

export interface PondPlace { id: FishLocation; name: string; locked: boolean; /** what opens it, shown while locked */ opener: string }

const PLACES: Array<{ id: FishLocation; name: string; opener: string }> = [
  { id: 'pond', name: 'Pond', opener: '' },
  { id: 'river', name: 'River', opener: 'bridge' },
  { id: 'lake', name: 'Lake', opener: 'woods' },
  { id: 'grotto', name: 'Grotto', opener: 'mines' },
]

/** The four place tabs: the pond always, the river with the bridge, the lake and grotto from the scratch cards. */
export function pondPlaces(sheet: TendSheet): PondPlace[] {
  const open = fishingLocations(sheet)
  return PLACES.map((p) => ({ ...p, locked: !open.includes(p.id) }))
}

/** What the rod does, in words for the side note. */
export function rodNote(rod: 'base' | 'rod-1' | 'rod-2'): { name: string; area: string } {
  return rod === 'rod-2' ? { name: 'Rod: 3 × 3', area: 'the square and all eight around it' }
    : rod === 'rod-1' ? { name: 'Rod: plus', area: 'the square and its four sides' }
      : { name: 'No rod', area: 'just the square' }
}

/**
 * How a water square looks:
 * 'centre' the cast square, 'area' inside the catch area, 'caught' already caught this task,
 * 'pick' a square the dice can name (before the cast), 'plain' anything else.
 * `catchable` is true where a tap catches now (inside the area, something printed, not caught, an action left).
 */
export interface PondCell { look: 'centre' | 'area' | 'caught' | 'pick' | 'plain'; good: string | null; catchable: boolean }

export function pondCells(opts: {
  place: string
  rod: 'base' | 'rod-1' | 'rod-2'
  fished: FishState | null
  black: Die | null
  white: Die | null
  left: number
}): PondCell[][] {
  const grid = FISH_BY_ID[opts.place]?.grid ?? []
  const f = opts.fished
  const area = f ? catchArea(opts.rod, f.r, f.c) : []
  const centres = !f && opts.black && opts.white ? centresFor(opts.black, opts.white) : []
  const has = (list: Array<[number, number]>, r: number, c: number) => list.some(([y, x]) => y === r && x === c)
  return grid.map((row, r) => row.map((good, c) => {
    if (f) {
      const caught = f.caught[r * GRID + c] === '1'
      if (caught) return { look: 'caught', good, catchable: false }
      const inArea = has(area, r, c)
      return { look: r === f.r && c === f.c ? 'centre' : inArea ? 'area' : 'plain', good, catchable: inArea && !!good && opts.left >= 1 }
    }
    return { look: has(centres, r, c) ? 'pick' : 'plain', good, catchable: false }
  }))
}

/** What a die names under its row of faces: "picks the row" before it is set, "row 2", "wild: column 3" after. */
export function dieNote(axis: 'row' | 'column', die: Die | null, named: number | null): string {
  if (die === null) return `picks the ${axis}`
  if (die === 'T') return named === null ? `wild: any ${axis}` : `wild: ${axis} ${named + 1}`
  return `${axis} ${die}`
}

/** The faces a fixed cast shows: what was set, or the square's own row and column when the dice were not kept. */
export function castFaces(fished: FishState, black: Die | null, white: Die | null): { black: Die; white: Die } {
  const fits = (d: Die | null, v: number) => d !== null && (d === 'T' || d === v + 1)
  return {
    black: fits(black, fished.r) ? black! : ((fished.r + 1) as Die),
    white: fits(white, fished.c) ? white! : ((fished.c + 1) as Die),
  }
}

/** Squares (r * 5 + c) caught in `after` that were not in `before` (the same cast). */
export function newlyCaught(before: string | undefined, after: string | undefined): number[] {
  const a = parseFish(after)
  if (!a) return []
  const b = parseFish(before)
  if (b && (b.loc !== a.loc || b.r !== a.r || b.c !== a.c)) return []
  const out: number[] = []
  for (let i = 0; i < a.caught.length; i++) if (a.caught[i] === '1' && b?.caught[i] !== '1') out.push(i)
  return out
}
