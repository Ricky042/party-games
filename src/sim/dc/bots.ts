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
//     as=<label>              the name it goes by in the results
//   oracle             the search oracle (policies/search.ts), sim only
// and every name the CLI already knew (random, greedy, heuristic, planner, hard, expert, a plan kind).
import { existsSync, readFileSync } from 'node:fs'
import { GREEDY } from '../../utils/dc/bots/greedy'
import { PLAN_KINDS, PLANNER, plannerFor } from '../../utils/dc/bots/planner'
import { botFor } from '../../utils/dc/bots/drive'
import { expertFor, type BuyCtx, type BuyOption, type ExpertHooks, type ExpertModel } from '../../utils/dc/bots/expert'
import { expertModel, tunedWeights } from '../../utils/dc/bots/tuned'
import { clampWeights } from '../../utils/dc/bots/weights'
import type { Bot, BotSet } from '../../utils/dc/bots/types'
import frozen from './frozen/hard-v0.json'
import { HEURISTIC } from './policies/heuristic'
import { RANDOM } from './policies/random'
import { oracleFor } from './policies/search'

/** A buy decision an exploring bot made at random: what it chose among what, and where the game stood. `y` (its win
 *  share) is filled in when the game ends. */
export interface Decision { pid: string; id: string; ph: number; n: number; pw: number; f: Record<string, number>; k: number; /** where the seat stood, whatever it chose: its lead (tens of VP, -1..1), cards owned, Super-Villains left */ s?: [number, number, number]; y?: number }
/** Where the exploring bots of the game being played put their decisions (the worker reads and clears it). */
export const DECISIONS: Decision[] = []

const models = new Map<string, ExpertModel | undefined>()
function modelOf(set: BotSet, m: string | undefined): ExpertModel | undefined {
  if (!m || m === 'shipped') return expertModel(set)
  if (m === 'none') return undefined
  if (!models.has(m)) models.set(m, existsSync(m) ? JSON.parse(readFileSync(m, 'utf8')) as ExpertModel : undefined)
  return models.get(m)
}

import { buyFeatures } from '../../utils/dc/bots/expert'

export function botOf(spec: string, set: BotSet): Bot {
  const [head, rest = ''] = [spec.slice(0, spec.indexOf(':') < 0 ? spec.length : spec.indexOf(':')), spec.indexOf(':') < 0 ? '' : spec.slice(spec.indexOf(':') + 1)]
  if (head === 'random') return RANDOM
  if (head === 'greedy') return GREEDY
  if (head === 'heuristic') return HEURISTIC
  if (head === 'planner') return PLANNER
  if (head === 'hard') return botFor('hard', set)
  if (head === 'expert') return botFor('expert', set)
  if (head === 'hard-v0') return plannerFor(rest.startsWith('as=') ? rest.slice(3) : 'hard-v0', undefined, clampWeights(frozen.weights))
  if (head === 'oracle') return oracleFor(spec, set, rest)
  if (head === 'x') {
    const o: Record<string, string> = {}
    for (const kv of rest.split(',').filter(Boolean)) { const i = kv.indexOf('='); o[kv.slice(0, i)] = kv.slice(i + 1) }
    const model = modelOf(set, o.m)
    const withNodes = o.n !== undefined ? { ...(model ?? { values: {}, slopes: {} }), nodes: Number(o.n) } : model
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
          DECISIONS.push({ pid, id: q.id, ph: ctx.phase, n: ctx.players, pw: Math.min(14, ctx.power), f: buyFeatures(q, ctx) as Record<string, number>, k: options.length, s: [ctx.lead, ctx.owned.length, ctx.svLeft] })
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
    return expertFor(o.as ?? spec, set, withNodes, tunedWeights(set), hooks)
  }
  const kind = PLAN_KINDS.find(b => b.name === head)
  if (kind) return kind
  throw new Error(`unknown bot ${spec}`)
}
