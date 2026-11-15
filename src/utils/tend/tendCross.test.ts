import { describe, expect, it } from 'vitest'
import { CARGO_AREAS, FARM_AREAS } from '../../data/tend/sheets'
import { areaScopes, payment } from './tendCross'

const all = [...FARM_AREAS, ...CARGO_AREAS]
const byId = (id: string) => all.find((a) => a.id === id)!
const badge = (group: string) => CARGO_AREAS.find((a) => a.badge?.group === group)!

describe('tend crossing', () => {
  it('scopes: projects, generalist, fishing-farming; the farm sheet has none', () => {
    expect(areaScopes(byId('p-wood'))).toEqual(['projects'])
    expect(areaScopes(badge('generalist'))).toEqual(['generalist'])
    expect(areaScopes(badge('fishing'))).toEqual(['fishing-farming'])
    expect(areaScopes(badge('plants'))).toEqual(['fishing-farming'])
    expect(areaScopes(badge('woods'))).toEqual([])
    expect(areaScopes(byId('trellis'))).toEqual([])
  })
  it('pays with the good, then a wild on a badge, then a matching token; never with nothing', () => {
    const b = badge('generalist')
    expect(payment(['coin', 'wood'], byId('p-wood'), 'wood')).toEqual({ index: 1, kind: 'good' })
    expect(payment(['wild'], b, 'wood')).toEqual({ index: 0, kind: 'wild' })
    expect(payment(['wild'], b, 'coin')).toBeNull()
    expect(payment(['wild'], byId('p-wood'), 'wood')).toBeNull() // not a badge
    expect(payment(['x:generalist'], b, 'wood')).toEqual({ index: 0, kind: 'token' })
    expect(payment(['x:projects'], b, 'wood')).toBeNull()
    expect(payment([], b, 'wood')).toBeNull()
  })
})
