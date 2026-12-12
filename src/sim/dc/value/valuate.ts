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
  id: string; name: string; cost: number; type: string
  plays: number
  /** PE per play: overall, by third of the game, and by own turn 1-4, 5-9, 10+ */
  pe: Record<Phase | 'all' | Bucket, Ms>
  /** mean PE per play by source */
  parts: Record<Part, number>
  /** played by another card (X-Ray Vision, Clayface …): not counted in its own plays */
  borrowed: number
  copies: number
  playsPerCopy: number
  /** PE made per copy acquired, its printed VP in PE, both together, and that over the cost */
  pePerCopy: number
  vpPe: number
  valuePerCopy: number
  valuePerCost: number
  acqTurn: number
  /** against the cost curve of PE per play */
  curve: { fit: number; surplus: number; z: number }
  late: { fit: number; surplus: number }
  /** late − early PE per play */
  ramp: number
  /** win share × players of seats that ended owning one (1.00 is even) */
  lift: number
  flag?: string
}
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
const isMarket = (id: string) => { const c = card(id); return !!c && c.type !== 'starter' && c.type !== 'weakness' && !c.superVillain }

/** Rates measured from the games. */
export function ratesOf(gs: GameLedger[]): Rates {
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
    case 'tp': {
      const m = mAt(tNext(a.s))
      return foe(a.s) ? ['foe', wf * (m - vc(a.c))] : ['other', vc(a.c) - m]
    }
    default: return ['other', 0]
  }
}

interface RecVal { c: string; k: PlayRec['k']; pe: number; parts: Record<Part, number>; ph: Phase; b: Bucket; g: number; s: number }

/** Every record's PE (children rolled into their roots), at card values v. */
function valueRecs(gs: GameLedger[], r: Rates, v: Val, harm: Val): RecVal[] {
  const out: RecVal[] = []
  gs.forEach((g, gi) => {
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
    g.recs.forEach((rec, i) => {
      const T = g.T[rec.s] || 1
      out.push({ c: rec.c, k: rec.k, pe: tot[i], parts: own[i], ph: phaseOf(Math.max(1, rec.t), T), b: bucketOf(Math.max(1, rec.t)), g: gi, s: rec.s })
    })
  })
  return out
}

const ms = (xs: number[]): Ms => {
  const n = xs.length
  if (!n) return { m: NaN, se: NaN, n: 0 }
  const m = xs.reduce((s, a) => s + a, 0) / n
  const v = xs.reduce((s, a) => s + (a - m) ** 2, 0) / Math.max(1, n - 1)
  return { m, se: Math.sqrt(v / n), n }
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

/** The whole valuation. */
export function valuate(gs: GameLedger[]): ValueResult {
  const r = ratesOf(gs)
  let v: Val = {}
  let harm: Val = {}
  let recs: RecVal[] = []
  let drift = Infinity
  for (let pass = 0; pass < 6 && drift > 0.01; pass++) {
    recs = valueRecs(gs, r, v, harm)
    const by: Record<string, number[]> = {}
    for (const x of recs) if (x.k === 'h' || x.k === 'b') (by[x.c] ??= []).push(x.pe)
    const next: Val = Object.fromEntries(Object.entries(by).map(([c, xs]) => [c, xs.reduce((s, a) => s + a, 0) / xs.length]))
    // an attack's harm per foe hit, for the defences that avoid it
    // (recs are every game's records in order, so record i of game g is at that game's offset + i)
    const hits: Record<string, [number, number]> = {}
    let off = 0
    for (const g of gs) {
      g.recs.forEach((rec, i) => {
        const n = rec.a.filter(a => a.k === 'hit').length
        if (n) { (hits[rec.c] ??= [0, 0])[0] += recs[off + i].parts.foe * (g.n - 1); hits[rec.c][1] += n }
      })
      off += g.recs.length
    }
    harm = Object.fromEntries(Object.entries(hits).map(([c, [a, b]]) => [c, b ? a / b : 0]))
    drift = Math.max(0, ...Object.keys(next).map(c => Math.abs((v[c] ?? r.mAll) - next[c])))
    v = next
  }

  // by card
  const byCard = new Map<string, RecVal[]>()
  const borrowed: Record<string, number> = {}
  for (const x of recs) {
    if (x.k === 'b') { borrowed[x.c] = (borrowed[x.c] ?? 0) + 1; continue }
    if (x.k === 'd') continue
    const list = byCard.get(x.c) ?? []
    list.push(x)
    byCard.set(x.c, list)
  }
  const copies: Record<string, number> = {}
  const acq: Record<string, number[]> = {}
  for (const g of gs) for (const [, t, id] of g.cp) { copies[id] = (copies[id] ?? 0) + 1; (acq[id] ??= []).push(t) }
  // lift: win share × players for seats ending with a copy
  const lift: Record<string, [number, number]> = {}
  for (const g of gs) g.own.forEach((ids, s) => { for (const id of new Set(ids)) { (lift[id] ??= [0, 0])[0] += g.w[s] * g.n; lift[id][1] += 1 } })

  const cards: CardValue[] = []
  for (const [id, xs] of byCard) {
    const c = card(id)
    if (!c) continue
    const pe = { all: ms(xs.map(x => x.pe)) } as CardValue['pe']
    for (const ph of PHASES) pe[ph] = ms(xs.filter(x => x.ph === ph).map(x => x.pe))
    for (const b of BUCKETS) pe[b] = ms(xs.filter(x => x.b === b).map(x => x.pe))
    const parts = Object.fromEntries(PARTS.map(p => [p, xs.reduce((s, x) => s + x.parts[p], 0) / xs.length])) as Record<Part, number>
    const total = xs.reduce((s, x) => s + x.pe, 0)
    const cp = copies[id] ?? 0
    const vpPe = Math.max(0, c.vp ?? 0) * r.vp.late
    const perCopy = cp ? total / cp : NaN
    cards.push({
      id, name: c.name, cost: c.cost, type: c.type, plays: xs.length, pe, parts, borrowed: borrowed[id] ?? 0, copies: cp,
      playsPerCopy: cp ? xs.length / cp : NaN, pePerCopy: perCopy, vpPe, valuePerCopy: perCopy + vpPe,
      valuePerCost: c.cost ? (perCopy + vpPe) / c.cost : NaN,
      acqTurn: acq[id] ? acq[id].reduce((s, a) => s + a, 0) / acq[id].length : NaN,
      curve: { fit: NaN, surplus: NaN, z: NaN }, late: { fit: NaN, surplus: NaN },
      ramp: pe.late.m - pe.early.m,
      lift: lift[id] ? lift[id][0] / lift[id][1] : NaN,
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

  // validation: win share by tenth of a seat's total PE
  const seatPe: { pe: number; w: number }[] = []
  const per = new Map<string, number>()
  for (const x of recs) if (x.k !== 'b') per.set(`${x.g}:${x.s}`, (per.get(`${x.g}:${x.s}`) ?? 0) + x.pe)
  gs.forEach((g, gi) => g.w.forEach((w, s) => seatPe.push({ pe: (per.get(`${gi}:${s}`) ?? 0) / Math.max(1, g.T[s]), w: w * g.n })))
  seatPe.sort((a, b) => a.pe - b.pe)
  const deciles = Array.from({ length: 10 }, (_v, i) => {
    const part = seatPe.slice(Math.floor((i * seatPe.length) / 10), Math.floor(((i + 1) * seatPe.length) / 10))
    return { pe: part.length ? part.reduce((s, a) => s + a.pe, 0) / part.length : NaN, w: part.length ? part.reduce((s, a) => s + a.w, 0) / part.length : NaN }
  })

  const byN: Record<number, number> = {}
  for (const g of gs) byN[g.n] = (byN[g.n] ?? 0) + 1
  const loose = gs.reduce((s, g) => s + g.loose, 0)
  const total = gs.reduce((s, g) => s + g.total, 0)
  const heroPw = gs.reduce((s, g) => s + g.hero.reduce((a, h) => a + h.pw, 0), 0)
  const heroDr = gs.reduce((s, g) => s + g.hero.reduce((a, h) => a + h.dr, 0), 0)
  const seatGames = gs.reduce((s, g) => s + g.n, 0)
  return {
    games: gs.length, byN, coverage: total ? 1 - loose / total : 1,
    trunc: gs.reduce((s, g) => s + g.trunc, 0), leak: gs.reduce((s, g) => s + g.leak, 0),
    rates: r, cards, curve, hero: { pw: heroPw / Math.max(1, seatGames), dr: heroDr / Math.max(1, seatGames) }, deciles, drift,
  }
}

/** Effects the ledger counts but can't price: these cards read low for it, not for being weak. */
export const UNVALUED: Record<string, string> = {
  xRayVision: 'its peek at foes\' decks', nthMetal: 'its peek and the choice to destroy', twoFace: 'its guess (information)',
  zatannaZatara: 'putting cards on the bottom of the deck', antiMonitor: 'cleaning the Line-Up', cheetah: 'taking a card a foe wanted',
  poisonIvy: 'the discards from foes\' decks', starro: 'the discards from foes\' decks', aquamansTrident: 'putting a card bought on top',
  greenArrow: 'its end-game VP', utilityBelt: 'its end-game VP', bizarro: 'its end-game VP', suicideSquad: 'its end-game VP',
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
