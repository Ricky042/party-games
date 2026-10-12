// 7 Wonders Duel: the art system as data (final_A/sevenwonders/HANDOFF_SEVENWONDERS.md §9, spec/sevenwonders-contrast.md).
// Every glyph is ours: stroke only on a 24-unit grid, like design/icons.tsx. Colour is never the only signal:
//   card colours  a colour AND a type mark in the band AND a name
//   science       seven different shapes (the colour is the same green for all)
//   mythologies   a colour AND a mark AND a name
//   the two sides you: the Highlighter ring and "You"; the opponent: a lilac circle mark and their name

import type { CardColour, Resource, Science, Mythology, Age } from '../../types/duel'

// ── the card ──────────────────────────────────────────────────────────────────────────────────────
/** The card face is warm papyrus (a little lighter than Bone): ink 13.6 : 1, inkSoft 6.6 : 1. */
export const FACE = { paper: '#EFE6D1', edge: '#CDBF9F', ink: '#1F1A15', inkSoft: '#5A4E3E', plate: '#E2D6BA', line: 'rgba(31,26,21,.28)' } as const

export interface ColourArt {
  name: string          // what a player calls it: "Raw materials"
  short: string         // one word: "Raw"
  band: string          // the band across the top and the frame's colour
  edge: string          // the band's lower edge, darker
  on: string            // the mark and words on the band (≥ 4.5 : 1 on `band`)
  mark: string          // the type mark, 24 grid, stroke
}

export const COLOURS: Record<CardColour, ColourArt> = {
  brown:  { name: 'Raw materials', short: 'Raw', band: '#8A5530', edge: '#5C3519', on: '#FBF6EC',
    mark: 'M12 3.5l7.5 4.2v8.6L12 20.5l-7.5-4.2V7.7zM4.5 7.7L12 12l7.5-4.3M12 12v8.5' },          // a block
  grey:   { name: 'Manufactured goods', short: 'Goods', band: '#666E76', edge: '#4E555C', on: '#FBF6EC',
    mark: 'M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6' },                   // a nut
  blue:   { name: 'Civilian', short: 'Civic', band: '#2D64B0', edge: '#1A3F75', on: '#FBF6EC',
    mark: 'M3 9.5L12 4l9 5.5zM5.5 9.5v8.5M10 9.5v8.5M14 9.5v8.5M18.5 9.5v8.5M3 20.5h18' },           // a temple
  green:  { name: 'Scientific', short: 'Science', band: '#267A43', edge: '#164E2A', on: '#FBF6EC',
    mark: 'M12 3v3M12 6l-5.5 14.5M12 6l5.5 14.5M8.3 15.5h7.4' },                                     // dividers
  yellow: { name: 'Commercial', short: 'Trade', band: '#E3B33E', edge: '#A57A12', on: '#1F1A15',
    mark: 'M8 4h8M9 4v3c-3 1.5-4.5 4-4.5 7 0 4 3.3 6.5 7.5 6.5s7.5-2.5 7.5-6.5c0-3-1.5-5.5-4.5-7V4' }, // an amphora
  red:    { name: 'Military', short: 'Military', band: '#C23A2F', edge: '#7E1F17', on: '#FBF6EC',
    mark: 'M5 15a7 7 0 0 1 14 0v5h-4.5v-5h-5v5H5zM12 8V3.5M9 3.5h6' },                              // a helmet
  purple: { name: 'Guild', short: 'Guild', band: '#7446AC', edge: '#4A2878', on: '#FBF6EC',
    mark: 'M12 3l2.6 5.6 6.1.7-4.5 4.1 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.1 6.1-.7z' },                   // a star
  black:  { name: 'Senate (Agora)', short: 'Senate', band: '#2A282E', edge: '#0E0D10', on: '#FBF6EC',
    mark: 'M8 4h8l-1 3H9zM7 7h10l-1.2 13H8.2zM10 11h4' },                                            // a voting urn
}
export const COLOUR_ORDER: CardColour[] = ['brown', 'grey', 'blue', 'green', 'yellow', 'red', 'purple', 'black']

// ── resources, coins, shields, points ─────────────────────────────────────────────────────────────
export interface GlyphArt { name: string; d: string; tint: string }
/** A resource glyph is ink on a small tinted chip, so the five read apart by shape and tint. */
export const RESOURCES: Record<Resource, GlyphArt> = {
  wood:    { name: 'Wood',    tint: '#C99A63', d: 'M4.5 9h11a4 3 0 0 1 0 6h-11a2 3 0 0 1 0-6zM15.5 9a2 3 0 0 0 0 6M15.5 11a.7 1 0 0 0 0 2M7 6l2 3M11 5l1 4' },
  stone:   { name: 'Stone',   tint: '#AEB3B8', d: 'M3.5 19.5h17l-2.5-5.5H6zM6.5 14l2-4.5h7l2 4.5M9.5 9.5L11 6h2l1.5 3.5' },
  clay:    { name: 'Clay',    tint: '#D27F5C', d: 'M3 8.5h8.5v5H3zM12.5 8.5H21v5h-8.5zM7.5 14.5h9v5h-9z' },
  glass:   { name: 'Glass',   tint: '#8FC9D9', d: 'M9 3.5h6M10 3.5V8l-4.8 8.6A2 2 0 0 0 7 19.5h10a2 2 0 0 0 1.8-2.9L14 8V3.5M7.3 14.5h9.4' },
  papyrus: { name: 'Papyrus', tint: '#E3CF8C', d: 'M7 4.5h10.5a2 2 0 0 1 2 2V8H9M7 4.5a2 2 0 0 0-2 2V8h4V6.5a2 2 0 0 0-2-2zM9 8v9.5a2 2 0 0 0 2 2h8.5V8M12 11.5h5M12 14.5h5' },
}
export const RESOURCE_ORDER: Resource[] = ['wood', 'stone', 'clay', 'glass', 'papyrus']
/** brown cards make wood, stone, clay; grey cards make glass, papyrus */
export const RAW: Resource[] = ['wood', 'stone', 'clay']

export const SHIELD = 'M12 3l7 3v5.5c0 4.6-2.9 7.9-7 9.5-4.1-1.6-7-4.9-7-9.5V6z'
/** A laurel round a number: points. Two branches, the number sits between them. */
export const LAUREL = 'M8 19c-3-1.5-4.5-4.5-4.5-8M5 15.5l-2 .3M4 12.5l-1.8-.6M4.3 9.5L3 8.2M16 19c3-1.5 4.5-4.5 4.5-8M19 15.5l2 .3M20 12.5l1.8-.6M19.7 9.5L21 8.2'
export const COIN = { face: '#E8C04A', rim: '#A57A12', ink: '#1F1A15' } as const
export const POINTS = { wreath: '#2E6B3A' } as const

// ── science ───────────────────────────────────────────────────────────────────────────────────────
export const SCIENCE: Record<Science, { name: string; d: string }> = {
  wheel:     { name: 'Wheel',      d: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM12 4v5.5M12 14.5V20M4 12h5.5M14.5 12H20' },
  quill:     { name: 'Quill',      d: 'M19.5 3.5C11.5 4.5 7.5 9.5 6.5 17.5l1 1c8-1 12.5-5 13.5-13zM6.5 17.5L4 20M9.5 14.5l6-6M3.5 20.5h6' },
  mortar:    { name: 'Mortar',     d: 'M4 11h16c0 5-3.5 8.5-8 8.5S4 16 4 11zM8.5 19.5h7M14 11l5-7.5M17.5 6l2 1.3' },
  sundial:   { name: 'Sundial',    d: 'M3 17.5h18M5 17.5a7 7 0 0 1 14 0M12 17.5V7.5l5 10M7.2 13.5l1 .8M12 10.5V9M16.8 13.5l-1 .8' },
  astrolabe: { name: 'Astrolabe',  d: 'M12 3.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15zM4.5 11c0 2 3.4 3.4 7.5 3.4s7.5-1.4 7.5-3.4M12 3.5c-1.8 0-3.2 3.4-3.2 7.5s1.4 7.5 3.2 7.5M12 18.5v2.5M8.5 21h7' },
  plumb:     { name: 'Plumb line', d: 'M5 3.5h14M12 3.5v9M8.5 12.5h7L12 20.5zM7 3.5l-2 3M17 3.5l2 3' },
  law:       { name: 'Scales',     d: 'M12 4v16M8 20h8M4.5 7.5h15M12 4l-1 3.5M4.5 7.5L2 13h5zM19.5 7.5L17 13h5zM2 13c.5 1.6 1.4 2.4 2.5 2.4S6.5 14.6 7 13M17 13c.5 1.6 1.4 2.4 2.5 2.4S21.5 14.6 22 13' },
}
export const SCIENCE_ORDER: Science[] = ['wheel', 'quill', 'mortar', 'sundial', 'astrolabe', 'plumb', 'law']
export const SCIENCE_INK = '#1F5A33'

// ── chains ────────────────────────────────────────────────────────────────────────────────────────
/** Chain symbols (ours). A card that GIVES one shows it in a filled tab at its lower right; a card that NEEDS one
 *  shows it in an outlined tab at its upper left, beside the cost. Same glyph, so the eye matches them. */
export const CHAINS: Record<string, { name: string; d: string }> = {
  horseshoe: { name: 'Horseshoe', d: 'M7 20V11a5 5 0 0 1 10 0v9M5 20h4M15 20h4M7 13h2M15 13h2' },
  sword:     { name: 'Sword',     d: 'M12 3v13M8.5 16h7M12 16v4.5M10.5 20.5h3M12 3l-1.5 2.5h3z' },
  tower:     { name: 'Tower',     d: 'M7 20.5V8h10v12.5M6 8V4.5h2.5V6h2V4.5h3V6h2V4.5H18V8M10.5 20.5v-4h3v4' },
  book:      { name: 'Book',      d: 'M4 5.5c3-1 5.5-.5 8 1.5 2.5-2 5-2.5 8-1.5v13c-3-1-5.5-.5-8 1.5-2.5-2-5-2.5-8-1.5zM12 7v13' },
  gear:      { name: 'Cog',       d: 'M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1' },
  mask:      { name: 'Mask',      d: 'M4.5 5.5h15v6a7.5 7.5 0 0 1-15 0zM8.5 10h2M13.5 10h2M9 14.5c1.8 1.5 4.2 1.5 6 0' },
  moon:      { name: 'Moon',      d: 'M15.5 4a8 8 0 1 0 4.5 13.5A7 7 0 0 1 15.5 4z' },
  drop:      { name: 'Drop',      d: 'M12 3.5c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11z' },
  jug:       { name: 'Jug',       d: 'M8.5 4h7M9.5 4v2.5c-2.5 1.5-4 4-4 7 0 4 2.9 6.5 6.5 6.5s6.5-2.5 6.5-6.5c0-3-1.5-5.5-4-7V4M18 9.5c2 0 3 1 3 2.5s-1 2.5-3 2.5' },
  target:    { name: 'Target',    d: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 11.2a.8.8 0 1 0 0 1.6a.8.8 0 1 0 0-1.6' },
  helmet:    { name: 'Crest',     d: 'M5 16a7 7 0 0 1 14 0v4H5zM12 9V5.5c3 0 5.5 1 7 3' },
  barrel:    { name: 'Barrel',    d: 'M7 4h10c1.5 2.5 2 5.3 2 8s-.5 5.5-2 8H7c-1.5-2.5-2-5.3-2-8s.5-5.5 2-8zM5.4 8.5h13.2M5.4 15.5h13.2' },
  column:    { name: 'Column',    d: 'M6 4.5h12M7.5 4.5v2h9v-2M9 6.5v12M12 6.5v12M15 6.5v12M7.5 18.5h9v2h-9z' },
  sun:       { name: 'Sun',       d: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8' },
  harp:      { name: 'Lyre',      d: 'M7 20.5h10M8 20.5C6 15 5 9.5 7 4.5M16 20.5c2-5.5 3-11 1-16M7 4.5c2 1.5 8 1.5 10 0M10.5 6v14.5M13.5 6v14.5' },
  laurel:    { name: 'Laurel',    d: 'M12 20.5c-4.2-.8-7-4.4-7-9M12 20.5c4.2-.8 7-4.4 7-9M5.2 8.5c1.4.4 2.3 1.6 2.3 3M4.6 13c1.6-.2 3 .6 3.6 2M18.8 8.5c-1.4.4-2.3 1.6-2.3 3M19.4 13c-1.6-.2-3 .6-3.6 2M12 20.5V18' },
  lamp:      { name: 'Lamp',      d: 'M4 13.5h12c2 0 3.5-1 4.5-2.5-1.5-.5-3-.2-4.2.8H4zM6 13.5c0 2.5 2.3 4 5 4s5-1.5 5-4M14.5 9.5c-.6-1.8.2-3.6 1.8-4.6.3 1.6 1.1 2.6.9 4' },
}

// ── the conflict ──────────────────────────────────────────────────────────────────────────────────
export const MILITARY = {
  track: '#3A2A1E', trackEdge: '#1F150D', space: '#5A4330', zone2: '#6E5238', zone5: '#82603F', zone10: '#97704A',
  capital: '#C9A15A', pawn: '#C23A2F', pawnEdge: '#FBF6EC', token: '#C9A15A',
} as const
/** zones by distance from the middle: 1–2 → 2 points, 3–5 → 5 points, 6–8 → 10 points, 9 = the capital */
export const militaryPoints = (d: number) => (d <= 0 ? 0 : d <= 2 ? 2 : d <= 5 ? 5 : 10)

// ── backs, one per Age, plus guilds ───────────────────────────────────────────────────────────────
export const BACKS: Record<Age | 'guild', { ground: string; ink: string; numeral: string; pattern: 'rings' | 'steps' | 'rays' | 'star' }> = {
  1: { ground: '#7A4A2A', ink: '#D9A879', numeral: 'I', pattern: 'rings' },     // umber, concentric rings
  2: { ground: '#2C4C78', ink: '#9FBDE6', numeral: 'II', pattern: 'steps' },    // lapis, a stepped meander
  3: { ground: '#5A3474', ink: '#C8A8E8', numeral: 'III', pattern: 'rays' },    // purple, rays
  guild: { ground: '#3A2654', ink: '#E8C04A', numeral: 'III', pattern: 'star' },
}

// ── the two sides ─────────────────────────────────────────────────────────────────────────────────
/** You are the Highlighter (lamp.you); the opponent is lilac with a circle mark (as Harmonies' first seat mark). */
export const OPPONENT = { colour: '#BCA8F4', edge: '#6E58B0', mark: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z' } as const

// ── Pantheon ──────────────────────────────────────────────────────────────────────────────────────
export const MYTHOLOGIES: Record<Mythology, { name: string; colour: string; on: string; mark: string }> = {
  greek:        { name: 'Greek',        colour: '#346CB5', on: '#FBF6EC', mark: 'M13.5 3L7 13h5l-1.5 8L17 11h-5z' },                     // a thunderbolt
  egyptian:     { name: 'Egyptian',     colour: '#C99B36', on: '#1F1A15', mark: 'M12 3a3.5 4.5 0 1 0 0 9a3.5 4.5 0 1 0 0-9zM12 12v9M7 14h10' }, // an ankh
  mesopotamian: { name: 'Mesopotamian', colour: '#B0573A', on: '#FBF6EC', mark: 'M3.5 20h17M5.5 20v-4h13v4M8 16v-4h8v4M10 12V8h4v4M11.3 8V5h1.4v3' }, // a ziggurat
  phoenician:   { name: 'Phoenician',   colour: '#7B3F9E', on: '#FBF6EC', mark: 'M3 16h18l-3 4H6zM12 16V4M12 5l6 8h-6M12 7l-5 6h5' },     // a ship
  roman:        { name: 'Roman',        colour: '#9E2B33', on: '#FBF6EC', mark: 'M12 21V9M8 5.5c0 2.2 1.8 3.5 4 3.5s4-1.3 4-3.5M5 9.5c2 .5 4 0 5-1.5M19 9.5c-2 .5-4 0-5-1.5M9 21h6' }, // a standard
}
export const MYTHOLOGY_ORDER: Mythology[] = ['greek', 'egyptian', 'mesopotamian', 'phoenician', 'roman']

// ── Agora ─────────────────────────────────────────────────────────────────────────────────────────
export const SENATE = { floor: '#E8DDC6', bench: '#C9B897', ink: '#1F1A15', inkSoft: '#5A4E3E', line: 'rgba(31,26,21,.35)' } as const

// ── Wonders: a silhouette each (ours), 24 grid, stroke ───────────────────────────────────────────────
export const WONDER_ART: Record<string, string> = {
  pyramids:        'M2 20.5h20M3.5 20.5L9 10l5.5 10.5M10 20.5l5-8.5 5 8.5M7 15h4',
  greatLibrary:    'M3 20.5h18M4 9.5h16M5.5 9.5v11M9 9.5v11M15 9.5v11M18.5 9.5v11M12 4l8 5.5H4zM10.5 13.5h3v7h-3z',
  statueOfZeus:    'M5 20.5h14M7 20.5v-5h10v5M9 15.5V11h6v4.5M12 11V8M12 4.5a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6zM17 8v7.5M16 8h2',
  appianWay:       'M2 20.5h20M5 20.5L10.5 6M19 20.5L13.5 6M12 18v-2M12 13.5v-1.8M12 9.5V8.3M10.5 6h3',
  colossus:        'M12 3.5a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6zM12 7v8M12 9l4-3.5M16 5.5V3M12 9.5l-3 3M12 15l-3 5.5M12 15l3 5.5M6 20.5h12',
  greatLighthouse: 'M7 20.5h10M8 20.5l1.2-10h5.6l1.2 10M9.2 10.5V8h5.6v2.5M10 8l.6-2.5h2.8L14 8M12 5.5V3M9 3.5l-2-1M15 3.5l2-1',
  hangingGardens:  'M3 20.5h18M4.5 20.5v-4h15v4M7 16.5v-4h10v4M9.5 12.5v-4h5v4M6 16.5c0-1.5 1-2.5 2-2.5M18 16.5c0-1.5-1-2.5-2-2.5M12 8.5V5.5c1.5 0 2.5 1 2.5 2',
  mausoleum:       'M3.5 20.5h17M5 20.5v-3h14v3M6.5 17.5V11M10 17.5V11M14 17.5V11M17.5 17.5V11M5 11h14M6.5 11l2-3h7l2 3M9.5 8l1-3h3l1 3',
  piraeus:         'M2 17.5c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M5 14.5h12l-2 3H7zM11 14.5V4.5M11 5.5l5 7h-5M2 20.5c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0',
  sphinx:          'M2.5 20.5h19M4 20.5v-4c0-2 1.5-3 3.5-3H14V8.5c0-2 1.3-3.5 3-3.5s3 1.5 3 3.5V20.5M14 13.5v7M17 8v.01M14 8.5l-1.5 2',
  templeOfArtemis: 'M2.5 20.5h19M3.5 18.5h17M4 9.5h16M5 9.5v9M7.5 9.5v9M10 9.5v9M14 9.5v9M16.5 9.5v9M19 9.5v9M12 4.5l9 5H3z',
  circusMaximus:   'M2.5 12a9.5 5 0 1 0 19 0a9.5 5 0 1 0-19 0M7 12h10M7 11v2M17 11v2M12 7v-2',
}
export const WONDER_FALLBACK = 'M3.5 20.5h17M6 20.5l2.5-4h7l2.5 4M8.5 16.5l1.6-4h3.8l1.6 4M10.1 12.5L12 6l1.9 6.5'
/** The Wonder card: dark bronze stone with a gold silhouette. */
export const WONDER = { stone: '#3A2A1E', stoneEdge: '#1F150D', ink: '#F3E7C8', gold: '#E8C04A', plate: '#4C382A', built: '#2E6B3A' } as const

// ── progress tokens: a symbol each (ours), 24 grid, stroke ──────────────────────────────────────────
export const PROGRESS_ART: Record<string, string> = {
  agriculture:  'M12 21V8M12 8c-2.5-1-3.5-3-3.5-5 2.5 1 3.5 3 3.5 5zM12 8c2.5-1 3.5-3 3.5-5-2.5 1-3.5 3-3.5 5zM12 13c-2.5-1-3.5-3-3.5-5 2.5 1 3.5 3 3.5 5zM12 13c2.5-1 3.5-3 3.5-5-2.5 1-3.5 3-3.5 5zM12 18c-2.5-1-3.5-3-3.5-5 2.5 1 3.5 3 3.5 5zM12 18c2.5-1 3.5-3 3.5-5-2.5 1-3.5 3-3.5 5z',
  architecture: 'M12 3.5v3M12 6.5L6 20.5M12 6.5l6 14M8.3 15h7.4M4 20.5h16',
  economy:      'M9 5a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM15 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM9 7.5v3M15 13.5v3',
  law:          'M12 4v16M8 20h8M4.5 7.5h15M4.5 7.5L2 13h5zM19.5 7.5L17 13h5zM2 13c.5 1.6 1.4 2.4 2.5 2.4S6.5 14.6 7 13M17 13c.5 1.6 1.4 2.4 2.5 2.4S21.5 14.6 22 13',
  masonry:      'M3 9h8v5H3zM13 9h8v5h-8zM7 14h10v5H7zM6 4.5l4 4.5M10 4.5L6 9',
  mathematics:  'M4 20L20 4v16zM8.5 20v-4.5H13M14.5 13.5h2M14.5 16.5h2',
  philosophy:   'M6 4h12v16H6zM9 8h6M9 11h6M9 14h4M6 4c-1.5 0-2 1-2 2v12c0 1 .5 2 2 2',
  strategy:     'M12 3l7 3v5.5c0 4.6-2.9 7.9-7 9.5-4.1-1.6-7-4.9-7-9.5V6zM12 8v8M8.5 11.5L12 8l3.5 3.5',
  theology:     'M4 20.5h16M5.5 20.5V11M18.5 20.5V11M4 11h16M12 3.5l8 7.5H4zM12 14c1.5 1.5 1.5 3 0 4-1.5-1-1.5-2.5 0-4z',
  urbanism:     'M3 20.5h18M4.5 20.5v-8l3.5-3 3.5 3v8M12.5 20.5V8l4-3.5 4 3.5v12.5M7 16h2M15.5 11h2M15.5 15h2',
}
export const PROGRESS = { disc: '#2E6B3A', rim: '#E8C04A', ink: '#F3E7C8' } as const
