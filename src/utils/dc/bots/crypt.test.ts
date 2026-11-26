import { describe, expect, it } from 'vitest'
import { cryptGain } from './crypt'
import type { View } from './types'

const base = (o: Partial<View>): View => ({ myTurn: true, hand: [], owned: [], discard: [], locations: [], played: [], crypt: [], deckTop: [], myDeckSize: 0, mill: 0, ...o }) as unknown as View
// Dark Summons: Tithe 6, +3 Power. Fear Gas, Kryb and Despotellis each cost 2.
describe('cryptGain', () => {
  it('a Tithe 6 card in hand with the Crypt at 4 pays most of its payoff for the card that makes 6', () => {
    const near = base({ hand: ['wlDarkSummons#1'], owned: ['wlDarkSummons#1'], crypt: ['wlFearGas#c1', 'wlFearGas#c2'] })
    expect(cryptGain(near, ['wlKryb#d1'])).toBeGreaterThan(1.5)
    const met = base({ hand: ['wlDarkSummons#1'], owned: ['wlDarkSummons#1'], crypt: ['wlFearGas#c1', 'wlFearGas#c2', 'wlKryb#c3'] })
    expect(cryptGain(met, ['wlKryb#d1'])).toBe(0) // already met: nothing more to gain
  })
  it('a destroyed Weakness or Black Lantern front adds nothing toward Tithe (neither reaches the Crypt)', () => {
    const near = base({ hand: ['wlDarkSummons#1'], owned: ['wlDarkSummons#1'], crypt: ['wlFearGas#c1', 'wlFearGas#c2'] })
    expect(cryptGain(near, ['weakness#d1'])).toBe(0)
    expect(cryptGain(near, ['wlAmonSur#d1'])).toBe(0)
  })
  it('with an empty Crypt one card is worth little', () => {
    const v = base({ hand: ['wlDarkSummons#1'], owned: ['wlDarkSummons#1'] })
    expect(cryptGain(v, ['wlFearGas#d1'])).toBeLessThan(0.2)
  })
  it('a card in the deck counts less than one in hand', () => {
    const crypt = ['wlFearGas#c1', 'wlFearGas#c2']
    const hand = base({ hand: ['wlDarkSummons#1'], owned: ['wlDarkSummons#1'], crypt })
    const deck = base({ owned: ['wlDarkSummons#1'], crypt, myDeckSize: 1 })
    expect(cryptGain(deck, ['wlKryb#d1'])).toBeCloseTo(0.6 * cryptGain(hand, ['wlKryb#d1']), 6)
  })
  it('destroying a card from the pile adds no Delirium type; one from the hand does', () => {
    const owned = ['wlSapphireRing#1', 'wlFearGas#p1', 'wlKryb#h1']
    const pile = base({ hand: ['wlSapphireRing#1'], owned, discard: ['wlFearGas#p1', 'punch#p2'] })
    const hand = base({ hand: ['wlSapphireRing#1'], owned, discard: ['punch#p2'] })
    // Delirium 3 -> +2 Power
    expect(cryptGain(pile, ['wlFearGas#p1'])).toBe(0)
    expect(cryptGain(hand, ['wlKryb#h1'])).toBeGreaterThan(0.2)
  })
})
