// The audio root of a Wingspan Pocket room: mounted once in App above the lobby, the game and the end (outside the
// keyed screen), so the grove runs through all of them. It gives buttons their tap, and plays what each change of the
// room sounds like (derive/wingspanSounds.ts, read from the state alone) on every phone. The first state it sees is
// only the baseline: a reload plays nothing. The game's own screens are not touched.

import { useEffect, useRef } from 'react'
import { useAmbience } from '../../audio/useSound'
import { makeGameSound } from '../../audio/gameSound'
import { WINGSPAN_ALL_CUES } from '../../audio/derive/wingspanCues'
import { wingspanSounds } from '../../audio/derive/wingspanSounds'
import type { WingspanState } from '../../types/wingspan'

export const wsSfx = makeGameSound('wingspan', WINGSPAN_ALL_CUES)

export function WingspanAudio({ st, me }: { st: WingspanState; me: string }) {
  wsSfx.useRoot()
  useAmbience('wingspan', 'grove', st.phase !== 'lobby')
  const prev = useRef<WingspanState | null>(null)
  useEffect(() => {
    const before = prev.current
    prev.current = st
    if (!before || before === st || !wsSfx.ready()) return
    if (before.phase === 'lobby' && st.phase === 'lobby') {
      const a = Object.keys(before.players).length, b = Object.keys(st.players).length
      if (b > a) wsSfx.cue('join')
      else if (b < a) wsSfx.cue('leave')
      return
    }
    for (const o of wingspanSounds(before, st, me)) {
      const play = () => wsSfx.cue(o.cue, { ...(o.gain != null ? { gain: o.gain } : {}), ...(o.pitch ? { pitch: o.pitch } : {}) })
      if (!o.at) play(); else window.setTimeout(play, o.at)
    }
  }, [st, me])
  return null
}
