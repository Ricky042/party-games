// What the Blackest Night part says happens does happen: the pile reaches seven, Lyssa Drak draws, Martian Manhunter
// Rises and comes back as a Black Lantern, the Vulnerability goes to the Crypt.
import { describe, expect, it } from 'vitest'
import { DC_RULES } from './registry'
import { replay } from './replay'
import { DC_ME } from './dc'
import { DC_TUTORIAL_BN } from './dcBn'
import { threshold } from '../utils/dc/bn'

describe('the Blackest Night tutorial', () => {
  const r = replay(DC_TUTORIAL_BN, DC_RULES)
  const me = (id: string) => r.at[id].players[DC_ME]
  it('fills the pile to Threshold with Surveil', () => {
    expect(me('gauge').discard).toHaveLength(4)
    expect(me('threshold').discard).toHaveLength(7)
    expect(threshold(r.at.threshold, DC_ME)).toBe(true)
  })
  it('draws two off Lyssa Drak', () => {
    expect(me('rise').hand).toEqual(expect.arrayContaining(['superStrength#60', 'punch#61']))
  })
  it('Rises Martian Manhunter and gives him back as a Black Lantern', () => {
    expect(me('flip').discard).not.toContain('bnMartianManhunter#50')
    expect(me('flip').hand.some(c => c.startsWith('bnBlMartianManhunter'))).toBe(true)
  })
  it('keeps the destroyed card in the Crypt', () => {
    expect((me('crypt').crypt ?? []).some(c => c.startsWith('vulnerability'))).toBe(true)
  })
  it('ends with your turn back after Priya’s', () => {
    expect(r.st.turn?.pid).toBe(DC_ME)
  })
})
