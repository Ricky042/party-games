// Tend "Valley Road" colours (docs/design/tend-valley-road/SPEC.md section 2, decision 377). Tend has its own world,
// so these are the game's own tokens rather than the shared lamp.
import type { Season } from '../../../utils/tend/tendValley'
import { TEND_FONT } from '../theme'

/** Type (SPEC.md section 2): Bricolage Grotesque (600 and 800, loaded in index.html) for display text: titles, painted
 *  buttons and key numbers. Body text stays in the UI face; both fall back to Figtree, then the system face. */
export const VR_FONT = {
  display: `'Bricolage Grotesque', ${TEND_FONT.ui}`,
  ui: TEND_FONT.ui,
} as const

export const VR = {
  ink: '#23202F',
  cream: '#F7F1E3',
  sand: '#F1DCC3',
  road: '#E7C39E',
  roadDash: '#B98A6A',
  gold: '#FFE27A',
  goldShadow: '#B98A10',
} as const

/** Family colours and their tints: the same meaning on goods, awnings, stalls and task cards. */
export const FAMILY = {
  farm: '#6BBF4A', mining: '#F2B84B', fish: '#5EB5DC', social: '#E5524E', badge: '#5B2A6E', wood: '#7A4A6A',
} as const
export const TINT = {
  farm: '#CDEABC', mining: '#FBE3AE', fish: '#C6E4F4', social: '#F6C4C1', badge: '#D9C2E3', wood: '#DEC6D6',
} as const
export type Family = keyof typeof FAMILY

/** The sky's seven flat bands, top to bottom, for each season (motion.html `SKY`: day, sunset, night). */
export const SKY: Record<Season, readonly string[]> = {
  1: ['#7FC1EC', '#9DD0F0', '#BDE0F0', '#DDEBE0', '#F4EDCB', '#FBE4B5', '#FDD9A5'],
  2: ['#5E5AA6', '#7C63AE', '#A870B0', '#D27FA6', '#F09A92', '#F7B88C', '#FBD69A'],
  3: ['#2A2660', '#38306E', '#4E387C', '#734A88', '#A25F8C', '#CD7B8C', '#E99B93'],
}
/** How much the night veil darkens the land in each season. */
export const NIGHT_VEIL: Record<Season, number> = { 1: 0, 2: 0, 3: 0.22 }

/** The valley's layers (far mountains, mid hills, near ground, front grass) and the things on them. */
export const LAND = {
  far: '#D88FA6', farLit: '#F3B9A8',
  mid: '#B583B6', mid2: '#9A78B4', midTree: '#8565A6',
  near: '#7DBB8E', nearRim: '#B9E0A8',
  front: '#3E7A62', front2: '#4E8A6E',
  bush: '#5FA07C', bushLit: '#6FB088',
  sun: '#FFE9A8', cloud: '#FFD9CC',
  shadow: 'rgba(46,30,70,.24)',
  night: '#1B1640',
} as const

/** A flat banded sky (no gradient blur): each colour holds its share of the height. */
export const bands = (c: readonly string[]) =>
  `linear-gradient(${c.map((k, i) => `${k} ${(i * 100) / c.length}% ${((i + 1) * 100) / c.length}%`).join(',')})`
