// Learned buy values for the expert bot (the plan's A3). Self-play with exploring bots: a share of their buy decisions is
// a uniform pick among everything they could do (each Line-Up card they can pay for, a Victory Point, the Super-Villain,
// the commander, a cycle, stopping). Because the pick is at random, what happens after it says what the option itself is
// worth: a ridge regression of the game's result (win share) on the option chosen, with the state of the game as
// covariates (Power in hand, stage, player count), gives each option's effect on the chance of winning, measured against
// stopping. A card's value is a curve by cost and stage plus its own deviation (shrunk hard: a card seen little stays on
// the curve); a few slopes say how the value moves with the deck (same colour, shared keywords, hero…).
import { WL_COMMANDERS, WL_MAIN_DECK } from '../../data/dcWolCards'
import { MAIN_DECK } from '../../data/dcCards'
import { BASE_EXT_KEYS, BASE_EXT_PRIOR, EXT_KEYS, EXT_PRIOR, PAIR_KEYS, PHASES, SLOPES, SR_EXT_KEYS, SR_EXT_PRIOR, SR_FIT_IDS, type ExpertModel, type SlopeKey } from '../../utils/dc/bots/expert'
import { SR_MAIN_DECK } from '../../data/dcSaltroadCards'
import type { Decision } from './bots'
import { solveRidge } from './stats'

/** The columns a fit works over, one layout a set: its options and costs, its fit weights (EXT_KEYS), and the older
 *  War of Light layouts a carried sums.bin may have. War of Light's is exactly the layout this file always had. */
export interface FitSpace {
  set: 'wol' | 'base' | 'saltroad'
  ids: string[]
  cost: Map<string, number>
  extKeys: string[]
  extPrior: Record<string, number>
  legacyN: number[]
  at: Map<string, number>
  nOpt: number; baseCurve: number; baseSlope: number; basePow: number; basePlayers: number; baseState: number
  basePair: number; baseDeck: number; baseExt: number; N: number
}
const MAXCOST = 8
const MAXPOW = 14
const NDECK = 8
function makeSpace(set: 'wol' | 'base' | 'saltroad', ids: string[], cost: Map<string, number>, extKeys: string[], extPrior: Record<string, number>): FitSpace {
  const nOpt = ids.length
  // columns: option×stage | cost×stage | slopes | power×stage | players | the seat's standing×stage
  const baseCurve = nOpt * PHASES
  const baseSlope = baseCurve + (MAXCOST + 1) * PHASES
  const basePow = baseSlope + SLOPES.length
  const basePlayers = basePow + (MAXPOW + 1) * PHASES
  // where the seat stood when it chose, whatever it chose (a seat ahead wins more: that must not be put down to the option)
  const baseState = basePlayers + 4
  // then the enabler/payoff pairs (card options only), then the deck shares they are measured against (every decision)
  const basePair = baseState + 3 * PHASES
  const baseDeck = basePair + PAIR_KEYS.length
  // then the fit with the deck by stage and each commander's lean (EXT_KEYS, card options only)
  const baseExt = baseDeck + NDECK
  const N = baseExt + extKeys.length
  // earlier War of Light layouts (before the pairs; before the fit and commander weights; before the fam and junk weights;
  // before the deny, hlink, crit, pp and vpLead weights, decision 463): an older sums.bin is the first block of the new matrix
  const legacyN = set === 'wol' ? [basePair, baseExt, baseExt + 30, baseExt + 33, baseExt + 36] : []
  return { set, ids, cost, extKeys, extPrior, legacyN, at: new Map(ids.map((id, i) => [id, i])), nOpt, baseCurve, baseSlope, basePow, basePlayers, baseState, basePair, baseDeck, baseExt, N }
}
const SPACES: Partial<Record<'wol' | 'base' | 'saltroad', FitSpace>> = {}
/** The layout for a set: War of Light's (its main deck, a Victory Point, the Super-Villain, a cycle, each commander), or the
 *  base set's (its main deck, the Kick, the Super-Villain, the Riddler's buy). */
export function fitSpace(set: string = 'wol'): FitSpace {
  // Saltroad (P4): its Road's cards, a Waterskin (`vp`, at 3), the Calamity, a cycle; its own fit features
  if (set === 'saltroad') return (SPACES.saltroad ??= makeSpace('saltroad', SR_FIT_IDS, new Map([...SR_MAIN_DECK.map(c => [c.id, c.cost] as [string, number]), ['vp', 3]]), SR_EXT_KEYS, SR_EXT_PRIOR))
  const k = set === 'base' ? 'base' : 'wol'
  return (SPACES[k] ??= k === 'wol'
    ? makeSpace('wol', [...WL_MAIN_DECK.map(c => c.id), 'vp', 'sv', 'cycle', ...WL_COMMANDERS.map(c => 'call:' + c.id)], new Map(WL_MAIN_DECK.map(c => [c.id, c.cost])), EXT_KEYS, EXT_PRIOR)
    : makeSpace('base', [...MAIN_DECK.map(c => c.id), 'kick', 'sv', 'riddler'], new Map([...MAIN_DECK.map(c => [c.id, c.cost] as [string, number]), ['kick', 3]]), BASE_EXT_KEYS, BASE_EXT_PRIOR))
}
/** every option but stopping, which is the zero the others are measured from (War of Light's) */
export const FIT_IDS = fitSpace('wol').ids
const cOpt = (i: number, ph: number) => i * PHASES + ph
const cCurve = (L: FitSpace, cost: number, ph: number) => L.baseCurve + Math.min(MAXCOST, cost) * PHASES + ph
const cPow = (L: FitSpace, pw: number, ph: number) => L.basePow + Math.min(MAXPOW, Math.max(0, pw)) * PHASES + ph

/** The sums a fit needs, added to decision by decision (so the games never have to be kept). */
export class FitSums {
  readonly L: FitSpace
  A: Float64Array
  b: Float64Array
  constructor(L: FitSpace = fitSpace('wol')) { this.L = L; this.A = new Float64Array(L.N * L.N); this.b = new Float64Array(L.N) }
  n = 0
  count: Record<string, number[]> = {}
  private col: number[] = []
  private val: number[] = []
  add(d: Decision, weight = 1) {
    if (d.y === undefined) return
    const { col, val, L } = this
    const N = L.N
    col.length = 0; val.length = 0
    const ph = Math.min(PHASES - 1, Math.max(0, d.ph))
    const oi = L.at.get(d.id)
    if (d.id !== 'stop' && oi === undefined) return
    this.n += 1
    ;(this.count[d.id] ??= [0, 0, 0])[ph] += 1
    if (oi !== undefined) {
      col.push(cOpt(oi, ph)); val.push(1)
      const cost = L.cost.get(d.id)
      if (cost !== undefined) { col.push(cCurve(L, cost, ph)); val.push(1) }
      SLOPES.forEach((k, i) => { const v = d.f[k]; if (v) { col.push(L.baseSlope + i); val.push(v) } })
      if (d.p) PAIR_KEYS.forEach((k, i) => { const v = d.p![k]; if (v) { col.push(L.basePair + i); val.push(v) } })
      if (d.e) L.extKeys.forEach((k, i) => { const v = d.e![k]; if (v) { col.push(L.baseExt + i); val.push(v) } })
    }
    col.push(cPow(L, d.pw, ph)); val.push(1)
    col.push(L.basePlayers + Math.min(3, Math.max(0, d.n - 2))); val.push(1)
    if (d.s) {
      col.push(L.baseState + ph); val.push(d.s[0])
      col.push(L.baseState + PHASES + ph); val.push(d.s[1] / 10)
      col.push(L.baseState + 2 * PHASES + ph); val.push(d.s[2] / 8)
    }
    if (d.g) for (let i = 0; i < NDECK; i++) { const v = d.g[i]; if (v) { col.push(L.baseDeck + i); val.push(v) } }
    for (let x = 0; x < col.length; x++) {
      this.b[col[x]] += weight * val[x] * d.y
      for (let y = 0; y < col.length; y++) this.A[col[x] * N + col[y]] += weight * val[x] * val[y]
    }
  }
  /** Add another set of sums, weighed (the champion loop carries an earlier champion's decisions at half weight). */
  merge(o: FitSums, w = 1) {
    for (let i = 0; i < this.A.length; i++) this.A[i] += w * o.A[i]
    for (let i = 0; i < this.b.length; i++) this.b[i] += w * o.b[i]
    this.n += w * o.n
    for (const [id, c] of Object.entries(o.count)) { const m = (this.count[id] ??= [0, 0, 0]); c.forEach((v, i) => { m[i] += w * v }) }
    return this
  }
  scale(k: number) { return new FitSums(this.L).merge(this, k) }
  /** [N, n] then A then b, as float64 */
  toBuffer(): Buffer {
    const out = new Float64Array(2 + this.A.length + this.b.length)
    out[0] = this.L.N; out[1] = this.n
    out.set(this.A, 2); out.set(this.b, 2 + this.A.length)
    return Buffer.from(out.buffer)
  }
  /** Throws when the columns differ (the card list changed since): the caller drops what it carried. */
  static fromBuffer(buf: Buffer, count: Record<string, number[]> = {}, L: FitSpace = fitSpace('wol')): FitSums {
    const f = new Float64Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
    const old = f[0], N = L.N
    if ((old !== N && !L.legacyN.includes(old)) || f.length !== 2 + old * old + old) throw new Error(`fit sums for ${old} columns, now ${N}`)
    const s = new FitSums(L)
    s.n = f[1]
    if (old === N) { s.A.set(f.subarray(2, 2 + N * N)); s.b.set(f.subarray(2 + N * N)) }
    else {
      // an earlier layout: its columns are the first ones of this one, the new columns have seen nothing yet
      for (let i = 0; i < old; i++) { s.A.set(f.subarray(2 + i * old, 2 + (i + 1) * old), i * N); s.b[i] = f[2 + old * old + i] }
    }
    s.count = count
    return s
  }
}

export interface FitOptions {
  /** shrink toward this model instead of toward nothing (the champion loop: a little data moves a good table a little) */
  prior?: ExpertModel
  ridgeCard?: number; ridgeCurve?: number; ridgeSlope?: number; /** the enabler/payoff weights (default 100) */ ridgePair?: number; /** the fit and commander weights (default 100) */ ridgeExt?: number; ridgeOther?: number; /** the play switches carried over (the prior's when absent) */ human?: ExpertModel['human']; nodes?: number; note?: string }

/** The model the decisions support. */
export function fitModel(sums: FitSums, o: FitOptions = {}): { model: ExpertModel; info: { decisions: number; count: Record<string, number[]>; dev: Record<string, number[]>; support: Record<string, number> } } {
  const L = sums.L
  const { N, nOpt, baseCurve, baseSlope, basePow, basePair, baseDeck, baseExt } = L
  const FIT_IDS = L.ids, COST = L.cost
  const ridge = new Float64Array(N)
  for (let i = 0; i < nOpt; i++) for (let ph = 0; ph < PHASES; ph++) ridge[cOpt(i, ph)] = COST.has(FIT_IDS[i]) ? o.ridgeCard ?? 300 : o.ridgeOther ?? 30
  for (let i = baseCurve; i < baseSlope; i++) ridge[i] = o.ridgeCurve ?? 20
  for (let i = baseSlope; i < basePow; i++) ridge[i] = o.ridgeSlope ?? 60
  for (let i = basePow; i < basePair; i++) ridge[i] = 0.5
  for (let i = basePair; i < baseDeck; i++) ridge[i] = o.ridgePair ?? 100
  for (let i = baseDeck; i < baseExt; i++) ridge[i] = 0.5
  for (let i = baseExt; i < N; i++) ridge[i] = o.ridgeExt ?? 100
  let b = sums.b
  if (o.prior) {
    const x0 = new Float64Array(N), pr = o.prior
    for (let ph = 0; ph < PHASES; ph++) for (let c = 0; c <= MAXCOST; c++) x0[cCurve(L, c, ph)] = pr.costCurve?.[ph]?.[c] ?? 0
    FIT_IDS.forEach((id, i) => {
      const cost = COST.get(id)
      for (let ph = 0; ph < PHASES; ph++) {
        const v = pr.values[id]?.[ph]
        if (v !== undefined) x0[cOpt(i, ph)] = v - (cost !== undefined ? x0[cCurve(L, cost, ph)] : 0)
      }
    })
    SLOPES.forEach((k, i) => { x0[baseSlope + i] = pr.slopes[k] ?? 0 })
    PAIR_KEYS.forEach((k, i) => { x0[basePair + i] = pr.pairs?.[k] ?? 0 })
    L.extKeys.forEach((k, i) => { x0[baseExt + i] = pr.ext?.[k] ?? L.extPrior[k] ?? 0 })
    b = Float64Array.from(sums.b, (v, i) => v + ridge[i] * x0[i])
  }
  const x = solveRidge(sums.A, b, ridge, N)
  const costCurve = Array.from({ length: PHASES }, (_, ph) => Array.from({ length: MAXCOST + 1 }, (_, c) => +x[cCurve(L, c, ph)].toFixed(5)))
  const values: Record<string, number[]> = {}
  const dev: Record<string, number[]> = {}
  FIT_IDS.forEach((id, i) => {
    const cost = COST.get(id)
    dev[id] = Array.from({ length: PHASES }, (_, ph) => +x[cOpt(i, ph)].toFixed(5))
    values[id] = dev[id].map((d, ph) => +(d + (cost !== undefined ? x[cCurve(L, cost, ph)] : 0)).toFixed(5))
  })
  const slopes: Partial<Record<SlopeKey, number>> = {}
  SLOPES.forEach((k, i) => { slopes[k] = +x[baseSlope + i].toFixed(5) })
  const pairs: Record<string, number> = {}
  PAIR_KEYS.forEach((k, i) => { pairs[k] = +x[basePair + i].toFixed(5) || 0 })
  const ext: Record<string, number> = {}
  L.extKeys.forEach((k, i) => { ext[k] = +x[baseExt + i].toFixed(5) || 0 })
  const support: Record<string, number> = {}
  PAIR_KEYS.forEach((k, i) => { support[k] = +sums.A[(basePair + i) * N + basePair + i].toFixed(3) })
  L.extKeys.forEach((k, i) => { support[k] = +sums.A[(baseExt + i) * N + baseExt + i].toFixed(3) })
  const human = o.human ?? o.prior?.human
  const model: ExpertModel = { values, slopes, costCurve, pairs, ext, ...(human ? { human } : {}), ...(o.nodes !== undefined ? { nodes: o.nodes } : {}), trainedAt: new Date().toISOString().slice(0, 10), note: o.note ?? `${sums.n} explored buy decisions` }
  return { model, info: { decisions: sums.n, count: sums.count, dev, support } }
}
