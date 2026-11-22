import { describe, expect, it } from 'vitest'
import * as B from './tendBeats'

describe('tendBeats', () => {
  it('constants are positive numbers', () => {
    for (const [k, v] of Object.entries(B)) if (typeof v === 'number') expect(v, k).toBeGreaterThan(0)
  })
  it('dealAt and flipAt increase with n', () => {
    for (let n = 0; n < 5; n++) {
      expect(B.dealAt(n + 1)).toBeGreaterThan(B.dealAt(n))
      expect(B.flipAt(n + 1)).toBeGreaterThan(B.flipAt(n))
    }
  })
})
