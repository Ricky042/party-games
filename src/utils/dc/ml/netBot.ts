// War of Light ML bot (docs/ml.md): the net as a Bot. Turn moves go through `plan` (it needs the public prices), and
// answers through `answerAt`; both read the seat's View and public facts only. A prompt that asks for cards is answered
// one pick at a time ("this card", or STOP once the count allows it), so every decision is the same shape.
// `sample` plays from the net's odds (training), else its best option, ties to the first (the lab and the app).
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

const publicOf = (st: DcState): Public => ({ players: st.seatOrder.length, turnCount: st.turnCount ?? 0 })

export function netBot(net: Net, o: NetBotOptions = {}): Bot {
  const temp = o.temperature ?? 1

  /** Pick from options already deduplicated (at least two). */
  function choose(pid: string, v: View, pub: Public, ask: Ask, options: Opt[], rng: Rng): number {
    const d = decision(v, pub, ask, options)
    const logits = net.logits(d)
    let chosen = 0
    let logp = 0
    if (o.sample) {
      const scaled = temp === 1 ? logits : logits.map(x => x / temp)
      const p = softmax(scaled)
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

  /** Options and what each stands for, with lookalikes merged; a lone option needs no net. */
  function pickFrom<T>(pid: string, v: View, pub: Public, ask: Ask, items: { opt: Opt; it: T }[], rng: Rng): T {
    const seen = new Map<string, number>()
    const uniq: { opt: Opt; it: T }[] = []
    for (const x of items) { const k = optKey(x.opt); if (!seen.has(k)) { seen.set(k, uniq.length); uniq.push(x) } }
    if (uniq.length === 1) return uniq[0].it
    return uniq[choose(pid, v, pub, ask, uniq.map(x => x.opt), rng)].it
  }

  function answerOf(st: DcState, pid: string, pr: DcPrompt, rng: Rng): DcAnswer {
    const v = viewOf(st, pid, 'wol')
    const pub = publicOf(st)
    if (pr.kind === 'option') {
      const opts = pr.options ?? []
      if (!opts.length) return { cards: [], none: true }
      const id = pickFrom(pid, v, pub, { kind: 'answer', prompt: pr, picked: [] }, opts.map(x => ({ opt: optionOpt(x.id), it: x.id })), rng)
      return { cards: [], option: id }
    }
    const picked: string[] = []
    const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
    const counts = pr.counts
    const okCount = (n: number) => (counts ? counts.includes(n) : n >= pr.min && n <= pr.max)
    const maxCount = counts ? Math.max(...counts) : pr.max
    for (;;) {
      const left = pr.cards.filter(c => !picked.includes(c) && !(pr.distinct && picked.some(p => key(p) === key(c))))
      if (picked.length >= maxCount || !left.length) break
      const items: { opt: Opt; it: string | null }[] = left.map(c => ({ opt: pickOpt(c), it: c }))
      if (okCount(picked.length)) items.push({ opt: stopOpt(), it: null })
      const c = pickFrom(pid, v, pub, { kind: 'answer', prompt: pr, picked }, items, rng)
      if (c === null) break
      picked.push(c)
    }
    if (!okCount(picked.length) && counts) return randomAnswer(pr, rng)
    return picked.length ? { cards: picked } : { cards: [], none: true }
  }

  return {
    name: o.name ?? 'net',
    plan(st: DcState, pid: string, legal: readonly Move[], rng: Rng): Move | null {
      if (legal.length === 1) return legal[0]
      const v = viewOf(st, pid, 'wol')
      const items = legal.map(m => ({ opt: moveOpt(m, v, m.kind === 'buy' ? priceOf(st, m.buy) : null), it: m }))
      return pickFrom(pid, v, publicOf(st), { kind: 'move' }, items, rng)
    },
    answerAt: (st, pid, pr, rng) => answerOf(st, pid, pr, rng),
    // only if a caller has no room state (never in the simulator)
    move: (view, moves, rng) => randomMove(view, moves, rng),
    answer: (_view, pr, rng) => randomAnswer(pr, rng),
  }
}
