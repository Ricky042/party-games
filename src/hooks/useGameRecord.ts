// Each seated phone files its own record of a finished game in the player's history (docs/phase1-plan.md, "Who
// writes"): once the host has stamped the room with `rec`, this phone builds its record from the room and saves it.
// Best-effort: it never throws and never holds up a screen. The first launch after sign-in also moves this phone's old
// device-id stats into the history (records/migrate.ts).
// WinScreen still writes the old stats too (saveGameRecord, saveDevice) until the new rules are deployed and the
// migration has run.
import { useEffect, useRef, useState } from 'react'
import { currentUid } from '../firebase'
import { loadMyHistory, saveRecord } from '../utils/historyStore'
import { reportResult } from '../utils/boardStore'
import { getGame } from '../design/games'
import { recapText, summarizeByGame } from '../utils/records/profileStats'
import { roomRecord } from '../utils/records/fromRoom'
import { migrateLegacyStats } from '../utils/records/migrate'
import type { useGame } from './useGame'

type GameHook = ReturnType<typeof useGame>

export interface Recap { id: string; message: string; detail: string }

/** Files this phone's record, and returns a recap once it's saved (shown for a few seconds by App). */
export function useGameRecord(game: Pick<GameHook, 'room' | 'myPlayerId' | 'isSoloMode'>): { recap: Recap | null; clearRecap: () => void } {
  const [recap, setRecap] = useState<Recap | null>(null)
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
    const { id, rec } = made
    saveRecord(uid, id, rec)
      .then(() => {
        void reportResult(rec.room) // the server counts it toward the leaderboards
        // (a ranked DC daily deal is reported by the end screen and the lobby until counted: challengeRun.ts reportPendingDaily)
      })
      .then(() => loadMyHistory(uid))
      .then(all => {
        if (!all[id]) return // the save was refused or hasn't landed: say nothing rather than claim it
        const line = summarizeByGame(all).find(l => l.game === rec.game)
        setRecap({ id, ...recapText(getGame(rec.game)?.shortName ?? rec.game, line, rec.result) })
      })
      .catch(() => {})
  }, [recId, isSoloMode, seated, myPlayerId, room])
  return { recap, clearRecap: () => setRecap(null) }
}
