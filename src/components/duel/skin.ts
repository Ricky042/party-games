// 7 Wonders Duel, round 2: the game's own look (HANDOFF_SEVENWONDERS.md §2). Not Direction A: its own type, colour
// and materials. HORIZON is the chosen direction and the only one the game ships; CARVED and PLANS are the two
// alternatives drawn on the directions canvas (they live in the dev harness, built from the same `Skin` shape).
//
// Horizon: two cities face each other across a plain under one sky. Theirs stands on the far horizon, yours in the
// foreground; the cards lie on the plain between. The sky tells the Age: dawn (Age I), full day (Age II), dusk
// (Age III). Faces: Forum (inscriptional capitals, for names and moments) and Figtree (everything you read to play).

import type { CSSProperties } from 'react'
import type { Age } from '../../types/duel'

export interface AgeMood {
  name: string                 // "Dawn"
  /** sky, top → middle → at the horizon */
  sky: [string, string, string]
  /** the plain, at the horizon → at your feet */
  ground: [string, string]
  /** the sun: where (0–1 across), how high (0 = on the horizon, 1 = the top of the sky), its colour */
  sun: { x: number; y: number; colour: string }
  /** the far skyline's silhouette (their city), and the haze line on the horizon */
  far: string
  haze: string
  /** the top bar and the plates sit on this (solid, so text contrast is measurable) */
  bar: string
}

export interface Side { colour: string; deep: string; on: string; shape: 'square' | 'circle'; word: string }

export interface Skin {
  id: 'horizon' | 'carved' | 'plans'
  name: string
  motto: string
  display: CSSProperties       // names, Ages, moments (≥ 18 px)
  ui: string                   // font-family list for everything read to play (≥ 14 px; ≥ 16 to choose a card)
  mono?: string
  ink: string                  // text on the ground / the bar
  inkSoft: string
  plate: string                // panels: the lifted card's price, sheets, status plates
  plateEdge: string
  plateInk: string
  plateInkSoft: string
  card: { face: string; edge: string; ink: string; inkSoft: string; radius: number }
  you: Side
  them: Side
  /** your one primary button */
  primary: { bg: string; ink: string; edge: string }
  secondary: { bg: string; ink: string; edge: string }
  danger: string
  ages: Record<Age, AgeMood>
}

const FORUM: CSSProperties = { fontFamily: "'Forum', 'Cormorant Garamond', Georgia, serif", fontWeight: 400, letterSpacing: '0.02em' }
const FIGTREE = "'Figtree', system-ui, sans-serif"

/** The shipped skin. */
export const HORIZON: Skin = {
  id: 'horizon',
  name: 'Horizon',
  motto: 'Two cities across a plain, under one sky that turns from dawn to dusk.',
  display: FORUM,
  ui: FIGTREE,
  ink: '#F6EEDD',
  inkSoft: '#D5C7AE',
  plate: '#211A19',
  plateEdge: '#5B4A3A',
  plateInk: '#F6EEDD',
  plateInkSoft: '#CDBFA6',
  card: { face: '#F2E8D3', edge: '#C9B48C', ink: '#2A1E14', inkSoft: '#62513E', radius: 10 },
  // you: a square standard in sun-gold; them: a round shield in pale lapis. Shape and colour both differ.
  you: { colour: '#E9B949', deep: '#8A6418', on: '#2A1E14', shape: 'square', word: 'You' },
  them: { colour: '#9EC2E6', deep: '#2D5378', on: '#14202C', shape: 'circle', word: 'Them' },
  primary: { bg: '#E9B949', ink: '#2A1E14', edge: '#8A6418' },
  secondary: { bg: '#2E2523', ink: '#F6EEDD', edge: '#6B5846' },
  danger: '#FF8A73',
  ages: {
    1: { name: 'Dawn', sky: ['#271F3D', '#6E4563', '#E3956A'], ground: ['#5E3D34', '#1E1416'], sun: { x: 0.22, y: 0.08, colour: '#FFD39A' }, far: '#3A2333', haze: '#F2B07E', bar: '#231C36' },
    2: { name: 'Day', sky: ['#173E63', '#30679A', '#BFD8E2'], ground: ['#6A5C40', '#1D1A14'], sun: { x: 0.5, y: 0.82, colour: '#FFF4CF' }, far: '#3A4D5E', haze: '#E4EEE8', bar: '#15385A' },
    3: { name: 'Dusk', sky: ['#160F28', '#4A2150', '#D2723A'], ground: ['#4A2738', '#140C16'], sun: { x: 0.8, y: 0.05, colour: '#FFA65E' }, far: '#26142C', haze: '#E99A5C', bar: '#150E26' },
  },
}

/** Direction A (not shipped): carved stone, inlaid colour and gold leaf, lit by torch, daylight and dusk. */
export const CARVED: Skin = {
  id: 'carved',
  name: 'Carved',
  motto: 'Everything is cut into stone: the cards are tablets, the cities a frieze, the Ages the light that falls on them.',
  display: { fontFamily: "'Marcellus SC', Georgia, serif", fontWeight: 400, letterSpacing: '0.04em' },
  ui: "'Alegreya Sans', system-ui, sans-serif",
  ink: '#F1EADB', inkSoft: '#C9BFAD',
  plate: '#2B2926', plateEdge: '#6A6253', plateInk: '#F1EADB', plateInkSoft: '#C9BFAD',
  card: { face: '#E7DFCC', edge: '#B7AA8E', ink: '#262019', inkSoft: '#5E5446', radius: 4 },
  you: { colour: '#D9A93A', deep: '#7E5B12', on: '#262019', shape: 'square', word: 'You' },
  them: { colour: '#79BDA9', deep: '#2F6556', on: '#14211D', shape: 'circle', word: 'Them' },
  primary: { bg: '#D9A93A', ink: '#262019', edge: '#7E5B12' },
  secondary: { bg: '#3A3632', ink: '#F1EADB', edge: '#6A6253' },
  danger: '#FF8A73',
  ages: {
    1: { name: 'Torchlight', sky: ['#2A2420', '#3A2E25', '#4A3727'], ground: ['#3B342D', '#1B1814'], sun: { x: 0.15, y: 0.5, colour: '#FFB45E' }, far: '#4C4136', haze: '#8A6A44', bar: '#241F1B' },
    2: { name: 'Daylight', sky: ['#3A3C3E', '#4C4F51', '#5E6062'], ground: ['#45464A', '#1C1D1F'], sun: { x: 0.5, y: 0.9, colour: '#FFFFFF' }, far: '#5D6063', haze: '#9DA2A6', bar: '#2C2E30' },
    3: { name: 'Dusk', sky: ['#2A2032', '#3A2A40', '#4C3346'], ground: ['#3A2C38', '#191319'], sun: { x: 0.85, y: 0.4, colour: '#E58A5A' }, far: '#4B3A4A', haze: '#8E5B6E', bar: '#231A28' },
  },
}

/** Direction B (not shipped): the architect's table. Cyanotype plans, vellum cards, red pencil for yours. */
export const PLANS: Skin = {
  id: 'plans',
  name: 'Plans',
  motto: 'The game is drawn as it’s built: a cyanotype plan of the table, cities rising as elevations line by line.',
  display: { fontFamily: "'Cormorant Garamond', Georgia, serif", fontStyle: 'italic', fontWeight: 600 },
  ui: "'IBM Plex Sans Condensed', system-ui, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace",
  ink: '#EAF2FF', inkSoft: '#B9CBE6',
  plate: '#0E2C52', plateEdge: '#5E83B5', plateInk: '#EAF2FF', plateInkSoft: '#B9CBE6',
  card: { face: '#F4EFE3', edge: '#C7BCA4', ink: '#1B2A44', inkSoft: '#4E5C74', radius: 2 },
  you: { colour: '#F06B4F', deep: '#9E2E19', on: '#1B0E0A', shape: 'square', word: 'You' },
  them: { colour: '#C9D3E2', deep: '#5D6B80', on: '#1B2A44', shape: 'circle', word: 'Them' },
  primary: { bg: '#F06B4F', ink: '#1B0E0A', edge: '#9E2E19' },
  secondary: { bg: '#163D6E', ink: '#EAF2FF', edge: '#5E83B5' },
  danger: '#FFB4A6',
  ages: {
    1: { name: 'Sheet I · sketch', sky: ['#173A63', '#1A416E', '#1D4778'], ground: ['#1A416E', '#123259'], sun: { x: 0.1, y: 0.5, colour: '#EAF2FF' }, far: '#2C5A92', haze: '#5E83B5', bar: '#102F55' },
    2: { name: 'Sheet II · elevation', sky: ['#123C6E', '#15457E', '#184E8C'], ground: ['#15457E', '#0F3563'], sun: { x: 0.5, y: 0.5, colour: '#EAF2FF' }, far: '#2A62A2', haze: '#6B95CC', bar: '#0D3361' },
    3: { name: 'Sheet III · fair copy', sky: ['#1A2B5C', '#1F3268', '#253A74'], ground: ['#1F3268', '#15244E'], sun: { x: 0.9, y: 0.5, colour: '#EAF2FF' }, far: '#3B4D8C', haze: '#7C8CC4', bar: '#142250' },
  },
}

export const SKINS = { horizon: HORIZON, carved: CARVED, plans: PLANS } as const

/** CSS variables a scene root sets so every glyph and label picks up the skin's UI face. */
export const skinVars = (s: Skin): CSSProperties => ({ ['--7w-ui' as string]: s.ui, fontFamily: s.ui, color: s.ink } as CSSProperties)

/** Type sizes (the brief's floor: nothing under 14 on the play screen; 16+ for what you read to choose). */
export const TYPE = {
  moment: 44,     // "Age II", "Your turn"
  title: 30,      // a card's name, lifted
  heading: 22,    // sheets
  lead: 18,       // the prompt line
  body: 16,       // the price lines, choices
  small: 14,      // status labels: the floor
} as const
