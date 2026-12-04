// Crucible's look: a night apothecary. Indigo glass (the lamp, hue 275) trimmed in copper and brass; the four essences
// are glowing liquids in vials, and they are game content (each is a colour the cards talk about), so they live here and
// not in the lamp. Libre Caslon Display for the labels on the jars, Bodoni Moda for every number, Figtree for the words.
import type { CSSProperties } from 'react'
import type { Ess } from '../../data/crucible'
import { getGame } from '../../design/games'

const LAMP = getGame('crucible')!.lamp

export const CR = {
  night: LAMP.night,
  table: LAMP.table,
  raised: LAMP.raised,
  deep: LAMP.deep,
  accent: LAMP.accent,
  foil: LAMP.foil,
  /** glass panels: the lamp's night, a little see-through */
  glass: 'rgba(26,30,54,.82)',
  glassSolid: '#171a30',
  ink: '#eceeff',
  dim: '#a2a9d4',
  faint: 'rgba(236,238,255,.1)',
  copper: '#c9824e',
  copperDeep: '#7a4424',
  brass: '#dcb878',
  brassEdge: 'rgba(220,184,120,.42)',
  edge: 'rgba(167,183,255,.24)',
  danger: '#ff8a8a',
  good: '#9fe8b0',
} as const

export const F = {
  disp: "'Libre Caslon Display', 'Bodoni Moda', serif",
  num: "'Bodoni Moda', serif",
  body: "'Figtree', system-ui, sans-serif",
} as const

/** The four essences: the liquid, its deep (the bottom of the vial), its glow, and ink that reads on it. */
export interface EssLook { name: string; liquid: string; deep: string; glow: string; ink: string; hue: number }
export const ESS_LOOK: Record<Ess, EssLook> = {
  ember: { name: 'Ember', liquid: 'oklch(.72 .17 40)', deep: 'oklch(.46 .15 35)', glow: 'oklch(.72 .17 40 / .55)', ink: '#2a0f05', hue: 40 },
  tide: { name: 'Tide', liquid: 'oklch(.72 .12 220)', deep: 'oklch(.44 .11 230)', glow: 'oklch(.72 .12 220 / .55)', ink: '#04202c', hue: 220 },
  bloom: { name: 'Bloom', liquid: 'oklch(.76 .15 145)', deep: 'oklch(.47 .13 150)', glow: 'oklch(.76 .15 145 / .55)', ink: '#06240e', hue: 145 },
  gold: { name: 'Gold', liquid: 'oklch(.84 .13 90)', deep: 'oklch(.56 .12 80)', glow: 'oklch(.84 .13 90 / .55)', ink: '#2a2104', hue: 90 },
}
/** `any`: a prism of all four */
export const ANY_FILL = `conic-gradient(from 200deg, ${ESS_LOOK.ember.liquid}, ${ESS_LOOK.gold.liquid}, ${ESS_LOOK.bloom.liquid}, ${ESS_LOOK.tide.liquid}, ${ESS_LOOK.ember.liquid})`

/** A seat's own glint (seat chips, the turn marker): not an essence colour, so it never reads as one. */
const SEAT = ['#e8c88a', '#c9b6ff', '#f2a7c8', '#9fd8e8', '#d6e39a'] as const
export const seatGlint = (i: number) => SEAT[((i % SEAT.length) + SEAT.length) % SEAT.length]

/** The apothecary at night: indigo glass, the lamp's light from above, a faint brass glow from the bench. */
export const ROOM: CSSProperties = {
  background: `radial-gradient(130% 60% at 50% -8%, ${LAMP.raised} 0%, ${LAMP.table} 30%, ${LAMP.night} 78%), ${LAMP.night}`,
  color: CR.ink, fontFamily: F.body,
}

/** A glass panel with a brass edge. */
export const glass = (extra: CSSProperties = {}): CSSProperties => ({
  background: `linear-gradient(180deg, rgba(51,56,85,.72), ${CR.glass})`,
  boxShadow: `inset 0 0 0 1px ${CR.edge}, inset 0 1px 0 rgba(255,255,255,.06)`,
  borderRadius: 14, ...extra,
})

export const safeTop = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const safeBottom = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'

export const AGE = ['I', 'II', 'III'] as const
export const ageNumeral = (age: number) => AGE[Math.max(0, Math.min(2, age - 1))]
