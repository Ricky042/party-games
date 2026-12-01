// War of Light "az" (docs/az.md): the shape of every decision, as netBot.ts's walker makes it (copied, not shared: the
// v4 files stay frozen), but handing the chooser the whole point (the room, the seat, what is asked, the choices) so a
// search can work on the current decision, a part-made answer included. A prompt that asks for cards is answered one
// pick at a time ("this card", or STOP once the count allows); a chooser sees the picks so far in the ask.
import { canAct, cardOf, defaultAnswer, promptOf, settleDc, waitingOn } from '../../dcLogic'
import type { DcAnswer, DcPrompt, DcState } from '../../../types/dc'
import { applyMove, legalMoves } from '../bots/moves'
import { randomAnswer, randomMove } from '../bots/random'
import type { Rng } from '../bots/rng'
import type { Bot, Move, View } from '../bots/types'
import type { Ask } from '../ml/encode'
import { pickLimits, type AnswerItem } from '../ml/netBot'
import type { Brain, Choice } from './brain'

/** One decision: `choices` are raw (a brain merges lookalikes); `ask` carries a part-made answer's picks. */
export interface Point { st: DcState; pid: string; ask: Ask; choices: readonly Choice[] }

/** The index in `pt.choices` of the choice made. */
export type Chooser = (pt: Point, rng: Rng) => number

/** The choices for the next step of an answer to `pr` after `picked`: the options, or the cards that may still be
 *  added and STOP once the count allows. Empty when nothing more can be picked. (netBot.ts answerStep, unencoded.) */
export function answerChoices(pr: DcPrompt, picked: readonly string[]): AnswerItem[] {
  if (pr.kind === 'option') return (pr.options ?? []).map(x => ({ option: x.id }))
  const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
  const { ok, max } = pickLimits(pr)
  const left = pr.cards.filter(c => !picked.includes(c) && !(pr.distinct && picked.some(p => key(p) === key(c))))
  if (picked.length >= max || !left.length) return []
  const items: AnswerItem[] = left.map(c => ({ card: c }))
  if (ok(picked.length)) items.push({ card: null })
  return items
}

/** The answer made of `picked` (and an option, for an option prompt), or null when its count isn't allowed. */
export function answerOf(pr: DcPrompt, picked: readonly string[], option?: string): DcAnswer | null {
  if (pr.kind === 'option') return option === undefined ? { cards: [], none: true } : { cards: [], option }
  if (!pickLimits(pr).ok(picked.length) && pr.counts) return null
  return picked.length ? { cards: [...picked] } : { cards: [], none: true }
}

/** Carry an answer on from `picked` with `choose` to its end. Null: no allowed count reachable (netBot's give-up). */
export function finishAnswer(st: DcState, pid: string, pr: DcPrompt, picked: string[], rng: Rng, choose: Chooser, first?: AnswerItem): { answer: DcAnswer | null; asked: number } {
  let asked = 0
  const step = (items: AnswerItem[]): AnswerItem => {
    if (items.length === 1) return items[0]
    asked += 1
    return items[choose({ st, pid, ask: { kind: 'answer', prompt: pr, picked: [...picked] }, choices: items }, rng)]
  }
  if (pr.kind === 'option') {
    const items = answerChoices(pr, [])
    if (!items.length) return { answer: { cards: [], none: true }, asked }
    const it = first ?? step(items)
    return { answer: answerOf(pr, [], 'option' in it ? it.option : undefined), asked }
  }
  let next = first
  for (;;) {
    let it = next
    next = undefined
    if (!it) {
      const items = answerChoices(pr, picked)
      if (!items.length) break
      it = step(items)
    }
    if (!('card' in it) || it.card === null) break
    picked.push(it.card)
  }
  return { answer: answerOf(pr, picked), asked }
}

/** A Bot that makes every decision with `choose`. `gaveUp`: an answer whose picks can't reach an allowed count (a
 *  random answer is made instead), with how many decisions that voids. */
export function azWalker(name: string, choose: Chooser, gaveUp?: (asked: number) => void): Bot {
  return {
    name,
    plan(st: DcState, pid: string, legal: readonly Move[], rng: Rng): Move | null {
      if (legal.length === 1) return legal[0]
      return legal[choose({ st, pid, ask: { kind: 'move' }, choices: legal }, rng)] as Move
    },
    answerAt(st, pid, pr, rng) {
      const { answer, asked } = finishAnswer(st, pid, pr, [], rng, choose)
      if (answer) return answer
      if (asked) gaveUp?.(asked)
      return randomAnswer(pr, rng)
    },
    // only if a caller has no room state (never in the simulator)
    move: (view: View, moves, rng) => randomMove(view, moves, rng),
    answer: (_view, pr, rng) => randomAnswer(pr, rng),
  }
}

/** The brain's best kept choice (ties to the first), as an index into `pt.choices`. Netbot's greedy pick exactly. */
export function greedyChooser(brain: Brain): Chooser {
  return pt => {
    const r = brain.read(pt.st, pt.pid, pt.ask, pt.choices)
    if (r.keep.length === 1) return r.keep[0]
    const l = brain.logits(r.enc)
    let best = 0
    for (let i = 1; i < l.length; i++) if (l[i] > l[best]) best = i
    return r.keep[best]
  }
}

/** What `pid` is asked now, for reading its value: its prompt if one waits on it, else a turn move. */
export function askNow(st: DcState, pid: string): Ask {
  const found = waitingOn(st).includes(pid) ? promptOf(st, pid) : null
  return found ? { kind: 'answer', prompt: found.prompt, picked: [] } : { kind: 'move' }
}

/** One step of the room as runGame takes it (settle, an answer, or the turn's move), every actor choosing with
 *  `choose` from its own sight. Null: the room can't go on (the caller scores it as it stands). `decisions` counts the
 *  choices with two or more options. */
export function stepRoom(st: DcState, rng: Rng, choose: Chooser, answerFirst = 0.5): { st: DcState; decisions: number } | null {
  const waiting = waitingOn(st)
  if (!waiting.length) { const s = settleDc(st); if (s) return { st: s, decisions: 0 } }
  const turnPid = st.turn?.pid
  const legal = turnPid && canAct(st, turnPid) ? legalMoves(st, turnPid) : []
  if (waiting.length && (!legal.length || rng() < answerFirst)) {
    const pid = waiting[0]
    const found = promptOf(st, pid)
    if (!found) return null
    const { answer, asked } = finishAnswer(st, pid, found.prompt, [], rng, choose)
    const next = (answer && applyMove(st, { kind: 'answer', pid, answer })) ?? applyMove(st, { kind: 'answer', pid, answer: defaultAnswer(found.prompt) })
    return next ? { st: next, decisions: asked } : null
  }
  if (!legal.length) return null
  const i = legal.length === 1 ? 0 : choose({ st, pid: turnPid!, ask: { kind: 'move' }, choices: legal }, rng)
  const next = applyMove(st, legal[i] as Move)
  return next ? { st: next, decisions: legal.length > 1 ? 1 : 0 } : null
}

/** `pid`'s win share of a finished room (a tie shares it). */
export const shareOf = (st: DcState, pid: string) => ((st.winners ?? []).includes(pid) ? 1 / st.winners!.length : 0)
