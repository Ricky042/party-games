// Tournament: a two-step shift is paid in the car's own reveal step, and with no Heat to pay it has a fallback.
import { describe, expect, it } from 'vitest'
import { botStep } from './heatBot'
import { beginResolve, normalizeHeat, planAllowed, shiftCost, startRace, submitPlan } from './heatLogic'
import { legalGears } from './heatView'
import { BOT_LEVELS, TRACK_IDS, botGrid, lobbyOf, playRace, seeded, throughFirebase } from './raceSim'
import type { HeatState } from '../../types/heat'

const room = (tournament: boolean) => startRace({ ...lobbyOf(2), settings: { track: 'usa', modules: { ...lobbyOf(2).settings.modules, tournament } } }, seeded(5))!

/** A planning room in which the first car is in `gear` with `engine`, holding speed cards 1..4 and plenty of them. */
function planning(gear: 1 | 2 | 3 | 4, engine: number, tournament = true): { st: HeatState; a: string; b: string } {
  const st = room(tournament)
  const [a, b] = st.order
  st.players[a].gear = gear
  st.players[a].engine = engine
  st.players[a].hand = ['s1', 's2', 's3', 's4', 's1', 's2', 's3']
  st.players[a].deck = ['s1', 's2', 's3', 's4', 's1', 's2', 's3', 's4']
  st.players[a].discard = []
  return { st, a, b }
}

describe('heat Tournament', () => {
  it('a two-step shift is always a legal plan (cost 1, fallback when the engine is empty); off, it is refused without Heat', () => {
    expect(shiftCost({ gear: 1, engine: 0 }, 3)).toBeNull()
    expect(shiftCost({ gear: 1, engine: 0 }, 3, true)).toBe(1)
    expect(legalGears({ gear: 1, engine: 0 }, true).find((g) => g.gear === 3)).toEqual({ gear: 3, heat: 1, fallback: true })
    expect(legalGears({ gear: 1, engine: 3 }, true).find((g) => g.gear === 3)).toEqual({ gear: 3, heat: 1 })
    const hand = ['s1', 's2', 's3', 's4'] as const
    expect(planAllowed({ gear: 1, engine: 0, hand: [...hand] }, 3, ['s1', 's2', 's3'])).toBe(false)
    expect(planAllowed({ gear: 1, engine: 0, hand: [...hand] }, 3, ['s1', 's2', 's3'], true)).toBe(true)
  })
  it('the shift is not paid at the reveal of every car: it waits for the car\'s own turn, and then pays 1 Heat', () => {
    const { st, a, b } = planning(1, 4)
    st.players[b].gear = 1
    const planned = submitPlan(submitPlan(st, a, 3, ['s1', 's2', 's3'])!, b, 1, [st.players[b].hand[0]])!
    const r = beginResolve(planned, seeded(1))!
    // whoever is first in the order moves first: the other car has not paid yet
    const other = r.turn!.pid === a ? b : a
    if (r.turn!.pid === a) expect(r.players[a].engine).toBe(3)
    else { expect(r.players[a].shiftFrom).toBe(1); expect(r.players[a].engine).toBe(4) }
    expect(r.players[other]).toBeDefined()
    expect(normalizeHeat(throughFirebase(r))).toEqual(r)
  })
  it('with the engine empty, shifting up discards a random played card at the reveal', () => {
    const { st, a, b } = planning(1, 0)
    st.order = [a, b]
    const planned = submitPlan(submitPlan(st, a, 3, ['s1', 's2', 's3'])!, b, 1, [st.players[b].hand[0]])!
    const r = beginResolve(planned, seeded(2))!
    // the first car in the order is a (set above is by race order; find who moved first)
    const p = r.players[a]
    if (r.turn?.pid === a) {
      expect(p.played).toHaveLength(2)
      expect(p.discard).toHaveLength(1)
      expect(p.shiftFrom).toBeUndefined()
      expect(p.engine).toBe(0)
    }
  })
  it('with the engine empty, shifting down by two adds a "+" flip and costs nothing', () => {
    const { st, a, b } = planning(3, 0)
    const planned = submitPlan(submitPlan(st, a, 1, ['s2'])!, b, 1, [st.players[b].hand[0]])!
    const r = beginResolve(planned, seeded(3))!
    const first = r.turn!.pid
    if (first === a) {
      expect(r.turn!.plus).toBe(1)
      expect(r.players[a].engine).toBe(0)
      expect(r.turn!.speed).toBeGreaterThanOrEqual(2 + 0) // the card plus one flip (Stress or a speed card)
    }
    expect(r.players[a].gear).toBe(1)
  })
  it('a one-step shift costs nothing and leaves nothing to pay', () => {
    const { st, a, b } = planning(2, 3)
    const planned = submitPlan(submitPlan(st, a, 3, ['s1', 's2', 's3'])!, b, 1, [st.players[b].hand[0]])!
    const r = beginResolve(planned, seeded(4))!
    expect(r.players[a].shiftFrom).toBeUndefined()
    expect(r.players[a].engine).toBe(3)
  })
  it('off, nothing changes: the shift is paid at the start of the reveal and no shiftFrom is written', () => {
    const { st, a, b } = planning(1, 4, false)
    const planned = submitPlan(submitPlan(st, a, 3, ['s1', 's2', 's3'])!, b, 1, [st.players[b].hand[0]])!
    const r = beginResolve(planned, seeded(1))!
    expect(r.players[a].engine).toBe(3)
    expect(r.players[a].shiftFrom).toBeUndefined()
  })
  for (const level of BOT_LEVELS) {
    it(`${level} bots finish whole Tournament races (both tracks, 2 to 6 cars)`, () => {
      for (const track of TRACK_IDS) {
        for (let cars = 2; cars <= 6; cars += 2) {
          const rand = seeded(cars * 71 + level.length)
          const start = botGrid(Array<typeof level>(cars).fill(level), track, rand, { tournament: true })
          const r = playRace(start, rand, (s) => botStep(s, rand), { check: true, roundTrip: 11, legalEvery: 17 })
          expect(r.state.phase).toBe('ended')
        }
      }
    }, 600000)
  }
})
