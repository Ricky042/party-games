// What Spyfall's tutorial says happens does happen: Sam at the Casino with Jo the Mole, a vote that names Jo and
// catches them, then Sam as the Mole naming the place; the clock stays stood still throughout.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import { CLOCK_EPOCH } from './clock'
import { SPYFALL_RULES, SPYFALL_TUTORIAL, SPY_ME, spyBot, spyMine, spyNotSpyStart, spySpyStart } from './spyfall'

describe('the Spyfall tutorial', () => {
  const r = replay(SPYFALL_TUTORIAL, SPYFALL_RULES)
  it('deals you the Casino and makes Jo the Mole, then makes you the Mole', () => {
    const a = spyNotSpyStart()
    expect(a.currentRound?.spyId).toBe('jo')
    expect(a.currentRound?.location).toBe('Casino')
    expect(a.currentRound?.roleAssignments[SPY_ME]).toBeTruthy()
    const b = spySpyStart()
    expect(b.currentRound?.spyId).toBe(SPY_ME)
    expect(b.currentRound?.roleAssignments[SPY_ME]).toBeUndefined()
  })
  it('keeps every clock stood still', () => {
    for (const st of [spyNotSpyStart(), r.at.caught, r.at.scores, r.st]) {
      const t = st.currentRound?.timerEndsAt
      expect(t == null || t < CLOCK_EPOCH).toBe(true)
      expect(!st.activeVote || st.activeVote.deadline < CLOCK_EPOCH).toBe(true)
    }
  })
  it('has the others wait for your vote, then vote for Jo, then count the votes', () => {
    const st = r.at.caught
    expect(st.activeVote?.votes[SPY_ME]).toBe('jo')
    expect(spyMine(st)).toBe(false)
    let s = st
    for (let i = 0; i < 10 && spyBot(s); i++) s = spyBot(s)!
    expect(s.roundResult?.kind).toBe('spyCaught')
    expect(s.players.priya.score).toBe(2)
    expect(s.players.jo.score).toBe(0)
  })
  it('does not move for the others before you have voted', () => {
    expect(spyBot(r.at.vote)).toBeNull()
    expect(spyMine(r.at.vote)).toBe(true)
  })
  it('ends with a right guess worth four to the Mole', () => {
    expect(r.st.roundResult?.kind).toBe('spyGuessedRight')
    expect(r.st.players[SPY_ME].score).toBe(4)
  })
})
