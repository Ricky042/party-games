// War of Light ML bot (docs/ml.md): the net as a Bot. Turn moves go through `plan` (it needs the public prices), and
// answers through `answerAt`; both read the seat's View and public facts only. A prompt that asks for cards is answered
// one pick at a time ("this card", or STOP once the count allows it), so every decision is the same shape.
// `sample` plays from the net's odds (training), else its best option, ties to the first (the lab and the app).
//
// `walker` is the shape of every decision, whoever makes it: the net (netBot), or the Master teacher (teacher.ts), which
// labels the same decisions with the option Master took, so behaviour cloning learns exactly what the net is asked.
import { WL_RULES, cardOf, priceOf, wolCallCost, wolCommanderInst, wolPassive } from '../../dcLogic'
import type { DcAnswer, DcPrompt, DcState } from '../../../types/dc'
import { botSetOf } from '../bots/drive'
import { randomAnswer, randomMove } from '../bots/random'
import type { Rng } from '../bots/rng'
import type { Bot, Move, View } from '../bots/types'
import { viewOf } from '../bots/view'
import { wolAmHealth, wolAmMax } from '../wolPassives'
import { wlbOn } from '../wolPatch'
import { wlbCallCost, wlbCommanderIds, wlbConstructs, wlbWill } from '../wolb'
import { wlbUnlockBest } from '../bots/wlb'
import { cardSpaceFor, decision, moveOpt, optionOpt, optKey, pickOpt, stopOpt, type Ask, type Decision, type Opt, type Public } from './encode'
import { softmax, type Net } from './net'

/** Who chose a recorded decision: 0 the net, sampling its own odds; 1 a practice forcer; 2 look-ahead. The trainer
 *  learns from each differently (ml/wolml/ppo.py). */
export type Src = 0 | 1 | 2

/** One decision as recorded. `logp`: the acting net's log odds of `chosen` (its bias included), at temperature 1 for a
 *  forced one. `src` absent: 0. `bias`: what was added to each option's score, absent when nothing was. */
export interface Step { pid: string; d: Decision; chosen: number; logp: number; src?: Src; bias?: Float64Array }

/** Makes some turn moves in the net's place (a practice game). */
export interface Forcer {
  /** what its moves are recorded as */
  src: 1 | 2
  /** the index in `items` of the move to make, or null: the net's own choice. `scores`: the net's score of each item.
   *  Called only with a real choice (two items or more). */
  move?(st: DcState, pid: string, items: readonly Item<Move>[], rng: Rng, scores: ArrayLike<number>): number | null
}

export interface NetBotOptions {
  name?: string
  /** play from the odds (true) or the best option */
  sample?: boolean
  /** the odds' temperature when sampling (default 1) */
  temperature?: number
  /** every decision the net made, as it made it */
  record?: (s: Step) => void
  /** the last `n` recorded decisions weren't what was played after all (an answer given up on): forget them */
  unrecord?: (n: number) => void
  /** the room as the net is shown it for a turn move (rules.ts, held junk); the room itself by default */
  see?: Sight
  /** a nudge added to each option's score before sampling or picking (styles.ts); null: none for this decision */
  bias?: (d: Decision) => Float64Array | null
  /** turn moves made in the net's place */
  forcer?: Forcer
}

export type Sight = (st: DcState, pid: string) => DcState

/** The seat's View, of the set the room plays (War of Light, or the base set). */
export const seatView = (st: DcState, pid: string): View => viewOf(st, pid, botSetOf(st))

/** The public facts the encoder reads beside the seat's View, for the seat `pid`: nothing a player couldn't see. Off War
 *  of Light, its own facts are left at zero and the heroes turned face down are listed. */
export function publicOf(st: DcState, pid: string): Public {
  if (!st.wol) return basePublicOf(st)
  const t = st.turn
  // equal turns: the seats that still play after this turn, up to the one before whoever went first
  const n = st.seatOrder.length
  const at = (id: string) => st.seatOrder.indexOf(id)
  const seatsLeft = t && st.wlFirst && at(st.wlFirst) >= 0 ? (at(st.wlFirst) - at(t.pid) - 1 + n) % n : 0
  const mine = t ? (at(pid) - at(t.pid) + n) % n : 0
  return {
    players: st.seatOrder.length, turnCount: st.turnCount ?? 0, turnPid: t?.pid ?? null,
    made: t ? t.power + (t.spent ?? 0) : 0, played: t?.played ?? [], svPrice: priceOf(st, { from: 'superVillain' }),
    discarded: t?.mem?.discHand ?? 0, pilePlays: t?.mem?.pilePlay ?? 0,
    // how near Krona's strike is, on the scale the champions learned it on (it struck at 12 then)
    clock: (st.wlClock ?? 0) * (12 / WL_RULES.kronaClock), locked: !!t?.wlLocked, dark: st.wlDark ?? [], redirect: t?.wlRedirect ?? null,
    fed: st.wlFed ?? 0, hoard: st.wlHoard?.length ?? 0, // the health left as a share of 30, the full health the nets learned on (it is 11 a player now, decision 529)
    amHealth: wolPassive(st) === 'antiMonitor' ? (wolAmHealth(st) * 30) / wolAmMax(st) : 0,
    evolve: st.wlEvolve ?? {},
    seats: Object.fromEntries(st.seatOrder.map(id => {
      const p = st.players[id]
      return [id, { damage: st.wlDamage?.[id] ?? 0, lastPower: st.wlLastPower?.[id] ?? 0, bank: p.wlBank ?? 0, tax: p.cmdTax ?? 0, beaten: p.wlBeat ?? 0 }]
    })),
    commander: wolCommanderInst(st, pid) || null, callCost: wolCallCost(st, pid),
    final: !!st.wlFinal, moreTurn: !!st.wlFinal && mine >= 1 && mine <= seatsLeft, seatsLeft,
    ...(wlbOn(st) ? wlbPublic(st, pid) : {}),
  }
}

/** War of Light Balanced's public facts: each seat's Will, held Madness, Constructs, best unlock and Recall; and what
 *  each commander costs pid to call. */
function wlbPublic(st: DcState, pid: string): Pick<Public, 'wlb' | 'callCosts'> {
  return {
    wlb: Object.fromEntries(st.seatOrder.map(id => {
      const p = st.players[id]
      return [id, { will: wlbWill(st, id), mad: p.wlbMad?.length ?? 0, constructs: wlbConstructs(st, id).length, unlock: wlbUnlockBest(st, id), recalled: (p.wlbRecalled ?? 0) > 0 }]
    })),
    callCosts: Object.fromEntries(wlbCommanderIds().map(id => [id, wlbCallCost(st, pid, id)])),
  }
}

/** The base set's public facts: the turn's, the Super-Villain's price and the face-down heroes; War of Light's at zero. */
function basePublicOf(st: DcState): Public {
  const t = st.turn
  return {
    players: st.seatOrder.length, turnCount: st.turnCount ?? 0, turnPid: t?.pid ?? null,
    made: t ? t.power + (t.spent ?? 0) : 0, played: t?.played ?? [], svPrice: priceOf(st, { from: 'superVillain' }),
    discarded: 0, pilePlays: 0, clock: 0, locked: false, dark: [], redirect: null, fed: 0, hoard: 0, amHealth: 0, evolve: {}, seats: {},
    commander: null, callCost: null, final: false, moreTurn: false, seatsLeft: 0,
    down: st.seatOrder.filter(id => st.players[id].heroDown),
  }
}

export interface Item<T> { opt: Opt; it: T }
/** A forcer's say in one decision, handed to the chooser: `pick` hears the options' scores. */
export interface Forced { src: 1 | 2; pick: (scores: ArrayLike<number>) => number | null }

/** Picks one of `items` (at least two, lookalikes already merged) for the decision `mk()` builds (built only if wanted).
 *  `forced` is netChooser's to heed; the teacher is never given one. */
export type Chooser = <T>(pid: string, ask: Ask, mk: () => Decision, items: Item<T>[], rng: Rng, forced?: Forced) => number

/** Options with lookalikes merged (two copies of a card in hand are one option): the first of each. */
export function uniqItems<T>(items: Item<T>[]): Item<T>[] {
  const seen = new Set<string>()
  const out: Item<T>[] = []
  for (const x of items) { const k = optKey(x.opt); if (!seen.has(k)) { seen.add(k); out.push(x) } }
  return out
}

/** A turn move's options, as the net sees them. */
export function moveItems(st: DcState, pid: string, legal: readonly Move[], v = seatView(st, pid), pub = publicOf(st, pid)): Item<Move>[] {
  return uniqItems(legal.map(m => ({ opt: moveOpt(m, v, pub, m.kind === 'buy' ? priceOf(st, m.buy) : null), it: m })))
}

/** One decision of a prompt's answer: an option's id, or the next card to pick (null: stop here). */
export type AnswerItem = { option: string } | { card: string | null }

/** How many cards a prompt can take, and whether `n` of them is an allowed answer. */
export const pickLimits = (pr: DcPrompt) => ({
  ok: (n: number) => (pr.counts ? pr.counts.includes(n) : n >= pr.min && n <= pr.max),
  max: pr.counts ? Math.max(...pr.counts) : pr.max,
})

/** The choices open after `picked`: the options, or the cards that may still be added, and STOP once the count allows.
 *  Empty when nothing more can be picked. */
export function answerStep(pr: DcPrompt, picked: readonly string[], v: View, pub: Public): Item<AnswerItem>[] {
  if (pr.kind === 'option') { const space = cardSpaceFor(v.set); return (pr.options ?? []).map(x => ({ opt: optionOpt(x.id, space), it: { option: x.id } })) }
  const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
  const { ok, max } = pickLimits(pr)
  const left = pr.cards.filter(c => !picked.includes(c) && !(pr.distinct && picked.some(p => key(p) === key(c))))
  if (picked.length >= max || !left.length) return []
  const items: Item<AnswerItem>[] = left.map(c => ({ opt: pickOpt(c, v, pub), it: { card: c } }))
  if (ok(picked.length)) items.push({ opt: stopOpt(), it: { card: null } })
  return items
}

/** Answer a prompt one decision at a time with `choose` (the ask says what has been picked so far). When the picks
 *  can't reach an allowed count, a random answer is made instead and `gaveUp` hears how many decisions that voids. */
export function walkAnswer(st: DcState, pid: string, pr: DcPrompt, rng: Rng, choose: Chooser, gaveUp?: (asked: number) => void): DcAnswer {
  const v = seatView(st, pid)
  const pub = publicOf(st, pid)
  let asked = 0
  const pick = <T,>(ask: Ask, items: Item<T>[]): T => {
    const u = uniqItems(items)
    if (u.length === 1) return u[0].it
    asked += 1
    return u[choose(pid, ask, () => decision(v, pub, ask, u.map(x => x.opt)), u, rng)].it
  }
  // a chooser is handed the plain choice: an option's id, a card, or null to stop (the teacher compares these)
  const plain = (items: Item<AnswerItem>[]): Item<string | null>[] => items.map(x => ({ opt: x.opt, it: 'option' in x.it ? x.it.option : x.it.card }))
  if (pr.kind === 'option') {
    const items = plain(answerStep(pr, [], v, pub))
    if (!items.length) return { cards: [], none: true }
    return { cards: [], option: pick({ kind: 'answer', prompt: pr, picked: [] }, items)! }
  }
  const picked: string[] = []
  for (;;) {
    const items = plain(answerStep(pr, picked, v, pub))
    if (!items.length) break
    const c = pick({ kind: 'answer', prompt: pr, picked: [...picked] }, items)
    if (c === null) break
    picked.push(c)
  }
  if (!pickLimits(pr).ok(picked.length) && pr.counts) { if (asked) gaveUp?.(asked); return randomAnswer(pr, rng) }
  return picked.length ? { cards: picked } : { cards: [], none: true }
}

/** The net's pick: the best option, or one drawn from its odds. */
export function netChooser(net: Net, o: NetBotOptions = {}): Chooser {
  const temp = o.temperature ?? 1
  return (pid, _ask, mk, _items, rng, forced) => {
    const d = mk()
    const bias = o.bias?.(d) ?? null
    const own = net.logits(d)
    const logits = bias ? own.map((x, i) => x + bias[i]) : own
    const nudged = bias ? { bias } : {}
    const taken = forced ? forced.pick(logits) : null
    if (forced && taken !== null) {
      if (!(taken >= 0 && taken < logits.length)) throw new Error(`ml: forced option ${taken} of ${logits.length}`)
      // its odds as the net had them (temperature 1), however the net would have sampled
      o.record?.({ pid, d, chosen: taken, logp: Math.log(Math.max(softmax(logits)[taken], 1e-12)), src: forced.src, ...nudged })
      return taken
    }
    let chosen = 0
    let logp = 0
    if (o.sample) {
      const p = softmax(temp === 1 ? logits : logits.map(x => x / temp))
      let r = rng()
      chosen = p.length - 1
      for (let i = 0; i < p.length; i++) { r -= p[i]; if (r < 0) { chosen = i; break } }
      logp = Math.log(Math.max(p[chosen], 1e-12))
    } else {
      for (let i = 1; i < logits.length; i++) if (logits[i] > logits[chosen]) chosen = i
      logp = Math.log(Math.max(softmax(logits)[chosen], 1e-12))
    }
    o.record?.({ pid, d, chosen, logp, ...nudged })
    return chosen
  }
}

/** A Bot that makes every decision with `choose`. */
export function walker(name: string, choose: Chooser, gaveUp?: (asked: number) => void, see?: Sight, forcer?: Forcer): Bot {
  return {
    name,
    plan(st: DcState, pid: string, legal: readonly Move[], rng: Rng): Move | null {
      if (legal.length === 1) return legal[0]
      const shown = see ? see(st, pid) : st
      const v = seatView(shown, pid)
      const pub = publicOf(shown, pid)
      const items = moveItems(shown, pid, legal, v, pub)
      if (items.length === 1) return items[0].it
      const ask: Ask = { kind: 'move' }
      // the forcer sees the room as it is, and chooses among the moves the net is offered
      const forced: Forced | undefined = forcer?.move ? { src: forcer.src, pick: scores => forcer.move!(st, pid, items, rng, scores) } : undefined
      return items[choose(pid, ask, () => decision(v, pub, ask, items.map(x => x.opt)), items, rng, forced)].it
    },
    answerAt: (st, pid, pr, rng) => walkAnswer(st, pid, pr, rng, choose, gaveUp),
    // only if a caller has no room state (never in the simulator)
    move: (view: View, moves, rng) => randomMove(view, moves, rng),
    answer: (_view, pr, rng) => randomAnswer(pr, rng),
  }
}

export function netBot(net: Net, o: NetBotOptions = {}): Bot {
  return walker(o.name ?? 'net', netChooser(net, o), o.unrecord, o.see, o.forcer)
}
