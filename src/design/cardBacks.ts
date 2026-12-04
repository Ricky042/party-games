// Printed card backs (Direction A, "Card backs become print jobs"). Final, design round 4.
// Home: src/design/cardBacks.ts (replaces the CSS-pattern file). Component: src/design/components/PrintedCardBack.tsx
//
// A card back always means "hidden": secret cards, the Home / Create room decks, face-down coasters
// and dead tokens. Every back is printed in two inks on the lamp's `deep` ground:
//   - accent at 50 % (35 % on a dead token): the pattern
//   - foil = oklch(.90 .07 h) of the accent's hue: border, medallion, corner index, aura
//
// Everything below is data. PrintedCardBack.tsx reads it; nothing here touches the DOM.
// Coordinates:
//   - pattern tiles: px at the reference card width 124 (HV3's Clocktower deck); the whole pattern
//     is scaled by patternScale(width) and anchored at the card's centre.
//   - medallions: a 100 x 100 box, centre 50 50; stroke widths are in those units at full detail.
//   - emblems: the 24 grid of icons.tsx, one `d` string each.

import type { CardBackId, EmblemId } from './games'
import type { Lamp } from './tokens'
import { hexA } from './utils'

/** Backs for the games outside the seven (Werewolf, Charades, ...). Same printing, a plain pattern, the game's own emblem. */
export type ExtraBackId = 'rules' | 'hatch' | 'dotgrid' | 'stripes' | 'fineRings'
export type PrintedBackId = CardBackId | ExtraBackId
export type Ink = 'accent' | 'foil' | 'deep'

// ─────────────────────────────────────────────────────────────────────────────
// 0. Colour: the foil ink
// ─────────────────────────────────────────────────────────────────────────────
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function hexToOklch(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => lin(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360]
}

function oklchToRgb(L: number, C: number, H: number): [number, number, number] {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

/** oklch(L C h) → '#RRGGBB', bringing out-of-gamut colours in by lowering chroma only. */
export function oklchHex(L: number, C: number, H: number): string {
  let c = C, rgb = oklchToRgb(L, c, H)
  while (c > 0 && rgb.some(v => v < -0.0005 || v > 1.0005)) { c -= 0.002; rgb = oklchToRgb(L, c, H) }
  return '#' + rgb.map(v => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** The foil ink: oklch(.90 .07 h) at the accent's hue. Clocktower '#C3AEFF' → '#E0D6FF'. */
export function foilFor(accent: string): string {
  return oklchHex(0.9, 0.07, hexToOklch(accent)[2])
}

/** Lamp plus the optional new `foil` token; without it the foil is derived from the accent. */
export type BackLamp = Pick<Lamp, 'accent' | 'deep'> & { foil?: string }
export const lampFoil = (lamp: BackLamp) => lamp.foil ?? LAMP_FOILS[lamp.accent.toUpperCase()] ?? foilFor(lamp.accent)

/**
 * The seven lamps' foils as drawn on HV3 (keyed by accent). Add these to games.ts as `lamp.foil`;
 * until then CardBack looks them up here. foilFor() lands within 1-3 steps of them (HV3 measured
 * the hue on the table colour for a few games).
 */
export const LAMP_FOILS: Record<string, string> = {
  '#C3AEFF': '#E0D6FF', // botc
  '#88C1FF': '#BCE2FF', // fakeArtist
  '#EEA0DC': '#FDCDF0', // whatOnEarth
  '#83D494': '#BEECC6', // spyfall
  '#F6AB6B': '#FFD4B0', // twoRooms
  '#47D6CF': '#A8EEE8', // prey
  '#FF9DA5': '#FFCCCF', // skull
  '#B7C86B': '#D9E5B1', // harmonies
  '#54CFF5': '#ACE9FF', // duel
  '#E1B75C': '#F3DBA9', // wingspan (coming soon)
  '#FFAD91': '#FED8CA', // dc
  '#61D7B2': '#B0EED7', // tend
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Size tiers
// ─────────────────────────────────────────────────────────────────────────────
// print  width ≥ 180  the reveal card (240 x 336) and anything that big
// deck   100 – 179    HV3's decks (124 x 180 Clocktower, 116 x 180)
// mini   64 – 99      HV3's side decks (92 x 132), More games decks, secret cards in lists
// chip   < 64         44 x 62 thumbnails (join-error pile, See all strips)
// token  variant="token": the dead-token disc, pattern only
export type BackTier = 'print' | 'deck' | 'mini' | 'chip'

export interface TierSpec {
  radius: number                 // card corner radius
  rim: { inset: number; width: number; radius: number; alpha: number }         // foil
  rule?: { inset: number; width: number; radius: number; alpha: number }       // accent
  band?: { outer: number; inner: number }  // where the per-game border decoration lives
  medallion: number              // medallion size as a fraction of the card width
  detail: 'full' | 'simple'      // medallion detail (full needs >= 80 px; see medallionDetail)
  index?: { inset: number; plate: number; emblem: number; stroke: number }     // corner index, px
  aura: boolean                  // orbit rings (rays), dot halo (dots)
}

export const BACK_TIERS: Record<BackTier, TierSpec> = {
  print: {
    radius: 14,
    rim: { inset: 10, width: 1.5, radius: 9, alpha: 0.75 },
    rule: { inset: 18, width: 1, radius: 5, alpha: 0.45 },
    band: { outer: 10, inner: 18 },
    medallion: 0.5, detail: 'full',
    index: { inset: 24, plate: 22, emblem: 14, stroke: 1.5 },
    aura: true,
  },
  deck: {
    radius: 12,
    rim: { inset: 5, width: 1.5, radius: 8, alpha: 0.7 },   // = HV3 .hv3f-rim
    band: { outer: 5, inner: 10 },
    medallion: 0.74, detail: 'full',                         // 124 wide → 92, HV3's Clocktower rosette
    index: { inset: 12, plate: 16, emblem: 11, stroke: 1.5 },
    aura: true,
  },
  mini: {
    radius: 10,
    rim: { inset: 5, width: 1.2, radius: 6, alpha: 0.7 },
    medallion: 0.5, detail: 'simple',
    aura: false,
  },
  chip: {
    radius: 6,
    rim: { inset: 3, width: 1, radius: 3.5, alpha: 0.6 },
    medallion: 0.5, detail: 'simple',
    aura: false,
  },
}

export const backTier = (width: number): BackTier =>
  width >= 180 ? 'print' : width >= 100 ? 'deck' : width >= 64 ? 'mini' : 'chip'

/** Pattern scale: 1 at 124 wide; 1.25 at 240 (lattice 16 px, as A-S05); .7 at 36 (lattice 9 px, as the dead token). */
export const patternScale = (width: number, density = 1) =>
  Math.min(1.25, Math.max(0.7, Math.sqrt(width / 124))) * density

/** Medallion size in px for a card of this width (never taller than 70 % of the card). */
export const medallionSize = (width: number, height: number) =>
  Math.round(Math.min(width * BACK_TIERS[backTier(width)].medallion, height * 0.7))

// ─────────────────────────────────────────────────────────────────────────────
// 2. Patterns (first ink)
// ─────────────────────────────────────────────────────────────────────────────
export interface TileLayer {
  d: string
  ink: Ink
  /** stroke width in tile px; omit for a filled shape */
  sw?: number
  /** multiplies the ink's alpha (accent: the pattern alpha; foil: 1 on a card) */
  alpha?: number
  join?: 'miter' | 'round'
}
export type PatternDef =
  | { kind: 'tile'; w: number; h: number; rotate?: number; layers: TileLayer[] }
  | { kind: 'burst'; rays: number; wedge: number }          // wedges of `wedge` deg every 360/rays, from 12 o'clock
  | { kind: 'rings'; period: number; sw: number }           // concentric grooves from the centre

const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
const HEX_A = 5.5, HEX_H = +(HEX_A * Math.sqrt(3)).toFixed(3)   // flat-top honeycomb, side 5.5

export const PATTERNS: Record<PrintedBackId, PatternDef> = {
  // Clocktower: diagonal lattice, 13 px pitch (16 at 240)
  lattice: { kind: 'tile', w: 13, h: 13, rotate: 45, layers: [{ d: 'M0 6.5H13M6.5 0V13', ink: 'accent', sw: 1.5 }] },
  // Prey: hex mesh, side 5.5
  grid: {
    kind: 'tile', w: 3 * HEX_A, h: HEX_H, layers: [{
      d: `M0 ${HEX_H / 2}L${HEX_A / 2} 0H${1.5 * HEX_A}L${2 * HEX_A} ${HEX_H / 2}L${1.5 * HEX_A} ${HEX_H}H${HEX_A / 2}ZM${2 * HEX_A} ${HEX_H / 2}H${3 * HEX_A}`,
      ink: 'accent', sw: 1.3, join: 'miter',
    }],
  },
  // Fake Artist: pointillist dots, 9 px staggered grid (the halo in foil is the aura)
  dots: { kind: 'tile', w: 9, h: 9, layers: [{ d: [dot(4.5, 4.5, 1.8), dot(0, 0, 1.8), dot(9, 0, 1.8), dot(0, 9, 1.8), dot(9, 9, 1.8)].join(''), ink: 'accent' }] },
  // What On Earth: pulp starburst, 24 rays of 5 deg
  rays: { kind: 'burst', rays: 24, wedge: 5 },
  // Spyfall: pinstripe, 7 px, every fourth stripe in foil
  pinstripe: {
    kind: 'tile', w: 28, h: 7, layers: [
      { d: 'M3.5 0V7M10.5 0V7M17.5 0V7', ink: 'accent', sw: 1.2 },
      { d: 'M24.5 0V7', ink: 'foil', sw: 1, alpha: 0.35 },
    ],
  },
  // Two Rooms: chevron bands 18 px, a hairline fuse in foil between them
  chevron: {
    kind: 'tile', w: 18, h: 18, layers: [
      { d: 'M-9 4.5L0 13.5L9 4.5L18 13.5L27 4.5', ink: 'accent', sw: 4.6, join: 'miter' },
      { d: 'M-9 -4.5L0 4.5L9 -4.5L18 4.5L27 -4.5M-9 13.5L0 22.5L9 13.5L18 22.5L27 13.5', ink: 'foil', sw: 0.9, alpha: 0.3, join: 'miter' },
    ],
  },
  // Skull: coaster grooves, 8 px
  rings: { kind: 'rings', period: 8, sw: 1.4 },
  // Harmonies: a meadow of small leaves, 14 px staggered, every other leaf turned
  meadow: {
    kind: 'tile', w: 14, h: 14, layers: [
      { d: 'M1.6 6.2c0-2.8 1.8-4.6 4.6-4.6 0 2.8-1.8 4.6-4.6 4.6zM12.4 12.4c0-2.8-1.8-4.6-4.6-4.6 0 2.8 1.8 4.6 4.6 4.6z', ink: 'accent' },
    ],
  },
  // 7 Wonders Duel (round 2): a tiny skyline on a horizon line, repeated in offset rows, 18 × 12
  horizon: {
    kind: 'tile', w: 18, h: 12, layers: [
      { d: 'M0 10h3V7h2v3h2l2-4 2 4h2V6h2v4h3', ink: 'accent', sw: 1.1, join: 'miter' },
    ],
  },

  // Coming soon (stand-ins until design supplies them). Wingspan Pocket: a flock in flight, 14 × 12 staggered
  flock: {
    kind: 'tile', w: 14, h: 12, layers: [
      { d: 'M1.5 4c1.2-1.2 2.3-1.2 3 0 .7-1.2 1.8-1.2 3 0M8.5 10c1.2-1.2 2.3-1.2 3 0 .7-1.2 1.8-1.2 3 0', ink: 'accent', sw: 1.1 },
    ],
  },
  // Tend: crossed-out boxes of a farm sheet, 10 px staggered
  furrow: { kind: 'tile', w: 10, h: 10, layers: [{ d: 'M1.2 1.2l3.6 3.6M4.8 1.2L1.2 4.8M6.2 6.2l3.6 3.6M9.8 6.2L6.2 9.8', ink: 'accent', sw: 1 }] },
  // Crucible: bubbles rising through indigo glass, three sizes on a 14 × 16 tile
  phial: { kind: 'tile', w: 14, h: 16, layers: [{ d: dot(3.5, 4, 1.3) + dot(10.5, 8.5, 0.9) + dot(5, 13, 0.6), ink: 'accent' }, { d: dot(11, 2.5, 0.5), ink: 'foil', alpha: 0.6 }] },
  // The DC Comics Deck-Building Game (final_A/dc/HANDOFF_DC.md §8.4): staggered Ben-Day dots on an 8 × 8 tile
  // Duel for Middle-earth (final_A/lotr): design drew a whole back (svg/card/back.svg, PrintedCardBack draws it); this
  // pattern is only the fallback: two stars on a 14 px tile
  nightfall: { kind: 'tile', w: 14, h: 14, layers: [{ d: dot(3, 4, 0.8) + dot(10, 10, 0.6), ink: 'accent' }] },
  newsstand: { kind: 'tile', w: 8, h: 8, layers: [{ d: 'M0.75 2a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0M4.75 6a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0 -2.5 0', ink: 'accent' }] },

  // Fallback backs for the five extra games (HV3's patterns, now printed)
  rules: { kind: 'tile', w: 6, h: 6, layers: [{ d: 'M0 3H6', ink: 'accent', sw: 1.2 }] },
  hatch: { kind: 'tile', w: 8, h: 8, rotate: 45, layers: [{ d: 'M0 4H8', ink: 'accent', sw: 1.2 }] },
  dotgrid: { kind: 'tile', w: 8, h: 8, layers: [{ d: dot(4, 4, 1.5), ink: 'accent' }] },
  stripes: { kind: 'tile', w: 6, h: 6, layers: [{ d: 'M3 0V6', ink: 'accent', sw: 1.2 }] },
  fineRings: { kind: 'rings', period: 6, sw: 1.2 },
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Emblems (24 grid, stroke only; for the corner index and the fallback medallion)
// ─────────────────────────────────────────────────────────────────────────────
export const EMBLEM_PATHS: Record<EmblemId, string> = {
  clocktower: 'M7 21V9.5L12 3l5 6.5V21M4 21h16M9.4 12.5a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M12 11.2v1.3l.9.6M10.2 21v-3.2a1.8 1.8 0 0 1 3.6 0V21',
  neuromod: 'M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4zM6.8 12c1.6-2.4 3.3-3.4 5.2-3.4s3.6 1 5.2 3.4c-1.6 2.4-3.3 3.4-5.2 3.4S8.4 14.4 6.8 12z',
  brush: 'M20 3.5l-8.2 8.2M11.8 11.7c-1.7-.4-3.4.5-3.8 2.3-.3 1.3-.9 2-2.3 2.5 2.6 1.3 5.6.8 6.6-1.3.6-1.2.3-2.6-.5-3.5zM3 20.5c1.4-1 2.8-1 4.2 0M11 20.5c1.4-1 2.8-1 4.2 0',
  saucer: 'M2.5 13.5a9.5 3.4 0 1 0 19 0a9.5 3.4 0 1 0-19 0M7.3 12.4a4.7 4.7 0 0 1 9.4 0M8 19.5l-1.2 1.8M16 19.5l1.2 1.8M12 17v3.5',
  pin: 'M12 21.2s-6.2-6.4-6.2-11.1a6.2 6.2 0 0 1 12.4 0c0 4.7-6.2 11.1-6.2 11.1zM9.7 10a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0',
  doors: 'M3.8 4.5h6.7v16H3.8zM13.5 4.5h6.7v16h-6.7zM8.6 13v.01M15.4 13v.01',
  skull: 'M5 11.5a7 7 0 0 1 14 0v3l-2 1.2v3.3H7v-3.3l-2-1.2zM7.7 11.8a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M13.1 11.8a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M10 19v-2M12 19v-2M14 19v-2',
  harmonies: 'M13.9 12.6L11.65 16.5L7.15 16.5L4.9 12.6L7.15 8.7L11.65 8.7zM20.65 16.5L18.4 20.39L13.9 20.39L11.65 16.5L13.9 12.6L18.4 12.6zM20.65 8.7L18.4 12.6L13.9 12.6L11.65 8.7L13.9 4.81L18.4 4.81z',
  duel: 'M2.5 20.5h19M3.5 5.5h6M4.2 5.5v1.6h4.6V5.5M5.3 7.1v11.4M7.7 7.1v11.4M3.8 18.5h5.4M12 18.5L16.75 6l4.75 12.5M14.3 12.4h4.9M13.1 15.5h7.3',
  wingspan: 'M3.5 20.5l4-4M19.5 4.5C11 4.5 7.5 9.5 7.5 16.5c7 0 12-3.5 12-12zM7.5 16.5l8-8M10.2 13.8h3.6M12.4 11.6h3.4',
  lotr: 'M2.5 20.5L9 10.5l3 4 4-6 5.5 12zM16 1.8c1.8 1.8 2.8 3.3 2.8 4.8a2.8 2.8 0 0 1-5.6 0c0-1.2.9-2.1 1.4-2.8 0 .9.5 1.4.9 1.4 0-1.4-.5-2.3.5-3.4z',
  heat: 'M3.8 17A8.5 8.5 0 1 1 20.2 17M12 15.4l4.2-5.2M12 6.6v1.4M6.6 9.4l1 1M17.4 9.4l-1 1M9 20.5h6',
  lastLight: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 7.6c1.7 1.8 2.4 3.2 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.2.7-2.6 2.4-4.4zM12 19.8v2.2M12 2v2.2',
  crucible: 'M7.6 9.6A5.5 5.5 0 1 0 10.4 9.6M7.6 9.6V7M10.4 9.6V7M6.6 7h4.8M6.9 7a2.1 2.1 0 0 1 4.2 0M10.8 5.6l8.4 4.4v1.6M4.4 15.6h9.2M19.2 14.2v.01',
  tend: 'M12 20.5V11M12 11c0-3.2-2-5-5.2-5 0 3.2 2 5 5.2 5zM12 14c0-2.6 1.7-4.2 4.6-4.2 0 2.6-1.7 4.2-4.6 4.2zM3.5 20.5h17',
  dc: 'M9 5.6L3.6 6.8L6.6 20.6L9 20.1M9 3.5h10.5v17H9zM14.25 7.70L15.05 10.61L17.97 9.85L15.85 12.00L17.97 14.15L15.05 13.39L14.25 16.30L13.45 13.39L10.53 14.15L12.65 12.00L10.53 9.85L13.45 10.61Z',
}

/** The emblem each of the seven backs carries in its corner index. */
export const BACK_EMBLEM: Record<CardBackId, EmblemId> = {
  lattice: 'clocktower', grid: 'neuromod', dots: 'brush', rays: 'saucer', pinstripe: 'pin', chevron: 'doors', rings: 'skull', meadow: 'harmonies', horizon: 'duel',
  flock: 'wingspan', newsstand: 'dc', nightfall: 'lotr', furrow: 'tend', phial: 'crucible',
}

/** Extra games: which fallback back and emblem (24-grid path) each uses. */
export const EXTRA_BACKS: Record<string, { back: ExtraBackId; emblem: string }> = {
  werewolf: { back: 'rules', emblem: 'M16.5 17.8A7.8 7.8 0 0 1 9.2 4.1a8 8 0 1 0 10.6 10.6 7.7 7.7 0 0 1-3.3 3.1z' },
  charades: { back: 'hatch', emblem: 'M4 5.5h16v10H11l-4.5 3.5v-3.5H4z' },
  winkMurder: { back: 'dotgrid', emblem: 'M3 12s3.3-5.5 9-5.5S21 12 21 12s-3.3 5.5-9 5.5S3 12 3 12zM9 12.3c1.8 1.3 4.2 1.3 6 0' },
  twoTruths: { back: 'stripes', emblem: 'M5 4.5h14v6.5a7 7 0 0 1-14 0zM8.5 9.5h1.5M14 9.5h1.5M9 14c1.8 1.4 4.2 1.4 6 0' },
  botticelli: { back: 'fineRings', emblem: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.9-1.1 1.6v.5M12 16.9v.01' },
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Medallions (second ink), 100 x 100 box
// ─────────────────────────────────────────────────────────────────────────────
export interface MedLayer {
  d: string
  /** stroke ink; omit for fill-only */
  ink?: Ink
  /** stroke width in 100-box units (before `t`); multiplied by the detail's weight */
  sw?: number
  fill?: Ink
  alpha?: number
  /** transform: translate(x y) scale(s); the stroke is divided by s so it stays in 100-box units */
  t?: [number, number, number]
  /** '0 4' makes a dotted line (round caps) */
  dash?: string
  /** draw only at this detail; omit for both */
  only?: 'full' | 'simple'
}
export interface MedallionDef { layers: MedLayer[] }

const r2 = (n: number) => Math.round(n * 100) / 100
const polar = (r: number, deg: number, cx = 50, cy = 50): [number, number] =>
  [r2(cx + r * Math.sin((deg * Math.PI) / 180)), r2(cy - r * Math.cos((deg * Math.PI) / 180))]
export const circleD = (cx: number, cy: number, r: number) => dot(cx, cy, r)
const polyD = (pts: [number, number][]) => 'M' + pts.map(p => p.join(' ')).join('L') + 'Z'
const ticks = (n: number, r1: number, r2_: number, skip?: (i: number) => boolean, offset = 0) =>
  Array.from({ length: n }, (_, i) => i).filter(i => !skip?.(i))
    .map(i => { const a = offset + (i * 360) / n; const [x1, y1] = polar(r1, a); const [x2, y2] = polar(r2_, a); return `M${x1} ${y1}L${x2} ${y2}` }).join('')

/**
 * Roman numerals drawn as strokes (no text; the brief forbids text under 13 px).
 * Each numeral sits between a top and a bottom bar, like an engraved clock face.
 * `h` = height; I is a single stem, V and X are 0.56 h wide, 0.3 h apart.
 */
export function romanPath(numeral: string, cx: number, cy: number, h: number): string {
  const vw = h * 0.56, g = h * 0.3
  const ws = [...numeral].map(c => (c === 'I' ? 0 : vw))
  const total = ws.reduce((a, b) => a + b, 0) + g * (ws.length - 1)
  const top = r2(cy - h / 2), bot = r2(cy + h / 2), over = h * 0.2
  let x = cx - total / 2, d = ''
  ;[...numeral].forEach((c, i) => {
    if (c === 'I') d += `M${r2(x)} ${top}V${bot}`
    if (c === 'V') d += `M${r2(x)} ${top}L${r2(x + vw / 2)} ${bot}L${r2(x + vw)} ${top}`
    if (c === 'X') d += `M${r2(x)} ${top}L${r2(x + vw)} ${bot}M${r2(x + vw)} ${top}L${r2(x)} ${bot}`
    x += ws[i] + g
  })
  const l = r2(cx - total / 2 - over), r = r2(cx + total / 2 + over)
  return d + `M${l} ${top}H${r}M${l} ${bot}H${r}`
}

const DISC = circleD(50, 50, 46)
const RING = circleD(50, 50, 40)
const HEX = (r: number) => polyD([0, 60, 120, 180, 240, 300].map(a => polar(r, a)))
// 8-point compass star: cardinal points 34, diagonals 20, waist 6.5
const STAR = polyD(Array.from({ length: 16 }, (_, i) => polar(i % 2 ? 6.5 : i % 4 === 0 ? 34 : 20, i * 22.5)))
const STAR_HALVES = [0, 90, 180, 270].map(a => polyD([[50, 50], polar(34, a), polar(6.5, a - 22.5)])).join('')

const disc = (shape = DISC): MedLayer => ({ d: shape, fill: 'deep', ink: 'foil', sw: 2 })
const ring = (alpha = 0.5, shape = RING): MedLayer => ({ d: shape, ink: 'foil', sw: 1.2, alpha })

export const MEDALLIONS: Record<CardBackId, MedallionDef> & { fallback: MedallionDef } = {
  // Clocktower: A's clock-face rosette (HV3 exactly, numerals now strokes)
  lattice: {
    layers: [
      disc(),
      { ...ring(0.55), only: 'full' },
      { d: ticks(12, 40, 45, i => i % 3 === 0), ink: 'foil', sw: 1, only: 'full' },
      { d: ticks(4, 38, 45), ink: 'foil', sw: 1.6 },
      { d: romanPath('XII', 50, 27.5, 8) + romanPath('III', 72.5, 50, 8) + romanPath('VI', 50, 72.5, 8) + romanPath('IX', 27.5, 50, 8), ink: 'foil', sw: 1.2, only: 'full' },
      { d: Array.from({ length: 8 }, (_, i) => circleD(...polar(30, 22.5 + i * 45), 2.2)).join(''), fill: 'foil', alpha: 0.7, only: 'full' },
      { d: EMBLEM_PATHS.clocktower, ink: 'foil', sw: 1.9, t: [38.5, 38, 0.96], only: 'full' },
      { d: EMBLEM_PATHS.clocktower, ink: 'foil', sw: 2.6, t: [26, 26, 2], only: 'simple' },
    ],
  },
  // Prey: neuromod eye in a hex, scan ticks at the vertices
  grid: {
    layers: [
      disc(HEX(46)),
      { ...ring(0.5, HEX(39)), only: 'full' },
      { d: [0, 60, 120, 180, 240, 300].map(a => { const [x1, y1] = polar(39, a); const [x2, y2] = polar(32, a); return `M${x1} ${y1}L${x2} ${y2}` }).join(''), ink: 'foil', sw: 1.4, alpha: 0.8, only: 'full' },
      { d: 'M22 50Q50 26 78 50Q50 74 22 50Z', ink: 'foil', sw: 2.2 },
      { d: circleD(50, 50, 11), ink: 'foil', sw: 1.8 },
      { d: ticks(12, 6.5, 10), ink: 'foil', sw: 1, alpha: 0.7, only: 'full' },
      { d: circleD(50, 50, 4.2), fill: 'foil' },
    ],
  },
  // Fake Artist: an easel drawn in dots, a broken stroke on its canvas
  dots: {
    layers: [
      disc(),
      { d: RING, ink: 'foil', sw: 2.2, dash: '0 4.2', alpha: 0.8, only: 'full' },
      { ...ring(0.5), only: 'simple' },
      { d: 'M50 22L35 84M50 22L65 84M50 56V88', ink: 'foil', sw: 2.6, dash: '0 4.4', only: 'full' },
      { d: 'M50 22L36 82M50 22L64 82', ink: 'foil', sw: 2.4, only: 'simple' },
      { d: 'M31 29h38v29H31z', ink: 'foil', fill: 'deep', sw: 2 },
      { d: 'M28 62.5H72', ink: 'foil', sw: 2.4 },
      { d: 'M37 49c3-7 7.5-8.5 10.5-5M52 45c3.5 2.5 7 1.5 10-4.5', ink: 'foil', sw: 2, alpha: 0.9, only: 'full' },
    ],
  },
  // What On Earth: the saucer and its beam (orbit rings are the card's aura)
  rays: {
    layers: [
      disc(),
      ring(0.5),
      { d: 'M43 58L35 80M57 58L65 80', ink: 'foil', sw: 1.3, alpha: 0.6, only: 'full' },
      { d: 'M40.5 70.5h19M38 77h24', ink: 'foil', sw: 1.3, alpha: 0.6, dash: '3 2.6', only: 'full' },
      { d: 'M2.5 13.5a9.5 3.4 0 1 0 19 0a9.5 3.4 0 1 0-19 0M7.3 12.4a4.7 4.7 0 0 1 9.4 0', ink: 'foil', fill: 'deep', sw: 2, t: [22, 18, 2.33] },
      { d: circleD(8.3, 13.9, 0.7) + circleD(12, 14.3, 0.7) + circleD(15.7, 13.9, 0.7), fill: 'foil', t: [22, 18, 2.33], only: 'full' },
    ],
  },
  // Spyfall: compass rose, north marked
  pinstripe: {
    layers: [
      disc(),
      ring(0.5),
      { d: ticks(16, 40, 43.5, undefined, 11.25), ink: 'foil', sw: 1, alpha: 0.7, only: 'full' },
      { d: STAR, ink: 'foil', fill: 'deep', sw: 1.4 },
      { d: STAR_HALVES, fill: 'foil', alpha: 0.85 },
      { d: circleD(50, 50, 3.2), fill: 'deep', ink: 'foil', sw: 1.2 },
      { d: 'M50 1.5L53.8 8H46.2Z', fill: 'foil', only: 'full' },
    ],
  },
  // Two Rooms: two doors on a threshold
  chevron: {
    layers: [
      disc(),
      ring(0.5),
      { d: 'M28 27h18v45H28zM54 27h18v45H54z', ink: 'foil', sw: 2 },
      { d: 'M31.5 31h11v15h-11zM57.5 31h11v15h-11z', ink: 'foil', sw: 1.1, alpha: 0.5, only: 'full' },
      { d: circleD(42.5, 52, 1.8) + circleD(57.5, 52, 1.8), fill: 'foil' },
      { d: 'M22 76.5H78', ink: 'foil', sw: 2, only: 'full' },
    ],
  },
  // Skull: skull with a rose across its jaw
  rings: {
    layers: [
      disc(),
      ring(0.5),
      { d: EMBLEM_PATHS.skull + 'M12 14.2l-.9 1.6h1.8z', ink: 'foil', sw: 2, t: [18.8, 5, 2.6], only: 'full' },
      { d: 'M57 64.5C49 68 40 67 30 71.5', ink: 'foil', sw: 1.6, only: 'full' },
      { d: 'M43.5 67.5c-2.5-4.5-7-5.5-10-4.5 1.5 3.8 5.5 5.5 10 4.5zM48.5 67c1 4 4.5 6 8.5 6-.5-3.5-4-6-8.5-6z', ink: 'foil', fill: 'deep', sw: 1.4, only: 'full' },
      { d: circleD(63, 62, 7.5), ink: 'foil', fill: 'deep', sw: 1.6, only: 'full' },
      { d: 'M63 58.2a3.8 3.8 0 1 1-3.6 5M63 60.6a1.5 1.5 0 1 0 1.4 1.9', ink: 'foil', sw: 1.3, only: 'full' },
      { d: EMBLEM_PATHS.skull, ink: 'foil', sw: 2.6, t: [26, 26, 2], only: 'simple' },
    ],
  },
  // Harmonies: a stack of three tokens seen from the side, a leaf on top (the game in one picture)
  meadow: {
    layers: [
      disc(),
      ring(0.5),
      { d: 'M31 62a19 6 0 0 0 38 0v8a19 6 0 0 1-38 0zM31 52a19 6 0 0 0 38 0v8a19 6 0 0 1-38 0zM31 42a19 6 0 0 0 38 0v8a19 6 0 0 1-38 0z', ink: 'foil', fill: 'deep', sw: 1.8 },
      { d: 'M31 42a19 6 0 1 0 38 0a19 6 0 1 0-38 0', ink: 'foil', fill: 'deep', sw: 1.8 },
      { d: 'M42 44c0-8 5-13 14-13 0 8-5 13-14 13zM42 44l8-8', ink: 'foil', sw: 1.8 },
      { d: 'M22 76.5H78', ink: 'foil', sw: 1.4, alpha: 0.6, only: 'full' },
    ],
  },
  // 7 Wonders Duel (round 2, Horizon): the sun rising behind a skyline (a pyramid, a temple, a tower), its rays above
  horizon: {
    layers: [
      disc(),
      ring(0.5),
      { d: 'M33 58a17 17 0 0 1 34 0', ink: 'foil', fill: 'foil', sw: 1.6, alpha: 0.85 },
      { d: 'M50 30v-6M38 34l-4-4M62 34l4-4M31 45h-6M69 45h6', ink: 'foil', sw: 1.6, only: 'full' },
      { d: 'M24 64h5v-9h6v9h5l7-16 7 16h4V50l5-4 5 4v14h8', ink: 'foil', fill: 'deep', sw: 1.8 },
      { d: 'M20 64H80', ink: 'foil', sw: 1.8 },
      { d: 'M26 72H74', ink: 'foil', sw: 1.4, alpha: 0.6, only: 'full' },
    ],
  },
  // Coming soon: the plain medallion with the stand-in emblem at the hub
  flock: { layers: [disc(), ring(0.5), { d: EMBLEM_PATHS.wingspan, ink: 'foil', sw: 2.6, t: [26, 26, 2] }] },
  // Tend: the sprout on the plain medallion
  furrow: { layers: [disc(), ring(0.5), { d: EMBLEM_PATHS.tend, ink: 'foil', sw: 2.6, t: [26, 26, 2] }] },
  // Crucible: the alembic on the plain medallion, with a dotted inner ring like a flask's graduation
  phial: { layers: [disc(), ring(0.5), { ...ring(0.5), d: circleD(50, 50, 38), dash: '0 4', only: 'full' }, { d: EMBLEM_PATHS.crucible, ink: 'foil', sw: 2.6, t: [19, 19, 2.6] }] },
  // DC (HANDOFF_DC.md §8.4): two cards fanned, the front one with the Power burst
  newsstand: {
    layers: [
      disc(),
      ring(0.5),
      { d: 'M9 5.6L3.6 6.8L6.6 20.6L9 20.1', ink: 'foil', sw: 2, t: [22, 22, 2.33] },
      { d: 'M9 3.5h10.5v17H9z', ink: 'foil', fill: 'deep', sw: 2, t: [22, 22, 2.33] },
      { d: 'M14.25 7.70L15.05 10.61L17.97 9.85L15.85 12.00L17.97 14.15L15.05 13.39L14.25 16.30L13.45 13.39L10.53 14.15L12.65 12.00L10.53 9.85L13.45 10.61Z', fill: 'foil', t: [22, 22, 2.33] },
    ],
  },
  // Duel for Middle-earth: the plain medallion with its emblem (the drawn back replaces it where it's shown whole)
  nightfall: { layers: [disc(), ring(0.5), { d: EMBLEM_PATHS.lotr, ink: 'foil', sw: 2.6, t: [26, 26, 2] }] },
  // Extra games: HV3's plain medallion, the game's emblem at the hub (PrintedCardBack's `emblem` prop)
  fallback: { layers: [disc(), { ...ring(0.5), d: circleD(50, 50, 38) }] },
}

/** Weight multiplier for medallion strokes at the simple detail, so small medallions keep ~1 px lines. */
export const medallionDetail = (size: number) =>
  size >= 80 ? { detail: 'full' as const, weight: 1 } : { detail: 'simple' as const, weight: Math.min(2.4, 80 / size) }

// ─────────────────────────────────────────────────────────────────────────────
// 5. Border decoration (print + deck tiers; lives in the band inside the rim)
// ─────────────────────────────────────────────────────────────────────────────
export type BorderKind =
  | 'numerals'   // Clocktower: minute-track ticks round the band, XII III VI IX as strokes at the side midpoints (print), double ticks there (deck)
  | 'reticle'    // Prey: scanning reticle brackets in the four corners, crosshair ticks at the side midpoints
  | 'dotted'     // Fake Artist: a line of dots along the band
  | 'stars'      // What On Earth: four-point sparkles in the corners
  | 'hairline'   // Spyfall: a foil hairline between rim and rule, a north pip at the top
  | 'fuse'       // Two Rooms: a dashed fuse round the band, lit (spark) at the top-right corner
  | 'groove'     // Skull: a double groove, like a coaster's rim
  | 'leaves'     // Harmonies: a pair of leaves in each corner (print adds one at each side's middle)
  | 'keys'       // 7 Wonders Duel: a Greek key turning in each corner (print adds a small column at each side's middle)
  | 'plain'      // extra games: rim (+ rule) only
export const BORDERS: Record<PrintedBackId, BorderKind> = {
  lattice: 'numerals', grid: 'reticle', dots: 'dotted', rays: 'stars', pinstripe: 'hairline', chevron: 'fuse', rings: 'groove', meadow: 'leaves', horizon: 'keys',
  flock: 'plain', newsstand: 'dotted', nightfall: 'plain', furrow: 'plain', phial: 'dotted',
  rules: 'plain', hatch: 'plain', dotgrid: 'plain', stripes: 'plain', fineRings: 'plain',
}
/** Aura: drawn between pattern and medallion at print/deck. */
export const AURAS: Partial<Record<PrintedBackId, 'orbits' | 'halo'>> = { rays: 'orbits', dots: 'halo' }

// ─────────────────────────────────────────────────────────────────────────────
// 6. Legacy CSS backgrounds (kept so the current imports keep working)
// ─────────────────────────────────────────────────────────────────────────────
/**
 * CSS `background` for a card back. `alpha` is the accent ink alpha (0.5 on cards, 0.35 on dead tokens).
 * @deprecated Use <PrintedCardBack>; this is the old pattern only, without border, medallion or index.
 * Still used by SecretCard, Token and SkullGameScreen until they switch.
 */
export function cardBackBackground(id: CardBackId, lamp: Pick<Lamp, 'accent' | 'deep'>, alpha = 0.5): string {
  const A = hexA(lamp.accent, alpha)
  const D = lamp.deep
  switch (id) {
    case 'lattice':
      return `repeating-linear-gradient(45deg,${A} 0 1.5px,transparent 1.5px 13px),repeating-linear-gradient(-45deg,${A} 0 1.5px,transparent 1.5px 13px),${D}`
    case 'grid':
      return `radial-gradient(circle,transparent 4.5px,${A} 4.5px 6px,transparent 6.5px) 0 0/15px 13px,radial-gradient(circle,transparent 4.5px,${A} 4.5px 6px,transparent 6.5px) 7.5px 6.5px/15px 13px,${D}`
    case 'dots':
      return `radial-gradient(${A} 1.8px,transparent 2.3px) 0 0/9px 9px,radial-gradient(${A} 1.8px,transparent 2.3px) 4.5px 4.5px/9px 9px,${D}`
    case 'rays':
      return `repeating-conic-gradient(from 0deg at 50% 50%,${A} 0 5deg,transparent 5deg 15deg),${D}`
    case 'pinstripe':
      return `repeating-linear-gradient(90deg,${A} 0 1.2px,transparent 1.2px 7px),${D}`
    case 'chevron':
      return `linear-gradient(135deg,${A} 22%,transparent 22%) -9px 0/18px 18px,linear-gradient(225deg,${A} 22%,transparent 22%) -9px 0/18px 18px,linear-gradient(315deg,${A} 22%,transparent 22%) 0 0/18px 18px,linear-gradient(45deg,${A} 22%,transparent 22%) 0 0/18px 18px,${D}`
    case 'rings':
      return `repeating-radial-gradient(circle at 50% 50%,${A} 0 1.4px,transparent 1.4px 8px),${D}`
    case 'meadow':
      return `radial-gradient(ellipse 3px 2px,${A} 90%,transparent) 0 0/14px 14px,radial-gradient(ellipse 3px 2px,${A} 90%,transparent) 7px 7px/14px 14px,${D}`
    case 'flock':
      return `radial-gradient(ellipse 3px 1.5px,${A} 90%,transparent) 0 0/14px 12px,radial-gradient(ellipse 3px 1.5px,${A} 90%,transparent) 7px 6px/14px 12px,${D}`
    case 'newsstand':
      return `radial-gradient(circle 1.25px at 2px 2px,${A} 90%,transparent) 0 0/8px 8px,radial-gradient(circle 1.25px at 6px 6px,${A} 90%,transparent) 0 0/8px 8px,${D}`
    case 'phial':
      return `radial-gradient(circle 1.3px at 3.5px 4px,${A} 90%,transparent) 0 0/14px 16px,radial-gradient(circle 0.9px at 10.5px 8.5px,${A} 90%,transparent) 0 0/14px 16px,radial-gradient(circle 0.6px at 5px 13px,${A} 90%,transparent) 0 0/14px 16px,${D}`
    case 'furrow':
      return `linear-gradient(45deg,transparent 46%,${A} 46% 54%,transparent 54%) 0 0/10px 10px,linear-gradient(-45deg,transparent 46%,${A} 46% 54%,transparent 54%) 0 0/10px 10px,${D}`
    case 'nightfall':
      return `linear-gradient(#0E1222 0 34%,#161B31 34% 54%,#232842 54% 70%,#3A3350 70% 84%,#55405A 84%),${D}`
    case 'horizon':
      return `linear-gradient(0deg,transparent 0 4px,${A} 4px 5.4px,transparent 5.4px) 0 0/100% 12px,radial-gradient(circle 2px at 9px 4px,${A} 90%,transparent) 0 0/18px 12px,${D}`
  }
}
