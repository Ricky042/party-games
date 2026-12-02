// Every cue name the Middle-earth pack has: the contract between the screens (the beat player, BeatsV2.tsx, through
// lotrSounds.ts) and the pack that makes the sound. A test checks the pack has each one. Add a name here and in the pack
// together.

export const LOTR_UI_CUES = [
  'tap', 'select', 'sheetOpen', 'sheetClose', 'back', 'nope', 'join', 'leave', 'playAgain',
] as const

export const LOTR_PLAY_CUES = [
  // the chapter's cards
  'take', 'discard', 'reveal', 'theirMove',
  // coins
  'coin', 'coinLose',
  // the Quest of the Ring: one footfall per step, on its own side's voice; a bonus space reached
  'stepFellowship', 'stepNazgul', 'bonus',
  // the map
  'units', 'battle', 'march', 'unitLost', 'fortress', 'fortressFalls', 'landmark',
  // the Races
  'keep', 'brazier', 'again',
  // the turns and chapters
  'yourTurn', 'chapter',
] as const

export const LOTR_SCORE_CUES = ['startGame', 'win', 'lose'] as const

export const LOTR_BEDS = ['hearth'] as const

export const LOTR_ALL_CUES: string[] = [...LOTR_UI_CUES, ...LOTR_PLAY_CUES, ...LOTR_SCORE_CUES]
