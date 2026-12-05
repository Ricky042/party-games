import { describe, expect, it } from 'vitest'
import { driversOf } from './drivers'
import { emptyCell, type Cell, type Deal } from './objective'

const deal = (k: number, cc: Deal['cc']): Deal => ({ k: `4:${k}`, n: 4, sp: 0, ld: 0, es: 0, fl: 0, f2: 1, rd: 15, bad: 0, iss: 0, big: 0, pk: 0, bv: 0, cc })
/** a: strong and always bought; b: weak and never bought; c: ordinary. */
const cell = (): Cell => ({ ...emptyCell(), deals: Array.from({ length: 60 }, (_x, i) => deal(i, { a: [4, 4, 2, 2 * 1.8], b: [4, 0, 0, 0], c: [4, 2, 1, 1] })) })

describe('drivers', () => {
  it('has none from an empty cell and no seed', () => {
    const d = driversOf(emptyCell(), null, 1, 5, 5)
    expect(d.nerf).toEqual([])
    expect(d.buff).toEqual([])
  })
  it('nerfs the strong and always-bought, buffs the never-bought', () => {
    const d = driversOf(cell(), null, 1, 5, 5)
    expect(d.nerf.map(x => x.id)).toEqual(['a'])
    expect(d.buff.map(x => x.id)).toEqual(['b'])
  })
  it('asks for as many of each as it is told', () => {
    expect(driversOf(cell(), null, 1, 0, 5).nerf).toEqual([])
    expect(driversOf(cell(), null, 1, 5, 0).buff).toEqual([])
  })
  it('is never one card in both directions', () => {
    const d = driversOf(cell(), null, 1, 5, 5)
    expect(d.nerf.filter(n => d.buff.some(b => b.id === n.id))).toEqual([])
  })
})
