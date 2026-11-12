// What a run of simulated games says (#113), from each game's full log and its end: who wins (by seat, hero and
// policy), how long games run and how they end, the VP spread, and each Line-Up card's numbers. It reports; it never
// changes card data.
import { baseId } from '../../utils/dcLogic'
import type { EndReason, GameRecord, IssueKind } from './runGame'

export interface WinRow { games: number; wins: number; winRate: number }
export interface CardRow {
  /** Line-Up appearances (each copy once a game) */
  offered: number
  bought: number
  /** bought / offered */
  buyRate: number
  /** of the copies bought, the share whose buyer won (a tie shares the win) */
  ownerWinRate: number
  /** the buyer's own turn number when bought, on average */
  avgTurnBought: number
}

export interface Metrics {
  games: number
  /** games that reached the end with winners (the rest stalled or broke) */
  finished: number
  issues: Partial<Record<IssueKind, number>>
  endReasons: Partial<Record<EndReason, number>>
  /** each player's turns in a finished game */
  turnsEach: { avg: number; min: number; max: number }
  movesAvg: number
  winnerVpAvg: number
  /** the winner's VP less the last player's */
  vpSpreadAvg: number
  bySeat: WinRow[]
  byHero: Record<string, WinRow>
  byPolicy: Record<string, WinRow>
  cards: Record<string, CardRow>
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const row = (): WinRow => ({ games: 0, wins: 0, winRate: 0 })
const rate = (r: WinRow) => { r.winRate = r.games ? r.wins / r.games : 0 }

export function metricsOf(records: readonly GameRecord[]): Metrics {
  const issues: Metrics['issues'] = {}
  const endReasons: Metrics['endReasons'] = {}
  const bySeat: WinRow[] = []
  const byHero: Record<string, WinRow> = {}
  const byPolicy: Record<string, WinRow> = {}
  const cards: Record<string, { offered: number; bought: number; ownerWins: number; turns: number[] }> = {}
  const card = (id: string) => (cards[id] ??= { offered: 0, bought: 0, ownerWins: 0, turns: [] })
  const turnsEach: number[] = [], moves: number[] = [], winnerVp: number[] = [], spread: number[] = []
  let finished = 0

  for (const g of records) {
    for (const i of g.issues) issues[i.kind] = (issues[i.kind] ?? 0) + 1
    endReasons[g.endReason] = (endReasons[g.endReason] ?? 0) + 1
    const n = g.seats.length
    if (!g.winners.length) continue
    finished += 1
    for (const inst of Object.keys(g.lineUpSeen)) card(baseId(inst)).offered += 1
    // a tie shares the win
    const share = (pid: string) => (g.winners.includes(pid) ? 1 / g.winners.length : 0)
    g.seats.forEach((pid, seat) => {
      const s = (bySeat[seat] ??= row()), h = (byHero[g.heroes[seat] || '(none)'] ??= row()), p = (byPolicy[g.policies[seat]] ??= row())
      for (const r of [s, h, p]) { r.games += 1; r.wins += share(pid) }
    })
    turnsEach.push(g.turns / n)
    moves.push(g.moves)
    const vps = g.scores.map(s => s.vp).sort((a, b) => b - a)
    if (vps.length) { winnerVp.push(vps[0]); spread.push(vps[0] - vps[vps.length - 1]) }
    // the buys, each at its buyer's own turn number
    let turn = 0
    for (const e of g.log) {
      if (e.kind === 'turn') turn = e.count ?? turn + 1
      if (e.kind !== 'buy' || e.from !== 'lineUp' || !e.card) continue
      const c = card(baseId(e.card))
      c.bought += 1
      c.ownerWins += share(e.by)
      c.turns.push(Math.ceil(turn / n))
    }
  }
  for (const r of [...bySeat, ...Object.values(byHero), ...Object.values(byPolicy)]) rate(r)
  return {
    games: records.length, finished, issues, endReasons,
    turnsEach: { avg: avg(turnsEach), min: turnsEach.length ? Math.min(...turnsEach) : 0, max: turnsEach.length ? Math.max(...turnsEach) : 0 },
    movesAvg: avg(moves), winnerVpAvg: avg(winnerVp), vpSpreadAvg: avg(spread),
    bySeat, byHero, byPolicy,
    cards: Object.fromEntries(Object.entries(cards).sort(([a], [b]) => a.localeCompare(b)).map(([id, c]) => [id, {
      offered: c.offered, bought: c.bought, buyRate: c.offered ? c.bought / c.offered : 0,
      ownerWinRate: c.bought ? c.ownerWins / c.bought : 0, avgTurnBought: avg(c.turns),
    }])),
  }
}
