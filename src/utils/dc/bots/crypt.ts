// How much cards destroyed into my Crypt bring my deck closer to the lines that count it (decision 458): Tithe (the Crypt's
// total cost), Delirium (card types in my pile and Crypt) and "N cards in your Crypt". A card's `if` line is worth its
// payoff once met, and a fraction of it on the way there, so the last card to cross the line is worth the most. The
// answers (Dredge, Devour, a destroy cost) add this to what a card is worth keeping. Reads only what the seat can see.
import { wlCommander, type WlCond, type WlOp } from '../../../data/dcWolCards'
import { baseId, cardOf } from '../core'
import { deckOf } from './deck'
import { onWlPatchChange } from '../wolPatch'
import type { View } from './types'

/** What a line's `then` is worth in Power: Power n, a draw a card and a half, the rest 1 each. */
function payoffOf(ops: readonly WlOp[]): number {
  let v = 0
  for (const o of ops) {
    if (o.k === 'power') v += (o.n ?? 0) + (o.per ? 1.5 : 0)
    else if (o.k === 'draw') v += 1.5 * (o.n + (o.per ? 1 : 0))
    else if (o.k === 'if') v += 0.5 * payoffOf(o.then)
    else v += 1
  }
  return v
}

/** The `if` lines of a card that ask for the Crypt: [condition, payoff]. */
function cryptLines(ops: readonly WlOp[] | undefined, out: [WlCond, number][] = []): [WlCond, number][] {
  for (const o of ops ?? []) {
    if (o.k !== 'if') continue
    if ('tithe' in o.c || 'delirium' in o.c || 'cryptMin' in o.c) out.push([o.c, payoffOf(o.then)])
    cryptLines(o.then, out)
  }
  return out
}
const memo = new Map<string, [WlCond, number][]>()
/** Forget the Crypt lines worked out from card data (the simulator's patches change it): these cards, or all. */
export function clearCryptMemo(ids?: ReadonlySet<string>) { if (!ids) memo.clear(); else for (const id of ids) memo.delete(id) }
onWlPatchChange(clearCryptMemo)
const linesOf = (id: string) => {
  let l = memo.get(id)
  if (!l) { l = cryptLines(cardOf(id).wl?.fx); memo.set(id, l) }
  return l
}

/** How near a line is: 1 met, otherwise up to half, growing as the gap closes. */
const progress = (value: number, need: number) => (value >= need ? 1 : need <= 0 ? 1 : 0.5 * Math.max(0, 1 - (need - value) / need) ** 2)

/** The Power gained, over my cards that count the Crypt, by `added` going to my Crypt now (cards from my hand, deck or
 *  pile that I destroy). Cards count where they are: in hand on my turn in full, in the deck 0.6, in the pile 0.4,
 *  in play this turn not at all. A card destroyed from my pile adds no Delirium type (it stays in the Crypt's count). */
export function cryptGain(view: View, added: readonly string[]): number {
  if (!added.length) return 0
  // what really reaches the Crypt (wolBuried): a Weakness goes back to its stack, a commander back beside me, and a Black
  // Lantern front flips into my pile as its back (a pile type for Delirium, nothing for the Crypt's count or Tithe)
  const flips = added.filter(c => cardOf(c).blBack).map(c => `${cardOf(c).blBack}#${c.split('#')[1]}`)
  const buried = added.filter(c => !cardOf(c).blBack && cardOf(c).type !== 'weakness' && !wlCommander(baseId(c)))
  const crypt = view.crypt ?? []
  const less = Math.max(0, ...(view.locations ?? []).map(l => cardOf(l).wl?.deliriumLess ?? 0))
  const types = (cards: readonly string[]) => new Set(cards.map(c => cardOf(c).type)).size
  const gone = new Set(added)
  const tithe = (cs: readonly string[]) => cs.reduce((n, c) => n + cardOf(c).cost, 0)
  const before = { tithe: tithe(crypt), n: crypt.length, types: types([...(view.discard ?? []), ...crypt]) + less }
  const after = { tithe: before.tithe + tithe(buried), n: before.n + buried.length, types: types([...(view.discard ?? []), ...crypt, ...buried, ...flips]) + less }
  const value = (c: WlCond, s: typeof before) => ('tithe' in c ? [s.tithe, c.tithe] : 'delirium' in c ? [s.types, c.delirium] : [s.n, (c as { cryptMin: number }).cryptMin])
  const where: [readonly string[], number][] = [[view.myTurn ? view.hand : [], 1], [deckOf(view), 0.6], [view.discard ?? [], 0.4]]
  let total = 0
  for (const [cards, w] of where) {
    for (const c of cards) {
      // a card that is being destroyed no longer pays out
      if (gone.has(c)) continue
      for (const [cond, pay] of linesOf(c)) {
        const [a, need] = value(cond, after), [b] = value(cond, before)
        total += w * pay * (progress(a, need) - progress(b, need))
      }
    }
  }
  return total
}

/** How many more cards must reach my pile this turn for a Mill N line to go off, among the cards in my hand and the card
 *  resolving (`resolving`, a base id; in play, its line comes after what it is doing now); the smallest gap above 0, or
 *  0 when no line is short. Needs `view.mill` (my turn). */
export function millGap(view: View, resolving?: string): number {
  if (!view.myTurn) return 0
  const lines = (ops: readonly WlOp[] | undefined, out: number[] = []): number[] => {
    for (const o of ops ?? []) if (o.k === 'if') { if ('mill' in o.c) out.push(o.c.mill); lines(o.then, out) }
    return out
  }
  const cards = [...(view.hand ?? [])]
  const cur = resolving ? [...(view.played ?? [])].reverse().find(c => c.split('#')[0] === resolving) : undefined
  if (cur) cards.push(cur)
  let best = 0
  for (const c of cards) for (const need of lines(cardOf(c).wl?.fx)) {
    const gap = need - (view.mill ?? 0)
    if (gap > 0 && (best === 0 || gap < best)) best = gap
  }
  return best
}
