import { describe, expect, it } from 'vitest'
import { DEFAULTS, nextStep, shouldStop, type RoundProg, type State } from './state'
import { renderRoundSummary } from './report'

const st = (o: Partial<State> = {}): State => ({ version: 1, round: 1, startedAt: '', codeHash: '', config: { ...DEFAULTS }, composite: {}, changes: [], norm: {}, orig: {}, ladders: {}, ruleTried: [], rejected: [], blacklist: [], accepts: 0, history: [], empty: 0, usedMs: 0, ...o })

describe('the tuner steps', () => {
  it('goes through a round in order', () => {
    const p: RoundProg = {}
    expect(nextStep(p, st())).toBe('pre')
    p.pre = true; expect(nextStep(p, st())).toBe('cands')
    p.cands = []; expect(nextStep(p, st())).toBe('r1')
    p.keep1 = []; expect(nextStep(p, st())).toBe('r2')
    p.keep2 = []; expect(nextStep(p, st())).toBe('r3')
    p.resA = {}; expect(nextStep(p, st())).toBe('b')
    p.resB = {}; expect(nextStep(p, st())).toBe('accept')
    p.merged = []; expect(nextStep(p, st())).toBe('done')
  })
  it('verifies the last merge before anything else', () => {
    const s = st({ pending: { prev: {}, changes: [] } })
    expect(nextStep({}, s)).toBe('verify')
    expect(nextStep({ verified: { reverted: null } }, s)).toBe('pre')
  })
  it('stops on STOP, rounds, hours and idle', () => {
    expect(shouldStop(st(), 0, true, false)).toBe('STOP file')
    expect(shouldStop(st({ round: 13 }), 0, false, false)).toMatch(/rounds/)
    expect(shouldStop(st(), 9, false, false)).toMatch(/hours/)
    expect(shouldStop(st({ empty: 2 }), 1, false, true)).toMatch(/nothing/)
    expect(shouldStop(st(), 1, false, false)).toBeNull()
  })
  it('writes a round summary that does not change when written twice', () => {
    expect(renderRoundSummary(1, {}, [], [])).toBe(renderRoundSummary(1, {}, [], []))
  })
})

describe('v2 defaults', () => {
  it('five nerfs and five buffs, rule levers off, the four weights', () => {
    expect(DEFAULTS.cards).toBe(5)
    expect(DEFAULTS.buffs).toBe(5)
    expect(DEFAULTS.rules).toBe(0)
    expect(DEFAULTS.wv + DEFAULTS.wd + DEFAULTS.ws + DEFAULTS.wl).toBeCloseTo(1, 9)
  })
})
