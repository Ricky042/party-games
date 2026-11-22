// DC's delegated tap sound: one capture-phase click listener plays the cue named by the nearest button's `data-sfx`
// (default 'tap'; 'none' keeps a control silent because it plays its own; `data-sfx-ignore` silences a whole subtree, the labs' chrome).
import { useEffect } from 'react'
import { sfxCueFor } from '../../audio/tapSfx'
import { dcCue } from './sound'

let mounted = 0
const onClick = (e: MouseEvent) => {
  const name = sfxCueFor(e.target as Element | null)
  if (name) dcCue(name)
}

/** Mount at the DC screens' root. One listener serves however many roots are mounted at once. */
export function useDcSfx(): void {
  useEffect(() => {
    if (mounted++ === 0) document.addEventListener('click', onClick, true)
    return () => { if (--mounted === 0) document.removeEventListener('click', onClick, true) }
  }, [])
}
