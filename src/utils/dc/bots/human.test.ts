// Decision 463: the whole buy, the odds on hidden draws, and what a seat can know of its foes.
import { describe, expect, it } from 'vitest'
import type { DcCard, DcState } from '../../../types/dc'
import { answerNext, buildDcPlayer, buildInitialDcState, setDcBaseOptions, startDc } from '../../dcLogic'
import { cardOf } from '../core'
import { BUY_EVALS, determinize, planBuys, type BuyCtx, type BuyOption } from './expert'
import { viewOf } from './view'

const ctx = (power: number): BuyCtx => ({ phase: 1, players: 4, power, svLeft: 5, owned: [], hero: '', lead: 0, svLosing: false })
const card = (id: string, price: number): BuyOption => ({ id, price, move: { kind: 'end' } as never, card: { ...cardOf('punch'), id, cost: price } as DcCard })
const vp: BuyOption = { id: 'vp', price: 3, move: { kind: 'end' } as never }
const stop: BuyOption = { id: 'stop', price: 0, move: { kind: 'end' } as never }

describe('planBuys', () => {
  const table = (vals: Record<string, number>) => (o: BuyOption) => vals[o.id] ?? 0
  it('two 4s beat one 8 when they are worth more together, and the 8 wins when it is worth more', () => {
    const opts = [card('a4', 4), card('b4', 4), card('c8', 8), stop]
    const two = planBuys(opts, ctx(8), 0, table({ a4: 0.03, b4: 0.025, c8: 0.04 }), 0)!
    expect(two.total).toBeCloseTo(0.055)
    expect(opts[two.pick].id).toBe('a4')
    const one = planBuys(opts, ctx(8), 0, table({ a4: 0.01, b4: 0.01, c8: 0.04 }), 0)!
    expect(opts[one.pick].id).toBe('c8')
  })
  it('a cheap card and Victory Points, as many as there are and the Power allows', () => {
    const opts = [card('a2', 2), vp, stop]
    expect(planBuys(opts, ctx(8), 5, table({ a2: 0.01, vp: 0.02 }), 0)!.total).toBeCloseTo(0.05)
    expect(planBuys(opts, ctx(8), 1, table({ a2: 0.01, vp: 0.02 }), 0)!.total).toBeCloseTo(0.03)
  })
  it('never spends more than the Power; nothing worth having means stop; the follow-up slope comes off each item', () => {
    const opts = [card('a6', 6), card('b6', 6), stop]
    expect(planBuys(opts, ctx(7), 0, table({ a6: 0.03, b6: 0.03 }), 0)!.total).toBeCloseTo(0.03)
    expect(planBuys(opts, ctx(7), 0, table({ a6: -0.01, b6: -0.01 }), 0)!.pick).toBe(-1)
    // with 1 Power left after a 6, powerLeft = 1/8 of the slope is taken off
    expect(planBuys(opts, ctx(7), 0, table({ a6: 0.03 }), 0.08)!.total).toBeCloseTo(0.03 - 0.01)
  })
  it('later items see the deck as it would be after the earlier ones', () => {
    const seen: number[] = []
    planBuys([card('a1', 1), card('b1', 1), stop], ctx(2), 0, (_o, x) => { seen.push(x.owned.length); return 0.01 }, 0)
    expect(seen).toContain(1)
  })
  it('gives up (null: the single best, as before) past its budget', () => {
    const opts = Array.from({ length: 40 }, (_, i) => card(`c${i}`, 1))
    expect(planBuys(opts, ctx(4), 0, () => 0.01, 0)).toBeNull()
    expect(BUY_EVALS).toBeGreaterThan(50)
  })
})

function game(n: number): DcState {
  let st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dan'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  st = setDcBaseOptions(st, { wol: true }) as DcState
  st = startDc(st, 11) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  return st
}

describe('what a seat knows', () => {
  it('a foe is seen as a set of cards: the same view whatever its deck order or what is in its hand', () => {
    const st = game(3)
    const q = st.players.p1
    const all = [...q.deck, ...q.hand]
    const other: DcState = { ...st, players: { ...st.players, p1: { ...q, hand: all.slice(-q.hand.length).reverse(), deck: all.slice(0, q.deck.length).reverse() } } }
    const a = viewOf(st, 'p0', 'wol').players[1], b = viewOf(other, 'p0', 'wol').players[1]
    expect(a.owned).toEqual(b.owned)
    expect(a.vp).toBe(b.vp)
  })
  it('a guess at my deck keeps its cards, is the same each time, and never reads the real order or the game seed', () => {
    const st = game(2)
    const g1 = determinize(st, 'p0', 0), g2 = determinize(st, 'p0', 0)
    expect(g1.players.p0.deck).toEqual(g2.players.p0.deck)
    expect([...g1.players.p0.deck].sort()).toEqual([...st.players.p0.deck].sort())
    const shuffled: DcState = { ...st, seed: st.seed + 1, players: { ...st.players, p0: { ...st.players.p0, deck: [...st.players.p0.deck].reverse() } } }
    expect([...determinize(shuffled, 'p0', 0).players.p0.deck].sort()).toEqual([...g1.players.p0.deck].sort())
    expect(determinize(shuffled, 'p0', 0).seed).toBe(g1.seed)
    expect(g1.players.p1).toBe(st.players.p1)
  })
})
