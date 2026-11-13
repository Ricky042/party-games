// The "Field Pokédex" look for Wingspan Pocket: its own world (dark glass, a red shell, dot-matrix numerals, type chips),
// not Home's lamp. Colours here are this game's own; nothing says anything by colour alone (every chip has its text).
import type { WingspanFood } from '../../data/wingspanCards'

export const WS = {
  shell: '#C9302C',        // the red casing
  shellDeep: '#8E1F1D',
  shellHi: '#E5524A',
  glass: '#0B151A',        // the screen
  glassRaised: '#12232B',
  glassLine: '#24424D',
  glow: '#6CF5C2',         // the screen's lit green: numerals, active marks
  glowDim: '#2E8F78',
  ink: '#E8F5F1',          // text on glass
  inkDim: '#8FB3AB',
  paper: '#F1ECE0',        // text on the shell
  warn: '#FFC857',
}

export const WS_FONT = {
  ui: "'Chakra Petch', 'Barlow Condensed', system-ui, sans-serif",
  dot: "'VT323', 'Chakra Petch', ui-monospace, monospace",
}

/** The five foods: a Pokémon word, a short label for tight places, and a colour. Each also has its own shape in marks.tsx. */
export const WS_FOOD: Record<WingspanFood | 'any', { name: string; short: string; color: string }> = {
  invertebrate: { name: 'Honey', short: 'HNY', color: '#F2B632' },
  seed:         { name: 'Apricorn', short: 'APR', color: '#8CCB5A' },
  fish:         { name: 'Lure', short: 'LUR', color: '#4DB6E8' },
  fruit:        { name: 'Berry', short: 'BRY', color: '#E8587A' },
  rodent:       { name: 'Rare Candy', short: 'CDY', color: '#B084F0' },
  any:          { name: 'Any item', short: 'ANY', color: '#FFF1A8' },
}

/** Type chips: the colour is a tint behind the type's name, never the only signal. Group A (Water, Flying, Bug) is the "beak left" half. */
export const WS_TYPE: Record<string, string> = {
  Normal: '#A8A878', Fire: '#F08030', Water: '#6890F0', Electric: '#F8D030', Grass: '#78C850', Ice: '#98D8D8',
  Fighting: '#C03028', Poison: '#A040A0', Ground: '#E0C068', Flying: '#A890F0', Psychic: '#F85888', Bug: '#A8B820',
  Rock: '#B8A038', Ghost: '#705898', Dragon: '#7038F8', Dark: '#705848', Steel: '#B8B8D0', Fairy: '#EE99AC',
}

export function pokemonArtUrl(dex: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`
}
