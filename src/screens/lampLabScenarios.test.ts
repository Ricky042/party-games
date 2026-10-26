import { describe, it, expect } from 'vitest'
import { LAMP_SITUATIONS, LAMP_LAB_ME, lampSituation } from './lampLabScenarios'
import type { FAGameState } from '../types/fakeArtist'
import type { SpyfallGameState } from '../types/spyfall'
import type { WOEGameState } from '../types/whatOnEarth'

describe("the lamp games' set situations", () => {
  it('every situation still builds through the engine', () => {
    for (const s of LAMP_SITUATIONS) expect(() => s.build(), s.id).not.toThrow()
  })
  it('each gives Sam the part it was chosen for, at its phase', () => {
    const fa = (id: string) => lampSituation(id) as FAGameState
    expect(fa('faWord').fakeArtistId).not.toBe(LAMP_LAB_ME)
    expect(fa('faFake').fakeArtistId).toBe(LAMP_LAB_ME)
    expect([fa('faDrawing').phase, fa('faGuess').phase, fa('faVote').phase]).toEqual(['drawing', 'reveal', 'voting'])
    const sp = (id: string) => lampSituation(id) as SpyfallGameState
    expect(sp('spyLocation').currentRound?.spyId).not.toBe(LAMP_LAB_ME)
    expect(sp('spySpy').currentRound?.spyId).toBe(LAMP_LAB_ME)
    expect(sp('spyVote').activeVote).toBeTruthy()
    expect(sp('spyResult').roundResult).toBeTruthy()
    expect((lampSituation('woeFfa') as WOEGameState).alienIds).toContain(LAMP_LAB_ME)
  })
  it('builds the same state every time (clock-made fields aside)', () => {
    const CLOCK = /"([a-zA-Z]*(EndsAt|At|Deadline)|deadline)":\d+/g
    // location and vote ids carry a clock stamp too
    const stable = (id: string) => JSON.stringify(lampSituation(id)).replace(CLOCK, '0').replace(/(loc|vote|nom)-[a-z0-9]+-/g, '$1-')
    for (const id of ['faDrawing', 'spyVote', 'trbPlaying', 'woeLater']) expect(stable(id), id).toBe(stable(id))
  })
})
