import { describe, expect, it } from 'vitest'
import type { Row, SeatRow } from '../pool'
import { cellOf, countWeights, dealOf, excessTable, guards, jOf, jOver, leadOf, normOf, spreadOf, summarize, type Deal } from './objective'

const seat = (w: number, vp: number, e: [number, number, number], extra: Partial<SeatRow> = {}): SeatRow => ({ b: 'x', h: 'h', w, vp, vb: 0, sv: 0, pos: 0, e, ...extra })
const row = (g: number, seats: SeatRow[], over: Partial<Row> = {}): Row => ({ g, n: seats.length, seed: 1, end: 'normal', turns: seats.length * 15, moves: 0, s: seats, ...over })
const deal = (over: Partial<Deal> = {}): Deal => ({ k: '4:0', n: 4, sp: 0.4, ld: 0.2, es: 0, fl: 0.5, f2: 1.2, rd: 15, bad: 0, iss: 0, big: 0.2, pk: 20, bv: 0.1, ...over })

describe('objective', () => {
  it('spread is the sd of n·vp/Σvp, 0 when nobody scored', () => {
    expect(spreadOf([0, 0, 0, 0])).toBe(0)
    expect(spreadOf([5, 5, 5, 5])).toBe(0)
    expect(spreadOf([10, 0])).toBeCloseTo(1, 9)
    expect(spreadOf([3, 1])).toBeCloseTo(0.5, 9)
  })
  it('lead is the leader\'s win share against fair, ties share', () => {
    expect(leadOf([9, 1, 1, 1], [1, 0, 0, 0])).toBeCloseTo(1, 9)
    expect(leadOf([9, 1, 1, 1], [0, 1, 0, 0])).toBeCloseTo(-1 / 3, 9)
    // two seats tie for the lead: the mean of their shares
    expect(leadOf([5, 5, 1, 1], [1, 0, 0, 0])).toBeCloseTo((0.5 - 0.25) / 0.75, 9)
    expect(leadOf([3, 3, 3, 3], [1, 0, 0, 0])).toBeCloseTo(0, 9)
  })
  it('a deal from a row', () => {
    const d = dealOf(row(7, [seat(1, 30, [10, 8, 3]), seat(0, 20, [4, 4, 1]), seat(0, 10, [3, 2, 1]), seat(0, 0, [1, 1, 1])]))
    expect(d.k).toBe('4:7')
    expect(d.ld).toBeCloseTo(1, 9)
    expect(d.fl).toBe(1)
    expect(d.f2).toBeCloseTo(1.5, 9)
    expect(d.rd).toBe(15)
  })
  it('J is 1.00 on its own baseline and reweights over the counts played', () => {
    const deals = [deal({ k: '4:0', sp: 0.3, ld: 0.1 }), deal({ k: '4:1', sp: 0.5, ld: 0.3 }), deal({ k: '5:0', n: 5, sp: 0.2, ld: 0.2 }), deal({ k: '5:1', n: 5, sp: 0.6, ld: 0.4 })]
    const norm = normOf(deals)
    expect(jOver(deals, norm)).toBeCloseTo(1, 9)
    expect(jOf(deals[0], norm)).toBeCloseTo(0.5 * 0.3 / 0.4 + 0.5 * 0.1 / 0.2, 9)
    const w = countWeights([4, 5])
    expect(w[4]).toBeCloseTo(0.5, 9)
    expect(countWeights([3, 4, 5])[3]).toBeCloseTo(0.15 / 0.95, 9)
  })
  it('tallies early buys and their excess over same-cost peers', () => {
    const buys = (id: string): SeatRow['st'] => ({ turns: 8, peakPower: 5, peakDraws: 2, peakMoves: 3, powerTotal: 20, draws: 3, buys: [[2, id, 4]], called: -1, conds: {} })
    const rows = Array.from({ length: 40 }, (_, g) => row(g, [seat(1, 9, [5, 4, 1], { st: buys('wlA') }), seat(0, 3, [2, 3, 1], { st: buys('wlB') })], { off: { wlA: 4, wlB: 4 } }))
    const cell = cellOf(rows, id => (id === 'wlA' || id === 'wlB' ? 3 : 2))
    expect(cell.cards.wlA).toEqual([160, 40, 40, 80, 160, 3])
    const t = excessTable(cell.cards)
    expect(t.wlA.excess).toBeGreaterThan(0)
    expect(t.wlB.excess).toBeLessThan(0)
  })
  it('each guard passes and fails', () => {
    const base = summarize({ deals: [deal(), deal({ k: '4:1' })], cards: { wlA: [100, 50, 30, 36, 50, 3] }, heroes: {}, pos: {} }, normOf([deal()]))
    expect(guards(base, base, base, ['wlA'])).toEqual([])
    expect(guards({ ...base, bad: 0.05 }, base, base)).toContain('stall+error')
    expect(guards({ ...base, iss: 0.01 }, base, base)).toContain('issues')
    expect(guards({ ...base, rounds: { 4: 21 } }, base, base)).toContain('rounds@4p')
    expect(guards({ ...base, rounds: { 4: 12 } }, base, { ...base, rounds: { 4: 12 } })).toContain('rounds@4p')
    expect(guards({ ...base, bwo: { wlA: 0.01 } }, base, base, ['wlA'])).toContain('dead:wlA')
    expect(guards({ ...base, bwo: { wlZ: 0.9 } }, base, base)).toContain('always:wlZ')
    expect(guards({ ...base, topExcess: base.topExcess + 0.2 }, base, base)).toContain('top-driver')
    expect(guards({ ...base, pk: base.pk * 0.5 }, base, base)).toContain('peak-power')
    expect(guards({ ...base, big: 0 }, base, base)).toContain('big-turns')
    expect(guards({ ...base, heroSd: 0.5 }, base, base)).toContain('hero-spread')
    expect(guards({ ...base, seatSpread: 0.5 }, base, base)).toContain('seat-spread')
  })
})

import { DEAD_BELOW, DEFAULT_W, statsOf, vdOf } from './objective'
const ccDeal = (k: number, cc: Deal['cc'], over: Partial<Deal> = {}): Deal => ({ ...deal({ k: `4:${k}` }), cc, ...over })

describe('card viability', () => {
  it('strength is the early-buy lift shrunk toward 1 by n/(n+200)', () => {
    const deals = Array.from({ length: 100 }, (_x, i) => ccDeal(i, { a: [2, 1, 1, 2] }))
    const st = statsOf(deals).a
    expect(st.eb).toBe(100)
    expect(st.lift).toBeCloseTo(2, 9)
    expect(st.str).toBeCloseTo(1 + 1 * (100 / 300), 9)
    expect(st.rate).toBeCloseTo(0.5, 9)
  })
  it('V is the offer-weighted sd of strengths; equal cards give 0', () => {
    const even = statsOf(Array.from({ length: 40 }, (_x, i) => ccDeal(i, { a: [1, 1, 1, 1], b: [1, 1, 1, 1] })))
    expect(vdOf(even).v).toBeCloseTo(0, 9)
    const odd = statsOf(Array.from({ length: 40 }, (_x, i) => ccDeal(i, { a: [1, 1, 1, 3], b: [1, 1, 1, 0] })))
    expect(vdOf(odd).v).toBeGreaterThan(0.1)
  })
  it('D moves smoothly: a card at 5% counts half, at 0% counts fully, over 10% not at all; cards offered rarely are left out', () => {
    const mk = (rate: number) => statsOf(Array.from({ length: 100 }, (_x, i) => ccDeal(i, { a: [1, i < rate * 100 ? 1 : 0, 0, 0] })))
    expect(vdOf(mk(0)).d).toBeCloseTo(1, 9)
    expect(vdOf(mk(0.05)).d).toBeCloseTo(0.5, 9)
    expect(vdOf(mk(0.2)).d).toBe(0)
    expect(vdOf(mk(0.05)).dead).toBe(1)
    expect(vdOf(statsOf([ccDeal(0, { a: [5, 0, 0, 0] })])).cards).toBe(0)
    expect(DEAD_BELOW).toBe(0.1)
  })
  it('J is 1.00 at its own baseline with the four weights', () => {
    const deals = Array.from({ length: 60 }, (_x, i) => ccDeal(i, { a: [2, 1, 1, i % 2 ? 3 : 0.5], b: [2, i % 20 ? 0 : 1, 0, 0] }, { sp: 0.2 + (i % 3) * 0.1, ld: 0.1 + (i % 2) * 0.2 }))
    const norm = normOf(deals, DEFAULT_W)
    expect(jOver(deals, norm)).toBeCloseTo(1, 6)
  })
  it('a seat-spread rise is not a fail unless it is big and not noise; an always-bought card must rise by 5 points', () => {
    const base = summarize(cellOf([], () => 1), normOf([deal()]))
    const mkS = (over: object) => ({ ...base, ...over }) as typeof base
    const orig = mkS({ seatSpread: 0.1, seatSpreadSe: 0.01, bwo: { rf: 0.85 }, rounds: {} })
    expect(guards(mkS({ seatSpread: 0.25, seatSpreadSe: 0.2, bwo: { rf: 0.86 }, rounds: {} }), orig, orig)).toEqual([])
    expect(guards(mkS({ seatSpread: 0.25, seatSpreadSe: 0.01, bwo: { rf: 0.86 }, rounds: {} }), orig, orig)).toEqual(['seat-spread'])
    expect(guards(mkS({ seatSpread: 0.1, seatSpreadSe: 0.01, bwo: { rf: 0.91 }, rounds: {} }), orig, orig)).toEqual(['always:rf'])
  })
})
