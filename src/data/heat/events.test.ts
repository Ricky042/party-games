import { describe, expect, it } from 'vitest'
import { HEAT_EVENTS, eventsFor } from './events'

describe('heat Event cards (data only, Championship not built)', () => {
  it('10 base events are on; the 8 expansion events stay behind the set filter', () => {
    expect(HEAT_EVENTS).toHaveLength(18)
    expect(eventsFor()).toHaveLength(10)
    expect(eventsFor(true)).toHaveLength(18)
    expect(eventsFor().every((e) => e.set === 'base')).toBe(true)
    expect(new Set(HEAT_EVENTS.map((e) => e.id)).size).toBe(18)
  })
  it('flags what the wiki leaves open', () => {
    expect(HEAT_EVENTS.filter((e) => e.unconfirmed).map((e) => e.id)).toEqual(['record', 'smile'])
  })
})
