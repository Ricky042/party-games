// The Corps auto-balancer: a feedback loop on each commander's calling cost. Each round the Champion plays open games (every hero
// dealt at random), every Corps' win lift is read, and the most over-performing Corps costs 1 more to call, the most under-performing
// 1 less; repeat until every Corps is inside the band or the rounds run out. Writes <out>/corps.json (each round's lifts and the
// patch), resumable. A Corps pinned at the cost limit and still off needs an effect change, which the search does by hand.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { WL_COMMANDERS, WL_HEROES } from '../../../data/dcWolCards'
import type { Patch } from '../patch'
import { chunks, runPool, type Row } from '../pool'
import { champBot, type SuiteCtx } from './run'
import { strategies } from './metrics'

export interface CorpsRound { round: number; costs: Record<string, number>; lifts: Record<string, number>; games: number; spread: number }
const BAND = 0.12, MIN_COST = 2, MAX_COST = 8

export const corpsPatch = (costs: Record<string, number>): Patch => ({ cards: Object.fromEntries(Object.entries(costs).map(([id, cost]) => [id, { cost }])) })

export async function stageCorps(c: SuiteCtx): Promise<string> {
  const f = join(c.out, 'corps.json')
  const rounds: CorpsRound[] = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []
  const cmdOf = new Map(WL_HEROES.map(h => [h.id, h.cmd]))
  const base = Object.fromEntries(WL_COMMANDERS.map(x => [x.id, x.cost]))
  let costs = rounds.length ? { ...rounds[rounds.length - 1].costs } : { ...base }
  const maxRounds = Number(c.a.rounds ?? 8)
  const games = Math.max(40, Math.round(Number(c.a.games ?? 1000) * c.scale))
  while (rounds.length < maxRounds) {
    if (existsSync(join(c.out, 'STOP'))) break
    const round = rounds.length
    const patch = corpsPatch(costs)
    const rows: Row[] = []
    const tasks = [[4, games], [5, games]].flatMap(([p, n]) => chunks({ set: 'wol', seed: c.seed + 900 + round, bots: [champBot('A')], detail: 0, patch }, [p], n))
    await runPool(tasks, { workers: c.workers, onRows: (_t, rs) => { rows.push(...rs) }, stop: () => existsSync(join(c.out, 'STOP')) })
    const lines = strategies(rows.map(r => ({ ...r, s: r.s.map(s => ({ ...s, b: s.h })) })))
    const lifts = Object.fromEntries(lines.map(l => [l.name, +l.lift.toFixed(3)]))
    const spread = Math.max(...lines.map(l => Math.abs(l.lift - 1)))
    rounds.push({ round, costs: { ...costs }, lifts, games: rows.length, spread })
    writeFileSync(f, JSON.stringify(rounds, null, 1))
    c.status?.({ stage: 'corps', round, spread: +spread.toFixed(3), games: rows.length })
    if (spread <= BAND) break
    // move the two worst each way, never past the limits
    const off = lines.filter(l => Math.abs(l.lift - 1) > BAND).sort((a, b) => Math.abs(b.lift - 1) - Math.abs(a.lift - 1)).slice(0, 4)
    const next = { ...costs }
    for (const l of off) { const id = cmdOf.get(l.name); if (!id) continue; next[id] = Math.min(MAX_COST, Math.max(MIN_COST, next[id] + (l.lift > 1 ? 1 : -1))) }
    costs = next
  }
  return JSON.stringify(rounds.map(r => ({ round: r.round, spread: r.spread, lifts: r.lifts })), null, 1) + '\nfinal ' + JSON.stringify(corpsPatch(costs))
}
