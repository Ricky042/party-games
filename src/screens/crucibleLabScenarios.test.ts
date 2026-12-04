import { describe, expect, it } from 'vitest'
import { CR_SCENARIOS } from './crucibleLabScenarios'
import { normalizeCr } from '../utils/crucible/crucibleLogic'
import { throughFirebase } from '../utils/crucible/crSim'

describe('the Crucible lab', () => {
  it.each(CR_SCENARIOS.map(s => [s.id, s] as const))('builds %s', (_id, s) => {
    const st = s.build()
    expect(st.players.h).toBeTruthy()
    expect(st.players.h.bot).toBeUndefined()
    // survives a trip through Firebase
    expect(normalizeCr(throughFirebase(st)).phase).toBe(st.phase)
  })
})
