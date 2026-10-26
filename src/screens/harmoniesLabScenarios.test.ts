import { describe, it, expect } from 'vitest'
import { HARMONIES_SITUATIONS, HARMONIES_LAB_ME, harmoniesSituation } from './harmoniesLabScenarios'

// Each situation plays whole games with bots (the last round and the end most of one): seconds each, so slower
// than Vitest's 5 s default when the whole suite runs in parallel.
describe("Harmonies' set situations", { timeout: 30_000 }, () => {
  it('every situation still reaches its moment through the engine', () => {
    for (const s of HARMONIES_SITUATIONS) expect(() => s.build(), s.id).not.toThrow()
  })
  it('each is the moment it says', () => {
    expect(harmoniesSituation('lobby').phase).toBe('lobby')
    expect(harmoniesSituation('spirits').players[HARMONIES_LAB_ME].spiritChoice).toHaveLength(2)
    expect(harmoniesSituation('firstTurn').turn).toBe(HARMONIES_LAB_ME)
    expect(harmoniesSituation('placing').hand?.placed).toHaveLength(1)
    expect(harmoniesSituation('watching').turn).toBe('priya')
    expect(harmoniesSituation('sideB').side).toBe('B')
    expect(harmoniesSituation('lastRound').phase).toBe('lastRound')
    expect(harmoniesSituation('ended').phase).toBe('ended')
  })
  it('builds the same state every time', () => {
    expect(JSON.stringify(harmoniesSituation('placing'))).toBe(JSON.stringify(harmoniesSituation('placing')))
  })
})
