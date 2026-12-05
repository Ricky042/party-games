// The simulator's bots by name (a worker gets a name, not a function). Besides the app's levels:
//   hard-v0[:as=<label>]  Hard with the weights frozen on 2026-11-14 (frozen/hard-v0.json): the league's fixed yardstick
//   x                  the expert; options after a colon, comma-separated:
//     m=<file|none|shipped>   its model (default shipped: src/utils/dc/bots/tuned/wolExpert.json; none: the planner's scores)
//     n=<nodes>               the turn search's node cap
//     eps=<0..1>              explore: this share of buy decisions is a uniform pick among the options, and is recorded
//     force=<card id>         buy this card whenever it is offered and affordable (once a copy)
//     never=<card id>         never buy it
//     both=<id+id>            force both (a pair trial)
//     call=never|always       the commander ablation
//     apx=<scale>             explore the answers: each seat's thresholds nudged ±scale steps at random (answerSearch.ts)
//     pl=<plan>,pb=<k>        a lineage's plan (plans.ts): its cards valued k spreads higher (k 0: as without)
//     pcx=<rate>,pcb=<k>[,pcs=<plan+plan>]  whole-game plans: a seat commits to a random plan for a game at this rate
//     rv=1                    the model's values moved for the patch in force (rebalance/revalue.ts: the tuner's second judge)
//     as=<label>              the name it goes by in the results
//   thin[:dredge=2,target=8,vp=1,res=1,def=1,aim=1,n=12,vponly=1,as=<label>]  the thin-deck bot (policies/thin.ts), sim only
//   oracle             the search oracle (policies/search.ts), sim only
//   master[:as=<label>]  the app's Master level under another name
//   net:<weights.bin>[,sample=1,t=<temp>,think=1,rules=<feed+punch+dodge+plague+hold>,style=<style>,as=<label>]  the ML
//     net (docs/ml.md); think: with the play-order search (ml/search.ts); rules: with the passive rules (ml/rules.ts);
//     style: its buys nudged (ml/styles.ts): mill, rush, colour:<colour>, engine:<name>, or @<file.json> holding a style
//     (not with think)
// and every name the CLI already knew (random, greedy, heuristic, planner, hard, expert, a plan kind).
import { existsSync, readFileSync } from 'node:fs'
import { GREEDY } from '../../utils/dc/bots/greedy'
import { PLAN_KINDS, PLANNER, plannerFor } from '../../utils/dc/bots/planner'
import { botFor } from '../../utils/dc/bots/drive'
import { expertFor, type BuyCtx, type BuyOption, type ExpertHooks, type ExpertModel } from '../../utils/dc/bots/expert'
import { expertModel, tunedWeights } from '../../utils/dc/bots/tuned'
import { clampWeights } from '../../utils/dc/bots/weights'
import { clampAnswers, type AnswerParams } from '../../utils/dc/bots/answers'
import { answerSigns, perturb } from './answerSearch'
import { biasModel, commitOf, PLANS } from './plans'
import { revalued } from './rebalance/revalued'
import { optionValue } from '../../utils/dc/bots/expert'
import { viewOf } from '../../utils/dc/bots/view'
import type { DcState } from '../../types/dc'
import type { View } from '../../utils/dc/bots/types'
import type { Bot, BotSet } from '../../utils/dc/bots/types'
import frozen from './frozen/hard-v0.json'
import { HEURISTIC } from './policies/heuristic'
import { RANDOM } from './policies/random'
import { oracleFor } from './policies/search'
import { thinFor } from './policies/thin'
import { Net, weightsFrom, type Weights } from '../../utils/dc/ml/net'
import { netBot } from '../../utils/dc/ml/netBot'
import { sightFor, withPassiveRules } from '../../utils/dc/ml/rules'
import { thinkingBot } from '../../utils/dc/ml/search'
import { biasOf, styleOfSpec } from '../../utils/dc/ml/styles'

/** A buy decision an exploring bot made at random: what it chose among what, and where the game stood. `y` (its win
 *  share) is filled in when the game ends. */
export interface Decision { pid: string; id: string; ph: number; n: number; pw: number; f: Record<string, number>; k: number; /** where the seat stood, whatever it chose: its lead (tens of VP, -1..1), cards owned, Super-Villains left */ s?: [number, number, number]; /** enabler/payoff features of the option (PAIR_KEYS) and the deck shares held fixed in the fit */ p?: Record<string, number>; g?: number[]; /** fit and commander features (EXT_KEYS) */ e?: Record<string, number>; y?: number }
/** Where the exploring bots of the game being played put their decisions (the worker reads and clears it). */
export const DECISIONS: Decision[] = []
/** apx: the game being played (the worker sets it before each game), which with the seat fixes its nudges */
export const AP_GAME = { seed: 0, g: 0 }

const models = new Map<string, ExpertModel | undefined>()
function modelOf(set: BotSet, m: string | undefined): ExpertModel | undefined {
  if (!m || m === 'shipped') return expertModel(set)
  if (m === 'none') return undefined
  if (!models.has(m)) models.set(m, existsSync(m) ? JSON.parse(readFileSync(m, 'utf8')) as ExpertModel : undefined)
  return models.get(m)
}

import { buyFeatures, deckShares, extFeatures, pairFeatures } from '../../utils/dc/bots/expert'

export function botOf(spec: string, set: BotSet): Bot {
  const [head, rest = ''] = [spec.slice(0, spec.indexOf(':') < 0 ? spec.length : spec.indexOf(':')), spec.indexOf(':') < 0 ? '' : spec.slice(spec.indexOf(':') + 1)]
  if (head === 'random') return RANDOM
  if (head === 'greedy') return GREEDY
  if (head === 'heuristic') return HEURISTIC
  if (head === 'planner') return PLANNER
  if (head === 'hard') return botFor('hard', set)
  if (head === 'expert') return botFor('expert', set)
  // master[:as=<label>]: the app's Master level (War of Light's league champion), under another name if wanted
  if (head === 'master') { const as = rest.startsWith('as=') ? rest.slice(3) : 'master'; return { ...botFor('master', set), name: as } }
  // the ML net (netBotOf, below)
  if (head === 'net') return netBotOf(rest)
  if (head === 'hard-v0') return plannerFor(rest.startsWith('as=') ? rest.slice(3) : 'hard-v0', undefined, clampWeights(frozen.weights))
  if (head === 'oracle') return oracleFor(spec, set, rest)
  if (head === 'thin') {
    const o: Record<string, string> = {}
    for (const kv of rest.split(',').filter(Boolean)) { const i = kv.indexOf('='); o[kv.slice(0, i)] = kv.slice(i + 1) }
    const num = (k: string) => (o[k] !== undefined ? Number(o[k]) : undefined)
    return thinFor(o.as ?? spec, set, {
      ...(num('dredge') !== undefined ? { dredge: num('dredge')! } : {}), ...(num('target') !== undefined ? { target: num('target') } : {}),
      ...(num('vp') !== undefined ? { vp: num('vp') !== 0 } : {}), ...(num('res') !== undefined ? { res: num('res')! } : {}),
      ...(num('def') !== undefined ? { def: num('def')! } : {}), ...(num('aim') !== undefined ? { aim: num('aim')! } : {}),
      ...(num('n') !== undefined ? { nodes: num('n')! } : {}), ...(o.vponly === '1' ? { vponly: true } : {}),
    })
  }
  if (head === 'x') {
    const o: Record<string, string> = {}
    for (const kv of rest.split(',').filter(Boolean)) { const i = kv.indexOf('='); o[kv.slice(0, i)] = kv.slice(i + 1) }
    const loaded = o.rv === '1' ? revalued(modelOf(set, o.m)) : modelOf(set, o.m)
    // nopairs=1: the model without its enabler/payoff weights (for comparing)
    const base = loaded && o.nopairs === '1' && loaded.pairs ? (({ pairs: _p, ...rest }) => rest as ExpertModel)(loaded) : loaded
    const pb = Number(o.pb ?? 0)
    const model = base && o.pl && pb && PLANS[o.pl] ? biasModel(base, PLANS[o.pl], pb) : base
    // tb, odds, look: decision 463's play switches set or cleared for this seat (ablations)
    const hu = ['tb', 'odds', 'look'].some(k => o[k] !== undefined) && model
      ? { ...model, human: { ...(model.human ?? {}), ...(o.tb !== undefined ? { turnBuy: Number(o.tb) } : {}), ...(o.odds !== undefined ? { odds: Number(o.odds) } : {}), ...(o.look !== undefined ? { look: Number(o.look) } : {}) } }
      : model
    const withNodes = o.n !== undefined ? { ...(hu ?? { values: {}, slopes: {} }), nodes: Number(o.n) } : hu
    // a model with no values but a node cap still buys by the planner's scores (optionValue falls back option by option)
    const hooks: ExpertHooks = {}
    if (o.call === 'never' || o.call === 'always') hooks.call = o.call
    const eps = Number(o.eps ?? 0)
    const force = [...(o.force ? [o.force] : []), ...(o.both ? o.both.split('+') : [])]
    const never = o.never ? o.never.split('+') : []
    if (eps > 0 || force.length || never.length) {
      hooks.onBuy = (options: BuyOption[], values: number[], ctx: BuyCtx, pid, _st, rng) => {
        const want = options.findIndex(q => force.includes(q.id) && !ctx.owned.some(c => c.id === q.id))
        if (want >= 0) return want
        if (eps > 0 && options.length > 1 && rng() < eps) {
          const k = Math.floor(rng() * options.length)
          const q = options[k]
          DECISIONS.push({ pid, id: q.id, ph: ctx.phase, n: ctx.players, pw: Math.min(14, ctx.power), f: buyFeatures(q, ctx) as Record<string, number>, k: options.length, s: [ctx.lead, ctx.owned.length, ctx.svLeft], p: pairFeatures(q, ctx), g: deckShares(ctx), e: extFeatures(q, ctx) })
          return k
        }
        if (never.length) {
          let best = -1
          for (let i = 0; i < options.length; i++) if (!never.includes(options[i].id) && (best < 0 || values[i] > values[best])) best = i
          if (best >= 0 && values[best] <= 0) { const stop = options.findIndex(q => q.id === 'stop'); return stop >= 0 ? stop : best }
          return best >= 0 ? best : undefined
        }
        return undefined
      }
    }
    // buy=hard: the expert's play with Hard's buying (an ablation: which half makes the difference)
    if (o.buy === 'hard') {
      const hb = botFor('hard', set), prev = hooks.onBuy
      hooks.onBuy = (options, values, ctx, pid, st, rng) => {
        const r = prev?.(options, values, ctx, pid, st, rng)
        if (r !== undefined) return r
        const m = hb.move(viewOf(st, pid, set), options.map(q => q.move), rng)
        const i = options.findIndex(q => JSON.stringify(q.move) === JSON.stringify(m))
        return i >= 0 ? i : undefined
      }
    }
    // apx=<scale>: each seat's answer thresholds nudged a step each way at random, the same for the whole game
    const apx = Number(o.apx ?? 0)
    if (apx > 0) {
      const base = clampAnswers(model?.answers)
      const cache = new Map<string, AnswerParams>()
      hooks.answerParams = view => {
        const key = `${AP_GAME.seed}:${AP_GAME.g}:${view.me}`
        let p = cache.get(key)
        if (!p) {
          if (cache.size > 64) cache.clear()
          const signs = answerSigns(AP_GAME.seed, AP_GAME.g, view.me)
          p = perturb(base, signs, apx)
          cache.set(key, p)
        }
        return p
      }
    }
    // pcx: a seat commits to one plan for the whole game (in place of the lineage's own lean)
    const commit = commitSpec(spec)
    if (commit && base) {
      const biased = new Map<string, ExpertModel>()
      const bw = tunedWeights(set)
      let seen: DcState | null = null, seenPid = '', view: View | null = null
      hooks.value = (opt, ctx, st, pid) => {
        const plan = commitOf(AP_GAME.seed, AP_GAME.g, pid, commit.rate, commit.ids)
        if (!plan) return undefined
        let bm = biased.get(plan)
        if (!bm) { bm = biasModel(base, PLANS[plan], commit.k); biased.set(plan, bm) }
        if (st !== seen || pid !== seenPid || !view) { view = viewOf(st, pid, set); seen = st; seenPid = pid }
        return optionValue(opt, ctx, view, bm, bw)
      }
    }
    return expertFor(o.as ?? spec, set, withNodes, tunedWeights(set), hooks)
  }
  const kind = PLAN_KINDS.find(b => b.name === head)
  if (kind) return kind
  throw new Error(`unknown bot ${spec}`)
}

const nets = new Map<string, Net>()
let make = (w: Weights): Net => new Net(w)
/** How this process makes its nets, Net by default: the training and eval command line takes the faster one with the same
 *  numbers (ml/cli.ts). Handed in from there, so that nothing else loads it. */
export function setNetMaker(maker: (w: Weights) => Net) { make = maker; nets.clear() }
export function netFrom(w: Weights): Net { return make(w) }
/** A weights file (flat float32, net.ts's order) as a net, loaded once a process. */
export function loadNet(path: string): Net {
  let n = nets.get(path)
  if (!n) {
    const b = readFileSync(path)
    n = netFrom(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
    nets.set(path, n)
  }
  return n
}
function netBotOf(rest: string): Bot {
  const [path, ...kvs] = rest.split(',')
  const o: Record<string, string> = {}
  for (const kv of kvs) { const i = kv.indexOf('='); o[kv.slice(0, i)] = kv.slice(i + 1) }
  const name = o.as ?? 'net'
  const r = o.rules ? new Set(o.rules.split('+')) : null
  const rules = r ? { feed: r.has('punch') ? 'punch' as const : r.has('feed'), dodge: r.has('dodge'), plague: r.has('plague'), hold: r.has('hold') } : undefined
  const style = o.style ? styleOfSpec(o.style.startsWith('@') ? JSON.parse(readFileSync(o.style.slice(1), 'utf8')) : o.style) : null
  if (style && o.think === '1') throw new Error('net: a thinking bot has no style')
  // a thinking bot follows them in the turns it tries out too
  if (o.think === '1') return thinkingBot(loadNet(path), { name, ...(rules ? { rules } : {}) })
  const bot = netBot(loadNet(path), { name, sample: o.sample === '1', temperature: o.t ? Number(o.t) : 1, see: sightFor(rules || undefined), ...(style ? { bias: biasOf(style) } : {}) })
  return rules ? withPassiveRules(bot, rules) : bot
}

/** an x spec's whole-game plan commitment (pcx), or null */
export function commitSpec(spec: string): { rate: number; k: number; ids: string[] } | null {
  if (!spec.startsWith('x:')) return null
  const o: Record<string, string> = {}
  for (const kv of spec.slice(2).split(',').filter(Boolean)) { const i = kv.indexOf('='); o[kv.slice(0, i)] = kv.slice(i + 1) }
  const rate = Number(o.pcx ?? 0)
  if (!(rate > 0)) return null
  return { rate, k: Number(o.pcb ?? 1.5), ids: o.pcs ? o.pcs.split('+').filter(p => PLANS[p]) : Object.keys(PLANS).filter(p => p !== 'open') }
}
