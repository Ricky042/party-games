// The generic tap sound for Tend: one capture-phase click listener on the document. `data-sfx="<cue>"` plays that cue at once,
// `data-sfx="none"` is silent, `data-sfx-ignore` marks lab chrome. A plain button plays 'tap' after a tick, unless a tendCue
// fired during the same click (the document capture listener runs before React's handlers, which run synchronously, so a
// move's own sound replaces the tap without marking every cell).
import { useEffect } from 'react'
import { sfxCueFor, type SfxNode } from '../../audio/tapSfx'
import { TEND_ALL_CUES } from '../../audio/derive/tendCues'
import { tendCue, tendCuesFired } from './sound'

let mounted = 0
const valid = new Set(TEND_ALL_CUES)

export function onTendClick(e: MouseEvent) {
  try {
    const target = e.target as Element | null
    const name = sfxCueFor(target)
    if (!name || !valid.has(name)) return
    let own = false
    for (let el: SfxNode | null | undefined = target as SfxNode | null; el; el = el.parentElement) if (el.dataset?.sfx !== undefined) { own = true; break }
    if (own) { tendCue(name); return }
    const before = tendCuesFired()
    setTimeout(() => { if (tendCuesFired() === before) tendCue(name) }, 0)
  } catch { /* never break a click */ }
}

/** Mount in TendAudio. One listener serves however many are mounted. */
export function useTendSfx(): void {
  useEffect(() => {
    if (mounted++ === 0) document.addEventListener('click', onTendClick, true)
    return () => { if (--mounted === 0) document.removeEventListener('click', onTendClick, true) }
  }, [])
}
