import { describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { cinemaBeats } from './EdCinema'

const st = (over: Partial<DcState> & { p0?: Record<string, unknown> }): DcState => ({
  seatOrder: ['p0'], players: { p0: { name: 'Robin', wlTrophies: [], ...(over.p0 ?? {}) } }, superVillains: ['wlbSvLobo#0'], ...over,
} as unknown as DcState)

describe('Emerald Dawn cinema', () => {
  it('says nothing when nothing turned', () => {
    expect(cinemaBeats(st({}), st({}))).toEqual([])
  })
  it('a villain turning face up arrives with his price and Reign', () => {
    const b = cinemaBeats(st({}), st({ superVillains: ['wlbSvDarkseid#0'], wlbSvLast: 'wlbSvDarkseid#0', wlbSvPrice: 12, wlbReign: 3 }))
    expect(b).toHaveLength(1)
    expect(b[0]).toMatchObject({ kind: 'arrive', price: 12, vp: 4, reign: 3 })
  })
  it('a new trophy is a defeat by its owner', () => {
    const b = cinemaBeats(st({}), st({ p0: { wlTrophies: ['wlbSvLobo#0'] }, wlbSvVp: { wlbSvLobo_0: 5 } }))
    expect(b[0]).toMatchObject({ kind: 'defeat', by: 'Robin', vp: 5 })
  })
  it('a commander newly called is a call', () => {
    const b = cinemaBeats(st({}), st({ p0: { wlbCmd: 'wlcPsychoPirate' } }))
    expect(b.map(x => x.kind)).toEqual(['call'])
  })
})
