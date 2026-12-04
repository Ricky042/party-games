// War of Light: the Corps on a card, option A (final_A/dc-pass/README_ROUND_W.md W1, the user's pick): the name bar is
// the Corps shade, the text box a light tint of the card type, the Corps named in the foot. The cost box stays white.
// A card with no Corps (Punch, Vulnerability, Weakness, the Lantern Charge) is the plain cream card.
import type { CardFaceData } from './types'
import { color } from './tokens'

export type WlCorps = Exclude<NonNullable<CardFaceData['corps']>, 'none'>

/** Each Corps: its shade (`cc`), the text on it (`ct`), its light shade (`cl`, a Line-Up row's name area), its short
 *  and full names. */
export const CORPS: Record<WlCorps, { cc: string; ct: string; cl: string; name: string; full: string }> = {
  yellow: { cc: '#f3d55b', ct: color.ink, cl: 'color-mix(in oklch, #f3d55b 65%, #f6eedb)', name: 'Yellow', full: 'Sinestro Corps' },
  black: { cc: '#2b2119', ct: '#f6eedb', cl: '#b3a999', name: 'Black', full: 'Black Lanterns' },
  red: { cc: '#f0877d', ct: color.ink, cl: 'color-mix(in oklch, #f0877d 65%, #f6eedb)', name: 'Red', full: 'Red Lanterns' },
  white: { cc: '#ffffff', ct: color.ink, cl: '#fffdf8', name: 'White', full: 'White Lantern' },
  blue: { cc: '#86bdf0', ct: color.ink, cl: 'color-mix(in oklch, #86bdf0 65%, #f6eedb)', name: 'Blue', full: 'Blue Lanterns' },
  violet: { cc: '#eaa0d6', ct: color.ink, cl: 'color-mix(in oklch, #eaa0d6 65%, #f6eedb)', name: 'Violet', full: 'Star Sapphires' },
  orange: { cc: '#f6b06a', ct: color.ink, cl: 'color-mix(in oklch, #f6b06a 65%, #f6eedb)', name: 'Orange', full: 'Larfleeze' },
  indigo: { cc: '#aaa6e8', ct: color.ink, cl: 'color-mix(in oklch, #aaa6e8 65%, #f6eedb)', name: 'Indigo', full: 'Indigo Tribe' },
  green: { cc: '#8fd19d', ct: color.ink, cl: 'color-mix(in oklch, #8fd19d 65%, #f6eedb)', name: 'Green', full: 'Green Lanterns' },
  // Saltroad's Houses (docs/games/dc-saltroad.md "The look"): terracotta, mirage violet, sun-orange, gold
  wardens: { cc: '#c8714a', ct: '#fbf3e4', cl: 'color-mix(in oklch, #c8714a 55%, #f3e6cc)', name: 'Wardens', full: 'Wardens of the Stone Well' },
  runners: { cc: '#9a82c9', ct: '#fbf3e4', cl: 'color-mix(in oklch, #9a82c9 55%, #f3e6cc)', name: 'Dunerunners', full: 'The Dunerunners' },
  embers: { cc: '#e98a2c', ct: '#22180f', cl: 'color-mix(in oklch, #e98a2c 55%, #f3e6cc)', name: 'Embers', full: 'The Ember Cult' },
  ledgers: { cc: '#d6a93a', ct: '#1d1a2b', cl: 'color-mix(in oklch, #d6a93a 55%, #f3e6cc)', name: 'Ledgers', full: 'The Ledger Houses' },
}

const CREAM = '#f6eedb'

export interface CorpsLook {
  /** the name bar */
  bar: string
  /** the text on the name bar */
  barInk: string
  /** White's bar: a 3 px rule under it, so it reads on the cream */
  rule?: string
  /** the text box (the card's ground) */
  ground: string
  /** a Line-Up row's name area */
  light: string
  name: string
  full: string
}

/** How a War of Light card draws its Corps, or null for any other card. A card with no Corps in a War of Light game
 *  (`corps: 'none'`) is the plain cream card: its bar and ground are cream. */
export function corpsLook(card: CardFaceData): CorpsLook | null {
  if (!card.corps) return null
  if (card.corps === 'none') return { bar: CREAM, barInk: color.ink, ground: CREAM, light: CREAM, name: '', full: '' }
  const c = CORPS[card.corps]
  return {
    bar: c.cc, barInk: c.ct, ...(card.corps === 'white' ? { rule: 'inset 0 -3px 0 #e2dccd' } : {}),
    // the text box takes the Corps colour, not the type's (the user, 2026-11-08: cards should be their colour more)
    ground: card.corps === 'white' ? CREAM : card.corps === 'black' ? '#c4baab' : `color-mix(in oklch, ${c.cc} 50%, ${CREAM})`, light: c.cl, name: c.name, full: c.full,
  }
}

/** The new keyword tags' grounds (W2): Fallen's mark, Mill, Delirium, Stays; Dredge and Tithe (#310, our own). */
export const WL_TAG = { fallen: '#ff7062', mill: '#1f6fc0', delirium: '#7a2463', stays: '#5a4a3a', dredge: '#2f5d50', tithe: '#8a5a12' }

/** Each Corps' strong colour (the commander's header and the crowns on seat tokens, W3) and whether ink reads on it. */
export const CORPS_HEX: Record<WlCorps, { hex: string; light: boolean }> = {
  yellow: { hex: '#e8b416', light: true }, black: { hex: '#141010', light: false }, red: { hex: '#c8141e', light: false },
  white: { hex: '#ffffff', light: true }, blue: { hex: '#2a7fd4', light: true }, violet: { hex: '#c2389b', light: false },
  orange: { hex: '#ee7b1c', light: true }, indigo: { hex: '#3b3a96', light: false }, green: { hex: '#2e9e48', light: true },
  wardens: { hex: '#2f9c95', light: true }, runners: { hex: '#7a5cb8', light: false }, embers: { hex: '#e2761b', light: true }, ledgers: { hex: '#c99a22', light: true },
}
