import { describe, it, expect } from 'vitest'
import { AGE_SHAPES, coverMap, accessible, startsFaceUp, structureLayout } from './shapes'
import type { Age } from '../../types/duel'

describe('7 Wonders Duel structures', () => {
  it('has 20 cards in each Age, in the published row lengths', () => {
    const rows = (a: Age) => AGE_SHAPES[a].reduce<number[]>((acc, s) => { acc[s.row] = (acc[s.row] ?? 0) + 1; return acc }, [])
    expect(rows(1)).toEqual([2, 3, 4, 5, 6])
    expect(rows(2)).toEqual([6, 5, 4, 3, 2])
    expect(rows(3)).toEqual([2, 3, 4, 2, 4, 3, 2])
    for (const a of [1, 2, 3] as Age[]) expect(AGE_SHAPES[a]).toHaveLength(20)
  })
  it('makes only the bottom row accessible at the start', () => {
    for (const a of [1, 2, 3] as Age[]) {
      const acc = accessible(a, Array(20).fill(false))
      const last = Math.max(...AGE_SHAPES[a].map(s => s.row))
      expect(acc).toEqual(AGE_SHAPES[a].map(s => s.row === last))
    }
  })
  it('uncovers a card when both cards over it are taken (Age I)', () => {
    const taken = Array(20).fill(false)
    taken[14] = true
    expect(accessible(1, taken)[9]).toBe(false)
    taken[15] = true
    expect(accessible(1, taken)[9]).toBe(true)
    expect(coverMap(1)[9]).toEqual([14, 15])
  })
  it('alternates face up and face down from the top', () => {
    expect(AGE_SHAPES[3].map(startsFaceUp)).toEqual(AGE_SHAPES[3].map(s => s.row % 2 === 0))
  })
  it('lays out within its box', () => {
    const L = structureLayout(1, 56, 80)
    expect(L.width).toBe(6 * 60 - 4)
    expect(L.height).toBe(4 * 40 + 80)
    expect(L.slots[19]).toEqual({ left: 300, top: 160 })
  })
})
