import { describe, expect, it } from 'vitest'
import type { SkullGameState } from '../types/skull'
import {
  buildInitialSkullState, buildSkullPlayer, flipCoasterUpdate, nextRoundUpdate, ownSkullPenaltyUpdate, passBidUpdate,
  placeCoasterUpdate, poolRemove, raiseBidUpdate, startBidUpdate, startRound,
} from './skullLogic'

/** Three seats (a, b, c), round one, a to place. */
function table(): SkullGameState {
  const st = buildInitialSkullState('ROOM', 'a', 'A')
  for (const [i, id] of ['b', 'c'].entries()) {
    st.players[id] = buildSkullPlayer(id, id.toUpperCase(), false, i + 1)
    st.seatOrder.push(id)
  }
  return { ...st, ...startRound(st, 'a') } as SkullGameState
}
const apply = (gs: SkullGameState, u: Record<string, unknown>): SkullGameState => {
  const n = structuredClone(gs) as unknown as Record<string, unknown>
  for (const [k, v] of Object.entries(u)) {
    const parts = k.split('/')
    let o = n
    for (const p of parts.slice(0, -1)) o = o[p] as Record<string, unknown>
    o[parts[parts.length - 1]] = v
  }
  return n as unknown as SkullGameState
}
/** everyone places a rose, twice around (a, b, c have two each on the table), a to move */
function placed(): SkullGameState {
  let gs = table()
  for (const id of ['a', 'b', 'c', 'a', 'b', 'c']) gs = apply(gs, placeCoasterUpdate(gs, id, 'flower')!)
  return gs
}

describe('placing', () => {
  it('moves a coaster from hand to stack and passes the turn', () => {
    const gs = table()
    const u = placeCoasterUpdate(gs, 'a', 'skull')!
    expect(u['players/a/hand']).toEqual(['flower', 'flower', 'flower'])
    expect(u['players/a/stack']).toEqual(['skull'])
    expect(u.currentTurnId).toBe('b')
  })
  it('refuses out of turn, with a coaster not in hand, or when eliminated', () => {
    const gs = table()
    expect(placeCoasterUpdate(gs, 'b', 'flower')).toBeNull()
    let g = apply(gs, placeCoasterUpdate(gs, 'a', 'skull')!)
    g = { ...g, currentTurnId: 'a' }
    expect(placeCoasterUpdate(g, 'a', 'skull')).toBeNull()
    expect(placeCoasterUpdate(apply(gs, { 'players/a/eliminated': true }), 'a', 'flower')).toBeNull()
  })
})

describe('bidding', () => {
  it('opens a bid, resets passes and moves on', () => {
    const gs = placed()
    const u = startBidUpdate(gs, 'a', 2)!
    expect(u).toMatchObject({ phase: 'bidding', currentBid: 2, highBidderId: 'a', currentTurnId: 'b', 'players/b/passed': false })
  })
  it('refuses a bid of nothing, too many, or with nothing on your stack', () => {
    const gs = placed()
    expect(startBidUpdate(gs, 'a', 0)).toBeNull()
    expect(startBidUpdate(gs, 'a', 7)).toBeNull()
    expect(startBidUpdate(table(), 'a', 1)).toBeNull()
  })
  it('flips straight away when the bid is every coaster', () => {
    const gs = placed()
    expect(startBidUpdate(gs, 'a', 6)).toMatchObject({ phase: 'flipping', highBidderId: 'a', currentTurnId: 'a', flippedCounts: { a: 0, b: 0, c: 0 } })
  })
  it('raises, and refuses a raise that is not higher', () => {
    let gs = placed()
    gs = apply(gs, startBidUpdate(gs, 'a', 2)!)
    expect(raiseBidUpdate(gs, 'b', 2)).toBeNull()
    expect(raiseBidUpdate(gs, 'b', 3)).toMatchObject({ currentBid: 3, highBidderId: 'b', currentTurnId: 'c' })
    expect(raiseBidUpdate(gs, 'b', 6)).toMatchObject({ phase: 'flipping' })
    expect(raiseBidUpdate(gs, 'c', 3)).toBeNull()
  })
  it('passes, and the high bidder flips once all others have passed', () => {
    let gs = placed()
    gs = apply(gs, startBidUpdate(gs, 'a', 2)!)
    const u1 = passBidUpdate(gs, 'b')!
    expect(u1).toMatchObject({ 'players/b/passed': true, currentTurnId: 'c' })
    gs = apply(gs, u1)
    expect(passBidUpdate(gs, 'c')).toMatchObject({ phase: 'flipping', currentTurnId: 'a', flippedCounts: { a: 0, b: 0, c: 0 } })
    expect(passBidUpdate(gs, 'b')).toBeNull()
  })
})

describe('flipping', () => {
  function flipping(): SkullGameState {
    let gs = placed()
    gs = apply(gs, startBidUpdate(gs, 'a', 3)!)
    gs = apply(gs, passBidUpdate(gs, 'b')!)
    return apply(gs, passBidUpdate(gs, 'c')!)
  }
  it('makes you flip your own stack first', () => {
    const gs = flipping()
    expect(flipCoasterUpdate(gs, 'a', 'b')).toBeNull()
    expect(flipCoasterUpdate(gs, 'b', 'a')).toBeNull()
    expect(flipCoasterUpdate(gs, 'a', 'a')).toEqual({ flippedCounts: { a: 1, b: 0, c: 0 } })
  })
  it('wins the round on the last rose and gives a token; two tokens win the game', () => {
    let gs = flipping()
    gs = apply(gs, flipCoasterUpdate(gs, 'a', 'a')!)
    gs = apply(gs, flipCoasterUpdate(gs, 'a', 'a')!)
    const u = flipCoasterUpdate(gs, 'a', 'b')!
    expect(u).toMatchObject({ phase: 'roundEnd', roundResult: 'success', roundWinnerId: 'a', 'players/a/tokens': 1 })
    expect(u.winner).toBeUndefined()
    expect(flipCoasterUpdate(apply(gs, { 'players/a/tokens': 1 }), 'a', 'b')).toMatchObject({ winner: 'a' })
  })
  it('your own skull is a penalty you choose', () => {
    let gs = placed()
    gs = apply(gs, { 'players/a/stack': ['flower', 'skull'] })
    gs = apply(gs, startBidUpdate(gs, 'a', 2)!)
    gs = apply(gs, passBidUpdate(gs, 'b')!)
    gs = apply(gs, passBidUpdate(gs, 'c')!)
    const u = flipCoasterUpdate(gs, 'a', 'a')!
    expect(u).toMatchObject({ roundResult: 'skull', skullOwnerId: 'a', ownSkullPenaltyPending: true })
    const g2 = apply(gs, u)
    expect(ownSkullPenaltyUpdate(g2, 'a', 'flower')).toEqual({ 'players/a/lostCoaster': 'flower', 'players/a/eliminated': false, ownSkullPenaltyPending: false })
  })
  it('someone else’s skull costs a random coaster from your pool, recorded not taken', () => {
    let gs = flipping()
    gs = apply(gs, { 'players/b/stack': ['flower', 'skull'] })
    gs = apply(gs, flipCoasterUpdate(gs, 'a', 'a')!)
    gs = apply(gs, flipCoasterUpdate(gs, 'a', 'a')!)
    const u = flipCoasterUpdate(gs, 'a', 'b', () => 0)!
    expect(u).toMatchObject({ roundResult: 'skull', skullOwnerId: 'b', 'players/a/lostCoaster': 'flower', 'players/a/eliminated': false })
    expect(u['players/a/hand']).toBeUndefined()
  })
})

describe('the next round', () => {
  it('returns every coaster to hand, drops the lost one and starts with the challenger', () => {
    let gs = placed()
    gs = apply(gs, { phase: 'roundEnd', highBidderId: 'b', 'players/a/lostCoaster': 'skull', 'players/a/hand': ['skull'] })
    const u = nextRoundUpdate(gs)!
    expect(u).toMatchObject({ phase: 'placing', round: 2, currentTurnId: 'b', roundStarterId: 'b', currentBid: 0, highBidderId: '' })
    expect(u['players/a/hand']).toEqual(['flower', 'flower'])
    expect(u['players/a/stack']).toEqual([])
    expect(u['players/a/lostCoaster']).toBeNull()
    expect(u['players/b/hand']).toHaveLength(4)
  })
  it('does nothing once someone has won', () => {
    expect(nextRoundUpdate({ ...table(), winner: 'a' })).toBeNull()
  })
  it('ends the game on the most wins when nobody is left', () => {
    let gs = apply(table(), { phase: 'roundEnd', 'players/b/tokens': 1 })
    for (const id of ['a', 'b', 'c']) gs = apply(gs, { [`players/${id}/eliminated`]: true })
    expect(nextRoundUpdate(gs)).toEqual({ winner: 'b' })
  })
  it('refuses moves outside their phase', () => {
    const gs = table()
    expect(raiseBidUpdate(gs, 'a', 2)).toBeNull()
    expect(passBidUpdate(gs, 'a')).toBeNull()
    expect(ownSkullPenaltyUpdate(gs, 'a', 'flower')).toBeNull()
    expect(nextRoundUpdate(gs)).toBeNull()
  })
  it('poolRemove takes from hand first, then stack, else anything', () => {
    expect(poolRemove(['flower', 'skull'], ['flower'], 'skull').newHand).toEqual(['flower'])
    expect(poolRemove([], ['flower', 'skull'], 'skull').newStack).toEqual(['flower'])
    expect(poolRemove(['flower'], [], 'skull').newHand).toEqual([])
  })
})
