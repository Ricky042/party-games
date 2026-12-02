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
]

export const tutorialFor = (id: string) => TUTORIALS.find(e => e.id === id)

export const partHash = (id: string, part: number) => (part === 1 ? `#/tutorials/${id}` : `#/tutorials/${id}/${part}`)

/** '#/tutorials/dc/2' → { id: 'dc', part: 2 }; the list itself ('#/tutorials') → null. */
export function parseTutorialHash(hash: string): { id: string; part: number } | null {
  const m = /^#\/tutorials\/([a-z0-9-]+)(?:\/(\d+))?/.exec(hash)
  return m ? { id: m[1], part: m[2] ? Number(m[2]) : 1 } : null
}
