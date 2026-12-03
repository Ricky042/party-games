// What the Clocktower tutorial says happens does happen, on its pinned seed: who is who, the yes from the Fortune Teller,
// the vote that falls short and the one that does not, Kit's death, and the Imp executed.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import { BOTC_RULES, BOTC_TUTORIAL, BOTC_TUTORIAL_2, BOTC_TUTORIAL_3, TB_EVIL_SEED, TB_START, evilVictim } from './botc'
import { botcDeal } from './botcCore'

describe('the Clocktower tutorial', () => {
  const r1 = replay(BOTC_TUTORIAL, BOTC_RULES)
  const r2 = replay(BOTC_TUTORIAL_2, BOTC_RULES)
  const roles = (st: typeof r1.st) => Object.fromEntries(st.seatOrder.map(id => [id, st.players[id].role]))
  it('deals the pinned table', () => {
    expect(roles(TB_START())).toEqual({ sam: 'fortuneTeller', priya: 'soldier', dela: 'undertaker', marcus: 'poisoner', jo: 'empath', kit: 'librarian', noor: 'imp' })
    expect(TB_START().fortuneTellerRedHerringId).toBe('dela')
  })
  it('gives the Fortune Teller a true yes on the first night', () => {
    expect(r1.at.dawn1.nightInfoMap.sam).toMatchObject({ headline: 'You divined Dela & Jo', detail: 'Yes. One of them is the Demon.' })
    expect(r1.at.dawn1.nightLog.marcus.some(e => e.summary === 'You poisoned Priya.')).toBe(true)
  })
  it('leaves Dela short of the votes and puts Jo on the block, then executes him', () => {
    const noms = Object.values(r1.at.block.nominations)
    expect(noms.map(n => [n.nominatedId, n.votes.length])).toEqual([['dela', 3], ['jo', 4]])
    expect(r1.st.players.jo.alive).toBe(false)
  })
  it('kills Kit on the second night and executes Noor', () => {
    expect(r2.at.dawn2.players.kit.alive).toBe(false)
    expect(r2.st.players.noor.alive).toBe(false)
    expect(r2.st.phase).toBe('ended')
  })
  it('part three: you are the Imp, and the victim dies on the second night', () => {
    const st = botcDeal(TB_EVIL_SEED, 'troubleBrewing')
    expect(st.players.sam.role).toBe('imp')
    const r3 = replay(BOTC_TUTORIAL_3, BOTC_RULES)
    expect(r3.at.dawn3.players[evilVictim(st)].alive).toBe(false)
    expect(Object.values(r3.at.dawn3.players).filter(p => !p.alive)).toHaveLength(1)
  })
})
