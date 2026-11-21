// The Cards tab's pure parts: a city's cards grouped by colour (in the Cities tab's order, oldest Age first inside a
// group), the chain links a city offers, and the chain symbols that already made a card free.
import type { Card, CardColour } from '../../../types/duel'
import { CARDS } from '../../../data/duelCards'

export const CARD_ORDER: CardColour[] = ['brown', 'grey', 'blue', 'green', 'yellow', 'red', 'purple']
export const COLOUR_NAME: Record<string, string> = { brown: 'Raw materials', grey: 'Goods', blue: 'Civic', green: 'Science', yellow: 'Commercial', red: 'Military', purple: 'Guilds' }

export interface CardGroup { colour: CardColour; cards: Card[] }

/** The ids as cards, grouped by colour in `CARD_ORDER` (empty groups left out), sorted by Age then name. Unknown ids are dropped. */
export function groupCards(ids: string[]): CardGroup[] {
  const cards = ids.map(id => CARDS[id]).filter((c): c is Card => !!c)
  return CARD_ORDER
    .map(colour => ({ colour, cards: cards.filter(c => c.colour === colour).sort((a, b) => a.age - b.age || a.name.localeCompare(b.name)) }))
    .filter(g => g.cards.length > 0)
}

export interface ChainLink {
  /** the chain symbol one of this city's cards gives */
  symbol: string
  /** the card that gives it */
  from: Card
  /** the cards it makes free that this city has not built yet (and nobody has: `taken` lists every built card id) */
  frees: Card[]
  /** the cards of this city it already made free */
  used: Card[]
}

/** Every chain symbol the city's cards give, with the later cards it unlocks and the ones it already did. */
export function chainLinks(ids: string[], taken: string[] = ids): ChainLink[] {
  const cards = ids.map(id => CARDS[id]).filter((c): c is Card => !!c)
  const gone = new Set([...ids, ...taken])
  const all = Object.values(CARDS)
  return cards.filter(c => c.chainTo).map(c => ({
    symbol: c.chainTo!, from: c,
    frees: all.filter(k => k.chainFrom === c.chainTo && !gone.has(k.id)),
    used: cards.filter(k => k.chainFrom === c.chainTo),
  }))
}
