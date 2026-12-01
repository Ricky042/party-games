// War of Light "az" (docs/az.md): the worlds the search plays in. guessWorld (ml/search.ts) deals again every card the
// seat can't know, but a room's prompts and answers name cards too: an Attack asks every target holding a Defense at
// once, with those Defenses listed. Here the other seats' prompts name the world's own cards instead, and what they have
// answered is taken back, so each of them decides again from the hand the world dealt (but an answer the seat asked
// for and was shown stays, its card where it was). Lists of cards a step is carrying (a foe's surveil holds the top of
// its deck in `top` and `rest`) and the queues' lists are renamed the same way.
import type { DcAnswer, DcCont, DcPending, DcPrompt, DcState } from '../../../types/dc'
import { wlCardOrNull } from '../../../data/dcWolCards'
import { baseId, cardOf, rulesOf } from '../core'
import { guessWorld } from '../ml/search'
import { trimLog } from '../trimLog'

/** World number `d` of the room as `pid` could see it, its log cut to the turn (trimLog.ts: cheaper to copy). */
export const worldFor = (st: DcState, pid: string, d: number): DcState => trimLog(hidePrompts(st, guessWorld(st, pid, d), pid))

/** The cards a prompt to `id` lists when its rule lists only part of `id`'s hand, rebuilt by that rule from `st`'s own
 *  hand; null for any other prompt (it lists a whole hidden pile, the top of a deck, or public cards, and those are
 *  renamed by place). These are every such prompt War of Light asks of a seat whose hand another seat can't see:
 *  - a foe's `destroyHighest` (Krona's First Appearance: the cards of the highest cost in the hand), wol.ts runFoe;
 *  - an Ongoing ability paid by discarding a card of one type (`use` with `cost: { k: 'discard', type }`), wol.ts.
 *  Blackest Night's Mount Justice, Iceberg Lounge and Nekron do the same but are not War of Light cards. */
export function ruledCards(st: DcState, id: string, cont: DcCont): string[] | null {
  const hand = st.players[id]?.hand ?? []
  const d = cont.data ?? {}
  if (cont.card !== '_wl') return null
  if (cont.step === 'foe' && d.sub === 'highest') {
    if (!hand.length) return []
    const most = Math.max(...hand.map(c => cardOf(c).cost))
    return hand.filter(c => cardOf(c).cost === most)
  }
  if (cont.step === 'use' && d.cost === 'discard' && typeof d.src === 'string') {
    const cost = wlCardOrNull(baseId(d.src))?.wl?.use?.cost
    const type = cost?.k === 'discard' ? cost.type : undefined
    return type ? hand.filter(c => cardOf(c).type === type) : null
  }
  return null
}

/** A prompt to another seat with its cards listed afresh (`cards`), its limits cut to fit, as the engine would ask it. */
function refit(pr: DcPrompt, cards: string[]): DcPrompt {
  const max = Math.min(pr.kind === 'defend' ? 1 : pr.max, cards.length)
  return { ...pr, cards, max, min: Math.min(pr.min, max), ...(pr.counts ? { counts: pr.counts.filter(n => n <= max) } : {}) }
}

/** The answers `pid` was shown: those of a pending it asked (its `cont.by`) and isn't asked in, which the app lays out
 *  for it as they come (DcGameScreen's answer band: the card each foe blocked with, discarded, put on top). */
export function shownAnswers(st: DcState, pid: string): { q: 'main' | 'bg'; id: string; card: string }[] {
  const out: { q: 'main' | 'bg'; id: string; card: string }[] = []
  for (const [k, q] of [['main', st.pending], ['bg', st.bg?.pending]] as const) {
    if (!q || q.cont.by !== pid || q.prompts[pid]) continue
    for (const [id, a] of Object.entries(q.answers)) if (id !== pid && q.prompts[id] && a.cards?.[0]) out.push({ q: k, id, card: a.cards[0] })
  }
  return out
}

/** `world` with nothing of `real`'s hidden cards left in the other seats' prompts and answers, or in the card lists of
 *  a step's data and the queues. A card hidden in a foe's hand or deck becomes the world's card at the same place there
 *  (the top of a deck stays the top), and a prompt whose rule lists part of a hand lists the world's (ruledCards). A
 *  single card a step names (its `src`, the card acting) keeps its name: that one is public. The cards of `pid`'s own
 *  prompts stay as they are: it was shown them; so do the answers it was shown, their cards put back where they were. */
export function hidePrompts(real: DcState, world: DcState, pid: string): DcState {
  const shown = new Set<string>()
  for (const q of [real.pending, real.bg?.pending]) for (const c of q?.prompts[pid] ? [...q.prompts[pid].cards, ...(q.prompts[pid].show ?? [])] : []) shown.add(c)
  // an answer's card the asker saw: where it was in the real hand (or deck), it is in the world's too
  const kept = shownAnswers(real, pid)
  let players = world.players
  for (const { id, card } of kept) {
    shown.add(card)
    const was = real.players[id], now = players[id]
    if (!was || !now) continue
    const pile = was.hand.includes(card) ? 'hand' : was.deck.includes(card) ? 'deck' : null
    if (!pile) continue
    const j = was[pile].indexOf(card)
    const hand = [...now.hand], deck = [...now.deck]
    const into = pile === 'hand' ? hand : deck
    const fromPile = hand.includes(card) ? hand : deck.includes(card) ? deck : null
    if (!fromPile || j >= into.length) continue
    const i = fromPile.indexOf(card)
    fromPile[i] = into[j]
    into[j] = card
    players = { ...players, [id]: { ...now, hand, deck } }
  }
  const to = new Map<string, string>()
  for (const id of real.seatOrder) {
    const was = real.players[id], now = players[id]
    if (id === pid || !was || !now) continue
    was.hand.forEach((c, j) => { if (now.hand[j] !== undefined && !shown.has(c)) to.set(c, now.hand[j]) })
    was.deck.forEach((c, j) => { if (now.deck[j] !== undefined && !shown.has(c)) to.set(c, now.deck[j]) })
  }
  const w: DcState = players === world.players ? world : { ...world, players }
  // the lists of cards in `v`, renamed (the same object when nothing changes)
  const lists = <T,>(v: T): T => {
    if (Array.isArray(v)) {
      let changed = false
      const out = v.map(x => { const y = typeof x === 'string' ? to.get(x) ?? x : lists(x); if (y !== x) changed = true; return y })
      return (changed ? out : v) as T
    }
    if (v && typeof v === 'object') {
      let out: Record<string, unknown> | null = null
      for (const [k, x] of Object.entries(v)) { const y = lists(x); if (y !== x) (out ??= { ...(v as Record<string, unknown>) })[k] = y }
      return (out ?? v) as T
    }
    return v
  }
  const hide = (q: DcPending): DcPending => {
    const prompts = { ...q.prompts }
    const answers: Record<string, DcAnswer> = { ...q.answers }
    const asked = q.cont.by === pid && !q.prompts[pid]
    for (const id of new Set([...Object.keys(prompts), ...Object.keys(answers)])) {
      if (id === pid || !real.players[id] || !w.players[id]) continue
      const pr = prompts[id]
      // an answer nobody had to be asked for
      if (!pr) { answers[id] = { ...answers[id], cards: lists(answers[id].cards ?? []) }; continue }
      // an answer to `pid` that it was shown stays (only its first card was shown: the rest are renamed by place)
      const keep = asked && answers[id]?.cards?.[0] ? answers[id] : null
      if (keep) answers[id] = { ...keep, cards: lists(keep.cards) }
      else delete answers[id]
      // a world may deal an attacked seat no Defense: it can only take the hit
      const ruled = pr.kind === 'defend' ? null : ruledCards(w, id, q.cont)
      let cards = pr.kind === 'defend' ? rulesOf(w).defenses(w, id) : ruled ?? lists(pr.cards)
      // the card it answered with stays on offer, even where the world's hand would rule it out
      const c = keep?.cards[0]
      if (c && !cards.includes(c)) cards = [...cards, c]
      prompts[id] = refit(pr, cards)
    }
    return { ...q, prompts, answers, cont: lists(q.cont) }
  }
  return {
    ...w,
    ...(w.pending ? { pending: hide(w.pending) } : {}),
    ...(w.bg ? { bg: { ...w.bg, queue: lists(w.bg.queue), ...(w.bg.pending ? { pending: hide(w.bg.pending) } : {}) } } : {}),
    queue: lists(w.queue),
  }
}
