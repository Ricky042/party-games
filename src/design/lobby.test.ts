import { describe, it, expect } from 'vitest'
import { openSeatCount } from './components/Lobby'

describe('lobby open seats', () => {
  it('fills the current row of 5', () => {
    expect(openSeatCount(7, 5, 15)).toBe(3)
    expect(openSeatCount(10, 5, 15)).toBe(0)
  })

  it('shows at least enough seats to reach the minimum', () => {
    expect(openSeatCount(1, 5, 15)).toBe(4)
    expect(openSeatCount(2, 6, 30)).toBe(4)
  })

  it('never goes past the maximum', () => {
    expect(openSeatCount(4, 2, 6)).toBe(1)
    expect(openSeatCount(6, 2, 6)).toBe(0)
  })
})
