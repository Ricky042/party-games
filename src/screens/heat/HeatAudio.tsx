// Heat's room-wide sound, mounted above the lobby and the race (App.tsx, the play lab): the tap pair, the mount gate,
// the recorded bank, and the trackside song following the race (a racing instrumental that drives harder on the final lap). It plays on the host's
// phone and in solo test; anyone else can turn it on in the Sound sheet. docs/audio.md ("Heat")
import { useEffect, useMemo, useRef } from 'react'
import type { HeatState } from '../../types/heat'
import { useAmbience } from '../../audio/useSound'
import { raceTier } from '../../audio/derive/heatCues'
import { setTrackTime } from '../../audio/packs/heatBed'
import { trackOf } from '../../utils/heat/heatRace'
import { standings } from '../../utils/heat/heatView'
import { heatCue, heatReady, heatCrowdOn, lobbySeen, markHeatMounted, resetHeatKeys, useHeatCrowdPref, useHeatTaps, wantHeatBank } from './sound'

export function HeatRoomAudio({ st, isHostOrSolo }: { st: HeatState; isHostOrSolo: boolean }) {
  useHeatTaps()
  useEffect(() => { wantHeatBank(); return markHeatMounted() }, [])
  useEffect(() => {
    if (st.phase === 'lobby') { resetHeatKeys(); lobbySeen.add(st.roomCode) }
  }, [st.phase, st.roomCode])

  const leaderLap = st.phase === 'lobby' ? 1 : standings(st)[0]?.lap ?? 1
  const laps = trackOf(st).laps
  const tier = useMemo(() => raceTier({ phase: st.phase, leaderLap, laps }), [st.phase, leaderLap, laps])
  useEffect(() => { setTrackTime(tier) }, [tier])

  const pref = useHeatCrowdPref()
  useAmbience('heat', 'trackside', heatCrowdOn(pref, isHostOrSolo))
  return null
}

/** The lobby's comings and goings: a driver joining or leaving (not you), and a bot added for anyone but the phone that
 *  added it (whose tap already played it). Nothing on the first look at the room. */
export function useLobbySounds(st: HeatState | null | undefined, me: string, addedHere: boolean) {
  const humans = st && st.phase === 'lobby' ? Object.values(st.players).filter((p) => !p.bot && p.id !== me).map((p) => p.id) : null
  const bots = st && st.phase === 'lobby' ? Object.values(st.players).filter((p) => p.bot).length : 0
  const key = humans ? humans.sort().join(',') : ''
  const seen = useRef<{ key: string; bots: number } | null>(null)
  useEffect(() => {
    if (!humans) { seen.current = null; return }
    const p = seen.current
    seen.current = { key, bots }
    if (!p || !heatReady()) return
    const before = p.key ? p.key.split(',') : []
    if (humans.some((id) => !before.includes(id))) heatCue('join')
    else if (before.some((id) => !humans.includes(id))) heatCue('leave')
    if (bots > p.bots && !addedHere) heatCue('botIn')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, bots, addedHere])
}
