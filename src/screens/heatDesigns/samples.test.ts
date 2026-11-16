import { describe, expect, it } from 'vitest'
import { ME, lobbySample, planSample, resolveSample } from './samples'

describe('heat design samples', () => {
  it('builds the three situations', () => {
    expect(Object.keys(lobbySample().players)).toHaveLength(5)
    const p = planSample()
    expect(p.phase).toBe('plan')
    expect(p.players[ME].plan).toBeUndefined()
    expect(p.round).toBeGreaterThanOrEqual(1)
    const r = resolveSample()
    expect(r.phase).toBe('resolve')
    expect(r.turn).toBeTruthy()
  })
})
