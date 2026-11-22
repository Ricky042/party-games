// The replay's sounds are timed from the picture (FxLayer.tsx, u/w.css), and the track's mood follows the race.

import { describe, expect, it } from 'vitest'
import { HEAT_CUES, fxCues, gearPitch, heatStackPitch, raceTier, speedPitch } from './heatCues'

const O = { finishAt: 31, driveMs: 2000, reduced: false }

describe('heat cue timing', () => {
  it('names every cue once', () => {
    expect(new Set(HEAT_CUES).size).toBe(HEAT_CUES.length)
  })

  it('climbs with the gear, the speed card and the Heat pile', () => {
    expect([1, 2, 3, 4].map(gearPitch)).toEqual([0, 3, 5, 8])
    expect(gearPitch(9)).toBe(8)
    expect(speedPitch(3)).toBeGreaterThan(speedPitch(1))
    expect(heatStackPitch(12)).toBe(7)
  })

  it('turns a flip over on the reveal\'s own beats', () => {
    // two skipped cards and the speed card found: a 3
    const cues = fxCues({ k: 'flip', v: [1, 3, 0], cards: ['0', 'H', '3'] }, 0, true, O)
    expect(cues.map(c => [c.cue, c.at])).toEqual([['flipPast', 0], ['flipPast', 260], ['flipTurn', 720], ['speedPop', 1100]])
    expect(cues.slice(-1)[0].pitch).toBe(speedPitch(3))
    // nothing found: only the skipped cards
    expect(fxCues({ k: 'flip', v: [0, 0, 0], cards: ['0', '5'] }, 0, true, O).every(c => c.cue === 'flipPast')).toBe(true)
  })

  it('drives a car with a rev, a pass on a long drive, a brake at the end, and a slipstream when it slipped', () => {
    const long = fxCues({ k: 'move', v: [10, 18, 0, 0, 1], cards: [] }, 0, true, O).map(c => c.cue)
    expect(long).toEqual(['rev', 'slipstream', 'pass', 'brake'])
    const short = fxCues({ k: 'move', v: [10, 12, 0, 0, 0], cards: [] }, 0, false, { ...O, driveMs: 1100 })
    expect(short.map(c => c.cue)).toEqual(['rev', 'brake'])
    expect(short[0].gain).toBeLessThan(1)
  })

  it('crosses the line: the flag for this phone\'s car, a cheer for another', () => {
    expect(fxCues({ k: 'move', v: [28, 32, 0, 0, 0], cards: [] }, 0, true, O).slice(-1)[0].cue).toBe('finish')
    expect(fxCues({ k: 'move', v: [28, 32, 0, 0, 0], cards: [] }, 0, false, O).slice(-1)[0].cue).toBe('carHome')
    expect(fxCues({ k: 'move', v: [31, 33, 0, 0, 0], cards: [] }, 0, true, O).some(c => c.cue === 'finish')).toBe(false)
  })

  it('pays a corner one sizzle a flame, six at most, climbing', () => {
    const cues = fxCues({ k: 'corner', v: [0, 9, 3, 8, 0], cards: [] }, 0, true, O)
    expect(cues[0].cue).toBe('corner')
    const pays = cues.filter(c => c.cue === 'heatPay')
    expect(pays.map(c => c.at)).toEqual([300, 460, 620, 780, 940, 1100])
    expect(pays.map(c => c.pitch)).toEqual([0, 1, 2, 3, 4, 5])
    expect(fxCues({ k: 'corner', v: [0, 3, 4, 0, 5], cards: [] }, 0, true, O)).toEqual([{ cue: 'cornerClean', at: 0, gain: 1 }])
  })

  it('spins out in three beats', () => {
    const spin = { k: 'spin' as const, v: [0, 9, 3, 6, 2, 12, 0, 2, 1, 14], cards: [] }
    expect(fxCues(spin, 0, true, O).map(c => [c.cue, c.at])).toEqual([['spinWarn', 0], ['heatDrain', 500], ['heatDrain', 640]])
    expect(fxCues(spin, 1, true, O).map(c => c.cue)).toEqual(['spin'])
    expect(fxCues(spin, 2, true, O).map(c => [c.cue, c.at])).toEqual([['gearDrop', 0], ['stressIn', 200], ['stressIn', 400]])
  })

  it('plays one sound per event with reduced motion', () => {
    expect(fxCues({ k: 'move', v: [10, 18, 0, 0, 1], cards: [] }, 0, true, { ...O, reduced: true })).toHaveLength(1)
    expect(fxCues({ k: 'flip', v: [1, 3, 0], cards: ['0', '3'] }, 0, true, { ...O, reduced: true })).toHaveLength(1)
  })

  it('reads the track\'s mood from the race', () => {
    expect(raceTier({ phase: 'lobby', leaderLap: 1, laps: 2 })).toBe(0)
    expect(raceTier({ phase: 'draft', leaderLap: 1, laps: 2 })).toBe(0)
    expect(raceTier({ phase: 'plan', leaderLap: 1, laps: 2 })).toBe(1)
    expect(raceTier({ phase: 'resolve', leaderLap: 2, laps: 2 })).toBe(2)
    expect(raceTier({ phase: 'ended', leaderLap: 2, laps: 2 })).toBe(3)
  })
})
