// Every cue name the Harmonies pack has: the contract between the screens (and the state watcher, harmoniesSounds.ts)
// and the pack that makes the sound. A test checks the pack has each one. Add a name here and in the pack together.

import type { TokenColour } from '../../types/harmonies'

export const HM_TOKENS: readonly TokenColour[] = ['water', 'field', 'trunk', 'foliage', 'mountain', 'building']

export const HARMONIES_UI_CUES = [
  'tap', 'select', 'toggle', 'sheetOpen', 'sheetClose', 'back', 'undo', 'nope',
  'join', 'leave', 'playAgain',
] as const

export const HARMONIES_PLAY_CUES = [
  // the dishes and the tokens: each kind of token has a sound of its own; a token set on another clicks as it seats
  'dish', ...HM_TOKENS.map(t => `place:${t}` as const), 'stack', 'putBack', 'refill',
  // the animal cards and the spirits
  'cardTake', 'cube', 'cardDone', 'spiritKeep',
  // the turns
  'yourTurn', 'turnPass', 'lastRound',
] as const

export const HARMONIES_SCORE_CUES = ['startGame', 'tallyRow', 'win', 'lose', 'soloEnd'] as const

export const HARMONIES_BEDS = ['meadow'] as const

export const HARMONIES_ALL_CUES: string[] = [...HARMONIES_UI_CUES, ...HARMONIES_PLAY_CUES, ...HARMONIES_SCORE_CUES]
