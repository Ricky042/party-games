import { describe, expect, it } from 'vitest'
import { WINGSPAN_BESTIARY } from './wingspanBestiary'
import { WINGSPAN_POKEMON } from './wingspanPokemon'
import { cardGroup, cardHeight } from '../utils/wingspan/cards'
import { HABITATS } from '../components/wingspan/scenes/kit'

const FORBIDDEN = [
  'beholder', 'mind flayer', 'illithid', 'displacer beast', 'githyanki', 'githzerai', 'yuan-ti', 'umber hulk',
  'carrion crawler', 'kuo-toa', 'slaad', 'aboleth', 'flumph', 'gelatinous cube',
  'myconid', 'bulette', 'ankheg', 'stirge', 'rust monster', 'treant', 'gnoll', 'tarrasque', 'owlbear',
  'ent', 'balrog', 'warg', 'thestral', 'niffler', 'chocobo', 'moogle',
  'thunderbird', 'wendigo', 'naga', 'garuda',
]

const entries = Object.entries(WINGSPAN_BESTIARY)

describe('wingspan bestiary', () => {
  it('has exactly the cards of the Pokemon table', () => {
    expect(Object.keys(WINGSPAN_BESTIARY).sort()).toEqual(Object.keys(WINGSPAN_POKEMON).sort())
    expect(entries).toHaveLength(106)
  })

  it('keeps the rules numbers: size and group equal the engine', () => {
    for (const [id, c] of entries) {
      expect(c.sizeCm, id).toBe(cardHeight(id))
      expect(c.group, id).toBe(cardGroup(id))
    }
  })

  it('names are unique, short, original and a base name is used at most twice', () => {
    const names = entries.map(([, c]) => c.name)
    expect(new Set(names.map(n => n.toLowerCase())).size).toBe(names.length)
    const pokemon = new Set(Object.values(WINGSPAN_POKEMON).map(p => p.name.toLowerCase()))
    const base: Record<string, number> = {}
    for (const [id, c] of entries) {
      expect(c.name.length, id).toBeLessThanOrEqual(18)
      expect(c.name.startsWith('creature-'), id).toBe(false)
      expect(pokemon.has(c.name.toLowerCase()), id).toBe(false)
      const words = c.name.toLowerCase().split(/[\s-]+/)
      for (const w of words) expect(FORBIDDEN.includes(w) || FORBIDDEN.includes(c.name.toLowerCase()), id).toBe(false)
      expect(FORBIDDEN.some(f => f.includes(' ') && c.name.toLowerCase().includes(f)), id).toBe(false)
      const b = words[words.length - 1]
      base[b] = (base[b] ?? 0) + 1
    }
    for (const [b, n] of Object.entries(base)) expect(n, b).toBeLessThanOrEqual(2)
  })

  it('has a flavour line of at most 60 characters and a known habitat', () => {
    for (const [id, c] of entries) {
      expect(c.flavour.length, id).toBeGreaterThan(0)
      expect(c.flavour.length, id).toBeLessThanOrEqual(60)
      expect(HABITATS, id).toContain(c.habitat)
    }
  })

  it('has the archetype counts per group (the sprite counts as insectoid, the leviathan as aquatic)', () => {
    const count = (g: 'A' | 'B') => {
      const out: Record<string, number> = {}
      for (const [, c] of entries) {
        if (c.group !== g) continue
        const a = c.archetype === 'sprite' ? 'insectoid' : c.archetype === 'leviathan' ? 'aquatic' : c.archetype
        out[a] = (out[a] ?? 0) + 1
      }
      return out
    }
    expect(count('A')).toEqual({ winged: 16, 'avian-hybrid': 12, aquatic: 13, insectoid: 12 })
    expect(count('B')).toEqual({ quadruped: 16, biped: 13, serpent: 10, plant: 8, construct: 6 })
    const small = entries.filter(([, c]) => c.archetype === 'sprite')
    const big = entries.filter(([, c]) => c.archetype === 'leviathan')
    expect(small.map(([, c]) => c.sizeCm)).toEqual([10])
    expect(big.map(([, c]) => c.sizeCm)).toEqual([1450])
  })
})
