// Tend "Valley Road": the round's full-screen phases as pure data (SPEC.md group 7). Which step of the round a player
// is on, which season's scoring to show, the table in order, the winner and the "Your game" tiles. Read-only: the
// scores themselves come from tendRound (seasonPoints taken at each scoring, finalScores at the end).
import type { TendSheet } from '../../types/tend'
import { MANIFEST_COLS, MANIFEST_ROWS } from './tendShapes'
import { sheetMetrics } from './tendSheet'

export type RoundStep = 'neighbors' | 'choose' | 'work' | 'finish'
export const ROUND_STEPS: Array<{ id: RoundStep; name: string }> = [
  { id: 'neighbors', name: 'Neighbors' }, { id: 'choose', name: 'Choose' }, { id: 'work', name: 'Work' }, { id: 'finish', name: 'Finish' },
]

/** The step pill: neighbors first, then choosing two cards, then the work, then finished. */
export function roundStep(o: { neighborOpen: boolean; picking: boolean; done: boolean }): RoundStep {
  return o.neighborOpen ? 'neighbors' : o.picking ? 'choose' : o.done ? 'finish' : 'work'
}

/** Seats' stand-in colours, in seat order (SPEC.md section 2). */
export const SEAT_COLORS = ['#E5524E', '#5EB5DC', '#F2B84B', '#6BBF4A', '#B58BE8', '#7A4A6A'] as const
export const seatColor = (i: number) => SEAT_COLORS[((i % SEAT_COLORS.length) + SEAT_COLORS.length) % SEAT_COLORS.length]

/**
 * The season whose scoring a player is shown now: season 1 at the start of round 6, season 2 at round 10, season 3
 * once the game has ended (after round 12 and the last gifts). 0 for none.
 */
export function seasonToShow(round: number, ended: boolean): 0 | 1 | 2 | 3 {
  if (ended) return 3
  return round === 6 ? 1 : round === 10 ? 2 : 0
}

/**
 * The sessionStorage key that remembers a season's scoring was seen on this phone, so a reload doesn't show it again:
 * per room and game (`memory`, e.g. the room code and the objectives dealt), round and season.
 */
export function seasonSeenKey(memory: string, round: number, season: number): string {
  return `tend-season-seen:${memory}:${round}:${season}`
}

/** When each season scores, for the three season marks. */
export const SEASON_WHEN = ['round 6', 'round 10', 'after 12'] as const

export interface Standing { id: string; points: number; place: number }

/** Seats by points, best first (ties share a place; the table order breaks ties for the listing). */
export function standings(rows: Array<{ id: string; points: number }>): Standing[] {
  const sorted = rows.map((r, i) => ({ ...r, i })).sort((a, b) => b.points - a.points || a.i - b.i)
  return sorted.map((r) => ({ id: r.id, points: r.points, place: 1 + sorted.filter((x) => x.points > r.points).length }))
}

/** The winner line: who leads and by how much ("by 9 points"), or a shared win. */
export function winnerLine(rows: Array<{ id: string; points: number }>): { ids: string[]; margin: number } {
  if (!rows.length) return { ids: [], margin: 0 }
  const top = Math.max(...rows.map((r) => r.points))
  const ids = rows.filter((r) => r.points === top).map((r) => r.id)
  const rest = rows.filter((r) => r.points < top).map((r) => r.points)
  return { ids, margin: ids.length > 1 || !rest.length ? 0 : top - Math.max(...rest) }
}

/** The "Your game" strip on the results: six tiles from the player's own sheets. */
export function gameTiles(sheet: TendSheet): Array<{ value: string; label: string }> {
  const m = sheetMetrics(sheet)
  const crops = Object.values(sheet.dice).filter((d) => d.k.startsWith('crop')).length
  return [
    { value: `${m.cargoBoxes} of ${MANIFEST_ROWS * MANIFEST_COLS}`, label: 'cargo boxes filled' },
    { value: String(m.badges), label: m.badges === 1 ? 'badge earned' : 'badges earned' },
    { value: String(m.neighborRewards), label: 'neighbor boxes' },
    { value: `${m.chopLevels} of 10`, label: 'Chop level' },
    { value: `${m.mineLevels} of 10`, label: 'Mine level' },
    { value: String(crops), label: crops === 1 ? 'crop planted' : 'crops planted' },
  ]
}
