// The audio root of a Middle-earth room: mounted once in App above the lobby and the game (outside the keyed screen), so
// the hearth runs through both. It gives buttons their tap, and plays what isn't a beat: someone joining or leaving,
// the start. The table's own sounds play with its beats (BeatsV2.tsx, through derive/lotrSounds.ts), so the show times
// them; your turn and the end play from the game screen once the beats have played out (useLotrTurnSound). The first
// state it sees is only the baseline: a reload plays nothing.

import { useEffect, useRef } from 'react'
import { useAmbience } from '../../audio/useSound'
import { makeGameSound } from '../../audio/gameSound'
import { LOTR_ALL_CUES } from '../../audio/derive/lotrCues'
import type { LotrState } from '../../types/lotr'

export const lotrSfx = makeGameSound('lotr', LOTR_ALL_CUES)

export function LotrAudio({ st, me }: { st: LotrState; me: string }) {
  lotrSfx.useRoot()
  useAmbience('lotr', 'hearth', st.phase !== 'lobby')
  const prev = useRef<LotrState | null>(null)
  useEffect(() => {
    const before = prev.current
    prev.current = st
    if (!before || !lotrSfx.ready()) return
    if (before.phase === 'lobby' && st.phase === 'lobby') {
      const a = Object.keys(before.players).length, b = Object.keys(st.players).length
      if (b > a) lotrSfx.cue('join')
      else if (b < a) lotrSfx.cue('leave')
    }
    if (before.phase === 'ended' && st.phase === 'lobby') lotrSfx.cue('playAgain')
    if (before.phase === 'lobby' && st.phase === 'playing') lotrSfx.cue('startGame')
  }, [st, me])
  return null
}

/** Your turn, once the beats that brought it have played out (never on a reload); the win or the loss as the end shows. */
export function useLotrTurnSound(gs: LotrState | null, me: string, beating: boolean) {
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (!gs || beating) return
    const was = last.current
    const now = gs.phase === 'ended' ? 'ended' : gs.phase === 'playing' && gs.turn === me ? 'mine' : 'theirs'
    last.current = now
    if (was == null || was === now) return
    if (now === 'mine') lotrSfx.auto('yourTurn', 'turn-' + gs.seq)
    if (now === 'ended' && gs.winner) lotrSfx.auto(gs.winner.id === me ? 'win' : 'lose', 'end-' + gs.roomCode + gs.seq)
  }, [gs, me, beating])
}
