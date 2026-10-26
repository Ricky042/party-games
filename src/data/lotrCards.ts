// The Lord of the Rings: Duel for Middle-earth: every card, Landmark tile, Alliance token, region and Quest space.
// Cards transcribed from the publisher's card overview sheet (the user's download, 2026-10-27); the rules, the
// Landmark and token effects, the map and the Quest track from the official rulebook and player aid (rprod.com).
// Not checked against a physical copy (the user has none). Cards have no printed names: `art` says what's pictured.
// Landmark costs: only Barad-dûr's is printed anywhere public; the other six are our estimate (costConfirmed: false).

import type { AllianceToken, Card, Chapter, Landmark, Race, Region, Skill, TokenPower } from '../types/lotr'

const S = (...xs: Skill[]) => xs

export const CARDS_LIST: Card[] = [
  // ── Chapter 1 (23) ────────────────────────────────────────────────────────────────────────────────────
  { id: 'c1-ruse-a', chapter: 1, colour: 'grey', gives: S('ruse'), art: 'a rider in a dark wood' },
  { id: 'c1-ruse-b', chapter: 1, colour: 'grey', gives: S('ruse'), art: 'a rider in a dark wood' },
  { id: 'c1-courage-a', chapter: 1, colour: 'grey', gives: S('courage'), art: 'a traveller on the Dead Marshes' },
  { id: 'c1-courage-b', chapter: 1, colour: 'grey', gives: S('courage'), art: 'a traveller on the Dead Marshes' },
  { id: 'c1-strength-a', chapter: 1, colour: 'grey', gives: S('strength'), art: 'a dwarf at the forge' },
  { id: 'c1-strength-b', chapter: 1, colour: 'grey', gives: S('strength'), art: 'a dwarf at the forge' },
  { id: 'c1-knowledge', chapter: 1, colour: 'grey', gives: S('knowledge'), art: 'a scholar in a library' },
  { id: 'c1-leadership', chapter: 1, colour: 'grey', gives: S('leadership'), art: 'a captain in the snow' },
  { id: 'c1-coins-a', chapter: 1, colour: 'yellow', gain: 2, art: 'coins on a flagstone floor' },
  { id: 'c1-coins-b', chapter: 1, colour: 'yellow', gain: 2, art: 'coins on a flagstone floor' },
  { id: 'c1-coins-c', chapter: 1, colour: 'yellow', gain: 2, art: 'coins on a flagstone floor' },
  { id: 'c1-coins-d', chapter: 1, colour: 'yellow', gain: 2, art: 'coins on a flagstone floor' },
  { id: 'c1-quest-horse', chapter: 1, colour: 'blue', rings: 1, skills: S('strength'), chainTo: 'horse', art: 'Sméagol in a cave' },
  { id: 'c1-quest-tankard', chapter: 1, colour: 'blue', rings: 1, skills: S('courage'), chainTo: 'tankard', art: 'Sméagol in a cave' },
  { id: 'c1-quest-fish', chapter: 1, colour: 'blue', rings: 1, coins: 1, chainTo: 'fish', art: 'Sméagol in a cave' },
  { id: 'c1-quest', chapter: 1, colour: 'blue', rings: 1, art: 'Sméagol in a cave' },
  { id: 'c1-humans', chapter: 1, colour: 'green', race: 'humans', skills: S('knowledge'), chainTo: 'horseshoe', art: 'a ranger in the forest' },
  { id: 'c1-hobbits', chapter: 1, colour: 'green', race: 'hobbits', skills: S('leadership'), chainTo: 'pot', art: 'two hobbits on the road' },
  { id: 'c1-dwarves', chapter: 1, colour: 'green', race: 'dwarves', skills: S('leadership'), chainTo: 'anvil', art: 'a dwarf in his hall' },
  { id: 'c1-elves', chapter: 1, colour: 'green', race: 'elves', skills: S('knowledge'), chainTo: 'harp', art: 'an elf among the trees' },
  { id: 'c1-units-bow', chapter: 1, colour: 'red', units: 1, regions: ['gondor', 'rohan'], skills: S('ruse'), chainTo: 'bow', art: 'a cave troll and an orc' },
  { id: 'c1-units-helmet', chapter: 1, colour: 'red', units: 1, regions: ['enedwaith', 'rhovanion'], chainTo: 'helmet', art: 'a soldier with a shield' },
  { id: 'c1-units-sword', chapter: 1, colour: 'red', units: 1, regions: ['lindon', 'arnor'], chainTo: 'sword', art: 'a doorway of fire' },

  // ── Chapter 2 (23) ────────────────────────────────────────────────────────────────────────────────────
  { id: 'c2-choice-three', chapter: 2, colour: 'grey', choice: S('ruse', 'strength', 'courage'), coins: 1, skills: S('leadership', 'knowledge'), art: 'a wagon road in the hills' },
  { id: 'c2-choice-two', chapter: 2, colour: 'grey', choice: S('leadership', 'knowledge'), coins: 1, skills: S('ruse'), art: 'hands over a map' },
  { id: 'c2-ruse', chapter: 2, colour: 'grey', gives: S('ruse', 'ruse'), coins: 1, art: 'three shadows on a ridge' },
  { id: 'c2-strength', chapter: 2, colour: 'grey', gives: S('strength', 'strength'), coins: 1, art: 'an oliphaunt' },
  { id: 'c2-courage', chapter: 2, colour: 'grey', gives: S('courage', 'courage'), coins: 1, art: 'giant spiders' },
  { id: 'c2-leadership', chapter: 2, colour: 'grey', gives: S('leadership'), art: 'a captain in the snow' },
  { id: 'c2-knowledge', chapter: 2, colour: 'grey', gives: S('knowledge'), art: 'a scholar in a library' },
  { id: 'c2-coins-chest', chapter: 2, colour: 'yellow', gain: 3, chainTo: 'chest', art: 'a sack of coins' },
  { id: 'c2-coins', chapter: 2, colour: 'yellow', gain: 4, art: 'a treasure chest' },
  { id: 'c2-quest-tankard', chapter: 2, colour: 'blue', rings: 1, coins: 1, chainFrom: 'tankard', art: 'Gollum by the fire' },
  { id: 'c2-quest-horse', chapter: 2, colour: 'blue', rings: 1, skills: S('courage', 'strength'), chainFrom: 'horse', art: 'Gollum by the fire' },
  { id: 'c2-quest-campfire', chapter: 2, colour: 'blue', rings: 2, skills: S('strength', 'courage', 'courage'), chainTo: 'campfire', art: 'Gollum by the fire' },
  { id: 'c2-quest-scroll', chapter: 2, colour: 'blue', rings: 2, skills: S('strength', 'strength', 'knowledge'), chainTo: 'scroll', art: 'Gollum by the fire' },
  { id: 'c2-quest', chapter: 2, colour: 'blue', rings: 1, skills: S('ruse', 'strength'), art: 'Gollum by the fire' },
  { id: 'c2-humans', chapter: 2, colour: 'green', race: 'humans', skills: S('courage', 'courage', 'knowledge'), chainFrom: 'horseshoe', chainTo: 'acorn', art: 'a shieldmaiden and a white horse' },
  { id: 'c2-dwarves', chapter: 2, colour: 'green', race: 'dwarves', skills: S('strength', 'strength', 'leadership'), chainFrom: 'anvil', art: 'dwarf warriors with axes' },
  { id: 'c2-hobbits', chapter: 2, colour: 'green', race: 'hobbits', skills: S('ruse', 'ruse', 'leadership'), chainFrom: 'pot', chainTo: 'map', art: 'hobbits at an inn door' },
  { id: 'c2-elves', chapter: 2, colour: 'green', race: 'elves', skills: S('courage', 'leadership', 'knowledge'), chainFrom: 'harp', art: 'the Lady of the Wood' },
  { id: 'c2-units-orchelm', chapter: 2, colour: 'red', units: 2, regions: ['lindon', 'enedwaith'], skills: S('strength', 'strength', 'courage'), chainFrom: 'helmet', chainTo: 'orcHelm', art: 'a horseman on the walls in the rain' },
  { id: 'c2-units-axe', chapter: 2, colour: 'red', units: 2, regions: ['mordor', 'rohan'], skills: S('ruse', 'ruse', 'knowledge'), chainFrom: 'sword', chainTo: 'axe', art: 'banners under lightning' },
  { id: 'c2-units-bow', chapter: 2, colour: 'red', units: 2, regions: ['gondor', 'mordor'], skills: S('ruse', 'ruse', 'ruse'), chainFrom: 'bow', art: 'a battle under a burning sky' },
  { id: 'c2-units-orc', chapter: 2, colour: 'red', units: 2, regions: ['lindon', 'rohan'], skills: S('ruse', 'strength', 'courage'), art: 'an orc charging' },
  { id: 'c2-units', chapter: 2, colour: 'red', units: 2, regions: ['arnor', 'rhovanion'], skills: S('courage', 'courage', 'leadership'), art: 'a golden sunset over the plain' },

  // ── Chapter 3 (23) ────────────────────────────────────────────────────────────────────────────────────
  { id: 'c3-coins-chest', chapter: 3, colour: 'yellow', gain: 5, skills: S('ruse', 'ruse', 'courage'), chainFrom: 'chest', art: 'a hoard of treasure' },
  { id: 'c3-coins', chapter: 3, colour: 'yellow', gain: 5, skills: S('ruse', 'leadership', 'knowledge'), art: 'a hoard of treasure' },
  { id: 'c3-quest-campfire', chapter: 3, colour: 'blue', rings: 2, skills: S('ruse', 'strength', 'strength', 'strength'), chainFrom: 'campfire', art: 'Gollum in the dark' },
  { id: 'c3-quest-fish', chapter: 3, colour: 'blue', rings: 2, skills: S('ruse', 'ruse', 'courage', 'courage'), chainFrom: 'fish', art: 'Gollum in the dark' },
  { id: 'c3-quest-scroll', chapter: 3, colour: 'blue', rings: 2, skills: S('ruse', 'ruse', 'ruse', 'courage'), chainFrom: 'scroll', art: 'Gollum in the dark' },
  { id: 'c3-quest-two', chapter: 3, colour: 'blue', rings: 2, skills: S('strength', 'strength', 'leadership'), art: 'Gollum in the dark' },
  { id: 'c3-quest-three', chapter: 3, colour: 'blue', rings: 3, coins: 3, art: 'Gollum in the dark' },
  { id: 'c3-wizards-map', chapter: 3, colour: 'green', race: 'wizards', skills: S('ruse', 'ruse', 'leadership', 'leadership'), chainFrom: 'map', art: 'the grey wizard with his staff' },
  { id: 'c3-wizards', chapter: 3, colour: 'green', race: 'wizards', skills: S('strength', 'strength', 'leadership', 'knowledge'), art: 'the white wizard' },
  { id: 'c3-ents', chapter: 3, colour: 'green', race: 'ents', skills: S('strength', 'strength', 'knowledge', 'knowledge'), art: 'an ent in a green wood' },
  { id: 'c3-ents-acorn', chapter: 3, colour: 'green', race: 'ents', skills: S('courage', 'courage', 'leadership', 'knowledge'), chainFrom: 'acorn', art: 'an ent by a lake' },
  { id: 'c3-units-orchelm', chapter: 3, colour: 'red', units: 3, regions: ['enedwaith', 'rohan'], skills: S('strength', 'strength', 'courage', 'courage'), chainFrom: 'orcHelm', art: 'a burning city' },
  { id: 'c3-units-axe', chapter: 3, colour: 'red', units: 3, regions: ['gondor', 'arnor'], skills: S('ruse', 'strength', 'leadership', 'leadership', 'knowledge'), chainFrom: 'axe', art: 'banners in the mountains' },
  { id: 'c3-units-storm', chapter: 3, colour: 'red', units: 3, regions: ['rhovanion', 'mordor'], skills: S('ruse', 'strength', 'strength', 'courage', 'courage'), art: 'an army in a storm' },
  { id: 'c3-units-towers', chapter: 3, colour: 'red', units: 3, regions: ['lindon', 'mordor'], skills: S('ruse', 'ruse', 'courage', 'knowledge', 'knowledge'), art: 'siege towers' },
  { id: 'c3-units-dragon', chapter: 3, colour: 'red', units: 3, regions: ['rhovanion', 'gondor'], skills: S('ruse', 'ruse', 'ruse', 'leadership', 'leadership'), art: 'a fell beast in the sky' },
  { id: 'c3-units-gate', chapter: 3, colour: 'red', units: 3, regions: ['enedwaith', 'arnor'], skills: S('ruse', 'ruse', 'courage', 'courage'), art: 'a broken gate in the fire' },
  { id: 'c3-maneuver-axe', chapter: 3, colour: 'purple', maneuvers: ['loseCoin', 'move', 'move'], skills: S('ruse', 'strength', 'courage', 'knowledge'), art: 'an orc with an axe' },
  { id: 'c3-maneuver-gate', chapter: 3, colour: 'purple', maneuvers: ['removeUnit', 'loseCoin', 'loseCoin'], skills: S('courage', 'courage', 'courage', 'leadership'), art: 'an orc captain at a gate' },
  { id: 'c3-maneuver-spear', chapter: 3, colour: 'purple', maneuvers: ['removeUnit', 'removeUnit', 'loseCoin'], skills: S('strength', 'courage', 'knowledge', 'knowledge'), art: 'a spear through a barricade' },
  { id: 'c3-maneuver-peaks', chapter: 3, colour: 'purple', maneuvers: ['removeUnit', 'move', 'move'], skills: S('strength', 'strength', 'strength', 'knowledge'), art: 'riders on the snowy peaks' },
  { id: 'c3-maneuver-ram', chapter: 3, colour: 'purple', maneuvers: ['removeUnit', 'loseCoin', 'move'], skills: S('strength', 'strength', 'leadership'), art: 'a battering ram' },
  { id: 'c3-maneuver-march', chapter: 3, colour: 'purple', maneuvers: ['move', 'move', 'move'], skills: S('courage', 'courage', 'leadership', 'knowledge'), art: 'an army on the march' },
]

export const CARDS: Record<string, Card> = Object.fromEntries(CARDS_LIST.map(c => [c.id, c]))
export const CHAPTER_CARDS: Record<Chapter, Card[]> = {
  1: CARDS_LIST.filter(c => c.chapter === 1),
  2: CARDS_LIST.filter(c => c.chapter === 2),
  3: CARDS_LIST.filter(c => c.chapter === 3),
}

export const LANDMARKS_LIST: Landmark[] = [
  { id: 'baradDur', name: 'Barad-dûr', region: 'mordor', skills: S('courage', 'courage', 'courage', 'leadership', 'leadership', 'knowledge'), costConfirmed: true, effects: [{ kind: 'fromDiscard' }] },
  { id: 'bree', name: 'Bree', region: 'arnor', units: 2, skills: S('ruse', 'strength', 'courage', 'leadership', 'knowledge'), costConfirmed: false, effects: [{ kind: 'moves', n: 2 }] },
  { id: 'erebor', name: 'Erebor', region: 'rhovanion', skills: S('strength', 'strength', 'leadership', 'knowledge', 'knowledge'), costConfirmed: false, effects: [{ kind: 'coins', n: 5 }, { kind: 'moves', n: 1 }] },
  { id: 'greyHavens', name: 'Grey Havens', region: 'lindon', skills: S('ruse', 'courage', 'leadership', 'knowledge', 'knowledge'), costConfirmed: false, effects: [{ kind: 'raceTokens' }] },
  { id: 'helmsDeep', name: "Helm's Deep", region: 'rohan', units: 3, skills: S('strength', 'strength', 'courage', 'courage', 'leadership'), costConfirmed: false, effects: [] },
  { id: 'isengard', name: 'Isengard', region: 'enedwaith', skills: S('ruse', 'ruse', 'leadership', 'knowledge', 'knowledge'), costConfirmed: false, effects: [{ kind: 'discardGrey' }, { kind: 'quest', n: 1 }] },
  { id: 'minasTirith', name: 'Minas Tirith', region: 'gondor', units: 1, skills: S('courage', 'courage', 'leadership', 'leadership', 'knowledge'), costConfirmed: false, effects: [{ kind: 'quest', n: 2 }] },
]
export const LANDMARKS: Record<string, Landmark> = Object.fromEntries(LANDMARKS_LIST.map(l => [l.id, l]))

export const RACES: Race[] = ['elves', 'ents', 'hobbits', 'humans', 'dwarves', 'wizards']

export const TOKENS_LIST: AllianceToken[] = [
  { id: 'elvesYellowAgain', race: 'elves', text: 'When you play a Yellow card, take another turn after this one.' },
  { id: 'elvesRedAnyRegion', race: 'elves', text: 'When you play a Red card, you may place its Units in any one of the 7 regions.' },
  { id: 'elvesAnySkill', race: 'elves', text: 'Once a turn, use any Skill.' },
  { id: 'dwarvesLandmarkNoExtra', race: 'dwarves', text: 'When you take a Landmark, ignore the extra Coin cost.' },
  { id: 'dwarvesLandmarkAgain', race: 'dwarves', text: 'When you take a Landmark, take another turn after this one.' },
  { id: 'dwarvesGreenMoves', race: 'dwarves', text: 'When you play a Green card, also make 2 movements.' },
  { id: 'hobbitsEagle', race: 'hobbits', text: 'The Eagle: a Race symbol that counts as 1 of the 6 for the Support of the Races.' },
  { id: 'hobbitsBlueUnit', race: 'hobbits', text: 'When you play a Blue card, also place 1 Unit in any region.' },
  { id: 'hobbitsChainCoins', race: 'hobbits', text: 'When you play a card through its chaining symbol, take 3 Coins.' },
  { id: 'humansYellowQuest', race: 'humans', text: 'When you play a Yellow card, also move 1 space on the Quest of the Ring.' },
  { id: 'humansRedExtra', race: 'humans', text: 'When you play a Red card, place 1 more Unit in the chosen region.' },
  { id: 'humansDiscardDouble', race: 'humans', text: 'When you discard a card, take twice the Coins (2, 4 or 6).' },
  { id: 'entsAgain', race: 'ents', text: 'Take another turn after this one.' },
  { id: 'entsRemoveFortress', race: 'ents', text: "Remove 1 enemy Fortress from any region and return it to your opponent." },
  { id: 'entsThreeActions', race: 'ents', text: 'Three times, choose: remove 1 enemy Unit, your opponent loses 1 Coin, or make 1 movement.' },
  { id: 'wizardsQuest', race: 'wizards', text: 'Move 2 spaces on the Quest of the Ring.' },
  { id: 'wizardsUnits', race: 'wizards', text: 'Place 2 Units in 1 region, or 1 Unit in each of 2 regions.' },
  { id: 'wizardsFromDiscard', race: 'wizards', text: 'Take all the cards in the discard, secretly choose 1, and play it for free.' },
]
export const TOKENS: Record<TokenPower, AllianceToken> = Object.fromEntries(TOKENS_LIST.map(t => [t.id, t])) as Record<TokenPower, AllianceToken>
/** Ents and Wizards tokens act once, when taken; the rest last the game. */
export const ONCE_TOKENS: TokenPower[] = ['entsAgain', 'entsRemoveFortress', 'entsThreeActions', 'wizardsQuest', 'wizardsUnits', 'wizardsFromDiscard']

export const REGIONS: Region[] = ['lindon', 'arnor', 'rhovanion', 'enedwaith', 'rohan', 'gondor', 'mordor']
export const REGION_NAMES: Record<Region, string> = {
  lindon: 'Lindon', arnor: 'Arnor', rhovanion: 'Rhovanion', enedwaith: 'Enedwaith', rohan: 'Rohan', gondor: 'Gondor', mordor: 'Mordor',
}
/** The board's connections (rulebook p. 7). */
export const CONNECTIONS: [Region, Region][] = [
  ['lindon', 'arnor'], ['arnor', 'rhovanion'], ['arnor', 'enedwaith'],
  ['enedwaith', 'rhovanion'], ['enedwaith', 'rohan'], ['enedwaith', 'gondor'],
  ['rohan', 'rhovanion'], ['rohan', 'gondor'], ['rohan', 'mordor'], ['gondor', 'mordor'],
]
export const adjacent = (a: Region, b: Region) => CONNECTIONS.some(([x, y]) => (x === a && y === b) || (x === b && y === a))

export const UNITS_EACH = 15
export const FORTRESSES_EACH = 7
/** Quest of the Ring: each character's steps to the end (Frodo and Sam to Mount Doom; the Nazgûl to Frodo and Sam). */
export const QUEST_END = 14
/** Bonus spaces, the same for both characters, counted in steps from each one's start. */
export const QUEST_BONUSES: { at: number; kind: 'coin' | 'unit' | 'again' | 'removeFortress' }[] = [
  { at: 3, kind: 'coin' }, { at: 6, kind: 'unit' }, { at: 9, kind: 'again' }, { at: 12, kind: 'removeFortress' },
]
export const START_COINS: Record<'fellowship' | 'sauron', number> = { fellowship: 3, sauron: 2 }
export const START_UNITS: { fellowship: Region; sauron: Region; n: number } = { fellowship: 'arnor', sauron: 'mordor', n: 2 }

export const SKILLS: Skill[] = ['ruse', 'strength', 'courage', 'knowledge', 'leadership']
export const TOKEN_IDS: TokenPower[] = TOKENS_LIST.map(t => t.id)
export const tokensOf = (race: Race) => TOKENS_LIST.filter(t => t.race === race).map(t => t.id)
