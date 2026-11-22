// Every cue name the Home pack has: the contract between the app's own screens (Home, All games, Create and Join room,
// Open rooms, the You and What's new sheets) and the pack that makes them. A screen may only play a name from this list
// (a test checks the pack has each one). Add a name here and in the pack together.

export const HOME_UI_CUES = ['tap', 'back', 'chip', 'sheetIn', 'sheetOut', 'error', 'codeKey', 'codeDelete'] as const

export const HOME_PLAY_CUES = [
  // Home's table
  'boxPick', 'seeAll', 'bannerPick', 'codeFound', 'codeMissing', 'rejoinOffer', 'whatsNew',
  // Open rooms
  'roomsOpen', 'roomAppear', 'roomGone', 'ticketPick',
  // into a room
  'created', 'joined', 'watch',
] as const

export const HOME_SCORE_CUES = ['homeAgain'] as const

export const HOME_CUES = [...HOME_UI_CUES, ...HOME_PLAY_CUES, ...HOME_SCORE_CUES] as const
export type HomeCue = (typeof HOME_CUES)[number]

/** The six code boxes climb F major pentatonic, one step a character (F G A C D F): the semitones above F5 for box `i`
 *  (0-based), passed as the codeKey cue's pitch option. A full code ends on the octave, where codeFound resolves. */
const CODE_STEPS = [0, 2, 4, 7, 9, 12]
export function codeKeyPitch(i: number): number {
  return CODE_STEPS[Math.max(0, Math.min(CODE_STEPS.length - 1, i))]
}
