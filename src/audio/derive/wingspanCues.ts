// Every cue name the Wingspan Pocket pack has: the contract between the state watcher (wingspanSounds.ts, mounted as
// WingspanAudio) and the pack that makes the sound. A test checks the pack has each one. Add a name here and in the
// pack together.

export const WINGSPAN_UI_CUES = [
  'tap', 'select', 'sheetOpen', 'sheetClose', 'back', 'nope', 'join', 'leave', 'playAgain',
] as const

export const WINGSPAN_PLAY_CUES = [
  // a Pokémon joins the Party: one voice for each kind of ground it lives on (its first type, which is public)
  'catchSky', 'catchWater', 'catchEarth',
  // items and cards
  'item', 'drawCard', 'discard', 'clearItems', 'reshuffle',
  // eggs and training
  'egg', 'eggLost', 'train',
  // Moves and the Hunt
  'power', 'huntWin', 'huntMiss',
  // turns and rounds
  'yourTurn', 'pass', 'roundEnd', 'finalRound',
] as const

export const WINGSPAN_SCORE_CUES = ['startGame', 'win', 'lose'] as const

export const WINGSPAN_BEDS = ['grove'] as const

export const WINGSPAN_ALL_CUES: string[] = [...WINGSPAN_UI_CUES, ...WINGSPAN_PLAY_CUES, ...WINGSPAN_SCORE_CUES]
