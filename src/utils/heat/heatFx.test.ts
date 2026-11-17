import { describe, expect, it } from 'vitest'
import type { HeatCard, HeatState } from '../../types/heat'
import { addBot, beginResolve, buildHeatPlayer, buildInitialHeatState, endReact, heatPatch, normalizeHeat, startRace, submitPlan } from './heatLogic'
import { driveFrames, driveMs, ease } from '../../screens/heat/u/drive'

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

function setUp(hand: HeatCard[], dist: number, engine: number, gear: 1 | 2 | 3 | 4, deck: HeatCard[] = ['u0', 'H', 'X', 's3', 's1']): HeatState {
  let st = buildInitialHeatState('ROOMAA', 'p1', 'Ann')
  st.players.p2 = buildHeatPlayer('p2', 'Bo', false, 1)
  st.seatOrder.push('p2')
  st = startRace(st, seeded())!
  Object.assign(st.players.p1, { dist, lane: 0, gear, engine, hand, deck, discard: [] })
  Object.assign(st.players.p2, { dist: 1, lane: 0 })
  return st
}

describe('heat: the events the phones play back (state.fx)', () => {
  it('a move leaves a move event, a corner paid leaves a corner event', () => {
    let st = setUp(['s4', 's4', 's1', 's1', 's1', 's1', 's1'], 8, 6, 3)
    st = beginResolve(submitPlan(submitPlan(st, 'p1', 3, ['s4', 's4', 's1'])!, 'p2', 1, ['s1'])!, seeded(7))!
    expect(st.turn?.pid).toBe('p1')
    const mv = st.fx.find((e) => e.k === 'move' && e.pid === 'p1')!
    expect(mv.v.slice(0, 2)).toEqual([8, 17])
    st = endReact(st, 'p1')!
    const c = st.fx.find((e) => e.k === 'corner')!
    expect(c.pid).toBe('p1')
    expect(c.v[0]).toBe(0)
    expect(c.v[3]).toBeGreaterThan(0)
    expect(st.fx.map((e) => e.n)).toEqual([...st.fx.map((e) => e.n)].sort((a, b) => a - b))
  })
  it('a Stress flip lists the cards turned over on the way and the speed card last, and goes in the log', () => {
    let st = setUp(['s1', 'X', 's2', 's2', 's1', 's1', 's1'], 20, 6, 2)
    st = beginResolve(submitPlan(submitPlan(st, 'p1', 2, ['s1', 'X'])!, 'p2', 1, ['s1'])!, seeded(7))!
    const f = st.fx.find((e) => e.k === 'flip')
    expect(f).toBeTruthy()
    expect(f!.cards.length).toBeGreaterThan(0)
    expect(f!.v[0]).toBe(1)
    expect(st.log.some((e) => e.k === 'flip' && e.pid === 'p1')).toBe(true)
  })
  it('a spin out leaves the spin event with the speed, the limit, the Heat needed and had, and where the car lands', () => {
    let st = setUp(['u5', 's4', 's4', 's3', 's2', 's1', 's1'], 8, 1, 2)
    st = beginResolve(submitPlan(submitPlan(st, 'p1', 2, ['u5', 's4'])!, 'p2', 1, ['s1'])!, seeded(7))!
    st = endReact(st, 'p1')!
    const s = st.fx.find((e) => e.k === 'spin')!
    expect(s.v[1]).toBe(9)
    expect(s.v[3]).toBe(9 - s.v[2])
    expect(s.v[4]).toBe(1)
    expect(s.v[5]).toBe(st.players.p1.dist)
    expect(s.v[7]).toBe(1)
  })
  it('survives Firebase: fx is rebuilt when empty and round-trips', () => {
    const st = setUp(['s1', 's1', 's1', 's1', 's1', 's1', 's1'], 20, 6, 1)
    expect(normalizeHeat({ ...JSON.parse(JSON.stringify(st)), fx: undefined }).fx).toEqual([])
    const next = beginResolve(submitPlan(submitPlan(st, 'p1', 1, ['s1'])!, 'p2', 1, ['s1'])!, seeded(7))!
    expect(heatPatch(st, next).fx).toBeTruthy()
    expect(normalizeHeat(JSON.parse(JSON.stringify(next))).fx).toEqual(next.fx)
  })
  it('addBot keeps fx', () => {
    expect(addBot(buildInitialHeatState('ROOMAA', 'p1', 'Ann'))!.fx).toEqual([])
  })
})

describe('heat: the drive keyframes', () => {
  const circle = (frac: number) => { const a = frac * Math.PI * 2; return { x: 50 + 40 * Math.cos(a), y: 50 + 40 * Math.sin(a), a: a + Math.PI / 2 } }
  it('eases: accelerates, cruises and brakes, starting and ending at rest', () => {
    expect(ease('trap', 0)).toBe(0)
    expect(ease('trap', 1)).toBeCloseTo(1, 5)
    expect(ease('trap', 0.1)).toBeLessThan(0.1)
    expect(ease('trap', 0.9)).toBeGreaterThan(0.9)
    expect(ease('out', 0.5)).toBeGreaterThan(0.5)
  })
  it('longer drives take longer, within limits', () => {
    expect(driveMs(1)).toBe(1030)
    expect(driveMs(8)).toBeGreaterThan(driveMs(2))
    expect(driveMs(40)).toBe(3400)
  })
  it('a drive starts at the first space and ends on the last, with a camera that returns to rest', () => {
    const f = driveFrames(circle, 20, { kind: 'move', from: 2, fromLane: 0, to: 10, toLane: 1, cam: true }, { x: 0, y: 0 }, 4, { w: 400, h: 400 })
    expect(f.car[0].offset).toBe(0)
    expect(f.car[f.car.length - 1].offset).toBe(1)
    expect(f.cam[0].transform).toContain('scale(1.000)')
    expect(f.cam[f.cam.length - 1].transform).toContain('scale(1.000)')
    expect(f.car.length).toBe(f.cam.length)
  })
  it('a spin out turns the car through more than a full circle and ends on the landing space', () => {
    const f = driveFrames(circle, 20, { kind: 'spin', from: 9, fromLane: 0, to: 8, toLane: 0, cam: false, corner: 9 }, { x: 0, y: 0 }, 4, { w: 400, h: 400 })
    const degs = f.car.map((k) => parseFloat(String(k.transform).split('rotate(')[1]))
    expect(Math.max(...degs) - Math.min(...degs)).toBeGreaterThan(540)
  })
})
