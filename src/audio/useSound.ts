// How a screen plays a sound: const { cue, haptic } = useSound('dc'); cue('yourTurn'). The game's own pack plays it;
// only a game with no pack of its own falls back to the shared one. Plain functions are also exported for code that isn't a component.

import { useEffect, useMemo } from 'react'
import { armAudio, hasPack, playCue, registerPack, startAmbience, stopAmbience } from './engine'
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

/** A looping bed for as long as a screen is up (the Nile's water and night air under Duel). It starts once sound is unlocked
 *  (the first tap), stops when the screen goes away, and plays on the Ambience volume. */
export function useAmbience(packId: string, name: string, on = true) {
  useEffect(() => {
    if (!on) return
    startAudio()
    let live = true
    const tryStart = () => { if (live) startAmbience(packId, name) }
    void loadPack(packId).then(tryStart)
    const retry = () => { window.setTimeout(tryStart, 60) }
    window.addEventListener('pointerdown', retry, { passive: true })
    return () => {
      live = false
      window.removeEventListener('pointerdown', retry)
      stopAmbience(packId, name)
    }
  }, [packId, name, on])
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
