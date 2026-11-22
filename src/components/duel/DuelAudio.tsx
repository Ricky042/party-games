// The audio root of a 7 Wonders Duel room: mounted once above the lobby, the draft, the table and the end, so the Nile
// bed runs for the whole game and one delegated listener gives every button its tap sound.
import { useEffect } from 'react'
import { useAmbience } from '../../audio/useSound'
import { useDuelSfx } from './useDuelSfx'
import { wantDuelBank } from '../../audio/packs/duelMusic'

export function DuelAudio() {
  useAmbience('duel', 'nile')
  useDuelSfx()
  useEffect(() => { wantDuelBank() }, [])
  return null
}
