// War of Light ML bot (docs/ml.md): the net as a Bot. Turn moves go through `plan` (it needs the public prices), and
// answers through `answerAt`; both read the seat's View and public facts only. A prompt that asks for cards is answered
// one pick at a time ("this card", or STOP once the count allows it), so every decision is the same shape.
// `sample` plays from the net's odds (training), else its best option, ties to the first (the lab and the app).
//
// `walker` is the shape of every decision, whoever makes it: the net (netBot), or the Master teacher (teacher.ts), which
// labels the same decisions with the option Master took, so behaviour cloning learns exactly what the net is asked.
import { cardOf, priceOf } from '../../dcLogic'
import type { DcAnswer, DcPrompt, DcState } from '../../../types/dc'
import { randomAnswer, randomMove } from '../bots/random'
import type { Rng } from '../bots/rng'
import type { Bot, Move, View } from '../bots/types'
import { viewOf } from '../bots/view'
import { decision, moveOpt, optionOpt, optKey, pickOpt, stopOpt, type Ask, type Decision, type Opt, type Public } from './encode'
import { softmax, type Net } from './net'

export interface Step { pid: string; d: Decision; chosen: number; logp: number }

export interface NetBotOptions {
  name?: string
  /** play from the odds (true) or the best option */
  sample?: boolean
  /** the odds' temperature when sampling (default 1) */
  temperature?: number
  /** every decision the net made, as it made it */
  record?: (s: Step) => void
}

export const publicOf = (st: DcState): Public => ({ players: st.seatOrder.length, turnCount: st.turnCount ?? 0 })

export interface Item<T> { opt: Opt; it: T }
/** Picks one of `items` (at least two, lookalikes already merged) for the decision `mk()` builds (built only if wanted). */
export type Chooser = <T>(pid: string, ask: Ask, mk: () => Decision, items: Item<T>[], rng: Rng) => number

/** Options with lookalikes merged (two copies of a card in hand are one option): the first of each. */
export function uniqItems<T>(items: Item<T>[]): Item<T>[] {
  const seen = new Set<string>()
  const out: Item<T>[] = []
  for (const x of items) { const k = optKey(x.opt); if (!seen.has(k)) { seen.add(k); out.push(x) } }
  return out
}

/** A turn move's options, as the net sees them. */
export function moveItems(st: DcState, pid: string, legal: readonly Move[], v = viewOf(st, pid, 'wol')): Item<Move>[] {
  return uniqItems(legal.map(m => ({ opt: moveOpt(m, v, m.kind === 'buy' ? priceOf(st, m.buy) : null), it: m })))
}

/** Answer a prompt one decision at a time with `choose` (the ask says what has been picked so far). */
export function walkAnswer(st: DcState, pid: string, pr: DcPrompt, rng: Rng, choose: Chooser): DcAnswer {
  const v = viewOf(st, pid, 'wol')
  const pub = publicOf(st)
  const pick = <T,>(ask: Ask, items: Item<T>[]): T => {
    const u = uniqItems(items)
    if (u.length === 1) return u[0].it
    return u[choose(pid, ask, () => decision(v, pub, ask, u.map(x => x.opt)), u, rng)].it
  }
  if (pr.kind === 'option') {
    const opts = pr.options ?? []
    if (!opts.length) return { cards: [], none: true }
    return { cards: [], option: pick({ kind: 'answer', prompt: pr, picked: [] }, opts.map(x => ({ opt: optionOpt(x.id), it: x.id }))) }
  }
  const picked: string[] = []
  const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
  const counts = pr.counts
  const okCount = (n: number) => (counts ? counts.includes(n) : n >= pr.min && n <= pr.max)
  const maxCount = counts ? Math.max(...counts) : pr.max
  for (;;) {
    const left = pr.cards.filter(c => !picked.includes(c) && !(pr.distinct && picked.some(p => key(p) === key(c))))
    if (picked.length >= maxCount || !left.length) break
    const items: Item<string | null>[] = left.map(c => ({ opt: pickOpt(c), it: c }))
    if (okCount(picked.length)) items.push({ opt: stopOpt(), it: null })
    const c = pick({ kind: 'answer', prompt: pr, picked: [...picked] }, items)
    if (c === null) break
    picked.push(c)
  }
  if (!okCount(picked.length) && counts) return randomAnswer(pr, rng)
  return picked.length ? { cards: picked } : { cards: [], none: true }
}

/** The net's pick: the best option, or one drawn from its odds. */
export function netChooser(net: Net, o: NetBotOptions = {}): Chooser {
  const temp = o.temperature ?? 1
  return (pid, _ask, mk, _items, rng) => {
    const d = mk()
    const logits = net.logits(d)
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
    o.record?.({ pid, d, chosen, logp })
    return chosen
  }
}

/** A Bot that makes every decision with `choose`. */
export function walker(name: string, choose: Chooser): Bot {
  return {
    name,
    plan(st: DcState, pid: string, legal: readonly Move[], rng: Rng): Move | null {
      if (legal.length === 1) return legal[0]
      const v = viewOf(st, pid, 'wol')
      const items = moveItems(st, pid, legal, v)
      if (items.length === 1) return items[0].it
      const ask: Ask = { kind: 'move' }
      return items[choose(pid, ask, () => decision(v, publicOf(st), ask, items.map(x => x.opt)), items, rng)].it
    },
    answerAt: (st, pid, pr, rng) => walkAnswer(st, pid, pr, rng, choose),
    // only if a caller has no room state (never in the simulator)
    move: (view: View, moves, rng) => randomMove(view, moves, rng),
    answer: (_view, pr, rng) => randomAnswer(pr, rng),
  }
}

export function netBot(net: Net, o: NetBotOptions = {}): Bot {
  return walker(o.name ?? 'net', netChooser(net, o))
}
