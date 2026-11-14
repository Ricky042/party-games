// The Surveil row's FLIP reads where each card is inside the screen, so the screen itself turning in (sliding over
// from the side) is not a card moving: it slid in a second time when the deal ended (the user, 2026-11-14).
import { describe, expect, it } from 'vitest'
import { boxIn, flipDelta } from './bnMotion'

describe('Surveil FLIP: places inside the screen', () => {
  const card = { left: 12, top: 226, width: 114, height: 226 }
  it('a card that stays put while the whole screen slides in has not moved', () => {
    const still = boxIn(card, { left: 0, top: 0 })
    const midTurn = boxIn({ ...card, left: card.left + 390 }, { left: 390, top: 0 })
    expect(flipDelta(still, midTurn)).toBeNull()
  })
  it('a card moved within the screen arcs from its old place', () => {
    const was = boxIn(card, { left: 0, top: 0 })
    const now = boxIn({ ...card, left: card.left + 126 }, { left: 0, top: 0 })
    expect(flipDelta(was, now)).toEqual({ dx: -126, dy: 0 })
  })
  it('a new card has nowhere to come from', () => {
    expect(flipDelta(undefined, card)).toBeNull()
  })
})
