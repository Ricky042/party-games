import { describe, expect, it } from 'vitest'
import type { Row } from '../pool'
import { cardLifts } from './discover'

/** A two-player game: what each seat owned, the first seat winning. */
const game = (g: number, a: string[], b: string[], more: Partial<Row> = {}): Row => ({
  g, n: 2, seed: 1, end: 'sv', turns: 10, moves: 100,
  s: [{ b: 'cand', h: 'x', w: 1, vp: 10, vb: 0, sv: 0, pos: 0, own: a }, { b: 'cand', h: 'y', w: 0, vp: 5, vb: 0, sv: 0, pos: 1, own: b }], ...more,
})

describe('War of Light discoveries: card lifts', () => {
  const rows = [game(0, ['good', 'good', 'both', 'weakness', 'wlSvKrona'], ['bad', 'both']), game(1, ['good', 'both'], ['bad', 'both', 'rare']),
    game(2, ['bad'], ['good'], { issue: 'x' })]

  it('is the win share of the seats owning a card, in fair shares, less all the seats\'', () => {
    expect(cardLifts(rows, () => true, 2)).toEqual([{ id: 'good', seats: 2, lift: 1 }, { id: 'both', seats: 4, lift: 0 }, { id: 'bad', seats: 2, lift: -1 }])
  })

  it('counts only the seats picked, and cards enough of them owned', () => {
    expect(cardLifts(rows, s => s.pos === 1, 1).map(l => [l.id, l.seats])).toEqual([['bad', 2], ['both', 2], ['rare', 1]])
    expect(cardLifts(rows, s => s.b === 'other', 1)).toEqual([])
    expect(cardLifts(rows, () => true, 5)).toEqual([])
  })
})
