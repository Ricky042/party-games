// The full read of a big run (the lab's `full` stage): every table of games played at detail 3 (pool.ts: per-turn series,
// keyword counts, behaviour by seat, the end deck) is added to a `Full`, whose result says what the cards, the buy timing,
// the archetypes, the keywords, the deck's size, the Power curve, the pairs and the commanders did. `fullMd` writes it up
// and `proposalsMd` lists what to try next. Pure arithmetic on rows: it never plays a game.
//   · `add(r, 'ref')`: the reference table (every seat the expert): every section reads it.
//   · `add(r, 'mix')`: the mixed table (the expert, hard, planner, heuristic, greedy): only the by-policy lines read it.
import { WL_HEROES } from '../../data/dcWolCards'
import { CARDS, CARD_TAGS, DRAWS, NAME, Score, TAGS } from './balance'
import type { Row, SeatEnd } from './pool'
import type { SeatStats } from './runGame'
import { Tally, f1, f2, liftCells, liftLine, pct, table, type Lift } from './stats'

interface SG { n: number; w: number; pos: number; h: string; b: string; st?: SeatStats; bh: Record<string, [number, number]>; en?: SeatEnd; own: string[] }

const HERO_COLOUR = new Map(WL_HEROES.map(h => [h.id, h.wl.colour as string]))
const sum = (xs: number[]) => xs.reduce((s, v) => s + v, 0)
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : NaN)
const quant = (sorted: number[], q: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : NaN)
/** The label for a value: `cuts` are upper bounds (inclusive) of every label but the last. */
const band = (v: number, cuts: number[], labels: string[]) => { const i = cuts.findIndex(c => v <= c); return labels[i < 0 ? labels.length - 1 : i] }
const turnBucket = (t: number) => (t <= 4 ? '1-4' : t <= 9 ? '5-9' : '10+')
const costBand = (c: number) => band(c, [2, 4, 6], ['1-2', '3-4', '5-6', '7+'])
const BUCKETS = ['1-4', '5-9', '10+']
const KEEP_TURNS = 20

class Tallies {
  m: Record<string, Tally> = {}
  add(k: string, n: number, w: number) { (this.m[k] ??= new Tally()).add(n, w) }
  lifts(): Record<string, Lift> { return Object.fromEntries(Object.entries(this.m).map(([k, t]) => [k, t.lift()])) }
}
/** Mean of (win share less an even share), in points, with its standard error. */
class Resid {
  n = 0; s = 0; s2 = 0
  add(x: number) { this.n += 1; this.s += x; this.s2 += x * x }
  get() { const m = this.s / Math.max(1, this.n); const v = Math.max(0, this.s2 / Math.max(1, this.n) - m * m); return { seats: this.n, pts: 100 * m, se: 100 * Math.sqrt(v / Math.max(1, this.n)) } }
}

/** What a keyword row counts: triggers, chances, and where the card text sets conditions, met against seen. */
interface KwDef { k: string; tag?: string; trig: (s: SG) => number; offered?: (s: SG) => number; used?: (s: SG) => number; met?: (s: SG) => [number, number] }
const bh = (s: SG, k: string, i: 0 | 1) => s.bh[k]?.[i] ?? 0
const kwOf = (s: SG, k: string) => s.st?.kw?.[k] ?? 0
const cond = (s: SG, k: string): [number, number] => s.st?.conds?.[k] ?? [0, 0]
const KEYWORDS: KwDef[] = [
  { k: 'Madness', tag: 'madness', trig: s => kwOf(s, 'madness'), offered: s => bh(s, 'discardedMadness', 0), used: s => bh(s, 'discardedMadness', 1) },
  { k: 'Undying', tag: 'undying', trig: s => bh(s, 'undyingPlay', 1), offered: s => bh(s, 'undyingPlay', 0), used: s => bh(s, 'undyingPlay', 1) },
  { k: 'Devour', tag: 'devour', trig: s => bh(s, 'ask:devour', 1), offered: s => bh(s, 'ask:devour', 0), used: s => bh(s, 'ask:devour', 1), met: s => [bh(s, 'devourMet', 1), bh(s, 'devourMet', 0)] },
  { k: 'Resurrect', tag: 'resurrect', trig: s => kwOf(s, 'resurrectOwn') + kwOf(s, 'resurrectFoe'), offered: s => bh(s, 'ask:resurrect', 0), used: s => bh(s, 'ask:resurrect', 1), met: s => [bh(s, 'resurrectWhiff', 0) - bh(s, 'resurrectWhiff', 1), bh(s, 'resurrectWhiff', 0)] },
  { k: 'Dredge', tag: 'dredge', trig: s => kwOf(s, 'dredgeTake'), offered: s => bh(s, 'ask:dredge', 0), used: s => bh(s, 'ask:dredge', 1) },
  { k: 'Tithe', tag: 'tithe', trig: s => cond(s, 'tithe')[0], met: s => cond(s, 'tithe') },
  { k: 'Tide', tag: 'tide', trig: s => cond(s, 'tide')[0], met: s => cond(s, 'tide') },
  { k: 'Delirium', tag: 'delirium', trig: s => cond(s, 'delirium')[0], met: s => cond(s, 'delirium') },
  { k: 'Evolve', tag: 'evolved', trig: s => bh(s, 'evolve', 1) },
  { k: 'Surveil', tag: 'surveil', trig: s => kwOf(s, 'surveil'), offered: s => bh(s, 'surveilBinned', 0), used: s => bh(s, 'surveilBinned', 1) },
  { k: 'Cycle', trig: s => kwOf(s, 'cycle'), offered: s => bh(s, 'cycle', 0), used: s => bh(s, 'cycle', 1) },
  { k: 'Commander call', trig: s => bh(s, 'commanderCall', 1), offered: s => bh(s, 'commanderCall', 0), used: s => bh(s, 'commanderCall', 1) },
  { k: 'Black Lantern flip', trig: s => kwOf(s, 'rebirth') },
]

export interface FullExtra {
  /** <out>/trials/partial.json: card id → { diff: { liftDiff, se } } */
  trials?: Record<string, { diff: { liftDiff: number; se: number } }>
  /** <out>/ablate/partial.json: hero id → { impact: { liftDiff, se } } */
  ablate?: Record<string, { impact: { liftDiff: number; se: number } }>
}

export class Full {
  private ref: SG[] = []
  private mix: SG[] = []
  private sc = new Score()
  games = { ref: 0, mix: 0 }
  add(r: Row, table: 'ref' | 'mix' = 'ref') {
    this.games[table] += 1
    for (const s of r.s) (table === 'ref' ? this.ref : this.mix).push({ n: r.n, w: s.w, pos: s.pos, h: s.h, b: s.b, st: s.st, bh: s.bh ?? {}, en: s.en, own: s.own ?? [] })
    if (table === 'ref') this.sc.add(r)
  }

  result(extra: FullExtra = {}) {
    const ref = this.ref
    const nSeat = ref.length
    const tally = (xs: SG[]) => { const t = new Tally(); for (const s of xs) t.add(s.n, s.w); return t.lift() }

    // ── cards ──
    type Agg = { owner: Tally; early: Tally; bought: number; seen: number; declined: number; turns: number; copies: number; crypt: number }
    const agg = new Map<string, Agg>([...CARDS.keys()].map(id => [id, { owner: new Tally(), early: new Tally(), bought: 0, seen: 0, declined: 0, turns: 0, copies: 0, crypt: 0 }]))
    const timing = new Tallies()
    for (const s of ref) {
      const own = s.own.filter(id => CARDS.has(id))
      for (const id of new Set(own)) agg.get(id)!.owner.add(s.n, s.w)
      for (const id of own) agg.get(id)!.copies += 1
      for (const id of s.en?.crypt ?? []) { const a = agg.get(id); if (a) a.crypt += 1 }
      const early = new Set<string>(), keys = new Set<string>()
      for (const [t, id] of s.st?.buys ?? []) {
        const a = agg.get(id)
        if (a) { a.bought += 1; a.turns += t; if (t <= 5) early.add(id); keys.add(`c:${id}|${turnBucket(t)}`); keys.add(`cost:${costBand(CARDS.get(id)!.cost)}|${turnBucket(t)}`) }
        else if (id === 'vp' || id === 'sv') keys.add(`${id}|${turnBucket(t)}`)
      }
      for (const id of early) agg.get(id)!.early.add(s.n, s.w)
      for (const k of keys) timing.add(k, s.n, s.w)
      for (const [id, v] of Object.entries(s.st?.seen ?? {})) { const a = agg.get(id); if (a) a.seen += v }
      for (const [id, v] of Object.entries(s.st?.declined ?? {})) { const a = agg.get(id); if (a) a.declined += v }
    }
    const cards = [...CARDS.keys()].map(id => {
      const a = agg.get(id)!, o = a.owner.lift(), e = a.early.lift()
      return {
        id, name: NAME(id), cost: CARDS.get(id)!.cost, colour: CARDS.get(id)!.wl?.colour ?? '', draw: DRAWS.has(id),
        owners: o.games, owner: o, early: e, earlyGames: e.games,
        buyRate: a.seen ? a.bought / a.seen : NaN, declinedRate: a.seen ? a.declined / a.seen : NaN, seen: a.seen, bought: a.bought,
        meanTurn: a.bought ? a.turns / a.bought : NaN, cryptShare: a.copies ? a.crypt / a.copies : NaN,
        trial: extra.trials?.[id]?.diff,
      }
    })
    const solid = cards.filter(c => c.owners >= 60 && c.earlyGames >= 60)
    const lists = {
      strong: solid.filter(c => c.owner.lo > 1.15 && c.early.lo > 1.15).map(c => c.id),
      weak: solid.filter(c => c.owner.hi < 0.85 && c.early.hi < 0.85).map(c => c.id),
      neverBought: cards.filter(c => c.seen >= 200 && c.bought / c.seen < 0.02).map(c => c.id),
      skipped: cards.filter(c => c.seen >= 100 && c.declinedRate > 0.6).map(c => c.id),
      autoBuys: cards.filter(c => c.seen >= 100 && c.buyRate > 0.85).map(c => c.id),
    }

    // ── buy timing ──
    const tl = timing.lifts()
    const timingRows = (prefix: string, names: string[]) => names.map(nm => ({ name: nm, by: Object.fromEntries(BUCKETS.map(b => [b, tl[`${prefix}${nm}|${b}`]])) as Record<string, Lift | undefined> }))
    const timingRes = {
      cost: timingRows('cost:', ['1-2', '3-4', '5-6', '7+']),
      single: timingRows('', ['vp', 'sv']),
      cards: cards.filter(c => c.bought >= 50).sort((a, b) => b.bought - a.bought).slice(0, 30).map(c => ({ id: c.id, name: c.name, cost: c.cost, by: Object.fromEntries(BUCKETS.map(b => [b, tl[`c:${c.id}|${b}`]])) as Record<string, Lift | undefined> })),
    }

    // ── archetypes ──
    const dens = ref.map(s => (s.st && s.st.turns ? s.st.draws / s.st.turns : 0)).sort((a, b) => a - b)
    const d1 = quant(dens, 1 / 3), d2 = quant(dens, 2 / 3)
    const arch: Record<string, Tallies> = { colour: new Tallies(), colourPair: new Tallies(), tag: new Tallies(), commander: new Tallies(), drawDensity: new Tallies(), attacks: new Tallies(), stays: new Tallies(), size: new Tallies() }
    const colourPairRes: Record<string, Resid> = {}, tagPairRes: Record<string, Resid> = {}
    for (const s of ref) {
      const all = s.own.filter(id => CARDS.has(id))
      const resid = s.w - 1 / s.n
      if (s.st && s.st.turns) arch.drawDensity.add(band(s.st.draws / s.st.turns, [d1, d2], [`low (<${f2(d1)} a turn)`, `middle`, `high (>${f2(d2)} a turn)`]), s.n, s.w)
      arch.attacks.add(band(all.filter(id => CARDS.get(id)!.attack).length, [0, 2], ['0', '1-2', '3+']), s.n, s.w)
      arch.stays.add(band(all.filter(id => { const c = CARDS.get(id)!; return c.type === 'location' || !!c.ongoing }).length, [0, 2], ['0', '1-2', '3+']), s.n, s.w)
      if (s.en) arch.size.add(band(s.en.deckEnd.length, [12, 24], ['thin (12 or fewer)', 'middle', 'fat (25 or more)']), s.n, s.w)
      if (all.length < 4) continue
      const cost: Record<string, number> = {}, tags: Record<string, number> = {}
      let total = 0
      for (const id of all) { const cd = CARDS.get(id)!; const col = cd.wl?.colour ?? 'none'; cost[col] = (cost[col] ?? 0) + cd.cost; total += cd.cost; for (const t of CARD_TAGS.get(id) ?? []) tags[t] = (tags[t] ?? 0) + 1 }
      const [col, cv] = Object.entries(cost).sort((a, b) => b[1] - a[1])[0]
      const main = cv / total >= 0.4 ? col : 'mixed'
      arch.colour.add(main, s.n, s.w)
      const hc = HERO_COLOUR.get(s.h)
      arch.commander.add(main === 'mixed' ? 'mixed deck' : main === hc ? 'on the commander\'s colour' : 'off the commander\'s colour', s.n, s.w)
      const tg = Object.entries(tags).filter(([t]) => TAGS.includes(t)).sort((a, b) => b[1] - a[1])
      arch.tag.add(tg[0] && tg[0][1] >= Math.max(3, all.length * 0.3) ? tg[0][0] : 'none', s.n, s.w)
      // the colour pair, by the cost of what was bought (the starters and Victory Points aside)
      const bought: Record<string, number> = {}
      let bt = 0
      for (const [, id] of s.st?.buys ?? []) { const cd = CARDS.get(id); if (!cd) continue; const c = cd.wl?.colour ?? 'none'; bought[c] = (bought[c] ?? 0) + cd.cost; bt += cd.cost }
      const two = Object.entries(bought).sort((a, b) => b[1] - a[1]).slice(0, 2)
      if (bt && two.length === 2 && two[1][1] / bt >= 0.25) { const k = two.map(x => x[0]).sort().join('+'); arch.colourPair.add(k, s.n, s.w); (colourPairRes[k] ??= new Resid()).add(resid) }
      if (tg.length >= 2 && tg[0][1] >= 3 && tg[1][1] >= 3) { const k = [tg[0][0], tg[1][0]].sort().join('+'); (tagPairRes[k] ??= new Resid()).add(resid) }
    }
    const archRes = Object.fromEntries(Object.entries(arch).map(([k, t]) => [k, t.lifts()]))

    // ── keywords ──
    const tagStats = (tag?: string) => {
      if (!tag) return { buyRate: NaN, declinedRate: NaN }
      let seen = 0, bought = 0, declined = 0
      for (const c of cards) if ((CARD_TAGS.get(c.id) ?? []).includes(tag)) { seen += c.seen; bought += c.bought; declined += c.declinedRate * c.seen || 0 }
      return { buyRate: seen ? bought / seen : NaN, declinedRate: seen ? declined / seen : NaN }
    }
    const keywords = KEYWORDS.map(d => {
      const trig = ref.map(d.trig)
      const o = d.offered ? sum(ref.map(d.offered)) : NaN, u = d.used ? sum(ref.map(d.used)) : NaN
      const m = d.met ? ref.map(d.met) : null
      const hi = new Tally(), zero = new Tally()
      ref.forEach((s, i) => { if (trig[i] >= 3) hi.add(s.n, s.w); else if (trig[i] === 0) zero.add(s.n, s.w) })
      const perGame = mean(trig)
      const metRate = m ? sum(m.map(x => x[0])) / Math.max(1, sum(m.map(x => x[1]))) : NaN
      const toUse = Number.isFinite(o) && o ? u / o : NaN
      const byPolicy: Record<string, number> = {}
      for (const b of new Set(this.mix.map(s => s.b))) byPolicy[b] = mean(this.mix.filter(s => s.b === b).map(d.trig))
      const flags = [perGame < 0.3 ? 'DEAD' : '', Number.isFinite(o) && o >= 200 && toUse < 0.1 ? 'DECLINED' : '', Number.isFinite(metRate) && metRate < 0.35 ? 'WHIFF' : ''].filter(Boolean)
      return { k: d.k, perGame, share: trig.filter(x => x >= 1).length / Math.max(1, nSeat), offered: o, used: u, toUse, metRate, ...tagStats(d.tag), lift3: hi.lift(), lift0: zero.lift(), byPolicy, flags }
    })

    // ── deck size ──
    const series = (pick: (s: SG) => number[] | undefined, win: boolean) => {
      const out: number[] = []
      for (let t = 0; t < KEEP_TURNS; t++) out.push(mean(ref.filter(s => (s.w > 0) === win).map(s => pick(s)?.[t]).filter((x): x is number => x !== undefined)))
      return out
    }
    const sizeAt8 = new Tallies(), sizeEnd = new Tallies(), junkEnd = new Tallies(), cryptN = new Tallies(), cryptCost = new Tallies()
    for (const s of ref) {
      const sz = s.st?.size, jk = s.st?.junk
      if (sz && sz.length > 7) sizeAt8.add(band(sz[7], [12, 16, 20], ['12 or fewer', '13-16', '17-20', '21 or more']), s.n, s.w)
      if (s.en) sizeEnd.add(band(s.en.deckEnd.length, [12, 18, 24], ['12 or fewer', '13-18', '19-24', '25 or more']), s.n, s.w)
      if (jk?.length) junkEnd.add(band(jk[jk.length - 1], [0, 2, 4], ['0', '1-2', '3-4', '5 or more']), s.n, s.w)
      if (s.en) { cryptN.add(band(s.en.crypt.length, [0, 3, 7, 11], ['0', '1-3', '4-7', '8-11', '12 or more']), s.n, s.w); cryptCost.add(band(s.en.cryptCost, [0, 15, 30], ['0', '1-15', '16-30', '31 or more']), s.n, s.w) }
    }
    const deck = {
      size: { winners: series(s => s.st?.size, true), rest: series(s => s.st?.size, false) },
      junk: { winners: series(s => s.st?.junk, true), rest: series(s => s.st?.junk, false) },
      sizeAt8: sizeAt8.lifts(), sizeEnd: sizeEnd.lifts(), junkEnd: junkEnd.lifts(), cryptSize: cryptN.lifts(), cryptCost: cryptCost.lifts(),
    }

    // ── Power curve ──
    const curve = (xs: SG[]) => {
      const rows: { turn: number; mean: number; p10: number; p50: number; p90: number }[] = []
      for (let t = 0; t < KEEP_TURNS; t++) {
        const v = xs.map(s => s.st?.pw?.[t]).filter((x): x is number => x !== undefined).sort((a, b) => a - b)
        rows.push({ turn: t + 1, mean: mean(v), p10: quant(v, 0.1), p50: quant(v, 0.5), p90: quant(v, 0.9) })
      }
      return rows
    }
    const power = (xs: SG[]) => {
      const first: number[] = []
      let never = 0, low = 0, turns = 0
      for (const s of xs) {
        const pw = s.st?.pw ?? []
        const i = pw.findIndex(v => v >= 8)
        if (i < 0) never += 1; else first.push(i + 1)
        low += pw.filter(v => v < 3).length; turns += pw.length
      }
      return { firstTo8: mean(first), neverTo8: never / Math.max(1, xs.length), lowShare: low / Math.max(1, turns), seats: xs.length }
    }
    const policies = [...new Set(this.mix.map(s => s.b))]
    const powerRes = {
      all: curve(ref), winners: curve(ref.filter(s => s.w > 0)).map(r => r.mean), rest: curve(ref.filter(s => s.w === 0)).map(r => r.mean),
      summary: { 'all (reference)': power(ref), winners: power(ref.filter(s => s.w > 0)), 'not winners': power(ref.filter(s => s.w === 0)), ...Object.fromEntries(policies.map(b => [`${b} (mixed table)`, power(this.mix.filter(s => s.b === b))])) },
      byPolicy: Object.fromEntries(policies.map(b => [b, { mean: curve(this.mix.filter(s => s.b === b)).map(r => r.mean), lift: tally(this.mix.filter(s => s.b === b)) }])),
    }

    // ── pairs ──
    const pairs = this.sc.pairs(120).slice(0, 40)
    const pairRes = (m: Record<string, Resid>) => Object.entries(m).map(([k, r]) => ({ pair: k, ...r.get() })).filter(x => x.seats >= 100).sort((a, b) => b.pts - a.pts)

    // ── commanders ──
    const sc = this.sc.result()
    const heroes = [...new Set(ref.map(s => s.h))]
    const commanders = heroes.map(h => {
      const xs = ref.filter(s => s.h === h)
      const calls = xs.map(s => bh(s, 'commanderCall', 1))
      const c = sc.called[h]
      const imp = extra.ablate?.[h]?.impact
      return {
        hero: h, name: NAME(h), seats: xs.length, calledRate: c?.rate ?? NaN, callTurn: c?.turn ?? NaN, recalls: mean(calls.map(n => Math.max(0, n - 1))), kos: mean(xs.map(s => s.en?.ko ?? 0)),
        abilityUses: mean(xs.map(s => sum(Object.entries(s.bh).filter(([k]) => k.startsWith('use:wlc')).map(([, v]) => v[1])))),
        liftCalled: c?.liftCalled ?? NaN, liftNot: c?.liftNot ?? NaN, lift: tally(xs), impact: imp ? { diff: imp.liftDiff, se: imp.se } : undefined,
      }
    }).sort((a, b) => b.lift.headline - a.lift.headline)

    return {
      games: this.games, seatGames: nSeat, cards, lists, timing: timingRes, archetypes: archRes,
      archetypePairs: { colour: pairRes(colourPairRes), keyword: pairRes(tagPairRes) }, keywords, deck, power: powerRes, pairs, commanders,
    }
  }
}

// ── the write-up ─────────────────────────────────────────────────────────────────────────────────────────────────

export type FullResult = ReturnType<Full['result']>
const L = (l: Lift | undefined) => (l ? [liftLine(l), ...liftCells(l)] : ['-', '-', '-', '-', '-'])
const names = (ids: string[], n = 20) => (ids.length ? ids.slice(0, n).map(NAME).join(', ') + (ids.length > n ? `, … (${ids.length})` : '') : 'none')
const flagBand = (l: Lift, seats = 150) => (l.games >= seats && l.lo > 1.25 ? 'HIGH' : l.games >= seats && l.hi < 0.8 ? 'LOW' : '')
const num = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '-')

export function fullMd(r: FullResult): string {
  const head = ['lift (95%)', '2p', '3p', '4p', '5p']
  const lifts = (m: Record<string, Lift>, label: string, order?: string[]) => table([label, ...head, 'seat-games', 'flag'],
    (order ? order.filter(k => m[k]) : Object.keys(m).sort((a, b) => m[b].headline - m[a].headline)).map(k => [k, ...L(m[k]), m[k].games, flagBand(m[k])]))
  const sol = r.cards.filter(c => c.owners >= 60)
  const cardRow = (c: FullResult['cards'][number]) => [c.name, c.cost, c.colour, c.draw ? 'draws' : '', ...L(c.owner).slice(0, 1), c.owners, num(c.early.headline, 2), c.earlyGames, Number.isFinite(c.buyRate) ? pct(c.buyRate) : '-', Number.isFinite(c.declinedRate) ? pct(c.declinedRate) : '-', num(c.meanTurn), Number.isFinite(c.cryptShare) ? pct(c.cryptShare) : '-', c.trial ? `${c.trial.liftDiff >= 0 ? '+' : ''}${f2(c.trial.liftDiff)} ±${f2(1.96 * c.trial.se)}` : '']
  const cardHead = ['card', 'cost', 'colour', '', 'owner lift (95%)', 'owner games', 'early-buy lift', 'early games', 'bought when affordable', 'declined', 'mean turn bought', 'copies in Crypt', 'trial']
  const byOwner = [...sol].sort((a, b) => b.owner.headline - a.owner.headline)
  const tRows = (xs: { name: string; by: Record<string, Lift | undefined> }[]) => xs.map(x => [x.name, ...BUCKETS.map(b => (x.by[b] && x.by[b]!.games >= 40 ? `${f2(x.by[b]!.headline)} (${x.by[b]!.games})` : '-'))])
  const tHead = ['', 'turns 1-4', 'turns 5-9', 'turn 10+']
  const cur = (xs: number[]) => [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20].map(t => xs[t - 1])
  const keepT = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20]
  const out = [
    '# The full read', '',
    `${r.games.ref} games at the reference table (every seat the expert; ${r.seatGames} seat-games) and ${r.games.mix} at the mixed table. Lift = win share × players (1.00 is even); intervals are 95%. Flags: HIGH / LOW only when the whole interval is outside 1.25 / 0.80 and there are 150+ seat-games.`, '',
    '## Cards', '',
    'Owner lift: seats that own the card at the end (observational, as the scorecard). Early-buy lift: seats that bought it in their first five turns. Buy rate: of the turns it was on offer and affordable, how often it was bought; declined: turns that ended with it affordable and left.', '',
    `- **Strong** (both lifts' intervals above 1.15): ${names(r.lists.strong)}`, `- **Weak** (both below 0.85): ${names(r.lists.weak)}`, `- **Never bought** (affordable 200+ turns, bought under 2%): ${names(r.lists.neverBought)}`,
    `- **Skipped** (declined over 60%): ${names(r.lists.skipped)}`, `- **Auto-buys** (bought over 85%): ${names(r.lists.autoBuys)}`, '',
    '### Best 25 by owner lift', '', table(cardHead, byOwner.slice(0, 25).map(cardRow)), '',
    '### Worst 25 by owner lift', '', table(cardHead, byOwner.slice(-25).reverse().map(cardRow)), '',
    '### Owner lift by player count (cards with 60+ owners, best 15)', '', table(['card', ...head, 'owners'], byOwner.slice(0, 15).map(c => [c.name, ...L(c.owner), c.owners])), '',
    '## Buy timing against winning', '', 'Lift of the seats that bought it in that stretch of their own turns (fewer than 40 seat-games hidden).', '',
    '### By cost', '', table(tHead, tRows(r.timing.cost.map(x => ({ name: `cost ${x.name}`, by: x.by })))), '',
    '### Victory Points and Super-Villains', '', table(tHead, tRows(r.timing.single.map(x => ({ name: x.name === 'vp' ? 'Victory Point' : 'Super-Villain', by: x.by })))), '',
    '### The most bought cards', '', table([...tHead, 'cost'], r.timing.cards.map(x => [x.name, ...tRows([x])[0].slice(1), x.cost])), '',
    '## Archetypes', '',
    ...Object.entries({ colour: 'Main colour (40% of the deck\'s cost, else mixed)', colourPair: 'Colour pair (the top two colours each 25% or more of what was bought)', tag: 'Keyword engine (the scorecard\'s rule)', commander: 'The commander\'s colour', drawDensity: 'Draw density (cards drawn a turn, in thirds)', attacks: 'Attacks owned', stays: 'Cards that stay in play owned', size: 'Deck at the end' }).flatMap(([k, t]) => [`### ${t}`, '', lifts(r.archetypes[k], ''), '']),
    '### Colour-pair and keyword-pair residuals (points of win share over an even share)', '',
    table(['pair', 'seats', 'points ±95%'], [...r.archetypePairs.colour.slice(0, 8), ...r.archetypePairs.keyword.slice(0, 8)].map(p => [p.pair, p.seats, `${p.pts >= 0 ? '+' : ''}${f1(p.pts)} ±${f1(1.96 * p.se)}`])), '',
    '## Keywords in use', '',
    'Per seat-game: triggers, and the share of seat-games with at least one. "Offered to used": prompts or chances taken. "Met": a conditional line met when its card was played (Resurrect: a Crypt that had something). Buy and declined are over the keyword\'s cards. DEAD: under 0.3 a game; DECLINED: offered 200+ and used under 10%; WHIFF: met under 35%.', '',
    table(['keyword', 'triggers a game', 'with 1+', 'offered', 'used', 'offered to used', 'met', 'buy rate', 'declined', 'lift 3+ triggers', 'lift none', 'flag'],
      r.keywords.map(k => [k.k, num(k.perGame, 2), pct(k.share), num(k.offered, 0), num(k.used, 0), Number.isFinite(k.toUse) ? pct(k.toUse) : '-', Number.isFinite(k.metRate) ? pct(k.metRate) : '-', Number.isFinite(k.buyRate) ? pct(k.buyRate) : '-', Number.isFinite(k.declinedRate) ? pct(k.declinedRate) : '-', `${f2(k.lift3.headline)} (${k.lift3.games})`, `${f2(k.lift0.headline)} (${k.lift0.games})`, k.flags.join(', ')])), '',
    ...(r.keywords[0] && Object.keys(r.keywords[0].byPolicy).length ? ['### Triggers a game by policy (the mixed table)', '', table(['keyword', ...Object.keys(r.keywords[0].byPolicy)], r.keywords.map(k => [k.k, ...Object.values(k.byPolicy).map(v => num(v, 2))])), ''] : []),
    '## Deck size', '',
    'Cards in the cycle (deck, hand, pile and played) at the start of each own turn; junk is starters and Weaknesses.', '',
    table(['own turn', ...keepT.map(String)], [['size: winners', ...cur(r.deck.size.winners).map(x => num(x))], ['size: the rest', ...cur(r.deck.size.rest).map(x => num(x))], ['junk: winners', ...cur(r.deck.junk.winners).map(x => num(x))], ['junk: the rest', ...cur(r.deck.junk.rest).map(x => num(x))]]), '',
    '### Lift by cycle size at own turn 8', '', lifts(r.deck.sizeAt8, '', ['12 or fewer', '13-16', '17-20', '21 or more']), '',
    '### Lift by cards owned at the end', '', lifts(r.deck.sizeEnd, '', ['12 or fewer', '13-18', '19-24', '25 or more']), '',
    '### Lift by junk left at the end', '', lifts(r.deck.junkEnd, '', ['0', '1-2', '3-4', '5 or more']), '',
    '### Lift by Crypt size and cost at the end', '', lifts(r.deck.cryptSize, '', ['0', '1-3', '4-7', '8-11', '12 or more']), '', lifts(r.deck.cryptCost, '', ['0', '1-15', '16-30', '31 or more']), '',
    '## Power curve', '',
    table(['own turn', ...keepT.map(String)], [['mean', ...cur(r.power.all.map(x => x.mean)).map(x => num(x))], ['p10', ...cur(r.power.all.map(x => x.p10)).map(x => num(x, 0))], ['p50', ...cur(r.power.all.map(x => x.p50)).map(x => num(x, 0))], ['p90', ...cur(r.power.all.map(x => x.p90)).map(x => num(x, 0))], ['mean, winners', ...cur(r.power.winners).map(x => num(x))], ['mean, the rest', ...cur(r.power.rest).map(x => num(x))]]), '',
    table(['', 'seats', 'first turn with 8 Power', 'never reached 8', 'turns under 3 Power'], Object.entries(r.power.summary).map(([k, v]) => [k, v.seats, num(v.firstTo8), pct(v.neverTo8), pct(v.lowShare)])), '',
    ...(Object.keys(r.power.byPolicy).length ? ['### By policy (the mixed table)', '', table(['policy', 'lift (95%)', ...cur(r.power.byPolicy[Object.keys(r.power.byPolicy)[0]].mean).map((_, i) => `turn ${keepT[i]}`)], Object.entries(r.power.byPolicy).map(([b, v]) => [b, liftLine(v.lift), ...cur(v.mean).map(x => num(x))])), ''] : []),
    '## Pairs owned together that win more than the two cards apart', '',
    table(['pair', 'seats', 'points over the sum', 'z'], r.pairs.slice(0, 20).map(p => [p.pair.split('+').map(NAME).join(' + '), p.seats, f1(p.pts), f1(p.z)])), '',
    '## Commanders', '',
    table(['hero', 'seat-games', 'lift (95%)', 'called', 'call turn', 'recalls', 'knocked out', 'ability uses', 'lift called', 'lift not called', 'impact (ablate)'],
      r.commanders.map(c => [c.name, c.seats, liftLine(c.lift), Number.isFinite(c.calledRate) ? pct(c.calledRate) : '-', num(c.callTurn), num(c.recalls, 2), num(c.kos, 2), num(c.abilityUses, 2), f2(c.liftCalled), f2(c.liftNot), c.impact ? `${c.impact.diff >= 0 ? '+' : ''}${f2(c.impact.diff)} ±${f2(1.96 * c.impact.se)}` : ''])),
    '',
  ]
  return out.join('\n')
}

/** What to try next, from the flags: cards for the forced-buy trials, pairs for the pair trials, the oddities. */
export function proposalsMd(r: FullResult, out = 'sim-out/<out>'): string {
  const trialIds = [...new Set([...r.lists.strong, ...r.lists.weak, ...r.lists.skipped, ...r.lists.neverBought])]
  const pairs = r.pairs.slice(0, 12).map(p => p.pair)
  const flagged = (m: Record<string, Lift>, label: string) => Object.entries(m).filter(([, l]) => flagBand(l)).map(([k, l]) => `${label} ${k}: lift ${liftLine(l)} ${flagBand(l)}`)
  const arch = Object.entries(r.archetypes).flatMap(([k, m]) => flagged(m, k))
  const kws = r.keywords.filter(k => k.flags.length).map(k => `${k.k}: ${k.flags.join(', ')} (${num(k.perGame, 2)} a game, offered to used ${Number.isFinite(k.toUse) ? pct(k.toUse) : '-'}, met ${Number.isFinite(k.metRate) ? pct(k.metRate) : '-'})`)
  const cmd = r.commanders.filter(c => c.lift.lo > 1.25 || c.lift.hi < 0.8 || (Number.isFinite(c.calledRate) && c.calledRate < 0.6)).map(c => `${c.name}: lift ${liftLine(c.lift)}, called ${Number.isFinite(c.calledRate) ? pct(c.calledRate) : '-'}`)
  const lines = (xs: string[]) => (xs.length ? xs.map(x => `- ${x}`) : ['- none'])
  return ['# What the full read suggests trying next', '',
    'Every line is a lead, not a verdict: the numbers are observational until a trial or a patch tests them.', '',
    '## Forced-buy trials', '', trialIds.length ? `node sim-out/bundle/lab.mjs trials --out ${out} --cards ${trialIds.join(',')}` : 'No cards flagged.', '',
    '- strong (probably too good): ' + names(r.lists.strong), '- weak (probably traps): ' + names(r.lists.weak), '- never bought or skipped by the bot (a bot hole or a dead card): ' + names([...r.lists.neverBought, ...r.lists.skipped]), '',
    '## Pair trials', '', pairs.length ? `node sim-out/bundle/lab.mjs pairs --out ${out} --pairs ${pairs.join(',')}` : 'No pairs with enough seat-games.', '',
    '## Archetypes outside 0.80-1.25', '', ...lines(arch), '',
    '## Keywords flagged', '', ...lines(kws), '',
    '## Commanders flagged', '', ...lines(cmd), '',
  ].join('\n')
}
