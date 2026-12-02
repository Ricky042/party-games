// One sound root for any game whose pack is written on the pattern Tend set (components/tend/sound.ts, useTendSfx.ts):
// a cue helper that never throws, a once-per-key sound for things a screen shows as it appears (silent for the first
// 1200 ms after mount, so a reload plays nothing), and one capture-phase click listener that reads `data-sfx`.
// A plain button plays 'tap' unless one of the game's cues fired during the same click.
//
//   const hm = makeGameSound('harmonies', HARMONIES_ALL_CUES)
//   hm.cue('place'); hm.auto('yourTurn', `turn-${round}`); hm.useRoot()  // in the game's audio root

import { useEffect } from 'react'
import { cue as engineCue } from './useSound'
import { sfxCueFor, type SfxNode } from './tapSfx'
import type { CueOpts } from './types'

export interface GameSound {
  packId: string
  /** Play a cue now. */
  cue: (name: string, opts?: CueOpts) => void
  /** Play a cue a screen plays as it appears: once per key, and never in the first 1200 ms after the root mounted. */
  auto: (name: string, key: string, opts?: CueOpts) => boolean
  /** Forget the once-per-key sounds (a new game in the same room). */
  resetKeys: () => void
  /** Whether the root has been up long enough for `auto` to play. */
  ready: () => boolean
  /** Mount once in the game's audio root: the tap listener and the start-up gate. */
  useRoot: () => void
  /** The click handler the root installs (exported for tests). */
  onClick: (e: { target: EventTarget | null }) => void
  /** Replace the engine's cue (tests). */
  setPlayer: (fn: ((packId: string, name: string, opts?: CueOpts) => unknown) | null) => void
}

export function makeGameSound(packId: string, allCues: readonly string[]): GameSound {
  const valid = new Set(allCues)
  let play: (packId: string, name: string, opts?: CueOpts) => unknown = engineCue
  let fired = 0
  let mounts = 0
  let mountedAt = 0
  const keys = new Set<string>()

  const cue = (name: string, opts?: CueOpts) => {
    fired++
    try { play(packId, name, opts) } catch { /* sound is never worth a broken screen */ }
  }
  const ready = () => mountedAt > 0 && Date.now() - mountedAt >= 1200
  const auto = (name: string, key: string, opts?: CueOpts) => {
    if (!ready() || keys.has(key)) return false
    keys.add(key)
    cue(name, opts)
    return true
  }

  const onClick = (e: { target: EventTarget | null }) => {
    try {
      const target = e.target as unknown as SfxNode | null
      const name = sfxCueFor(target)
      if (!name || !valid.has(name)) return
      let own = false
      for (let el: SfxNode | null | undefined = target; el; el = el.parentElement) if (el.dataset?.sfx !== undefined) { own = true; break }
      if (own) { cue(name); return }
      const before = fired
      setTimeout(() => { if (fired === before) cue(name) }, 0)
    } catch { /* never break a click */ }
  }

  function useRoot() {
    useEffect(() => {
      if (mounts++ === 0) {
        mountedAt = Date.now()
        keys.clear()
        document.addEventListener('click', onClick, true)
      }
      return () => {
        if (--mounts <= 0) {
          mounts = 0
          mountedAt = 0
          keys.clear()
          document.removeEventListener('click', onClick, true)
        }
      }
    }, [])
  }

  return {
    packId, cue, auto, ready, useRoot, onClick,
    resetKeys: () => { keys.clear() },
    setPlayer: fn => { play = fn ?? engineCue },
  }
}
