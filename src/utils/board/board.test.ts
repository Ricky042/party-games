import { describe, expect, it } from 'vitest'
import { K_NEW, K_SETTLED, expected, kFactor, ranksFromRes, rateGame } from './elo'
import type { EloEntry } from './elo'
import { EMPTY_TALLY, tally } from './tally'
import type { VerifiedRow } from './tally'
import { rankBoard } from './rank'
import type { BoardEntry } from './rank'

const e = (id: string, rank: number, rating = 1000, games = 0, team?: string): EloEntry => ({ id, rating, games, rank, team })

describe('elo', () => {
  it('K falls after 30 games', () => {
    expect(kFactor(0)).toBe(K_NEW)
    expect(kFactor(29)).toBe(K_NEW)
    expect(kFactor(30)).toBe(K_SETTLED)
  })

  it('equal ratings: the winner takes half of K, the loser gives it up', () => {
    expect(rateGame([e('a', 1), e('b', 2)])).toEqual({ a: 16, b: -16 })
  })

  it('a draw between equals changes nothing; a draw moves the lower rating up', () => {
    expect(rateGame([e('a', 1), e('b', 1)])).toEqual({ a: 0, b: 0 })
    const d = rateGame([e('a', 1, 1200), e('b', 1, 1000)])
    expect(d.a).toBeLessThan(0)
    expect(d.b).toBeGreaterThan(0)
  })

  it('beating a stronger player pays more than beating a weaker one', () => {
    const up = rateGame([e('a', 1, 1000), e('b', 2, 1200)]).a
    const down = rateGame([e('a', 1, 1000), e('b', 2, 800)]).a
    expect(up).toBeGreaterThan(down)
  })

  it('a two-player game is zero-sum at equal K', () => {
    const d = rateGame([e('a', 1, 1130), e('b', 2, 990)])
    expect(d.a + d.b).toBe(0)
  })

  it('multiplayer is scored pairwise by placement: first gains, last loses, middle sits between', () => {
    const d = rateGame([e('a', 1), e('b', 2), e('c', 3)])
    expect(d.a).toBeGreaterThan(d.b)
    expect(d.b).toBeGreaterThan(d.c)
    expect(d.b).toBe(0)
    expect(d.a).toBe(-d.c)
  })

  it('tied placements draw each other', () => {
    const d = rateGame([e('a', 1), e('b', 1), e('c', 3)])
    expect(d.a).toBe(d.b)
    expect(d.a).toBeGreaterThan(0)
  })

  it('a settled player moves by K 16', () => {
    expect(rateGame([e('a', 1, 1000, 30), e('b', 2, 1000, 30)])).toEqual({ a: 8, b: -8 })
  })

  it('team games meet on side averages and never match teammates', () => {
    // side X (1400 + 1000, avg 1200) beats side Y (1200 alone): even odds, so the winners gain half of K
    const d = rateGame([e('x1', 1, 1400, 0, 'X'), e('x2', 1, 1000, 0, 'X'), e('y', 2, 1200, 0, 'Y')])
    expect(d.x1).toBe(16)
    expect(d.x2).toBe(16)
    expect(d.y).toBe(-16)
  })

  it('a lone entry, or one team, changes nothing', () => {
    expect(rateGame([e('a', 1)])).toEqual({ a: 0 })
    expect(rateGame([e('a', 1, 1000, 0, 'X'), e('b', 1, 1000, 0, 'X')])).toEqual({ a: 0, b: 0 })
  })

  it('expected is symmetric', () => {
    expect(expected(1000, 1000)).toBe(0.5)
    expect(expected(1200, 1000) + expected(1000, 1200)).toBeCloseTo(1)
  })

  it('ranksFromRes: winners and drawers first, losers by placement when given', () => {
    expect(ranksFromRes({ a: 'w', b: 'l', c: 'l' })).toEqual({ a: 1, b: 2, c: 2 })
    expect(ranksFromRes({ a: 'w', b: 'l', c: 'l' }, { b: 3, c: 2 })).toEqual({ a: 1, b: 3, c: 2 })
    expect(ranksFromRes({ a: 'd', b: 'd' })).toEqual({ a: 1, b: 1 })
  })
})

const row = (id: string, at: number, res: 'w' | 'l' | 'd', rating = 1000): VerifiedRow => ({
  id, at, res, rank: res === 'l' ? 2 : 1, others: [{ rating, rank: res === 'w' ? 2 : res === 'd' ? 1 : 1 }],
})

describe('tally', () => {
  it('no games is the start tally', () => {
    expect(tally([])).toEqual(EMPTY_TALLY)
  })

  it('replays in order and counts wins, draws, losses and streaks', () => {
    const t = tally([row('r3', 3, 'l'), row('r1', 1, 'w'), row('r2', 2, 'w'), row('r4', 4, 'd')])
    expect([t.g, t.w, t.d, t.l]).toEqual([4, 2, 1, 1])
    expect(t.best).toBe(2)
    expect(t.streak).toBe(0)
    expect(t.last).toBe(4)
  })

  it('a replayed game counts once, and the order given does not matter', () => {
    const a = [row('r1', 1, 'w'), row('r2', 2, 'l')]
    expect(tally([...a, row('r1', 1, 'w')])).toEqual(tally(a))
    expect(tally([...a].reverse())).toEqual(tally(a))
  })

  it('a win raises the rating, a loss lowers it', () => {
    expect(tally([row('r1', 1, 'w')]).rating).toBe(1016)
    expect(tally([row('r1', 1, 'l')]).rating).toBe(984)
  })
})

const be = (uid: string, rating: number, g: number, last = 0, name = uid): BoardEntry => ({ ...EMPTY_TALLY, uid, name, rating, g, last })

describe('rankBoard', () => {
  it('lists only players with 5 or more rated games', () => {
    const out = rankBoard([be('a', 1100, 4), be('b', 1050, 5)])
    expect(out.map(x => x.uid)).toEqual(['b'])
  })

  it('orders by rating, then games, and shares a place on a dead heat', () => {
    const out = rankBoard([be('a', 1000, 6), be('b', 1200, 9), be('c', 1000, 6), be('d', 1000, 8)])
    expect(out.map(x => [x.uid, x.place])).toEqual([['b', 1], ['d', 2], ['a', 3], ['c', 3]])
  })

  it('marks early ratings provisional', () => {
    const out = rankBoard([be('a', 1000, 5), be('b', 1000, 12)])
    expect(Object.fromEntries(out.map(x => [x.uid, x.provisional]))).toEqual({ a: true, b: false })
  })

  it('filters to the players you have played with', () => {
    const out = rankBoard([be('a', 1300, 9), be('b', 1200, 9), be('c', 1100, 9)], new Set(['b', 'c']))
    expect(out.map(x => [x.uid, x.place])).toEqual([['b', 1], ['c', 2]])
  })
})

import { ratingStatus } from './rank'
describe('ratingStatus', () => {
  it('says early and how far from listed, then on the board, then settled', () => {
    expect(ratingStatus(1)).toBe('Early rating, 4 to be listed')
    expect(ratingStatus(4)).toBe('Early rating, 1 to be listed')
    expect(ratingStatus(5)).toBe('Early rating, listed')
    expect(ratingStatus(10)).toBe('Listed')
  })
})
