// The audio root of a Tend room: mounted once above the lobby, the game and the results (outside the keyed screen), so the
// valley's music runs through all of them and survives solo seat switches, and one listener gives buttons their tap sound.
import { useEffect } from 'react'
import { useAmbience } from '../../audio/useSound'
import { setValleyTime } from '../../audio/packs/tendBed'
import { useTendSfx } from './useTendSfx'
import { markTendMounted, resetTendKeys, tendMusicOn, useTendMusicPref, wantTendBank } from './sound'

export function TendAudio({ music, round, ended }: { music: boolean; round: number; ended: boolean }) {
  useAmbience('tend', 'valley', music)
  useTendSfx()
  useEffect(() => { wantTendBank(); return markTendMounted() }, [])
  useEffect(() => { try { setValleyTime(round, ended) } catch { /* no audio */ } }, [round, ended])
  return null
}

/** What App mounts: the music plays for the host and solo test unless turned off, for everyone else only if turned on. */
export function TendRoomAudio({ isHostOrSolo, phase, round }: { isHostOrSolo: boolean; phase: 'lobby' | 'playing' | 'ended'; round?: number }) {
  const pref = useTendMusicPref()
  // back in the lobby (Play again): the next game's round sounds must play again
  useEffect(() => { if (phase === 'lobby') resetTendKeys() }, [phase])
  return <TendAudio music={tendMusicOn(pref, isHostOrSolo)} round={phase === 'lobby' ? 0 : round ?? 1} ended={phase === 'ended'} />
}
