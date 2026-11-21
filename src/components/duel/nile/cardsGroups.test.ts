import { describe, it, expect } from 'vitest'
import { CARDS } from '../../../data/duelCards'
import { CARD_ORDER, chainLinks, groupCards } from './cardsGroups'

describe('Cards tab grouping', () => {
  const ids = Object.keys(CARDS)
  it('groups every card once, in colour order, with no empty groups', () => {
    const g = groupCards(ids)
    expect(g.reduce((n, x) => n + x.cards.length, 0)).toBe(ids.length)
    expect(g.every(x => x.cards.length > 0 && x.cards.every(c => c.colour === x.colour))).toBe(true)
    expect(g.map(x => CARD_ORDER.indexOf(x.colour))).toEqual([...g.map(x => CARD_ORDER.indexOf(x.colour))].sort((a, b) => a - b))
  })
  it('sorts by Age inside a colour and drops unknown ids', () => {
    for (const x of groupCards(ids)) expect(x.cards.map(c => c.age)).toEqual([...x.cards.map(c => c.age)].sort((a, b) => a - b))
    expect(groupCards(['nope'])).toEqual([])
    expect(groupCards([])).toEqual([])
  })
  it('lists a chain link with the cards it frees and the ones it already freed', () => {
    const from = Object.values(CARDS).find(c => c.chainTo && Object.values(CARDS).some(k => k.chainFrom === c.chainTo))!
    const to = Object.values(CARDS).find(k => k.chainFrom === from.chainTo)!
    const l = chainLinks([from.id]).find(x => x.from.id === from.id)!
    expect(l.frees.map(c => c.id)).toContain(to.id)
    const l2 = chainLinks([from.id, to.id]).find(x => x.from.id === from.id)!
    expect(l2.used.map(c => c.id)).toContain(to.id)
    expect(l2.frees.map(c => c.id)).not.toContain(to.id)
  })
})
