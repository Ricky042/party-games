// The DC daily deal's rules: the day in Sydney, its set and seed, the day's table's order, and the Elo rows.
import { describe, expect, it } from 'vitest'
import { CHAMPION_RATING, championRows, compactKey, dailyScore, dailySeed, dailySet, dayKey, marginLine, prevKey, rankDaily, type DailyEntry, type DailyRow } from './daily'

describe('the day', () => {
  it('turns at midnight in Sydney (UTC+11 in December)', () => {
    expect(dayKey(Date.parse('2026-12-03T12:59:00Z'))).toBe('2026-12-03')
    expect(dayKey(Date.parse('2026-12-03T13:00:00Z'))).toBe('2026-12-04')
    expect(dayKey(Date.parse('2026-12-02T13:30:00Z'))).toBe('2026-12-03')
  })
  it('keys, compacted and the day before', () => {
    expect(compactKey('2026-12-03')).toBe('20261203')
    expect(prevKey('2026-12-01')).toBe('2026-11-30')
    expect(prevKey('2027-01-01')).toBe('2026-12-31')
  })
  it('alternates the set and keeps the seed', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map(dailySet)
    expect(days[0]).not.toBe(days[1])
    expect(days[0]).toBe(days[2])
    expect(days[1]).toBe(days[3])
    expect(dailySeed('2026-12-03', 'wol')).toBe(dailySeed('2026-12-03', 'wol'))
    expect(dailySeed('2026-12-03', 'wol')).not.toBe(dailySeed('2026-12-04', 'wol'))
    expect(Number.isInteger(dailySeed('2026-12-03', 'base'))).toBe(true)
  })
})

describe('the day’s table', () => {
  it('puts any win over any draw over any loss, then the margin, clamped', () => {
    expect(dailyScore('w', 10, 60)).toBeGreaterThan(dailyScore('d', 40, 40))
    expect(dailyScore('d', 40, 40)).toBeGreaterThan(dailyScore('l', 60, 10))
    expect(dailyScore('w', 40, 30)).toBeGreaterThan(dailyScore('w', 40, 33))
    expect(dailyScore('w', 2000, 0)).toBe(dailyScore('w', 999, 0))
    expect(dailyScore('l', 0, 2000)).toBe(2 * 0 + 1)
  })
  it('shares places on equal scores', () => {
    const e = (uid: string, rating: number): DailyEntry => ({ uid, name: uid, rating, res: 'w', vp: 0, opp: 0, set: 'base', at: 0 })
    expect(rankDaily([e('a', 2510), e('b', 2520), e('c', 2510)]).map(x => [x.uid, x.place])).toEqual([['b', 1], ['a', 2], ['c', 2]])
  })
  it('says how it went', () => {
    expect(marginLine('w', 34, 27)).toBe('Won by 7')
    expect(marginLine('l', 20, 23)).toBe('Lost by 3')
    expect(marginLine('d', 20, 20)).toBe('Drew')
  })
})

describe('championRows', () => {
  const row = (date: string, over: Partial<DailyRow> = {}): DailyRow => ({ id: `dcd-${compactKey(date)}`, game: 'dcChampion', date, set: 'base', room: 'ABCDEF', at: Date.parse(date), ...over })
  it('keeps finished days, counts a past unfinished day as a loss, and waits on today', () => {
    const rows = championRows([
      row('2026-12-01', { res: 'w', rank: 1, others: [{ rating: CHAMPION_RATING, rank: 2 }] }),
      row('2026-12-02'),
      row('2026-12-03'),
    ], '2026-12-03')
    expect(rows).toEqual([
      { id: 'dcd-20261201', at: Date.parse('2026-12-01'), res: 'w', rank: 1, others: [{ rating: CHAMPION_RATING, rank: 2 }] },
      { id: 'dcd-20261202', at: Date.parse('2026-12-02'), res: 'l', rank: 2, others: [{ rating: CHAMPION_RATING, rank: 1 }] },
    ])
  })
  it('ignores other games’ rows', () => {
    expect(championRows([{ ...row('2026-12-01'), game: 'x' as 'dcChampion' }], '2026-12-05')).toEqual([])
  })
})
