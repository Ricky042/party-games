// War of Light self-play framework "az" (docs/az.md): what the search and the walker need from a network, so the same
// search runs on the old v4 net now (the app's champion E0) and on net v5 later. A brain reads one decision from the
// seat's own sight (its View and the public facts, never the room itself), merges the options it can't tell apart, and
// scores them; its value is each seat's win share, the seat itself first. Sim and training only: the app never loads az.
import { priceOf } from '../../dcLogic'
import type { DcState } from '../../../types/dc'
import type { Move } from '../bots/types'
import { viewOf } from '../bots/view'
import { decision, moveOpt, optKey, optionOpt, pickOpt, stopOpt, type Ask, type Decision } from '../ml/encode'
import type { Net } from '../ml/net'
import { publicOf, type AnswerItem } from '../ml/netBot'

/** One raw choice: a turn move, or one step of a prompt's answer (an option, a card, or stop). */
export type Choice = Move | AnswerItem

export interface Read<E> {
  /** the choices kept, as indices into the choices read: lookalikes merged, the first of each kept */
  keep: number[]
  enc: E
}

export interface Brain<E = unknown> {
  readonly name: string
  /** `pid`'s decision in `st` (read from its own sight only) over `choices` */
  read(st: DcState, pid: string, ask: Ask, choices: readonly Choice[]): Read<E>
  /** one logit per kept choice */
  logits(enc: E): Float64Array
  /** each seat's win share, `pid` first then clockwise */
  value(enc: E, players: number): Float64Array
}

const isMove = (c: Choice): c is Move => 'kind' in c

/** The v4 net (src/utils/dc/ml/net.ts, the app's champion E0 and the ppo runs) as a brain. */
export function netBrain(net: Net, name = 'v4'): Brain<Decision> {
  return {
    name,
    read(st, pid, ask, choices) {
      const v = viewOf(st, pid, 'wol')
      const pub = publicOf(st, pid)
      const opts = choices.map(c => {
        if (isMove(c)) return moveOpt(c, v, pub, c.kind === 'buy' ? priceOf(st, c.buy) : null)
        if ('option' in c) return optionOpt(c.option)
        return c.card === null ? stopOpt() : pickOpt(c.card, v, pub)
      })
      const seen = new Set<string>()
      const keep: number[] = []
      opts.forEach((o, i) => { const k = optKey(o); if (!seen.has(k)) { seen.add(k); keep.push(i) } })
      return { keep, enc: decision(v, pub, ask, keep.map(i => opts[i])) }
    },
    logits: d => net.logits(d),
    value: (d, players) => net.value(net.context(d), players),
  }
}
