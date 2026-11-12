// The outlier report (#113). It reports; it never edits a card (the user rules on what to change). A win rate is
// flagged only when its whole 95% (Wilson) interval is further from even than the threshold, and, across policies,
// only when every policy flags it.
import { baseId } from '../../utils/dcLogic'
import type { GameRecord } from './runGame'
import { metricsOf } from './metrics'

export interface Thresholds { seatPoints: number; heroPoints: number; cardPoints: number; cardMinBought: number }
export const DEFAULTS: Thresholds = { seatPoints: 0.07, heroPoints: 0.07, cardPoints: 0.08, cardMinBought: 150 }

export interface Flag { key: string; what: 'seat' | 'hero' | 'card'; rate: number; n: number; low: number; high: number; even: number }

/** The 95% Wilson interval for `wins` of `n`. */
export function wilson(wins: number, n: number, z = 1.96): [number, number] {
  if (!n) return [0, 1]
  const p = wins / n, d = 1 + (z * z) / n
  const centre = (p + (z * z) / (2 * n)) / d
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d
  return [Math.max(0, centre - half), Math.min(1, centre + half)]
}

const flagIf = (key: string, what: Flag['what'], wins: number, n: number, even: number, points: number): Flag | null => {
  const [low, high] = wilson(wins, n)
  return low > even + points || high < even - points ? { key, what, rate: n ? wins / n : 0, n, low, high, even } : null
}

export function reportOf(records: readonly GameRecord[], t: Thresholds = DEFAULTS): Flag[] {
  const done = records.filter(g => g.winners.length)
  if (!done.length) return []
  const m = metricsOf(records)
  // a seat's or hero's fair share: the average of 1/players over the games it was in
  const even = done.reduce((s, g) => s + 1 / g.seats.length, 0) / done.length
  const out: (Flag | null)[] = []
  m.bySeat.forEach((r, i) => out.push(flagIf(`seat ${i + 1}`, 'seat', r.wins, r.games, even, t.seatPoints)))
  for (const [h, r] of Object.entries(m.byHero)) out.push(flagIf(h, 'hero', r.wins, r.games, even, t.heroPoints))
  for (const [id, c] of Object.entries(m.cards)) {
    if (c.bought < t.cardMinBought) continue
    out.push(flagIf(baseId(id), 'card', c.ownerWinRate * c.bought, c.bought, even, t.cardPoints))
  }
  return out.filter((f): f is Flag => !!f)
}

/** Flags every list agrees on. */
export function agreed(lists: Flag[][]): Flag[] {
  if (!lists.length) return []
  return lists[0].filter(f => lists.every(l => l.some(g => g.key === f.key && g.what === f.what && Math.sign(g.rate - g.even) === Math.sign(f.rate - f.even))))
}
