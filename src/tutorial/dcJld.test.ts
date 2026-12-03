// What the Justice League Dark part says happens does happen: Swamp Thing is kept and pays a Vulnerability, the Shield
// stays in front of you and turns Priya's Dreamstone away, the Ritual is bought, the last Nemesis ends the game.
import { describe, expect, it } from 'vitest'
import { DC_RULES } from './registry'
import { replay } from './replay'
import { DC_ME } from './dc'
import { DC_TUTORIAL_JLD } from './dcJld'

describe('the Justice League Dark tutorial', () => {
  const r = replay(DC_TUTORIAL_JLD, DC_RULES)
  const me = (id: string) => r.at[id].players[DC_ME]
  it('deals you two characters and gives you the first turn once Swamp Thing is kept', () => {
    expect(r.at.keep.players[DC_ME].dealt).toContain('swampThingJld')
    expect(me('pay').hero).toBe('swampThingJld')
    expect(r.at.pay.turn?.pid).toBe(DC_ME)
  })
  it('pays the Vulnerability for a Surge', () => {
    expect(me('play-magicalShield#70').discard.some(c => c.startsWith('vulnerabilityJld'))).toBe(true)
    expect(r.at['play-magicalShield#70'].lineUp.length).toBeGreaterThan(5)
  })
  it('keeps the Shield in front of you, with the Punches still in hand', () => {
    expect(me('shield').locations).toContain('magicalShield#70')
    expect(me('shield').hand).toHaveLength(3)
    expect(r.at.toRack.turn?.power).toBe(3)
  })
  it('buys a Mystic Ritual with the three Power', () => {
    expect(r.at.endTurn.kicks).toHaveLength(r.at.kick.kicks.length - 1)
    expect(me('endTurn').discard.some(c => c.startsWith('mysticRitual'))).toBe(true)
  })
  it('blocks the Dreamstone with the Shield, which goes under your deck', () => {
    expect(r.at.defend.turn?.playedInsts).toContain('dreamstone#70')
    expect(me('priya2').locations).not.toContain('magicalShield#70')
    expect(me('priya2').deck[me('priya2').deck.length - 1]).toBe('magicalShield#70')
    expect(me('priya2').discard.some(c => c.startsWith('weakness'))).toBe(false)
  })
  it('has eight Power for the Nemesis, defeats her and ends the game', () => {
    expect(r.at.toRack2.turn?.power).toBe(8)
    expect(r.at.defeat.superVillains).toEqual(['enchantress#0'])
    expect(r.at.final.superVillains).toHaveLength(0)
    expect(r.st.phase).toBe('ended')
  })
  it('turns away a wrong character', () => {
    const step = DC_TUTORIAL_JLD.steps.find(s => s.id === 'keep')!
    const st = r.at.keep
    expect(step.accept?.(st, st)).toBeFalsy()
  })
})
