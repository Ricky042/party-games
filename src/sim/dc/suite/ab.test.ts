import { describe, expect, it } from 'vitest'
import { confirms, cvAdjust, lookVerdict, pairedStat, sequentialTest } from './ab'

let s = 12345
const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd())
const blocks = (effect: number, per = 150) => Array.from({ length: 4 }, () => Array.from({ length: per }, () => effect + gauss()))

describe('the A/B statistics', () => {
  it('pairedStat is the textbook mean and standard error', () => {
    const r = pairedStat([1, 2, 3, 4])
    expect(r.mean).toBe(2.5)
    expect(r.se).toBeCloseTo(Math.sqrt(1.6667 / 4), 3)
  })
  it('a control variate removes the part of the noise it explains and keeps the mean', () => {
    const x = Array.from({ length: 400 }, () => gauss())
    const y = x.map(v => 0.3 + 2 * v + 0.3 * gauss())
    const r = cvAdjust(y, x, 0)
    expect(r.beta).toBeGreaterThan(1.8)
    expect(r.shrink).toBeLessThan(0.1)
    expect(pairedStat(r.adj).mean).toBeCloseTo(pairedStat(y).mean, 0)
  })
  it('lookVerdict is strict early and plain at the end', () => {
    expect(lookVerdict(0, 3)).toBe('continue')
    expect(lookVerdict(0, 4.2)).toBe('pass')
    expect(lookVerdict(1, -0.1)).toBe('fail')
    expect(lookVerdict(3, 2.1)).toBe('pass')
    expect(lookVerdict(3, 1.5)).toBe('fail')
  })
  it('a patch that does nothing almost never passes, a real one nearly always does', () => {
    let falsePass = 0, truePass = 0
    for (let i = 0; i < 400; i++) { if (sequentialTest(blocks(0)).verdict === 'pass') falsePass++; if (sequentialTest(blocks(0.25)).verdict === 'pass') truePass++ }
    expect(falsePass / 400).toBeLessThan(0.07)
    expect(truePass / 400).toBeGreaterThan(0.85)
  })
  it('the fresh-deal re-check throws out a lucky pass', () => {
    expect(confirms({ mean: 0.2 }, { mean: 0.2, z: 2.5 })).toBe(true)
    expect(confirms({ mean: 0.2 }, { mean: 0.01, z: 0.3 })).toBe(false)
    expect(confirms({ mean: 0.2 }, { mean: -0.2, z: 2.5 })).toBe(false)
  })
})
