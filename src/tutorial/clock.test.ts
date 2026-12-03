import { describe, expect, it } from 'vitest'
import { freeze, isDeadline, onClock, thaw } from './clock'

describe('the tutorial clock', () => {
  const now = 1_800_000_000_000
  const st = { a: { nightTimerEndsAt: now + 5000, n: 3 }, list: [{ voteDeadlineAt: now - 10 }, { x: 1 }], timerEndsAt: null as number | null }

  it('knows deadline keys', () => {
    expect(isDeadline('nightTimerEndsAt')).toBe(true)
    expect(isDeadline('voteDeadlineAt')).toBe(true)
    expect(isDeadline('createdAt')).toBe(false)
  })
  it('freezes wall-clock deadlines to ms left, floored at 0, leaving the rest', () => {
    const f = freeze(st, now)
    expect(f.a).toEqual({ nightTimerEndsAt: 5000, n: 3 })
    expect(f.list[0].voteDeadlineAt).toBe(0)
    expect(f.list[1]).toEqual({ x: 1 })
    expect(f.timerEndsAt).toBeNull()
  })
  it('thaws frozen deadlines to now + left, and freezing twice changes nothing', () => {
    const f = freeze(st, now)
    expect(freeze(f, now)).toEqual(f)
    expect(thaw(f, now + 99).a.nightTimerEndsAt).toBe(now + 99 + 5000)
    expect(freeze(thaw(f, now), now)).toEqual(f)
  })
  it('onClock runs the rule on the thawed table and freezes the result', () => {
    const f = freeze(st, now)
    const out = onClock(f, t => ({ ...t, a: { ...t.a, nightTimerEndsAt: t.a.nightTimerEndsAt + 1000 } }))!
    expect(out.a.nightTimerEndsAt).toBeGreaterThan(5900)
    expect(out.a.nightTimerEndsAt).toBeLessThan(6100)
    expect(onClock(f, () => null)).toBeNull()
  })
})
