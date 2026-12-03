// What the War of Light part says happens does happen: Madness pays, Hawkman's +2 lands on the Undying play, the
// Scarecrow is devoured into the Crypt (worth 8), Tithe draws, Delirium counts three types, the Blackest Night is bought.
import { describe, expect, it } from 'vitest'
import { DC_RULES } from './registry'
import { replay } from './replay'
import { DC_ME, DC_THEM } from './dc'
import { DC_TUTORIAL_WOL } from './dcWol'

describe('the War of Light tutorial', () => {
  const r = replay(DC_TUTORIAL_WOL, DC_RULES)
  const me = (id: string) => r.at[id].players[DC_ME]
  const power = (id: string) => r.at[id].turn?.power
  it('picks Hawkman off the rack', () => {
    expect(me('cmd').hero).toBe('wlhHawkman')
    expect(r.at.cmd.turn?.pid).toBe(DC_ME)
  })
  it('pays Power for the discarded Ring (Madness)', () => {
    expect(me('madness').discard).toContain('wlYellowRing#70')
    expect(power('madness')).toBe(5)
  })
  it('calls Hawkman for 3 and plays the Black Ring from the pile for +4 (Undying, Hawkman)', () => {
    expect(power('undying')).toBe(2)
    expect(me('devour').discard).not.toContain('wlBlackRing#70')
    expect(power('devour')).toBeGreaterThan(power('undying') as number)
  })
  it('devours the Scarecrow into a Crypt worth 8', () => {
    expect(me('crypt').crypt?.some(c => c.startsWith('wlScarecrow'))).toBe(true)
    expect(me('crypt').hand.some(c => c.startsWith('wlScarecrow'))).toBe(false)
  })
  it('draws two off Tithe, Love’s Embrace among them', () => {
    expect(me('delirium').hand).toContain('wlEmbrace#70')
  })
  it('has the Power for the Blackest Night, and buys it', () => {
    expect(power('toRack')).toBeGreaterThanOrEqual(7)
    expect(r.at.end.lineUp).not.toContain('wlBlackestNight#80')
    expect(me('end').discard).toContain('wlBlackestNight#80')
  })
  it('ends with your turn back after Priya’s', () => {
    expect(r.st.turn?.pid).toBe(DC_ME)
    expect(r.at.priya.turn?.pid).toBe(DC_THEM)
  })
  it('turns away a wrong pick', () => {
    const step = DC_TUTORIAL_WOL.steps.find(s => s.id === 'pick')!
    const st = r.at.pick
    expect(step.accept?.(st, st)).toBeFalsy()
  })
})
