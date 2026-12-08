import { describe, expect, it } from 'vitest'
import { CARD_RULINGS, KEYWORDS, rulingsFor, setOfCard } from './dcRulings'
import { dcCard, KICK, MAIN_DECK, PUNCH, SUPER_VILLAINS, VULNERABILITY, WEAKNESS } from './dcCards'
import { BN_BACKS, BN_MAIN_DECK, BN_SUPER_VILLAINS } from './dcBnCards'
import { JLD_MAIN_DECK, JLD_NEMESES, JLD_STARTERS, JLD_TRANSFORMED, JLD_WEAKNESS, MYSTIC_RITUAL } from './dcJldCards'
import { WL_BACKS, WL_COMMANDERS, WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_VP } from './dcWolCards'
import { SR_ALL } from './dcSaltroadCards'
import { WLB_VILLAINS } from './wolbVillains'
import { FORGE_IDS, forgeLineText } from './dcForgeLines'

const ALL = [...MAIN_DECK, ...SUPER_VILLAINS, PUNCH, VULNERABILITY, KICK, WEAKNESS, ...BN_MAIN_DECK, ...BN_BACKS, ...BN_SUPER_VILLAINS,
  ...JLD_MAIN_DECK, ...JLD_TRANSFORMED, ...JLD_STARTERS, MYSTIC_RITUAL, JLD_WEAKNESS, ...JLD_NEMESES,
  ...WL_MAIN_DECK, ...WL_BACKS, WL_VP, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS, ...WLB_VILLAINS, ...SR_ALL]

const terms = (id: string, game?: Parameters<typeof rulingsFor>[1]) => rulingsFor({ id }, game).keywords.map(k => k.term)

describe('DC rulings', () => {
  it('every card with rulings exists, and every ruling is a sentence', () => {
    for (const [id, lines] of Object.entries(CARD_RULINGS)) {
      expect(() => dcCard(id), id).not.toThrow()
      expect(lines.length, id).toBeGreaterThan(0)
      for (const l of lines) expect(l, id).toMatch(/[.)]$/)
    }
  })

  it('finds the keywords on known cards', () => {
    expect(terms('bane')).toEqual(expect.arrayContaining(['Attack', 'Foe']))
    expect(terms('blueBeetle')).toContain('Defense')
    expect(terms('watchtower')).toContain('Ongoing')
    expect(terms('blackManta')).toEqual(expect.arrayContaining(['Super-Villain', 'First Appearance']))
    expect(terms('wlRedRing')).toEqual(expect.arrayContaining(['Dredge', 'Tithe']))
    expect(terms('wlSvNekron')).toEqual(expect.arrayContaining(['Super-Villain', 'Resurrect', 'While on top', 'Trophy or Weapon', 'Crypt']))
    expect(terms('bnGentlemanGhost')).toEqual(expect.arrayContaining(['Rise', 'Haunt']))
    expect(terms('hecate')).toEqual(expect.arrayContaining(['Nemesis', 'Reward', 'Seal']))
    expect(terms('hecate')).not.toContain('Super-Villain')
    expect(terms('maryBromfield')).toContain('Transform')
    // a War of Light-only keyword is never on a base card at a base table
    expect(terms('xRayVision')).not.toContain('Mill')
  })

  it('the table picks the wording, and a set’s rulings stay at its table', () => {
    const base = rulingsFor({ id: 'heatVision' }, 'base').keywords.find(k => k.term === 'Destroy')!
    const bn = rulingsFor({ id: 'heatVision' }, 'bn').keywords.find(k => k.term === 'Destroy')!
    expect(base.text).toMatch(/destroyed pile/)
    expect(bn.text).toMatch(/Crypt/)
    expect(rulingsFor({ id: 'bane' }, 'base').rulings.join(' ')).not.toMatch(/Ongoing/)
    expect(rulingsFor({ id: 'clayface' }).rulings[0]).toMatch(/still being played/)
  })

  it('the card’s shown words count too (a revised text, an instance id)', () => {
    expect(terms('punch')).not.toContain('Rise')
    expect(rulingsFor({ id: 'punch#3', text: '+1 Power\nRise.' }, 'bn').keywords.map(k => k.term)).toContain('Rise')
  })

  it('Saltroad explains its own keywords, and none of the War of Light words', () => {
    const sr = SR_ALL.map(c => rulingsFor({ id: c.id }, 'sr').keywords.map(k => k.term)).flat()
    for (const t of ['Align', 'Trail', 'Mirage', 'Offer', 'Cache', 'Unearth', 'Caravan', 'Raid', 'Ward', 'Omen', 'Tomb', 'Thirst', 'Calamity', 'While risen', 'Rising', 'Vow and Boon']) expect(sr, t).toContain(t)
    for (const t of ['Attack', 'Defense', 'Super-Villain', 'Crypt', 'Weakness', 'Trophy or Weapon', 'While on top', 'Line-Up', 'First Appearance', 'Destroy']) expect(sr, t).not.toContain(t)
    const sphinx = rulingsFor({ id: 'srcSphinx' }, 'sr')
    expect(sphinx.rulings.join(' ')).toMatch(/trophy/)
    expect(sphinx.keywords.map(k => k.term)).toContain('Omen')
    expect(setOfCard('srMirage')).toBe('sr')
  })

  it('every keyword is found on at least one card, in its own set', () => {
    for (const k of KEYWORDS) {
      const found = ALL.some(c => {
        const own = setOfCard(c.id)
        if (k.sets && !k.sets.includes(own)) return false
        // a Lantern Forge face carries its Battery line (components/dc/view.ts faceOf)
        const text = FORGE_IDS.includes(c.id) ? `${c.text}
Battery — ${forgeLineText(c.id)}` : undefined
        return rulingsFor({ id: c.id, text }).keywords.some(x => x.term === k.term)
      })
      expect(found, k.term).toBe(true)
    }
  })
})
