import { describe, expect, it } from 'vitest'
import { FISH_BY_ID, catchArea, catchFish, catchable, centresFor, resolveGeode, setFishTarget } from './tendFishing'
import { newSheet } from './tendSheet'
import type { TendPlay } from './tendTask'

const fishing = (left = 3, tray: string[] = []): TendPlay => ({ sheet: newSheet(), tray, work: { task: 'fish', from: 'c0', left, energy: 0 }, cards: '0000', free: [] })

describe('tend fishing', () => {
  it('a number names one row or column, a T names any', () => {
    expect(centresFor(3, 4)).toEqual([[2, 3]])
    expect(centresFor('T', 4)).toHaveLength(5)
    expect(centresFor('T', 'T')).toHaveLength(25)
  })
  it('the rod widens the area and the grid clips it', () => {
    expect(catchArea('base', 2, 2)).toHaveLength(1)
    expect(catchArea('rod-1', 2, 2)).toHaveLength(5)
    expect(catchArea('rod-2', 2, 2)).toHaveLength(9)
    expect(catchArea('rod-2', 0, 0)).toHaveLength(4)
  })
  it('rolls once per task, at an unlocked place, on a square the dice name', () => {
    const p = fishing()
    expect(setFishTarget(p, 'lake', 2, 2, 1, 1)).toBeNull() // lake not unlocked
    expect(setFishTarget(p, 'pond', 2, 2, 0, 0)).toBeNull() // dice name (1,1)
    const t = setFishTarget(p, 'pond', 2, 2, 1, 1)!
    expect(t.work!.fish).toMatch(/^pond:11:/)
    expect(setFishTarget(t, 'pond', 2, 2, 1, 1)).toBeNull()
    expect(setFishTarget({ ...p, work: null }, 'pond', 2, 2, 1, 1)).toBeNull()
  })
  it('catches a good per action, never the same square twice', () => {
    const grid = FISH_BY_ID.pond.grid
    const t = setFishTarget(fishing(2), 'pond', 1, 1, 0, 0)!
    expect(grid[0][0]).toBeTruthy()
    const a = catchFish(t, 0, 0)!
    expect(a.good).toBe(grid[0][0])
    expect(a.play.tray).toEqual([grid[0][0]])
    expect(a.play.work!.left).toBe(1)
    expect(catchFish(a.play, 0, 0)).toBeNull()
    expect(catchFish(fishing(2), 0, 0)).toBeNull() // not rolled yet
    expect(catchFish({ ...t, work: { ...t.work!, left: 0 } }, 0, 0)).toBeNull()
  })
  it('the base rod offers one square', () => {
    expect(catchable(setFishTarget(fishing(), 'pond', 1, 1, 0, 0)!)).toHaveLength(1)
  })
  it('a geode token is spent on the Geode card', () => {
    const p = fishing(0, ['geode', 'coin'])
    expect(resolveGeode(p, 2, 2, 0, 0)).toBeNull()
    const r = resolveGeode(p, 2, 2, 1, 1)!
    expect(r.good).toBe(FISH_BY_ID.geode.grid[1][1])
    expect(r.play.tray).toEqual(['coin', r.good])
    expect(resolveGeode({ ...p, tray: ['coin'] }, 2, 2, 1, 1)).toBeNull()
  })
})
