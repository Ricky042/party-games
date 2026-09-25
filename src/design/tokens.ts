// src/design/tokens.ts — Party Games unified design system
import type { CSSProperties } from 'react'

// ── Fixed colours (same in every game) ──────────────────────────────────────
export const C = {
  house:       '#2E2924', // hub table
  houseRaised: '#3D3730',
  houseHud:    '#26211C',
  chalk:       '#F3F0E7', // primary text + icons
  smoke:       '#B0AAA0', // secondary text (≥5.8:1 on every table)
  bone:        '#EAE0CB', // face of a lifted card ONLY
  ink:         '#1F1A15', // text on bone / highlighter
  highlighter: '#F6DC2E', // YOU: your seat, your turn, your one primary button
  highlighterEdge: '#B89F10',
  good:        '#85BCF5',
  evil:        '#FF7062', // also "danger": timer ≤10 s, Close room, errors
  teamRed:     '#E85F61',
  teamBlue:    '#589AED',
  teamGreen:   '#5AC576',
  teamGrey:    '#A7A39B',
  // on-bone variants (ink-legible) used inside lifted/face-up cards
  goodOnBone:  '#3F6FA8',
  evilOnBone:  '#A92E24',
} as const

export const chalkA = (a: number) => `rgba(243,240,231,${a})`
export const inkA   = (a: number) => `rgba(31,26,21,${a})`

// ── Per-game palette, derived from one hue (OKLCH) ─────────────────────────
// accent  oklch(.80 .12 h)  emblem, card-back ink, active HUD tab, nominated ring
// table   oklch(.30 .045 h) screen background
// raised  oklch(.35 .05 h)  sheets, inputs, list rows, inner table oval
// deep    oklch(.42 .10 h)  card-back ground, emblem plate
// night   oklch(.19 .03 h)  table with lights down
// hud     oklch(.25 .04 h)  HUD bar + home-indicator area
// Browsers that support oklch() can compute these at runtime; the precomputed
// hexes below are what ships (and what the canvas uses).
export interface Lamp { accent: string; table: string; raised: string; deep: string; night: string; hud: string; nightRaised: string }
export const HOUSE_LAMP: Lamp = { accent: C.chalk, table: C.house, raised: C.houseRaised, deep: '#534537', night: '#191511', hud: C.houseHud, nightRaised: C.houseRaised }

// ── Type ────────────────────────────────────────────────────────────────────
const bodoni: CSSProperties = { fontFamily: "'Bodoni Moda', Georgia, serif", fontVariationSettings: "'opsz' 18" }
const sans:   CSSProperties = { fontFamily: "'Recursive', system-ui, sans-serif", fontVariationSettings: "'MONO' 0, 'CASL' 0" }
const mono:   CSSProperties = { fontFamily: "'Recursive', ui-monospace, monospace", fontVariationSettings: "'MONO' 1, 'CASL' 0", fontVariantNumeric: 'tabular-nums' }

export const T = {
  reveal:  { ...bodoni, fontWeight: 700, fontSize: 40, lineHeight: '44px' }, // step to 34 / 28 when the longest word > 8 / > 10 chars
  title:   { ...bodoni, fontWeight: 700, fontSize: 36, lineHeight: '40px' },
  heading: { ...bodoni, fontWeight: 600, fontSize: 24, lineHeight: '28px' },
  lead:    { ...sans,   fontWeight: 600, fontSize: 18, lineHeight: '24px' },
  body:    { ...sans,   fontWeight: 420, fontSize: 16, lineHeight: '24px' },
  label:   { ...sans,   fontWeight: 560, fontSize: 14, lineHeight: '20px' },
  small:   { ...sans,   fontWeight: 480, fontSize: 13, lineHeight: '18px' },
  token:   { ...sans,   fontWeight: 620, fontSize: 12, lineHeight: '14px' }, // seat names ONLY
  code:    { ...mono,   fontWeight: 800, fontSize: 44, lineHeight: '48px', letterSpacing: '0.08em' },
  clock:   { ...mono,   fontWeight: 700, fontSize: 36, lineHeight: '40px' }, // 21 in the top strip, 28 in the table centre
  tally:   { ...mono,   fontWeight: 700, fontSize: 21, lineHeight: '24px' },
} satisfies Record<string, CSSProperties>
// Rules: no textTransform:'uppercase', no letterSpacing on labels, sentence case everywhere.

// ── Shape & space ───────────────────────────────────────────────────────────
export const RADIUS = { token: '50%', card: 14, button: 10, input: 10, sheet: 24, spine: 4, chip: 999 } as const
export const SPACE  = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const
export const GUTTER = 16
export const CARD_SHADOW = `0 2px 0 ${inkA(0.35)}`          // cards and toasts only
export const HELD_SHADOW = `0 14px 0 -6px ${inkA(0.35)}, ${CARD_SHADOW}`
export const BUTTON_EDGE = `inset 0 -3px 0 ${C.highlighterEdge}` // pressed: -1px + translateY(2px)

// ── Motion ──────────────────────────────────────────────────────────────────
export const EASE_OUT = 'cubic-bezier(.2,.8,.2,1)'
export const EASE_INOUT = 'cubic-bezier(.65,0,.35,1)'
export const DUR = { press: 90, lift: 260, deal: 420, faceUp: 420, faceUpStagger: 60, lights: 1200, turnDown: 300, turnDownStagger: 150, tally: 180, saucer: 1400, reduced: 120 } as const
