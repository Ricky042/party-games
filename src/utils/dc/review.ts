// The game review on the DC end screen (components/dc/GameReview.tsx): your biggest mistakes from this phone's move grades,
// and everyone's win chance over the game from this phone's readings (components/dc/winOdds.ts). Pure.
import type { GradeKind } from './ml/grades'

/** One reading of every seat's share of the game (odds.ts), at one turn. */
export interface OddsPoint {
  /** the room's turn count when read, and whose turn it was */
  turn: number
  pid: string
  /** each seat's share, summing to 1 */
  shares: Record<string, number>
}

/** What the review reads of a move's mark (components/dc/moveGrades.ts Mark). */
export interface ReviewMark {
  kind: GradeKind
  label: string
  best?: string
  loss?: number
  se?: number
  power?: number
  bestPower?: number
  turn?: number
  ownTurn?: number
  players?: number
}

export interface Mistake {
  /** the room's turn count, and the seat's own turn number */
  turn: number
  ownTurn: number
  kind: GradeKind
  /** the move made, and the Champion's best move tried */
  made: string
  champion: string
  /** the win chance it cost, in percentage points, and the Power (null when under half a Power) */
  winCost: number
  powerCost: number | null
}

const BAD: readonly GradeKind[] = ['inaccuracy', 'mistake', 'miss', 'blunder']
/** A Power cost under this isn't worth saying. */
export const POWER_SHOWN = 0.5

/** The `n` worst of your moves (Inaccuracy or worse), by what they surely cost (the cost less its error), the earlier
 *  first on a tie. */
export function topMistakes(marks: readonly ReviewMark[], n = 3): Mistake[] {
  return marks
    .filter(m => BAD.includes(m.kind))
    .map((m, i) => ({ m, i, eff: (m.loss ?? 0) - (m.se ?? 0) }))
    .sort((a, b) => b.eff - a.eff || (a.m.turn ?? 0) - (b.m.turn ?? 0) || a.i - b.i)
    .slice(0, n)
    .map(({ m }) => {
      const pc = m.bestPower !== undefined && m.power !== undefined ? m.bestPower - m.power : null
      return {
        turn: m.turn ?? 0, ownTurn: m.ownTurn ?? 0, kind: m.kind, made: m.label, champion: m.best ?? '',
        winCost: ((m.loss ?? 0) * 4) / Math.max(1, m.players ?? 4),
        powerCost: pc !== null && pc >= POWER_SHOWN ? pc : null,
      }
    })
}

/** How many of each grade. */
export function gradeCounts(marks: readonly ReviewMark[]): Partial<Record<GradeKind, number>> {
  const out: Partial<Record<GradeKind, number>> = {}
  for (const m of marks) out[m.kind] = (out[m.kind] ?? 0) + 1
  return out
}

/** Each reading averaged with the others of the round up to it (one per seat), so whose turn it was doesn't tilt it. */
export function smoothOdds(points: readonly OddsPoint[], players: number): OddsPoint[] {
  const sorted = [...points].sort((a, b) => a.turn - b.turn)
  const n = Math.max(1, players)
  return sorted.map(p => {
    const win = sorted.filter(q => q.turn <= p.turn && q.turn > p.turn - n)
    const sum: Record<string, number> = {}
    for (const q of win) for (const [id, v] of Object.entries(q.shares)) sum[id] = (sum[id] ?? 0) + v
    const total = Object.values(sum).reduce((a, b) => a + b, 0) || 1
    return { turn: p.turn, pid: p.pid, shares: Object.fromEntries(Object.entries(sum).map(([id, v]) => [id, v / total])) }
  })
}

export interface ChartSeries {
  /** each point's place, in rounds (1: the first round's first turn); the last is the result */
  x: number[]
  /** whose turn each reading was at (none for the result) */
  pid: (string | null)[]
  /** each seat's share at each point, in seat order */
  lines: { id: string; y: number[] }[]
}

/** The chart's lines: the smoothed readings, then the real result (a winner's share 1, or split on a tie). */
export function chartSeries(points: readonly OddsPoint[], seatOrder: readonly string[], winners: readonly string[] | undefined): ChartSeries {
  const n = Math.max(1, seatOrder.length)
  const s = smoothOdds(points, n)
  const round = (t: number) => (t - 1) / n + 1
  const x = s.map(p => round(p.turn))
  const pid: (string | null)[] = s.map(p => p.pid)
  const lines = seatOrder.map(id => ({ id, y: s.map(p => p.shares[id] ?? 0) }))
  if (winners?.length && s.length) {
    x.push(round(s[s.length - 1].turn + 1))
    pid.push(null)
    for (const l of lines) l.y.push(winners.includes(l.id) ? 1 / winners.length : 0)
  }
  return { x, pid, lines }
}

export interface TurningPoint { index: number; x: number; x2: number; from: number; to: number }

/** Where `me`'s share moved most over one round (the result aside): from reading i to reading i + players. Over a
 *  whole round every seat has had one turn, so the net's lean to whoever is on turn cancels, and no one turn is named:
 *  a round's swing is the table's doing. */
export function turningPoint(series: ChartSeries, me: string): TurningPoint | null {
  const line = series.lines.find(l => l.id === me)
  if (!line) return null
  // the readings (the result, pid null, is not one)
  const last = series.pid[series.pid.length - 1] === null ? line.y.length - 2 : line.y.length - 1
  if (last < 1) return null
  const span = Math.max(1, Math.min(series.lines.length, last))
  let best: TurningPoint | null = null
  for (let i = span; i <= last; i++) {
    const d = Math.abs(line.y[i] - line.y[i - span])
    if (d > 0 && (!best || d > Math.abs(best.to - best.from))) best = { index: i - span, x: series.x[i - span], x2: series.x[i], from: line.y[i - span], to: line.y[i] }
  }
  return best
}
