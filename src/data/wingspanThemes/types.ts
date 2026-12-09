// A theme pack: what a Wingspan Pocket theme says (the words dictionary) and calls each card (the roster). Size and
// group are NOT stored: the engine reads them from cardHeight / cardGroup, so a theme can only change names and art.
// Packs load by dynamic import() from the lab (components/wingspan/labThemes.tsx); the Pokémon dictionary stays in words.ts.
import type { WsWords } from '../../utils/wingspan/words'
import type { Archetype } from '../wingspanBestiary'

export type { Archetype }
export interface RosterEntry { name: string; archetype: Archetype; habitat: string }
export interface ThemePack {
  words: WsWords
  /** keyed by the same card ids as WINGSPAN_POKEMON */
  roster: Record<string, RosterEntry>
  /** set once the roster carries the pack's own final names (the names tests then apply) */
  filled?: boolean
}
