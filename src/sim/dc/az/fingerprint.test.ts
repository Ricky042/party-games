// The engine's fingerprint (docs/az.md, S7): the same engine gives the same one, a changed one another. A few short
// games here (the real one plays FINGERPRINT_GAMES of them; run.test.ts has the bundled runner find the one this process
// found).
import { describe, expect, it } from 'vitest'
import { WL_RULES } from '../../../utils/dc/wol'
import { fingerprintOf } from './fingerprint'

const SMALL = { games: 4, turnCap: 40 } as const

describe('az engine fingerprint', () => {
  it('comes out the same from the same engine, and another when the engine plays otherwise', () => {
    const rules = WL_RULES as { sweep: number }
    const was = rules.sweep
    const before = fingerprintOf(SMALL)
    expect(before).toMatch(/^[0-9a-f]{16}$/)
    expect(fingerprintOf(SMALL)).toBe(before)
    try {
      rules.sweep = was + 1
      expect(fingerprintOf(SMALL)).not.toBe(before)
    } finally {
      rules.sweep = was
    }
    expect(fingerprintOf(SMALL)).toBe(before)
  }, 120_000)
})
