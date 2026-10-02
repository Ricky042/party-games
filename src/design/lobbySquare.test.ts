import { describe, it, expect } from 'vitest'
import { circleSeats, roleCounts, withLeavers, planchetteLetter } from '../components/botc/lobbyCircleLayout'
import type { CircleSlot } from '../components/botc/lobbyCircleLayout'

const seats = (n: number, me = -1) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, you: i === me }))
const ids = (slots: CircleSlot[]) => slots.map(s => (s.kind === 'player' ? s.seat.id : 'open'))

describe('the Clocktower lobby circle', () => {
  it('starts with you at the bottom and goes on in seat order', () => {
    expect(ids(circleSeats(seats(5, 2), 0))).toEqual(['p3', 'p4', 'p5', 'p1', 'p2'])
  })

  it('puts the open chairs between the last player and the first', () => {
    expect(ids(circleSeats(seats(7, 2), 3))).toEqual(['p3', 'p4', 'p5', 'p6', 'p7', 'open', 'open', 'open', 'p1', 'p2'])
  })

  it('puts them at the end when the first seat is yours, or you are not seated', () => {
    expect(ids(circleSeats(seats(3, 0), 2))).toEqual(['p1', 'p2', 'p3', 'open', 'open'])
    expect(ids(circleSeats(seats(3), 2))).toEqual(['p1', 'p2', 'p3', 'open', 'open'])
  })

  it('keeps each player’s seat-order index, so a drag maps back to seatOrder', () => {
    const slots = circleSeats(seats(6, 4), 4)
    const orders = slots.filter(s => s.kind === 'player').map(s => (s as Extract<CircleSlot, { kind: 'player' }>).order)
    expect(orders).toEqual([4, 5, 0, 1, 2, 3])
  })

  it('deals the counts from the setup chart, and none outside 5 to 15', () => {
    expect(roleCounts(7)?.map(c => c.n)).toEqual([5, 0, 1, 1])
    expect(roleCounts(15)?.map(c => c.n)).toEqual([9, 2, 3, 1])
    expect(roleCounts(4)).toBe(null)
  })
})

describe('the séance, round 9', () => {
  it('keeps a player who has just left in their seat, marked leaving, until the circle closes up', () => {
    const now = seats(4).filter(s => s.id !== 'p3')
    const shown = withLeavers(now, [{ seat: { id: 'p3', name: 'P3', you: true }, after: 'p2' }])
    expect(shown.map(s => s.id)).toEqual(['p1', 'p2', 'p3', 'p4'])
    expect(shown[2]).toMatchObject({ leaving: true, you: false })
    expect(withLeavers(seats(2), [{ seat: { id: 'p0', name: 'P0' }, after: null }]).map(s => s.id)).toEqual(['p0', 'p1', 'p2'])
    expect(withLeavers(seats(2), [{ seat: { id: 'p9', name: 'P9' }, after: 'gone' }]).map(s => s.id)).toEqual(['p1', 'p2', 'p9'])
  })

  it('sends the planchette to the newcomer’s initial, or to YES', () => {
    expect(planchetteLetter('theo')).toBe('T')
    expect(planchetteLetter('  Ana')).toBe('A')
    expect(planchetteLetter('Émile')).toBe('YES')
    expect(planchetteLetter('7even')).toBe('YES')
  })
})
