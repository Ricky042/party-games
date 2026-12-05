import { describe, expect, it } from 'vitest'
import type { ExpertModel } from '../../../utils/dc/bots/expert'
import { fitKappa, revalueModel } from './revalue'

const model: ExpertModel = {
  values: { a: [0.1, 0.2, 0.0], b: [0.2, 0.2, 0.1], c: [0.3, 0.2, 0.2], d: [0.4, 0.2, -0.1] },
  slopes: {},
  costCurve: [[0, 0, 0, 0.5, 0.6, 0, 0, 0, 0], [0, 0, 0, 0.1, 0.2, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0]],
}

describe('revalue', () => {
  it('fits a slope a stage by least squares, never below 0', () => {
    const k = fitKappa(model, { a: 1, b: 2, c: 3, d: 4 })
    expect(k[0]).toBeCloseTo(0.1, 9)
    expect(k[1]).toBeCloseTo(0, 9)
    expect(k[2]).toBe(0)
  })
  it('moves only the touched cards, and a cost-only change adds nothing', () => {
    const out = revalueModel(model, { b: 2 }, [0.1, 0, 0], { b: 3 })
    expect(out.values.b[0]).toBeCloseTo(0.4, 9)
    expect(out.values.a).toBe(model.values.a)
    expect(revalueModel(model, { b: 0 }, [0.1, 0, 0], { b: 3 }).values.b).toEqual(model.values.b)
    expect(revalueModel(model, {}, [0.1, 0, 0], {})).toBe(model)
  })
  it('a touched card with no learned value is pinned to the cost curve at its printed cost', () => {
    const out = revalueModel(model, { z: 0 }, [0.1, 0.1, 0.1], { z: 3 })
    expect(out.values.z).toEqual([0.5, 0.1, 0])
    expect(revalueModel(model, { z: 1 }, [0.1, 0.1, 0.1], { z: 3 }).values.z[0]).toBeCloseTo(0.6, 9)
  })
})
