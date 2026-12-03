// The end screen keeps the finished game on this phone (archiveStore.ts) so its review and full log can be opened again
// from You → Game history: War of Light and the plain base set, once the host has stamped the room's record, on a phone
// seated at the table (never solo test mode). Saved again as late grades come in after the end.
import { useEffect, useRef } from 'react'
import type { DcLogEntry, DcState } from '../../types/dc'
import { netSetOf } from '../../utils/dc/ml/moment'
import { buildArchive } from '../../utils/dc/archive'
import type { OddsPoint } from '../../utils/dc/review'
import type { Mark } from './moveGrades'
import { saveArchive } from './archiveStore'

const WAIT_MS = 1500

export function useSaveArchive(game: { room?: unknown; isSoloMode?: boolean }, gs: DcState | null | undefined, me: string,
  got: { marks: readonly Mark[]; odds: readonly OddsPoint[]; log: readonly DcLogEntry[] }): void {
  const rec = (game.room as { rec?: { id?: string; at?: number } } | null | undefined)?.rec
  const id = rec?.id ?? ''
  const on = !!id && !!gs && gs.phase === 'ended' && !!netSetOf(gs) && !!gs.players[me] && !game.isSoloMode && got.log.length > 0
  const pending = useRef<(() => void) | null>(null)
  useEffect(() => {
    if (!on || !gs) return
    const at = rec?.at ?? Date.now()
    const save = () => { pending.current = null; saveArchive(buildArchive({ st: gs, me, recId: id, at, marks: got.marks, odds: got.odds, log: got.log })) }
    pending.current = save
    const t = window.setTimeout(save, WAIT_MS)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, id, got.marks, got.odds, got.log])
  // leaving the end screen (Play again, a reload): what's waiting is saved at once
  useEffect(() => () => { pending.current?.() }, [])
}
