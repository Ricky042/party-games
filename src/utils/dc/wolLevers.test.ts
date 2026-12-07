import { afterEach, describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { answerNext, buildDcPlayer, buildInitialDcState, buyCard, playCard, priceOf, setDcBaseOptions, startDc } from '../dcLogic'
import { WL_LEVERS } from './wolLevers'

function table(hand: string[], seed = 7): DcState {
  let st = buildInitialDcState('ROOM', 'p0', 'Ann')
  st.players.p1 = buildDcPlayer('p1', 'Ben', false, 1)
  st.seatOrder.push('p1')
  st = startDc(setDcBaseOptions(st, { wol: true }) as DcState, seed) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  st.turn!.pid = 'p0'
  st.turn!.mem = {}
  for (const pid of st.seatOrder) {
    const p = st.players[pid]
    p.discard = []; p.hand = pid === 'p0' ? hand : []; p.crypt = []; p.locations = []; p.hero = ''
    p.deck = Array.from({ length: 10 }, (_, i) => `punch#${pid}d${i}`)
  }
  return st
}

afterEach(() => Object.assign(WL_LEVERS, { vpPerTurn: 0, vpStep: 0, drawCap: 0 }))

describe('rule levers (default off)', () => {
  it('off, a Victory Point buy leaves turn.mem as it was', () => {
    let st = table([])
    st.turn!.power = 12
    st = buyCard(st, 'p0', { from: 'kick' })!
    expect(st.turn!.mem ?? {}).toEqual({})
  })
  it('vpPerTurn: the next Victory Point is not for sale past the limit', () => {
    WL_LEVERS.vpPerTurn = 2
    let st = table([])
    st.turn!.power = 12
    st = buyCard(st, 'p0', { from: 'kick' })!
    st = buyCard(st, 'p0', { from: 'kick' })!
    expect(priceOf(st, { from: 'kick' })).toBeNull()
    expect(buyCard(st, 'p0', { from: 'kick' })).toBeNull()
  })
  it('vpStep: each Victory Point in a turn costs more than the last', () => {
    WL_LEVERS.vpStep = 1
    let st = table([])
    st.turn!.power = 12
    expect(priceOf(st, { from: 'kick' })).toBe(3)
    st = buyCard(st, 'p0', { from: 'kick' })!
    expect(priceOf(st, { from: 'kick' })).toBe(4)
    st = buyCard(st, 'p0', { from: 'kick' })!
    expect(priceOf(st, { from: 'kick' })).toBe(5)
    expect(st.turn!.power).toBe(12 - 3 - 4)
  })
  it('drawCap: a card\'s draws stop at the cap in your own turn; off, they all happen', () => {
    const play = () => {
      let st = table(['wlMartianManhunter#0', 'wlSupermanE2#0'])
      st = playCard(st, 'p0', 'wlMartianManhunter#0')!
      st = playCard(st, 'p0', 'wlSupermanE2#0')!
      return st.players.p0.hand.length
    }
    expect(play()).toBe(2)
    WL_LEVERS.drawCap = 1
    expect(play()).toBe(1)
  })
  it('all three are off as shipped', () => {
    expect(WL_LEVERS).toEqual({ vpPerTurn: 0, vpStep: 0, drawCap: 0, leadTax: 0, trailCut: 0 })
    const st = table([])
    st.turn!.power = 12
    expect(priceOf(st, { from: 'kick' })).toBe(3)
    expect(buyCard(buyCard(buyCard(st, 'p0', { from: 'kick' })!, 'p0', { from: 'kick' })!, 'p0', { from: 'kick' })).not.toBeNull()
  })
})
