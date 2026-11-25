// What a seat can deduce about its own deck (decision 458): the cards in it, and which of the top are known.
import type { View } from './types'

/** The cards in my deck, unordered: everything I own that is not in my hand, pile, play or Locations. Deducible from the
 *  public zones, so a bot may read it; it says nothing about the order. */
export function deckOf(view: Pick<View, 'owned' | 'hand' | 'discard' | 'locations' | 'played'>): string[] {
  const away = new Set([...(view.hand ?? []), ...(view.discard ?? []), ...(view.locations ?? []), ...(view.played ?? [])])
  return (view.owned ?? []).filter(c => !away.has(c))
}

/** The next n cards of my deck: the ones I know on top, then null for each slot I do not (nothing past the deck's size). */
export function nextCards(view: Pick<View, 'deckTop' | 'myDeckSize'>, n: number): (string | null)[] {
  const out: (string | null)[] = []
  const known = view.deckTop ?? []
  for (let i = 0; i < Math.min(n, view.myDeckSize); i++) out.push(i < known.length ? known[i] : null)
  return out
}
