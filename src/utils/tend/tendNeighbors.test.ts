import { describe, expect, it } from 'vitest'
import { advanceRound, buildInitialTendState, buildTendPlayer, finishRound, normalizeTend, startTend, tendPatch } from './tendLogic'
import { claimGifts, drawOffer, finishNeighbor, giftCard, neighborOf, pendingGifts, pickOffer, swapCard } from './tendNeighbors'
import { rng } from './tendScratch'
import type { TendState } from '../../types/tend'

function table(n: number): TendState {
  let st = buildInitialTendState('ABCD', 'p0', 'Ann')
  for (let i = 1; i < n; i++) st = { ...st, players: { ...st.players, [`p${i}`]: buildTendPlayer(`p${i}`, `P${i}`, false, i) }, seatOrder: [...st.seatOrder, `p${i}`] }
  return startTend(st, rng(5))!
}
/** Fill both places and finish the neighbor phase for a player. */
function fill(st: TendState, id: string, cards?: [string, string]): TendState {
  for (let i = 0; i < 2; i++) {
    if (st.players[id].hand[i]) continue
    st = drawOffer(st, id, rng(9 + i))!
    st = pickOffer(st, id, cards && st.players[id].offer.includes(cards[i]) ? cards[i] : st.players[id].offer[0])!
  }
  return finishNeighbor(st, id)!
}
function toRound2(st: TendState): TendState {
  for (const id of st.seatOrder) {
    st = fill(st, id)
    st = { ...st, players: { ...st.players, [id]: { ...st.players[id], picks: [] } } }
    st = finishRound(st, id)!
  }
  return advanceRound(st, rng(3))!
}

describe('tend neighbor cards', () => {
  it('round 1: draw two, keep one, for each track; the other goes to the discard', () => {
    let st = table(3)
    expect(finishNeighbor(st, 'p0')).toBeNull() // places are empty
    st = drawOffer(st, 'p0', rng(1))!
    expect(st.players.p0.offer).toHaveLength(2)
    expect(drawOffer(st, 'p0', rng(1))).toBeNull() // finish this pick first
    const [a, b] = st.players.p0.offer
    st = pickOffer(st, 'p0', a)!
    expect(st.players.p0.hand).toEqual([a, ''])
    expect(st.table!.neighborDiscard).toContain(b)
    expect(pickOffer(st, 'p0', b)).toBeNull()
    st = fill(st, 'p0')
    expect(st.players.p0.hand.every(Boolean)).toBe(true)
    expect(st.players.p0.nbRound).toBe(1)
  })
  it('gifts a card to the neighbor: crosses boxes now, the neighbor redeems it next round and the giver redraws', () => {
    let st = toRound2(table(3))
    const card = st.players.p1.hand[0] // beside the left track: goes to p1's left neighbor, p0
    expect(neighborOf(st, 'p1', 'left')).toBe('p0')
    const r = giftCard(st, 'p1', 'left')!
    expect(r.goods.length).toBeGreaterThan(0)
    st = r.state
    expect(st.players.p1.hand[0]).toBe('')
    expect(st.players.p1.sheet.left.includes('1')).toBe(true)
    expect(st.players.p1.tray).toEqual(r.goods) // the goods printed in the crossed boxes are in hand
    expect(pendingGifts(st, 'p0')).toEqual([]) // not redeemable until the next neighbor phase
    st = { ...st, table: { ...st.table!, round: 3 } }
    const pend = pendingGifts(st, 'p0')
    expect(pend).toHaveLength(1)
    expect(pend[0]).toMatchObject({ side: 'right', card }) // sits beside p0's right track
    expect(finishNeighbor(st, 'p0')).toBeNull() // claim first
    expect(claimGifts(st, 'p0', { right: 'not-on-the-card' })).toBeNull()
    const claimed = claimGifts(st, 'p0', {})!
    expect(claimed.goods).toHaveLength(1)
    expect(claimed.state.players.p0.tray).toEqual(claimed.goods)
    expect(pendingGifts(claimed.state, 'p0')).toEqual([])
    expect(claimed.state.table!.neighborDiscard).toContain(card)
    expect(finishNeighbor(st, 'p1')).toBeNull() // p1 has an empty place to refill
    const refilled = fill(st, 'p1')
    expect(refilled.players.p1.hand[0]).not.toBe('')
  })
  it('lets you choose either good on an "or" card', () => {
    let st = toRound2(table(2))
    st.players.p0.hand[0] = 'nb-blue-sea-creature-or-yellow-fish'
    st = giftCard(st, 'p0', 'left')!.state
    st = { ...st, table: { ...st.table!, round: 3 } }
    const pend = pendingGifts(st, 'p1')
    expect(pend.map((g) => g.side)).toEqual(['right'])
    expect(claimGifts(st, 'p1', { right: 'yellow-fish' })!.goods).toEqual(['yellow-fish'])
  })
  it('two players are each both neighbors, so both gifts reach the partner', () => {
    let st = toRound2(table(2))
    st = giftCard(st, 'p0', 'left')!.state
    st = giftCard(st, 'p0', 'right')!.state
    st = { ...st, table: { ...st.table!, round: 3 } }
    expect(pendingGifts(st, 'p1').map((g) => g.side).sort()).toEqual(['left', 'right'])
  })
  it('alone, a gift pays the track but nobody redeems it', () => {
    let st = toRound2(table(1))
    const r = giftCard(st, 'p0', 'left')!
    st = { ...r.state, table: { ...r.state.table!, round: 3 } }
    expect(pendingGifts(st, 'p0')).toEqual([])
  })
  it('swaps an unwanted card for a new one, and survives Firebase dropping empty things', () => {
    let st = toRound2(table(2))
    st = { ...st, table: { ...st.table!, round: 3 } }
    const old = st.players.p0.hand[0]
    const swapped = swapCard(st, 'p0', 'left', rng(4))!
    expect(swapped.table!.neighborDiscard).toContain(old)
    expect(swapped.players.p0.hand[0]).not.toBe('')
    const stripped = JSON.parse(JSON.stringify(giftCard(toRound2(table(2)), 'p0', 'left')!.state, (_k, v) => (Array.isArray(v) && !v.length ? undefined : v)))
    const back = normalizeTend(stripped)
    expect(back.players.p0.hand).toHaveLength(2)
    expect(back.players.p0.hand[0]).toBe('')
    expect(back.players.p0.gifted[0]).toContain('@')
    expect(back.players.p0.offer).toEqual([])
  })
  it('patches the table piece by piece', () => {
    const st = table(2)
    const next = drawOffer(st, 'p0', rng(2))!
    expect(Object.keys(tendPatch(st, next)).sort()).toEqual(['players/p0/offer', 'table/neighborDeck'])
  })
})
