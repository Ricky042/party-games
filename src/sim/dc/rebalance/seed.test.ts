import { describe, expect, it } from 'vitest'
import type { DcCard } from '../../../types/dc'
import { normInv, rankZ, SeedAcc } from './seed'

const card = (id: string, cost: number, blBack?: string): DcCard => ({ id, name: id, type: 'hero', cost, vp: 1, copies: 1, text: '', ...(blBack ? { blBack } : {}), wl: { colour: 'red', fx: [{ k: 'power', n: 1 }] } })
const deck = [card('A', 3, 'BlA'), card('B', 3), card('C', 3)]

describe('seed', () => {
  it('normal quantiles and rank z', () => {
    expect(normInv(0.5)).toBeCloseTo(0, 6)
    expect(normInv(0.975)).toBeCloseTo(1.95996, 3)
    const z = rankZ({ x: 1, y: 5, z: 3 })
    expect(z.y).toBeGreaterThan(z.z); expect(z.z).toBeGreaterThan(z.x)
    expect(rankZ({ x: 1, y: 1 })).toEqual({ x: 0, y: 0 })
  })
  it('a card bought early by the seats that win ranks first, a back counts as its front, VP levers go first when bought points dominate', () => {
    const acc = new SeedAcc(deck, [], 4)
    for (let g = 0; g < 60; g++) {
      // seat 0 buys A (as its Black Lantern back half the time) on turn 2 and wins; seat 1 buys B; seat 2 buys C
      acc.addSeat({ p: 3, g, seat: 0, win: 1, vp: 10, buys: [[2, g % 2 ? 'BlA' : 'A', 5], [9, 'vp', 8], [9, 'vp', 8], [9, 'vp', 8], [9, 'vp', 8]] })
      acc.addSeat({ p: 3, g, seat: 1, win: 0, vp: 5, buys: [[2, 'B', 4]] })
      acc.addSeat({ p: 3, g, seat: 2, win: 0, vp: 4, buys: [[2, 'C', 4]] })
      for (let own = 3; own < 6; own++) {
        acc.addTurn({ p: 3, g, seat: 0, own, pw: 14, plays: ['A', 'punch'] })
        acc.addTurn({ p: 3, g, seat: 1, own, pw: 6, plays: ['B'] })
        acc.addTurn({ p: 3, g, seat: 2, own, pw: 6, plays: ['C'] })
      }
    }
    const s = acc.result([{ id: 'A', v: 0.05, se: 0.01 }, { id: 'B', v: 0, se: 0.01 }, { id: 'C', v: -0.02, se: 0.01 }], 'fixture')
    expect(s.cards.map(c => c.id)).toEqual(['A', 'B', 'C'])
    expect(s.cards[0].n).toBe(60)
    expect(s.cards[0].parts.c!).toBeGreaterThan(0)
    expect(s.games).toBe(60)
    expect(s.boughtVpShare).toBeGreaterThan(0.35)
    expect(s.rules.slice(0, 4)).toEqual(['vpCost', 'vpCopies', 'vpPerTurn', 'vpStep'])
  })
})
