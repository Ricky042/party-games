import { describe, expect, it } from 'vitest'
import type { Advice, AdviceRow } from '../../utils/dc/ml/advice'
import { whyOf } from './hintWhy'

const row = (label: string, p: number, power?: number, kind: 'move' | 'pick' = 'move'): AdviceRow => ({
  move: kind === 'move' ? { kind: 'move', move: { kind: 'end', pid: 'p0' } } : { kind: 'pick', card: 'punch#1' }, label, p, spots: [], ...(power !== undefined ? { power } : {}),
})
const adv = (rows: AdviceRow[], o: Partial<Advice> = {}): Advice => ({ win: 0.3, even: 0.25, rows, ...o })

describe('Why?', () => {
  it('the first row against the second, by Power on a turn', () => {
    const w = whyOf(adv([row('Buy a Kick', 0.5, 6.12), row('End turn', 0.3, 4.8), row('Play Punch', 0.2, 5)]), 0)!
    expect(w.lead).toEqual({ label: 'Buy a Kick', value: '6.1' })
    expect(w.vs).toEqual({ label: 'End turn', value: '4.8', first: false })
    expect(w.gap).toBe('+1.3 Power')
  })
  it('another row against the first', () => {
    const w = whyOf(adv([row('Buy a Kick', 0.5, 6.1), row('End turn', 0.3, 4.8), row('Play Punch', 0.2, 5)]), 2)!
    expect(w.vs).toEqual({ label: 'Buy a Kick', value: '6.1', first: true })
    expect(w.gap).toBe('−1.1 Power')
  })
  it('a question by percent', () => {
    const w = whyOf(adv([row('Devour Punch', 0.62, undefined, 'pick'), row('Skip', 0.3, undefined, 'pick')]), 0)!
    expect(w.turn).toBe(false)
    expect(w.lead.value).toBe('62%')
    expect(w.gap).toBe('+32%')
  })
  it('nothing for one row, an only move, or a turn without its Power yet', () => {
    expect(whyOf(adv([row('End turn', 1, 3)]), 0)).toBeNull()
    expect(whyOf(adv([row('A', 0.5, 3), row('B', 0.5, 2)], { forced: true }), 0)).toBeNull()
    expect(whyOf(adv([row('A', 0.5, 3), row('B', 0.5)]), 0)).toBeNull()
    expect(whyOf(null, 0)).toBeNull()
  })
})
