import { describe, it, expect } from 'vitest'
import { ROLE_GLYPHS, OPTIONAL_GLYPHS } from './medallions'
import { TOWNSFOLK, OUTSIDERS, MINIONS, DEMONS, BMR_TOWNSFOLK, BMR_OUTSIDERS, BMR_MINIONS, BMR_DEMONS } from './roles'

// final_A/bmr/HANDOFF_BMR_ICONS.md: every Trouble Brewing and Bad Moon Rising character has a drawn glyph
describe('role glyphs', () => {
  const clocktower = [...TOWNSFOLK, ...OUTSIDERS, ...MINIONS, ...DEMONS, ...BMR_TOWNSFOLK, ...BMR_OUTSIDERS, ...BMR_MINIONS, ...BMR_DEMONS]
  it('covers all 47 Trouble Brewing and Bad Moon Rising characters', () => {
    expect(clocktower.length).toBe(47)
    expect(clocktower.filter(id => !ROLE_GLYPHS[id])).toEqual([])
  })
  it('keeps the Gossip ready', () => {
    expect(typeof OPTIONAL_GLYPHS.gossip).toBe('string')
  })
  it('is one path string each, on the 24 grid, and no two alike', () => {
    const all = [...Object.values(ROLE_GLYPHS), ...Object.values(OPTIONAL_GLYPHS)] as string[]
    for (const d of all) {
      expect(/^M[0-9MmLlHhVvCcSsQqTtAaZz .,-]+$/.test(d)).toBe(true)
      const nums = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number)
      expect(Math.max(...nums)).toBeLessThanOrEqual(24)
    }
    expect(new Set(all).size).toBe(all.length)
  })
})
