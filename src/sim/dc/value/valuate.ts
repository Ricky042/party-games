// The card value ledger's valuation (docs/sim.md, "The card value ledger"): every game's raw atoms (ledger.ts) priced in
// Power-equivalents (PE) at rates measured from the same games, then summed by card, by phase of the game and against
// a cost curve. Pure arithmetic: it never plays a game.
//
// Rates, by player count n and own turn t (all measured):
//   m(n,t)    Power per card played on own turn t: what one more card in hand is worth then
//   r_draw    a card drawn = that seat-turn's Power per card, shrunk to m: (P + 3m) / (h + 3)
//   R(n,t)    own turns still to come; h̄(n,t) cards played a turn
//   r_vp      Power per VP on the market: printed cost over printed VP of what was bought (Kicks, Super-Villains, VP cards)
//   v_c       a card's own PE per play (the fixed point: atoms that move a card are worth what that card is worth)
//   thin      destroying a card worth v from a cycle of D: R · h̄ · (m − v) / D more Power over the game
//   wf        foes' losses count 1/(n−1): hurting every foe about equals helping yourself
// Draws are counted as their marginal worth and the drawn card is also credited for its own play, on purpose: a draw
// card's worth is the extra card, which the drawn card's own play is not.
import { dcCard } from '../../../data/dcCards'
import type { Atom, GameLedger, PlayRec } from './ledger'

export interface Ms { m: number; se: number; n: number }
export interface CardValue {
  id: string; name: string; cost: number; type: string; sv: boolean
  plays: number
  /** PE per play: overall, by third of the game, and by own turn 1-4, 5-9, 10+ */
  pe: Record<Phase | 'all' | Bucket, Ms>
  /** mean PE per play by source */
  parts: Record<Part, number>
  /** played by another card (X-Ray Vision, Clayface …): not counted in its own plays */
  borrowed: number
  copies: number
  playsPerCopy: number
  /** per copy acquired: PE made in play, PE of the attacks it avoided as a defence, the VP it was worth at the end
   *  (as the deck made it: Green Arrow, Utility Belt, Suicide Squad, Bizarro) and that VP in PE; all of it, and that over
   *  the cost */
  pePerCopy: number
  defPerCopy: number
  vpEnd: number
  vpPe: number
  valuePerCopy: number
  valuePerCost: number
  /** the one number: value per copy over the value-per-copy cost curve's, × 100 (100 is par for its cost) */
  rating: number
  tier: Tier
  acqTurn: number
  /** against the cost curve of PE per play */
  curve: { fit: number; surplus: number; z: number }
  late: { fit: number; surplus: number }
  /** late − early PE per play */
  ramp: number
  /** win share × players of seats that ended owning one (1.00 is even) */
  lift: number
  /** win impact (#651): at each buy where this card was affordable, how much more the buyers who took it won than those
   *  who took something else, in the same spot (players, own turn 1-4/5-9/10+, Power before the buy). ×100 of a fair
   *  share: +10 is a tenth more wins. Overall and by when it was bought; NaN before games recorded the buys. */
  impact: { all: Ms; t1_4: Ms; t5_9: Ms; t10: Ms }
  /** of the buys where it was affordable, the share that took it */
  pick: number
  /** the rating's own tier, and the blended score (the mean of its rank on rating and on win impact, 0-100) */
  ratingTier: Tier
  score: number
  flag?: string
}
export type Tier = 'S' | 'A' | 'B' | 'C' | 'D' | 'F' | '—'
export type Phase = 'early' | 'mid' | 'late'
export type Bucket = 't1_4' | 't5_9' | 't10'
export type Part = 'pw' | 'dr' | 'gain' | 'thin' | 'foe' | 'via' | 'other'
export interface Rates {
  m: Record<string, number>
  R: Record<string, number>
  h: Record<string, number>
  vp: Record<Phase, number>
  mAll: number
}
export interface ValueResult {
  games: number; byN: Record<number, number>
  coverage: number; trunc: number; leak: number
  rates: Rates
  cards: CardValue[]
  curve: Record<Phase | 'all', { a: number; b: number; r2: number; n: number }>
  /** value per copy on cost (market cards and Locations) */
  copyCurve: { a: number; b: number; r2: number; n: number }
  /** Spearman rank correlation of rating with lift (a check: should be positive) */
  ratingLift: number
  hero: { pw: number; dr: number }
  /** win share by tenth of the seat's total PE (validation) */
  deciles: { pe: number; w: number }[]
  /** the drift of the fixed point's last pass */
  drift: number
}

const PHASES: Phase[] = ['early', 'mid', 'late']
const BUCKETS: Bucket[] = ['t1_4', 't5_9', 't10']
const PARTS: Part[] = ['pw', 'dr', 'gain', 'thin', 'foe', 'via', 'other']
export const phaseOf = (t: number, T: number): Phase => { const f = (t - 0.5) / Math.max(1, T); return f < 1 / 3 ? 'early' : f < 2 / 3 ? 'mid' : 'late' }
export const bucketOf = (t: number): Bucket => (t <= 4 ? 't1_4' : t <= 9 ? 't5_9' : 't10')
const key = (n: number, t: number) => `${n}:${Math.min(t, 25)}`
const card = (id: string) => { try { return dcCard(id) } catch { return null } }
const costOf = (id: string) => card(id)?.cost ?? 0
const vpOf = (id: string) => card(id)?.vp ?? 0
/** What one copy of a card is worth at the end of the game in a deck of these cards (ids), as the engine counts it
 *  (core.ts vpOf, the base set's cards). */
export function endVpOf(id: string, all: string[]): number {
  const c = card(id)
  if (!c) return 0
  if (c.vp !== null) return c.vp
  const n = (pred: (x: string) => boolean) => all.filter(pred).length
  if (id === 'greenArrow') return n(x => card(x)?.type === 'hero') - 1 >= 4 ? 5 : 0
  if (id === 'utilityBelt') return n(x => card(x)?.type === 'equipment') - 1 >= 4 ? 5 : 0
  if (id === 'bizarro') return 2 * n(x => x === 'weakness')
  if (id === 'suicideSquad') return n(x => x === 'suicideSquad')
  return 0
}
/** Tiers by rating (value per copy over par for its cost). */
export const TIERS: [Tier, number][] = [['S', 140], ['A', 120], ['B', 105], ['C', 95], ['D', 80], ['F', -Infinity]]
/** Tiers by the blended score (#651): a card's mean rank, 0-100, on rating and on win impact. */
export const SCORE_TIERS: [Tier, number][] = [['S', 88], ['A', 72], ['B', 56], ['C', 40], ['D', 22], ['F', -Infinity]]
export const scoreTierOf = (score: number): Tier => (Number.isFinite(score) ? SCORE_TIERS.find(([, lo]) => score >= lo)![0] : '—')
export const tierOf = (rating: number): Tier => (Number.isFinite(rating) ? TIERS.find(([, lo]) => rating >= lo)![0] : '—')
const isMarket = (id: string) => { const c = card(id); return !!c && c.type !== 'starter' && c.type !== 'weakness' && !c.superVillain }

/** Rates measured from the games. */
export function ratesOf(gs: Iterable<GameLedger>): Rates {
  const P: Record<string, [number, number]> = {}
  const R: Record<string, [number, number]> = {}
  const H: Record<string, [number, number]> = {}
  const vp: Record<Phase, [number, number]> = { early: [0, 0], mid: [0, 0], late: [0, 0] }
  let pAll = 0, hAll = 0
  for (const g of gs) {
    for (const x of g.st) {
      const k = key(g.n, x.t)
      ;(P[k] ??= [0, 0])[0] += x.P; P[k][1] += x.h
      ;(R[k] ??= [0, 0])[0] += Math.max(0, g.T[x.s] - x.t); R[k][1] += 1
      ;(H[k] ??= [0, 0])[0] += x.h; H[k][1] += 1
      pAll += x.P; hAll += x.h
    }
    for (const [s, t, id, how] of g.cp) {
      const v = vpOf(id)
      if (how !== 1 || !v || v <= 0) continue
      const ph = phaseOf(t, g.T[s])
      vp[ph][0] += costOf(id); vp[ph][1] += v
    }
  }
  const mAll = pAll / Math.max(1, hAll)
  const div = (o: Record<string, [number, number]>) => Object.fromEntries(Object.entries(o).map(([k, [a, b]]) => [k, b ? a / b : 0]))
  const vpR = (ph: Phase) => (vp[ph][1] ? vp[ph][0] / vp[ph][1] : 3)
  return { m: div(P), R: div(R), h: div(H), vp: { early: vpR('early'), mid: vpR('mid'), late: vpR('late') }, mAll }
}

type Val = Record<string, number>
interface Ctx { g: GameLedger; r: Rates; v: Val; st: Map<string, { D: number; P: number; h: number }> }

/** PE of one atom on a record of seat o at own turn t, split into a part; foe losses come back positive with part 'foe'. */
function atomPe(a: Atom, rec: PlayRec, x: Ctx): [Part, number] {
  const { g, r, v } = x
  const o = rec.s
  // a Weakness is never played: it's worth nothing in hand, not an average card
  const vc = (c: string) => v[c] ?? (card(c)?.type === 'weakness' ? 0 : r.mAll)
  const mAt = (t: number) => r.m[key(g.n, t)] || r.mAll
  const at = (s: number, t: number) => {
    const cur = x.st.get(`${s}:${t}`)
    const m = mAt(t)
    return { m, D: cur?.D ?? 15, R: r.R[key(g.n, t)] ?? 0, h: r.h[key(g.n, t)] ?? 5, cur }
  }
  /** the seat's next own turn: a foe hurt on your turn feels it then (a seat before you has had turn t already) */
  const tNext = (s: number) => (rec.k === 'd' ? rec.t + 1 : s === o ? rec.t : s > o ? rec.t : rec.t + 1)
  const thin = (s: number, t: number, val: number) => { const q = at(s, t); return (q.R * q.h * (q.m - val)) / Math.max(1, q.D - 1) }
  const wf = 1 / Math.max(1, g.n - 1)
  const foe = (s: number) => s !== o
  switch (a.k) {
    case 'pw': return ['pw', a.n]
    case 'dr': {
      const t = tNext(a.s)
      const q = at(a.s, t)
      const per = q.cur && foe(a.s) === false && rec.k !== 'd' ? (q.cur.P + 3 * q.m) / (q.cur.h + 3) : q.m
      return foe(a.s) ? ['foe', -wf * a.n * per] : ['dr', a.n * per]
    }
    case 'ga': return foe(a.s) ? ['foe', -wf * costOf(a.c)] : ['gain', costOf(a.c)]
    case 'rg': return ['gain', costOf(a.c) - 3]
    case 'wk': {
      const t = tNext(a.s); const q = at(a.s, t)
      const loss = r.vp.late + (q.R * q.h * q.m) / (q.D + 1)
      return foe(a.s) ? ['foe', wf * loss] : ['thin', -loss]
    }
    case 'de': {
      if (a.f === 'l' || a.f === 'm' || a.f === 'o') return ['other', 0]
      const t = tNext(a.s)
      let gain = thin(a.s, t, vc(a.c))
      if (a.c === 'weakness') gain += r.vp.late
      else gain -= Math.max(0, vpOf(a.c)) * r.vp.late
      if (a.f === 'h' && !foe(a.s)) gain -= vc(a.c)
      if (a.f === 'h' && foe(a.s)) gain -= vc(a.c)
      return foe(a.s) ? ['foe', -wf * gain] : ['thin', gain]
    }
    case 'di': {
      if (a.f === 'k') return ['other', 0]
      return foe(a.s) ? ['foe', wf * vc(a.c)] : ['other', rec.k === 'd' ? 0 : -vc(a.c)]
    }
    case 'pa': return foe(a.s) ? ['foe', wf * vc(a.c)] : ['other', -vc(a.c)]
    case 'tk': return ['other', vc(a.c)]
    case 'bo': {
      // a card from the discard pile to the bottom of the deck (Zatanna, #652): drawn before the reshuffle instead of
      // lost in it, if the seat gets through its deck before the game ends: (its worth − an average draw) × that chance
      if (foe(a.s)) return ['other', 0]
      const q = at(a.s, tNext(a.s))
      const reach = Math.min(1, Math.max(0, (q.R * q.h) / Math.max(1, q.D)))
      return ['other', reach * (vc(a.c) - q.m)]
    }
    case 'tp': {
      const m = mAt(tNext(a.s))
      return foe(a.s) ? ['foe', wf * (m - vc(a.c))] : ['other', vc(a.c) - m]
    }
    default: return ['other', 0]
  }
}

interface RecVal { c: string; k: PlayRec['k']; pe: number; parts: Record<Part, number>; ph: Phase; b: Bucket; s: number }

/** One game's records priced (children rolled into their roots), at card values v. */
function gameRecs(g: GameLedger, r: Rates, v: Val, harm: Val): RecVal[] {
  const st = new Map(g.st.map(x => [`${x.s}:${x.t}`, x]))
  const x: Ctx = { g, r, v, st }
  const own = g.recs.map(rec => {
    const parts = Object.fromEntries(PARTS.map(p => [p, 0])) as Record<Part, number>
    for (const a of rec.a) { const [p, n] = atomPe(a, rec, x); parts[p] += n }
    if (rec.k === 'd') parts.foe += harm[rec.vs ?? ''] ?? 0
    return parts
  })
  // children's PE rolls up to their parents, deepest first (a child comes after its parent)
  const tot = own.map(p => PARTS.reduce((s, k) => s + p[k], 0))
  for (let i = g.recs.length - 1; i >= 0; i--) {
    const p = g.recs[i].p
    if (p !== undefined && p >= 0) { own[p].via += tot[i]; tot[p] += tot[i] }
  }
  return g.recs.map((rec, i) => ({ c: rec.c, k: rec.k, pe: tot[i], parts: own[i], ph: phaseOf(Math.max(1, rec.t), g.T[rec.s] || 1), b: bucketOf(Math.max(1, rec.t)), s: rec.s }))
}

/** A running mean and spread. */
class Acc {
  n = 0; s = 0; s2 = 0
  add(x: number) { this.n += 1; this.s += x; this.s2 += x * x }
  get(): Ms {
    if (!this.n) return { m: NaN, se: NaN, n: 0 }
    const m = this.s / this.n
    const v = Math.max(0, (this.s2 - this.n * m * m) / Math.max(1, this.n - 1))
    return { m, se: Math.sqrt(v / this.n), n: this.n }
  }
}

/** Weighted least squares y = a + b·x. */
export function fitLine(pts: { x: number; y: number; w: number }[]): { a: number; b: number; r2: number; n: number } {
  const W = pts.reduce((s, p) => s + p.w, 0)
  if (!W || pts.length < 2) return { a: NaN, b: NaN, r2: NaN, n: pts.length }
  const mx = pts.reduce((s, p) => s + p.w * p.x, 0) / W
  const my = pts.reduce((s, p) => s + p.w * p.y, 0) / W
  const sxx = pts.reduce((s, p) => s + p.w * (p.x - mx) ** 2, 0)
  const sxy = pts.reduce((s, p) => s + p.w * (p.x - mx) * (p.y - my), 0)
  const b = sxx ? sxy / sxx : 0
  const a = my - b * mx
  const ssr = pts.reduce((s, p) => s + p.w * (p.y - a - b * p.x) ** 2, 0)
  const sst = pts.reduce((s, p) => s + p.w * (p.y - my) ** 2, 0)
  return { a, b, r2: sst ? 1 - ssr / sst : NaN, n: pts.length }
}

/** The games to value: an array, or a function that reads them again on each pass (many games from files, never all in
 *  memory at once). */
export type Games = GameLedger[] | (() => Iterable<GameLedger>)

/** The whole valuation: a pass for the rates, a few for the fixed point, one to sum it all up. */
export function valuate(src: Games): ValueResult {
  const each = typeof src === 'function' ? src : () => src
  const r = ratesOf(each())
  let v: Val = {}
  let harm: Val = {}
  let drift = Infinity
  for (let pass = 0; pass < 6 && drift > 0.01; pass++) {
    const by: Record<string, [number, number]> = {}
    // an attack's harm per foe hit, for the defences that avoid it
    const hits: Record<string, [number, number]> = {}
    for (const g of each()) {
      const recs = gameRecs(g, r, v, harm)
      recs.forEach((x, i) => {
        if (x.k === 'h' || x.k === 'b') { const t = (by[x.c] ??= [0, 0]); t[0] += x.pe; t[1] += 1 }
        const n = g.recs[i].a.filter(a => a.k === 'hit').length
        if (n) { const t = (hits[x.c] ??= [0, 0]); t[0] += x.parts.foe * (g.n - 1); t[1] += n }
      })
    }
    const next: Val = Object.fromEntries(Object.entries(by).map(([c, [s, n]]) => [c, s / n]))
    harm = Object.fromEntries(Object.entries(hits).map(([c, [a, b]]) => [c, b ? a / b : 0]))
    drift = Math.max(0, ...Object.keys(next).map(c => Math.abs((v[c] ?? r.mAll) - next[c])))
    v = next
  }

  // the last pass: everything summed by card
  interface CardAcc { all: Acc; ph: Record<Phase, Acc>; b: Record<Bucket, Acc>; parts: Record<Part, number> }
  const acc = new Map<string, CardAcc>()
  const newAcc = (): CardAcc => ({ all: new Acc(), ph: { early: new Acc(), mid: new Acc(), late: new Acc() }, b: { t1_4: new Acc(), t5_9: new Acc(), t10: new Acc() }, parts: Object.fromEntries(PARTS.map(p => [p, 0])) as Record<Part, number> })
  const borrowed: Record<string, number> = {}
  const defPe: Record<string, number> = {}
  const endVp: Record<string, number> = {}
  const copies: Record<string, number> = {}
  const acq: Record<string, [number, number]> = {}
  const lift: Record<string, [number, number]> = {}
  const seatPe: { pe: number; w: number }[] = []
  // win impact: by card, by stratum (players | turn bucket | Power before), [n, Σy, Σy²] of buyers who took it and passed it
  const took = new Map<string, Map<string, [number, number, number]>>()
  const passed = new Map<string, Map<string, [number, number, number]>>()
  const tally = (m: Map<string, Map<string, [number, number, number]>>, id: string, k: string, y: number) => {
    let byK = m.get(id)
    if (!byK) m.set(id, (byK = new Map()))
    const q = byK.get(k) ?? [0, 0, 0]
    q[0] += 1; q[1] += y; q[2] += y * y
    byK.set(k, q)
  }
  const byN: Record<number, number> = {}
  let games = 0, loose = 0, total = 0, trunc = 0, leak = 0, heroPw = 0, heroDr = 0, seatGames = 0
  for (const g of each()) {
    games += 1; byN[g.n] = (byN[g.n] ?? 0) + 1
    loose += g.loose; total += g.total; trunc += g.trunc; leak += g.leak; seatGames += g.n
    for (const h of g.hero) { heroPw += h.pw; heroDr += h.dr }
    const per = g.w.map(() => 0)
    for (const x of gameRecs(g, r, v, harm)) {
      if (x.k !== 'b' && x.s >= 0) per[x.s] += x.pe
      if (x.k === 'b') { borrowed[x.c] = (borrowed[x.c] ?? 0) + 1; continue }
      if (x.k === 'd') { defPe[x.c] = (defPe[x.c] ?? 0) + x.pe; continue }
      let a = acc.get(x.c)
      if (!a) acc.set(x.c, (a = newAcc()))
      a.all.add(x.pe); a.ph[x.ph].add(x.pe); a.b[x.b].add(x.pe)
      for (const p of PARTS) a.parts[p] += x.parts[p]
    }
    g.w.forEach((w, s) => seatPe.push({ pe: per[s] / Math.max(1, g.T[s]), w: w * g.n }))
    for (const [s, t, pw, c, alts] of g.bx ?? []) {
      const y = g.w[s] * g.n
      const k = `${g.n}|${bucketOf(Math.max(1, t))}|${Math.min(pw, 14)}`
      tally(took, c, k, y)
      for (const a of alts) tally(passed, a, k, y)
    }
    for (const [, t, id] of g.cp) { copies[id] = (copies[id] ?? 0) + 1; const q = (acq[id] ??= [0, 0]); q[0] += t; q[1] += 1 }
    // lift: win share × players for seats ending with a copy
    for (const ids of g.own) for (const id of ids) endVp[id] = (endVp[id] ?? 0) + endVpOf(id, ids)
    g.own.forEach((ids, s) => { for (const id of new Set(ids)) { const q = (lift[id] ??= [0, 0]); q[0] += g.w[s] * g.n; q[1] += 1 } })
  }

  const cards: CardValue[] = []
  // every card played or acquired: a copy that never got played still counts (its defences, its VP)
  for (const id of new Set([...acc.keys(), ...Object.keys(copies)])) {
    const c = card(id)
    if (!c) continue
    const a = acc.get(id) ?? newAcc()
    const all = a.all.get()
    const pe = { all } as CardValue['pe']
    for (const ph of PHASES) pe[ph] = a.ph[ph].get()
    for (const b of BUCKETS) pe[b] = a.b[b].get()
    const parts = Object.fromEntries(PARTS.map(p => [p, all.n ? a.parts[p] / all.n : 0])) as Record<Part, number>
    const cp = copies[id] ?? 0
    const vpEnd = cp ? (endVp[id] ?? 0) / cp : NaN
    const vpPe = vpEnd * r.vp.late
    const perCopy = cp ? a.all.s / cp : NaN
    const def = cp ? (defPe[id] ?? 0) / cp : NaN
    const value = perCopy + def + vpPe
    cards.push({
      id, name: c.name, cost: c.cost, type: c.type, sv: !!c.superVillain, plays: all.n, pe, parts, borrowed: borrowed[id] ?? 0, copies: cp,
      playsPerCopy: cp ? all.n / cp : NaN, pePerCopy: perCopy, defPerCopy: def, vpEnd, vpPe, valuePerCopy: value,
      valuePerCost: c.cost ? value / c.cost : NaN, rating: NaN, tier: '—',
      acqTurn: acq[id] ? acq[id][0] / acq[id][1] : NaN,
      curve: { fit: NaN, surplus: NaN, z: NaN }, late: { fit: NaN, surplus: NaN },
      ramp: pe.late.m - pe.early.m,
      lift: lift[id] ? lift[id][0] / lift[id][1] : NaN,
      impact: impactOf(took.get(id), passed.get(id)), pick: pickOf(took.get(id), passed.get(id)), ratingTier: '—', score: NaN,
    })
  }

  // the cost curve: PE per play on cost, over the market cards (not starters, Weaknesses or Super-Villains)
  const market = cards.filter(c => isMarket(c.id) && c.type !== 'location')
  const curve = {} as ValueResult['curve']
  for (const ph of ['all', ...PHASES] as const) curve[ph] = fitLine(market.filter(c => c.pe[ph].n >= 10).map(c => ({ x: c.cost, y: c.pe[ph].m, w: Math.sqrt(c.pe[ph].n) })))
  for (const c of cards) {
    const fit = curve.all.a + curve.all.b * c.cost
    // a card that always makes the same (Kick's +2) has no spread: its surplus is exact
    const sur = c.pe.all.m - fit
    c.curve = { fit, surplus: sur, z: c.pe.all.se > 1e-9 ? sur / c.pe.all.se : sur > 0 ? Infinity : sur < 0 ? -Infinity : 0 }
    const lf = curve.late.a + curve.late.b * c.cost
    c.late = { fit: lf, surplus: c.pe.late.m - lf }
    c.flag = flagOf(c)
  }
  cards.sort((a, b) => (b.curve.surplus || 0) - (a.curve.surplus || 0))

  // the one number: everything a copy did (play, defence, end-game VP) against what a copy at that cost does on average
  const rated = (c: CardValue) => c.type !== 'starter' && c.type !== 'weakness' && c.copies >= 50 && Number.isFinite(c.valuePerCopy)
  const copyCurve = fitLine(cards.filter(c => rated(c) && isMarket(c.id)).map(c => ({ x: c.cost, y: c.valuePerCopy, w: Math.sqrt(c.copies) })))
  for (const c of cards) {
    if (!rated(c)) continue
    c.rating = (100 * c.valuePerCopy) / Math.max(0.5, copyCurve.a + copyCurve.b * c.cost)
    c.tier = c.ratingTier = tierOf(c.rating)
  }
  // the blended score: the mean of a card's rank on rating and on win impact (cards with both, 200+ buys measured)
  const both = cards.filter(c => Number.isFinite(c.rating) && Number.isFinite(c.impact.all.m) && c.impact.all.n >= 200)
  if (both.length >= 3) {
    const pct = (xs: number[]) => { const o = [...xs].sort((a, b) => a - b); return (x: number) => (100 * (o.filter(v => v < x).length + 0.5 * (o.filter(v => v === x).length - 1))) / Math.max(1, o.length - 1) }
    const pr = pct(both.map(c => c.rating)), pi = pct(both.map(c => c.impact.all.m))
    for (const c of both) { c.score = (pr(c.rating) + pi(c.impact.all.m)) / 2; c.tier = scoreTierOf(c.score) }
  }
  const ranked = cards.filter(c => Number.isFinite(c.rating) && Number.isFinite(c.lift) && isMarket(c.id))
  const ratingLift = spearman(ranked.map(c => c.rating), ranked.map(c => c.lift))

  // validation: win share by tenth of a seat's PE per own turn
  seatPe.sort((a, b) => a.pe - b.pe)
  const deciles = Array.from({ length: 10 }, (_v, i) => {
    const part = seatPe.slice(Math.floor((i * seatPe.length) / 10), Math.floor(((i + 1) * seatPe.length) / 10))
    return { pe: part.length ? part.reduce((s, a) => s + a.pe, 0) / part.length : NaN, w: part.length ? part.reduce((s, a) => s + a.w, 0) / part.length : NaN }
  })
  return {
    games, byN, coverage: total ? 1 - loose / total : 1, trunc, leak,
    rates: r, cards, curve, copyCurve, ratingLift, hero: { pw: heroPw / Math.max(1, seatGames), dr: heroDr / Math.max(1, seatGames) }, deciles, drift,
  }
}

type Strata = Map<string, [number, number, number]>
/** took − passed, by stratum, weighted by the buys that took it; ×100 */
function impactOf(t: Strata | undefined, p: Strata | undefined): CardValue['impact'] {
  const one = (keep: (k: string) => boolean): Ms => {
    let W = 0, d = 0, v = 0, n = 0
    for (const [k, a] of t ?? []) {
      const b = p?.get(k)
      if (!keep(k) || !b || a[0] < 2 || b[0] < 2) continue
      const ma = a[1] / a[0], mb = b[1] / b[0]
      const va = Math.max(0, (a[2] - a[0] * ma * ma) / (a[0] - 1)), vb = Math.max(0, (b[2] - b[0] * mb * mb) / (b[0] - 1))
      W += a[0]; d += a[0] * (ma - mb); v += a[0] * a[0] * (va / a[0] + vb / b[0]); n += a[0]
    }
    return W ? { m: (100 * d) / W, se: (100 * Math.sqrt(v)) / W, n } : { m: NaN, se: NaN, n: 0 }
  }
  return { all: one(() => true), t1_4: one(k => k.includes('|t1_4|')), t5_9: one(k => k.includes('|t5_9|')), t10: one(k => k.includes('|t10|')) }
}
function pickOf(t: Strata | undefined, p: Strata | undefined): number {
  const sum = (m: Strata | undefined) => [...(m ?? new Map()).values()].reduce((s, q) => s + q[0], 0)
  const a = sum(t), b = sum(p)
  return a + b ? a / (a + b) : NaN
}

function spearman(a: number[], b: number[]): number {
  const rank = (xs: number[]) => { const o = xs.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]); const r = new Array<number>(xs.length); o.forEach(([, i], k) => { r[i] = k }); return r }
  const ra = rank(a), rb = rank(b), n = a.length
  if (n < 3) return NaN
  const d2 = ra.reduce((s, x, i) => s + (x - rb[i]) ** 2, 0)
  return 1 - (6 * d2) / (n * (n * n - 1))
}

/** Effects the ledger counts but can't price: these cards read low for it, not for being weak. */
export const UNVALUED: Record<string, string> = {
  xRayVision: 'its peek at foes\' decks', nthMetal: 'its peek and the choice to destroy', twoFace: 'its guess (information)',
  antiMonitor: 'cleaning the Line-Up', cheetah: 'taking a card a foe wanted',
}

function flagOf(c: CardValue): string | undefined {
  if (c.plays < 30 || Number.isNaN(c.curve.z)) return undefined
  if (Math.abs(c.curve.z) <= 2 || Math.abs(c.curve.surplus) <= 0.5) return undefined
  const dir = c.curve.surplus > 0 ? 'STRONG' : 'WEAK'
  if (dir === 'WEAK' && UNVALUED[c.id]) return `WEAK? (${UNVALUED[c.id]} not priced)`
  const tot = Math.max(1e-6, Math.abs(c.pe.all.m))
  if (Math.abs(c.parts.dr) / tot > 0.5) return `${dir} (mostly draws: check r_draw)`
  if (Math.abs(c.parts.thin) / tot > 0.5) return `${dir} (mostly thinning)`
  if (Math.abs(c.parts.foe) / tot > 0.4) return `${dir} (mostly harm to foes)`
  return dir
}
