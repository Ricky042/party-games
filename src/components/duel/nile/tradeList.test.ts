import { describe, it, expect } from 'vitest'
import { buildDuelPlayer, buildInitialDuelState } from '../../../utils/duelLogic'
import type { DuelState } from '../../../types/duel'
import { tradeList } from './tradeList'

function game(): DuelState {
  const st = buildInitialDuelState('ABCDEF', 'eric', 'Eric')
  st.players.ana = buildDuelPlayer('ana', 'Ana', false)
  ;(st.seatOrder as string[]).push('ana')
  return st
}

describe('tradeList', () => {
  it('is 2 each for an empty city', () => {
    const t = tradeList(game(), 'eric')!
    expect(Object.values(t.prices)).toEqual([2, 2, 2, 2, 2])
    expect(t.fixed).toEqual([])
  })
  it('adds 1 per resource the city makes to what the other player pays', () => {
    const st = game()
    st.players.eric.city = ['lumberYard', 'lumberYard']
    const t = tradeList(st, 'eric')!
    expect(t.prices.wood).toBe(4)
    expect(t.prices.clay).toBe(2)
    expect(t.ownPrices.wood).toBe(2)
  })
  it('shows a trading post as a fixed 1 for its owner only', () => {
    const st = game()
    st.players.eric.city = ['woodReserve']
    const t = tradeList(st, 'eric')!
    expect(t.fixed).toEqual(['wood'])
    expect(t.ownPrices.wood).toBe(1)
    expect(t.prices.wood).toBe(2)
    expect(tradeList(st, 'ana')!.prices.wood).toBe(1)
  })
})
