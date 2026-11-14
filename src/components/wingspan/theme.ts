// Wingspan Pocket's look: the classic handheld menu (looks.ts). Colours here are this game's own, not Home's lamp;
// nothing says anything by colour alone (every chip has its text).
import type { WingspanFood } from '../../data/wingspanCards'
import { getLook } from './looks'

const LOOK = getLook()

export const WS = LOOK.c

export const WS_FONT = LOOK.font

/** Radius, hairline width and numerals size, scaled for the handheld look. */
export const R = (n: number): number => Math.max(1, Math.round(n * LOOK.s.r))
export const bw = (n: number): number => Math.max(1, Math.round(n * LOOK.s.bw))
export const dz = (n: number): number => Math.max(9, n * LOOK.s.dz)

const FOOD_BASE: Record<WingspanFood | 'any', { name: string; short: string }> = {
  invertebrate: { name: 'Honey', short: 'HNY' },
  seed:         { name: 'Apricorn', short: 'APR' },
  fish:         { name: 'Lure', short: 'LUR' },
  fruit:        { name: 'Berry', short: 'BRY' },
  rodent:       { name: 'Rare Candy', short: 'CDY' },
  any:          { name: 'Any item', short: 'ANY' },
}

/** The five foods: a Pokémon word, a short label for tight places, and a colour. Each also has its own shape in marks.tsx. */
export const WS_FOOD = Object.fromEntries(
  (Object.keys(FOOD_BASE) as (WingspanFood | 'any')[]).map(f => [f, { ...FOOD_BASE[f], color: LOOK.food[f] }]),
) as Record<WingspanFood | 'any', { name: string; short: string; color: string }>

/** Type chips: the colour is a tint behind the type's name, never the only signal. Group A (Water, Flying, Bug) is the "beak left" half. */
export const WS_TYPE: Record<string, string> = {
  Normal: '#A8A878', Fire: '#F08030', Water: '#6890F0', Electric: '#F8D030', Grass: '#78C850', Ice: '#98D8D8',
  Fighting: '#C03028', Poison: '#A040A0', Ground: '#E0C068', Flying: '#A890F0', Psychic: '#F85888', Bug: '#A8B820',
  Rock: '#B8A038', Ghost: '#705898', Dragon: '#7038F8', Dark: '#705848', Steel: '#B8B8D0', Fairy: '#EE99AC',
}

export function pokemonArtUrl(dex: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`
}

/** The PokéAPI pixel front sprite (96 px native, drawn pixelated). */
export function pokemonSpriteUrl(dex: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dex}.png`
}
