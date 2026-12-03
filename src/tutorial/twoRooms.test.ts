// What Two Rooms and a Boom's tutorial says happens does happen: Sam a Blue team member in Room A, the three rounds with
// their frozen clocks, time running out by script, and the reveal.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import { CLOCK_EPOCH } from './clock'
import { TRB_ME, TRB_RULES, TWO_ROOMS_TUTORIAL, trbBot, trbStart } from './twoRooms'

describe('the Two Rooms and a Boom tutorial', () => {
  const r = replay(TWO_ROOMS_TUTORIAL, TRB_RULES)
  it('deals you Blue team in Room A, with the President and the Bomber in different rooms', () => {
    const st = trbStart()
    expect(st.players[TRB_ME]).toMatchObject({ room: 'A', role: 'blueTeam', team: 'blue' })
    const rooms = Object.values(st.players)
    expect(rooms.find(p => p.role === 'president')!.room).not.toBe(rooms.find(p => p.role === 'bomber')!.room)
    expect(st.roundIndex).toBe(-1)
  })
  it('starts each round with its clock stood still at that round’s length', () => {
    expect(r.at.hostages.roundIndex).toBe(0)
    expect(r.at.hostages.roundTimerEndsAt).toBeGreaterThan(170_000)
    expect(r.at.hostages.roundTimerEndsAt!).toBeLessThan(CLOCK_EPOCH)
    expect(r.at.time2.roundIndex).toBe(1)
    expect(r.at.time3.roundIndex).toBe(2)
  })
  it('runs the clock out by script, once a round', () => {
    expect(trbBot(r.at.time1)?.roundTimerEndsAt).toBe(0)
    expect(trbBot(r.at.round2)).toBeNull()
    expect(TRB_RULES.myMove(r.at.round2)).toBe(true)
    expect(TRB_RULES.myMove(r.at.time1)).toBe(false)
  })
  it('ends on the reveal with no clock', () => {
    expect(r.st.phase).toBe('ended')
    expect(r.st.roundTimerEndsAt).toBeNull()
  })
})
