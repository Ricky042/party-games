import { describe, expect, it } from 'vitest'
import { crPlayAgain } from './crRoom'
import { playGame } from './crSim'

describe('crPlayAgain', () => {
  it('only takes a finished game back to its lobby', () => {
    const { st } = playGame(['medium', 'easy', 'medium'], 11)
    expect(st.phase).toBe('over')
    const again = crPlayAgain(st, 99)!
    expect(again.phase).toBe('lobby')
    expect(again.seatOrder).toEqual(st.seatOrder)
    expect(again.settings).toEqual(st.settings)
    expect(again.createdAt).toBe(st.createdAt)
    expect(again.players.bot1.bot).toBe(st.players.bot1.bot)
    expect(Object.values(again.players).every(p => p.delivered.length === 0 && p.hand.length === 0)).toBe(true)
    expect(crPlayAgain(again)).toBeNull()
  })
})
