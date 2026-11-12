// Each seated phone files its own record of a finished game in the player's history (docs/phase1-plan.md, "Who
// writes"): once the host has stamped the room with `rec`, this phone builds its record from the room and saves it.
// Best-effort: it never throws and never holds up a screen. The first launch after sign-in also moves this phone's old
// device-id stats into the history (records/migrate.ts).
// WinScreen still writes the old stats too (saveGameRecord, saveDevice) until the new rules are deployed and the
// migration has run.
import { useEffect, useRef } from 'react'
import { currentUid } from '../firebase'
import { saveRecord } from '../utils/historyStore'
import { roomRecord } from '../utils/records/fromRoom'
import { migrateLegacyStats } from '../utils/records/migrate'
import type { useGame } from './useGame'

type GameHook = ReturnType<typeof useGame>

export function useGameRecord(game: Pick<GameHook, 'room' | 'myPlayerId' | 'isSoloMode'>) {
  useEffect(() => { void migrateLegacyStats() }, [])

  const savedRef = useRef('')
  const { room, myPlayerId, isSoloMode } = game
  const recId = (room as { rec?: { id?: string } } | null)?.rec?.id ?? ''
  const seated = !!room?.players?.[myPlayerId]
  useEffect(() => {
    // every room change re-runs this; the ref lets each stamped game through once
    if (!recId || isSoloMode || !seated || savedRef.current === recId) return
    const uid = currentUid()
    if (!uid) return
    const made = roomRecord(room as Parameters<typeof roomRecord>[0], myPlayerId, isSoloMode)
    if (!made || made.id !== recId) return
    savedRef.current = recId
    saveRecord(uid, made.id, made.rec).catch(() => {})
  }, [recId, isSoloMode, seated, myPlayerId, room])
}
