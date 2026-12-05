import { describe, expect, it } from 'vitest'
import { decide, mergeSet, pairedJ, raceCut, type Paired } from './paired'
import type { Deal, Norm } from './objective'

const norm: Norm = { sp: { 4: 1, 5: 1 }, ld: { 4: 1, 5: 1 } }
const d = (n: number, g: number, sp: number, ld: number): Deal => ({ k: `${n}:${g}`, n, sp, ld, es: 0, fl: 0, f2: 1, rd: 15, bad: 0, iss: 0, big: 0, pk: 0, bv: 0 })
const res = (mean: number, z: number): Paired => ({ n: 100, mean, se: Math.abs(mean / (z || 1)), z, byCount: {} })

describe('paired', () => {
  it('differences by deal, weighted over counts, unmatched keys dropped', () => {
    const base = [d(4, 0, 1, 1), d(4, 1, 1, 1), d(5, 0, 1, 1), d(5, 1, 1, 1), d(4, 9, 5, 5)]
    const cand = [d(4, 0, 0.8, 0.8), d(4, 1, 0.6, 0.6), d(5, 0, 0.9, 0.9), d(5, 1, 0.9, 0.9), d(4, 7, 0, 0)]
    const r = pairedJ(base, cand, norm)
    expect(r.n).toBe(4)
    // 4p: mean j diff -0.3, 5p: -0.1, equal weights
    expect(r.mean).toBeCloseTo(-0.2, 9)
    expect(r.byCount[4].n).toBe(2)
  })
  it('race cut keeps the best and drops the clearly worse', () => {
    const arms = [{ id: 'a', res: res(-0.05, -3) }, { id: 'b', res: res(0.04, 2) }, { id: 'c', res: res(0.01, 0.3) }, { id: 'd', res: res(-0.01, -1) }]
    expect(raceCut(arms, 2).map(a => a.id)).toEqual(['a', 'd'])
    expect(raceCut(arms, 4).map(a => a.id)).toEqual(['a', 'd', 'c'])
  })
  it('decide: both judges and the guards', () => {
    expect(decide(res(-0.05, -3), res(-0.03, -1.5), [], []).accept).toBe(true)
    expect(decide(res(-0.05, -3), res(0.01, 0.2), [], []).reason).toMatch(/^B/)
    expect(decide(res(-0.02, -1.5), res(-0.03, -2), [], []).reason).toMatch(/^A/)
    expect(decide(res(-0.05, -3), res(-0.03, -1.5), ['rounds@4p'], []).reason).toMatch(/guard \(A\)/)
    expect(decide(res(-0.05, -3), res(-0.03, -1.5), [], ['issues']).reason).toMatch(/guard \(B\)/)
    expect(decide(res(-0.05, -3), null, [], []).accept).toBe(true)
  })
  it('merge takes the best and disjoint others up to the cap', () => {
    const cs = [{ id: 'a', res: res(-0.05, -3), keys: ['x'] }, { id: 'b', res: res(-0.04, -3), keys: ['x', 'y'] }, { id: 'c', res: res(-0.03, -3), keys: ['z'] }, { id: 'd', res: res(-0.02, -3), keys: ['w'] }]
    expect(mergeSet(cs, 2).map(c => c.id)).toEqual(['a', 'c'])
    expect(mergeSet(cs, 1).map(c => c.id)).toEqual(['a'])
  })
})
