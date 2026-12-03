// The whole game's log, kept on this phone (every DC room, every set): the room holds only its last 120 entries, so
// each copy of the room's log this phone sees is merged into one (utils/dc/fullLog.ts), and kept in localStorage (the
// last few rooms', written a second after the last change and when the page is hidden). The LOG sheet reads it, and the
// end screen saves it with the game's review (archiveSave.ts). Never written to Firebase.
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { DcLogEntry, DcState } from '../../types/dc'
import { isNewGame, mergeLog } from '../../utils/dc/fullLog'
import { readRoom, writeRoom } from './roomStore'

/** Turns the log shows at a time (the LOG sheet, the full log). */
export const LOG_PAGE = 30

const PREFIX = 'pg-dc-log'
const storeKey = (st: Pick<DcState, 'roomCode' | 'createdAt'>) => `${PREFIX}:${st.roomCode}:${st.createdAt ?? 0}`

let room = ''
let entries: DcLogEntry[] = []
let dirty = false
let timer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()
const emit = () => { for (const f of listeners) f() }

/** Write it now (a second after the last change, or as the page goes). */
export function flushFullLog(): void {
  if (timer) { clearTimeout(timer); timer = null }
  if (!dirty || !room) return
  dirty = false
  writeRoom(PREFIX, room, entries)
}

function later() {
  dirty = true
  if (timer) clearTimeout(timer)
  timer = setTimeout(flushFullLog, 1000)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushFullLog)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushFullLog() })
}

function load(st: DcState) {
  const k = storeKey(st)
  if (room !== k) {
    flushFullLog()
    room = k
    const got = readRoom<DcLogEntry[]>(k)
    entries = Array.isArray(got) ? got.filter(e => e && typeof e.n === 'number').sort((a, b) => a.n - b.n) : []
  }
  if (isNewGame(entries, st)) {
    entries = []
    later()
  }
}

/** Merge the room's log into this phone's whole log. */
export function noteLog(st: DcState): void {
  if (!st.roomCode) return
  const before = room
  const had = entries
  load(st)
  const merged = mergeLog(entries, st.log ?? [])
  if (merged !== entries) { entries = merged; later() }
  if (entries !== had || room !== before) emit()
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
const snapshot = () => entries

/** The first entry number this phone has of the room's game (1 when it saw it all). */
export function fullLogFrom(list: readonly DcLogEntry[] = entries): number {
  return list[0]?.n ?? 1
}

/** The whole log of the room `st` as this phone has it (the room's own log merged in as it renders). */
export function useFullLog(st: DcState | null | undefined): DcLogEntry[] {
  const list = useSyncExternalStore(subscribe, snapshot, snapshot)
  const k = st ? storeKey(st) : ''
  const log = st?.log
  useEffect(() => {
    if (st) noteLog(st)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, log, st?.phase])
  return useMemo(() => {
    if (!st) return []
    const base = room === k && !isNewGame(list, st) ? list : []
    return mergeLog(base, st.log ?? [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, k, log, st?.phase, st?.logCount])
}

/** The lab's: the room's whole log as given (nothing written). */
export function seedFullLog(st: DcState, list: readonly DcLogEntry[]): void {
  load(st)
  entries = [...list].sort((a, b) => a.n - b.n)
  dirty = false
  emit()
}
