// What the What On Earth tutorial says happens does happen: Priya and Dela are the Aliens, you're a Human, three right
// answers between them score two and one, and the Humans (you) take the boost.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import { WHAT_ON_EARTH_RULES, WHAT_ON_EARTH_TUTORIAL, WOE_ME, woeBot, woeMine, woeStart } from './whatOnEarth'

describe('the What On Earth tutorial', () => {
  const r = replay(WHAT_ON_EARTH_TUTORIAL, WHAT_ON_EARTH_RULES)
  it('starts on "Get ready" with you a Human, the clock frozen', () => {
    const st = woeStart()
    expect(st.alienIds).toEqual(['priya', 'dela'])
    expect(st.turnTimerEndsAt).toBeLessThan(1e11)
    expect(woeMine(st)).toBe(false)
    expect(woeBot(st)!.turnTimerEndsAt).toBeLessThan(st.turnDurationSeconds * 1000)
  })
  it('scores the turn: two and one for the Aliens, a boost for you', () => {
    expect(r.at.result.turnIndex).toBe(1)
    expect(r.at.result.players.priya.score).toBe(2)
    expect(r.at.result.players.dela.score).toBe(1)
    expect(r.at.result.players[WOE_ME].score).toBe(1)
  })
  it('is your move again on the next turn, and reaches the end', () => {
    expect(woeMine(r.at.result)).toBe(true)
    expect(r.ids[r.ids.length - 1]).toBe('end')
  })
})
