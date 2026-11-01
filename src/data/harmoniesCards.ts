// Harmonies: the published game's 32 animal cards and 10 Nature's Spirits, as data (decision #96). The habitats,
// ladders and bonuses are the official ones, as read off the cards by the owner of the game; the names are our
// own guesses from the pictures (the cards carry none). The glyphs are ours: eight are drawn, the rest share the
// paw print until theirs are.
//
// pattern: axial offsets (dq, dr) from the first space; every space touches another.
// stack: the tokens, bottom first. animal: the space the cube goes on (exactly one per card).
// scores: lowest first, one cube per value. A card's score is the highest value its placed cubes uncovered.
//
// A building in a habitat is written as a building on a mountain, but any base will do (a mountain, a trunk or
// another building): see stackMatches in utils/harmoniesLogic.ts.
//
// The five shapes (flat-topped hexes; the six neighbours of (0,0) are (1,0) (1,-1) (0,-1) (-1,0) (-1,1) (0,1)):
//   line of 2   (0,0) (1,0)
//   line of 3   (0,0) (1,0) (2,0)                 the middle is (1,0)
//   bend        (0,0) in the middle, with (1,0) and (-1,1): the two ends don't touch (a wide V)
//   triangle    (0,0) (1,0) (0,1)                 all three touch
//   diamond     (0,0) (0,1) through the middle, with (1,0) and (-1,1) on either side: (0,0) touches all three
// The bend and the diamond are written in their wide orientation, so they fit a small card at a readable size.

import type { AnimalCard, PatternSpace, SpiritCard, TokenColour } from '../types/harmonies'

const W: TokenColour[] = ['water']
const FIELD: TokenColour[] = ['field']
const BUSH: TokenColour[] = ['foliage']                       // "grass": foliage on its own
const TREE: TokenColour[] = ['trunk', 'foliage']              // a tree, two high
const TALL: TokenColour[] = ['trunk', 'trunk', 'foliage']     // a tall tree, three high
const M1: TokenColour[] = ['mountain']
const M2: TokenColour[] = ['mountain', 'mountain']
const M3: TokenColour[] = ['mountain', 'mountain', 'mountain']
const BUILDING: TokenColour[] = ['mountain', 'building']      // on any base

type Shape = [number, number][]
const LINE2: Shape = [[0, 0], [1, 0]]
const LINE3: Shape = [[0, 0], [1, 0], [2, 0]]
const BEND: Shape = [[0, 0], [1, 0], [-1, 1]]
const TRIANGLE: Shape = [[0, 0], [1, 0], [0, 1]]
const DIAMOND: Shape = [[0, 0], [0, 1], [1, 0], [-1, 1]]
// Our own shape, for the Eel alone (decisions #127, #216): a straight row of four. It fits few places on a board, so
// it only works for water, where a river builds it anyway and both ends take a cube.
const LINE4: Shape = [[0, 0], [1, 0], [2, 0], [3, 0]]

/** A habitat: the shape's spaces in order, each with its stack; `animal` is the index of the cube's space. */
function habitat(shape: Shape, stacks: TokenColour[][], animal: number): PatternSpace[] {
  return shape.map(([dq, dr], i) => ({ dq, dr, stack: stacks[i], ...(i === animal ? { animal: true } : {}) }))
}

const card = (id: string, name: string, glyph: string, scores: number[], pattern: PatternSpace[]): AnimalCard => ({ id, name, glyph, scores, pattern })

export const ANIMAL_CARDS: AnimalCard[] = [
  // bends: the middle space between two others (the cube is on the middle)
  card('peacock', 'Peacock', 'paw', [5, 10, 17], habitat(BEND, [BUILDING, W, W], 0)),
  card('penguin', 'Penguin', 'paw', [4, 10, 16], habitat(BEND, [M1, W, W], 0)),
  card('fieldMouse', 'Field mouse', 'paw', [5, 10, 17], habitat(BEND, [BUILDING, FIELD, FIELD], 0)),
  card('snowWolf', 'Snow wolf', 'paw', [5, 10, 17], habitat(BEND, [FIELD, TREE, TREE], 0)),
  card('kingfisher', 'Kingfisher', 'kingfisher', [5, 11, 18], habitat(BEND, [TALL, W, W], 0)),
  card('crow', 'Crow', 'paw', [4, 9], habitat(BEND, [FIELD, BUILDING, BUILDING], 0)),

  // triangles
  card('hedgehog', 'Hedgehog', 'paw', [5, 12], habitat(TRIANGLE, [BUILDING, TREE, TREE], 0)),
  card('bear', 'Bear', 'paw', [5, 11], habitat(TRIANGLE, [BUSH, M2, M2], 0)),
  card('snowMonkey', 'Snow monkey', 'paw', [5, 11], habitat(TRIANGLE, [M2, W, W], 0)),
  card('stingray', 'Stingray', 'paw', [4, 10, 16], habitat(TRIANGLE, [W, M1, M1], 0)),
  card('flamingo', 'Flamingo', 'heron', [4, 10, 16], habitat(TRIANGLE, [W, FIELD, FIELD], 0)),
  card('macaw', 'Macaw', 'paw', [4, 9, 14], habitat(TRIANGLE, [TREE, W, W], 0)),
  card('wolf', 'Wolf', 'paw', [4, 10, 16], habitat(TRIANGLE, [TALL, FIELD, FIELD], 0)),

  // diamonds: the first space touches the other three (the cube is on it)
  card('raccoon', 'Raccoon', 'paw', [5, 12], habitat(DIAMOND, [FIELD, W, W, W], 0)),
  card('bee', 'Bees', 'bee', [8, 18], habitat(DIAMOND, [TREE, FIELD, FIELD, FIELD], 0)),

  // lines of two
  card('bat', 'Bat', 'bat', [3, 6, 10, 15], habitat(LINE2, [M1, TALL], 0)),
  card('meerkat', 'Meerkat', 'paw', [2, 5, 9, 14], habitat(LINE2, [M1, FIELD], 0)),
  card('squirrel', 'Squirrel', 'paw', [4, 9, 15], habitat(LINE2, [BUILDING, TALL], 0)),
  card('duck', 'Duck', 'paw', [2, 4, 8, 13], habitat(LINE2, [W, BUILDING], 0)),
  card('boar', 'Boar', 'paw', [4, 8, 13], habitat(LINE2, [TREE, BUILDING], 0)),
  card('fish', 'Fish', 'paw', [3, 6, 10, 16], habitat(LINE2, [W, M3], 0)),
  card('koala', 'Koala', 'paw', [3, 6, 10, 15], habitat(LINE2, [TREE, BUSH], 0)),
  card('frog', 'Frog', 'paw', [2, 4, 6, 10, 15], habitat(LINE2, [W, BUSH], 0)),
  card('ladybug', 'Ladybird', 'paw', [2, 5, 8, 12, 17], habitat(LINE2, [FIELD, BUSH], 0)),
  card('condor', 'Condor', 'paw', [5, 11], habitat(LINE2, [M3, FIELD], 0)),

  // lines of three (the odd one out is at an end)
  card('fennec', 'Fennec fox', 'fox', [4, 9, 16], habitat(LINE3, [M1, M1, FIELD], 0)),
  card('alligator', 'Alligator', 'paw', [4, 9, 15], habitat(LINE3, [W, W, TALL], 0)),
  card('panther', 'Panther', 'paw', [5, 11], habitat(LINE3, [FIELD, TREE, TREE], 0)),
  card('hare', 'Hare', 'hare', [5, 10, 17], habitat(LINE3, [BUSH, BUSH, BUILDING], 0)),
  card('otter', 'Otter', 'paw', [5, 10, 16], habitat(LINE3, [W, BUSH, BUSH], 0)),
  card('alpaca', 'Alpaca', 'paw', [5, 12], habitat(LINE3, [FIELD, FIELD, M2], 0)),
  card('lizard', 'Lizard', 'paw', [5, 10, 16], habitat(LINE3, [BUILDING, FIELD, FIELD], 0)),
]

/** Our own 16 animals, added to the deck only when five or six play (decision #127; ten reworked in #216 from bot
 *  games). Not official; not playtested by people. */
export const EXTRA_ANIMAL_CARDS: AnimalCard[] = [
  card('moose', 'Moose', 'paw', [3, 6, 10, 15], habitat(LINE2, [W, TREE], 0)),
  card('marmot', 'Marmot', 'paw', [3, 6, 10, 15], habitat(LINE2, [BUSH, M2], 0)),
  card('swallow', 'Barn swallow', 'paw', [2, 4, 8, 13], habitat(LINE2, [BUILDING, FIELD], 0)),
  card('lynx', 'Lynx', 'paw', [3, 6, 10, 15], habitat(LINE2, [M1, TREE], 0)),
  card('salmon', 'Salmon', 'paw', [4, 9, 15], habitat(LINE3, [W, W, M2], 0)),
  card('woodpecker', 'Woodpecker', 'paw', [5, 10, 16], habitat(LINE3, [TREE, BUSH, BUILDING], 0)),
  card('goose', 'Goose', 'paw', [4, 9, 15], habitat(LINE3, [W, FIELD, FIELD], 0)),
  card('redFox', 'Red fox', 'fox', [5, 12], habitat(TRIANGLE, [FIELD, TREE, BUSH], 0)),
  card('snowLeopard', 'Snow leopard', 'paw', [4, 9, 15], habitat(LINE2, [M2, TREE], 0)),
  card('ibex', 'Ibex', 'goat', [5, 11, 18], habitat(LINE2, [M3, M1], 0)),
  card('elk', 'Elk', 'stag', [5, 11, 17], habitat(TRIANGLE, [TREE, BUSH, BUSH], 0)),
  card('swan', 'Swan', 'heron', [5, 12], habitat(DIAMOND, [W, W, W, TREE], 0)),
  card('eel', 'Eel', 'paw', [4, 9, 15], habitat(LINE4, [W, W, W, W], 0)),
  card('eagle', 'Eagle', 'paw', [5, 11, 17], habitat(LINE3, [M2, M1, FIELD], 0)),
  card('bison', 'Bison', 'paw', [6, 14], habitat(DIAMOND, [FIELD, FIELD, FIELD, M1], 0)),
  card('pheasant', 'Pheasant', 'paw', [6, 14], habitat(DIAMOND, [FIELD, BUSH, FIELD, BUSH], 0)),
]

// Nature's Spirits (the variant; the host turns it on in the lobby). Each player is dealt two and keeps one; it's
// held like an animal card and counts towards the four; it has a single cube, worth nothing itself; once that cube
// is on your board, the spirit's bonus is scored at the end. `bonus` lists what it pays for (utils/harmoniesScore).
export const SPIRIT_CARDS: SpiritCard[] = [
  { id: 'spiritOwl', name: 'Spirit of the owl', glyph: 'owl', points: 3, badge: '+3 · +3 · +1',
    rule: '3 more for each bush, 3 more for each tree, and 1 more for each tall tree.',
    bonus: [{ count: 'bush', points: 3 }, { count: 'tree', points: 3 }, { count: 'tallTree', points: 1 }],
    pattern: habitat(TRIANGLE, [TALL, BUSH, BUSH], 0) },
  { id: 'spiritButterfly', name: 'Spirit of the butterfly', glyph: 'paw', points: 5, badge: '+5 a field',
    rule: '5 more for each of your fields, even a field of one.',
    bonus: [{ count: 'fieldAny', points: 5 }],
    pattern: habitat(DIAMOND, [W, W, FIELD, FIELD], 2) },
  { id: 'tortoise', name: 'Spirit of the tortoise', glyph: 'tortoise', points: 2, badge: '+2 a water',
    rule: '2 more for each of your water spaces.',
    bonus: [{ count: 'water', points: 2 }],
    pattern: habitat(LINE3, [M2, W, W], 1) },
  { id: 'spiritCat', name: 'Spirit of the black cat', glyph: 'paw', points: 4, badge: '+4 a group',
    rule: '4 for each building, or group of buildings that touch.',
    bonus: [{ count: 'buildingGroupAny', points: 4 }],
    pattern: habitat(LINE3, [BUILDING, BUSH, BUILDING], 0) },
  { id: 'spiritGoat', name: 'Spirit of the mountain goat', glyph: 'goat', points: 4, badge: '+4 · +4',
    rule: '4 more for each mountain two high and each mountain three high, even one standing alone.',
    bonus: [{ count: 'mountain2', points: 4 }, { count: 'mountain3', points: 4 }],
    pattern: habitat(LINE2, [M3, M2], 0) },
  { id: 'spiritLion', name: 'Spirit of the lion', glyph: 'paw', points: 10, badge: '+2 · +2 · +10',
    rule: '2 more for a lone field, 2 more for a field of two, and 10 more for a field of three or more.',
    bonus: [{ count: 'field1', points: 2 }, { count: 'field2', points: 2 }, { count: 'field3plus', points: 10 }],
    pattern: habitat(LINE3, [TREE, FIELD, FIELD], 1) },
  { id: 'spiritBeaver', name: 'Spirit of the beaver', glyph: 'paw', points: 3, badge: '+3 · +3 · +1',
    rule: '3 more for each mountain one high, 3 more for each two high, and 1 more for each three high.',
    bonus: [{ count: 'mountain1', points: 3 }, { count: 'mountain2', points: 3 }, { count: 'mountain3', points: 1 }],
    pattern: habitat(BEND, [M2, M1, M1], 0) },
  { id: 'spiritDeer', name: 'Spirit of the deer', glyph: 'stag', points: 4, badge: '+4 · +4',
    rule: '4 more for each tree and each tall tree.',
    bonus: [{ count: 'tree', points: 4 }, { count: 'tallTree', points: 4 }],
    pattern: habitat(LINE3, [TALL, TREE, BUSH], 1) },
  { id: 'spiritEgret', name: 'Spirit of the great egret', glyph: 'heron', points: 6, badge: '+6 a group',
    rule: '6 for each group of two or more buildings that touch.',
    bonus: [{ count: 'buildingGroup2plus', points: 6 }],
    pattern: habitat(LINE3, [BUILDING, BUILDING, FIELD], 0) },
  { id: 'spiritDragonfly', name: 'Spirit of the dragonfly', glyph: 'paw', points: 7, badge: '+7 a group',
    rule: '7 for each group of two or more water spaces that touch.',
    bonus: [{ count: 'waterGroup2plus', points: 7 }],
    pattern: habitat(LINE3, [TREE, W, TREE], 1) },
]

/** Our own 5 spirits, added only when five or six play (decision #127). Each pays for things already counted. */
export const EXTRA_SPIRIT_CARDS: SpiritCard[] = [
  { id: 'spiritBear', name: 'Spirit of the bear', glyph: 'paw', points: 4, badge: '+3 · +4',
    rule: '3 more for each mountain one high, and 4 more for each tall tree.',
    bonus: [{ count: 'mountain1', points: 3 }, { count: 'tallTree', points: 4 }],
    pattern: habitat(TRIANGLE, [M2, TREE, TREE], 0) },
  { id: 'spiritHeron', name: 'Spirit of the heron', glyph: 'heron', points: 3, badge: '+3 · +2',
    rule: '3 more for each of your water spaces, and 2 more for each bush.',
    bonus: [{ count: 'water', points: 3 }, { count: 'bush', points: 2 }],
    pattern: habitat(BEND, [TREE, W, W], 0) },
  { id: 'spiritFox', name: 'Spirit of the fox', glyph: 'fox', points: 3, badge: '+3 · +3',
    rule: '3 for each building or group of buildings that touch, and 3 more for each field, even a field of one.',
    bonus: [{ count: 'buildingGroupAny', points: 3 }, { count: 'fieldAny', points: 3 }],
    pattern: habitat(LINE3, [FIELD, BUILDING, FIELD], 1) },
  { id: 'spiritSalmon', name: 'Spirit of the salmon', glyph: 'paw', points: 5, badge: '+5 · +2',
    rule: '5 for each group of two or more water spaces that touch, and 2 more for each mountain one high.',
    bonus: [{ count: 'waterGroup2plus', points: 5 }, { count: 'mountain1', points: 2 }],
    pattern: habitat(LINE3, [W, W, M1], 0) },
  { id: 'spiritMoose', name: 'Spirit of the moose', glyph: 'stag', points: 4, badge: '+4 · +2',
    rule: '4 more for each tree, and 2 more for each mountain two high.',
    bonus: [{ count: 'tree', points: 4 }, { count: 'mountain2', points: 2 }],
    pattern: habitat(DIAMOND, [TREE, M1, M1, TREE], 0) },
]

/** Five players use part of our own cards (#130): 8 of the 16 animals (one or two of each shape) and 3 of the 5
 *  spirits, so the deck is 40 (32 × 1.25) and the spirits 13. Six players use them all. */
export const FIVE_PLAYER_ANIMALS = new Set(['moose', 'marmot', 'salmon', 'goose', 'redFox', 'ibex', 'eel', 'bison'])
export const FIVE_PLAYER_SPIRITS = new Set(['spiritBear', 'spiritHeron', 'spiritFox'])

/** Our own cards (#127), marked with a small star on the card so players can tell them from the published ones. */
const EXTRA_IDS = new Set([...EXTRA_ANIMAL_CARDS, ...EXTRA_SPIRIT_CARDS].map(c => c.id))
export const isExtraCard = (cardId: string) => EXTRA_IDS.has(cardId)

export const SPIRIT_BY_ID: Record<string, SpiritCard> = Object.fromEntries([...SPIRIT_CARDS, ...EXTRA_SPIRIT_CARDS].map(c => [c.id, c]))

/** Every card that can be held, by id. A spirit is held as a card with one cube and no points of its own. */
export const CARD_BY_ID: Record<string, AnimalCard> = Object.fromEntries([
  ...[...ANIMAL_CARDS, ...EXTRA_ANIMAL_CARDS].map(c => [c.id, c] as const),
  ...[...SPIRIT_CARDS, ...EXTRA_SPIRIT_CARDS].map(c => [c.id, { id: c.id, name: c.name, glyph: c.glyph, pattern: c.pattern, scores: [0] }] as const),
])
export const isSpirit = (cardId: string) => cardId in SPIRIT_BY_ID

/** The score a held card shows: the highest value uncovered (0 while every cube is still on it). */
export function cardScore(card: AnimalCard, cubesLeft: number): number {
  const placed = card.scores.length - cubesLeft
  return placed > 0 ? card.scores[placed - 1] : 0
}
