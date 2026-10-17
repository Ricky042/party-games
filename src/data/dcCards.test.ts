import { describe, expect, it } from 'vitest'
import { KICK, MAIN_DECK, PUNCH, SUPER_HEROES, SUPER_VILLAINS, VULNERABILITY, WEAKNESS, dcCard } from './dcCards'

describe('DC base set data', () => {
  it('matches the rulebook counts', () => {
    expect(MAIN_DECK.reduce((n, card) => n + card.copies, 0)).toBe(114)
    expect(SUPER_VILLAINS).toHaveLength(12)
    expect(SUPER_HEROES).toHaveLength(7)
    expect([PUNCH.copies, VULNERABILITY.copies, KICK.copies, WEAKNESS.copies]).toEqual([36, 16, 16, 20])
  })

  it('has unique ids, and every Super-Villain but Ra\'s al Ghul has a First Appearance', () => {
    const ids = [...MAIN_DECK, ...SUPER_VILLAINS, PUNCH, VULNERABILITY, KICK, WEAKNESS].map(card => card.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(SUPER_VILLAINS.filter(card => !card.firstAppearance).map(card => card.id)).toEqual(['rasAlGhul'])
    expect(dcCard('rasAlGhul').cost).toBe(8)
  })

  it('marks the defences and attacks', () => {
    expect(MAIN_DECK.filter(card => card.defense).map(card => card.id).sort())
      .toEqual(['blueBeetle', 'bulletproof', 'capeAndCowl', 'lassoOfTruth', 'superSpeed'])
    expect(MAIN_DECK.filter(card => card.attack).map(card => card.id).sort())
      .toEqual(['bane', 'harleyQuinn', 'poisonIvy', 'scarecrow', 'starro'])
  })
})
