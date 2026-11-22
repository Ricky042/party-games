// DC's one sound helper. Screens and beats ask for a cue by name; the set being played (base, Blackest Night, Justice League
// Dark, War of Light) picks a version of it when the pack has one (`name@bn`), so call sites never fork. Sound waits for
// the first tap, and nothing here plays on first render or reload (dcAuto's start-up gate, the room sets below).

import { cue, startAudio } from '../../audio/useSound'
import { hasCue } from '../../audio/engine'
import type { CueOpts } from '../../audio/types'
import type { DcFlavour } from '../../audio/derive/dcCues'

let flavour: DcFlavour = 'base'
let mountedAt = 0
const fired = new Set<string>()

/** Listen for the first taps that let sound play (once per page). */
export function armSound() {
  startAudio()
}

export function setDcFlavour(f: DcFlavour) {
  flavour = f
  // War of Light plays recorded instruments: fetch its core ones now (after the first tap), so its cues rarely need a stand-in
  if (f === 'wol') void import('../../audio/packs/dcWol').then(m => m.wantWol()).catch(() => {})
}

/** DcAudio calls this on mount: dcAuto stays quiet for the first moments, so a reload never plays what was already shown. */
export function markDcMounted() {
  mountedAt = Date.now()
  fired.clear()
}

export const dcReady = () => mountedAt > 0 && Date.now() - mountedAt > 1200

/** Play a DC cue: `name@<set>` if the pack has it, else `name`. */
export function dcCue(name: string, opts?: CueOpts) {
  if (flavour !== 'base' && hasCue('dc', `${name}@${flavour}`)) return cue('dc', `${name}@${flavour}`, opts)
  return cue('dc', name, opts)
}

/** A sound a screen or overlay plays as it appears: dropped in the first moments after mount (a reload), and once per `key`. */
export function dcAuto(name: string, key: string, opts?: CueOpts) {
  if (!dcReady() || fired.has(key)) return false
  fired.add(key)
  return dcCue(name, opts)
}

/** Rooms whose lobby this phone watched, and rooms whose play it watched: the opening, the draft and the final count play
 *  only for a phone that was there, never for one that opens the room later. */
export const lobbySeen = new Set<string>()
const played = new Set<string>()
export const markPlaying = (room: string) => { played.add(room) }
export const sawPlay = (room: string) => played.has(room)

/** `turn`: your turn; `call`: something to answer (kept for the call sites that haven't moved to dcCue). */
export function chime(kind: 'turn' | 'call') {
  dcCue(kind === 'turn' ? 'yourTurn' : 'call')
}
