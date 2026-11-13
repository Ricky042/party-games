// Wingspan Pocket (Pokémon theme): lookups on the 106 cards that every part of the engine shares. Pure.
// The data's bird fields stay as printed (src/data/wingspanCards.ts); the Pokémon side (height, types) comes from
// src/data/wingspanPokemon.ts. Every size rule (hunt 75/100, goals ≤ 50 and ≥ 66, larger than all to its left,
// smallest/largest) reads height through cardHeight, never the bird's `wingspan` field.
import { WINGSPAN_BIRDS } from '../../data/wingspanCards'
import type { WingspanBird, WingspanFood } from '../../data/wingspanCards'
import { WINGSPAN_POKEMON, typeGroup } from '../../data/wingspanPokemon'

export const BIRD_BY_ID: Record<string, WingspanBird> = Object.fromEntries(WINGSPAN_BIRDS.map(b => [b.id, b]))
export const ALL_CARD_IDS: string[] = WINGSPAN_BIRDS.map(b => b.id)

export function birdOf(id: string): WingspanBird {
  const b = BIRD_BY_ID[id]
  if (!b) throw new Error(`wingspan: unknown card ${id}`)
  return b
}

/** The Pokémon's height in cm: what the game's "wingspan" means here. */
export function cardHeight(id: string): number {
  return WINGSPAN_POKEMON[id]?.heightCm ?? birdOf(id).wingspan
}

/** Type group A (Water, Flying or Bug) or B (any other): what the beak-direction goals mean here. */
export function cardGroup(id: string): 'A' | 'B' {
  const p = WINGSPAN_POKEMON[id]
  return p ? typeGroup(p.types) : birdOf(id).beak === 'left' ? 'A' : 'B'
}

/** The foods on a card's food side (one, or two it pays as either). */
export const foodsOf = (id: string): WingspanFood[] => birdOf(id).foodSide

/** Two food sides that are exactly the same (for the "3 or more identical" discard). */
export const foodKey = (id: string) => [...foodsOf(id)].sort().join('+')

/** The item names the Pokémon version uses for the five foods. */
export const FOOD_LABEL: Record<WingspanFood | 'any', string> = {
  invertebrate: 'Honey', seed: 'Apricorn', fish: 'Lure', fruit: 'Berry', rodent: 'Rare Candy', any: 'any item',
}

export const pokemonName = (id: string) => WINGSPAN_POKEMON[id]?.name ?? birdOf(id).name

/** "a Lure", "an Apricorn". */
export const aOrAn = (word: string) => `${/^[AEIOU]/i.test(word) ? 'an' : 'a'} ${word}`
