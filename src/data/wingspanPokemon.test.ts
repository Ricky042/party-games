import { describe, expect, it } from 'vitest'
import { WINGSPAN_BIRDS } from './wingspanCards'
import { WINGSPAN_POKEMON, typeGroup } from './wingspanPokemon'

const band = (cm: number) => (cm <= 50 ? 0 : cm <= 65 ? 1 : cm <= 74 ? 2 : cm <= 99 ? 3 : 4)

describe('Wingspan Pokémon reskin data', () => {
  it('gives every bird one Pokémon, none twice', () => {
    expect(Object.keys(WINGSPAN_POKEMON).sort()).toEqual(WINGSPAN_BIRDS.map(b => b.id).sort())
    const dex = Object.values(WINGSPAN_POKEMON).map(p => p.dex)
    expect(dex).toHaveLength(106)
    expect(new Set(dex).size).toBe(106)
  })

  it('keeps each Pokémon in its bird\'s wingspan band', () => {
    for (const b of WINGSPAN_BIRDS) {
      expect(band(WINGSPAN_POKEMON[b.id].heightCm), b.name).toBe(band(b.wingspan))
    }
  })

  it('makes the smallest bird the shortest Pokémon and the largest bird the tallest, each alone', () => {
    const byWing = [...WINGSPAN_BIRDS].sort((a, b) => a.wingspan - b.wingspan)
    const small = byWing[0]
    const large = byWing[byWing.length - 1]
    const heights = Object.entries(WINGSPAN_POKEMON).map(([id, p]) => ({ id, h: p.heightCm }))
    const min = Math.min(...heights.map(x => x.h))
    const max = Math.max(...heights.map(x => x.h))
    expect(heights.filter(x => x.h === min).map(x => x.id)).toEqual([small.id])
    expect(heights.filter(x => x.h === max).map(x => x.id)).toEqual([large.id])
  })

  it('gives left-beak birds a Water, Flying or Bug type and right-beak birds none', () => {
    for (const b of WINGSPAN_BIRDS) {
      expect(typeGroup(WINGSPAN_POKEMON[b.id].types), b.name).toBe(b.beak === 'left' ? 'A' : 'B')
    }
    expect(WINGSPAN_BIRDS.filter(b => b.beak === 'left')).toHaveLength(53)
  })
})
