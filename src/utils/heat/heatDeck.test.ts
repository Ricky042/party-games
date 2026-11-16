import { describe, expect, it } from 'vitest'
import type { HeatCard, HeatDeckState } from '../../types/heat'
import { draw, drawToSeven, flipForSpeed, hasSpeedIcon, speedOf, startingDeck } from './heatDeck'

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const count = (cs: HeatCard[], c: HeatCard) => cs.filter((x) => x === c).length

describe('heatDeck', () => {
  it('builds the 18-card starting deck with a hand of 7', () => {
    const d = startingDeck(3, seeded())
    const all = [...d.deck, ...d.hand]
    expect(all).toHaveLength(18)
    expect(d.hand).toHaveLength(7)
    expect(count(all, 's1')).toBe(3)
    expect(count(all, 's4')).toBe(3)
    expect(count(all, 'u0') + count(all, 'u5') + count(all, 'H')).toBe(3)
    expect(count(all, 'X')).toBe(3)
  })
  it('values cards and marks only 1-4 as speedometer cards', () => {
    expect(speedOf('u5')).toBe(5)
    expect(speedOf('u0')).toBe(0)
    expect(hasSpeedIcon('u5')).toBe(false)
    expect(hasSpeedIcon('s2')).toBe(true)
  })
  it('flips past 0, 5, Heat and Stress until a speedometer card, discarding them', () => {
    const d: HeatDeckState = { deck: ['H', 'u5', 'X', 'u0', 's3', 's1'], hand: [], discard: [] }
    const r = flipForSpeed(d, seeded())
    expect(r.card).toBe('s3')
    expect(r.state.discard).toEqual(['H', 'u5', 'X', 'u0', 's3'])
    expect(r.state.deck).toEqual(['s1'])
  })
  it('reshuffles the discard pile when the deck runs out, and returns null if there is nothing left', () => {
    const d: HeatDeckState = { deck: [], hand: ['s1'], discard: ['s2', 's3'] }
    expect(draw(d, 2, seeded()).hand).toHaveLength(3)
    expect(flipForSpeed({ deck: ['H'], hand: [], discard: [] }, seeded()).card).toBeNull()
  })
  it('draws back up to 7 and no further when cards run out', () => {
    const d: HeatDeckState = { deck: ['s1', 's2'], hand: ['s3'], discard: [] }
    expect(drawToSeven(d, seeded()).hand).toHaveLength(3)
    const big = startingDeck(3, seeded())
    expect(drawToSeven({ ...big, hand: big.hand.slice(0, 2), discard: [] }, seeded()).hand).toHaveLength(7)
  })
})
