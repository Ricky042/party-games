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
  /** the room's log count once the move was made: the order the moves came in */
  after?: number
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
    .map(({ m }) => moveOf(m))
}

/** A move as the review lists it: a mistake's fields, `champion` empty when the move made was the best one tried. */
export type ReviewMove = Mistake

const winCostOf = (m: ReviewMark) => ((m.loss ?? 0) * 4) / Math.max(1, m.players ?? 4)

function moveOf(m: ReviewMark): ReviewMove {
  const pc = m.bestPower !== undefined && m.power !== undefined ? m.bestPower - m.power : null
  return {
    turn: m.turn ?? 0, ownTurn: m.ownTurn ?? 0, kind: m.kind, made: m.label, champion: m.best ?? '',
    winCost: winCostOf(m), powerCost: pc !== null && pc >= POWER_SHOWN ? pc : null,
  }
}

/** Every graded move, by the seat's own turn, in the order made (the user, 2026-12-04: "like a chess game review"). */
export function movesByTurn(marks: readonly ReviewMark[]): { ownTurn: number; moves: ReviewMove[] }[] {
  const sorted = marks.map((m, i) => ({ m, i })).sort((a, b) => (a.m.turn ?? 0) - (b.m.turn ?? 0) || (a.m.after ?? 0) - (b.m.after ?? 0) || a.i - b.i)
  const out: { ownTurn: number; moves: ReviewMove[] }[] = []
  for (const { m } of sorted) {
    const mv = moveOf(m)
    const last = out[out.length - 1]
    if (last && last.ownTurn === mv.ownTurn) last.moves.push(mv)
    else out.push({ ownTurn: mv.ownTurn, moves: [mv] })
  }
  return out
}

/** A move's accuracy, 0 to 100, from what it surely cost (the cost less its error), as chess sites score a move from
 *  the win chance it lost, on this game's smaller scale: Good about 85, a Mistake about 60, a Blunder 35 or less. */
export const moveAccuracy = (m: Pick<ReviewMark, 'loss' | 'se'>) =>
  Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.12 * Math.max(0, (m.loss ?? 0) - (m.se ?? 0))) - 3.1669))

/** The game's accuracy: every graded move's, averaged (null with none graded). */
export function accuracyOf(marks: readonly ReviewMark[]): number | null {
  if (!marks.length) return null
  return marks.reduce((a, m) => a + moveAccuracy(m), 0) / marks.length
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

// ── The game in numbers: every game's review, from the log alone (no net) ──────────────────────────────────────

/** What the numbers read of a log entry (types/dc.ts DcLogEntry). */
export interface ReviewEntry { n: number; kind: string; by: string; card?: string; count?: number; power?: number }

/** The entries an undo left standing (core.ts liveLog, here so the review needs no engine). */
function standing<E extends ReviewEntry>(log: readonly E[]): E[] {
  let cut = Infinity
  const out: E[] = []
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i]
    if (e.n >= cut) continue
    if (e.kind === 'undo') { cut = e.n - (e.count ?? 0); continue }
    out.push(e)
  }
  return out.reverse()
}

/** Each turn the log has whole: whose, its count (the room's turn count), its round, the Power it made. */
export function turnsOf(log: readonly ReviewEntry[], players: number): { pid: string; count: number; round: number; power: number }[] {
  const n = Math.max(1, players)
  const out: { pid: string; count: number; round: number; power: number }[] = []
  let cur: { pid: string; count: number } | null = null
  for (const e of standing(log)) {
    if (e.kind === 'turn') { cur = e.count ? { pid: e.by, count: e.count } : null; continue }
    if (cur && e.kind === 'cleanup' && e.by === cur.pid && typeof e.power === 'number') {
      out.push({ ...cur, round: Math.floor((cur.count - 1) / n) + 1, power: e.power })
      cur = null
    }
  }
  return out
}

/** Each seat's Power by round, from the end of each of its turns (NaN: a round it has no turn in the log). */
export function powerSeries(log: readonly ReviewEntry[], seatOrder: readonly string[]): ChartSeries | null {
  const turns = turnsOf(log, seatOrder.length)
  if (!turns.length) return null
  const lo = Math.min(...turns.map(t => t.round)), hi = Math.max(...turns.map(t => t.round))
  if (hi <= lo) return null
  const x = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
  const lines = seatOrder.map(id => {
    const y = x.map(() => NaN)
    for (const t of turns) if (t.pid === id) y[t.round - lo] = t.power
    return { id, y }
  })
  return { x, pid: x.map(() => null), lines }
}

export interface LogStats {
  /** your best turn: its Power and round */
  best: { power: number; round: number } | null
  /** Super-Villains each seat beat, and cards each seat bought */
  villains: Record<string, number>
  buys: Record<string, number>
  /** each seat's Power a turn, on average */
  avgPower: Record<string, number>
}

/** The game's numbers for `me`, from the log. */
export function logStats(log: readonly ReviewEntry[], me: string, seatOrder: readonly string[]): LogStats {
  const live = standing(log)
  const villains: Record<string, number> = {}, buys: Record<string, number> = {}, sum: Record<string, number> = {}, cnt: Record<string, number> = {}
  for (const id of seatOrder) { villains[id] = 0; buys[id] = 0 }
  for (const e of live) {
    if (e.kind === 'defeat') villains[e.by] = (villains[e.by] ?? 0) + 1
    if (e.kind === 'buy') buys[e.by] = (buys[e.by] ?? 0) + 1
  }
  let best: LogStats['best'] = null
  for (const t of turnsOf(live, seatOrder.length)) {
    sum[t.pid] = (sum[t.pid] ?? 0) + t.power
    cnt[t.pid] = (cnt[t.pid] ?? 0) + 1
    if (t.pid === me && (!best || t.power > best.power)) best = { power: t.power, round: t.round }
  }
  const avgPower = Object.fromEntries(Object.keys(cnt).map(id => [id, sum[id] / cnt[id]]))
  return { best, villains, buys, avgPower }
}

/** The review on the end screen (components/dc/GameReview.tsx), and of a past game from the history. */
export interface Review {
  graded: boolean
  mistakes: Mistake[]
  /** Inaccuracy or worse, all of them */
  bad: number
  counts: Partial<Record<GradeKind, number>>
  /** your accuracy (0 to 100; null with nothing graded), and every graded move by your turn */
  accuracy: number | null
  turns: { ownTurn: number; moves: ReviewMove[] }[]
  /** everyone's win chance (the readings), and everyone's Power by round (the log) */
  series: ChartSeries | null
  power: ChartSeries | null
  stats: LogStats | null
  /** anything to show */
  shown: boolean
  /** the end-of-game grading, while it runs (components/dc/moveGrades.ts) */
  grading?: { total: number; left: number }
}

/** The review from this phone's records: the marks, the readings, the log. */
export function buildReview(marks: readonly ReviewMark[], points: readonly OddsPoint[], seatOrder: readonly string[], winners: readonly string[] | undefined,
  graded: boolean, log: readonly ReviewEntry[], me: string): Review {
  const series = points.length >= 2 ? chartSeries(points, seatOrder, winners) : null
  const bad = marks.filter(m => BAD.includes(m.kind)).length
  const power = log.length ? powerSeries(log, seatOrder) : null
  const stats = log.length ? logStats(log, me, seatOrder) : null
  return {
    graded, mistakes: topMistakes(marks), bad, counts: gradeCounts(marks), accuracy: accuracyOf(marks), turns: movesByTurn(marks), series, power, stats,
    shown: (graded && marks.length > 0) || !!series || log.length > 0,
  }
}
