// The card value ledger's recorder (docs/sim.md, "The card value ledger"). While the sim applies a move, BASE_RULES.play
// and BASE_RULES.step are wrapped: every card's code in the base set runs through one of the two, and the engine logs
// nearly every zone change (draw, discard, destroy, gain, take, topdeck, bottom, hit, defend). Each log entry written
// while a card's frame is open is credited to that card, and so is the change in the turn's Power (power + spent). The
// raw quantities ("atoms") are valued later from the games themselves (valuate.ts). Nothing goes into the room's state,
// nothing random is drawn, and the wrappers are restored after every move: a game plays the same with the ledger on.
import type { DcCont, DcLogEntry, DcState } from '../../../types/dc'
import { BASE_RULES } from '../../../utils/dc/base'
import { baseId, cardOf, heroOn, type DcBuy } from '../../../utils/dc/core'

/** Raw effect quantities, valued in valuate.ts. `s`: the seat it happened to (an index in seatOrder). */
export type Atom =
  | { k: 'pw'; n: number }                         // Power made for the turn's player
  | { k: 'dr'; s: number; n: number }              // cards drawn
  | { k: 'ga'; s: number; c: string }              // a card gained from the Line-Up, a Kick or the main deck (by an effect)
  | { k: 'rg'; s: number; c: string }              // the Riddler's ability: a main-deck card gained for 3 Power
  | { k: 'wk'; s: number }                         // a Weakness gained
  | { k: 'de'; s: number; c: string; f: string }   // a card destroyed, from h(and) d(iscard) k (deck) l(ine-up) m(ain deck) p(layed) o(ther)
  | { k: 'di'; s: number; c: string; f: 'h' | 'k' } // discarded from hand, or from the top of the deck
  | { k: 'tk'; s: number; c: string }              // discard pile → hand
  | { k: 'tp'; s: number; c: string }              // onto the top of the deck
  | { k: 'bo'; s: number; c: string }              // onto the bottom of the deck
  | { k: 'pa'; s: number; c: string }              // passed out of the hand (the Joker, the Anti-Monitor's First Appearance)
  | { k: 'hit'; s: number }                        // an attack landed
  | { k: 'av'; s: number }                         // an attack avoided (on a defence's record; s: the attacker)

export interface PlayRec {
  /** card id */
  c: string
  inst: string
  /** whose effect: the turn's player; the defender for a defence */
  s: number
  /** that seat's own turn number (1-based) */
  t: number
  /** h: played (from hand); b: played by another card (X-Ray Vision, Clayface …, `p` its parent); x: a Location's draw;
   *  d: a defence (`vs` the attack avoided) */
  k: 'h' | 'b' | 'x' | 'd'
  p?: number
  vs?: string
  a: Atom[]
}
/** One own turn of one seat: cycle size and junk (starters, Weaknesses) when it began, cards played, Power made. */
export interface SeatTurn { s: number; t: number; D: number; J: number; h: number; P: number }

export interface GameLedger {
  n: number
  /** own turns played by seat */
  T: number[]
  /** win share and final VP by seat */
  w: number[]
  vp: number[]
  recs: PlayRec[]
  st: SeatTurn[]
  /** by seat: Power and draws its hero's ability gave */
  hero: { pw: number; dr: number }[]
  /** cards acquired: [seat, own turn, card id, 1 bought or defeated / 2 gained by an effect] */
  cp: [number, number, string, 1 | 2][]
  /** each buy (Super-Villains and Kicks too): [seat, own turn, Power before it, card id bought, the other card ids it could
   *  have bought then]. Win impact compares the two (valuate.ts). Absent in games recorded before #651. */
  bx?: Buy[]
  /** card ids each seat owned at the end */
  own: string[][]
  /** effect entries not credited to a card / all effect entries; frames that lost entries to the log's cap */
  loose: number
  total: number
  trunc: number
  /** seat-turns whose credited Power didn't add up to the Power made (should be 0) */
  leak: number
}

export type Buy = [number, number, number, string, string[]]

const EFFECT = new Set<DcLogEntry['kind']>(['draw', 'gain', 'destroy', 'discard', 'take', 'topdeck', 'bottom', 'pass', 'hit', 'defend'])
const HERO_SRC = new Set(['flash', 'cyborg', 'bnBlackCanary'])
const FROM: Record<string, string> = { hand: 'h', discard: 'd', deck: 'k', lineUp: 'l', mainDeck: 'm', played: 'p' }
const isJunk = (inst: string) => { const t = cardOf(inst).type; return t === 'starter' || t === 'weakness' }

interface Frame { rec: number | null; base: number; turn: number; sys: boolean; atk?: string }
interface Mut {
  cursor: number
  recs: PlayRec[]
  st: SeatTurn[]
  hero: { pw: number; dr: number }[]
  cp: [number, number, string, 1 | 2][]
  bx: Buy[]
  ownT: number[]
  /** turnCount → [seat, own turn] */
  turnOf: Record<number, [number, number]>
  /** the current seat-turn's index in st, and its turnCount */
  cur: number
  curTurn: number
  /** the first record of the current turn */
  turnStart: number
  /** the turn's Bow discount as last seen (Green Arrow's Bow is credited when a Super-Villain is defeated) */
  bow: number
  /** Power credited to cards and hero this seat-turn */
  credited: number
  loose: number
  total: number
  trunc: number
  leak: number
}

export class Ledger {
  private m: Mut
  private stack: Frame[] = []
  private seats: string[]

  constructor(seats: string[]) {
    this.seats = seats
    this.m = { cursor: 0, recs: [], st: [], hero: seats.map(() => ({ pw: 0, dr: 0 })), cp: [], bx: [], ownT: seats.map(() => 0), turnOf: {}, cur: -1, curTurn: -1, turnStart: 0, bow: 0, credited: 0, loose: 0, total: 0, trunc: 0, leak: 0 }
  }

  /** The turn's player chose to buy b out of the buys open to them (runGame, before the move is applied). */
  chose(st: DcState, pid: string, b: DcBuy, open: DcBuy[]) {
    const s = this.seat(pid)
    if (s < 0 || !st.turn) return
    const id = (x: DcBuy) => x.from === 'kick' ? 'kick' : x.from === 'superVillain' ? (st.superVillains[0] ? baseId(st.superVillains[0]) : '') : 'inst' in x && x.inst ? baseId(x.inst) : ''
    const c = id(b)
    if (!c) return
    const alts = [...new Set(open.map(id))].filter(x => x && x !== c)
    this.m.bx.push([s, this.here(st)[1], st.turn.power, c, alts])
  }

  /** Start reading from the room as it is now (the deal's log is not an effect). */
  begin(st: DcState) { this.m.cursor = st.logCount; this.after(st) }

  private seat(pid: string | undefined) { return pid ? this.seats.indexOf(pid) : -1 }
  private pw(st: DcState) { return st.turn ? st.turn.power + (st.turn.spent ?? 0) : 0 }
  /** the seat and own turn number of the room's current turn, numbering it the first time it's seen */
  private here(st: DcState): [number, number] {
    const tc = st.turnCount ?? 0
    const got = this.m.turnOf[tc]
    if (got) return got
    const s = this.seat(st.turn?.pid)
    if (s < 0) return [-1, 0]
    this.m.ownT[s] += 1
    this.m.turnStart = this.m.recs.length
    return (this.m.turnOf[tc] = [s, this.m.ownT[s]])
  }
  private rec(r: Omit<PlayRec, 'a'>): number { this.m.recs.push({ ...r, a: [] }); return this.m.recs.length - 1 }
  /** the latest record this turn of card id (or instance), optionally of seat s and of these kinds */
  private find(st: DcState, by: { id?: string; inst?: string; s?: number; k?: PlayRec['k'][] }): number | null {
    this.here(st)
    for (let i = this.m.recs.length - 1; i >= this.m.turnStart; i--) {
      const r = this.m.recs[i]
      if (by.k && !by.k.includes(r.k)) continue
      if (by.s !== undefined && r.s !== by.s) continue
      if (by.inst !== undefined ? r.inst === by.inst : r.c === by.id) return i
    }
    return null
  }
  /** this turn's records */
  private turnRecs(): [PlayRec, number][] { return this.m.recs.slice(this.m.turnStart).map((r, j) => [r, this.m.turnStart + j]) }

  /** What a refused move must put back: only this turn's records can have changed. */
  private snapshot() {
    const m = this.m
    return { ...m, ownT: [...m.ownT], turnOf: { ...m.turnOf }, hero: m.hero.map(h => ({ ...h })), recsLen: m.recs.length, stLen: m.st.length, cpLen: m.cp.length,
      atoms: m.recs.slice(m.turnStart).map(r => r.a.length), cur0: m.st[m.cur] ? { ...m.st[m.cur] } : null }
  }
  private restore(x: ReturnType<Ledger['snapshot']>) {
    const { recsLen, stLen, cpLen, atoms, cur0, ...m } = x
    m.recs.length = recsLen
    atoms.forEach((n, j) => { const r = m.recs[m.turnStart + j]; if (r) r.a.length = n })
    m.st.length = stLen
    if (cur0) m.st[m.cur] = cur0
    m.cp.length = cpLen
    this.m = m as Mut
    this.stack = []
  }

  /** Run fn (applyMove, settleDc) with the rules wrapped. A move the engine refused leaves the ledger as it was. */
  during<T>(fn: () => T): T {
    const saved = this.snapshot()
    const play0 = BASE_RULES.play
    const step0 = BASE_RULES.step
    BASE_RULES.play = (st, pid, inst) => {
      this.enter(st, { rec: null, base: 0, turn: 0, sys: true })
      const t = st.turn
      const ht0 = t?.highTechOwed ?? 0
      const [s0, t0] = this.here(st)
      const from = (t?.resolving ? t.resolving[t.resolving.length - 1] : undefined)
      const parent = from ? this.find(st, { inst: from }) : null
      const r = this.rec({ c: baseId(inst), inst, s: this.seat(pid), t: t0, k: parent !== null ? 'b' : 'h', ...(parent !== null ? { p: parent } : {}) })
      const p0 = this.pw(st)
      play0(st, pid, inst)
      // play() only gives the hero's bonus and High-Tech Hero's +2s (the effect runs in step): the +2s are that card's
      const ht = 2 * Math.max(0, ht0 - (st.turn?.highTechOwed ?? 0))
      const gave = this.pw(st) - p0
      if (ht) { const h = this.find(st, { id: 'highTechHero' }); this.credit(h ?? r, ht) }
      if (gave - ht && s0 >= 0) { this.m.hero[s0].pw += gave - ht; this.m.credited += gave - ht }
      this.skip(st)
      this.stack[this.stack.length - 1].base = this.pw(st)
      this.exit(st)
    }
    BASE_RULES.step = (st, cont, answers) => {
      this.enter(st, this.frameOf(st, cont))
      try { return step0(st, cont, answers) } finally { this.exit(st) }
    }
    let out: T
    try { out = fn() } finally { BASE_RULES.play = play0; BASE_RULES.step = step0 }
    if (out === null || out === undefined) this.restore(saved)
    return out
  }

  private frameOf(st: DcState, cont: DcCont): Frame {
    const base = this.pw(st)
    const turn = st.turnCount ?? 0
    if (cont.card === '_attack') {
      const id = String(cont.data?.cardId ?? '')
      const rec = this.find(st, { id: baseId(id), k: ['h', 'b'] })
      return { rec, base, turn, sys: rec === null, atk: baseId(id) }
    }
    if (cont.card.startsWith('_') || cont.step.startsWith('fa')) return { rec: null, base, turn, sys: true }
    const inst = typeof cont.data?.inst === 'string' ? cont.data.inst : undefined
    const rec = (inst ? this.find(st, { inst }) : null) ?? this.find(st, { id: cont.card, s: this.seat(cont.by), k: ['h', 'b'] }) ?? this.find(st, { id: cont.card, k: ['h', 'b'] })
    return { rec, base, turn, sys: rec === null }
  }

  private enter(st: DcState, f: Frame) {
    const top = this.stack[this.stack.length - 1]
    if (top) this.flush(st, top)
    else this.consume(st, null)
    this.stack.push(f)
  }
  private exit(st: DcState) {
    const f = this.stack.pop()!
    this.flush(st, f)
    const top = this.stack[this.stack.length - 1]
    if (top) top.base = this.pw(st)
  }
  /** the frame's log entries and Power so far */
  private flush(st: DcState, f: Frame) {
    this.consume(st, f)
    const now = this.pw(st)
    if (!f.sys && f.rec !== null && (st.turnCount ?? 0) === f.turn && now !== f.base) this.credit(f.rec, now - f.base)
    f.base = now
  }
  private credit(rec: number, n: number) { this.m.recs[rec].a.push({ k: 'pw', n }); this.m.credited += n }
  /** move the cursor past entries without crediting them (play()'s own 'play' entry) */
  private skip(st: DcState) { this.m.cursor = Math.max(this.m.cursor, st.logCount) }

  private consume(st: DcState, f: Frame | null) {
    if (st.logCount <= this.m.cursor) return
    const first = this.m.cursor + 1
    if (!st.log.some(e => e.n === first) && st.log.length) this.m.trunc += 1
    for (const e of st.log) if (e.n > this.m.cursor) this.entry(st, e, f)
    this.m.cursor = st.logCount
  }

  private entry(st: DcState, e: DcLogEntry, f: Frame | null) {
    const s = this.seat(e.by)
    if (e.kind === 'turn') return
    if (e.kind === 'buy' || e.kind === 'defeat') {
      if (s >= 0 && e.card) this.m.cp.push([s, this.m.ownT[s], baseId(e.card), 1])
      if (e.kind === 'defeat' && this.m.bow > 0 && e.card) {
        this.here(st)
        const bows = this.turnRecs().filter(([r]) => r.c === 'greenArrowsBow' && r.k !== 'd')
        const saved = Math.min(this.m.bow, cardOf(e.card).cost)
        // Power saved, not made: on the Bow's record, outside the turn's Power check
        for (const [, i] of bows) this.m.recs[i].a.push({ k: 'pw', n: saved / bows.length })
        this.m.bow = 0
      }
      return
    }
    if (!EFFECT.has(e.kind)) return
    this.m.total += 1
    if (s < 0) { this.m.loose += 1; return }
    // the Riddler's ability is a move of its own, outside any card
    if (e.kind === 'gain' && e.from === 'mainDeck' && !f && st.turn?.riddler) {
      const r = this.find(st, { id: 'riddler' })
      if (r !== null && e.card) { this.m.recs[r].a.push({ k: 'rg', s, c: baseId(e.card) }); this.m.cp.push([s, this.m.ownT[s], baseId(e.card), 2]); return }
    }
    // draws a Location, the Flash, Cyborg or Black Canary set off say where they came from
    if (e.kind === 'draw' && e.source) {
      if (HERO_SRC.has(e.source)) { this.m.hero[s].dr += e.count ?? 1; return }
      if (e.source.includes('#') && cardOf(e.source).type === 'location') {
        const [, t0] = this.here(st)
        this.m.recs.push({ c: baseId(e.source), inst: e.source, s, t: t0, k: 'x', a: [{ k: 'dr', s, n: e.count ?? 1 }] })
        return
      }
    }
    if (e.kind === 'defend') {
      const atk = baseId(e.to ?? '')
      const atkRec = this.find(st, { id: atk, k: ['h', 'b'] })
      // a defence happens on a foe's turn: t is the defender's own turns so far (its draw counts on their next)
      this.m.recs.push({ c: baseId(e.card ?? ''), inst: e.card ?? '', s, t: this.m.ownT[s], k: 'd', vs: atk, a: [{ k: 'av', s: atkRec !== null ? this.m.recs[atkRec].s : -1 }] })
      return
    }
    // inside an attack, what a defender does after defending is their defence's (Lasso's draw, Bulletproof's destroy)
    let rec = f && !f.sys ? f.rec : null
    if (f?.atk) {
      this.here(st)
      const d = this.turnRecs().reverse().find(([r]) => r.k === 'd' && r.s === s && r.vs === f.atk)
      if (d) rec = d[1]
    }
    // the turn's clean-up puts cards bought or gained on top of the deck: one per Aquaman's Trident played (#652);
    // Solomon Grundy, and Aquaman's own (cost 5 or less), are free and not a card's
    if (rec === null && f?.sys && e.kind === 'topdeck' && e.card && e.by === st.turn?.pid) {
      const free = baseId(e.card) === 'solomonGrundy' || (heroOn(st, e.by, 'aquaman') && cardOf(e.card).cost <= 5)
      const tridents = free ? [] : this.turnRecs().filter(([r]) => r.c === 'aquamansTrident' && (r.k === 'h' || r.k === 'b'))
      const used = (r: PlayRec) => r.a.filter(a => a.k === 'tp').length
      const tr = tridents.sort(([a], [b]) => used(a) - used(b))[0]
      if (tr) { this.m.recs[tr[1]].a.push({ k: 'tp', s, c: baseId(e.card) }); return }
    }
    if (rec === null) {
      // a system frame (the turn's clean-up, a First Appearance): not a card's; the clean-up draw is not counted
      if (f?.sys) { this.m.total -= 1; return }
      this.m.loose += 1
      return
    }
    const a = this.atomOf(e, s)
    if (a) this.m.recs[rec].a.push(a)
    if (a?.k === 'ga') this.m.cp.push([s, this.m.ownT[s], a.c, 2])
  }

  private atomOf(e: DcLogEntry, s: number): Atom | null {
    const c = e.card ? baseId(e.card) : ''
    switch (e.kind) {
      case 'draw': return { k: 'dr', s, n: e.count ?? 1 }
      case 'gain': return e.from === 'weakness' ? { k: 'wk', s } : { k: 'ga', s, c }
      case 'destroy': return { k: 'de', s, c, f: FROM[e.from ?? ''] ?? 'o' }
      case 'discard': return { k: 'di', s, c, f: e.from === 'deck' ? 'k' : 'h' }
      case 'take': return { k: 'tk', s, c }
      case 'topdeck': return { k: 'tp', s, c }
      case 'bottom': return { k: 'bo', s, c }
      case 'pass': return { k: 'pa', s, c }
      case 'hit': return { k: 'hit', s }
      default: return null
    }
  }

  /** After each move: credit what's left outside any card, and keep the seat-turn up to date. */
  after(st: DcState) {
    this.consume(st, null)
    if (!st.turn) return
    const tc = st.turnCount ?? 0
    if (tc !== this.m.curTurn) {
      this.close()
      const [s, t] = this.here(st)
      if (s < 0) return
      const p = st.players[st.turn.pid]
      const cycle = [...p.deck, ...p.hand, ...p.discard]
      this.m.st.push({ s, t, D: cycle.length, J: cycle.filter(isJunk).length, h: 0, P: 0 })
      this.m.cur = this.m.st.length - 1
      this.m.curTurn = tc
      this.m.credited = 0
    }
    const cur = this.m.st[this.m.cur]
    if (cur) { cur.P = this.pw(st); cur.h = st.turn.playedIds.length }
    this.m.bow = st.turn.svDiscount ?? 0
  }
  private close() {
    const cur = this.m.st[this.m.cur]
    if (cur && Math.abs(cur.P - this.m.credited) > 1e-6) this.m.leak += 1
  }

  finish(st: DcState, winners: string[], scores: { pid: string; vp: number }[]): GameLedger {
    this.after(st)
    this.close()
    const own = this.seats.map(pid => {
      const p = st.players[pid]
      return [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...p.underHero, ...p.scorePile].map(baseId)
    })
    return {
      n: this.seats.length, T: [...this.m.ownT],
      w: this.seats.map(pid => (winners.includes(pid) ? 1 / winners.length : 0)),
      vp: this.seats.map(pid => scores.find(x => x.pid === pid)?.vp ?? 0),
      recs: this.m.recs, st: this.m.st, hero: this.m.hero, cp: this.m.cp, bx: this.m.bx, own,
      loose: this.m.loose, total: this.m.total, trunc: this.m.trunc, leak: this.m.leak,
    }
  }
}
