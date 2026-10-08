// Harmonies: the art system as data (final_A/harmonies/HANDOFF_HARMONIES.md §7, spec/harmonies-contrast.md).
// Everything here is plain data or a pure function; TokenStack, HexBoard, AnimalCard and the rest draw from it.
//
// TOKENS: six painted wooden discs. Each has a colour AND a printed mark AND a name, so colour is never alone:
//   water     blue    two waves          mountain  grey    two peaks        trunk     brown   end-grain rings
//   foliage   green   a leaf             field     ochre   an ear of wheat  building  brick   a house (roof on)
//   A red token alone on the ground is not a building yet: it shows the walls with the roof dashed ("base").
// The field is ochre, not yellow, so it never reads as the "you" Highlighter.
// Marks are ink on every colour (≥3 : 1, spec/harmonies-contrast.md §2), on the 24-unit grid, stroke only.

import type { TokenColour } from '../../types/harmonies'

export const TOKEN_ORDER: TokenColour[] = ['water', 'mountain', 'trunk', 'foliage', 'field', 'building']

export interface TokenArt {
  /** what a player calls it */
  name: string
  /** plural, for counts ("3 fields") */
  plural: string
  /** the disc's top face */
  top: string
  /** the disc's side (and the stack bands under the top token) */
  side: string
  /** the seam line between two discs of this colour */
  seam: string
  /** the printed mark, 24 grid, stroke only (round caps and joins) */
  mark: string
  /** the bag count in the real game */
  count: number
}

/** Ink for every mark and every disc's rim. */
export const MARK_INK = '#1F1A15'
export const MARK_ALPHA = 0.82
/** Mark stroke at a 24 px mark; it is divided by the mark's scale so it stays ~1.6 px on screen. */
export const MARK_STROKE = 2.1

export const TOKENS: Record<TokenColour, TokenArt> = {
  water:    { name: 'Water',    plural: 'water',     top: '#58A4E2', side: '#2F6FAE', seam: '#1E4E80', count: 23,
    mark: 'M3.5 9.5c2.8-2.2 5.7 2.2 8.5 0s5.7-2.2 8.5 0M3.5 15.5c2.8-2.2 5.7 2.2 8.5 0s5.7-2.2 8.5 0' },
  mountain: { name: 'Mountain', plural: 'mountains', top: '#B3BAC2', side: '#737C87', seam: '#4D5560', count: 23,
    mark: 'M2.5 18.5l6.5-11 4 6.5 2.5-3.5 6 8M7 11l2-3.5 2 3.5' },
  trunk:    { name: 'Trunk',    plural: 'trunks',    top: '#A6713F', side: '#674221', seam: '#40280F', count: 21,
    mark: 'M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6' },
  foliage:  { name: 'Foliage',  plural: 'foliage',   top: '#62BC63', side: '#3A8440', seam: '#24592A', count: 19,
    mark: 'M5 19C5 10.5 10.5 5 19 5c0 8.5-5.5 14-14 14zM5 19l8.5-8.5' },
  field:    { name: 'Field',    plural: 'fields',    top: '#E0AE45', side: '#A87A22', seam: '#6F4F12', count: 19,
    mark: 'M12 21.5V6M12 10l-3.8-3M12 10l3.8-3M12 14.5l-3.8-3M12 14.5l3.8-3M12 6l-1.8-3M12 6l1.8-3' },
  building: { name: 'Building', plural: 'buildings', top: '#E66C52', side: '#A83C2B', seam: '#6E2117', count: 15,
    mark: 'M5 20.5v-9l7-6 7 6v9zM10 20.5v-5h4v5' },
}

/** A red token alone: the walls and floor solid, the roof dashed (not a building yet, scores nothing). */
export const BASE_MARK = { solid: 'M5 20.5v-9M19 20.5v-9M4 20.5h16M10 20.5v-5h4v5', dashed: 'M4 12L12 5l8 7', dash: '1.4 3.4' }

/** What a stack is, for its accessible name and the scoring help. */
export function stackName(stack: TokenColour[]): string {
  const n = stack.length
  if (n === 0) return 'Empty'
  const top = stack[n - 1]
  switch (top) {
    case 'water': return 'Water'
    case 'field': return 'Field'
    case 'mountain': return n === 1 ? 'Mountain' : `Mountain, ${n} high`
    case 'trunk': return n === 1 ? 'Trunk' : 'Trunk, 2 high'
    case 'foliage': return n === 1 ? 'Bush' : n === 2 ? 'Tree' : 'Tall tree'
    case 'building': return n === 1 ? 'Building base (no roof yet)' : `Building on ${TOKENS[stack[n - 2]].name.toLowerCase()}`
  }
}

// ── the animal cube ───────────────────────────────────────────────────────────────────────────────
/** A small wooden cube, bone white: no token is this colour, so it reads on every stack. */
export const CUBE = { top: '#F7F1E3', left: '#E2D6BC', right: '#C9BA98', edge: 'rgba(31,26,21,.7)' } as const

// ── the player board ──────────────────────────────────────────────────────────────────────────────
/** The board is a dark stained-wood tray with hex sockets, so the six colours pop under the lamp. */
export const BOARD = {
  frame: '#1A1D10',        // the tray's rim
  frameEdge: '#0E1008',    // its thickness (0 3px 0)
  face: '#20240F',         // the tray floor between sockets
  socket: '#2C3218',       // an empty space. Chalk .5 numerals would be 4.6 : 1; sockets carry no text
  socketRim: 'rgba(243,240,231,.13)',
  legal: '#ACCB73',        // = lamp.accent: a dashed ring on spaces the selected token may go on
  shadow: 'rgba(0,0,0,.42)', // the contact shadow under a stack
} as const

// ── players ───────────────────────────────────────────────────────────────────────────────────────
/** Up to three other players get a shape and a colour; YOU are always the Highlighter ring (lamp.you). */
export type SeatMark = 'circle' | 'square' | 'triangle' | 'diamond'
export const SEAT_MARKS: { mark: SeatMark; colour: string; name: string }[] = [
  { mark: 'circle', colour: '#BCA8F4', name: 'lilac circle' },
  { mark: 'square', colour: '#F2B48E', name: 'peach square' },
  { mark: 'triangle', colour: '#7FD6CB', name: 'teal triangle' },
  { mark: 'diamond', colour: '#F4A3C6', name: 'pink diamond' },
]
/** 24 grid, filled shapes */
export const SEAT_MARK_PATH: Record<SeatMark, string> = {
  circle: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z',
  square: 'M5 5h14v14H5z',
  triangle: 'M12 3.5l9 16H3z',
  diamond: 'M12 2.5l9.5 9.5-9.5 9.5L2.5 12z',
}

/** The bot's face on its token: a little wooden automaton (24 grid, stroke). */
export const BOT_GLYPH = 'M7 9h10a2.5 2.5 0 0 1 2.5 2.5v5A2.5 2.5 0 0 1 17 19H7a2.5 2.5 0 0 1-2.5-2.5v-5A2.5 2.5 0 0 1 7 9zM12 9V5.5M12 4v.01M9.3 13.5v1M14.7 13.5v1M2.5 13v2.5M21.5 13v2.5'
export const BOT_LEVELS: Record<'easy' | 'medium' | 'hard', { label: string; leaves: number }> = {
  easy: { label: 'Easy', leaves: 1 }, medium: { label: 'Medium', leaves: 2 }, hard: { label: 'Hard', leaves: 3 },
}
/** Bot names, in order of seating (the host can't rename them; they're only for the table). */
export const BOT_NAMES = ['Fern', 'Bramble', 'Moss']

// ── animals (our own glyphs: 24 grid, one path each, stroke only, read at 16–20 px) ───────────────
export const ANIMAL_GLYPHS: Record<string, string> = {
  heron: 'M14.5 3.2a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 1 0 0-3.2M16 4.6l5 1.2M13.4 6c-2 1.8-1.4 4 .4 5.4 1.8 1.4 1.4 4-1.6 4.6L6 17c-1.6.3-2.6-.6-2-1.6l4.4-3.4M10 17v4.5M12.6 16.5v5',
  goat: 'M8 9.5C5.5 7 6 3.5 9 3M16 9.5c2.5-2.5 2-6-1-6.5M8 9.5l.8 6.5L12 21l3.2-5 .8-6.5c-2.6-1.4-5.4-1.4-8 0zM10.3 13v.01M13.7 13v.01M11 18h2M7.5 11.5L4 12.5M16.5 11.5l3.5 1',
  owl: 'M6 20V10.5a6 6 0 0 1 12 0V20zM6.5 8L5 4.5 9 6.5M17.5 8L19 4.5 15 6.5M7.5 11.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12.5 11.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M11.2 15l.8 1.2.8-1.2M4 20h16',
  fox: 'M3.5 4.5L8 9.5h8l4.5-5-1 8.5L12 20.5 4.5 13zM9.5 13v.01M14.5 13v.01M10.8 17h2.4M8 9.5L6.5 6M16 9.5L17.5 6',
  bee: 'M8.5 14.5a3.5 5 0 1 0 7 0a3.5 5 0 1 0-7 0M8.7 13h6.6M8.7 16h6.6M12 9.5V7.5M10.5 7L9 5M13.5 7L15 5M8.5 12C5 12 3 9.5 4.5 8s4.5 1 4 4zM15.5 12c3.5 0 5.5-2.5 4-4s-4.5 1-4 4z',
  kingfisher: 'M8 12a4.5 4.5 0 0 1 8.8-1.2L15.5 16H9.5L6.5 19.5M14.5 9.2L21.5 8l-6 3.6M14 10.3v.01M3 19.5h12M9.5 16l-.5 3.5',
  hare: 'M9.5 12.5c-3 0-5 2.4-5 5.2 0 2.2 1.8 3.8 4 3.8h8.2c1.6 0 2.8-1.2 2.8-2.7 0-2-1.4-3.2-3-3.8l-1.2-3.8M14.3 11l-1.6-7.4c-.3-1.3 1.3-1.8 1.9-.6l3.4 7M17.2 10.6l1.8-6.2c.4-1.2 2-.9 1.9.4L19.8 11.5M17.6 14v.01M4.5 21.5h3',
  bat: 'M12 9.5c1 0 1.8.9 1.8 2v3.5L12 17.2l-1.8-2.2v-3.5c0-1.1.8-2 1.8-2zM10.6 9.6l-.8-2.1M13.4 9.6l.8-2.1M10.2 12.2C8 9.2 5 8.7 2.5 9.7c1.5 1 2 2.6 1.6 4.1 1.6-.5 3 0 4 1.6.5-1 1.2-1.7 2.1-1.6M13.8 12.2c2.2-3 5.2-3.5 7.7-2.5-1.5 1-2 2.6-1.6 4.1-1.6-.5-3 0-4 1.6-.5-1-1.2-1.7-2.1-1.6',
  // a paw print: the animals whose own glyph is still to be drawn (the rest of the deck)
  paw: 'M12 20.5c-3 0-5-1.6-5-3.6 0-2.2 2.4-4.4 5-4.4s5 2.2 5 4.4c0 2-2 3.6-5 3.6zM5.2 11.2a1.6 2 0 1 0 3.2 0a1.6 2 0 1 0-3.2 0M9 6.6a1.6 2 0 1 0 3.2 0a1.6 2 0 1 0-3.2 0M12.8 6.6a1.6 2 0 1 0 3.2 0a1.6 2 0 1 0-3.2 0M15.6 11.2a1.6 2 0 1 0 3.2 0a1.6 2 0 1 0-3.2 0',
  // Nature's Spirits (variant): a stag and an old tortoise
  stag: 'M12 21l-3.5-5.5.5-5c1.8-1 4.2-1 6 0l.5 5zM9 10.5L5 7.5M5 7.5L3.5 3.5M5 7.5L8 4M15 10.5l4-3M19 7.5l1.5-4M19 7.5L16 4M10.8 13.8v.01M13.2 13.8v.01',
  tortoise: 'M4 15.5a8 6 0 0 1 16 0zM8 15.5l1.5-4.5h5l1.5 4.5M9.5 11L12 8.5l2.5 2.5M20 15.5c1.5 0 2-1.2 2-2.2 0-1.3-1.2-2.1-2.4-1.6M6 15.5v3M18 15.5v3M2.5 15.5H4',
}

/** The Nature's Spirit back of the card: a sunburst of leaves (the card face's ground pattern). */
export const SPIRIT_RAYS = 12

// ── the card ──────────────────────────────────────────────────────────────────────────────────────
/** Animal cards are printed on Bone (the system's card face): ink type, ink pattern lines, coloured tokens. */
export const CARD = {
  face: '#EAE0CB',         // = C.bone. ink 13.17
  edge: '#CBBEA3',         // = C.boneEdge, the card's thickness
  ink: '#1F1A15',          // = C.ink
  inkSoft: '#5A4E3E',      // labels on bone: 6.82 : 1
  plate: '#DDD1B6',        // the pattern's ground and the ladder's column (non-text)
  hexLine: 'rgba(31,26,21,.55)',
  rung: '#F5EEDD',         // an uncovered ladder value's square
  done: '#ACCB73',         // a finished card's check (on the lamp, not on the card)
  spirit: '#2B2F4A',       // a Nature's Spirit card is printed on night blue with bone type: chalk 12.9
  spiritInk: '#EAE0CB',
} as const
