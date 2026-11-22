import { describe, expect, it } from 'vitest'
import { PIECES, CHORDS, CH } from './duelMusic'

const SCALE = [0, 1, 4, 5, 7, 8, 10]
const inScale = (midi: number) => SCALE.includes((((midi - 62) % 12) + 12) % 12)

describe('Duel music', () => {
  it('has four named pieces of sixteen chords', () => {
    expect(PIECES.map(p => p.name)).toEqual(['dusk', 'oasis', 'stars', 'voyage'])
    expect(CHORDS).toBe(16)
  })
  for (const p of PIECES) {
    it(`${p.name}: every motif fills eight beats and stays on the Nile's scale`, () => {
      for (const m of [p.A, p.A2, p.B, p.B2]) {
        expect(m.reduce((n, x) => n + x[1], 0)).toBeCloseTo(8, 5)
        for (const [semis] of m) expect(inScale(62 + semis)).toBe(true)
      }
    })
    it(`${p.name}: its progression uses known chords`, () => {
      expect(p.prog).toHaveLength(4)
      for (const c of p.prog) expect(Object.keys(CH)).toContain(c)
    })
  }
  it('every chord tone is on the scale', () => {
    for (const c of Object.values(CH)) for (const m of [c.root, ...c.pad, ...c.arp]) expect(inScale(m)).toBe(true)
  })
})
