// 7 Wonders Duel: the example data the art system was drawn from (final_A/sevenwonders/HANDOFF_SEVENWONDERS.md §9).
// Ten cards (every colour, every kind of effect), four Wonders, four progress tokens, two Divinities, and Agora's two
// black cards, in the shape of types/duel.ts. The names, costs and effects are written from memory: CHECK EACH ONE
// AGAINST THE RULEBOOKS before generating the rest of the deck from data (the Divinities and Agora's cards most of all).

import type { Card, Wonder, ProgressToken, Divinity } from '../types/duel'

export const EXAMPLE_CARDS: Card[] = [
  // brown: a raw material, free
  { id: 'lumberYard', name: 'Lumber Yard', age: 1, colour: 'brown', cost: {}, effects: [{ kind: 'produce', resources: ['wood'] }] },
  // grey: a manufactured good, for a coin
  { id: 'glassworks', name: 'Glassworks', age: 1, colour: 'grey', cost: { coins: 1 }, effects: [{ kind: 'produce', resources: ['glass'] }] },
  // blue: points, and the chain it gives (the drop)
  { id: 'baths', name: 'Baths', age: 1, colour: 'blue', cost: { resources: ['stone'] }, chainTo: 'drop', effects: [{ kind: 'points', n: 3 }] },
  // blue: points, free through the chain it needs
  { id: 'aqueduct', name: 'Aqueduct', age: 2, colour: 'blue', cost: { resources: ['stone', 'stone', 'stone'] }, chainFrom: 'drop', effects: [{ kind: 'points', n: 5 }] },
  // green: a science symbol and a point
  { id: 'apothecary', name: 'Apothecary', age: 1, colour: 'green', cost: { resources: ['glass'] }, effects: [{ kind: 'science', symbol: 'wheel' }, { kind: 'points', n: 1 }] },
  // yellow: a fixed trading price
  { id: 'stoneReserve', name: 'Stone Reserve', age: 1, colour: 'yellow', cost: { coins: 3 }, effects: [{ kind: 'trade', resources: ['stone'] }] },
  // yellow: coins, and a chain
  { id: 'tavern', name: 'Tavern', age: 1, colour: 'yellow', cost: {}, chainTo: 'jug', effects: [{ kind: 'coins', n: 4 }] },
  // yellow: a choice of resources, coins and resources to pay
  { id: 'caravansery', name: 'Caravansery', age: 2, colour: 'yellow', cost: { coins: 2, resources: ['glass', 'papyrus'] }, effects: [{ kind: 'choice', resources: ['wood', 'clay', 'stone'] }] },
  // red: a shield
  { id: 'guardTower', name: 'Guard Tower', age: 1, colour: 'red', cost: {}, effects: [{ kind: 'shields', n: 1 }] },
  // purple: a guild (Age III), scoring for the city with the most yellow cards
  { id: 'merchantsGuild', name: 'Merchants Guild', age: 3, colour: 'purple', cost: { resources: ['clay', 'wood', 'glass', 'papyrus'] }, effects: [{ kind: 'guild', per: 'yellow', points: 1, coins: 1 }] },
]

/** Agora's black cards: one Politician and one Conspirator (names and costs to confirm). */
export const EXAMPLE_AGORA_CARDS: Card[] = [
  { id: 'politicianOrator', name: 'Orator', age: 1, colour: 'black', expansion: 'agora', cost: { coins: 2 }, effects: [{ kind: 'senators', n: 2 }] },
  { id: 'conspiratorInformant', name: 'Informant', age: 2, colour: 'black', expansion: 'agora', cost: { resources: ['papyrus'] }, effects: [{ kind: 'conspire' }] },
]

export const EXAMPLE_WONDERS: Wonder[] = [
  { id: 'pyramids', name: 'The Pyramids', cost: ['papyrus', 'stone', 'stone', 'stone'], effects: [{ kind: 'points', n: 9 }] },
  { id: 'greatLibrary', name: 'The Great Library', cost: ['papyrus', 'glass', 'wood', 'wood', 'wood'], effects: [{ kind: 'progressFromBox' }, { kind: 'points', n: 4 }] },
  { id: 'statueOfZeus', name: 'The Statue of Zeus', cost: ['papyrus', 'papyrus', 'clay', 'wood', 'stone'], effects: [{ kind: 'destroy', colour: 'brown' }, { kind: 'shields', n: 1 }, { kind: 'points', n: 3 }] },
  { id: 'appianWay', name: 'The Appian Way', cost: ['papyrus', 'clay', 'clay', 'stone', 'stone'], effects: [{ kind: 'coins', n: 3 }, { kind: 'opponentLoses', n: 3 }, { kind: 'playAgain' }, { kind: 'points', n: 3 }] },
]

export const EXAMPLE_PROGRESS: ProgressToken[] = [
  { id: 'agriculture', name: 'Agriculture', short: '+6 coins, 4 points', effects: [{ kind: 'coins', n: 6 }, { kind: 'points', n: 4 }] },
  { id: 'law', name: 'Law', short: 'The scales: a science symbol', effects: [{ kind: 'science', symbol: 'law' }] },
  { id: 'strategy', name: 'Strategy', short: 'Each new red card: +1 shield', effects: [{ kind: 'text', text: 'Every red card you build from now on gives one more shield.' }] },
  { id: 'urbanism', name: 'Urbanism', short: '+6 coins; +4 for each chain', effects: [{ kind: 'coins', n: 6 }, { kind: 'text', text: 'Each time you build a card for free through a chain, take 4 coins.' }] },
]

/** Pantheon: two Divinities (names and effects to confirm from the Pantheon rulebook). */
export const EXAMPLE_DIVINITIES: Divinity[] = [
  { id: 'zeus', name: 'Zeus', mythology: 'greek', effects: [{ kind: 'text', text: 'Discard a card of your choice from the structure, face up or face down, with any token on it.' }] },
  { id: 'isis', name: 'Isis', mythology: 'egyptian', effects: [{ kind: 'text', text: 'Build a card from the discard pile under one of your Wonders: the Wonder is built, for free.' }] },
]
