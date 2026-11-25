import { describe, expect, it } from 'vitest'
import { deckOf, nextCards } from './deck'

describe('what a bot can tell about its deck', () => {
  it('deckOf is what I own less hand, pile, Locations and play', () => {
    const v = { owned: ['a#1', 'b#1', 'c#1', 'd#1', 'e#1', 'f#1'], hand: ['a#1'], discard: ['b#1'], locations: ['c#1'], played: ['d#1'] }
    expect(deckOf(v)).toEqual(['e#1', 'f#1'])
  })
  it('nextCards gives the known top, then unknown slots, never past the deck', () => {
    expect(nextCards({ deckTop: ['x#1', 'y#1'], myDeckSize: 5 }, 3)).toEqual(['x#1', 'y#1', null])
    expect(nextCards({ deckTop: [], myDeckSize: 5 }, 2)).toEqual([null, null])
    expect(nextCards({ deckTop: ['x#1'], myDeckSize: 1 }, 3)).toEqual(['x#1'])
  })
})
