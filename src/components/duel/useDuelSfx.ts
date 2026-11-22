// The generic tap sound for 7 Wonders Duel: one delegated capture-phase click listener per screen root plays the cue
// named by the nearest button's `data-sfx` (default 'tap'). `data-sfx="none"` keeps a control silent (it plays its own).
import { useEffect } from 'react'
import { cue } from '../../audio/useSound'
import { sfxCueFor } from '../../audio/tapSfx'

export { sfxCueFor } from '../../audio/tapSfx'
export type { SfxNode } from '../../audio/tapSfx'

let mounted = 0
const onClick = (e: MouseEvent) => {
  const name = sfxCueFor(e.target as Element | null)
  if (name) cue('duel', name)
}

/** Mount at a Duel screen root. One listener serves however many roots are mounted at once. */
export function useDuelSfx(): void {
  useEffect(() => {
    if (mounted++ === 0) document.addEventListener('click', onClick, true)
    return () => { if (--mounted === 0) document.removeEventListener('click', onClick, true) }
  }, [])
}

/** Rooms whose lobby this phone has stood in this session: when the table opens on one of them the game has just started (never a reload). */
export const lobbySeen = new Set<string>()
