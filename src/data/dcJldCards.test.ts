import { describe, expect, it } from 'vitest'
import {
  JLD_CHARACTERS, JLD_MAIN_DECK, JLD_NEMESES, JLD_STARTERS, JLD_STARTING_DECK, JLD_TRANSFORMED, JLD_WEAKNESS, MYSTIC_RITUAL,
  jldCard, jldCharacter,
} from './dcJldCards'
import { KICK, MAIN_DECK, PUNCH, SUPER_HEROES, SUPER_VILLAINS, VULNERABILITY, WEAKNESS, dcCard, dcHero } from './dcCards'

const copies = (cards: { copies: number }[]) => cards.reduce((n, card) => n + card.copies, 0)
const ALL = [...JLD_MAIN_DECK, ...JLD_TRANSFORMED, ...JLD_STARTERS, MYSTIC_RITUAL, JLD_WEAKNESS, ...JLD_NEMESES]

// The counts in docs/data/jld/README.md: retail plus Kickstarter and promos (always in, #161).
describe('Justice League Dark data', () => {
  it('matches the box', () => {
    expect(copies(JLD_MAIN_DECK)).toBe(129)
    expect(copies(JLD_MAIN_DECK.filter(card => card.edition === 'retail'))).toBe(107)
    expect(copies(JLD_TRANSFORMED)).toBe(32)
    expect(copies(JLD_TRANSFORMED.filter(card => card.edition === 'retail'))).toBe(29)
    expect(copies(JLD_STARTERS)).toBe(40)
    expect(Object.values(JLD_STARTING_DECK).reduce((a, b) => a + b, 0)).toBe(10)
    expect([MYSTIC_RITUAL.copies, JLD_WEAKNESS.copies]).toEqual([12, 16])
    expect(JLD_CHARACTERS).toHaveLength(11)
  })

  it('has the Nemeses by level', () => {
    const byLevel = (level: number) => JLD_NEMESES.filter(card => card.level === level).length
    expect([1, 2, 3, 4].map(byLevel)).toEqual([2, 8, 7, 2])
    // Enough for the Extended game's 1 / 4 / 3 / 1
    expect(JLD_NEMESES.filter(card => card.unavoidable).map(card => card.id)).toEqual(['klarionNemesis', 'upsideDownMan'])
    expect(JLD_NEMESES.filter(card => !card.firstAppearance).map(card => card.level)).toEqual([1, 1])
    expect(JLD_NEMESES.every(card => card.copies === 1 && !card.attack)).toBe(true)
  })

  it('has unique ids, each set apart by kind where a name repeats, none of them the base set\'s', () => {
    const ids = ALL.map(card => card.id)
    expect(new Set(ids).size).toBe(ids.length)
    const base = new Set([...MAIN_DECK, ...SUPER_VILLAINS, PUNCH, VULNERABILITY, KICK, WEAKNESS, ...SUPER_HEROES].map(x => x.id))
    expect([...ids, ...JLD_CHARACTERS.map(x => x.id)].filter(id => base.has(id))).toEqual([])
    expect(dcCard('punchJld').name).toBe('Punch')
    expect(dcHero('ragman').name).toBe('Ragman')
    expect(JLD_NEMESES.every(card => card.superVillain)).toBe(true)
    expect(jldCard('zatannaZataraJld').type).toBe('hero')
    expect(jldCard('zatannaZataraNemesis').level).toBe(2)
    expect(jldCharacter('deadmanCharacter').name).toBe('Deadman')
    expect(jldCard('deadman').name).toBe('Deadman')
    expect(MYSTIC_RITUAL.type).toBe('none')
    expect(JLD_WEAKNESS.vp).toBe(-2)
  })

  it('links every Transform and Revert to a card that exists', () => {
    const transforms = ALL.filter(card => card.transformsInto)
    expect(transforms).toHaveLength(19)
    for (const card of transforms) {
      for (const id of card.transformsInto ?? []) {
        if (id === 'doctorFateLordOfOrder') expect(jldCharacter(id).edition).toBe('promo') // Vestments of Fate
        else if (id === 'mysticRitual') expect(card.id).toBe('incantation')
        else expect(jldCard(id).transformed).toBe(true)
      }
    }
    expect(jldCard('maryBromfield').transformsInto).toEqual(['maryMarvelNewChampion', 'maryMarvelCorrupted'])
    expect(jldCard('wonderWomanJld').transformsInto).toEqual(['witchmarkedWonderWoman'])
    expect(jldCard('sealedDefense').transformsInto).toEqual(['defend'])

    const reverts = ALL.filter(card => card.revertsTo)
    expect(reverts.map(card => card.id).sort()).toEqual(['darkRaven', 'juneMooneFreelancer', 'manBatMutatedScientist',
      'maryMarvelCorrupted', 'maryMarvelNewChampion', 'moonbladeFullMoon', 'shazamChampionOfMagic'])
    for (const card of reverts) expect(jldCard(card.revertsTo!).transformsInto).toContain(card.id)
  })

  it('marks the keywords', () => {
    expect(JLD_MAIN_DECK.filter(card => card.transformed)).toEqual([])
    expect(ALL.filter(card => card.afterBanner).map(card => card.id).sort())
      .toEqual(['ancientTomes', 'fuseli', 'manBatSerum', 'tannarak', 'theDemonsThree', 'theHellblazer', 'wordOfPower'])
    expect(ALL.filter(card => card.ongoing && card.type !== 'location').map(card => card.id)).toEqual(['magicalShield'])
    expect(ALL.filter(card => card.type === 'location').every(card => card.ongoing)).toBe(true)
    expect(jldCard('magicalShield').defense).toBe(true)
    expect(jldCard('punchJld').text).toBe('+1 Power')
  })
})
