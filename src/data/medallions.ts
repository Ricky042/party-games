// CV3 role medallions — data. Final (design round 4).
// Suggested home: src/data/medallions.ts   (component: src/components/Medallion.tsx)
//
// Grids
// - Glyphs: A-Roles 24-unit grid, single `d` strings, stroke-only, round caps + joins.
// - Frames: 48-unit grid (viewBox 0 0 48 48). The medallion places the 24-grid glyph
//   inside the frame with GLYPH_BOX[frame] (translate + uniform scale).
// - At 16 px the frame is dropped and the glyph is drawn alone on its own 24 grid
//   (viewBox 0 0 24 24), exactly as A's rule "at 16 the frame drops".
//
// Style by script (decided, don't reopen):
// - troubleBrewing / badMoonRising: engraved CV3 medallion (pool fill, alignment rim, brass glyph).
// - prey: A's plain chamfered icon on Prey's teal lamp (no fill, no brass; frame + glyph both in
//   the alignment colour). Prey is not rendered in brass on the violet sky.

import type { RoleId } from '../types/game'
import {
  ROLES,
  BMR_TOWNSFOLK, BMR_OUTSIDERS, BMR_MINIONS, BMR_DEMONS,
  PREY_TOWNSFOLK, PREY_OUTSIDERS, PREY_MINIONS, PREY_DEMONS,
} from './roles'

export type CharacterType = 'townsfolk' | 'outsider' | 'minion' | 'demon'
export type MedallionScript = 'troubleBrewing' | 'badMoonRising' | 'prey'
/** day = CV3 day/lobby/vote sky, night = night sky (stars), bone = held / face-up card face, prey = Prey teal lamp */
export type MedallionSurface = 'day' | 'night' | 'bone' | 'prey'
export type SizeTier = 96 | 44 | 24 | 16

// ─────────────────────────────────────────────────────────────────────────────
// 1. Glyphs (24 grid). 50 drawn: TB 22, BMR 25, Prey 3. Everything else (Prey's 19) uses the
//    fallback (frame + initial). See icons-missing.md for the list. OPTIONAL_GLYPHS, after this
//    table, holds glyphs for characters that aren't in the game yet (the Gossip).
// ─────────────────────────────────────────────────────────────────────────────
export const ROLE_GLYPHS: Partial<Record<RoleId, string>> = {
  // Trouble Brewing — Townsfolk
  washerwoman: 'M4 12h16l-1.5 7h-13zM5.5 9a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M10 6.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15.5 9a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0',
  librarian: 'M12 6.5c-2-1.6-4.7-2-8-1.5v13c3.3-.5 6 0 8 1.5 2-1.5 4.7-2 8-1.5V5c-3.3-.5-6-.1-8 1.5zM12 6.5v13',
  investigator: 'M4.5 10.5a6 6 0 1 0 12 0a6 6 0 1 0-12 0M15 15l5 5',
  chef: 'M7 19h10v-4.2A3.8 3.8 0 0 0 16.5 7.6 4.2 4.2 0 0 0 12 5a4.2 4.2 0 0 0-4.5 2.6A3.8 3.8 0 0 0 7 14.8zM7 16h10',
  empath: 'M12 19.5s-7-4.3-7-9.7A3.9 3.9 0 0 1 12 7.4a3.9 3.9 0 0 1 7 2.4c0 5.4-7 9.7-7 9.7zM3 5.5v.01M21 5.5v.01',
  fortuneTeller: 'M6.5 10.5a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M8 20h8l-1.5-3.5h-5zM10 8.5a2.5 2.5 0 0 1 2-1',
  undertaker: 'M12 3v11M9 3h6M8.5 14h7l-1 5a2.5 2.5 0 0 1-5 0z',
  monk: 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 8.5v7M9.5 11h5',
  ravenkeeper: 'M4 15c3-6 8-8.5 13-7.5l3.5 2-3.5 1c0 4.5-3.5 7.5-8 7.5H6zM15 9.8v.01M9 19l-1 2.5M12 19l.5 2.5',
  virgin: 'M12 21v-9.5M12 11.5c-3 0-5-2-5-5 2.5 0 4 1 5 3 1-2 2.5-3 5-3 0 3-2 5-5 5zM12 16c-2 0-3.5 1-4 2.5M12 16c2 0 3.5 1 4 2.5',
  slayer: 'M5 19L19 5M19 5h-5M19 5v5M5 19H3M5 19v2M7.5 16.5H5M7.5 16.5V19',
  soldier: 'M5 15a7 7 0 0 1 14 0v2H5zM3.5 17h17M12 8V5M10 5h4',
  mayor: 'M7 4h10v3H7zM8 7l4 8.5L16 7M9.5 18.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  // Trouble Brewing — Outsiders
  butler: 'M4 17h16M6 17a6 6 0 0 1 12 0M12 11V9.5M10.5 9.5h3M3 20h18',
  drunk: 'M6 9h9v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM15 11.5h2a2 2 0 0 1 0 4h-2M7 6c1-1 2-1 3 0s2 1 3 0',
  recluse: 'M4 20c0-8 3.5-15 8-15s8 7 8 15M9 13c1.5 1.3 4.5 1.3 6 0',
  saint: 'M7 5a5 2 0 1 0 10 0a5 2 0 1 0-10 0M8.5 20v-6a3.5 3.5 0 0 1 7 0v6',
  // Trouble Brewing — Minions
  poisoner: 'M10 3h4M10.5 3v4L7 12v7a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-7l-3.5-5V3M9.5 15h5',
  spy: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  scarletWoman: 'M12 20L5 8a8 8 0 0 1 14 0zM12 20V9M12 20L8.5 9.5M12 20l3.5-10.5',
  baron: 'M8 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0M13.5 11.5l3.5 7M5 17c2-1.5 4.5-1.5 7 0 2.5-1.5 5-1.5 7 0',
  // Trouble Brewing — Demon
  imp: 'M12 21V9M8 4v3a4 4 0 0 0 8 0V4M12 4v5M10.5 17h3',
  // Bad Moon Rising — Townsfolk
  grandmother: 'M5 13a6 6 0 1 0 12 0a6 6 0 1 0-12 0M6.5 10.5c3 1.2 6 1 9-1M6 15c3.5 1 7 .5 10.5-1.5M17 7.5l3.5-3.5M18.5 9.5l3-1.5',
  sailor: 'M10.2 5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M12 6.8V20M8 10h8M5 14c0 4 3 6 7 6s7-2 7-6M5 14l-1.5 1.5M19 14l1.5 1.5',
  chambermaid: 'M4.5 21V8.5a4.5 4.5 0 0 1 9 0V21M2.5 21h19M11 15v.01M16.5 21v-7h3v7M18 11.5c-1.3-1.2-1.3-2.7 0-4.2 1.3 1.5 1.3 3 0 4.2z', // a door and a candle
  exorcist: 'M12 2.5v5.5M8.5 11a3.5 3 0 0 1 7 0M6.5 11h11l-1.8 5.2a3.9 3.9 0 0 1-7.4 0zM10 21h4M12 19.5V21M5.5 7.5c-1.4-1.3-.6-3 .9-3.4M18.5 7.5c1.4-1.3.6-3-.9-3.4', // a swinging censer
  innkeeper: 'M4 7a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M10 9.5l9 9M16 15.5l2-2M18.5 18l2-2M7.5 10.5v3M5.5 13.5h4v6h-4z', // a room key with its tag
  gambler: 'M3.48 11.6L11.4 10.48L12.52 18.4L4.6 19.52zM5.52 13.13v.01M8 15v.01M10.48 16.87v.01M13.95 3.76L20.74 5.45L19.05 12.24L12.26 10.55zM15.26 5.94v.01M17.74 10.06v.01', // two dice
  cannibal: 'M6 3v5a2.5 2.5 0 0 0 5 0V3M8.5 3v5M8.5 10.5V21M16 21V3c2.8 1.6 3.8 5 3.3 9.5H16', // a fork and a knife
  courtier: 'M6.5 3.5h11c0 5-2.5 8-5.5 8s-5.5-3-5.5-8zM7.2 7h9.6M12 11.5v6.5M8 21h8M10 18h4', // a goblet
  professor: 'M2.5 9.5L12 5l9.5 4.5L12 14zM6.5 11.5v4.8c3 2.4 8 2.4 11 0v-4.8M21.5 9.5v5', // a mortarboard
  minstrel: 'M4.2 19.8c-2.6-2.6-1.6-7.3 1.8-10.2 2.6-2.2 6.2-2.4 8 .2 1.4 1.9.8 5-1.3 7.5-2.9 3.3-6.3 4.6-8.5 2.5zM7 14.4a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0M13.2 10.4L18.8 4.8M18.8 4.8l1.2-2.4M18.8 4.8l2.4-1.2M4.8 17.2l2 2', // a lute
  teaLady: 'M4.5 9.5h11.5v3a5.75 5.75 0 0 1-11.5 0zM16 10.5h1.5a2.2 2.2 0 0 1 0 4.4H16M3 21h15.5M8.5 3.5c-1 1.2 1 2.3 0 3.5M12 3.5c-1 1.2 1 2.3 0 3.5', // a teacup on its saucer
  pacifist: 'M4 20.5C8 15.5 12 10.5 20 4M7.3 16.4Q7.17 13.63 4.6 12.6Q4.73 15.37 7.3 16.4zM7.3 16.4Q8.43 18.64 10.9 18.2Q9.77 15.96 7.3 16.4zM11 12Q11.09 9.19 8.6 7.9Q8.51 10.71 11 12zM11 12Q12.38 14.19 14.9 13.6Q13.52 11.41 11 12zM15 7.8Q15.66 5.2 13.5 3.6Q12.84 6.2 15 7.8zM15 7.8Q16.54 9.88 19 9.1Q17.46 7.02 15 7.8z', // an olive branch
  fool: 'M5 17.5C5.5 12 4.5 8.5 2.5 7.8 5.5 7.2 8.2 9.2 9.2 12 9.6 8 11.6 5 15 4.2 13.2 6.8 13.6 9.8 14.6 12 15.6 9.2 18.3 7.3 21.5 7.8 19.5 8.6 18.5 12 19 17.5zM5 17.5h14v3H5zM1.1 9.6a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M13.9 2.6a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M20.3 9.6a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0', // a jester's cap
  soothsayer: 'M2.5 12c2.6-4.2 5.8-6.3 9.5-6.3s6.9 2.1 9.5 6.3c-2.6 4.2-5.8 6.3-9.5 6.3S5.1 16.2 2.5 12zM9.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0M12 2.5v1.7M5.6 4.6l1 1.4M18.4 4.6l-1 1.4', // an open eye with rays (placeholder until design draws it)
  // Bad Moon Rising — Outsiders
  moonchild: 'M15.5 18.5A7 7 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5 7 7 0 0 1-3.5 4zM17 4.5l.7 1.5 1.6.3-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.3z',
  tinker: 'M13.6 14.5L15.1 15.7L14.7 16.9L12.8 17.1L12.3 17.8L12.4 19.7L11.4 20.2L9.9 19L9 19.1L7.8 20.6L6.6 20.2L6.4 18.3L5.7 17.8L3.8 17.9L3.3 16.9L4.5 15.4L4.4 14.5L2.9 13.3L3.3 12.1L5.2 11.9L5.7 11.2L5.6 9.3L6.6 8.8L8.1 10L9 9.9L10.2 8.4L11.4 8.8L11.6 10.7L12.3 11.2L14.2 11.1L14.7 12.1L13.5 13.6zM7.4 14.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0M20 7.6L20.7 9L20 9.7L18.6 9L17.9 9.2L17.1 10.5L16.1 10.2L16 8.7L15.5 8.2L14 8.1L13.7 7.1L15 6.2L15.2 5.6L14.5 4.2L15.2 3.5L16.6 4.2L17.3 4L18.1 2.7L19.1 3L19.2 4.5L19.7 5L21.2 5.1L21.5 6.1L20.2 7z', // two gears
  goon: 'M3.5 20l-1.5-1.5 7.2-7.2c-.6-2.5.3-5.3 2.4-7.2 2.6-2.2 6.5-2.3 8.6-.2s2 6-.2 8.6c-1.9 2.1-4.7 3-7.2 2.4zM14 8.5v.01M17 11.5v.01M17.5 6.5v.01', // a studded club
  lunatic: 'M12 12A2 2 0 0 1 8 12A4 4 0 0 1 16 12A6 6 0 0 1 4 12A8 8 0 0 1 20 12', // a spiral
  // Bad Moon Rising — Minions
  godfather: 'M3 16c3 1.5 15 1.5 18 0M6 16l1.5-7c1-3 8-3 9 0L18 16M8 12.5c2.5 1 5.5 1 8 0',
  devilsAdvocate: 'M12.88 2.84L20.66 10.62L17.12 14.16L9.34 6.38zM13.23 10.27L4 19.5M13 21h8M14.5 21v-2.2h5V21', // a gavel and its block
  assassin: 'M17.4 8.4L14.6 5.6L6.5 16.5zM18.3 9.3L13.7 4.7M16 7l3.4-3.4M19.2 2.8a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M5.8 18.6c-1.1 1.4-1.6 2.1-1.6 2.8a1.6 1.6 0 0 0 3.2 0c0-.7-.5-1.4-1.6-2.8z', // a dagger and a drop
  mastermind: 'M5 4h14M12 2v5M6 4v8M18 4v8M12 7v2.8M10.4 11.4a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0M6 12l6 2.5 6-2.5M12 13v4.5M12 17.5l-3 3.5M12 17.5l3 3.5', // a puppet on its strings
  // Bad Moon Rising — Demons
  zombuul: 'M3 20h18M9 20v-7.5a1.2 1.2 0 0 1 2.4 0V11a1.2 1.2 0 0 1 2.4 0v1.5a1.2 1.2 0 0 1 2.4 0V20M9 15.5l-1.5-1a1 1 0 0 0-1.4 1.4L9 20',
  pukka: 'M8 20c-2 0-3-1-3-2.5S6.5 15 8.5 15h6.5c2 0 3-1.2 3-2.8S17 9.5 15 9.5h-5c-2 0-3-1-3-2.5S8 4 10 4h4.5M16.5 4v.01M16 4l1.3-1M16 4l1.3 1',
  shabaloth: 'M4 8c4-3 12-3 16 0l-2 3H6zM6 16h12l2 3c-4 3-12 3-16 0zM8.5 11l1 2 1-2M13.5 11l1 2 1-2M8.5 16l1-2 1 2M13.5 16l1-2 1 2',
  po: 'M12 21c-4 0-6-3-6-6 0-4 3-5 3-9 2 1.5 3 3 3 5 1-1.5 1.5-3 1.5-4.5C16.5 8.5 18 11.5 18 15c0 3-2 6-6 6zM10 17a2 2 0 0 0 4 0',
  // Prey (3 of 22 drawn) — drawn in A's plain Prey style, see header
  technician: 'M14.5 4a4.5 4.5 0 0 0-4 6.5L4 17l3 3 6.5-6.5A4.5 4.5 0 0 0 20 9.5l-3 1-2.5-2.5 1-3z',
  mimic: 'M6 6h10v8a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3zM16 8h1.5a2 2 0 0 1 0 4H16M8 17c-.5 2-2.5 2.5-3.5 1.5M11 17v3.5M14 17c.5 2 2.5 2.5 3.5 1.5',
  nightmare: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 18v3M8 17l-1.5 2.5M16 17l1.5 2.5',
}

/** Glyphs for characters that aren't in the game yet, ready for when they are. To use one, add the character to
 *  roles.ts (its id becomes a RoleId) and move its line into ROLE_GLYPHS. Our Bad Moon Rising has the Cannibal in
 *  place of the Gossip. */
export const OPTIONAL_GLYPHS: Record<string, string> = {
  gossip: 'M3.5 4.5h17v10.5H11l-4.5 4.5v-4.5h-3zM7.5 8.5h9M7.5 11.5h5.5', // a speech bubble
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Frames (48 grid). The shape is the type.
//    fill   – closed silhouette, filled with the surface fill (never stroked)
//    rim    – the stroked outline in the alignment colour (Outsider: open, gap top-right)
//    inner  – the engraved inner line: the frame at 0.8 about `centre` (44 + 96 px only)
//    centre – visual centre, used for the fallback initial
//    boss   – top-centre point where Bad Moon Rising's crescent boss sits
// ─────────────────────────────────────────────────────────────────────────────
export interface FrameDef {
  fill: string
  rim: string
  inner: string
  centre: [number, number]
  boss: [number, number]
}

const CIRCLE = 'M24 3a21 21 0 1 1 0 42a21 21 0 1 1 0-42z'
const CIRCLE_INNER = 'M24 7.2a16.8 16.8 0 1 1 0 33.6a16.8 16.8 0 1 1 0-33.6z'

export const MEDALLION_FRAMES: Record<CharacterType, FrameDef> = {
  // Townsfolk: circle r21
  townsfolk: { fill: CIRCLE, rim: CIRCLE, inner: CIRCLE_INNER, centre: [24, 24], boss: [24, 3] },
  // Outsider: open circle, the gap at top-right (A's "cracked" circle)
  outsider: {
    fill: CIRCLE,
    rim: 'M30.45 4.05A21 21 0 1 0 43.95 17.55',
    inner: 'M29.16 7.64A16.8 16.8 0 1 0 39.96 18.84',
    centre: [24, 24], boss: [24, 3],
  },
  // Minion: pointed shield
  minion: {
    fill: 'M6.75 6L41.25 6L41.25 26.25L24 44.25L6.75 26.25z',
    rim: 'M6.75 6L41.25 6L41.25 26.25L24 44.25L6.75 26.25z',
    inner: 'M10.2 9.82L37.8 9.82L37.8 26.02L24 40.42L10.2 26.02z',
    centre: [24, 22.5], boss: [24, 6],
  },
  // Demon: horned shield
  demon: {
    fill: 'M24 45.75L6 30L6 7.5L13.95 13.5L24 6.75L34.05 13.5L42 7.5L42 30z',
    rim: 'M24 45.75L6 30L6 7.5L13.95 13.5L24 6.75L34.05 13.5L42 7.5L42 30z',
    inner: 'M24 41.85L9.6 29.25L9.6 11.25L15.96 16.05L24 10.65L32.04 16.05L38.4 11.25L38.4 29.25z',
    centre: [24, 26.5], boss: [24, 6.75],
  },
}

/** Prey keeps A's chamfered frames (plain style: no fill, no inner line, no boss). */
export const PREY_FRAMES: Record<CharacterType, FrameDef> = {
  townsfolk: { // octagon
    fill: 'M15 3.75L33 3.75L44.25 15L44.25 33L33 44.25L15 44.25L3.75 33L3.75 15z',
    rim: 'M15 3.75L33 3.75L44.25 15L44.25 33L33 44.25L15 44.25L3.75 33L3.75 15z',
    inner: 'M16.8 7.8L31.2 7.8L40.2 16.8L40.2 31.2L31.2 40.2L16.8 40.2L7.8 31.2L7.8 16.8z',
    centre: [24, 24], boss: [24, 3.75],
  },
  outsider: { // open octagon, gap top-right (new: A never drew a Prey Outsider)
    fill: 'M15 3.75L33 3.75L44.25 15L44.25 33L33 44.25L15 44.25L3.75 33L3.75 15z',
    rim: 'M44.25 20L44.25 33L33 44.25L15 44.25L3.75 33L3.75 15L15 3.75L28 3.75',
    inner: 'M40.2 20.8L40.2 31.2L31.2 40.2L16.8 40.2L7.8 31.2L7.8 16.8L16.8 7.8L27.2 7.8',
    centre: [24, 24], boss: [24, 3.75],
  },
  minion: { // chamfered shield
    fill: 'M14.25 5.25L33.75 5.25L41.25 12.75L41.25 27.75L24 44.25L6.75 27.75L6.75 12.75z',
    rim: 'M14.25 5.25L33.75 5.25L41.25 12.75L41.25 27.75L24 44.25L6.75 27.75L6.75 12.75z',
    inner: 'M16.2 9.15L31.8 9.15L37.8 15.15L37.8 27.15L24 40.35L10.2 27.15L10.2 15.15z',
    centre: [24, 22.5], boss: [24, 5.25],
  },
  demon: { // flat-horned shield
    fill: 'M24 45.75L6 30L6 7.5L12.75 13.5L35.25 13.5L42 7.5L42 30z',
    rim: 'M24 45.75L6 30L6 7.5L12.75 13.5L35.25 13.5L42 7.5L42 30z',
    inner: 'M24 41.85L9.6 29.25L9.6 11.25L15 16.05L33 16.05L38.4 11.25L38.4 29.25z',
    centre: [24, 27], boss: [24, 13.5],
  },
}

/** Where the 24-grid glyph sits in the 48-grid frame: translate(x y) scale(s). */
export const GLYPH_BOX: Record<'medallion' | 'prey', Record<CharacterType, { x: number; y: number; s: number }>> = {
  medallion: {
    townsfolk: { x: 11, y: 11, s: 1.0833 },  // 26 u box
    outsider: { x: 11, y: 11, s: 1.0833 },
    minion: { x: 13.5, y: 10, s: 0.875 },    // 21 u box, sits high in the shield
    demon: { x: 14, y: 15, s: 0.8333 },      // 20 u box, below the horns
  },
  prey: { // A's placements x1.5
    townsfolk: { x: 9, y: 9, s: 1.25 },
    outsider: { x: 9, y: 9, s: 1.25 },
    minion: { x: 12, y: 9, s: 1 },
    demon: { x: 15, y: 15, s: 0.75 },
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Script rims. The frame is the type; the rim detail is the script.
// ─────────────────────────────────────────────────────────────────────────────
export interface ScriptRim {
  style: 'medallion' | 'plain'
  /** colour of the inner engraved line (44 + 96 only) */
  innerLine: 'brass' | 'alignment' | 'none'
  /** stroke of the inner line in px at 96 / 44 */
  innerPx: { 96: number; 44: number }
  innerOpacity: number
  /** crescent-moon boss on the top of the frame (44 + 96 only) */
  crescentBoss: boolean
}

export const SCRIPT_RIMS: Record<MedallionScript, ScriptRim> = {
  // Single rim; the inner line is a faint brass engraving.
  troubleBrewing: { style: 'medallion', innerLine: 'brass', innerPx: { 96: 1, 44: 1 }, innerOpacity: 0.6, crescentBoss: false },
  // Double rim (A's BMR rule): the inner line is a second, solid rim in the alignment colour,
  // plus B's crescent: a small boss on the top of the frame with a brass crescent in it.
  badMoonRising: { style: 'medallion', innerLine: 'alignment', innerPx: { 96: 1.5, 44: 1 }, innerOpacity: 1, crescentBoss: true },
  // Prey: A's plain chamfered icon (frames in PREY_FRAMES), no inner line, no boss.
  prey: { style: 'plain', innerLine: 'none', innerPx: { 96: 0, 44: 0 }, innerOpacity: 0, crescentBoss: false },
}

/** Crescent boss geometry, relative to FrameDef.boss (48 grid). */
export const CRESCENT_BOSS = {
  r: 4.4, // boss disc radius; filled with the medallion fill, stroked with the rim colour
  strokePx: { 96: 1.5, 44: 1.25 },
  // brass crescent, centred on the boss, filled (a tiny engraved inlay, the only filled brass)
  d: (cx: number, cy: number) =>
    `M${cx + 0.9} ${cy - 2.6}A2.7 2.7 0 1 0 ${cx + 0.9} ${cy + 2.6}A2.1 2.1 0 1 1 ${cx + 0.9} ${cy - 2.6}z`,
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Size rules. All stroke values are RENDERED px (the component converts to units).
//    Pick the tier with tierFor(size); don't draw medallions at other sizes than these four
//    unless you have to (tierFor rounds down to the nearest tier's rules).
// ─────────────────────────────────────────────────────────────────────────────
export interface SizeRule {
  frame: boolean       // draw fill + rim
  rimPx: number
  glyphPx: number
  inner: boolean       // inner engraved line (TB brass / BMR alignment)
  boss: boolean        // BMR crescent boss
  hatch: boolean       // B's engraving: diagonal hatching in the lower-right band between rim and inner line
  hatchPx: number
  initialPx: number    // fallback initial, font-size in rendered px
}

export const SIZE_RULES: Record<SizeTier, SizeRule> = {
  96: { frame: true, rimPx: 3, glyphPx: 3, inner: true, boss: true, hatch: true, hatchPx: 0.75, initialPx: 40 },
  44: { frame: true, rimPx: 2.5, glyphPx: 2.25, inner: true, boss: true, hatch: false, hatchPx: 0, initialPx: 18 },
  24: { frame: true, rimPx: 2, glyphPx: 1.75, inner: false, boss: false, hatch: false, hatchPx: 0, initialPx: 11 },
  // 16: the frame drops. Glyph alone on the 24 grid, in the ALIGNMENT colour (not brass),
  // because without the rim the glyph must carry the side. Always next to a text label.
  16: { frame: false, rimPx: 0, glyphPx: 1.5, inner: false, boss: false, hatch: false, hatchPx: 0, initialPx: 12 },
}

export function tierFor(size: number): SizeTier {
  if (size >= 72) return 96
  if (size >= 36) return 44
  if (size >= 20) return 24
  return 16
}

/** Hatching: lines x + y = k for k = HATCH.from .. HATCH.to step HATCH.step (48 grid), each
 *  cut off above y = HATCH.minY (so it only shades the lower right and never fills the Outsider's gap),
 *  clipped to the band between rim and inner line (evenodd), brass at HATCH.opacity. */
export const HATCH = { from: 52, to: 80, step: 2.2, minY: 22, opacity: 0.55 }

// ─────────────────────────────────────────────────────────────────────────────
// 5. Colours
// ─────────────────────────────────────────────────────────────────────────────
export const MEDALLION_COLOURS = {
  brass: '#C2A35E',        // glyph + TB inner line + hatching on dark surfaces
  brassOnBone: '#6E5526',  // the same on a Bone card face (5.36:1)
  rim: {
    day: { good: '#85BCF5', evil: '#FF7062' },
    night: { good: '#85BCF5', evil: '#FF7062' },
    bone: { good: '#3F6FA8', evil: '#A92E24' },  // goodOnBone / evilOnBone
    prey: { good: '#85BCF5', evil: '#FF7062' },
  },
  fill: {
    day: '#1C1238',    // pool
    night: '#140C2A',  // pool.night (lights down)
    bone: 'none',      // engraved straight into the card
    prey: 'none',      // A's plain style
  },
  /** boss disc fill (BMR); on bone the disc takes the bone colour so it "bites" the rim */
  bossFill: { day: '#1C1238', night: '#140C2A', bone: '#EAE0CB', prey: 'none' },
  preyTable: '#0B3533',
} as const

// ─────────────────────────────────────────────────────────────────────────────
// 6. Lookups
// ─────────────────────────────────────────────────────────────────────────────
const inList = (list: RoleId[], id: RoleId) => list.includes(id)

export function roleScript(id: RoleId): MedallionScript {
  if ([PREY_TOWNSFOLK, PREY_OUTSIDERS, PREY_MINIONS, PREY_DEMONS].some(l => inList(l, id))) return 'prey'
  if ([BMR_TOWNSFOLK, BMR_OUTSIDERS, BMR_MINIONS, BMR_DEMONS].some(l => inList(l, id))) return 'badMoonRising'
  return 'troubleBrewing'
}

/** Initial for the fallback: first letter of the name, skipping a leading "The ". */
export function roleInitial(id: RoleId): string {
  const name = ROLES[id]?.name ?? String(id)
  return name.replace(/^The\s+/i, '').charAt(0).toUpperCase()
}

export function hasGlyph(id: RoleId): boolean {
  return Boolean(ROLE_GLYPHS[id])
}

// ═════════════════════════════════════════════════════════════════════════════
// 7. Direction A's PLAIN role icons (32 grid). The base style: Prey uses it, and it is the
//    style for any non-Clocktower context. Values copied from A-Roles.dc.html as drawn.
//    Frame + glyph are both stroked in the alignment colour; no fill, no brass.
//    The frame is the type; the line is the script: TB single, BMR double, Prey chamfered.
// ═════════════════════════════════════════════════════════════════════════════
export type IconStyle = 'medallion' | 'plain'

export interface AFrameDef {
  /** outline, stroked (Outsider: open, gap at one o'clock) */
  rim: string
  /** BMR only: the second line, stroked at A_SIZE_RULES[..].innerStroke */
  inner?: string
  /** closed silhouette (for hit areas / masks; A never fills it) */
  fill: string
  /** visual centre for the fallback initial */
  centre: [number, number]
}

const A_CIRCLE = 'M16 2a14 14 0 1 1 0 28a14 14 0 1 1 0-28z' // = <circle cx=16 cy=16 r=14>
const A_OCTAGON = 'M10 2.5h12l7.5 7.5v12L22 29.5H10L2.5 22V10z'

export const A_ROLE_FRAMES: Record<MedallionScript, Record<CharacterType, AFrameDef>> = {
  troubleBrewing: {
    townsfolk: { rim: A_CIRCLE, fill: A_CIRCLE, centre: [16, 16] },
    outsider: { rim: 'M20.3 2.7A14 14 0 1 0 29.3 11.7', fill: A_CIRCLE, centre: [16, 16] },
    minion: { rim: 'M4.5 4h23v13.5L16 29.5 4.5 17.5z', fill: 'M4.5 4h23v13.5L16 29.5 4.5 17.5z', centre: [16, 15] },
    demon: { rim: 'M16 30.5L4 20V5l5.3 4L16 4.5 22.7 9 28 5v15z', fill: 'M16 30.5L4 20V5l5.3 4L16 4.5 22.7 9 28 5v15z', centre: [16, 17.5] },
  },
  badMoonRising: { // double line: same rims + an inner line
    townsfolk: { rim: A_CIRCLE, inner: 'M16 4.5a11.5 11.5 0 1 1 0 23a11.5 11.5 0 1 1 0-23z', fill: A_CIRCLE, centre: [16, 16] },
    outsider: { rim: 'M20.3 2.7A14 14 0 1 0 29.3 11.7', inner: 'M19.2 5.1A11.5 11.5 0 1 0 26.9 12.8', fill: A_CIRCLE, centre: [16, 16] },
    minion: { rim: 'M4.5 4h23v13.5L16 29.5 4.5 17.5z', inner: 'M7 6.5h18v10.2L16 26.2 7 16.7z', fill: 'M4.5 4h23v13.5L16 29.5 4.5 17.5z', centre: [16, 15] },
    demon: { rim: 'M16 30.5L4 20V5l5.3 4L16 4.5 22.7 9 28 5v15z', inner: 'M16 27.6L6.6 19.2V10.2l2.8 2.1L16 7.9l6.6 4.4 2.8-2.1v9z', fill: 'M16 30.5L4 20V5l5.3 4L16 4.5 22.7 9 28 5v15z', centre: [16, 17.5] },
  },
  prey: { // chamfered
    townsfolk: { rim: A_OCTAGON, fill: A_OCTAGON, centre: [16, 16] },
    // A never drew a Prey Outsider: open octagon, gap at one o'clock (new, this round)
    outsider: { rim: 'M29.5 13.33V22L22 29.5H10L2.5 22V10L10 2.5h8.67', fill: A_OCTAGON, centre: [16, 16] },
    minion: { rim: 'M9.5 3.5h13l5 5v10L16 29.5 4.5 18.5v-10z', fill: 'M9.5 3.5h13l5 5v10L16 29.5 4.5 18.5v-10z', centre: [16, 15.5] },
    demon: { rim: 'M16 30.5L4 20V5l4.5 4h15L28 5v15z', fill: 'M16 30.5L4 20V5l4.5 4h15L28 5v15z', centre: [16, 18] },
  },
}

/** A's glyph placement per script + frame: translate(x y) scale(s); `sw` = glyph stroke-width in
 *  the glyph's own units at 44+ px (all ≈ 1.83 units on the 32 grid). BMR glyphs sit smaller, inside the double line. */
export const A_GLYPH_BOX: Record<MedallionScript, Record<CharacterType, { x: number; y: number; s: number; sw: number }>> = {
  troubleBrewing: {
    townsfolk: { x: 6, y: 6, s: 0.8333, sw: 2.2 },
    outsider: { x: 6, y: 6, s: 0.8333, sw: 2.2 },
    minion: { x: 8, y: 6, s: 0.6667, sw: 2.7 },
    demon: { x: 9, y: 9, s: 0.5833, sw: 3.2 },
  },
  badMoonRising: {
    townsfolk: { x: 8, y: 8, s: 0.6667, sw: 2.7 },
    outsider: { x: 8, y: 8, s: 0.6667, sw: 2.7 },
    minion: { x: 9.5, y: 7, s: 0.5417, sw: 3.3 },
    demon: { x: 10, y: 10, s: 0.5, sw: 3.6 },
  },
  prey: {
    townsfolk: { x: 6, y: 6, s: 0.8333, sw: 2.2 },
    outsider: { x: 6, y: 6, s: 0.8333, sw: 2.2 },
    minion: { x: 8, y: 6, s: 0.6667, sw: 2.7 },
    demon: { x: 10, y: 10, s: 0.5, sw: 3.6 },
  },
}

/** A's size rules, in 32-grid units (as drawn in A-Roles "Sizes and surfaces").
 *  frameStroke: rim stroke. glyphScale: multiplier on A_GLYPH_BOX.sw. innerStroke: BMR second line.
 *  16 px: the frame drops; glyph alone on its 24 grid (viewBox 0 0 24 24), stroke 2.4. */
export const A_SIZE_RULES: Record<SizeTier, { frame: boolean; frameStroke: number; glyphScale: number; innerStroke: number; glyph16Stroke?: number; initialPx: number }> = {
  96: { frame: true, frameStroke: 2, glyphScale: 1, innerStroke: 1, initialPx: 40 },
  44: { frame: true, frameStroke: 2, glyphScale: 1, innerStroke: 1, initialPx: 18 },
  24: { frame: true, frameStroke: 2.6, glyphScale: 3 / 2.2, innerStroke: 0, initialPx: 11 },  // thicker; BMR inner line drops
  16: { frame: false, frameStroke: 0, glyphScale: 1, innerStroke: 0, glyph16Stroke: 2.4, initialPx: 12 },
}

/** A's colours: good/evil on any table (Clocktower, Prey teal, Home), on-bone variants on a card face. */
export const A_ROLE_COLOURS = {
  table: { good: '#85BCF5', evil: '#FF7062' },
  bone: { good: '#3F6FA8', evil: '#A92E24' },  // goodOnBone / evilOnBone
} as const

/** Default style for a script: Clocktower scripts get the medallion, Prey the plain icon. */
export function defaultIconStyle(script: MedallionScript): IconStyle {
  return script === 'prey' ? 'plain' : 'medallion'
}
