// Wingspan Pocket's look, read through the active WingspanLook (looks.ts): the "Field Pokédex" by default, or the
// Notebook, Menu or Holo look. Colours here are this game's own, not Home's lamp; nothing says anything by colour
// alone (every chip has its text). The screens read WS / WS_FONT / WS_FOOD at render time.
import type { WingspanFood } from '../../data/wingspanCards'
import { getLook } from './looks'
import type { Colors } from './looks'

/** The active look's colours. Read at render time, so a look switch only needs the screens to re-mount. */
export const WS: Colors = new Proxy({} as Colors, { get: (_t, k) => (getLook().c as unknown as Record<string, string>)[k as string] })

export const WS_FONT = {
  get ui() { return getLook().font.ui },
  /** numerals and small caps */
  get dot() { return getLook().font.dot },
  /** headings and captions */
  get head() { return getLook().font.head },
}

/** Radius, hairline width and numerals size, scaled for the active look (the Pokédex's are 1). */
export const R = (n: number): number => Math.max(1, Math.round(n * getLook().s.r))
export const bw = (n: number): number => Math.max(1, Math.round(n * getLook().s.bw))
export const dz = (n: number): number => { const k = getLook().s.dz; return k === 1 ? n : Math.max(9, n * k) }

const FOOD_BASE: Record<WingspanFood | 'any', { name: string; short: string }> = {
  invertebrate: { name: 'Honey', short: 'HNY' },
  seed:         { name: 'Apricorn', short: 'APR' },
  fish:         { name: 'Lure', short: 'LUR' },
  fruit:        { name: 'Berry', short: 'BRY' },
  rodent:       { name: 'Rare Candy', short: 'CDY' },
  any:          { name: 'Any item', short: 'ANY' },
}

/** The five foods: a Pokémon word, a short label for tight places, and a colour. Each also has its own shape in marks.tsx. */
export const WS_FOOD = new Proxy({} as Record<WingspanFood | 'any', { name: string; short: string; color: string }>, {
  get: (_t, k) => {
    const f = k as WingspanFood | 'any'
    return FOOD_BASE[f] ? { ...FOOD_BASE[f], color: getLook().food[f] } : undefined
  },
})

/** Type chips: the colour is a tint behind the type's name, never the only signal. Group A (Water, Flying, Bug) is the "beak left" half. */
export const WS_TYPE: Record<string, string> = {
  Normal: '#A8A878', Fire: '#F08030', Water: '#6890F0', Electric: '#F8D030', Grass: '#78C850', Ice: '#98D8D8',
  Fighting: '#C03028', Poison: '#A040A0', Ground: '#E0C068', Flying: '#A890F0', Psychic: '#F85888', Bug: '#A8B820',
  Rock: '#B8A038', Ghost: '#705898', Dragon: '#7038F8', Dark: '#705848', Steel: '#B8B8D0', Fairy: '#EE99AC',
}

export function pokemonArtUrl(dex: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`
}
