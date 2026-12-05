// The saved-data seed pass (no games): from games already played (the tiers files) it ranks the main-deck cards by how much they
// look like drivers of the early lead, and orders the rule levers, so the tuner starts where the evidence points. Pure; the
// command line (tools/wol/rebalance-seed.ts) reads the files and feeds the records in.
//   a  early-buy excess: the lift of seats that bought the card in their first E turns, above same-cost peers', shrunk n/(n+60)
//   b  leader over-representation: how often the card was an early buy of the seat that led the early spend AND won, against all
//   c  big turns: the Power of the turns the card was played in, above the average for that own-turn number (own turn ≥ 3)
//   d  swap value: what the swap analysis measured for picking the card
// Score = 0.35·z(a) + 0.25·z(b) + 0.25·z(c) + 0.15·z(d), each part a rank-normal z over the cards it has.
import { WL_BACKS, WL_MAIN_DECK } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { EARLY, excessTable, type CardTally } from './objective'
import { LEVERS } from './ladder'

export interface SeatRec { p: number; g: number; seat: number; win: number; vp: number; buys: [number, string, number][] }
export interface TurnRec { p: number; g: number; seat: number; own: number; pw: number; plays: string[]; drawn?: number }
export interface SwapCard { id: string; v: number; se: number }

export interface SeedCard {
  id: string; name: string; cost: number; colour: string; draw: number; madness: boolean
  score: number
  parts: { a: number | null; b: number | null; c: number | null; d: number | null }
  n: number
}
export interface Seed { generatedAt: string; source: string; E: number; cards: SeedCard[]; rules: string[]; boughtVpShare: number; games: number }

/** Φ⁻¹ (Acklam's rational approximation). */
export function normInv(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const lo = 0.02425
  if (p < lo) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1) }
  if (p > 1 - lo) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1) }
  const q = p - 0.5, r = q * q
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

/** Rank-normal z of each value (ties share the mean rank); ids with no value are left out. */
export function rankZ(values: Record<string, number>): Record<string, number> {
  const ids = Object.keys(values).sort((x, y) => values[x] - values[y])
  const out: Record<string, number> = {}
  let i = 0
  while (i < ids.length) {
    let j = i
    while (j + 1 < ids.length && values[ids[j + 1]] === values[ids[i]]) j++
    const rank = (i + j) / 2 + 1
    for (let k = i; k <= j; k++) out[ids[k]] = normInv((rank - 0.5) / ids.length)
    i = j + 1
  }
  return out
}

export class SeedAcc {
  readonly E: number
  private front = new Map<string, string>()
  private cost = new Map<string, number>()
  private deck: Map<string, DcCard>
  /** a: the cards' early-buy tallies (objective.ts CardTally) */
  private tally: Record<string, CardTally> = {}
  /** b */
  private lw: Record<string, number> = {}
  private all: Record<string, number> = {}
  private groups = new Map<string, SeatRec[]>()
  games = 0
  private vpBought = 0
  private winVp = 0
  /** c: Power by (players, own turn) and by card in each */
  private base = new Map<string, [number, number]>()
  private byCard = new Map<string, Map<string, [number, number, number]>>()
  private drawn = new Map<string, [number, number]>()

  constructor(deck: readonly DcCard[] = WL_MAIN_DECK, backs: readonly DcCard[] = WL_BACKS, E = EARLY) {
    this.E = E
    this.deck = new Map(deck.map(c => [c.id, c]))
    for (const c of deck) this.cost.set(c.id, c.cost)
    // a Black Lantern back reads as its front
    for (const c of deck) if (c.blBack) this.front.set(c.blBack, c.id)
    for (const b of backs) if (!this.front.has(b.id)) { /* a back with no front in this deck: left as it is */ }
  }
  private frontOf = (id: string) => this.front.get(id) ?? id

  addSeat(r: SeatRec) {
    const key = `${r.p}:${r.g}`
    const g = this.groups.get(key) ?? []
    g.push(r)
    this.groups.set(key, g)
    if (g.length === r.p) { this.flush(g); this.groups.delete(key) }
  }

  private flush(seats: SeatRec[]) {
    this.games += 1
    const spend = seats.map(s => s.buys.filter(b => b[0] <= this.E).reduce((t, b) => t + (this.cost.get(this.frontOf(b[1])) ?? 0), 0))
    const top = Math.max(...spend)
    seats.forEach((s, i) => {
      const lift = s.win * seats.length
      const leaderWon = spend[i] === top && s.win > 0
      const seen = new Set<string>()
      for (const [turn, raw] of s.buys) {
        const id = this.frontOf(raw)
        if (raw === 'vp') { this.vpBought += s.win > 0 ? 1 : 0; continue }
        if (!this.cost.has(id)) continue
        if (turn > this.E || seen.has(id)) continue
        seen.add(id)
        const t = (this.tally[id] ??= [0, 0, 0, 0, 0, this.cost.get(id)!])
        t[2] += 1; t[3] += lift; t[4] += lift * lift
        this.all[id] = (this.all[id] ?? 0) + 1
        if (leaderWon) this.lw[id] = (this.lw[id] ?? 0) + 1
      }
      if (s.win > 0) this.winVp += s.vp / s.win
    })
  }

  addTurn(r: TurnRec) {
    const bk = `${r.p}:${r.own}`
    const b = this.base.get(bk) ?? [0, 0]
    b[0] += 1; b[1] += r.pw
    this.base.set(bk, b)
    if (r.own < 3) return
    const seen = new Set<string>()
    for (const raw of r.plays) {
      const id = this.frontOf(raw)
      if (!this.cost.has(id) || seen.has(id)) continue
      seen.add(id)
      const m = this.byCard.get(id) ?? new Map<string, [number, number, number]>()
      const e = m.get(bk) ?? [0, 0, 0]
      e[0] += 1; e[1] += r.pw; e[2] += r.pw * r.pw
      m.set(bk, e); this.byCard.set(id, m)
      if (r.drawn !== undefined) { const d = this.drawn.get(id) ?? [0, 0]; d[0] += 1; d[1] += r.drawn; this.drawn.set(id, d) }
    }
  }

  /** The ranking and the lever order. */
  result(swap: readonly SwapCard[] = [], source = '', top = 30): Seed {
    const a = Object.fromEntries(Object.entries(excessTable(this.tally)).filter(([, t]) => t.n >= 10).map(([id, t]) => [id, t.excess]))
    const totLw = Object.values(this.lw).reduce((s, v) => s + v, 0), totAll = Object.values(this.all).reduce((s, v) => s + v, 0)
    const share = totAll ? totLw / totAll : 0
    const b = Object.fromEntries(Object.entries(this.all).filter(([, n]) => n >= 5).map(([id, n]) => [id, Math.log(((this.lw[id] ?? 0) + 0.5) / (n * share + 0.5))]))
    const c: Record<string, number> = {}, cn: Record<string, number> = {}
    for (const [id, m] of this.byCard) {
      let n = 0, ex = 0
      for (const [k, e] of m) { const base = this.base.get(k)!; n += e[0]; ex += e[1] - e[0] * (base[1] / base[0]) }
      if (n >= 20) { c[id] = ex / n; cn[id] = n }
    }
    const d = Object.fromEntries(swap.filter(s => this.cost.has(s.id) && Number.isFinite(s.v)).map(s => [s.id, s.v]))
    const za = rankZ(a), zb = rankZ(b), zc = rankZ(c), zd = rankZ(d)
    const ids = [...new Set([...Object.keys(za), ...Object.keys(zb), ...Object.keys(zc), ...Object.keys(zd)])]
    const cards = ids.map((id): SeedCard => {
      const k = this.deck.get(id)!
      const fx = k.wl?.fx ?? []
      const draw = fx.reduce((s, o) => s + (o.k === 'draw' ? o.n : 0), 0)
      return {
        id, name: k.name, cost: k.cost, colour: k.wl?.colour ?? '', draw, madness: !!k.wl?.madness,
        score: 0.35 * (za[id] ?? 0) + 0.25 * (zb[id] ?? 0) + 0.25 * (zc[id] ?? 0) + 0.15 * (zd[id] ?? 0),
        parts: { a: a[id] ?? null, b: b[id] ?? null, c: c[id] ?? null, d: d[id] ?? null },
        n: this.tally[id]?.[2] ?? 0,
      }
    }).sort((x, y) => y.score - x.score).slice(0, top)
    const boughtVpShare = this.winVp ? this.vpBought / this.winVp : 0
    const keys = LEVERS.map(l => l.key)
    const vpFirst = ['vpCost', 'vpCopies', 'vpPerTurn', 'vpStep']
    const rules = boughtVpShare > 0.35 ? [...vpFirst, ...keys.filter(k => !vpFirst.includes(k))] : [...keys.filter(k => !vpFirst.includes(k)), ...vpFirst]
    return { generatedAt: new Date().toISOString(), source, E: this.E, cards, rules, boughtVpShare, games: this.games }
  }
}
