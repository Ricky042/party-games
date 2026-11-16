import { describe, expect, it } from 'vitest'
import { botStep } from './heatBot'
import { applyHeatMove } from './heatLogic'
import { legalMoves } from './heatView'
import { botGrid, checkState, playRace, seeded, throughFirebase } from './raceSim'

describe('heat: the race simulator', () => {
  it('drops what Firebase drops', () => {
    expect(throughFirebase({ a: [], b: {}, c: [1], d: { e: [] }, f: 0, g: '' })).toEqual({ c: [1], f: 0, g: '' })
  })
  it('catches a lost card, a negative engine and two cars in one spot', () => {
    const rand = seeded(5)
    const base = botGrid(['medium', 'medium'], 'usa', rand)
    expect(() => checkState(base, base)).not.toThrow()
    const lost = JSON.parse(JSON.stringify(base)) as typeof base
    lost.players[lost.seatOrder[0]].hand.pop()
    expect(() => checkState(lost, base)).toThrow()
    const neg = JSON.parse(JSON.stringify(base)) as typeof base
    neg.players[neg.seatOrder[0]].engine = -1
    expect(() => checkState(neg, base)).toThrow()
    const shared = JSON.parse(JSON.stringify(base)) as typeof base
    const [a, b] = shared.seatOrder.map((id) => shared.players[id])
    b.dist = a.dist; b.lane = a.lane
    expect(() => checkState(shared, base)).toThrow()
  })
  it('plays a bot race with every invariant checked each step, and every legal move applies', () => {
    const rand = seeded(8)
    const r = playRace(botGrid(['medium', 'hard', 'easy'], 'gb', rand), rand, (s) => botStep(s, rand), { check: true, roundTrip: 1, legalEvery: 1 })
    expect(r.state.phase).toBe('ended')
    expect(r.steps).toBeGreaterThan(100)
  })
  it('lists a plan for every option and nothing for a driver who has planned or is not moving', () => {
    const rand = seeded(2)
    let st = botGrid(['easy', 'easy'], 'usa', rand)
    const id = st.seatOrder[0]
    const [m] = legalMoves(st, id)
    st = applyHeatMove(st, m, rand)!
    expect(legalMoves(st, id)).toEqual([])
    expect(legalMoves(st, 'nobody')).toEqual([])
  })
})
