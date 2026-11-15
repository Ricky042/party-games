import { describe, expect, it } from 'vitest'
import { gameTiles, roundStep, seasonSeenKey, seasonToShow, seatColor, standings, winnerLine } from './tendPhases'
import { newSheet } from './tendSheet'

describe('tend round phases', () => {
  it('walks the step pills: neighbors, choose, work, finish', () => {
    expect(roundStep({ neighborOpen: true, picking: true, done: false })).toBe('neighbors')
    expect(roundStep({ neighborOpen: false, picking: true, done: false })).toBe('choose')
    expect(roundStep({ neighborOpen: false, picking: false, done: false })).toBe('work')
    expect(roundStep({ neighborOpen: false, picking: false, done: true })).toBe('finish')
  })
  it('shows season scoring at the start of rounds 6 and 10, and once the game has ended', () => {
    expect([1, 5, 6, 7, 10, 12].map((r) => seasonToShow(r, false))).toEqual([0, 0, 1, 0, 2, 0])
    expect(seasonToShow(13, true)).toBe(3)
  })
  it('gives each seat a colour, wrapping past six', () => {
    expect(seatColor(0)).toBe('#E5524E')
    expect(seatColor(6)).toBe(seatColor(0))
  })
  it('orders the table best first; ties share a place', () => {
    const s = standings([{ id: 'a', points: 20 }, { id: 'b', points: 31 }, { id: 'c', points: 20 }])
    expect(s.map((x) => x.id)).toEqual(['b', 'a', 'c'])
    expect(s.map((x) => x.place)).toEqual([1, 2, 2])
  })
  it('names the winner and the margin, or a shared win', () => {
    expect(winnerLine([{ id: 'a', points: 148 }, { id: 'b', points: 139 }])).toEqual({ ids: ['a'], margin: 9 })
    expect(winnerLine([{ id: 'a', points: 40 }, { id: 'b', points: 40 }])).toEqual({ ids: ['a', 'b'], margin: 0 })
    expect(winnerLine([{ id: 'a', points: 12 }])).toEqual({ ids: ['a'], margin: 0 })
    expect(winnerLine([])).toEqual({ ids: [], margin: 0 })
  })
  it('builds six tiles from a sheet', () => {
    const t = gameTiles(newSheet())
    expect(t).toHaveLength(6)
    expect(t[0]).toEqual({ value: '0 of 96', label: 'cargo boxes filled' })
    expect(t[3].value).toBe('0 of 10')
  })
})

describe('seasonSeenKey', () => {
  it('differs per game, round and season', () => {
    const k = seasonSeenKey('K7QM2D:1:a.b.c', 6, 1)
    expect(k).toContain('K7QM2D')
    expect(seasonSeenKey('K7QM2D:2:a.b.c', 6, 1)).not.toBe(k)
    expect(seasonSeenKey('K7QM2D:1:a.b.c', 10, 2)).not.toBe(k)
  })
})
