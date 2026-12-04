// src/design/games.ts — per-game flavours and lamps (Direction A final)
// Every lamp now carries pool, nightPool, foil, wood, the "you" set and its display face (see tokens.ts).
// Comments give WCAG ratios of each text colour on that surface; contrast.md has the full table and targets.
import { YOU_GOLD, YOU_HIGHLIGHTER } from './tokens'
import type { Lamp } from './tokens'

export type EmblemId = 'clocktower' | 'neuromod' | 'brush' | 'saucer' | 'pin' | 'doors' | 'skull' | 'harmonies' | 'duel' | 'wingspan' | 'dc' | 'lotr' | 'tend' | 'heat' | 'lastLight' | 'crucible'
export type CardBackId = 'lattice' | 'grid' | 'dots' | 'rays' | 'pinstripe' | 'chevron' | 'rings' | 'meadow' | 'horizon' | 'flock' | 'newsstand' | 'nightfall' | 'furrow' | 'phial'
export type MotifId = 'clockHand' | 'neuromodHex' | 'brokenStroke' | 'saucer' | 'redaction' | 'door' | 'coaster'
export type TeamId = 'red' | 'blue' | 'green' | 'grey'

export interface GameFlavor {
  id: string
  name: string
  shortName: string            // top strip, tight spots
  blurb: string                // one sentence, hub + create room
  players: string              // display string, e.g. '5–15'
  hue: number                  // source of truth; lamp is derived from it
  lamp: Lamp                   // precomputed from hue (see tokens.ts formulas)
  emblem: EmblemId
  cardBack: CardBackId
  motif?: MotifId              // used in exactly one place during play
  night?: boolean              // enables lights-down phases
  alignment?: boolean          // uses good/evil semantics
  teams?: TeamId[]
  shelf: 'main' | 'more'       // Home: in the fan vs More games
  moreOnly?: true              // a 'more' game that's left off Home's table row: only on the More games screen
  comingSoon?: true            // a placeholder box: on Home, but Create room says it's coming and makes no room
  hidden?: true                // set aside for now: off Home, More games and solo test mode (its rooms still open)
  prototype?: true             // a first playable try: its More games tile wears a PROTOTYPE chip
}

export const GAMES: GameFlavor[] = [
  { id: 'botc', name: 'Blood on the Clocktower', shortName: 'Clocktower', players: '5–15', shelf: 'main',
    blurb: 'A demon hides in town. Find it before it kills you all.',
    hue: 295, emblem: 'clocktower', cardBack: 'lattice', motif: 'clockHand', night: true, alignment: true,
    // Clocktower: gold "you" + Cinzel. Its screens paint CLOCKTOWER.SKY / pool / wood instead of table / pool / raised.
    lamp: {
      accent: '#C3AEFF',       // on table 7.13 · night 9.55 · hud 8.29 · raised 5.93
      table: '#2F2942',       // Chalk 12.15 · Smoke 6.00 · accent 7.13 · you 8.85 · evil 5.11 · good 6.93 · Chalk .75 7.52
      raised: '#3C3552',      // Chalk 10.11 · Smoke 4.99 · accent 5.93 · you 7.36 · evil 4.25 · good 5.76 · Chalk .75 6.46
      pool: '#3A3350',        // Chalk 10.42 · Smoke 5.15 · accent 6.11 · you 7.58 · evil 4.38 · good 5.94 · Chalk .75 6.65
      night: '#151120',       // Chalk 16.27 · Smoke 8.04 · accent 9.55 · you 11.84 · evil 6.84 · good 9.28 · Chalk .75 9.41
      nightRaised: '#201C2E', // Chalk 14.55 · Smoke 7.19 · accent 8.54 · you 10.59 · evil 6.11 · good 8.29 · Chalk .75 8.68
      nightPool: '#221C33',   // Chalk 14.38 · Smoke 7.10 · accent 8.44 · you 10.47 · evil 6.04 · good 8.20 · Chalk .75 8.61
      hud: '#231E33',         // Chalk 14.12 · Smoke 6.98 · accent 8.29 · you 10.28 · evil 5.94 · good 8.05 · Chalk .75 8.52
      deep: '#52407D',        // card-back ground. Chalk 7.72 · foil 6.38
      foil: '#E0D6FF',        // card-back second ink (non-text on deep, 6.38)
      wood: '#52407D',        // = deep: token / chip lower edge
      ...YOU_GOLD,              // you #EACC7A (on table 8.85; Clocktower screens paint the CV3 sky, see tokens.ts CLOCKTOWER)
      display: 'cinzel',
    } },
  { id: 'fakeArtist', name: 'A Fake Artist Goes to New York', shortName: 'Fake Artist', players: '4–10', shelf: 'main',
    blurb: 'Draw one picture together. One of you doesn’t know what it is.',
    hue: 255, emblem: 'brush', cardBack: 'dots', motif: 'brokenStroke',
    lamp: {
      accent: '#88C1FF',       // on table 7.20 · night 9.80 · hud 8.50 · raised 5.96
      table: '#1E2F44',       // Chalk 11.93 · Smoke 5.89 · accent 7.20 · you 9.83 · evil 5.01 · good 6.80 · Chalk .75 7.42
      raised: '#283C54',      // Chalk 9.88 · Smoke 4.88 · accent 5.96 · you 8.15 · evil 4.15 · good 5.64 · Chalk .75 6.34
      pool: '#273A53',        // Chalk 10.15 · Smoke 5.01 · accent 6.12 · you 8.37 · evil 4.26 · good 5.79 · Chalk .75 6.46
      night: '#0A1421',       // Chalk 16.24 · Smoke 8.02 · accent 9.80 · you 13.39 · evil 6.83 · good 9.26 · Chalk .75 9.41
      nightRaised: '#142030', // Chalk 14.41 · Smoke 7.12 · accent 8.69 · you 11.88 · evil 6.06 · good 8.22 · Chalk .75 8.61
      nightPool: '#112135',   // Chalk 14.26 · Smoke 7.04 · accent 8.60 · you 11.75 · evil 5.99 · good 8.13 · Chalk .75 8.50
      hud: '#142234',         // Chalk 14.09 · Smoke 6.96 · accent 8.50 · you 11.62 · evil 5.92 · good 8.03 · Chalk .75 8.42
      deep: '#234E82',        // card-back ground. Chalk 7.42 · foil 6.23
      foil: '#BCE2FF',        // card-back second ink (non-text on deep, 6.23)
      wood: '#234E82',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.83 · pool 8.37
      display: 'bodoni',
    } },
  { id: 'whatOnEarth', name: 'What On Earth Are You Talking About?', shortName: 'What On Earth', players: '4–8+', shelf: 'main',
    blurb: 'Explain Earth things to aliens using only the letters you’re dealt.',
    hue: 335, emblem: 'saucer', cardBack: 'rays', motif: 'saucer', teams: ['green', 'blue'],
    lamp: {
      accent: '#EEA0DC',       // on table 7.08 · night 9.50 · hud 8.28 · raised 5.92
      table: '#3C2537',       // Chalk 12.19 · Smoke 6.02 · accent 7.08 · you 10.05 · evil 5.12 · good 6.95 · Chalk .75 7.52
      raised: '#4B3045',      // Chalk 10.19 · Smoke 5.04 · accent 5.92 · you 8.41 · evil 4.28 · good 5.81 · Chalk .75 6.51
      pool: '#492F44',        // Chalk 10.39 · Smoke 5.13 · accent 6.03 · you 8.57 · evil 4.37 · good 5.93 · Chalk .75 6.62
      night: '#1C0E19',       // Chalk 16.36 · Smoke 8.08 · accent 9.50 · you 13.49 · evil 6.88 · good 9.33 · Chalk .75 9.48
      nightRaised: '#2A1926', // Chalk 14.56 · Smoke 7.19 · accent 8.45 · you 12.01 · evil 6.12 · good 8.30 · Chalk .75 8.67
      nightPool: '#2D1829',   // Chalk 14.46 · Smoke 7.14 · accent 8.39 · you 11.92 · evil 6.08 · good 8.25 · Chalk .75 8.64
      hud: '#2D1A29',         // Chalk 14.27 · Smoke 7.05 · accent 8.28 · you 11.77 · evil 6.00 · good 8.14 · Chalk .75 8.53
      deep: '#6D3562',        // card-back ground. Chalk 7.89 · foil 6.49
      foil: '#FDCDF0',        // card-back second ink (non-text on deep, 6.49)
      wood: '#6D3562',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 10.05 · pool 8.57
      display: 'bodoni',
    } },
  // Spyfall and Two Rooms: on More games only since Harmonies and 7 Wonders Duel moved onto the stack (2026-10-17)
  { id: 'spyfall', name: 'Spyfall', shortName: 'Spyfall', players: '3–10', shelf: 'more', moreOnly: true,
    blurb: 'Everyone knows where you are, except the Mole.',
    hue: 150, emblem: 'pin', cardBack: 'pinstripe', motif: 'redaction',
    lamp: {
      accent: '#83D494',       // on table 7.55 · night 10.29 · hud 8.88 · raised 6.21
      table: '#1C3422',       // Chalk 11.79 · Smoke 5.82 · accent 7.55 · you 9.72 · evil 4.95 · good 6.72 · Chalk .75 7.33
      raised: '#27422C',      // Chalk 9.69 · Smoke 4.79 · accent 6.21 · you 7.99 · evil 4.07 · good 5.53 · Chalk .75 6.22
      pool: '#25412B',        // Chalk 9.86 · Smoke 4.87 · accent 6.32 · you 8.13 · evil 4.14 · good 5.62 · Chalk .75 6.33
      night: '#09180C',       // Chalk 16.06 · Smoke 7.93 · accent 10.29 · you 13.24 · evil 6.75 · good 9.16 · Chalk .75 9.31
      nightRaised: '#132416', // Chalk 14.27 · Smoke 7.05 · accent 9.14 · you 11.76 · evil 6.00 · good 8.14 · Chalk .75 8.55
      nightPool: '#0F2615',   // Chalk 14.09 · Smoke 6.96 · accent 9.03 · you 11.61 · evil 5.92 · good 8.03 · Chalk .75 8.48
      hud: '#132717',         // Chalk 13.85 · Smoke 6.84 · accent 8.88 · you 11.42 · evil 5.82 · good 7.90 · Chalk .75 8.37
      deep: '#195C2E',        // card-back ground. Chalk 7.06 · foil 6.13
      foil: '#BEECC6',        // card-back second ink (non-text on deep, 6.13)
      wood: '#195C2E',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.72 · pool 8.13
      display: 'bodoni',
    } },
  { id: 'twoRooms', name: 'Two Rooms and a Boom', shortName: 'Two Rooms', players: '6+', shelf: 'more', moreOnly: true,
    blurb: 'Two rooms, one President, one Bomber. Swap hostages and hope.',
    hue: 60, emblem: 'doors', cardBack: 'chevron', motif: 'door', teams: ['red', 'blue', 'grey'],
    lamp: {
      accent: '#F6AB6B',       // on table 7.21 · night 9.68 · hud 8.38 · raised 5.97
      table: '#3E2815',       // Chalk 12.13 · Smoke 5.99 · accent 7.21 · you 10.00 · evil 5.10 · good 6.92 · Chalk .75 7.51
      raised: '#4E341F',      // Chalk 10.04 · Smoke 4.96 · accent 5.97 · you 8.28 · evil 4.22 · good 5.73 · Chalk .75 6.43
      pool: '#4C331D',        // Chalk 10.25 · Smoke 5.06 · accent 6.09 · you 8.45 · evil 4.31 · good 5.84 · Chalk .75 6.54
      night: '#1E1006',       // Chalk 16.28 · Smoke 8.04 · accent 9.68 · you 13.42 · evil 6.84 · good 9.28 · Chalk .75 9.42
      nightRaised: '#2B1B0D', // Chalk 14.56 · Smoke 7.19 · accent 8.66 · you 12.01 · evil 6.12 · good 8.31 · Chalk .75 8.70
      nightPool: '#301B08',   // Chalk 14.33 · Smoke 7.08 · accent 8.52 · you 11.82 · evil 6.02 · good 8.17 · Chalk .75 8.57
      hud: '#301D0D',         // Chalk 14.10 · Smoke 6.96 · accent 8.38 · you 11.62 · evil 5.93 · good 8.04 · Chalk .75 8.44
      deep: '#733D00',        // card-back ground. Chalk 7.69 · foil 6.38
      foil: '#FFD4B0',        // card-back second ink (non-text on deep, 6.38)
      wood: '#733D00',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 10.00 · pool 8.45
      display: 'bodoni',
    } },
  { id: 'prey', name: 'Prey', shortName: 'Prey', players: '5–15', shelf: 'more', moreOnly: true,
    blurb: 'Clocktower on a lunar base. Spend neuromods to get stronger.',
    hue: 190, emblem: 'neuromod', cardBack: 'grid', motif: 'neuromodHex', night: true, alignment: true,
    // Prey is a Clocktower script but keeps this plain A lamp: flat table, Highlighter you, Bodoni, no sky.
    lamp: {
      accent: '#47D6CF',       // on table 7.50 · night 10.29 · hud 8.82 · raised 6.18
      table: '#0B3533',       // Chalk 11.73 · Smoke 5.79 · accent 7.50 · you 9.67 · evil 4.93 · good 6.69 · Chalk .75 7.26
      raised: '#144340',      // Chalk 9.67 · Smoke 4.77 · accent 6.18 · you 7.97 · evil 4.06 · good 5.51 · Chalk .75 6.21
      pool: '#12413F',        // Chalk 9.94 · Smoke 4.91 · accent 6.36 · you 8.20 · evil 4.18 · good 5.67 · Chalk .75 6.34
      night: '#021817',       // Chalk 16.09 · Smoke 7.95 · accent 10.29 · you 13.26 · evil 6.76 · good 9.17 · Chalk .75 9.33
      nightRaised: '#072523', // Chalk 14.20 · Smoke 7.01 · accent 9.08 · you 11.71 · evil 5.97 · good 8.10 · Chalk .75 8.47
      nightPool: '#002725',   // Chalk 13.99 · Smoke 6.91 · accent 8.95 · you 11.54 · evil 5.88 · good 7.98 · Chalk .75 8.38
      hud: '#042826',         // Chalk 13.79 · Smoke 6.81 · accent 8.82 · you 11.37 · evil 5.80 · good 7.86 · Chalk .75 8.28
      deep: '#005D59',        // card-back ground. Chalk 6.80 · foil 5.93
      foil: '#A8EEE8',        // card-back second ink (non-text on deep, 5.93)
      wood: '#005D59',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.67 · pool 8.20
      display: 'bodoni',
    } },
  // Harmonies (final_A/harmonies/HANDOFF_HARMONIES.md §2): a moss lamp, hue 118, between Two Rooms (60) and Spyfall (151).
  // The board game: the phone is your board. Fourth on Home's stack since 2026-10-17 (it was beside the stack).
  { id: 'harmonies', name: 'Harmonies', shortName: 'Harmonies', players: '1–6', shelf: 'main',
    blurb: 'Build a landscape, one token at a time, and give its animals a home.',
    hue: 118, emblem: 'harmonies', cardBack: 'meadow',
    lamp: {
      accent: '#B7C86B',       // on table 7.37 · night 10.03 · hud 8.71 · raised 6.12
      table: '#2C3116',       // Chalk 11.83 · Smoke 5.84 · accent 7.37 · you 9.75 · evil 4.97 · good 6.75 · Chalk .75 7.35
      raised: '#383E1F',      // Chalk 9.82 · Smoke 4.85 · accent 6.12 · you 8.10 · evil 4.13 · good 5.60 · Chalk .75 6.30
      pool: '#373D1E',        // Chalk 9.97 · Smoke 4.92 · accent 6.21 · you 8.22 · evil 4.19 · good 5.68 · Chalk .75 6.39
      night: '#131606',       // Chalk 16.09 · Smoke 7.95 · accent 10.03 · you 13.27 · evil 6.76 · good 9.18 · Chalk .75 9.39
      nightRaised: '#1E220E', // Chalk 14.28 · Smoke 7.06 · accent 8.90 · you 11.78 · evil 6.00 · good 8.14 · Chalk .75 8.54
      nightPool: '#1F2308',   // Chalk 14.15 · Smoke 6.99 · accent 8.82 · you 11.67 · evil 5.95 · good 8.07 · Chalk .75 8.51
      hud: '#20240D',         // Chalk 13.97 · Smoke 6.90 · accent 8.71 · you 11.52 · evil 5.87 · good 7.96 · Chalk .75 8.41
      deep: '#495400',        // card-back ground. Chalk 7.22 · foil 6.19
      foil: '#D9E5B1',        // card-back second ink (non-text on deep, 6.19)
      wood: '#495400',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.75 · pool 8.22
      display: 'bodoni',
    } },
  // Off Home's table row since 7 Wonders Duel took its place (Home keeps 5 main boxes and 2 beside them); on More games
  { id: 'skull', name: 'Skull', shortName: 'Skull', players: '2–6', shelf: 'more', moreOnly: true,
    blurb: 'Roses or a skull, face down. Bid on how many you can flip.',
    hue: 15, emblem: 'skull', cardBack: 'rings', motif: 'coaster',
    lamp: {
      accent: '#FF9DA5',       // on table 7.02 · night 9.41 · hud 8.23 · raised 5.89
      table: '#422426',       // Chalk 12.19 · Smoke 6.02 · accent 7.02 · you 10.05 · evil 5.12 · good 6.95 · Chalk .75 7.53
      raised: '#512F32',      // Chalk 10.22 · Smoke 5.05 · accent 5.89 · you 8.43 · evil 4.30 · good 5.83 · Chalk .75 6.52
      pool: '#502E31',        // Chalk 10.38 · Smoke 5.13 · accent 5.98 · you 8.55 · evil 4.36 · good 5.92 · Chalk .75 6.62
      night: '#1F0E0F',       // Chalk 16.34 · Smoke 8.07 · accent 9.41 · you 13.47 · evil 6.87 · good 9.32 · Chalk .75 9.47
      nightRaised: '#2E181A', // Chalk 14.61 · Smoke 7.22 · accent 8.42 · you 12.04 · evil 6.14 · good 8.33 · Chalk .75 8.70
      nightPool: '#331719',   // Chalk 14.43 · Smoke 7.13 · accent 8.31 · you 11.90 · evil 6.06 · good 8.23 · Chalk .75 8.61
      hud: '#32191B',         // Chalk 14.28 · Smoke 7.05 · accent 8.23 · you 11.77 · evil 6.00 · good 8.14 · Chalk .75 8.53
      deep: '#7A323B',        // card-back ground. Chalk 7.85 · foil 6.30
      foil: '#FFCCCF',        // card-back second ink (non-text on deep, 6.30)
      wood: '#7A323B',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 10.05 · pool 8.55
      display: 'bodoni',
    } },
  // 7 Wonders Duel (final_A/sevenwonders/HANDOFF_SEVENWONDERS.md §2, round 2): this entry only themes the shared
  // screens (the Home box, Create room). The game itself has its own look, "Horizon" (components/duel/skin.ts), and
  // ignores the lamp. Hue 222 ("lapis") keeps 25° from every game on main; Root (designed, not on main) asked for
  // 230: see the handoff's §11, Q1. The box lid is a sun rising behind a skyline (cardBacks 'horizon').
  // Fifth on Home's stack since 2026-10-17 (it was beside the stack).
  { id: 'duel', name: '7 Wonders Duel', shortName: '7 Wonders Duel', players: '2', shelf: 'main',
    blurb: 'Two rival cities, three Ages, one structure of cards between you.',
    hue: 222, emblem: 'duel', cardBack: 'horizon',
    lamp: {
      accent: '#54CFF5',       // on table 7.43 · night 10.16 · hud 8.76 · raised 6.18
      table: '#0F333E',       // Chalk 11.79 · Smoke 5.82 · accent 7.43 · you 9.72 · evil 4.95 · good 6.72 · Chalk .75 7.32
      raised: '#18404D',      // Chalk 9.81 · Smoke 4.84 · accent 6.18 · you 8.09 · evil 4.12 · good 5.59 · Chalk .75 6.28
      pool: '#163F4C',        // Chalk 9.96 · Smoke 4.92 · accent 6.28 · you 8.22 · evil 4.19 · good 5.68 · Chalk .75 6.38
      night: '#03171D',       // Chalk 16.11 · Smoke 7.96 · accent 10.16 · you 13.28 · evil 6.77 · good 9.18 · Chalk .75 9.35
      nightRaised: '#09232B', // Chalk 14.32 · Smoke 7.07 · accent 9.03 · you 11.81 · evil 6.02 · good 8.17 · Chalk .75 8.55
      nightPool: '#002530',   // Chalk 14.10 · Smoke 6.96 · accent 8.89 · you 11.62 · evil 5.93 · good 8.04 · Chalk .75 8.39
      hud: '#06262F',         // Chalk 13.90 · Smoke 6.87 · accent 8.76 · you 11.46 · evil 5.84 · good 7.93 · Chalk .75 8.31
      deep: '#00566B',        // card-back ground. Chalk 7.25 · foil 6.23
      foil: '#ACE9FF',        // card-back second ink (non-text on deep, 6.23)
      wood: '#00566B',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.72 · pool 8.22
      display: 'bodoni',
    } },
  // ── Coming soon: placeholder boxes beside Home's stack (comingSoon), until each game is built ──
  // Lamps are the tokens.ts formulas at the hue (nightRaised is oklch(.24 .035 h)); the emblem and card back are
  // stand-ins until design supplies the game's own.
  // Wingspan Pocket: hue 85 ("wheat"), 25° from Two Rooms (60) and 33° from Harmonies (118). On More games only since
  // 2026-10-28 (Middle-earth took its place beside the stack).
  { id: 'wingspan', name: 'Wingspan Pocket', shortName: 'Wingspan', players: '2–5', shelf: 'more', moreOnly: true,
    blurb: 'Catch Pokémon, lay eggs and build an engine before the sixth Pokémon joins your Party.',
    hue: 85, emblem: 'wingspan', cardBack: 'flock',
    lamp: {
      accent: '#E1B75C',       // on table 7.24 · night 9.77 · hud 8.50 · raised 6.05
      table: '#382C11',       // Chalk 11.99
      raised: '#46381A',
      pool: '#453719',
      night: '#1A1304',
      nightRaised: '#271E0A',
      nightPool: '#2A1E04',
      hud: '#2A2009',
      deep: '#624800',        // card-back ground. Chalk 7.53 · foil 6.34
      foil: '#F3DBA9',        // card-back second ink (non-text on deep, 6.34)
      wood: '#624800',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,
      display: 'bodoni',
    } },
  // The Lord of the Rings: Duel for Middle-earth (final_A/lotr/spec, A2): this entry only themes the shared screens
  // (the Home box, Create room). The game has its own world, "Nightfall ridge" (components/lotr/), and
  // ignores the lamp. Hue 355 as design gave it, the lamp formulas exactly; the emblem and the card back are design's
  // own drawings (marks.ts), not a printed pattern. Beside Home's stack since 2026-10-28, in Wingspan's place.
  { id: 'lotr', name: 'The Lord of the Rings: Duel for Middle-earth', shortName: 'Middle-earth', players: '2', shelf: 'more',
    blurb: 'Destroy the Ring or seize it, rally the Races, or conquer Middle-earth.',
    hue: 355, emblem: 'lotr', cardBack: 'nightfall',
    lamp: {
      accent: '#FB9DC2',       // oklch(.80 .12 355)
      table: '#40242F',       // oklch(.30 .045 355)
      raised: '#4F2F3C',      // oklch(.35 .05 355)
      pool: '#4E2E3A',        // oklch(.345 .05 355)
      night: '#1E0E14',       // oklch(.19 .03 355)
      nightRaised: '#2C1820', // oklch(.24 .035 355)
      nightPool: '#311721',   // oklch(.245 .045 355)
      hud: '#311923',         // oklch(.25 .04 355)
      deep: '#763350',        // oklch(.42 .10 355)
      foil: '#FFCBE0',        // oklch(.90 .07 355)
      wood: '#763350',        // = deep
      ...YOU_HIGHLIGHTER,
      display: 'bodoni',
    } },
  // The DC Comics Deck-Building Game (final_A/dc/HANDOFF_DC.md §8): this entry only themes the shared screens (the
  // Home box, Create room). The game has its own look, "Newsstand" (components/dc/), and ignores the lamp. Hue 40
  // ("ember"), 25° from Skull (15) and 20° from Two Rooms (60), both on More games only (§11 Q1). The lamp is the Duel
  // lamp's colours moved to hue 40 at the same chroma and luminance. Beside Home's stack.
  { id: 'dc', name: 'DC Comics Deck-Building Game', shortName: 'DC Deck-Building', players: '2–5', shelf: 'more',
    blurb: 'Play your hand, power up, and buy better heroes. Beat the Super-Villains.',
    hue: 40, emblem: 'dc', cardBack: 'newsstand',
    lamp: {
      accent: '#FFAD91',       // on table 7.42 · night 10.18 · hud 8.74 · raised 6.22
      table: '#44281E',       // Chalk 11.75 · Smoke 5.81 · accent 7.42 · you 9.69 · evil 4.94 · good 6.70 · Chalk .75 7.31
      raised: '#533328',      // Chalk 9.84 · Smoke 4.86 · accent 6.22 · you 8.12 · evil 4.14 · good 5.61 · Chalk .75 6.33
      pool: '#523227',        // Chalk 9.99 · Smoke 4.94 · accent 6.31 · you 8.24 · evil 4.20 · good 5.70 · Chalk .75 6.43
      night: '#21100B',       // Chalk 16.11 · Smoke 7.96 · accent 10.18 · you 13.29 · evil 6.77 · good 9.19 · Chalk .75 9.35
      nightRaised: '#2F1B13', // Chalk 14.32 · Smoke 7.07 · accent 9.04 · you 11.81 · evil 6.02 · good 8.17 · Chalk .75 8.58
      nightPool: '#351A11',   // Chalk 14.10 · Smoke 6.96 · accent 8.90 · you 11.62 · evil 5.93 · good 8.04 · Chalk .75 8.49
      hud: '#341D14',         // Chalk 13.84 · Smoke 6.84 · accent 8.74 · you 11.41 · evil 5.82 · good 7.89 · Chalk .75 8.31
      deep: '#75412F',        // card-back ground. Chalk 7.22 · foil 6.22
      foil: '#FED8CA',        // card-back second ink (non-text on deep, 6.22)
      wood: '#75412F',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.69 · pool 8.24
      display: 'bodoni',
    } },

  // Tend (IV Studio's flip-and-write, docs/games/tend.md): hue 170 ("sprout"), 20° from Neuromod (190) and Spyfall (150).
  // On More games only. This entry themes the shared screens (the Home box, Create room); the game has its own
  // look, a farm ledger (components/tend/), and the lamp is the Lord of the Rings formulas at hue 170.
  { id: 'tend', name: 'Tend', shortName: 'Tend', players: '1–6', shelf: 'more', moreOnly: true,
    blurb: 'Everyone farms their own sheet: till, plant, trade and fish across twelve rounds.',
    hue: 170, emblem: 'tend', cardBack: 'furrow',
    lamp: {
      accent: '#61D7B2',       // oklch(.80 .12 170)
      table: '#12352A',        // oklch(.30 .045 170)
      raised: '#1C4336',       // oklch(.35 .05 170)
      pool: '#1A4235',         // oklch(.345 .05 170)
      night: '#041812',        // oklch(.19 .03 170)
      nightRaised: '#0B251D',  // oklch(.24 .035 170)
      nightPool: '#03271D',    // oklch(.245 .045 170)
      hud: '#09281F',          // oklch(.25 .04 170)
      deep: '#035B46',         // oklch(.42 .10 170)
      foil: '#B0EED7',         // oklch(.90 .07 170)
      wood: '#035B46',         // = deep
      ...YOU_HIGHLIGHTER,
      display: 'bodoni',
    } },

  // Heat: Pedal to the Metal (docs/games/heat.md): hue 28 ("brake red"), 12° from DC (40) and 18° from Skull (10).
  // Hidden while it is being built (engine and bots are in, the screens are placeholders): no Home box, not on All
  // games. The emblem and card back are stand-ins until its own are drawn.
  { id: 'heat', name: 'Heat: Pedal to the Metal', shortName: 'Heat', players: '1–6', shelf: 'more', moreOnly: true,
    blurb: 'Race your own deck of cards: push the engine through the corners without spinning out.',
    hue: 28, emblem: 'heat', cardBack: 'chevron',
    lamp: {
      accent: '#FF9F92',       // oklch(.80 .12 28)
      table: '#422521',        // oklch(.30 .045 28)
      raised: '#52302C',       // oklch(.35 .05 28)
      pool: '#502F2B',         // oklch(.345 .05 28)
      night: '#200E0C',        // oklch(.19 .03 28)
      nightRaised: '#2E1916',  // oklch(.24 .035 28)
      nightPool: '#331714',    // oklch(.245 .045 28)
      hud: '#321A17',          // oklch(.25 .04 28)
      deep: '#7A342D',         // oklch(.42 .10 28)
      foil: '#FFCDC4',         // oklch(.90 .07 28)
      wood: '#7A342D',         // = deep
      ...YOU_HIGHLIGHTER,
      display: 'bodoni',
    } },

  // Last Light (docs/games/last-light.md): a co-op roguelike run on the War of Light cards. hue 315
  // ("lantern violet"), 20° from What On Earth (335) and Clocktower (295). A prototype on More games; the card back
  // is a stand-in ('nightfall') until its own is drawn.
  { id: 'lastLight', name: 'Last Light', shortName: 'Last Light', players: '1–4', shelf: 'more', moreOnly: true, prototype: true,
    blurb: 'Together, break the Bonds of the villains coming for the last lantern before their clocks run out.',
    hue: 315, emblem: 'lastLight', cardBack: 'nightfall',
    lamp: {
      accent: '#DBA6F3',       // oklch(.80 .12 315)
      table: '#36273D',        // oklch(.30 .045 315)
      raised: '#44324D',       // oklch(.35 .05 315)
      pool: '#43314B',         // oklch(.345 .05 315)
      night: '#19101D',        // oklch(.19 .03 315)
      nightRaised: '#261A2B',  // oklch(.24 .035 315)
      nightPool: '#28192F',    // oklch(.245 .045 315)
      hud: '#291C2F',          // oklch(.25 .04 315)
      deep: '#613A72',         // oklch(.42 .10 315)
      foil: '#F0D1FF',         // oklch(.90 .07 315)
      wood: '#613A72',         // = deep
      ...YOU_HIGHLIGHTER,
      display: 'bodoni',
    } },

  // Crucible (docs/games/crucible.md): a drafting engine-builder in a night apothecary. hue 275 ("indigo glass"), 20°
  // from Fake Artist (255) and Clocktower (295). A prototype on More games.
  { id: 'crucible', name: 'Crucible', shortName: 'Crucible', players: '2–5', shelf: 'more', moreOnly: true, prototype: true,
    blurb: 'Draft a workshop of recipes and apparatus, brew four essences, and fill the orders before your rivals do.',
    hue: 275, emblem: 'crucible', cardBack: 'phial',
    lamp: {
      accent: '#A7B7FF',       // oklch(.80 .12 275)
      table: '#272C44',        // oklch(.30 .045 275)
      raised: '#333855',       // oklch(.35 .05 275)
      pool: '#323753',         // oklch(.345 .05 275)
      night: '#101321',        // oklch(.19 .03 275)
      nightRaised: '#1A1E30',  // oklch(.24 .035 275)
      nightPool: '#1A1E36',    // oklch(.245 .045 275)
      hud: '#1C2035',          // oklch(.25 .04 275)
      deep: '#3E4783',         // oklch(.42 .10 275)
      foil: '#D0DBFF',         // oklch(.90 .07 275)
      wood: '#3E4783',         // = deep
      ...YOU_HIGHLIGHTER,
      display: 'bodoni',
    } },

  // Lantern Ages (docs/games/wol-ages.md): War of Light drafted from a pyramid, a mode of the DC game (it opens a DC
  // room with { wol, draft, wlAges }). hue 105 ("lantern olive"), 13° from Harmonies (118) and 20° from Wingspan (85).
  // A prototype on More games; the card back is DC's.
  { id: 'wolAges', name: 'Lantern Ages', shortName: 'Lantern Ages', players: '2–5', shelf: 'more', moreOnly: true, prototype: true,
    blurb: 'War of Light drafted from a pyramid: see what’s coming, take it first, or burn it.',
    hue: 105, emblem: 'dc', cardBack: 'newsstand',
    lamp: {
      accent: '#C9C261',       // oklch(.80 .12 105)
      table: '#312F12',        // oklch(.30 .045 105)
      raised: '#3E3C1B',       // oklch(.35 .05 105)
      pool: '#3D3B1A',         // oklch(.345 .05 105)
      night: '#161405',        // oklch(.19 .03 105)
      nightRaised: '#22200B',  // oklch(.24 .035 105)
      nightPool: '#242105',    // oklch(.245 .045 105)
      hud: '#24230A',          // oklch(.25 .04 105)
      deep: '#564F00',         // oklch(.42 .10 105)
      foil: '#E4E1AC',         // oklch(.90 .07 105)
      wood: '#564F00',         // = deep
      ...YOU_HIGHLIGHTER,
      display: 'bodoni',
    } },

]

export function getGame(id: string): GameFlavor | undefined {
  return GAMES.find(g => g.id === id)
}

// Prey is a Clocktower script, not its own screen tree: its flavour is picked whenever
// gameState.script === 'prey'. It keeps its own plain lamp (not CV3).
export function flavorForBotc(script: string | undefined): GameFlavor {
  return getGame(script === 'prey' ? 'prey' : 'botc')!
}

// ── Planned games (NOT YET IMPLEMENTED) ─────────────────────────────────────
// Lamps are the darkened values from the HV3 round (hv3-geometry.md §7): table/raised/deep/accent/foil/night/hud
// as measured there; pool = table + (L .045, C .005) at the table's hue; nightPool = oklch(.245 .045 h).
// ids, blurbs and player counts are placeholders. Home lists a planned game in More games ONLY once it is
// implemented (flip `implemented` and move it into GAMES with real emblem / card-back ids); until then
// Home renders exactly the 7 games above (F-H-S01). F-H-S02 shows the 12-game layout for when they land.
export type PlannedEmblemId = 'moon' | 'speech' | 'wink' | 'mask' | 'question'
export type PlannedCardBackId = 'hRules' | 'hatch' | 'dotGrid' | 'vRules' | 'fineRings'
// hRules: horizontal rules 6 px · hatch: 45° hatch 8 px · dotGrid: dots 8 px · vRules: vertical rules 6 px ·
// fineRings: concentric rings 6 px — each accent at 50 % on deep.
export interface PlannedGame extends Omit<GameFlavor, 'emblem' | 'cardBack' | 'motif' | 'shelf'> {
  shelf: 'more'
  implemented: false
  emblem: PlannedEmblemId
  emblemPath: string           // 24-grid stroke path (1.75, round), until icons.tsx gains these
  cardBack: PlannedCardBackId
}

export const EXTRA_GAMES: PlannedGame[] = [
  { id: 'werewolf', name: 'Werewolf', shortName: 'Werewolf', players: '6–18', shelf: 'more', implemented: false,
    blurb: 'The village sleeps. The wolves don’t.', // placeholder copy
    hue: 247.4, emblem: 'moon', emblemPath: 'M16.5 17.8A7.8 7.8 0 0 1 9.2 4.1a8 8 0 1 0 10.6 10.6 7.7 7.7 0 0 1-3.3 3.1z', cardBack: 'hRules', night: true, alignment: true,
    lamp: {
      accent: '#85C4FF',       // on table 7.31 · night 9.95 · hud 8.63 · raised 6.04
      table: '#252F3C',       // Chalk 11.89 · Smoke 5.87 · accent 7.31 · you 9.80 · evil 5.00 · good 6.78 · Chalk .75 7.42
      raised: '#303C4C',      // Chalk 9.82 · Smoke 4.85 · accent 6.04 · you 8.10 · evil 4.13 · good 5.60 · Chalk .75 6.32
      pool: '#2E3B4B',        // Chalk 10.00 · Smoke 4.94 · accent 6.15 · you 8.24 · evil 4.20 · good 5.70 · Chalk .75 6.43
      night: '#081521',       // Chalk 16.17 · Smoke 7.99 · accent 9.95 · you 13.33 · evil 6.80 · good 9.22 · Chalk .75 9.35
      nightRaised: '#13212D', // Chalk 14.36 · Smoke 7.09 · accent 8.84 · you 11.84 · evil 6.04 · good 8.19 · Chalk .75 8.57
      nightPool: '#0D2235',   // Chalk 14.21 · Smoke 7.02 · accent 8.74 · you 11.71 · evil 5.97 · good 8.10 · Chalk .75 8.47
      hud: '#112334',         // Chalk 14.03 · Smoke 6.93 · accent 8.63 · you 11.57 · evil 5.90 · good 8.00 · Chalk .75 8.43
      deep: '#135080',        // card-back ground. Chalk 7.41 · foil 6.30
      foil: '#C4E2FE',        // card-back second ink (non-text on deep, 6.30)
      wood: '#135080',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.80 · pool 8.24
      display: 'bodoni',
    } },
  { id: 'charades', name: 'Charades', shortName: 'Charades', players: '4+', shelf: 'more', implemented: false,
    blurb: 'Act it out. No words, no pointing at things.', // placeholder copy
    hue: 93.1, emblem: 'speech', emblemPath: 'M4 5.5h16v10H11l-4.5 3.5v-3.5H4z', cardBack: 'hatch',
    lamp: {
      accent: '#D8BC5C',       // on table 7.21 · night 9.94 · hud 8.59 · raised 5.95
      table: '#352E1F',       // Chalk 11.80 · Smoke 5.83 · accent 7.21 · you 9.73 · evil 4.96 · good 6.73 · Chalk .75 7.40
      raised: '#433B28',      // Chalk 9.73 · Smoke 4.80 · accent 5.95 · you 8.02 · evil 4.09 · good 5.55 · Chalk .75 6.29
      pool: '#423927',        // Chalk 9.98 · Smoke 4.93 · accent 6.10 · you 8.23 · evil 4.20 · good 5.69 · Chalk .75 6.41
      night: '#181304',       // Chalk 16.25 · Smoke 8.03 · accent 9.94 · you 13.40 · evil 6.83 · good 9.27 · Chalk .75 9.43
      nightRaised: '#241F0E', // Chalk 14.43 · Smoke 7.13 · accent 8.82 · you 11.90 · evil 6.06 · good 8.23 · Chalk .75 8.65
      nightPool: '#282004',   // Chalk 14.19 · Smoke 7.01 · accent 8.68 · you 11.70 · evil 5.97 · good 8.09 · Chalk .75 8.51
      hud: '#282109',         // Chalk 14.05 · Smoke 6.94 · accent 8.59 · you 11.58 · evil 5.91 · good 8.01 · Chalk .75 8.43
      deep: '#5D4B00',        // card-back ground. Chalk 7.46 · foil 6.33
      foil: '#EEDEA9',        // card-back second ink (non-text on deep, 6.33)
      wood: '#5D4B00',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.73 · pool 8.23
      display: 'bodoni',
    } },
  { id: 'winkMurder', name: 'Wink Murder', shortName: 'Wink Murder', players: '6+', shelf: 'more', implemented: false,
    blurb: 'One wink and you’re dead. Spot the murderer first.', // placeholder copy
    hue: 137.0, emblem: 'wink', emblemPath: 'M3 12s3.3-5.5 9-5.5S21 12 21 12s-3.3 5.5-9 5.5S3 12 3 12zM9 12.3c1.8 1.3 4.2 1.3 6 0', cardBack: 'dotGrid',
    lamp: {
      accent: '#99D082',       // on table 7.49 · night 10.23 · hud 8.83 · raised 6.15
      table: '#253225',       // Chalk 11.80 · Smoke 5.83 · accent 7.49 · you 9.73 · evil 4.96 · good 6.73 · Chalk .75 7.34
      raised: '#304030',      // Chalk 9.69 · Smoke 4.79 · accent 6.15 · you 7.99 · evil 4.07 · good 5.53 · Chalk .75 6.25
      pool: '#2E3E2E',        // Chalk 9.99 · Smoke 4.94 · accent 6.34 · you 8.24 · evil 4.20 · good 5.70 · Chalk .75 6.45
      night: '#0D1709',       // Chalk 16.11 · Smoke 7.96 · accent 10.23 · you 13.29 · evil 6.77 · good 9.19 · Chalk .75 9.39
      nightRaised: '#182314', // Chalk 14.29 · Smoke 7.06 · accent 9.07 · you 11.79 · evil 6.01 · good 8.15 · Chalk .75 8.58
      nightPool: '#16250F',   // Chalk 14.11 · Smoke 6.97 · accent 8.96 · you 11.64 · evil 5.93 · good 8.05 · Chalk .75 8.46
      hud: '#182613',         // Chalk 13.90 · Smoke 6.87 · accent 8.83 · you 11.46 · evil 5.84 · good 7.93 · Chalk .75 8.41
      deep: '#31591D',        // card-back ground. Chalk 7.15 · foil 6.20
      foil: '#C9EABC',        // card-back second ink (non-text on deep, 6.20)
      wood: '#31591D',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.73 · pool 8.24
      display: 'bodoni',
    } },
  { id: 'twoTruths', name: 'Two Truths and a Lie', shortName: 'Two Truths', players: '3+', shelf: 'more', implemented: false,
    blurb: 'Three stories about you. One of them isn’t true.', // placeholder copy
    hue: 326.4, emblem: 'mask', emblemPath: 'M5 4.5h14v6.5a7 7 0 0 1-14 0zM8.5 9.5h1.5M14 9.5h1.5M9 14c1.8 1.4 4.2 1.4 6 0', cardBack: 'vRules',
    lamp: {
      accent: '#EAA5EA',       // on table 7.08 · night 9.79 · hud 8.51 · raised 5.84
      table: '#392A39',       // Chalk 11.78 · Smoke 5.82 · accent 7.08 · you 9.71 · evil 4.95 · good 6.72 · Chalk .75 7.31
      raised: '#483648',      // Chalk 9.72 · Smoke 4.80 · accent 5.84 · you 8.01 · evil 4.08 · good 5.54 · Chalk .75 6.29
      pool: '#463446',        // Chalk 10.02 · Smoke 4.95 · accent 6.02 · you 8.26 · evil 4.21 · good 5.71 · Chalk .75 6.43
      night: '#1B0F1B',       // Chalk 16.30 · Smoke 8.05 · accent 9.79 · you 13.44 · evil 6.85 · good 9.29 · Chalk .75 9.44
      nightRaised: '#271A27', // Chalk 14.59 · Smoke 7.21 · accent 8.76 · you 12.03 · evil 6.13 · good 8.32 · Chalk .75 8.67
      nightPool: '#2C182C',   // Chalk 14.46 · Smoke 7.14 · accent 8.69 · you 11.93 · evil 6.08 · good 8.25 · Chalk .75 8.62
      hud: '#2C1B2C',         // Chalk 14.17 · Smoke 7.00 · accent 8.51 · you 11.69 · evil 5.96 · good 8.08 · Chalk .75 8.51
      deep: '#69376A',        // card-back ground. Chalk 7.82 · foil 6.42
      foil: '#F7CEF7',        // card-back second ink (non-text on deep, 6.42)
      wood: '#69376A',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.71 · pool 8.26
      display: 'bodoni',
    } },
  { id: 'botticelli', name: 'Botticelli', shortName: 'Botticelli', players: '3+', shelf: 'more', implemented: false,
    blurb: 'Think of someone famous. Answer only yes or no.', // placeholder copy
    hue: 208.9, emblem: 'question', emblemPath: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.9-1.1 1.6v.5M12 16.9v.01', cardBack: 'fineRings',
    lamp: {
      accent: '#46D3E7',       // on table 7.55 · night 10.28 · hud 8.82 · raised 6.28
      table: '#263033',       // Chalk 11.87 · Smoke 5.86 · accent 7.55 · you 9.78 · evil 4.99 · good 6.77 · Chalk .75 7.40
      raised: '#2F3D42',      // Chalk 9.87 · Smoke 4.88 · accent 6.28 · you 8.14 · evil 4.15 · good 5.63 · Chalk .75 6.34
      pool: '#2E3C40',        // Chalk 10.03 · Smoke 4.96 · accent 6.39 · you 8.27 · evil 4.22 · good 5.72 · Chalk .75 6.44
      night: '#02171B',       // Chalk 16.15 · Smoke 7.98 · accent 10.28 · you 13.32 · evil 6.79 · good 9.21 · Chalk .75 9.37
      nightRaised: '#0C2327', // Chalk 14.34 · Smoke 7.08 · accent 9.13 · you 11.82 · evil 6.03 · good 8.18 · Chalk .75 8.58
      nightPool: '#00262B',   // Chalk 14.05 · Smoke 6.94 · accent 8.94 · you 11.58 · evil 5.90 · good 8.01 · Chalk .75 8.42
      hud: '#03272C',         // Chalk 13.85 · Smoke 6.84 · accent 8.82 · you 11.42 · evil 5.82 · good 7.90 · Chalk .75 8.32
      deep: '#015862',        // card-back ground. Chalk 7.16 · foil 6.21
      foil: '#A7ECF7',        // card-back second ink (non-text on deep, 6.21)
      wood: '#015862',        // = deep: token / chip lower edge
      ...YOU_HIGHLIGHTER,       // you #F6DC2E on table 9.78 · pool 8.27
      display: 'bodoni',
    } },
]

/** Home's More games shelf: tier-3 games, then any planned game that has shipped. */
export function moreGames(): Array<GameFlavor | PlannedGame> {
  return [...GAMES.filter(g => g.shelf === 'more'), ...EXTRA_GAMES.filter(g => g.implemented)]
}
