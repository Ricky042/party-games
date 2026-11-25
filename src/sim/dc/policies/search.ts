// The search oracle (sim only, never shipped: far too slow for a phone, and it is the yardstick, not a level). At each
// buy decision it takes the expert's best few options, and for each plays the next two rounds out several times with the
// hidden cards reshuffled (its own deck's order, the main deck, the foes' hands and decks: it never looks at what it
// could not know), every seat played by the expert. The option whose futures look best wins: Victory Points gained
// against the best foe, and the Power its deck made, on the same reshuffles for every option (common random numbers).
// Its use: a ceiling (if it does not beat the expert, the expert's buying is near what looking ahead can find) and the
// best pilot for a card the expert seems to play badly.
//   oracle[:k=<reshuffles>,top=<options>,rounds=<n>,m=<model file>]
import type { DcState } from '../../../types/dc'
import { clone } from '../../../utils/dc/core'
import { scoresOf } from '../../../utils/dcLogic'
import { expertFor, type ExpertModel } from '../../../utils/dc/bots/expert'
import { applyMove } from '../../../utils/dc/bots/moves'
import { mix, mulberry32, type Rng } from '../../../utils/dc/bots/rng'
import { expertModel, tunedWeights } from '../../../utils/dc/bots/tuned'
import type { Bot, BotSet } from '../../../utils/dc/bots/types'
import { existsSync, readFileSync } from 'node:fs'
import { runGame } from '../runGame'
import { thinHooks } from './thin'

function shuffled<T>(xs: T[], rng: Rng): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** The room with everything `pid` can't see dealt again at random. */
export function determinise(st: DcState, pid: string, rng: Rng): DcState {
  const s = clone(st)
  s.seed = Math.floor(rng() * 2 ** 31)
  s.mainDeck = shuffled(s.mainDeck, rng)
  // the Super-Villains under the top one are face down
  if (s.superVillains.length > 2) s.superVillains = [s.superVillains[0], ...shuffled(s.superVillains.slice(1), rng)]
  for (const id of s.seatOrder) {
    const p = s.players[id]
    if (id === pid) { p.deck = shuffled(p.deck, rng); continue }
    const pool = shuffled([...p.hand, ...p.deck], rng)
    p.hand = pool.slice(0, p.hand.length)
    p.deck = pool.slice(p.hand.length)
  }
  return s
}

export function oracleFor(name: string, set: BotSet, opts: string): Bot {
  const o: Record<string, string> = {}
  for (const kv of opts.split(',').filter(Boolean)) { const i = kv.indexOf('='); o[kv.slice(0, i)] = kv.slice(i + 1) }
  const K = Number(o.k ?? 6), TOP = Number(o.top ?? 3), ROUNDS = Number(o.rounds ?? 2)
  const model: ExpertModel | undefined = o.m && existsSync(o.m) ? JSON.parse(readFileSync(o.m, 'utf8')) : expertModel(set)
  const bw = tunedWeights(set)
  // inside a rollout every seat plays the expert with a shallow search (speed)
  const inner = expertFor('inner', set, model ? { ...model, nodes: 0 } : { values: {}, slopes: {}, nodes: 0 }, bw)
  let depth = 0
  // thin=1: the options and the answers are the thin bot's (policies/thin.ts); the rollouts still play the expert
  const base = expertFor(name, set, model, bw, {
    ...(o.thin === '1' ? thinHooks() : {}),
    onBuy(options, values, _ctx, pid, st, rng) {
      if (depth > 0 || options.length < 2) return undefined
      const order = options.map((_, i) => i).sort((a, b) => values[b] - values[a])
      const stop = options.findIndex(q => q.id === 'stop')
      const cands = [...new Set([...order.slice(0, TOP), ...(stop >= 0 ? [stop] : [])])]
      if (cands.length < 2) return undefined
      const total = new Array(cands.length).fill(0)
      const seed = Math.floor(rng() * 2 ** 31)
      depth += 1
      try {
        for (let k = 0; k < K; k++) {
          const world = determinise(st, pid, mulberry32(mix(seed, k, 5)))
          cands.forEach((ci, j) => {
            const after = applyMove(world, options[ci].move)
            if (!after) { total[j] -= 99; return }
            const rec = runGame({ set, players: st.seatOrder.length, seed: mix(seed, k, 9), game: 0, bots: [inner], from: after, maxTurns: ROUNDS * st.seatOrder.length, roundTripEvery: 0, keepEnd: true, keepLog: false, stats: true, moveCap: 3000 })
            const end = rec.end!
            const sc = end.phase === 'ended' ? end.scores ?? scoresOf(end) : scoresOf(end)
            const mine = sc.find(x => x.pid === pid)?.vp ?? 0
            const foe = Math.max(...sc.filter(x => x.pid !== pid).map(x => x.vp))
            const seat = st.seatOrder.indexOf(pid)
            const made = rec.stats?.[seat]
            const others = (rec.stats ?? []).filter((_, i) => i !== seat)
            const avg = (x: { powerTotal: number; turns: number }) => (x.turns ? x.powerTotal / x.turns : 0)
            const foeAvg = others.length ? others.reduce((n, x) => n + avg(x), 0) / others.length : 0
            const won = end.phase === 'ended' ? ((end.winners ?? []).includes(pid) ? 6 : -6) : 0
            total[j] += (mine - foe) + 0.8 * ((made ? avg(made) : 0) - foeAvg) * Math.min(4, end.superVillains.length) + won
          })
        }
      } finally { depth -= 1 }
      // the expert's own value breaks near-ties: the rollouts are few
      let best = 0
      const score = (j: number) => total[j] / K + 20 * values[cands[j]]
      for (let j = 1; j < cands.length; j++) if (score(j) > score(best)) best = j
      return cands[best]
    },
  })
  return base
}
