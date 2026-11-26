// The balance scorecard (the plan's part b): what a run of games says about War of Light, against the bands the user set
// (2026-11-15): heroes 0.80–1.25 of an even share, seats within 4 points, commanders called in most games, no archetype
// (a colour, a keyword) running the table, games of 13–20 rounds, bought Victory Points under about a third of the
// winner's total, and no turn that makes 25 Power or draws 15 cards. `Score` is added to game by game (pool rows with
// detail 2); `scoreMd` writes it up. The lab (lab.ts) plays the games; `npm run sim -- --set wol --balance` plays a few
// in one process.
import { WL_COMMANDERS, WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS } from '../../data/dcWolCards'
import { tagsOf } from '../../utils/dc/bots/planner'
import type { Row } from './pool'
import { Tally, f1, f2, liftCells, liftLine, pct, table } from './stats'

export const CARDS = new Map(WL_MAIN_DECK.map(c => [c.id, c]))
const svName = (id: string) => WL_SUPER_VILLAINS.find(c => c.id === id)?.name ?? id
export const NAME = (id: string) => CARDS.get(id)?.name ?? WL_HEROES.find(h => h.id === id)?.name ?? WL_COMMANDERS.find(c => `call:${c.id}` === id || c.id === id)?.name ?? id

export const TAGS = ['madness', 'mill', 'devour', 'resurrect', 'delirium', 'undying', 'discard', 'mill', 'surveil', 'destroy', 'dredge']
export const CARD_TAGS = new Map(WL_MAIN_DECK.map(c => [c.id, [...tagsOf(c)]]))
export const DRAWS = new Set(WL_MAIN_DECK.filter(c => JSON.stringify(c.wl ?? {}).includes('"k":"draw"')).map(c => c.id))

/** Everything the scorecard counts, added to game by game. */
export class Score {
  n = 0; issues = 0
  ends: Record<string, number> = {}
  rounds: Record<number, number[]> = {}
  hero: Record<string, Tally> = {}
  pos: Record<string, Tally> = {}
  called: Record<string, { seats: number; called: number; turn: number; win: Tally; winNot: Tally }> = {}
  own: Record<string, Tally> = {}
  bought: Record<string, number> = {}
  offered: Record<string, number> = {}
  colour: Record<string, Tally> = {}
  tag: Record<string, Tally> = {}
  conds: Record<string, [number, number]> = {}
  winVp = 0; winVb = 0; winSv = 0; winners = 0
  /** Super-Villains beaten and kept as trophies by winners */
  winBt = 0; winTr = 0
  /** Super-Villain → [times taken as a weapon, choices made] */
  took: Record<string, [number, number]> = {}
  /** seats by what they did with the Super-Villains they beat */
  how: Record<string, Tally> = {}
  peaks = { power25: 0, draws15: 0, moves80: 0, seats: 0 }
  top: { what: string; v: number; seed: number; g: number; n: number; hero: string }[] = []
  heroPower: Record<string, [number, number, number]> = {}
  pair = new Map<string, [number, number]>()
  resid: Record<string, [number, number]> = {}
  add(r: Row) {
    this.n += 1
    if (r.issue) this.issues += 1
    this.ends[r.end] = (this.ends[r.end] ?? 0) + 1
    ;(this.rounds[r.n] ??= []).push(r.turns / r.n)
    for (const [k, v] of Object.entries(r.off ?? {})) this.offered[k] = (this.offered[k] ?? 0) + v
    for (const s of r.s) {
      (this.hero[s.h] ??= new Tally()).add(r.n, s.w)
      ;(this.pos[String(s.pos)] ??= new Tally()).add(r.n, s.w)
      if (s.w > 0) { this.winners += s.w; this.winVp += s.w * s.vp; this.winVb += s.w * s.vb; this.winSv += s.w * s.sv; this.winBt += s.w * (s.bt ?? 0); this.winTr += s.w * (s.tr ?? 0) }
      if (s.bt !== undefined) (this.how[!s.bt ? 'none beaten' : s.tr === s.bt ? 'trophies only' : !s.tr ? 'weapons only' : 'both'] ??= new Tally()).add(r.n, s.w)
      for (const [id, weapon] of s.st?.spoils ?? []) { const x = (this.took[id] ??= [0, 0]); x[0] += weapon; x[1] += 1 }
      const st = s.st
      if (st) {
        const cl = (this.called[s.h] ??= { seats: 0, called: 0, turn: 0, win: new Tally(), winNot: new Tally() })
        cl.seats += 1
        if (st.called >= 0) { cl.called += 1; cl.turn += st.called; cl.win.add(r.n, s.w) } else cl.winNot.add(r.n, s.w)
        for (const [, id] of st.buys) this.bought[id] = (this.bought[id] ?? 0) + 1
        for (const [k, [met, seen]] of Object.entries(st.conds ?? {})) { const x = (this.conds[k] ??= [0, 0]); x[0] += met; x[1] += seen }
        this.peaks.seats += 1
        if (st.peakPower >= 25) this.peaks.power25 += 1
        if (st.peakDraws >= 15) this.peaks.draws15 += 1
        if (st.peakMoves >= 80) this.peaks.moves80 += 1
        this.note('power', st.peakPower, r, s.h); this.note('draws', st.peakDraws, r, s.h); this.note('moves', st.peakMoves, r, s.h)
        const hp = (this.heroPower[s.h] ??= [0, 0, 0]); hp[0] += st.powerTotal; hp[1] += st.draws; hp[2] += st.turns
      }
      const own = [...new Set(s.own ?? [])].filter(id => CARDS.has(id))
      const res = s.w - 1 / r.n
      for (const id of own) { (this.own[id] ??= new Tally()).add(r.n, s.w); const x = (this.resid[id] ??= [0, 0]); x[0] += 1; x[1] += res }
      for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) {
        const k = own[i] < own[j] ? `${own[i]}+${own[j]}` : `${own[j]}+${own[i]}`
        const x = this.pair.get(k); if (x) { x[0] += 1; x[1] += res } else this.pair.set(k, [1, res])
      }
      // the deck's archetype: the colour most of its bought cost is in, and the keyword most of its cards share
      const all = (s.own ?? []).filter(id => CARDS.has(id))
      if (all.length >= 4) {
        const cost: Record<string, number> = {}, tags: Record<string, number> = {}
        let total = 0
        for (const id of all) { const cd = CARDS.get(id)!; const col = cd.wl?.colour ?? 'none'; cost[col] = (cost[col] ?? 0) + cd.cost; total += cd.cost; for (const t of CARD_TAGS.get(id) ?? []) tags[t] = (tags[t] ?? 0) + 1 }
        const [col, cv] = Object.entries(cost).sort((a, b) => b[1] - a[1])[0]
        ;(this.colour[cv / total >= 0.4 ? col : 'mixed'] ??= new Tally()).add(r.n, s.w)
        const tg = Object.entries(tags).filter(([t]) => TAGS.includes(t)).sort((a, b) => b[1] - a[1])[0]
        ;(this.tag[tg && tg[1] >= Math.max(3, all.length * 0.3) ? tg[0] : 'none'] ??= new Tally()).add(r.n, s.w)
      }
    }
  }
  private note(what: string, v: number, r: Row, hero: string) {
    const mine = this.top.filter(t => t.what === what)
    if (mine.length >= 8 && v <= mine[mine.length - 1].v) return
    this.top.push({ what, v, seed: r.seed, g: r.g, n: r.n, hero })
    this.top.sort((a, b) => (a.what === b.what ? b.v - a.v : a.what < b.what ? -1 : 1))
    const keep: typeof this.top = []
    for (const w of ['draws', 'moves', 'power']) keep.push(...this.top.filter(t => t.what === w).slice(0, 8))
    this.top = keep
  }
  /** pairs owned together that win more than their two cards do apart: [pair, seats, points over the sum] */
  pairs(min = 120): { pair: string; seats: number; pts: number; z: number }[] {
    const out: { pair: string; seats: number; pts: number; z: number }[] = []
    for (const [k, [n, res]] of this.pair) {
      if (n < min) continue
      const [a, b] = k.split('+')
      const ra = this.resid[a], rb = this.resid[b]
      const pts = 100 * (res / n - ra[1] / ra[0] - rb[1] / rb[0])
      out.push({ pair: k, seats: n, pts, z: pts / (100 * 0.42 / Math.sqrt(n)) })
    }
    return out.sort((x, y) => y.z - x.z)
  }
  result() {
    const lifts = (m: Record<string, Tally>) => Object.fromEntries(Object.entries(m).map(([k, t]) => [k, t.lift()]))
    const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / Math.max(1, xs.length)
    const cards = [...CARDS.keys()].map(id => {
      const l = this.own[id]?.lift()
      return { id, name: NAME(id), cost: CARDS.get(id)!.cost, colour: CARDS.get(id)!.wl?.colour ?? '', draw: DRAWS.has(id), bought: this.bought[id] ?? 0, offered: this.offered[id] ?? 0, buyRate: this.offered[id] ? (this.bought[id] ?? 0) / this.offered[id] : NaN, ownerLift: l?.headline ?? NaN, ownerLo: l?.lo ?? NaN, ownerHi: l?.hi ?? NaN, owners: l?.games ?? 0 }
    })
    return {
      games: this.n, issues: this.issues, ends: this.ends,
      rounds: Object.fromEntries(Object.entries(this.rounds).map(([k, v]) => [k, mean(v)])),
      hero: lifts(this.hero), pos: lifts(this.pos), colour: lifts(this.colour), tag: lifts(this.tag),
      called: Object.fromEntries(Object.entries(this.called).map(([h, x]) => [h, { rate: x.called / Math.max(1, x.seats), turn: x.turn / Math.max(1, x.called), liftCalled: x.win.lift().headline, liftNot: x.winNot.lift().headline }])),
      heroPower: Object.fromEntries(Object.entries(this.heroPower).map(([h, [p, d, t]]) => [h, { power: p / Math.max(1, t), draws: d / Math.max(1, t) }])),
      conds: Object.fromEntries(Object.entries(this.conds).map(([k, [m, s]]) => [k, { met: m, seen: s, rate: s ? m / s : NaN }])),
      winner: { vp: this.winVp / Math.max(1, this.winners), boughtVp: this.winVb / Math.max(1, this.winners), superVillains: this.winSv / Math.max(1, this.winners), boughtShare: this.winVb / Math.max(1, this.winVp) },
      bought: { vp: this.bought.vp ?? 0, sv: this.bought.sv ?? 0 },
      spoils: { winnerBeaten: this.winBt / Math.max(1, this.winners), winnerTrophies: this.winTr / Math.max(1, this.winners), how: lifts(this.how), took: Object.entries(this.took).map(([id, [weapon, of]]) => ({ id, weapon, of })) },
      peaks: this.peaks, top: this.top, cards, pairs: this.pairs().slice(0, 40),
    }
  }
}

const band = (x: number, lo: number, hi: number) => (x < lo ? 'LOW' : x > hi ? 'HIGH' : '')

export function scoreMd(title: string, s: ReturnType<Score['result']>): string {
  const L = (m: Record<string, ReturnType<Tally['lift']>>, lo: number, hi: number, name = NAME) => table(['', 'lift (95%)', '2p', '3p', '4p', '5p', 'flag'],
    Object.entries(m).sort((a, b) => b[1].headline - a[1].headline).map(([k, l]) => [name(k), liftLine(l), ...liftCells(l), l.lo > hi ? 'HIGH' : l.hi < lo ? 'LOW' : band(l.headline, lo, hi) ? `(${band(l.headline, lo, hi).toLowerCase()}?)` : '']))
  const stalls = (s.ends.stall ?? 0) + (s.ends.error ?? 0)
  const cs = s.cards.filter(c => c.owners >= 60)
  const byLift = [...cs].sort((a, b) => b.ownerLift - a.ownerLift)
  const cardRow = (c: typeof cs[number]) => [c.name, c.cost, c.colour, c.draw ? 'draws' : '', f2(c.ownerLift), `${f2(c.ownerLo)}–${f2(c.ownerHi)}`, c.owners, Number.isFinite(c.buyRate) ? pct(c.buyRate) : '-']
  const head = ['card', 'cost', 'colour', '', 'owner lift', '95%', 'owners', 'bought when offered']
  const drawCards = cs.filter(c => c.draw), rest = cs.filter(c => !c.draw)
  const wm = (xs: typeof cs) => xs.reduce((n, c) => n + c.ownerLift * c.owners, 0) / Math.max(1, xs.reduce((n, c) => n + c.owners, 0))
  return [`# ${title}`, '',
    `${s.games} games (heroes dealt at random, every seat the expert). Lift = win share × players; the headline weighs 4 and 5 players 40% each, 3 players 15%, 2 players 5%. ${s.issues} games with an engine issue; ${stalls} stalled (${pct(stalls / Math.max(1, s.games))}, wanted under 2%).`, '',
    '## Length and how games end', '',
    table(['players', 'rounds a game (wanted 13–20)'], Object.entries(s.rounds).map(([k, v]) => [k, `${f1(v)} ${band(v, 13, 20)}`])), '',
    `Ends: ${Object.entries(s.ends).map(([k, v]) => `${k} ${v}`).join(', ')}. The winner ends on ${f1(s.winner.vp)} VP: ${f1(s.winner.boughtVp)} bought Victory Points (${pct(s.winner.boughtShare)} of the total, wanted under about 35%) and ${f1(s.winner.superVillains)} Super-Villains.`, '',
    '## Super-Villains: trophy or weapon', '',
    `The winner beats ${f1(s.spoils.winnerBeaten)} and keeps ${f1(s.spoils.winnerTrophies)} of them as trophies. Of ${s.spoils.took.reduce((n, x) => n + x.of, 0)} choices, ${pct(s.spoils.took.reduce((n, x) => n + x.weapon, 0) / Math.max(1, s.spoils.took.reduce((n, x) => n + x.of, 0)))} took the weapon.`, '',
    L(s.spoils.how, 0, 99, k => k), '',
    table(['Super-Villain', 'taken as a weapon', 'choices'], [...s.spoils.took].sort((a, b) => b.weapon / b.of - a.weapon / a.of).map(x => [svName(x.id), pct(x.weapon / Math.max(1, x.of)), x.of])), '',
    '## Heroes (band 0.80–1.25)', '', L(s.hero, 0.8, 1.25), '',
    '## Commanders', '',
    table(['hero', 'called (wanted over 60%)', 'on turn', 'lift when called', 'lift when not', 'Power a turn', 'draws a turn'], Object.entries(s.called).sort((a, b) => b[1].rate - a[1].rate).map(([h, x]) => [NAME(h), `${pct(x.rate)} ${x.rate < 0.6 ? 'LOW' : ''}`, f1(x.turn), f2(x.liftCalled), f2(x.liftNot), f1(s.heroPower[h]?.power ?? NaN), f1(s.heroPower[h]?.draws ?? NaN)])), '',
    '## Seats (0: went first; band ±4 points of an even share)', '', L(s.pos, 0.84, 1.16, k => `seat ${k}`), '',
    '## Archetypes: the colour most of a deck\'s cost is in (40% or more; else mixed)', '', L(s.colour, 0.8, 1.25, k => k), '',
    '## Archetypes: the keyword most of a deck\'s cards share', '', L(s.tag, 0.8, 1.25, k => k), '',
    '## Conditional lines met when their card was played (wanted 35–75%)', '',
    table(['line', 'met', 'seen', 'rate', 'flag'], Object.entries(s.conds).map(([k, x]) => [k, x.met, x.seen, pct(x.rate), band(x.rate, 0.35, 0.75)])), '',
    '## Degenerate turns', '',
    `Of ${s.peaks.seats} seat-games: a turn of 25 or more Power in ${s.peaks.power25} (${pct(s.peaks.power25 / Math.max(1, s.peaks.seats))}), 15 or more cards drawn in ${s.peaks.draws15} (${pct(s.peaks.draws15 / Math.max(1, s.peaks.seats))}), 80 or more moves in ${s.peaks.moves80}.`, '',
    table(['what', 'most', 'hero', 'players', 'seed', 'game'], s.top.map(t => [t.what, t.v, NAME(t.hero), t.n, t.seed, t.g])), '',
    '## Cards: who owns them wins (observational: a card bought by decks already winning looks better than it is; the forced-buy trials are the causal number)', '',
    `Cards that draw: owners' lift ${f2(wm(drawCards))} over ${drawCards.length} cards; the rest ${f2(wm(rest))} over ${rest.length}.`, '',
    '### Top 25', '', table(head, byLift.slice(0, 25).map(cardRow)), '',
    '### Bottom 25', '', table(head, byLift.slice(-25).reverse().map(cardRow)), '',
    '### Bought least when offered and affordable (wanted 10–85%)', '', table(head, [...cs].filter(c => Number.isFinite(c.buyRate)).sort((a, b) => a.buyRate - b.buyRate).slice(0, 15).map(cardRow)), '',
    '### Bought most', '', table(head, [...s.cards].filter(c => Number.isFinite(c.buyRate)).sort((a, b) => b.buyRate - a.buyRate).slice(0, 15).map(cardRow)), '',
    '## Pairs owned together that win more than the two cards apart', '',
    table(['pair', 'seats', 'points over the sum', 'z'], s.pairs.slice(0, 20).map(p => [p.pair.split('+').map(NAME).join(' + '), p.seats, f1(p.pts), f1(p.z)])),
  ].join('\n')
}

