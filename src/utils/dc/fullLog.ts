// The whole game's log on this phone (components/dc/fullLog.ts keeps it): the room keeps only its last 120 entries
// (core.ts log, LOG_KEEP), so each phone merges every copy of the room's log it sees into one, by entry number. The
// room's copy of an entry wins (an entry can change after it was written: a play's Power, core.ts runOp). Pure.
import type { DcLogEntry, DcState } from '../../types/dc'

/** A stored log this far past the room's log count is a new game in the same room (Play again keeps createdAt). */
export const NEW_GAME_LOGS = 60

const sameEntry = (a: DcLogEntry, b: DcLogEntry) => {
  const ka = Object.keys(a), kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  for (const k of ka) {
    const x = (a as unknown as Record<string, unknown>)[k], y = (b as unknown as Record<string, unknown>)[k]
    if (x === y) continue
    if (Array.isArray(x) && Array.isArray(y) && x.length === y.length && x.every((v, i) => v === y[i])) continue
    return false
  }
  return true
}

/** `stored` with the room's entries merged in, in entry order: the room's copy wins, entries only stored are kept (a
 *  gap in what this phone saw stays a gap). `stored` itself when nothing changed. */
export function mergeLog(stored: readonly DcLogEntry[], room: readonly DcLogEntry[]): DcLogEntry[] {
  if (!room.length) return stored as DcLogEntry[]
  const fresh = [...room].sort((a, b) => a.n - b.n)
  const lo = fresh[0].n, hi = fresh[fresh.length - 1].n
  // the usual case: the room's entries are the stored log's tail, as it was or with a few more
  let i = stored.length
  while (i > 0 && stored[i - 1].n >= lo) i--
  const tail = stored.slice(i)
  const after = tail.filter(e => e.n > hi)
  const within = tail.filter(e => e.n <= hi)
  const roomNs = new Set(fresh.map(e => e.n))
  const kept = within.filter(e => !roomNs.has(e.n))
  if (!after.length && !kept.length && within.length === fresh.length && within.every((e, k) => e.n === fresh[k].n && sameEntry(e, fresh[k]))) return stored as DcLogEntry[]
  const mid = kept.length ? [...kept, ...fresh].sort((a, b) => a.n - b.n) : fresh
  return [...stored.slice(0, i), ...mid, ...after]
}

/** Whether `stored` and the room's log tell the same game: the game's opening entries (n up to OPENING) say the same
 *  thing in both. Only the opening: two phones writing at once can leave one passing entry that differs mid-game, and that
 *  is not a new game (the count guard catches Play again once a game is longer). */
export const OPENING = 3
export function sameGame(stored: readonly DcLogEntry[], room: readonly DcLogEntry[]): boolean {
  if (!stored.length || !room.length) return true
  const byN = new Map<number, DcLogEntry>()
  const lo = room.reduce((m, e) => Math.min(m, e.n), Infinity)
  for (let i = stored.length - 1; i >= 0 && stored[i].n >= lo; i--) byN.set(stored[i].n, stored[i])
  for (const e of room) {
    const s = byN.get(e.n)
    if (s && e.n <= OPENING && (s.kind !== e.kind || s.by !== e.by || (s.card ?? '') !== (e.card ?? ''))) return false
  }
  return true
}

/** Whether the room `st` has begun a new game since `stored` was kept: the stored log runs well past the room's count,
 *  or an entry both have says something else. Never in the lobby (its log is empty until the deal). */
export function isNewGame(stored: readonly DcLogEntry[], st: Pick<DcState, 'phase' | 'log' | 'logCount'>): boolean {
  if (st.phase === 'lobby' || !stored.length) return false
  if (stored[stored.length - 1].n > (st.logCount ?? 0) + NEW_GAME_LOGS) return true
  return !sameGame(stored, st.log ?? [])
}
