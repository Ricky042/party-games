// The Bestiary theme pack: fantasy creatures (the roster wraps src/data/wingspanBestiary.ts) and their words.
// Lab-only; loaded by components/wingspan/labThemes.tsx with a dynamic import().
import { WINGSPAN_BESTIARY } from '../wingspanBestiary'
import type { WsWords } from '../../utils/wingspan/words'
import type { RosterEntry, ThemePack } from './types'

export const BESTIARY_WORDS: WsWords = {
  theme: 'bestiary',
  creature: 'creature', creatures: 'creatures', aCreature: 'a creature', thisCreature: 'this creature', anotherCreature: 'another creature',
  collection: 'Bestiary',
  party: 'Lair', bag: 'Hoard', grass: 'Wilds', dayCare: 'Hatchery', dayCareLines: ['HATCH', 'ERY'],
  item: 'provision', items: 'provisions', anyItem: 'any provision',
  catchCap: 'Tame', caughtPast: 'tamed',
  huntCap: 'Hunt', huntLow: 'hunt',
  layVerb: 'brood', laidPast: 'brooded', layEggsCap: 'Brood',
  drawCap: 'Forage',
  tuckVerb: 'mount',
  move: 'Instinct', moves: 'Instincts', ability: 'Trait',
  xpUnit: 'point', xpShort: 'TRP', xpTrained: 'Trophies',
  xpN: n => `${n} ${n === 1 ? 'trophy' : 'trophies'}`,
  height: 'size', tall: 'in size', shortest: 'smallest', tallest: 'largest', taller: 'larger',
  food: {
    invertebrate: { label: 'Glowgrub', short: 'GRB' },
    seed: { label: 'Acorn', short: 'ACN' },
    fish: { label: 'Silverfin', short: 'FIN' },
    fruit: { label: 'Moonberry', short: 'BRY' },
    rodent: { label: 'Haunch', short: 'HCH' },
    any: { label: 'any provision', short: 'ANY' },
  },
  groupA: 'Wing & Wave (flies, swims or swarms)', groupB: 'Earthbound (walks, crawls or roots)',
  tabs: { party: 'Lair', wilds: 'Wilds', bag: 'Hoard', table: 'Table' },
  sizeFmt: cm => `${cm}cm`, sizeText: cm => `${cm} cm`,
  groupGlyph: g => (g === 'A' ? '≈' : '▲'), groupWord: g => (g === 'A' ? 'Wing' : 'Earth'),
}

export const BESTIARY_ROSTER: Record<string, RosterEntry> = Object.fromEntries(
  Object.entries(WINGSPAN_BESTIARY).map(([id, c]) => [id, { name: c.name, archetype: c.archetype, habitat: c.habitat }]),
)

export const BESTIARY_PACK: ThemePack = { words: BESTIARY_WORDS, roster: BESTIARY_ROSTER, filled: true }
export default BESTIARY_PACK
