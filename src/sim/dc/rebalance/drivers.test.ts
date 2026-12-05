import { describe, expect, it } from 'vitest'
import { driversOf } from './drivers'
import { emptyCell } from './objective'

describe('drivers', () => {
  it('has none from an empty cell and no seed', () => {
    const d = driversOf(emptyCell(), null, 1, 5, true)
    expect(d.nerf).toEqual([])
    expect(d.buff).toEqual([])
  })
  it('takes the seed in round 1 and halves it each round', () => {
    const seed = { generatedAt: '', source: '', E: 4, cards: [{ id: 'a', score: 2 }], rules: [], boughtVpShare: 0, games: 0 } as never
    const r1 = driversOf(emptyCell(), seed, 1, 5, false).nerf[0].score
    const r3 = driversOf(emptyCell(), seed, 3, 5, false).nerf[0].score
    expect(r1).toBeCloseTo(0.2)
    expect(r3).toBeCloseTo(0.05)
  })
})

describe('a card in one direction', () => {
  it('is not both a nerf and a buff', () => {
    const cell = emptyCell()
    cell.cards = { a: [300, 5, 100, 1, 1, 1] } as never
    const d = driversOf(cell, { generatedAt: '', source: '', E: 4, cards: [{ id: 'a', score: 5 }], rules: [], boughtVpShare: 0, games: 0 } as never, 1, 5, true)
    const both = d.nerf.filter(n => d.buff.some(b => b.id === n.id))
    expect(both).toEqual([])
  })
})
