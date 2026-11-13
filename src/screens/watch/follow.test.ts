import { describe, it, expect } from 'vitest'
import { FOLLOWING, pick, shownSeat } from './follow'

const order = ['s0', 's1', 's2']

describe('following a turn', () => {
  it('shows the turn seat by default, the first seat when nobody has the turn', () => {
    expect(shownSeat(FOLLOWING, 's2', order)).toBe('s2')
    expect(shownSeat(FOLLOWING, undefined, order)).toBe('s0')
    expect(shownSeat(FOLLOWING, 'gone', order)).toBe('s0')
  })
  it('browsing holds on a picked seat while the turn moves on', () => {
    const f = pick(FOLLOWING, 's0', 's1')
    expect(f.following).toBe(false)
    expect(shownSeat(f, 's1', order)).toBe('s0')
    expect(shownSeat(f, 's2', order)).toBe('s0')
  })
  it('tapping the turn seat goes back to following', () => {
    expect(pick(pick(FOLLOWING, 's0', 's1'), 's1', 's1')).toEqual(FOLLOWING)
  })
  it('a picked seat that left the table falls back to the turn seat', () => {
    expect(shownSeat({ following: false, picked: 's9' }, 's1', order)).toBe('s1')
  })
})
