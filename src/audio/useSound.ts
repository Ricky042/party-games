// How a screen plays a sound: const { cue, haptic } = useSound('dc'); cue('yourTurn'). The game's own pack is tried
// first, then the shared one. Plain functions are also exported for code that isn't a component.

import { useMemo } from 'react'
import { armAudio, hasPack, playCue, registerPack } from './engine'
import { haptic } from './haptics'
import { sharedPack } from './packs/shared'
import { loadPack } from './packs'
import type { CueOpts, HapticId } from './types'

let started = false
/** Register the shared pack and start listening for the unlocking tap. Safe to call many times. */
export function startAudio() {
  if (started) return
  started = true
  if (!hasPack('shared')) registerPack(sharedPack)
  armAudio()
}

export function cue(packId: string, name: string, opts?: CueOpts) {
  startAudio()
  void loadPack(packId)
  return playCue(packId, name, opts)
}

export function useSound(packId = 'shared') {
  startAudio()
  void loadPack(packId)
  return useMemo(
    () => ({
      cue: (name: string, opts?: CueOpts) => playCue(packId, name, opts),
      haptic: (id: HapticId) => haptic(id),
    }),
    [packId],
  )
}
