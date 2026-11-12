import { describe, expect, it } from 'vitest'
import { agreed, wilson } from './report'

describe('outlier report', () => {
  it('wilson: wider with fewer games, centred near the rate', () => {
    const [a, b] = wilson(50, 100)
    expect(a).toBeLessThan(0.5); expect(b).toBeGreaterThan(0.5)
    const [c, d] = wilson(500, 1000)
    expect(d - c).toBeLessThan(b - a)
    expect(wilson(0, 0)).toEqual([0, 1])
  })
  it('agreed keeps only flags every policy raised, in the same direction', () => {
    const f = (key: string, rate: number) => ({ key, what: 'hero' as const, rate, n: 1000, low: 0, high: 1, even: 0.5 })
    expect(agreed([[f('a', 0.7), f('b', 0.7)], [f('a', 0.8), f('b', 0.3)]]).map(x => x.key)).toEqual(['a'])
    expect(agreed([])).toEqual([])
  })
})
