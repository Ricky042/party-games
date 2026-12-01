// War of Light "az" (docs/az.md): the worlds the search plays in. guessWorld (ml/search.ts) deals again every card the
// seat can't know, but a room's prompts and answers name cards too: an Attack asks every target holding a Defense at
// once, with those Defenses listed. Here the other seats' prompts name the world's own cards instead, and what they have
// answered is taken back, so each of them decides again from the hand the world dealt.
import type { DcAnswer, DcPending, DcState } from '../../../types/dc'
import { rulesOf } from '../core'
import { guessWorld } from '../ml/search'
import { trimLog } from '../trimLog'

/** World number `d` of the room as `pid` could see it, its log cut to the turn (trimLog.ts: cheaper to copy). */
export const worldFor = (st: DcState, pid: string, d: number): DcState => trimLog(hidePrompts(st, guessWorld(st, pid, d), pid))

/** `world` with nothing of `real`'s hidden cards left in the other seats' prompts and answers. */
export function hidePrompts(real: DcState, world: DcState, pid: string): DcState {
  const hide = (q: DcPending): DcPending => {
    const prompts = { ...q.prompts }
    const answers: Record<string, DcAnswer> = { ...q.answers }
    for (const id of new Set([...Object.keys(prompts), ...Object.keys(answers)])) {
      const was = real.players[id], now = world.players[id]
      if (id === pid || !was || !now) continue
      // the same number of cards from the same place: public ones as they are, then the world's hand and deck top
      const dealt = (cards: readonly string[]) => {
        const hand = new Set(was.hand), deck = new Set(was.deck)
        return [
          ...cards.filter(c => !hand.has(c) && !deck.has(c)),
          ...now.hand.slice(0, cards.filter(c => hand.has(c)).length),
          ...now.deck.slice(0, cards.filter(c => deck.has(c)).length),
        ]
      }
      const pr = prompts[id]
      // an answer nobody had to be asked for
      if (!pr) { answers[id] = { ...answers[id], cards: dealt(answers[id].cards ?? []) }; continue }
      delete answers[id]
      // a world may deal an attacked seat no Defense: it can only take the hit
      const cards = pr.kind === 'defend' ? rulesOf(world).defenses(world, id) : dealt(pr.cards)
      const max = Math.min(pr.kind === 'defend' ? 1 : pr.max, cards.length)
      prompts[id] = { ...pr, cards, max, min: Math.min(pr.min, max), ...(pr.counts ? { counts: pr.counts.filter(n => n <= max) } : {}) }
    }
    return { ...q, prompts, answers }
  }
  return {
    ...world,
    ...(world.pending ? { pending: hide(world.pending) } : {}),
    ...(world.bg?.pending ? { bg: { ...world.bg, pending: hide(world.bg.pending) } } : {}),
  }
}
