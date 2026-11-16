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

describe('heat design samples, the full set', () => {
  it('builds the extra situations with the real engine', async () => {
    const { ME: me, endedSample, spinSample, watchingSample, waitingSample, startSample } = await import('./samples')
    const e = endedSample()
    expect(e.phase).toBe('ended')
    expect(e.podium.length).toBe(e.starters)
    expect(watchingSample().players[me].rank).toBeGreaterThan(0)
    expect(spinSample().turn?.spun).toBeGreaterThanOrEqual(0)
    const w = waitingSample()
    expect(w.players[me].plan).toBeTruthy()
    expect(Object.values(w.players).some((p) => !p.connected && !p.plan)).toBe(true)
    expect(startSample().round).toBe(1)
  }, 60000)
})
