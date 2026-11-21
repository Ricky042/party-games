// The DC chime (the user's request, #237) now runs on the shared audio engine in src/audio/: your turn starting, an
// attack on its way to you, a question for you that you didn't cause. These two names stay so DC's call sites don't change.

import { cue, startAudio } from '../../audio/useSound'

/** Listen for the first taps that let sound play (once per page). */
export function armSound() {
  startAudio()
}

/** `turn`: your turn (three rising notes); `call`: something to answer (two quick notes, higher). */
export function chime(kind: 'turn' | 'call') {
  cue('dc', kind === 'turn' ? 'yourTurn' : 'call')
}
