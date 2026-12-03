import { describe, expect, it } from 'vitest'
import data from '../../../data/wolTiers.json'
import { WL_MAIN_DECK } from '../../../data/dcWolCards'
import { costBand, scoreCards, tierCards, TIER_SHARES, type TierRow } from './tiers'

const rows: TierRow[] = data.rows.map(([id, colour, type, cost, offered, bought, seats, lift, turn]) => ({ id: id as string, colour: colour as string, type: type as string, cost: cost as number, offered: offered as number, bought: bought as number, seats: seats as number, lift: lift as number, turn: turn as number }))

describe('War of Light card tiers', () => {
  it('has a row for every main-deck card, and each is a real card', () => {
    expect(rows.length).toBe(WL_MAIN_DECK.length)
    expect(new Set(rows.map(r => r.id)).size).toBe(rows.length)
    const ids = new Set(WL_MAIN_DECK.map(c => c.id))
    for (const r of rows) expect(ids.has(r.id)).toBe(true)
  })
  it('puts every card in one tier, the best in S and the worst in F, in any mode', () => {
    for (const mode of ['all', 'str', 'take'] as const) {
      const t = tierCards(rows, mode)
      expect(t.length).toBe(rows.length)
      const size = (l: string) => t.filter(c => c.tier === l).length
      expect(TIER_SHARES.map(([l]) => size(l)).reduce((a, b) => a + b, 0)).toBe(rows.length)
      for (const [l, share] of TIER_SHARES) expect(Math.abs(size(l) - share * rows.length)).toBeLessThanOrEqual(2)
      expect(t[0].tier).toBe('S')
      expect(t[t.length - 1].tier).toBe('F')
      for (let i = 1; i < t.length; i++) expect(t[i][mode]).toBeLessThanOrEqual(t[i - 1][mode])
    }
  })
  it('reads a take rate of at most 100% and pulls a rarely owned card toward even', () => {
    const [few, many] = scoreCards([
      { id: 'a', colour: 'red', type: 'hero', cost: 3, offered: 10, bought: 12, seats: 5, lift: 1, turn: 3 },
      { id: 'b', colour: 'red', type: 'hero', cost: 3, offered: 10, bought: 5, seats: 500, lift: 1, turn: 3 },
    ])
    expect(few.take).toBe(1)
    expect(few.str).toBeLessThan(many.str)
  })
  it('bands costs', () => { expect([0, 2, 3, 4, 5, 6, 7].map(costBand)).toEqual(['0-2', '0-2', '3-4', '3-4', '5-6', '5-6', '7+']) })
})
