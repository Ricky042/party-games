import { describe, it, expect } from 'vitest'
import { BOTC_SITUATIONS, BOTC_LAB_ME, botcSituation } from './botcLabScenarios'

// Timers, the game id and nomination ids are made from the clock (Date.now), so they differ between builds;
// nothing else may. (The clock isn't frozen: the previews' timers must run from now.)
const CLOCK = /"(nightTimerEndsAt|dayTimerEndsAt|dawnTimerEndsAt|turnTimerEndsAt|voteDeadlineAt)":\d+/g
const stable = (id: string) => JSON.stringify(botcSituation(id))
  .replace(CLOCK, '"$1":0').replace(/"gameId":"[^"]*"/, '"gameId":""').replace(/nom_\d+_/g, 'nom_')

describe("Clocktower's set situations", () => {
  it('every situation still reaches its moment through the engine', () => {
    for (const s of BOTC_SITUATIONS) expect(() => s.build(), s.id).not.toThrow()
  })
  it('each is the moment it says, with the role it was chosen for', () => {
    const me = (id: string) => botcSituation(id).players[BOTC_LAB_ME]
    expect(botcSituation('lobby').phase).toBe('lobby')
    expect(botcSituation('lobbyBmr').script).toBe('badMoonRising')
    expect([botcSituation('reveal').phase, me('reveal').role]).toEqual(['roleReveal', 'fortuneTeller'])
    expect(me('nightChoice').role).toBe('fortuneTeller')
    expect(botcSituation('nightChoice').nightResolved).toBe(false)
    expect(me('dawnInfo').role).toBe('investigator')
    expect(botcSituation('dawnInfo').nightResolved).toBe(true)
    expect(botcSituation('evilTeam').nightInfoMap?.[`evil_${BOTC_LAB_ME}`]).toBeTruthy()
    expect(Object.keys(botcSituation('day').nominations).length).toBeGreaterThan(0)
    expect(me('demonNight').role).toBe('imp')
    expect(botcSituation('endGood').winner).toBe('good')
    expect(botcSituation('endEvil').winner).toBe('evil')
    expect(botcSituation('bmrNight').script).toBe('badMoonRising')
    expect(botcSituation('bmrDay').phase).toBe('day')
  })
  it('builds the same game every time (timers aside), and leaves Math.random as it was', () => {
    const was = Math.random
    expect(stable('day')).toBe(stable('day'))
    expect(Math.random).toBe(was)
  })
})
