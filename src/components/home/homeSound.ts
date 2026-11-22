// Home's sound (the lamplit games room: Home, All games, Create and Join room, Open rooms, the You and What's new sheets).
// Screens play a moment with homeCue(name); every other tap plays the nearest button's `data-sfx`, else 'tap'. A tap
// whose handler already played a moment (a box picked, Back, a ticket) stays quiet: a capture listener opens each click,
// React's handlers run, and a bubble listener on the document (after React's root) plays the tap only if nothing was
// claimed. The pack is packs/home.ts; the cue names are derive/homeCues.ts.

import { useEffect } from 'react'
import { cue, useAmbience } from '../../audio/useSound'
import { canPlay } from '../../audio/engine'
import { sfxCueFor } from '../../audio/tapSfx'
import type { CueOpts } from '../../audio/types'
import type { HomeCue } from '../../audio/derive/homeCues'

let claimed = false

/** Play one of Home's moments (and keep this click's generic tap quiet). */
export function homeCue(name: HomeCue, opts?: CueOpts) {
  claimed = true
  return cue('home', name, opts)
}

const open = () => { claimed = false }
const close = (e: MouseEvent) => {
  if (claimed) { claimed = false; return }
  const name = sfxCueFor(e.target as Element | null)
  if (name) cue('home', name)
}

let mounted = 0
let bankWanted = false

/** Mount once at Home's root. `bed` is the lamplight ambience (off where a game's own world takes over, like Tend's create). */
export function useHomeSound(bed: boolean) {
  useEffect(() => {
    // back at Home with sound already running (from a game, a lab): the lamp's chord. Never on a first load or a reload,
    // where nothing has been tapped yet.
    if (canPlay()) homeCue('homeAgain')
    claimed = false
    if (!bankWanted) {
      bankWanted = true
      void import('../../audio/packs/home').then(m => m.wantHome())
    }
    if (mounted++ === 0) {
      document.addEventListener('click', open, true)
      document.addEventListener('click', close, false)
    }
    return () => {
      if (--mounted === 0) {
        document.removeEventListener('click', open, true)
        document.removeEventListener('click', close, false)
      }
    }
  }, [])
  useAmbience('home', 'lamplight', bed)
}
