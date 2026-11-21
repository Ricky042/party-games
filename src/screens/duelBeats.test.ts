import { describe, expect, it } from 'vitest'
import { BEAT_STAGGER_MS, dealCues, rowReflows, settleCues } from './duelBeats'

describe('rowReflows', () => {
  it('is true when a card leaves and others close up', () => expect(rowReflows({ slot: 2, openBefore: [1, 2, 3], openNow: [1, 3] })).toBe(true))
  it('is false when nobody stays', () => expect(rowReflows({ slot: 2, openBefore: [2], openNow: [5, 6] })).toBe(false))
  it('is false when the stayers keep their places', () => expect(rowReflows({ slot: 3, openBefore: [1, 2, 3], openNow: [1, 2, 3] })).toBe(false))
})

describe('settleCues', () => {
  it('staggers flips and rises, adds one reflow and a coin bump', () => {
    const c = settleCues({ slot: 2, openBefore: [1, 2, 3], openNow: [1, 3, 4], flipped: [4, 5], risen: [4], coins: { you: true, them: false } })
    expect(c.filter(x => x.cue === 'flip').map(x => x.at)).toEqual([0, BEAT_STAGGER_MS])
    expect(c.filter(x => x.cue === 'rise')).toHaveLength(1)
    expect(c.filter(x => x.cue === 'reflow')).toHaveLength(1)
    expect(c.filter(x => x.cue === 'coinBump')).toHaveLength(1)
  })
  it('is empty when nothing changed', () => expect(settleCues({ slot: 1, openBefore: [1], openNow: [], flipped: [], risen: [], coins: { you: false, them: false } })).toEqual([]))
})

describe('dealCues', () => {
  it('starts the Age, deals each tile on the deal clock, then one row', () => {
    const c = dealCues({ tiles: 3, base: 500, tileMs: 32 })
    expect(c[0]).toEqual({ at: 0, cue: 'ageStart' })
    expect(c.filter(x => x.cue === 'dealTile').map(x => x.at)).toEqual([500, 532, 564])
    expect(c.filter(x => x.cue === 'dealRow')).toEqual([{ at: 500 + 96 + 120, cue: 'dealRow' }])
  })
})
