// The audio root of a Harmonies room: mounted once in App above the lobby, the game and the end (outside the keyed
// screen), so the meadow runs through all of them. It gives buttons their tap, and plays what each change of the table
// sounds like (harmoniesSounds.ts) on every phone. The first state it sees is only the baseline: a reload plays nothing.

import { useEffect, useRef } from 'react'
import { useAmbience } from '../../audio/useSound'
import { makeGameSound } from '../../audio/gameSound'
import { HARMONIES_ALL_CUES } from '../../audio/derive/harmoniesCues'
import { harmoniesSounds } from '../../audio/derive/harmoniesSounds'
import type { HarmoniesState } from '../../types/harmonies'

export const hm = makeGameSound('harmonies', HARMONIES_ALL_CUES)

/** Whether this phone watched the game end (the end screen plays its tally and fanfare only then, never on a reload). */
let sawEnd = false
export const harmoniesSawEnd = () => sawEnd

export function HarmoniesAudio({ st, me }: { st: HarmoniesState; me: string }) {
  hm.useRoot()
  useAmbience('harmonies', 'meadow', st.phase !== 'lobby')
  const prev = useRef<HarmoniesState | null>(null)
  useEffect(() => {
    const before = prev.current
    prev.current = st
    if (!before) { sawEnd = false; return }
    if (before.phase !== 'ended' && st.phase === 'ended') sawEnd = hm.ready()
    if (st.phase === 'lobby') sawEnd = false
    if (!hm.ready()) return
    // a few sounds in one change are spread out a little, as the moves were made
    harmoniesSounds(before, st, me).forEach((o, i) => {
      const play = () => hm.cue(o.cue, o.gain != null ? { gain: o.gain } : undefined)
      if (i === 0) play(); else window.setTimeout(play, i * 110)
    })
  }, [st, me])
  return null
}
