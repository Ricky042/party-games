// Every game's Learn to play: its parts (each a script with its own saved progress), its rules (the scripted opponent;
// pure, no React) and its kit (the screen and the panel; a lazy chunk). /#/tutorials lists them; /#/tutorials/<id>
// and /#/tutorials/<id>/<part> open one (TutorialRoute). Add a game here and registry.test.ts plays its scripts through.

import type { LotrState } from '../types/lotr'
import type { DcState } from '../types/dc'
import type { DuelState } from '../types/duel'
import type { HarmoniesState } from '../types/harmonies'
import type { TutorialDef, TutorialRules } from './types'
import type { TutorialKit } from './kit'
import { normalizeLotr } from '../utils/lotrLogic'
import { normalizeDc, settleDc } from '../utils/dcLogic'
import { normalizeDuel } from '../utils/duelLogic'
import { normalizeHarmonies } from '../utils/harmoniesLogic'
import { randomStep, seeded } from '../screens/lotrLabScenarios'
import { LOTR_TUTORIAL, TUT_ME, TUT_THEM, priyaMove } from './lotr'
import { LOTR_TUTORIAL_2 } from './lotr2'
import { DC_TUTORIAL, dcMine, dcPriya } from './dc'
import { DC_TUTORIAL_2 } from './dc2'
import { DC_TUTORIAL_BN } from './dcBn'
import { DUEL_TUTORIAL, duelFreePriya, duelMine, duelPriya } from './duel'
import { HARMONIES_TUTORIAL, hmFreePriya, hmMine, hmPriya } from './harmonies'
import { DC_TUTORIAL_WOL } from './dcWol'
import { DC_TUTORIAL_JLD } from './dcJld'
import { DC_TUTORIAL_SR } from './dcSr'
import { HEAT_RULES, HEAT_TUTORIAL, HEAT_TUTORIAL_2 } from './heat'
import { TEND_RULES, TEND_TUTORIAL, TEND_TUTORIAL_2 } from './tend'
import { SKULL_RULES, SKULL_TUTORIAL } from './skull'
import { SPYFALL_RULES, SPYFALL_TUTORIAL } from './spyfall'
import { TRB_RULES, TWO_ROOMS_TUTORIAL } from './twoRooms'
import { FAKE_ARTIST_RULES, FAKE_ARTIST_TUTORIAL } from './fakeArtist'
import { WHAT_ON_EARTH_RULES, WHAT_ON_EARTH_TUTORIAL } from './whatOnEarth'
import { BOTC_TUTORIAL, BOTC_TUTORIAL_2, BOTC_TUTORIAL_3, BOTC_RULES } from './botc'
import { BOTC_TUTORIAL_BMR } from './botcBmr'
import { PREY_TUTORIAL, PREY_RULES } from './botcPrey'

export interface TutorialPart { label: string; note: string; def: TutorialDef<any> }
export interface TutorialEntry {
  /** the game's id in design/games.ts */
  id: string
  parts: TutorialPart[]
  rules: TutorialRules<any>
  kit: () => Promise<{ default: TutorialKit<any> }>
}

const freeRng = seeded(29)
export const LOTR_RULES: TutorialRules<LotrState> = {
  bot: priyaMove,
  // after the tutorial Priya plays on by herself, as the lab's other seat does
  freeBot: st => {
    if (st.phase !== 'playing') return null
    const s = st.steps[0]
    return (s ? s.by === TUT_THEM : st.turn === TUT_THEM) ? randomStep(st, freeRng) : null
  },
  myMove: st => st.turn === TUT_ME && !st.steps.length,
  normalize: normalizeLotr as (raw: unknown) => LotrState,
  ended: st => st.phase === 'ended',
  watchHint: 'Priya is about to move.',
}

export const DC_RULES: TutorialRules<DcState> = {
  bot: dcPriya,
  freeBot: dcPriya,
  myMove: dcMine,
  normalize: normalizeDc as (raw: unknown) => DcState,
  ended: st => st.phase === 'ended',
  watchHint: 'Priya is about to play.',
  tidy: settleDc,
}

export const DUEL_RULES: TutorialRules<DuelState> = {
  bot: duelPriya,
  freeBot: duelFreePriya,
  myMove: duelMine,
  normalize: normalizeDuel,
  ended: st => st.phase === 'ended',
  watchHint: 'Priya is about to move.',
}

export const HARMONIES_RULES: TutorialRules<HarmoniesState> = {
  bot: hmPriya,
  freeBot: hmFreePriya,
  myMove: hmMine,
  normalize: normalizeHarmonies,
  ended: st => st.phase === 'ended',
  watchHint: 'Priya is about to play.',
}

export const TUTORIALS: TutorialEntry[] = [
  {
    id: 'botc',
    rules: BOTC_RULES,
    kit: () => import('./kits/botc'),
    parts: [
      { label: 'Part one: your role, the first night and day', note: 'The role card, a Fortune Teller’s first night, a vote that falls short and one that puts a player on the block, and the execution.', def: BOTC_TUTORIAL },
      { label: 'Part two: the second night', note: 'A death at dawn, using what you have learned, and nominating and executing the Demon.', def: BOTC_TUTORIAL_2 },
      { label: 'Part three: the Imp’s side', note: 'You are the Demon: your team and bluffs, keeping quiet by day, and choosing a victim.', def: BOTC_TUTORIAL_3 },
      { label: 'Part four: Bad Moon Rising', note: 'What is different: crueller Demons and the Exorcist, who stops a kill by naming the Demon.', def: BOTC_TUTORIAL_BMR },
    ],
  },
  {
    id: 'prey',
    rules: PREY_RULES,
    kit: () => import('./kits/botc'),
    parts: [
      { label: 'Part one: neuromods', note: 'Minting and installing tiers, auditing a player, the Nightmare hunting the highest tier, and an heir.', def: PREY_TUTORIAL },
    ],
  },
  {
    id: 'lotr',
    rules: LOTR_RULES,
    kit: () => import('./kits/lotr'),
    parts: [
      { label: 'Part one: the basics', note: 'Chapter I: the three ways to win, taking and paying for cards, units, the Quest.', def: LOTR_TUTORIAL },
      { label: 'Part two: chapters II and III', note: 'Chains, Alliance tokens, a Landmark, purple cards, the danger strip, and a win.', def: LOTR_TUTORIAL_2 },
    ],
  },
  {
    id: 'dc',
    rules: DC_RULES,
    kit: () => import('./kits/dc'),
    parts: [
      { label: 'Part one: the basics', note: 'The base set’s turn, buying, blocking an attack; then what Justice League Dark changes.', def: DC_TUTORIAL },
      { label: 'Part two: going further', note: 'Locations, destroying, Super-Villains and First Appearances, the end and the count; then Ongoing, Seals, Revert, Weaknesses and Nemeses.', def: DC_TUTORIAL_2 },
      { label: 'Part three: Blackest Night', note: 'Our own expansion: the discard pile as a second hand, Surveil, Threshold, Rise, Black Lanterns and the Crypt.', def: DC_TUTORIAL_BN },
      { label: 'Part four: War of Light', note: 'Our own set of the Lantern Corps: the commander draft, Madness, calling the commander, Undying, Devour into the Crypt, Tithe and Delirium.', def: DC_TUTORIAL_WOL },
      { label: 'Part five: Justice League Dark', note: 'A whole short game in the night set: keeping a character, paying for a Surge, an Ongoing Defense, blocking an attack, and defeating the last Nemesis.', def: DC_TUTORIAL_JLD },
      { label: 'Part six: Saltroad', note: 'Our own desert world: the Master draft and a Vow, hitching into the Caravan, Mirages, Trail and Align, Inscribing Omens into Legend, the Reserve, and a Calamity with its Omen toll.', def: DC_TUTORIAL_SR },
    ],
  },
  {
    id: 'duel',
    rules: DUEL_RULES,
    kit: () => import('./kits/duel'),
    parts: [
      { label: 'Part one: Age I', note: 'Taking cards, goods and coins, the war, science, building a Wonder and buying goods, selling a card.', def: DUEL_TUTORIAL },
    ],
  },
  {
    id: 'harmonies',
    rules: HARMONIES_RULES,
    kit: () => import('./kits/harmonies'),
    parts: [
      { label: 'Part one: two turns', note: 'A dish, water and fields, an animal card and its habitat, stacking a tree and a mountain.', def: HARMONIES_TUTORIAL },
    ],
  },
  {
    id: 'heat',
    rules: HEAT_RULES,
    kit: () => import('./kits/heat'),
    parts: [
      { label: 'Part one: a round', note: 'Gear and cards, locking in, the reveal, cooling down, a corner paid in Heat, draw to seven.', def: HEAT_TUTORIAL },
      { label: 'Part two: boost and slipstream', note: 'Stress, adrenaline at the back, a boost’s flip, a slipstream, and what a spin out is.', def: HEAT_TUTORIAL_2 },
    ],
  },
  {
    id: 'tend',
    rules: TEND_RULES,
    kit: () => import('./kits/tend'),
    parts: [
      { label: 'Part one: a round', note: 'Neighbor cards, two Tending cards, tilling and planting, finishing the round.', def: TEND_TUTORIAL },
      { label: 'Part two: the season', note: 'A neighbor’s gift, digging, fishing, selling goods, the Shop, and the first season scored.', def: TEND_TUTORIAL_2 },
    ],
  },
  {
    id: 'skull',
    rules: SKULL_RULES,
    kit: () => import('./kits/skull'),
    parts: [
      { label: 'Part one: a round', note: 'Placing roses and a skull, bidding, passing, flipping your own first, and winning a round.', def: SKULL_TUTORIAL },
    ],
  },
  {
    id: 'fakeArtist',
    rules: FAKE_ARTIST_RULES,
    kit: () => import('./kits/fakeArtist'),
    parts: [
      { label: 'Part one: the basics', note: 'Hold your word, two lines of the drawing, a decoy guess, the vote; then a table as the Fake Artist, typing the guess.', def: FAKE_ARTIST_TUTORIAL },
    ],
  },
  {
    id: 'whatOnEarth',
    rules: WHAT_ON_EARTH_RULES,
    kit: () => import('./kits/whatOnEarth'),
    parts: [
      { label: 'Part one: a turn', note: 'Aliens and Humans, the Earth card and Translator card, marking right answers, skipping, and the turn scored with its boost.', def: WHAT_ON_EARTH_TUTORIAL },
    ],
  },
  {
    id: 'spyfall',
    rules: SPYFALL_RULES,
    kit: () => import('./kits/spyfall'),
    parts: [
      { label: 'Part one: finding the Mole', note: 'Your card, asking questions, calling a vote and catching the Mole; then a round as the Mole, naming the place.', def: SPYFALL_TUTORIAL },
    ],
  },
  {
    id: 'twoRooms',
    rules: TRB_RULES,
    kit: () => import('./kits/twoRooms'),
    parts: [
      { label: 'Part one: three rounds', note: 'Your room and card, the hostage swaps, the clock running out each round, and the reveal.', def: TWO_ROOMS_TUTORIAL },
    ],
  },
]

export const tutorialFor = (id: string) => TUTORIALS.find(e => e.id === id)

export const partHash = (id: string, part: number) => (part === 1 ? `#/tutorials/${id}` : `#/tutorials/${id}/${part}`)

/** '#/tutorials/dc/2' → { id: 'dc', part: 2 }; the list itself ('#/tutorials') → null. */
export function parseTutorialHash(hash: string): { id: string; part: number } | null {
  const m = /^#\/tutorials\/([a-zA-Z0-9-]+)(?:\/(\d+))?/.exec(hash)
  return m ? { id: m[1], part: m[2] ? Number(m[2]) : 1 } : null
}
