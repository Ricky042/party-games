// What the Saltroad part says happens does happen: Ilun picked, Well-Digger hitched, two Mirages keep the Vow (the Boon in
// play, +1 Omen), Road-Singer's Trail and Align pay, 4 Omens Inscribed into 1 Legend with 1 kept for the toll, Scout-Captain
// Reserved, the Caravan going off next turn, and the Sphinx beaten for 7 Water and its Omen.
import { describe, expect, it } from 'vitest'
import { DC_RULES } from './registry'
import { replay } from './replay'
import { DC_ME, DC_THEM } from './dc'
import { DC_TUTORIAL_SR } from './dcSr'
import { srOn } from '../utils/dc/saltroad'
import { promptOf } from '../utils/dcLogic'

describe('the Saltroad tutorial', () => {
  const r = replay(DC_TUTORIAL_SR, DC_RULES)
  const me = (id: string) => r.at[id].players[DC_ME]
  const power = (id: string) => r.at[id].turn?.power
  it('is a Saltroad table, and picks Ilun off the rack', () => {
    expect(srOn(r.at.sr)).toBe(true)
    expect(me('vow').hero).toBe('srmIlun')
    expect(r.at.vow.turn?.pid).toBe(DC_ME)
  })
  it('hitches Well-Digger into the Caravan without its effect', () => {
    expect(me('caravan').locations).toContain('srWellDigger#70')
    expect(power('caravan')).toBe(0)
  })
  it('keeps Ilun’s Vow with two Mirages: the Boon in play and +1 Omen', () => {
    expect(me('kept').srVowKept).toBe(true)
    expect(me('kept').locations).toContain('srbIlun#p0')
    expect(me('kept').srOmen).toBe((me('mirage1').srOmen ?? 0) + 1)
  })
  it('pays Road-Singer’s Trail (a Mirage) and Align 3 (an Omen)', () => {
    expect(me('align').hand.some(c => c.startsWith('srMirage#'))).toBe(true)
    expect(me('align').srOmen).toBe((me('kept').srOmen ?? 0) + 1)
  })
  it('Inscribes 3 of 4 Omens for 1 Legend, keeping 1 for the toll', () => {
    expect(me('inscribe').srOmen).toBe(4)
    expect(me('toRack').srInscribed).toBe(1)
    expect(me('toRack').srOmen).toBe(1)
  })
  it('Reserves Scout-Captain, and the Bazaar refills', () => {
    expect(me('calamity').srReserve).toEqual(['srScoutCaptain#80'])
    expect(r.at.calamity.lineUp).not.toContain('srScoutCaptain#80')
    expect(r.at.calamity.lineUp.filter(Boolean)).toHaveLength(5)
  })
  it('passes the turn to Priya and back; the Caravan and the Boon go off', () => {
    expect(r.at.priya.turn?.pid).toBe(DC_THEM)
    expect(r.at.again.turn?.pid).toBe(DC_ME)
    expect(power('again')).toBe(1)
    expect(me('again').hand.some(c => c.startsWith('srMirage#'))).toBe(true)
  })
  it('can’t afford the Sphinx on turn one', () => {
    expect(power('calamity')).toBeLessThan(7)
  })
  it('asks Trophy or Weapon after the buy, and takes the Trophy', () => {
    expect(promptOf(r.at.spoils, DC_ME)?.prompt.options?.map(o => o.id)).toEqual(['trophy', 'weapon'])
    expect(promptOf(r.at.rising, DC_ME)).toBeFalsy()
  })
  it('plays the Mirages one at a time', () => {
    expect(Number(r.at.mirage2.turn?.mem?.miragePlayed ?? 0)).toBe(1)
  })
  it('beats the Sphinx for 7 Water and its Omen toll, the Thirst-Mother next', () => {
    expect(power('beat')).toBeGreaterThanOrEqual(7)
    expect(me('rising').wlTrophies ?? []).toContain('srcSphinx#0')
    expect(me('rising').srOmen ?? 0).toBe(0)
    expect(r.at.rising.superVillains[0]).toMatch(/^srcThirstMother/)
  })
  it('turns away a wrong pick', () => {
    const step = DC_TUTORIAL_SR.steps.find(s => s.id === 'pick')!
    const st = r.at.pick
    expect(step.accept?.(st, st)).toBeFalsy()
  })
})
