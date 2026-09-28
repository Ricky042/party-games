// src/design/tokens.ts — Party Games unified design system, Direction A final (lamplit table + CV3 Clocktower)
// Drop-in replacement for the unified tokens.ts: every export that existed keeps its name and value;
// everything marked NEW is added. Contrast is WCAG 2.x; the full
// table (every text colour on every surface) is in contrast.md.
import type { CSSProperties } from 'react'

// ── Fixed colours (same in every game) ──────────────────────────────────────
// Ratios after each text colour: on the hub table / houseRaised / houseHud.
export const C = {
  house:       '#2E2924', // hub table
  houseRaised: '#3D3730',
  houseHud:    '#26211C',
  chalk:       '#F3F0E7', // primary text + icons. house 12.63 · raised 10.31 · hud 14.00
  smoke:       '#B0AAA0', // secondary text, tables only (≥5.8:1 on every table). house 6.24 · raised 5.09 · hud 6.91
  bone:        '#EAE0CB', // face of a lifted card ONLY
  boneEdge:    '#CBBEA3', // NEW: card thickness (0 2px 0 boneEdge), coaster rims. Never text.
  ink:         '#1F1A15', // text on bone 13.17 · on highlighter 12.49 · on gold 11.03
  highlighter: '#F6DC2E', // YOU (every lamp except Clocktower, see Lamp.you). house 10.42 · raised 8.50 · hud 11.54
  highlighterEdge: '#B89F10',
  good:        '#85BCF5', // house 7.20 · raised 5.88 · hud 7.98
  evil:        '#FF7062', // also "danger": timer ≤10 s, Close room, errors. house 5.31 · raised 4.33 · hud 5.88
  teamRed:     '#E85F61', // on house 4.28 (team colours are fills + words, never text alone)
  teamBlue:    '#589AED', // on house 4.98
  teamGreen:   '#5AC576', // on house 6.64
  teamGrey:    '#A7A39B', // on house 5.73
  // on-bone variants (ink-legible) used inside lifted/face-up cards
  goodOnBone:  '#3F6FA8', // on bone 3.96 (rims and glyphs, non-text ≥3; words use ink)
  evilOnBone:  '#A92E24', // on bone 5.16 (rims, glyphs and the word "Evil")
} as const

export const chalkA = (a: number) => `rgba(243,240,231,${a})`
export const inkA   = (a: number) => `rgba(31,26,21,${a})`
/** NEW: card thickness and coaster rims. Same value as C.boneEdge. */
export const BONE_EDGE = C.boneEdge

// ── Per-game palette, derived from one hue (OKLCH) ─────────────────────────
// accent     oklch(.80 .12 h)   emblem, card-back ink, active HUD tab, nominated ring
// table      oklch(.30 .045 h)  screen background
// raised     oklch(.35 .05 h)   sheets, inputs, list rows, inner table oval
// deep       oklch(.42 .10 h)   card-back ground, emblem plate
// night      oklch(.19 .03 h)   table with lights down
// hud        oklch(.25 .04 h)   HUD bar + home-indicator area
// NEW pool       oklch(.345 .05 h)  the lamp pool: ONE flat ellipse per screen, rim 0 0 0 1px chalkA(.09).
//                   It is a lit surface, like raised: Chalk ≥9.8 on every pool, but Smoke fails (4.9–5.2), so
//                   secondary text on a pool is chalkA(.75) (≥6.3), never Smoke; evil/accent there are shapes, not text.
// NEW nightPool  oklch(.245 .045 h) the pool with the lights down (your own seat). Rim chalkA(.07). Chalk only.
// NEW foil       oklch(.90 .07 h)   second ink on printed card backs; the foil sweep across a lifted card
// NEW wood       = deep             lower edge of tokens and chips: 0 2px 0 wood
// NEW you / youEdge / onYou         the "you" colour. Highlighter in every lamp, gold in Clocktower.
//                   Exactly four things read it: the token's you-ring, the "You" plate/label, the one
//                   primary button, the your-turn tray edge. Nothing else may use it.
// NEW youRing    'single' (A: one ring + the word "You") | 'double' (Clocktower: two rings + a filled plate)
// NEW display    the display face: 'bodoni' (default) | 'cinzel' (Clocktower). Read through typeFor(lamp).
// Browsers that support oklch() can compute these at runtime; the precomputed hexes in games.ts are what ships.
export type DisplayFace = 'bodoni' | 'cinzel'
export interface Lamp {
  accent: string; table: string; raised: string; deep: string; night: string; hud: string; nightRaised: string
  pool: string; nightPool: string; foil: string; wood: string
  you: string; youEdge: string; onYou: string; youRing: 'single' | 'double'
  display: DisplayFace
}

/** NEW: the "you" colour sets. Spread one into every Lamp. */
export const YOU_HIGHLIGHTER = { you: C.highlighter, youEdge: C.highlighterEdge, onYou: C.ink, youRing: 'single' } as const
export const YOU_GOLD        = { you: '#EACC7A', youEdge: '#A8893A', onYou: C.ink, youRing: 'double' } as const // Clocktower only; ink on gold 11.03

export const HOUSE_LAMP: Lamp = {
  accent: C.chalk, table: C.house, raised: C.houseRaised, deep: '#534537', night: '#191511', hud: C.houseHud, nightRaised: C.houseRaised,
  pool: '#3D3833',      // NEW. Home paints HOME_POOL (below) instead; this flat value is for hub screens. Chalk 10.17 · Chalk .75 6.53
  nightPool: '#261F18', // NEW (the hub has no night; kept for type completeness). Chalk 14.27
  foil: '#E7DCD0',      // NEW. oklch(.90 .02 h), the hub's neutral second ink
  wood: '#534537',      // NEW. = deep
  ...YOU_HIGHLIGHTER,
  display: 'bodoni',
}
/** REPLACED by HV4 (TABLETOP / HOME_LIGHT below). Was the HV3 fan's pool; nothing imports it once DeckFan.tsx
 *  is deleted. Kept one release for safety; delete with the next tokens clean-up. @deprecated */
export const HOME_POOL = 'radial-gradient(closest-side, #4A433B, #3D3833 70%, rgba(61,56,51,0))'
export const POOL_RIM       = `0 0 0 1px ${chalkA(0.09)}` // NEW
export const NIGHT_POOL_RIM = `0 0 0 1px ${chalkA(0.07)}` // NEW

// ── NEW (HV4): Home, "the tabletop scene" (spec/hv4-geometry.md, hv4-contrast.md) ──────────────
// Fixed colours of the scene's parts. Ratios are the text colours drawn on that surface.
export const TABLETOP = {
  wall:        '#1F1A16', // Home background (and Join / More games). Chalk 15.14 · Smoke 7.48
  ticket:      '#302822', // place card paper. Chalk 12.69 · Smoke 6.27 · evil 5.33 (non-text border)
  ticketFold:  '#463B30', // the card's folded-back top strip (non-text)
  codeBox:     C.houseRaised, // the six code boxes on the ticket. Chalk 10.31
  tableTop:    C.house,   // the walnut top (no text on it)
  grain:       'rgba(10,8,6,.18)',
  woodEdge:    '#6B5140', // table front edge band, 10 px
  woodEdgeHi:  'rgba(255,220,170,.35)', // 1.2 px highlight on the edge's top line
  woodUnder:   '#3A2D22', // table underside band, 6 px
  floor:       '#191511', // below the table: the link row. Chalk 15.93 · Smoke 7.87
  shadow:      'rgba(8,6,4,.55)', // contact shadows (blur 6)
  cord:        '#4A3F33',
  collar:      '#5A4A38',
  brassDark:   '#4E4032', // lamp shade body
  brassMid:    '#7A6246', // lamp shade rim
  brassLight:  '#8C7152', // lamp shade highlight
  chain:       '#8A7556',
  chainBead:   '#A08860',
  bulbOn:      '#FFE2A8',
  bulbWarm:    '#E8B870', // entrance mid-point only
  bulbOff:     '#6B5A44',
  glow:        'rgba(255,214,150,.28)', // soft glow under the shade (blur 6), Home only
  seeAllFront: C.houseRaised, // the "See all n" box front. Chalk 10.31
  flatPool:    HOUSE_LAMP.pool, // the FLAT pool on More games (no gradients off Home)
  veil:        'rgba(12,9,7,.74)', // entrance only: over each box until it lights
} as const

/** The lamp's light, rgb(255,204,130). HV4 bends A's no-gradient rule for exactly three things, on Home
 *  only, none of which carries text: the cone, the lit lid (Clocktower's) and the pool. */
export const HOME_LIGHT_RGB = [255, 204, 130] as const
export const homeLight = (a: number) => `rgba(${HOME_LIGHT_RGB.join(',')},${a})`
export const HOME_LIGHT = {
  /** cone stops [position 0–1, alpha], top (shade rim) to bottom (stack foot) */
  coneStops: [[0, 0.42], [0.18, 0.2], [0.45, 0.07], [0.75, 0.025], [1, 0]] as ReadonlyArray<readonly [number, number]>,
  lid: `radial-gradient(60% 140% at 50% 0%, ${homeLight(0.42)}, ${homeLight(0.12)} 70%, ${homeLight(0.04)})`,
  pool: `radial-gradient(closest-side, ${homeLight(0.26)}, ${homeLight(0.1)} 55%, ${homeLight(0)})`,
  /** flat light mixed into a lit box front, capped (text sits on the flat mix) */
  frontMax: 0.1,
} as const

// ── Clocktower (CV3: A's system, B's Clocktower) ────────────────────────────
// Used ONLY when flavor.id === 'botc' (Trouble Brewing, Bad Moon Rising). Prey stays on its plain A lamp.
// Ratios: text colour on the named surface. Targets: Chalk ≥11.7, Smoke ≥5.8 (≥7.9 at night), accent ≥7.0,
// gold ≥9.7, brass ≥6.0 (display type ≥16 px and lines only), evil ≥4.9.
export const CLOCKTOWER = {
  gold:        '#EACC7A', // = botc lamp.you. Lowest: raised 9.71 · day sky top 9.97 · dawn top 9.86
  goldEdge:    '#A8893A', // = botc lamp.youEdge: inset 0 -3px 0 goldEdge (pressed -1px + translateY(2px))
  brass:       '#C2A35E', // decorative only: Cinzel titles, pool rim, medallion engraving, frame lines. Never filled, never a token ring, never next to "You". Lowest: raised 6.29 · dawn top 6.39
  brassA:      'rgba(194,163,94,.35)', // pool rim, detail-box rim (non-text)
  brassHair:   'rgba(194,163,94,.22)', // tray top edge when it is not your turn (non-text)
  brassOnBone: '#6E5526', // medallion engraving + frame line on a Bone card: on bone 5.36
  pool:        '#1C1238', // Chalk 15.45 · Smoke 7.63 · accent 9.07 · gold 11.25 · brass 7.29 · evil 6.49
  poolNight:   '#140C2A', // Chalk 16.52 · Smoke 8.16 (night ≥7.9) · gold 12.02 · brass 7.79
  raised:      '#2A1D4D', // sheets, rows, secondary buttons. Chalk 13.34 · Smoke 6.59 · accent 7.83 · gold 9.71 · brass 6.29 · evil 5.61
  hud:         '#0F0A1E', // HUD + home indicator, night action tray. Chalk 17.02 · Smoke 8.41 · accent 9.99 · gold 12.39
  wood:        '#2F2152', // token face by day; initials only: Chalk 12.62
  woodNight:   '#1F1638', // token face at night: Chalk 14.98 · chalkA(.85) 11.04
  woodEdge:    '#170F2C', // token thickness: 0 2px 0 woodEdge (day and night)
  woodGrain:   'linear-gradient(160deg, rgba(243,240,231,.07), rgba(243,240,231,0) 55%)', // highlight on the token face
  // Sky: radial-gradient(ellipse 120% 55% at 50% -5%, top, base 55%) over base. Only the top stop changes with the phase.
  // Ratios are on the TOP stop (the lightest, binding case); every base is darker. Full table in contrast.md.
  SKY: {
    lobby:      { top: '#1D1138', base: '#0A0614', css: '#0A0614 radial-gradient(ellipse 120% 55% at 50% -5%, #1D1138, #0A0614 55%)' }, // Lobby, reveal: S04 lobby, S05/S06 reveal. Chalk 15.49 / Smoke 7.65 / gold 11.28 / brass 7.31 on top
    day:        { top: '#2A1A4A', base: '#140C26', css: '#140C26 radial-gradient(ellipse 120% 55% at 50% -5%, #2A1A4A, #140C26 55%)' }, // Day, vote: S11/S12 day and voting, S15 behind the sheet. Chalk 13.70 / Smoke 6.77 / gold 9.97 / brass 6.46 on top
    night:      { top: '#120A26', base: '#06030D', css: '#06030D radial-gradient(ellipse 120% 55% at 50% -5%, #120A26, #06030D 55%)' }, // Night: S07-S09, with stars. Chalk 16.80 / Smoke 8.30 / gold 12.23 / brass 7.92 on top
    dawn:       { top: '#3A1834', base: '#0E0716', css: '#0E0716 radial-gradient(ellipse 120% 55% at 50% -5%, #3A1834, #0E0716 55%)' }, // Dawn: S10. Chalk 13.55 / Smoke 6.69 / gold 9.86 / brass 6.39 on top
    execution:  { top: '#3A0F1C', base: '#0A0614', css: '#0A0614 radial-gradient(ellipse 120% 55% at 50% -5%, #3A0F1C, #0A0614 55%)' }, // Execution: S13 vote result. Chalk 14.57 / Smoke 7.20 / gold 10.61 / brass 6.87 on top
    resultGood: { top: '#15234A', base: '#0A0614', css: '#0A0614 radial-gradient(ellipse 120% 55% at 50% -5%, #15234A, #0A0614 55%)' }, // Result, good wins: S14 good. Chalk 13.44 / Smoke 6.64 / gold 9.78 / brass 6.34 on top
    resultEvil: { top: '#3A0F1C', base: '#0A0614', css: '#0A0614 radial-gradient(ellipse 120% 55% at 50% -5%, #3A0F1C, #0A0614 55%)' }, // Result, evil wins: S14 evil. Chalk 14.57 / Smoke 7.20 / gold 10.61 / brass 6.87 on top
  },
} as const
export type SkyPhase = keyof typeof CLOCKTOWER.SKY
/** Reveal uses the lobby sky; voting stays on the day sky (as drawn in F-C-S11); the vote RESULT is execution. */
export const skyFor = (phase: SkyPhase | 'reveal' | 'vote') =>
  CLOCKTOWER.SKY[phase === 'reveal' ? 'lobby' : phase === 'vote' ? 'day' : phase]

/** Night only: one absolutely positioned layer, top 0, full width, 430 px tall, behind everything, pointer-events none.
 *  Fades in once at nightfall (opacity 0 → 1, 600 ms from 800 ms), fades out at dawn (600 ms). Never twinkles. */
export const STARS: CSSProperties = {
  position: 'absolute', left: 0, top: 0, width: '100%', height: 430, pointerEvents: 'none',
  background: 'radial-gradient(1.4px 1.4px at 8% 14%,rgba(243,240,231,0.75) 50%,transparent 100%),radial-gradient(1px 1px at 19% 31%,rgba(243,240,231,0.45) 50%,transparent 100%),radial-gradient(1.2px 1.2px at 27% 9%,rgba(243,240,231,0.6) 50%,transparent 100%),radial-gradient(1px 1px at 36% 22%,rgba(243,240,231,0.45) 50%,transparent 100%),radial-gradient(1.6px 1.6px at 44% 6%,rgba(243,240,231,0.8) 50%,transparent 100%),radial-gradient(1px 1px at 53% 27%,rgba(243,240,231,0.45) 50%,transparent 100%),radial-gradient(1.2px 1.2px at 61% 12%,rgba(243,240,231,0.6) 50%,transparent 100%),radial-gradient(1px 1px at 70% 35%,rgba(243,240,231,0.4) 50%,transparent 100%),radial-gradient(1.4px 1.4px at 78% 8%,rgba(243,240,231,0.75) 50%,transparent 100%),radial-gradient(1px 1px at 86% 24%,rgba(243,240,231,0.45) 50%,transparent 100%),radial-gradient(1.2px 1.2px at 93% 15%,rgba(243,240,231,0.6) 50%,transparent 100%),radial-gradient(1px 1px at 13% 46%,rgba(243,240,231,0.35) 50%,transparent 100%),radial-gradient(1px 1px at 90% 44%,rgba(243,240,231,0.35) 50%,transparent 100%),radial-gradient(1px 1px at 4% 38%,rgba(243,240,231,0.35) 50%,transparent 100%)',
  WebkitMaskImage: 'linear-gradient(#000 60%,transparent)', maskImage: 'linear-gradient(#000 60%,transparent)',
}

// ── Type ────────────────────────────────────────────────────────────────────
export const DISPLAY: Record<DisplayFace, CSSProperties> = {
  bodoni: { fontFamily: "'Bodoni Moda', Georgia, serif", fontVariationSettings: "'opsz' 18" },
  cinzel: { fontFamily: "'Cinzel', Georgia, serif", letterSpacing: 0 }, // Clocktower only. 600/700, no italic. NEVER under 16 px.
}
const bodoni: CSSProperties = DISPLAY.bodoni
const sans:   CSSProperties = { fontFamily: "'Recursive', system-ui, sans-serif", fontVariationSettings: "'MONO' 0, 'CASL' 0" }
const mono:   CSSProperties = { fontFamily: "'Recursive', ui-monospace, monospace", fontVariationSettings: "'MONO' 1, 'CASL' 0", fontVariantNumeric: 'tabular-nums' }

export const T = {
  moment:  { ...bodoni, fontVariationSettings: "'opsz' 96", fontWeight: 700, fontSize: 56, lineHeight: '60px' }, // NEW. "Dawn", "Good wins": only inside the pool
  reveal:  { ...bodoni, fontWeight: 700, fontSize: 40, lineHeight: '44px' }, // step to 34 / 28 when the longest word > 8 / > 10 chars
  title:   { ...bodoni, fontWeight: 700, fontSize: 36, lineHeight: '40px' },
  heading: { ...bodoni, fontWeight: 600, fontSize: 24, lineHeight: '28px' },
  caption: { ...bodoni, fontStyle: 'italic', fontWeight: 500, fontSize: 24, lineHeight: '30px' }, // NEW. One fact under a moment ("Two seats are empty.")
  lead:    { ...sans,   fontWeight: 600, fontSize: 18, lineHeight: '24px' },
  body:    { ...sans,   fontWeight: 420, fontSize: 16, lineHeight: '24px' },
  label:   { ...sans,   fontWeight: 560, fontSize: 14, lineHeight: '20px' },
  small:   { ...sans,   fontWeight: 480, fontSize: 13, lineHeight: '18px' },
  token:   { ...sans,   fontWeight: 620, fontSize: 12, lineHeight: '14px' }, // seat names ONLY
  code:    { ...mono,   fontWeight: 800, fontSize: 44, lineHeight: '48px', letterSpacing: '0.08em' },
  clock:   { ...mono,   fontWeight: 700, fontSize: 36, lineHeight: '40px' }, // 21 in the top strip, 28 in the table centre
  tally:   { ...mono,   fontWeight: 700, fontSize: 21, lineHeight: '24px' },
} satisfies Record<string, CSSProperties>
export type TypeToken = keyof typeof T
// Rules: no textTransform:'uppercase', no letterSpacing on labels, sentence case everywhere.

/** NEW: Clocktower's Cinzel sizes (all ≥16 px). Colour: brass for titles/verdicts on the sky, ink on Bone, chalk in the detail box. */
export const CINZEL_T = {
  moment:        { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 36, lineHeight: '44px' }, // "Dawn", "Good wins" (pool ≥198 px tall)
  momentCompact: { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 32, lineHeight: '40px' }, // same, pool <198 px tall (375×667)
  title:         { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 36, lineHeight: '40px' }, // "Your role"
  reveal:        { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 30, lineHeight: '34px' }, // role name on the held card
  verdict:       { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 28, lineHeight: '34px' }, // "Dela is executed"
  heading:       { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 24, lineHeight: '28px' }, // "Execute Dela?", "All roles" (the sheet draws it 24/30)
  watermark:     { ...DISPLAY.cinzel, fontWeight: 600, fontSize: 24, lineHeight: '32px' }, // "Night 2" in rgba(194,163,94,.45), decorative
  note:          { ...DISPLAY.cinzel, fontWeight: 600, fontSize: 17, lineHeight: '24px' }, // "Noor was the Imp."
  roleName:      { ...DISPLAY.cinzel, fontWeight: 700, fontSize: 16, lineHeight: '22px' }, // All roles detail box. The floor.
} satisfies Record<string, CSSProperties>

/** NEW: the type scale for a lamp. Bodoni lamps get T unchanged. Clocktower swaps the display tokens for
 *  Cinzel (moment, title, reveal, heading) and sets caption in Recursive 600 15/20, because Cinzel has no
 *  italic and may not go under 16. Role names in grids and on tokens stay T.label / T.small (Recursive).
 *  In components: `const T = typeFor(useGameTheme().lamp)`. */
export function typeFor(lamp: Pick<Lamp, 'display'>): Record<TypeToken, CSSProperties> {
  if (lamp.display === 'bodoni') return T
  return {
    ...T,
    moment: CINZEL_T.moment, title: CINZEL_T.title, reveal: CINZEL_T.reveal, heading: CINZEL_T.heading,
    caption: { ...sans, fontWeight: 600, fontSize: 15, lineHeight: '20px', color: chalkA(0.85) },
  }
}

// ── Shape & space ───────────────────────────────────────────────────────────
export const RADIUS = { token: '50%', card: 14, button: 10, input: 10, sheet: 24, spine: 4, chip: 999 } as const
export const SPACE  = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const
export const GUTTER = 16
export const CARD_SHADOW = `0 2px 0 ${inkA(0.35)}`          // cards and toasts only
export const HELD_SHADOW = `0 14px 0 -6px ${inkA(0.35)}, ${CARD_SHADOW}`
export const BUTTON_EDGE = `inset 0 -3px 0 ${C.highlighterEdge}` // pressed: -1px + translateY(2px). Prefer buttonEdge(lamp).
/** NEW: a printed card's thickness under its shadow. */
export const CARD_EDGE = `0 2px 0 ${BONE_EDGE}`

// ── Reading lamp.you (the ONLY four places) ─────────────────────────────────
/** 1. Primary button edge (fill = lamp.you, text = lamp.onYou). */
export const buttonEdge = (lamp: Lamp, pressed = false) => `inset 0 ${pressed ? -1 : -3}px 0 ${lamp.youEdge}`
/** 2. Your token's ring. `behind` = the colour directly behind the token (table, pool or sky base).
 *  single: 0 0 0 2px behind, 0 0 0 4.5px you, 0 4px 0 1px wood
 *  double: 0 0 0 2px behind, 0 0 0 3.5px you, 0 0 0 5.5px behind, 0 0 0 7px you, 0 4px 0 3px woodEdge */
export function youRing(lamp: Lamp, behind: string, edge: string = lamp.wood): string {
  return lamp.youRing === 'double'
    ? `0 0 0 2px ${behind}, 0 0 0 3.5px ${lamp.you}, 0 0 0 5.5px ${behind}, 0 0 0 7px ${lamp.you}, 0 4px 0 3px ${edge}`
    : `0 0 0 2px ${behind}, 0 0 0 4.5px ${lamp.you}, 0 4px 0 1px ${edge}`
}
/** 3. The "You" plate (double) sits S + 11 px below the token top (S token, 7 ring + edge, 4 clear):
 *  36×16, radius 999, 12/16 weight 720, onYou on you. Single lamps write the word "You" in lamp.you, T.token. */
export const YOU_PLATE: CSSProperties = { position: 'absolute', width: 36, height: 16, borderRadius: 999, fontSize: 12, lineHeight: '16px', fontWeight: 720, textAlign: 'center' }
export const youPlateTop = (tokenSize: number) => tokenSize + 11
/** 4. The action tray's top edge: 2px lamp.you only while the game waits on YOUR turn action (a night choice).
 *  Otherwise A's hairline (Clocktower: brassHair). A gold/yellow button alone does not turn the edge on. */
export function trayEdge(lamp: Lamp, yourTurn: boolean, night = false): string {
  if (yourTurn) return `2px solid ${lamp.you}`
  if (lamp.display === 'cinzel') return `1px solid ${CLOCKTOWER.brassHair}`
  return `1px solid ${chalkA(night ? 0.08 : 0.1)}`
}

// ── Motion ──────────────────────────────────────────────────────────────────
export const EASE_OUT = 'cubic-bezier(.2,.8,.2,1)'
export const EASE_INOUT = 'cubic-bezier(.65,0,.35,1)'
export const DUR = { press: 90, lift: 260, deal: 420, faceUp: 420, faceUpStagger: 60, lights: 1200, turnDown: 300, turnDownStagger: 150, tally: 180, saucer: 1400, reduced: 120 } as const
