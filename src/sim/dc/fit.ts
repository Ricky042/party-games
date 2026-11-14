// Learned buy values for the expert bot (the plan's A3). Self-play with exploring bots: a share of their buy decisions is
// a uniform pick among everything they could do (each Line-Up card they can pay for, a Victory Point, the Super-Villain,
// the commander, a cycle, stopping). Because the pick is at random, what happens after it says what the option itself is
// worth: a ridge regression of the game's result (win share) on the option chosen, with the state of the game as
// covariates (Power in hand, stage, player count), gives each option's effect on the chance of winning, measured against
// stopping. A card's value is a curve by cost and stage plus its own deviation (shrunk hard: a card seen little stays on
// the curve); a few slopes say how the value moves with the deck (same colour, shared keywords, hero…).
import { WL_COMMANDERS, WL_MAIN_DECK } from '../../data/dcWolCards'
import { PHASES, SLOPES, type ExpertModel, type SlopeKey } from '../../utils/dc/bots/expert'
import type { Decision } from './bots'
import { solveRidge } from './stats'

const COST = new Map(WL_MAIN_DECK.map(c => [c.id, c.cost]))
const MAXCOST = 8
const MAXPOW = 14
/** every option but stopping, which is the zero the others are measured from */
export const FIT_IDS = [...WL_MAIN_DECK.map(c => c.id), 'vp', 'sv', 'cycle', ...WL_COMMANDERS.map(c => `call:${c.id}`)]
const AT = new Map(FIT_IDS.map((id, i) => [id, i]))
const nOpt = FIT_IDS.length
// columns: option×stage | cost×stage | slopes | power×stage | players | the seat's standing×stage
const cOpt = (i: number, ph: number) => i * PHASES + ph
const baseCurve = nOpt * PHASES
const cCurve = (cost: number, ph: number) => baseCurve + Math.min(MAXCOST, cost) * PHASES + ph
const baseSlope = baseCurve + (MAXCOST + 1) * PHASES
const basePow = baseSlope + SLOPES.length
const cPow = (pw: number, ph: number) => basePow + Math.min(MAXPOW, Math.max(0, pw)) * PHASES + ph
const basePlayers = basePow + (MAXPOW + 1) * PHASES
// where the seat stood when it chose, whatever it chose (a seat ahead wins more: that must not be put down to the option)
const baseState = basePlayers + 4
const N = baseState + 3 * PHASES

/** The sums a fit needs, added to decision by decision (so the games never have to be kept). */
export class FitSums {
  A = new Float64Array(N * N)
  b = new Float64Array(N)
  n = 0
  count: Record<string, number[]> = {}
  private col: number[] = []
  private val: number[] = []
  add(d: Decision, weight = 1) {
    if (d.y === undefined) return
    const { col, val } = this
    col.length = 0; val.length = 0
    const ph = Math.min(PHASES - 1, Math.max(0, d.ph))
    const oi = AT.get(d.id)
    if (d.id !== 'stop' && oi === undefined) return
    this.n += 1
    ;(this.count[d.id] ??= [0, 0, 0])[ph] += 1
    if (oi !== undefined) {
      col.push(cOpt(oi, ph)); val.push(1)
      const cost = COST.get(d.id)
      if (cost !== undefined) { col.push(cCurve(cost, ph)); val.push(1) }
      SLOPES.forEach((k, i) => { const v = d.f[k]; if (v) { col.push(baseSlope + i); val.push(v) } })
    }
    col.push(cPow(d.pw, ph)); val.push(1)
    col.push(basePlayers + Math.min(3, Math.max(0, d.n - 2))); val.push(1)
    if (d.s) {
      col.push(baseState + ph); val.push(d.s[0])
      col.push(baseState + PHASES + ph); val.push(d.s[1] / 10)
      col.push(baseState + 2 * PHASES + ph); val.push(d.s[2] / 8)
    }
    for (let x = 0; x < col.length; x++) {
      this.b[col[x]] += weight * val[x] * d.y
      for (let y = 0; y < col.length; y++) this.A[col[x] * N + col[y]] += weight * val[x] * val[y]
    }
  }
}

export interface FitOptions { ridgeCard?: number; ridgeCurve?: number; ridgeSlope?: number; ridgeOther?: number; nodes?: number; note?: string }

/** The model the decisions support. */
export function fitModel(sums: FitSums, o: FitOptions = {}): { model: ExpertModel; info: { decisions: number; count: Record<string, number[]>; dev: Record<string, number[]> } } {
  const ridge = new Float64Array(N)
  for (let i = 0; i < nOpt; i++) for (let ph = 0; ph < PHASES; ph++) ridge[cOpt(i, ph)] = COST.has(FIT_IDS[i]) ? o.ridgeCard ?? 300 : o.ridgeOther ?? 30
  for (let i = baseCurve; i < baseSlope; i++) ridge[i] = o.ridgeCurve ?? 20
  for (let i = baseSlope; i < basePow; i++) ridge[i] = o.ridgeSlope ?? 60
  for (let i = basePow; i < N; i++) ridge[i] = 0.5
  const x = solveRidge(sums.A, sums.b, ridge, N)
  const costCurve = Array.from({ length: PHASES }, (_, ph) => Array.from({ length: MAXCOST + 1 }, (_, c) => +x[cCurve(c, ph)].toFixed(5)))
  const values: Record<string, number[]> = {}
  const dev: Record<string, number[]> = {}
  FIT_IDS.forEach((id, i) => {
    const cost = COST.get(id)
    dev[id] = Array.from({ length: PHASES }, (_, ph) => +x[cOpt(i, ph)].toFixed(5))
    values[id] = dev[id].map((d, ph) => +(d + (cost !== undefined ? x[cCurve(cost, ph)] : 0)).toFixed(5))
  })
  const slopes: Partial<Record<SlopeKey, number>> = {}
  SLOPES.forEach((k, i) => { slopes[k] = +x[baseSlope + i].toFixed(5) })
  const model: ExpertModel = { values, slopes, costCurve, ...(o.nodes !== undefined ? { nodes: o.nodes } : {}), trainedAt: new Date().toISOString().slice(0, 10), note: o.note ?? `${sums.n} explored buy decisions` }
  return { model, info: { decisions: sums.n, count: sums.count, dev } }
}
