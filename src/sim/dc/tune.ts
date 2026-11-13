// Automatic tuning of the planner bot (the user, 2026-11-13): an evolution strategy over the weights in
// src/utils/dc/bots/weights.ts. Each generation the champion and λ mutated copies play the same games (the same deals,
// the same opponents, the same seats: common random numbers) against a pool of other bots; the best two play more games;
// a challenger replaces the champion only when its paired edge is clear (t above 1.64). Seeds are fresh every generation,
// and a hold-out run (seeds the tuning never used, opponents it never met) is the last word.
//   npm run tune -- --set wol --hours 8 --lambda 8 [--resume] [--holdout 1000]
// It writes sim-out/tune-<set>.json after every generation, and the accepted champion to src/utils/dc/bots/tuned/<set>.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { GREEDY } from '../../utils/dc/bots/greedy'
import { PLAN_KINDS, PLANNER, plannerFor } from '../../utils/dc/bots/planner'
import { mix, mulberry32 } from '../../utils/dc/bots/rng'
import type { Bot } from '../../utils/dc/bots/types'
import { clampWeights, DEFAULT_WEIGHTS, WEIGHT_RANGES, type BotWeights } from '../../utils/dc/bots/weights'
import { HEURISTIC } from './policies/heuristic'
import { RANDOM } from './policies/random'
import { runGame } from './runGame'
import { PLAYERS, setKeyOf, type SetKey } from './setups'

function args(argv: string[]) {
  const out: Record<string, string> = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue
    const [k, v] = argv[i].slice(2).split('=')
    out[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true')
  }
  return out
}
const a = args(process.argv.slice(2))
const set: SetKey = setKeyOf(a.set ?? 'wol') ?? (() => { throw new Error('unknown set') })()
const hours = Number(a.hours ?? 1)
const lambda = Number(a.lambda ?? 8)
const rung1 = Number(a.rung1 ?? 120)
const rung2 = Number(a.rung2 ?? 400)
const [minP, maxP] = PLAYERS[set]
const OUT = `sim-out/tune-${set}.json`
const BEST = `src/utils/dc/bots/tuned/${set}.json`
const kind = (n: string) => PLAN_KINDS.find(b => b.name === n)!

/** The opponents the champion is trained against; the held-out ones are never in it. */
const POOL: Bot[] = [GREEDY, PLANNER, ...['attack', 'undying', 'black', 'devour', 'delirium', 'tide'].map(kind)]
const UNSEEN: Bot[] = [HEURISTIC, RANDOM, ...['power', 'madness', 'white', 'yellow'].map(kind)]

/** The candidate's win share in each of `n` games (a shared win counts 1/winners), against opponents drawn by game. */
function play(cand: Bot, n: number, seed: number, pool: Bot[]): number[] {
  const out: number[] = []
  for (let g = 0; g < n; g++) {
    const players = minP + (g % (maxP - minP + 1))
    const r = mulberry32(mix(seed, g, 77))
    const opp = [...pool].sort(() => r() - 0.5).slice(0, players - 1)
    const rec = runGame({ set, players, seed, game: g, bots: [cand, ...opp], roundTripEvery: 0, moveCap: 4000 })
    const idx = rec.policies.map((p, i) => (p === cand.name ? i : -1)).filter(i => i >= 0)
    const won = idx.some(i => rec.winners.includes(rec.seats[i]))
    out.push(won ? 1 / Math.max(1, rec.winners.length) : 0)
  }
  return out
}
const mean = (x: number[]) => x.reduce((t, v) => t + v, 0) / (x.length || 1)
function paired(c: number[], base: number[]) {
  const d = c.map((v, i) => v - base[i])
  const m = mean(d)
  const sd = Math.sqrt(d.reduce((t, v) => t + (v - m) ** 2, 0) / Math.max(1, d.length - 1))
  return { diff: m, t: sd ? m / (sd / Math.sqrt(d.length)) : 0 }
}

function mutate(w: BotWeights, rng: () => number, scale: number): BotWeights {
  const out = { ...w }
  for (const k of Object.keys(WEIGHT_RANGES) as (keyof BotWeights)[]) {
    if (rng() > 0.4) continue
    const [lo, hi, step] = WEIGHT_RANGES[k]
    const gauss = Math.sqrt(-2 * Math.log(rng() + 1e-9)) * Math.cos(2 * Math.PI * rng())
    out[k] = Math.min(hi, Math.max(lo, out[k] + gauss * step * scale))
    if (k === 'openingBuys' || k === 'vpLateSv' || k === 'heroColour') out[k] = Math.round(out[k])
  }
  return out
}

interface Checkpoint { gen: number; champion: BotWeights; history: { gen: number; accepted: boolean; diff: number; t: number }[]; scale: number }
let cp: Checkpoint = { gen: 0, champion: { ...DEFAULT_WEIGHTS }, history: [], scale: 1 }
if (a.resume && existsSync(OUT)) { cp = JSON.parse(readFileSync(OUT, 'utf8')); cp.champion = { ...DEFAULT_WEIGHTS, ...cp.champion } }
mkdirSync('sim-out', { recursive: true })

const bot = (w: BotWeights, name = 'cand') => plannerFor(name, undefined, w)
const t0 = Date.now()
const rng = mulberry32(mix(Number(a.seed ?? 5), cp.gen, 3))
while ((Date.now() - t0) / 3.6e6 < hours && !a.holdout) {
  cp.gen += 1
  const seed = 1000 + cp.gen
  const cands = Array.from({ length: lambda }, () => mutate(cp.champion, rng, cp.scale))
  const base = play(bot(cp.champion), rung1, seed, POOL)
  const first = cands.map(w => ({ w, ...paired(play(bot(w), rung1, seed, POOL), base) }))
  first.sort((x, y) => y.diff - x.diff)
  const top = first.slice(0, 2)
  const base2 = play(bot(cp.champion), rung2, seed + 500000, POOL)
  const second = top.map(c => ({ w: c.w, ...paired(play(bot(c.w), rung2, seed + 500000, POOL), base2) })).sort((x, y) => y.diff - x.diff)
  const best = second[0]
  const accepted = !!best && best.t > 1.64 && best.diff > 0
  if (accepted) { cp.champion = best.w; cp.scale = Math.min(2, cp.scale * 1.1) } else cp.scale = Math.max(0.4, cp.scale * 0.93)
  cp.history.push({ gen: cp.gen, accepted, diff: best?.diff ?? 0, t: best?.t ?? 0 })
  writeFileSync(OUT, JSON.stringify(cp, null, 2))
  console.log(`gen ${cp.gen}: best edge ${(100 * (best?.diff ?? 0)).toFixed(1)} pts (t ${(best?.t ?? 0).toFixed(2)}) ${accepted ? 'ACCEPTED' : 'kept the champion'}; scale ${cp.scale.toFixed(2)}; ${((Date.now() - t0) / 60000).toFixed(0)} min`)
}

// the last word: the champion against the defaults, on seeds the tuning never used, against opponents it never met
const n = Number(a.holdout ?? 1000)
const champ = bot(cp.champion, 'champion')
const def = bot(DEFAULT_WEIGHTS, 'default')
const seedH = 2_000_000
const both = [...POOL, ...UNSEEN]
const vsDefault = paired(play(champ, n, seedH, both), play(def, n, seedH, both))
const vsGreedy = mean(play(champ, n, seedH + 1, [GREEDY]))
const vsUnseen = paired(play(champ, n, seedH + 2, UNSEEN), play(def, n, seedH + 2, UNSEEN))
console.log(`hold-out (${n} games): champion minus default ${(100 * vsDefault.diff).toFixed(1)} pts (t ${vsDefault.t.toFixed(2)}); vs unseen bots ${(100 * vsUnseen.diff).toFixed(1)} pts (t ${vsUnseen.t.toFixed(2)}); win share vs greedy alone ${(100 * vsGreedy).toFixed(1)}%`)
if (vsDefault.diff > 0 && vsUnseen.diff >= 0 && !a['no-save']) {
  const saved = { weights: clampWeights(cp.champion), trainedAt: new Date().toISOString().slice(0, 10), generations: cp.gen, holdout: { vsDefaultPts: +(100 * vsDefault.diff).toFixed(1), vsUnseenPts: +(100 * vsUnseen.diff).toFixed(1), vsGreedyShare: +(100 * vsGreedy).toFixed(1), games: n } }
  writeFileSync(BEST, JSON.stringify(saved, null, 2) + '\n')
  console.log(`saved ${BEST}`)
} else console.log('not saved: the champion did not beat the defaults on the hold-out')
