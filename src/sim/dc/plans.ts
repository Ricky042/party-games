// Plans for the league (leagueRun.ts): a route through the War of Light game a bot can be pushed toward. A lineage
// starts with its plan's cards valued higher (biasModel), a bias that decays as the lineage ages (lineageBias), so a
// plan that is truly bad can drift away; an exploring seat may commit to a plan for one whole game (commitOf).
import { WL_MAIN_DECK } from '../../data/dcWolCards'
import type { DcCard } from '../../types/dc'
import { PHASES, type ExpertModel, type SlopeKey } from '../../utils/dc/bots/expert'
import type { AnswerParams } from '../../utils/dc/bots/answers'
import { tagsOf } from '../../utils/dc/bots/planner'
import { mix, mulberry32 } from '../../utils/dc/bots/rng'

export interface Plan {
  id: string
  label: string
  /** the cards the plan values higher */
  pick?: (c: DcCard) => boolean
  /** cards the plan values half as much (a second tier: the enablers of the plan's payoffs) */
  pick2?: (c: DcCard) => boolean
  /** absolute adds to the enabler/payoff pair weights (times the bias level) */
  pairs?: Record<string, number>
  /** extra bias, in spreads, for the options that are not cards */
  options?: Partial<Record<'vp' | 'sv' | 'cycle', number>>
  /** absolute adds to the slopes (times the bias level) */
  slopes?: Partial<Record<SlopeKey, number>>
  /** the lineage's starting answers */
  answers?: Partial<AnswerParams>
}

const colour = (c: string, label: string): Plan => ({ id: c, label, pick: x => x.wl?.colour === c, slopes: { colourShare: 0.02 } })
export const PLANS: Record<string, Plan> = {
  open: { id: 'open', label: 'Open (no plan)' },
  yellow: colour('yellow', 'Yellow (fear, Madness)'),
  black: colour('black', 'Black (death, Undying)'),
  red: colour('red', 'Red (rage, Devour)'),
  white: colour('white', 'White (life, Resurrect)'),
  blue: colour('blue', 'Blue (hope, Surge)'),
  violet: colour('violet', 'Violet (love, Delirium)'),
  madness: { id: 'madness', label: 'Madness and discard (Sinestro)', pick: x => { const t = tagsOf(x); return t.has('madness') || t.has('discard') }, pick2: x => { const t = tagsOf(x); return t.has('mill') || t.has('surveil') },
    pairs: { 'madness<toss': 0.02, 'toss>madness': 0.02 }, answers: { madnessEdge: -0.6 } },
  dredge: {
    id: 'dredge', label: 'Thin the deck (Dredge, Devour, destroy)', pick: x => { const t = tagsOf(x); return (x.wl?.dredge ?? 0) > 0 || t.has('devour') || t.has('destroy') || t.has('tithe') },
    answers: { dredgeMax: 2, dredgeEdge: -0.4, devourFodder: 3.8 },
  },
  attack: { id: 'attack', label: 'Attacks', pick: x => !!x.attack },
  vp: { id: 'vp', label: 'Victory Points early', options: { vp: 1, sv: 0.5 } },
}

const memo = new Map<string, string[]>()
/** the card ids a plan values higher */
export function planCards(p: Plan): string[] {
  if (!p.pick) return []
  let ids = memo.get(p.id)
  if (!ids) { ids = [...new Set(WL_MAIN_DECK.filter(p.pick).map(c => c.id))]; memo.set(p.id, ids) }
  return ids
}

/** the card ids a plan values half as much (its second tier, without the first tier's cards) */
export function planCards2(p: Plan): string[] {
  if (!p.pick2) return []
  const key = `${p.id}:2`
  let ids = memo.get(key)
  if (!ids) { const first = new Set(planCards(p)); ids = [...new Set(WL_MAIN_DECK.filter(p.pick2).map(c => c.id))].filter(id => !first.has(id)); memo.set(key, ids) }
  return ids
}

/** the spread (standard deviation) of the main deck's card values in each phase */
export function valueSpread(m: ExpertModel): number[] {
  return Array.from({ length: PHASES }, (_, ph) => {
    const xs: number[] = []
    for (const c of WL_MAIN_DECK) { const v = m.values[c.id]?.[ph] ?? m.costCurve?.[ph]?.[Math.min(8, c.cost)]; if (v !== undefined) xs.push(v) }
    if (xs.length < 2) return 0.02
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length
    return Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (xs.length - 1)) || 0.02
  })
}

/** the model with the plan's cards worth k spreads more; k = 0 gives the model back */
export function biasModel(m: ExpertModel, p: Plan, k: number): ExpertModel {
  if (!k) return m
  const sd = valueSpread(m)
  const values = { ...m.values }
  const lift = (id: string, by: number, base?: number[]) => {
    const old = values[id] ?? base ?? Array.from({ length: PHASES }, () => 0)
    values[id] = old.map((v, ph) => +(v + by * k * sd[ph]).toFixed(5))
  }
  for (const id of planCards(p)) {
    const c = WL_MAIN_DECK.find(x => x.id === id)!
    lift(id, 1, Array.from({ length: PHASES }, (_, ph) => m.costCurve?.[ph]?.[Math.min(8, c.cost)] ?? 0))
  }
  for (const id of planCards2(p)) {
    const c = WL_MAIN_DECK.find(x => x.id === id)!
    lift(id, 0.5, Array.from({ length: PHASES }, (_, ph) => m.costCurve?.[ph]?.[Math.min(8, c.cost)] ?? 0))
  }
  for (const [id, by] of Object.entries(p.options ?? {})) if (values[id]) lift(id, by!)
  const slopes = { ...m.slopes }
  for (const [s, add] of Object.entries(p.slopes ?? {}) as [SlopeKey, number][]) slopes[s] = +((slopes[s] ?? 0) + add * k).toFixed(5)
  const out: ExpertModel = { ...m, values, slopes }
  if (p.pairs) { const pairs = { ...(m.pairs ?? {}) }; for (const [key, add] of Object.entries(p.pairs)) pairs[key] = +((pairs[key] ?? 0) + add * k).toFixed(5); out.pairs = pairs }
  return out
}

/** an exploring seat's plan for the whole of one game, or null (fixed by seed, game and seat) */
export function commitOf(seed: number, g: number, pid: string, rate: number, ids: string[]): string | null {
  if (rate <= 0 || !ids.length) return null
  const r = mulberry32(mix(mix(seed * 7919 + 17, g), pid.charCodeAt(pid.length - 1) * 131 + 29))
  if (r() >= rate) return null
  return ids[Math.floor(r() * ids.length)]
}

/** how strongly a lineage is pushed toward its plan at an age (in gates): b0 for `hold`, then decaying to nothing */
export function lineageBias(age: number, o = { b0: 1, hold: 3, decay: 0.7, floor: 0.05 }): number {
  if (age < o.hold) return o.b0
  const b = o.b0 * o.decay ** (age - o.hold + 1)
  return b < o.floor ? 0 : +b.toFixed(4)
}
