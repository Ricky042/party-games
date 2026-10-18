// The log entries this phone hasn't shown yet. On first sight of a room (load, reload, rejoin) everything already in
// the log counts as shown, so nothing old replays. Works if the log is trimmed: it only compares `n`.
import { useCallback, useRef } from 'react'
import type { DcLogEntry } from '../../../types/dc'

export function useLogEvents(log: DcLogEntry[] | undefined) {
  const shown = useRef<number | null>(null)
  if (shown.current === null && log) shown.current = log.reduce((m, e) => Math.max(m, e.n), 0)
  const seen = shown.current ?? 0
  const events = log ? log.filter(e => e.n > seen).sort((a, b) => a.n - b.n) : []
  const markShown = useCallback((n: number) => { shown.current = Math.max(shown.current ?? 0, n) }, [])
  /** the last n shown, read now (not as of the last render) */
  const shownUpTo = useCallback(() => shown.current ?? 0, [])
  return { events, markShown, shownUpTo }
}
