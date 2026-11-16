import { describe, expect, it } from 'vitest'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { cornersCrossed, finishDist, lapOf, nextCorner, spaceOf, trackProblems } from './heatTrack'

const t = HEAT_TRACKS.usa // 69 spaces, 2 laps, corners at 13, 34, 50, 58

describe('heatTrack', () => {
  it('numbers spaces 1..N from the finish line; the grid is the last spaces of the lap', () => {
    expect(spaceOf(t, 0)).toBe(69)
    expect(spaceOf(t, -1)).toBe(68)
    expect(spaceOf(t, 1)).toBe(1)
    expect(spaceOf(t, 69)).toBe(69)
    expect(spaceOf(t, 70)).toBe(1)
    expect(lapOf(t, 0)).toBe(0)
    expect(lapOf(t, 1)).toBe(1)
    expect(lapOf(t, 69)).toBe(1)
    expect(lapOf(t, 70)).toBe(2)
  })
  it('finishes after crossing the line at the end of the last lap', () => {
    expect(finishDist(t)).toBe(139)
    expect(finishDist(HEAT_TRACKS.gb)).toBe(127)
  })
  it('crosses a corner only when landing on or past its first space after the line', () => {
    expect(cornersCrossed(t, 0, 12)).toEqual([])
    expect(cornersCrossed(t, 0, 13).map((c) => c.index)).toEqual([0])
    expect(cornersCrossed(t, 13, 20)).toEqual([])
  })
  it('crosses several corners in order, from the grid and over the lap line', () => {
    expect(cornersCrossed(t, -2, 35).map((c) => c.index)).toEqual([0, 1])
    expect(cornersCrossed(t, 56, 83).map((c) => c.index)).toEqual([3, 0])
    expect(cornersCrossed(t, 0, 69).map((c) => c.index)).toEqual([0, 1, 2, 3])
  })
  it('finds the next corner and wraps to the next lap', () => {
    expect(nextCorner(t, 0)).toMatchObject({ index: 0, away: 13 })
    expect(nextCorner(t, 13)).toMatchObject({ index: 1, away: 21 })
    expect(nextCorner(t, 60)).toMatchObject({ index: 0, away: 22 })
    expect(nextCorner(t, -3)).toMatchObject({ index: 0, away: 16 })
  })
  it('has sane track data', () => {
    for (const tr of Object.values(HEAT_TRACKS)) expect(trackProblems(tr)).toEqual([])
  })
})
