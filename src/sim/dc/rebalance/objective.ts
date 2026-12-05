// The auto-balance tuner's objective J (docs/sim.md, "The rebalance tuner"). Lower is better; 1.00 is today's game as the
// same judge plays it. Per game: how unevenly the Victory Points fall (spread) and how often the seat that made the most
// Power in its first E own turns went on to win (lead). Pure: rows in, numbers out, no games played here.
import { COUNT_WEIGHT } from '../stats'
import type { Row } from '../pool'
import { WL_MAIN_DECK, WL_VP } from '../../../data/dcWolCards'

const MAIN = new Set(WL_MAIN_DECK.map(c => c.id))
/** The main-deck cards the card-viability part reads, in a fixed order. */
export const MAIN_IDS: string[] = WL_MAIN_DECK.map(c => c.id).sort()
/** A card is dead when it is bought less often than this when it is a legal, affordable buy. */
export const DEAD_BELOW = 0.10
/** A card's strength is its early-buy lift shrunk toward 1 by n/(n+SHRINK_N), n the seats that bought it early. */
export const SHRINK_N = 200
/** Fewest offers a card needs (in the games read) to count in D. */
export const MIN_OFF = 30

/** What the four parts of J weigh (the sum is 1; at the baseline every part is 1.00, so J is too). */
export interface Weights { v: number; d: number; s: number; l: number }
export const DEFAULT_W: Weights = { v: 0.4, d: 0.2, s: 0.2, l: 0.2 }
/** One card in one game: [offered (legal and affordable, summed over turns), copies bought, seats that bought it in the first E turns, their summed lift]. */
export type CardContrib = [number, number, number, number]

/** The early turns the lead is read over. */
export const EARLY = 4
/** The Power-turn and draw-turn sizes that count as a big turn. */
export const BIG_POWER = 25
export const BIG_DRAWS = 15

/** One game, kept small: what J and its guards read. */
export interface Deal {
  /** `${players}:${game}` */
  k: string
  n: number
  /** spread of the Victory Points over the seats (sd of n·vp/Σvp) */
  sp: number
  /** the early-Power leader's win share, scaled so a fair table is 0 and a sure win is 1 */
  ld: number
  /** the same for the early-spend leader (the Line-Up cost bought in the first E own turns) */
  es: number
  /** (1st − last) / 1st in Victory Points, and 1st / 2nd */
  fl: number
  f2: number
  /** rounds played (turns / players) */
  rd: number
  /** 1: a stall or an error; 1: an issue was logged */
  bad: number
  iss: number
  /** the share of seats with a 25+ Power turn or a 15+ draw turn, and the mean peak Power */
  big: number
  pk: number
  /** the winner's bought Victory Points as a share of their points */
  bv: number
  /** the main-deck cards of this game, for the viability parts V and D (sparse: only cards that came up) */
  cc?: Record<string, CardContrib>
}

/** The early leader's edge: mean win share of the seat(s) with the highest `score`, in (w − 1/n)/(1 − 1/n). */
export function leadOf(scores: number[], wins: number[]): number {
  const n = scores.length
  if (n < 2) return 0
  const top = Math.max(...scores)
  const at = scores.map((s, i) => (s === top ? i : -1)).filter(i => i >= 0)
  const w = at.reduce((s, i) => s + wins[i], 0) / at.length
  return (w - 1 / n) / (1 - 1 / n)
}

/** Population sd over the seats of n·vp/Σvp (0 when nobody scored). */
export function spreadOf(vps: number[]): number {
  const n = vps.length, sum = vps.reduce((s, v) => s + v, 0)
  if (!n || !sum) return 0
  const x = vps.map(v => (n * v) / sum)
  return Math.sqrt(x.reduce((s, v) => s + (v - 1) ** 2, 0) / n)
}

/** A game's row as a Deal. */
export function dealOf(r: Row, early = EARLY): Deal {
  const n = r.s.length
  const vps = r.s.map(s => s.vp), wins = r.s.map(s => s.w)
  const sorted = [...vps].sort((a, b) => b - a)
  const e = r.s.map(s => s.e ?? [0, 0, 0])
  const winners = r.s.filter(s => s.w > 0)
  const wv = winners.reduce((s, x) => s + x.vp, 0), wb = winners.reduce((s, x) => s + x.vb * (WL_VP.vp ?? 1), 0)
  const peaks = r.s.map(s => s.st?.peakPower ?? 0)
  const cc: Record<string, CardContrib> = {}
  for (const [id, t] of Object.entries(r.off ?? {})) if (MAIN.has(id)) (cc[id] ??= [0, 0, 0, 0])[0] += t
  for (const s of r.s) {
    const lift = s.w * n, seen = new Set<string>()
    for (const [turn, id] of s.st?.buys ?? []) {
      if (!MAIN.has(id)) continue
      const c = (cc[id] ??= [0, 0, 0, 0])
      c[1] += 1
      if (turn <= early && !seen.has(id)) { seen.add(id); c[2] += 1; c[3] += lift }
    }
  }
  for (const c of Object.values(cc)) c[3] = Math.round(c[3] * 1e4) / 1e4
  return {
    k: `${n}:${r.g}`, n,
    sp: spreadOf(vps), ld: leadOf(e.map(x => x[0]), wins), es: leadOf(e.map(x => x[1]), wins),
    fl: sorted[0] > 0 ? (sorted[0] - sorted[n - 1]) / sorted[0] : 0,
    f2: sorted[1] !== undefined ? sorted[0] / Math.max(1, sorted[1]) : 1,
    rd: r.turns / n,
    bad: r.end === 'stall' || r.end === 'error' ? 1 : 0, iss: r.issue ? 1 : 0,
    big: r.s.filter(s => (s.st?.peakPower ?? 0) >= BIG_POWER || (s.st?.peakDraws ?? 0) >= BIG_DRAWS).length / n,
    pk: peaks.reduce((s, v) => s + v, 0) / n,
    bv: wv ? Math.min(1, wb / wv) : 0,
    ...(Object.keys(cc).length ? { cc } : {}),
  }
}

/** Round-1 baseline means per player count for one judge: what 1.00 is. */
export interface Norm {
  sp: Record<number, number>
  ld: Record<number, number>
  /** the viability baselines and the weights; without them J is the plain half spread, half lead */
  v0?: number
  d0?: number
  w?: Weights
}

/** A game's j: half spread, half lead, each against the baseline's mean (a baseline of 0 or less counts as 1). */
export const jOf = (d: Deal, norm: Norm): number => (norm.w?.s ?? 0.5) * d.sp / (norm.sp[d.n] > 0 ? norm.sp[d.n] : 1) + (norm.w?.l ?? 0.5) * d.ld / (norm.ld[d.n] > 0 ? norm.ld[d.n] : 1)

/** Frozen norms from a set of baseline deals. */
export function normOf(deals: readonly Deal[], w?: Weights, vdDeals: readonly Deal[] = deals): Norm {
  const sp: Record<number, number[]> = {}, ld: Record<number, number[]> = {}
  for (const d of deals) { (sp[d.n] ??= []).push(d.sp); (ld[d.n] ??= []).push(d.ld) }
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  const norm: Norm = { sp: Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, mean(v)])), ld: Object.fromEntries(Object.entries(ld).map(([k, v]) => [k, mean(v)])) }
  if (!w) return norm
  const { v, d } = vdOf(statsOf(vdDeals))
  return { ...norm, w, v0: v > 0 ? v : 1, d0: d > 0 ? d : 1 }
}

// ── card viability: V (how unevenly strong the cards are) and D (how many are dead) ──
export interface CardStat { off: number; bought: number; eb: number; lift: number; rate: number; str: number }
const strOf = (eb: number, liftSum: number) => (eb > 0 ? 1 + (liftSum / eb - 1) * (eb / (eb + SHRINK_N)) : 1)
/** Per card over some games. */
export function statsOf(deals: readonly Deal[]): Record<string, CardStat> {
  const acc: Record<string, [number, number, number, number]> = {}
  for (const d of deals) for (const [id, c] of Object.entries(d.cc ?? {})) { const o = (acc[id] ??= [0, 0, 0, 0]); o[0] += c[0]; o[1] += c[1]; o[2] += c[2]; o[3] += c[3] }
  return Object.fromEntries(Object.entries(acc).map(([id, o]) => [id, { off: o[0], bought: o[1], eb: o[2], lift: o[2] ? o[3] / o[2] : 1, rate: o[0] ? o[1] / o[0] : 0, str: strOf(o[2], o[3]) }]))
}
/** V: the sd of the cards' strengths, weighted by how often each was a buy on offer. D: the mean of max(0, DEAD_BELOW − buy rate)/DEAD_BELOW over the cards offered at least MIN_OFF times (it moves smoothly as a card comes alive). dead: how many of those are under DEAD_BELOW. */
export function vdOf(stats: Record<string, CardStat>): { v: number; d: number; dead: number; cards: number } {
  let ws = 0, m = 0, d = 0, dead = 0, k = 0
  for (const c of Object.values(stats)) { if (c.off > 0) { ws += c.off; m += c.off * c.str } }
  m = ws ? m / ws : 1
  let vv = 0
  for (const c of Object.values(stats)) {
    if (c.off > 0) vv += c.off * (c.str - m) ** 2
    if (c.off >= MIN_OFF) { k++; d += Math.max(0, DEAD_BELOW - c.rate) / DEAD_BELOW; if (c.rate < DEAD_BELOW) dead++ }
  }
  return { v: ws ? Math.sqrt(vv / ws) : 0, d: k ? d / k : 0, dead, cards: k }
}
/** The viability term of J for these games. */
export function vdTerm(deals: readonly Deal[], norm: Norm): number {
  if (!norm.w || !norm.v0 || !norm.d0) return 0
  const { v, d } = vdOf(statsOf(deals))
  return norm.w.v * v / norm.v0 + norm.w.d * d / norm.d0
}

/** COUNT_WEIGHT renormalised over the counts played. */
export function countWeights(counts: readonly number[]): Record<number, number> {
  const t = counts.reduce((s, n) => s + (COUNT_WEIGHT[n] ?? 0), 0)
  return Object.fromEntries(counts.map(n => [n, t ? (COUNT_WEIGHT[n] ?? 0) / t : 1 / counts.length]))
}

/** J over deals: the count-weighted mean of mean j. */
export function jOver(deals: readonly Deal[], norm: Norm): number {
  const by: Record<number, number[]> = {}
  for (const d of deals) (by[d.n] ??= []).push(jOf(d, norm))
  const w = countWeights(Object.keys(by).map(Number))
  return Object.entries(by).reduce((s, [n, v]) => s + w[Number(n)] * (v.reduce((a, b) => a + b, 0) / v.length), 0) + vdTerm(deals, norm)
}

// ── what a cell of games adds up to, for the guards and the report ──
/** Per card over the seats of a cell: [turns it was offered and affordable, copies bought, seats that bought it in the first E turns, their summed lift, summed lift squared, its cost]. */
export type CardTally = [number, number, number, number, number, number]
export interface Cell {
  deals: Deal[]
  cards: Record<string, CardTally>
  /** hero id → [seats, summed win share × players] */
  heroes: Record<string, [number, number]>
  /** `${players}:${position}` → [seats, summed win share × players] */
  pos: Record<string, [number, number]>
}

export const emptyCell = (): Cell => ({ deals: [], cards: {}, heroes: {}, pos: {} })

/** Rows (detail 2, Task.early set) as a cell. `costOf` is the cost the card had in the patch that played them. */
export function cellOf(rows: readonly Row[], costOf: (id: string) => number, early = EARLY): Cell {
  const c = emptyCell()
  for (const r of rows) {
    const n = r.s.length
    c.deals.push(dealOf(r, early))
    for (const [id, t] of Object.entries(r.off ?? {})) (c.cards[id] ??= [0, 0, 0, 0, 0, costOf(id)])[0] += t
    for (const s of r.s) {
      const lift = s.w * n
      const h = (c.heroes[s.h] ??= [0, 0]); h[0] += 1; h[1] += lift
      const p = (c.pos[`${n}:${s.pos}`] ??= [0, 0]); p[0] += 1; p[1] += lift
      const seen = new Set<string>()
      for (const [turn, id] of s.st?.buys ?? []) {
        if (id === 'vp' || id === 'sv' || id === '?') continue
        const t = (c.cards[id] ??= [0, 0, 0, 0, 0, costOf(id)])
        t[1] += 1
        if (turn <= early && !seen.has(id)) { seen.add(id); t[2] += 1; t[3] += lift; t[4] += lift * lift }
      }
    }
  }
  return c
}

export function mergeCells(cells: readonly Cell[]): Cell {
  const out = emptyCell()
  for (const c of cells) {
    out.deals.push(...c.deals)
    for (const [id, t] of Object.entries(c.cards)) { const o = (out.cards[id] ??= [0, 0, 0, 0, 0, t[5]]); for (let i = 0; i < 5; i++) o[i] += t[i] }
    for (const [k, t] of Object.entries(c.heroes)) { const o = (out.heroes[k] ??= [0, 0]); o[0] += t[0]; o[1] += t[1] }
    for (const [k, t] of Object.entries(c.pos)) { const o = (out.pos[k] ??= [0, 0]); o[0] += t[0]; o[1] += t[1] }
  }
  return out
}

/** The early-buy excess of each card: the lift of seats that bought it in the first E turns above same-cost peers',
 *  shrunk n/(n+60); z = excess / se. */
export function excessTable(cards: Cell['cards'], shrink = 60): Record<string, { n: number; lift: number; excess: number; z: number }> {
  const byCost: Record<number, { n: number; s: number }> = {}
  for (const t of Object.values(cards)) { const o = (byCost[t[5]] ??= { n: 0, s: 0 }); o.n += t[2]; o.s += t[3] }
  const out: Record<string, { n: number; lift: number; excess: number; z: number }> = {}
  for (const [id, t] of Object.entries(cards)) {
    if (t[2] < 2) continue
    const peer = byCost[t[5]], pn = peer.n - t[2]
    // no same-cost peers: against all seats' fair lift of 1
    const base = pn > 0 ? (peer.s - t[3]) / pn : 1
    const lift = t[3] / t[2]
    const raw = lift - base
    const sd = Math.sqrt(Math.max(1e-9, t[4] / t[2] - lift * lift))
    out[id] = { n: t[2], lift, excess: raw * t[2] / (t[2] + shrink), z: raw / (sd / Math.sqrt(t[2])) }
  }
  return out
}

/** What a cell of games reads as: J and its parts, and the numbers the guards check. */
export interface Summary {
  games: number
  j: number
  jBy: Record<number, number>
  spread: number
  lead: number
  /** median (1st − last)/1st, mean 1st/2nd */
  fl: number
  f2: number
  /** the early-Power and early-spend leaders' win share, % (a fair table is 100/n) */
  leadWin: number
  spendWin: number
  rounds: Record<number, number>
  bad: number
  iss: number
  big: number
  pk: number
  bv: number
  /** hero lift sd over heroes with ≥50 seats; sd of lift by seat position, mean over counts */
  heroSd: number
  seatSpread: number
  /** its standard error (a seat's lift has variance n−1 when one seat wins) */
  seatSpreadSe: number
  /** card viability: V, D, how many cards (offered ≥ MIN_OFF) are dead, and how many were read */
  v: number
  dv: number
  dead: number
  deadOf: number
  /** per card: strength (early-buy lift shrunk toward 1) */
  str: Record<string, number>
  /** per card: bought when offered */
  bwo: Record<string, number>
  topExcess: number
  topCard: string
}

const groupPos = (pos: Cell['pos']) => { const g: Record<string, [number, number][]> = {}; for (const [k, t] of Object.entries(pos)) (g[k.split(':')[0]] ??= []).push(t); return g }

export function summarize(cell: Cell, norm: Norm): Summary {
  const d = cell.deals, N = d.length || 1
  const mean = (f: (x: Deal) => number) => d.reduce((s, x) => s + f(x), 0) / N
  const by: Record<number, Deal[]> = {}
  for (const x of d) (by[x.n] ??= []).push(x)
  const jBy = Object.fromEntries(Object.entries(by).map(([n, v]) => [n, jOver(v, norm)]))
  const rounds = Object.fromEntries(Object.entries(by).map(([n, v]) => [n, v.reduce((s, x) => s + x.rd, 0) / v.length]))
  const fls = d.map(x => x.fl).sort((a, b) => a - b)
  const fair = d.reduce((s, x) => s + 100 / x.n, 0) / N
  const leadWin = d.reduce((s, x) => s + 100 * (x.ld * (1 - 1 / x.n) + 1 / x.n), 0) / N
  const spendWin = d.reduce((s, x) => s + 100 * (x.es * (1 - 1 / x.n) + 1 / x.n), 0) / N
  void fair
  const lifts = Object.values(cell.heroes).filter(h => h[0] >= 50).map(h => h[1] / h[0])
  const sd = (a: number[]) => { if (a.length < 2) return 0; const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length) }
  const byN: Record<string, number[]> = {}
  for (const [k, t] of Object.entries(cell.pos)) (byN[k.split(':')[0]] ??= []).push(t[1] / t[0])
  const spreads = Object.values(byN).filter(a => a.length > 1).map(a => Math.max(...a) - Math.min(...a))
  let seVar = 0
  for (const [n, ts] of Object.entries(groupPos(cell.pos))) {
    if (ts.length < 2) continue
    const m = ts.map(t => t[1] / t[0]), hi = m.indexOf(Math.max(...m)), lo = m.indexOf(Math.min(...m))
    const nn = Number(n)
    seVar += (nn - 1) / ts[hi][0] + (nn - 1) / ts[lo][0]
  }
  const seatSpreadSe = spreads.length ? Math.sqrt(seVar) / spreads.length : 0
  const stats = statsOf(d), vd = vdOf(stats)
  const bwo = Object.fromEntries(Object.entries(cell.cards).filter(([, t]) => t[0] > 0).map(([id, t]) => [id, t[1] / t[0]]))
  const ex = Object.entries(excessTable(cell.cards)).sort((a, b) => b[1].excess - a[1].excess)[0]
  return {
    games: d.length, j: jOver(d, norm), jBy,
    spread: mean(x => x.sp), lead: mean(x => x.ld), fl: fls[Math.floor(fls.length / 2)] ?? 0, f2: mean(x => x.f2),
    leadWin, spendWin, rounds, bad: mean(x => x.bad), iss: mean(x => x.iss), big: mean(x => x.big), pk: mean(x => x.pk), bv: mean(x => x.bv),
    heroSd: sd(lifts), seatSpread: spreads.length ? spreads.reduce((s, v) => s + v, 0) / spreads.length : 0, seatSpreadSe,
    v: vd.v, dv: vd.d, dead: vd.dead, deadOf: vd.cards, str: Object.fromEntries(Object.entries(stats).map(([id, c]) => [id, c.str])),
    bwo, topExcess: ex ? ex[1].excess : 0, topCard: ex ? ex[0] : '',
  }
}

/** Which guards a candidate fails (empty: it passes), under one judge. `touched`: the cards the candidate changes. */
export function guards(cand: Summary, base: Summary, orig: Summary, touched: readonly string[] = []): string[] {
  const out: string[] = []
  if (cand.bad > Math.max(0.02, orig.bad + 0.005)) out.push('stall+error')
  if (cand.iss > orig.iss + 0.002) out.push('issues')
  for (const [n, r] of Object.entries(cand.rounds)) {
    if (Number(n) < 4) continue
    if (r < 13 || r > 20 || Math.abs(r - (orig.rounds[Number(n)] ?? r)) > 1.5) out.push(`rounds@${n}p`)
  }
  for (const id of touched) {
    const was = orig.bwo[id], now = cand.bwo[id]
    if (now !== undefined && was !== undefined && now < Math.max(0.03, 0.4 * was)) out.push(`dead:${id}`)
  }
  // a card past 85% bought-when-offered is a fail only if it rose by more than 5 points over the baseline's own rate (a card already
  // at 85% wobbles across the line)
  for (const [id, v] of Object.entries(cand.bwo)) if (v > 0.85 && v > (orig.bwo[id] ?? 0) + 0.05) out.push(`always:${id}`)
  if (cand.topExcess > base.topExcess + 0.10) out.push('top-driver')
  if (cand.pk < 0.75 * orig.pk) out.push('peak-power')
  if (cand.big < 0.5 * orig.big) out.push('big-turns')
  if (cand.heroSd > orig.heroSd + 0.10) out.push('hero-spread')
  // a rise in the seat-order lift range counts only if it is big and not noise (z over 2)
  const dz = (cand.seatSpread - orig.seatSpread) / Math.sqrt(Math.max(1e-12, cand.seatSpreadSe ** 2 + orig.seatSpreadSe ** 2))
  if (cand.seatSpread > orig.seatSpread + 0.08 && dz > 2) out.push('seat-spread')
  return out
}
