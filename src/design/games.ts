import type { Lamp } from './tokens'

export type EmblemId = 'clocktower' | 'neuromod' | 'brush' | 'saucer' | 'pin' | 'doors' | 'skull'
export type CardBackId = 'lattice' | 'grid' | 'dots' | 'rays' | 'pinstripe' | 'chevron' | 'rings'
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
  shelf: 'main' | 'more'       // Home: thick spine vs More games
}

export const GAMES: GameFlavor[] = [
  { id: 'botc', name: 'Blood on the Clocktower', shortName: 'Clocktower', players: '5–15', shelf: 'main',
    blurb: 'A demon hides in town. Find it before it kills you all.',
    hue: 295, emblem: 'clocktower', cardBack: 'lattice', motif: 'clockHand', night: true, alignment: true,
    lamp: { accent: '#C3AEFF', table: '#2F2942', raised: '#3C3552', deep: '#52407D', night: '#151120', hud: '#231E33', nightRaised: '#201C2E' } },
  { id: 'fakeArtist', name: 'A Fake Artist Goes to New York', shortName: 'Fake Artist', players: '4–10', shelf: 'main',
    blurb: 'Draw one picture together. One of you doesn’t know what it is.',
    hue: 255, emblem: 'brush', cardBack: 'dots', motif: 'brokenStroke',
    lamp: { accent: '#88C1FF', table: '#1E2F44', raised: '#283C54', deep: '#234E82', night: '#0A1421', hud: '#142234', nightRaised: '#142030' } },
  { id: 'whatOnEarth', name: 'What On Earth Are You Talking About?', shortName: 'What On Earth', players: '4–8+', shelf: 'main',
    blurb: 'Explain Earth things to aliens using only the letters you’re dealt.',
    hue: 335, emblem: 'saucer', cardBack: 'rays', motif: 'saucer', teams: ['green', 'blue'],
    lamp: { accent: '#EEA0DC', table: '#3C2537', raised: '#4B3045', deep: '#6D3562', night: '#1C0E19', hud: '#2D1A29', nightRaised: '#2A1926' } },
  { id: 'spyfall', name: 'Spyfall', shortName: 'Spyfall', players: '3–10', shelf: 'main',
    blurb: 'Everyone knows where you are, except the Mole.',
    hue: 150, emblem: 'pin', cardBack: 'pinstripe', motif: 'redaction',
    lamp: { accent: '#83D494', table: '#1C3422', raised: '#27422C', deep: '#195C2E', night: '#09180C', hud: '#132717', nightRaised: '#132416' } },
  { id: 'twoRooms', name: 'Two Rooms and a Boom', shortName: 'Two Rooms', players: '6+', shelf: 'main',
    blurb: 'Two rooms, one President, one Bomber. Swap hostages and hope.',
    hue: 60, emblem: 'doors', cardBack: 'chevron', motif: 'door', teams: ['red', 'blue', 'grey'],
    lamp: { accent: '#F6AB6B', table: '#3E2815', raised: '#4E341F', deep: '#733D00', night: '#1E1006', hud: '#301D0D', nightRaised: '#2B1B0D' } },
  { id: 'prey', name: 'Prey', shortName: 'Prey', players: '5–15', shelf: 'more',
    blurb: 'Clocktower on a lunar base. Spend neuromods to get stronger.',
    hue: 190, emblem: 'neuromod', cardBack: 'grid', motif: 'neuromodHex', night: true, alignment: true,
    lamp: { accent: '#47D6CF', table: '#0B3533', raised: '#144340', deep: '#005D59', night: '#021817', hud: '#042826', nightRaised: '#072523' } },
  { id: 'skull', name: 'Skull', shortName: 'Skull', players: '2–6', shelf: 'more',
    blurb: 'Roses or a skull, face down. Bid on how many you can flip.',
    hue: 15, emblem: 'skull', cardBack: 'rings', motif: 'coaster',
    lamp: { accent: '#FF9DA5', table: '#422426', raised: '#512F32', deep: '#7A323B', night: '#1F0E0F', hud: '#32191B', nightRaised: '#2E181A' } },
]

export function getGame(id: string): GameFlavor | undefined {
  return GAMES.find(g => g.id === id)
}

// Prey is a Clocktower script, not its own screen tree: its flavour is picked whenever
// gameState.script === 'prey'.
export function flavorForBotc(script: string | undefined): GameFlavor {
  return getGame(script === 'prey' ? 'prey' : 'botc')!
}
