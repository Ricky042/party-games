// The numbers the league and the scorecard are read in. A seat's fair share of wins is 1/players, so a win rate is
// given as LIFT: win share × players (1.0 is even) and compared across player counts. The headline weighs the counts
// the way the user plays: 4 and 5 players 40% each, 3 players 15%, 2 players 5% (the user, 2026-11-15).
import { wilson } from './report'
import type { Row, SeatRow } from './pool'

export const COUNT_WEIGHT: Record<number, number> = { 2: 0.05, 3: 0.15, 4: 0.4, 5: 0.4 }

export interface LiftCell { games: number; wins: number; lift: number; lo: number; hi: number }
export interface Lift { byCount: Record<number, LiftCell>; games: number; headline: number; se: number; lo: number; hi: number }

/** A tally of win shares by player count. */
export class Tally {
  n: Record<number, { g: number; w: number; w2: number }> = {}
  add(players: number, share: number) { const c = (this.n[players] ??= { g: 0, w: 0, w2: 0 }); c.g += 1; c.w += share; c.w2 += share * share }
  get games() { return Object.values(this.n).reduce((s, c) => s + c.g, 0) }
  lift(): Lift {
    const byCount: Record<number, LiftCell> = {}
    let head = 0, varr = 0, wsum = 0, games = 0
    for (const [k, c] of Object.entries(this.n)) {
      const players = Number(k)
      if (!c.g) continue
      const [lo, hi] = wilson(c.w, c.g)
      const rate = c.w / c.g
      byCount[players] = { games: c.g, wins: +c.w.toFixed(2), lift: rate * players, lo: lo * players, hi: hi * players }
      const wt = COUNT_WEIGHT[players] ?? 0
      const v = Math.max(1e-9, c.w2 / c.g - rate * rate) / c.g
      head += wt * rate * players; varr += wt * wt * v * players * players; wsum += wt; games += c.g
    }
    const headline = wsum ? head / wsum : 0
    const se = wsum ? Math.sqrt(varr) / wsum : 0
    return { byCount, games, headline, se, lo: headline - 1.96 * se, hi: headline + 1.96 * se }
  }
}

/** Tallies by a key of each seat. */
export function tallyBy(rows: Iterable<Row>, key: (s: SeatRow, r: Row) => string | null): Record<string, Tally> {
  const out: Record<string, Tally> = {}
  for (const r of rows) for (const s of r.s) { const k = key(s, r); if (k !== null) (out[k] ??= new Tally()).add(r.n, s.w) }
  return out
}

/** Arm A less arm B on the same games (same seed, game and player count): the mean difference in the focal seat's win
 *  share, in points, by count and weighed. */
export class Paired {
  a = new Map<string, number>()
  b = new Map<string, number>()
  add(arm: 'a' | 'b', players: number, game: number, share: number) { this[arm].set(`${players}:${game}`, share) }
  result() {
    const by: Record<number, number[]> = {}
    for (const [k, va] of this.a) { const vb = this.b.get(k); if (vb === undefined) continue; (by[Number(k.split(':')[0])] ??= []).push(va - vb) }
    const byCount: Record<number, { n: number; diffPts: number; sePts: number; liftDiff: number }> = {}
    let head = 0, varr = 0, wsum = 0, n = 0
    for (const [k, d] of Object.entries(by)) {
      const players = Number(k)
      const m = d.reduce((s, v) => s + v, 0) / d.length
      const sd = Math.sqrt(d.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, d.length - 1))
      const se = sd / Math.sqrt(d.length)
      byCount[players] = { n: d.length, diffPts: 100 * m, sePts: 100 * se, liftDiff: m * players }
      const wt = COUNT_WEIGHT[players] ?? 0
      // the headline is in lift (win share × players), so counts can be weighed together
      head += wt * m * players; varr += (wt * se * players) ** 2; wsum += wt; n += d.length
    }
    const liftDiff = wsum ? head / wsum : 0, se = wsum ? Math.sqrt(varr) / wsum : 0
    return { n, byCount, liftDiff, se, z: se ? liftDiff / se : 0 }
  }
}

export const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '-')
export const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : '-')
export const pct = (x: number) => `${(100 * x).toFixed(1)}%`

/** A markdown table. */
export function table(head: string[], rows: (string | number)[][]): string {
  return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n')
}

export const liftLine = (l: Lift) => `${f2(l.headline)} (${f2(l.lo)}–${f2(l.hi)})`
export const liftCells = (l: Lift) => [2, 3, 4, 5].map(n => (l.byCount[n] ? `${f2(l.byCount[n].lift)} (${l.byCount[n].games})` : '-'))

/** Solve (A + diag(ridge)) x = b for a symmetric positive A (Cholesky). */
export function solveRidge(A: Float64Array, b: Float64Array, ridge: Float64Array, n: number): Float64Array {
  const L = new Float64Array(n * n)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = A[i * n + j] + (i === j ? ridge[i] : 0)
      for (let k = 0; k < j; k++) sum -= L[i * n + k] * L[j * n + k]
      if (i === j) L[i * n + i] = Math.sqrt(Math.max(sum, 1e-9))
      else L[i * n + j] = sum / L[j * n + j]
    }
  }
  const y = new Float64Array(n)
  for (let i = 0; i < n; i++) { let sum = b[i]; for (let k = 0; k < i; k++) sum -= L[i * n + k] * y[k]; y[i] = sum / L[i * n + i] }
  const x = new Float64Array(n)
  for (let i = n - 1; i >= 0; i--) { let sum = y[i]; for (let k = i + 1; k < n; k++) sum -= L[k * n + i] * x[k]; x[i] = sum / L[i * n + i] }
  return x
}
