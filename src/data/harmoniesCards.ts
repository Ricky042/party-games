// Harmonies: the eight example animal cards and two Nature's Spirits, as data (HANDOFF_HARMONIES.md §7.3).
// Our own animals, habitats and ladders (not the published cards'). The rest of the deck is generated the same way:
// see HANDOFF §7.3 for the recipe (about 32 animals: 2–3 spaces, 2–4 cubes, ladders that grow with difficulty).
//
// pattern: axial offsets (dq, dr) from the first space; each offset must touch the one before it or the first.
// stack: the tokens, bottom first. animal: the space the cube goes on (exactly one per card).
// scores: lowest first, one cube per value. A card's score is the highest value its placed cubes uncovered.

import type { AnimalCard, SpiritCard } from '../types/harmonies'

export const ANIMAL_CARDS: AnimalCard[] = [
  { id: 'heron', name: 'Heron', glyph: 'heron', scores: [3, 7, 12],
    pattern: [{ dq: 0, dr: 0, stack: ['water'], animal: true }, { dq: 1, dr: 0, stack: ['water'] }, { dq: 2, dr: 0, stack: ['water'] }] },
  { id: 'goat', name: 'Mountain goat', glyph: 'goat', scores: [5, 11],
    pattern: [{ dq: 0, dr: 0, stack: ['mountain', 'mountain', 'mountain'], animal: true }, { dq: 1, dr: 0, stack: ['mountain', 'mountain'] }] },
  { id: 'owl', name: 'Owl', glyph: 'owl', scores: [4, 9, 15],
    pattern: [{ dq: 0, dr: 0, stack: ['trunk', 'trunk', 'foliage'], animal: true }, { dq: 0, dr: 1, stack: ['trunk', 'foliage'] }] },
  { id: 'fox', name: 'Fox', glyph: 'fox', scores: [2, 5, 9, 14],
    pattern: [{ dq: 0, dr: 0, stack: ['field'], animal: true }, { dq: 1, dr: 0, stack: ['trunk', 'foliage'] }] },
  { id: 'bee', name: 'Bee', glyph: 'bee', scores: [3, 7, 12],
    pattern: [{ dq: 0, dr: 0, stack: ['field'], animal: true }, { dq: 1, dr: 0, stack: ['field'] }, { dq: 0, dr: 1, stack: ['foliage'] }] },
  { id: 'kingfisher', name: 'Kingfisher', glyph: 'kingfisher', scores: [4, 8, 13],
    pattern: [{ dq: 0, dr: 0, stack: ['water'], animal: true }, { dq: 1, dr: -1, stack: ['trunk', 'foliage'] }] },
  { id: 'hare', name: 'Hare', glyph: 'hare', scores: [2, 6, 11],
    pattern: [{ dq: 0, dr: 0, stack: ['field'], animal: true }, { dq: 0, dr: 1, stack: ['field'] }, { dq: 1, dr: 0, stack: ['mountain'] }] },
  { id: 'bat', name: 'Bat', glyph: 'bat', scores: [6, 14],
    pattern: [{ dq: 0, dr: 0, stack: ['mountain', 'building'], animal: true }, { dq: 1, dr: 0, stack: ['trunk', 'trunk', 'foliage'] }] },

  // The rest of the deck (HANDOFF §7.3's recipe: 2–3 spaces, 2–4 cubes, harder habitats score more). Their own
  // glyphs are still to be drawn, so they share the paw print for now.
  { id: 'deer', name: 'Deer', glyph: 'paw', scores: [3, 8, 13],
    pattern: [{ dq: 0, dr: 0, stack: ['field'], animal: true }, { dq: 1, dr: 0, stack: ['trunk', 'trunk', 'foliage'] }] },
  { id: 'squirrel', name: 'Squirrel', glyph: 'paw', scores: [2, 5, 9, 14],
    pattern: [{ dq: 0, dr: 0, stack: ['trunk', 'foliage'], animal: true }, { dq: 1, dr: 0, stack: ['trunk', 'foliage'] }] },
  { id: 'duck', name: 'Duck', glyph: 'paw', scores: [2, 4, 7, 11],
    pattern: [{ dq: 0, dr: 0, stack: ['water'], animal: true }, { dq: 1, dr: 0, stack: ['field'] }] },
  { id: 'frog', name: 'Frog', glyph: 'paw', scores: [2, 5, 8, 12],
    pattern: [{ dq: 0, dr: 0, stack: ['water'], animal: true }, { dq: 0, dr: 1, stack: ['foliage'] }] },
  { id: 'otter', name: 'Otter', glyph: 'paw', scores: [3, 7, 12],
    pattern: [{ dq: 0, dr: 0, stack: ['water'], animal: true }, { dq: 1, dr: 0, stack: ['water'] }, { dq: 0, dr: 1, stack: ['mountain'] }] },
  { id: 'beaver', name: 'Beaver', glyph: 'paw', scores: [3, 7, 12],
    pattern: [{ dq: 0, dr: 0, stack: ['water'], animal: true }, { dq: 1, dr: 0, stack: ['trunk'] }] },
  { id: 'badger', name: 'Badger', glyph: 'paw', scores: [2, 5, 9, 13],
    pattern: [{ dq: 0, dr: 0, stack: ['foliage'], animal: true }, { dq: 1, dr: 0, stack: ['mountain'] }] },
  { id: 'boar', name: 'Boar', glyph: 'paw', scores: [2, 4, 7, 11],
    pattern: [{ dq: 0, dr: 0, stack: ['field'], animal: true }, { dq: 0, dr: 1, stack: ['foliage'] }] },
  { id: 'wolf', name: 'Wolf', glyph: 'paw', scores: [4, 9, 15],
    pattern: [{ dq: 0, dr: 0, stack: ['mountain', 'mountain'], animal: true }, { dq: 1, dr: 0, stack: ['trunk', 'foliage'] }] },
  { id: 'lynx', name: 'Lynx', glyph: 'paw', scores: [7, 15],
    pattern: [{ dq: 0, dr: 0, stack: ['mountain', 'mountain', 'mountain'], animal: true }, { dq: 0, dr: 1, stack: ['trunk', 'trunk', 'foliage'] }] },
  { id: 'stork', name: 'Stork', glyph: 'paw', scores: [5, 11],
    pattern: [{ dq: 0, dr: 0, stack: ['trunk', 'building'], animal: true }, { dq: 1, dr: 0, stack: ['water'] }] },
  { id: 'swan', name: 'Swan', glyph: 'paw', scores: [3, 7, 12],
    pattern: [{ dq: 0, dr: 0, stack: ['water'], animal: true }, { dq: 1, dr: 0, stack: ['water'] }, { dq: 2, dr: 0, stack: ['field'] }] },
  { id: 'woodpecker', name: 'Woodpecker', glyph: 'paw', scores: [4, 9, 14],
    pattern: [{ dq: 0, dr: 0, stack: ['trunk', 'trunk', 'foliage'], animal: true }, { dq: 1, dr: 0, stack: ['foliage'] }] },
  { id: 'mole', name: 'Mole', glyph: 'paw', scores: [4, 9, 15],
    pattern: [{ dq: 0, dr: 0, stack: ['field'], animal: true }, { dq: 1, dr: 0, stack: ['field'] }, { dq: 2, dr: 0, stack: ['field'] }] },
  { id: 'hedgehog', name: 'Hedgehog', glyph: 'paw', scores: [5, 11],
    pattern: [{ dq: 0, dr: 0, stack: ['foliage'], animal: true }, { dq: 1, dr: 0, stack: ['building', 'building'] }] },
  { id: 'snake', name: 'Snake', glyph: 'paw', scores: [3, 8, 13],
    pattern: [{ dq: 0, dr: 0, stack: ['mountain'], animal: true }, { dq: 1, dr: 0, stack: ['field'] }, { dq: 0, dr: 1, stack: ['water'] }] },
]

// Nature's Spirits (the variant; the host turns it on in the lobby). As in the published game: each player is
// dealt two and keeps one; it's held like an animal card and counts towards the four; it has a single cube, worth
// nothing itself; once that cube is on your board, the spirit's bonus is scored at the end. The spirits themselves
// (habitats and bonuses) are ours.
export const SPIRIT_CARDS: SpiritCard[] = [
  { id: 'stag', name: 'Spirit of the stag', glyph: 'stag', points: 3, bonus: 'tallTree',
    rule: 'For each of your tall trees.',
    pattern: [{ dq: 0, dr: 0, stack: ['trunk', 'trunk', 'foliage'], animal: true }, { dq: 1, dr: 0, stack: ['mountain', 'mountain'] }] },
  { id: 'tortoise', name: 'Spirit of the tortoise', glyph: 'tortoise', points: 1, bonus: 'water',
    rule: 'For each of your water spaces.',
    pattern: [{ dq: 0, dr: 0, stack: ['water'], animal: true }, { dq: 1, dr: 0, stack: ['field'] }] },
  { id: 'spiritBear', name: 'Spirit of the bear', glyph: 'paw', points: 3, bonus: 'mountain3',
    rule: 'For each of your mountains three high.',
    pattern: [{ dq: 0, dr: 0, stack: ['mountain', 'mountain', 'mountain'], animal: true }, { dq: 1, dr: 0, stack: ['trunk', 'foliage'] }] },
  { id: 'spiritSwallow', name: 'Spirit of the swallow', glyph: 'paw', points: 3, bonus: 'building',
    rule: 'For each of your buildings that scores.',
    pattern: [{ dq: 0, dr: 0, stack: ['mountain', 'building'], animal: true }, { dq: 1, dr: 0, stack: ['field'] }] },
  { id: 'spiritMouse', name: 'Spirit of the harvest mouse', glyph: 'paw', points: 3, bonus: 'field',
    rule: 'For each of your fields of two or more.',
    pattern: [{ dq: 0, dr: 0, stack: ['field'], animal: true }, { dq: 1, dr: 0, stack: ['field'] }, { dq: 0, dr: 1, stack: ['foliage'] }] },
  { id: 'spiritWren', name: 'Spirit of the wren', glyph: 'paw', points: 1, bonus: 'tree',
    rule: 'For each of your trees and bushes.',
    pattern: [{ dq: 0, dr: 0, stack: ['foliage'], animal: true }, { dq: 1, dr: 0, stack: ['trunk', 'foliage'] }] },
  { id: 'spiritIbex', name: 'Spirit of the ibex', glyph: 'paw', points: 1, bonus: 'mountain',
    rule: 'For each of your mountains that scores.',
    pattern: [{ dq: 0, dr: 0, stack: ['mountain', 'mountain'], animal: true }, { dq: 1, dr: 0, stack: ['mountain', 'mountain'] }] },
  { id: 'spiritLark', name: 'Spirit of the lark', glyph: 'paw', points: 1, bonus: 'fieldSpace',
    rule: 'For each of your field spaces.',
    pattern: [{ dq: 0, dr: 0, stack: ['field'], animal: true }, { dq: 1, dr: 0, stack: ['foliage'] }] },
]

export const SPIRIT_BY_ID: Record<string, SpiritCard> = Object.fromEntries(SPIRIT_CARDS.map(c => [c.id, c]))

/** Every card that can be held, by id. A spirit is held as a card with one cube and no points of its own. */
export const CARD_BY_ID: Record<string, AnimalCard> = Object.fromEntries([
  ...ANIMAL_CARDS.map(c => [c.id, c] as const),
  ...SPIRIT_CARDS.map(c => [c.id, { id: c.id, name: c.name, glyph: c.glyph, pattern: c.pattern, scores: [0] }] as const),
])
export const isSpirit = (cardId: string) => cardId in SPIRIT_BY_ID

/** The score a held card shows: the highest value uncovered (0 while every cube is still on it). */
export function cardScore(card: AnimalCard, cubesLeft: number): number {
  const placed = card.scores.length - cubesLeft
  return placed > 0 ? card.scores[placed - 1] : 0
}
