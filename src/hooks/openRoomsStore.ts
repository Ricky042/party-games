// Reading and writing the open rooms list (`openRooms/…`, see utils/openRooms.ts and database.rules.json).
// Best-effort: the list never gets in the way of a room.
import { useEffect, useState } from 'react'
import { ref, onValue, set, update, get, onDisconnect, query, orderByChild, limitToLast } from 'firebase/database'
import { db } from '../firebase'
import { deadReason, listOpenRooms } from '../utils/openRooms'
import type { LeftReason, ListedRoom, OpenRoom } from '../utils/openRooms'

/** The host keeps their room's entry; if the host's phone drops, Firebase removes it, and it's written again on return. */
export function publishOpenRoom(code: string, entry: OpenRoom): void {
  const r = ref(db, `openRooms/${code}`)
  // a started or private room's entry that is refused (rules from before watching) must not leave its old lobby ticket behind
  set(r, entry).catch(() => { if (entry.live || entry.watchOnly) update(ref(db), { [`openRooms/${code}`]: null }).catch(() => {}) })
  onDisconnect(r).remove().catch(() => {})
}

/** This phone no longer keeps the entry (another phone hosts now): it must not be removed when this one drops. */
export function releaseOpenRoom(code: string): void {
  onDisconnect(ref(db, `openRooms/${code}`)).cancel().catch(() => {})
}

export function unpublishOpenRoom(code: string): void {
  const r = ref(db, `openRooms/${code}`)
  onDisconnect(r).cancel().catch(() => {})
  update(ref(db), { [`openRooms/${code}`]: null }).catch(() => {})
}

/** The most rooms the list reads (the newest by `at`). */
export const OPEN_ROOMS_LIMIT = 60

/** Every room on the list, live, in list order (full ones marked: see utils/openRooms.joinable). */
export function useOpenRooms(): ListedRoom[] {
  const [rooms, setRooms] = useState<ListedRoom[]>([])
  useEffect(() => onValue(query(ref(db, 'openRooms'), orderByChild('at'), limitToLast(OPEN_ROOMS_LIMIT)), snap => setRooms(listOpenRooms(snap.val())), () => setRooms([])), [])
  return rooms
}

/** Whether a room is listed for joining right now (a watcher of its lobby may take a seat only then). False until known. */
export function useListedForJoin(code: string): boolean {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    setOpen(false)
    return onValue(ref(db, `openRooms/${code}`), snap => { const v = snap.val() as { watchOnly?: boolean } | null; setOpen(!!v && v.watchOnly !== true) }, () => setOpen(false))
  }, [code])
  return open
}

/** Whether this phone is connected to Firebase (true until it hears otherwise). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true)
  useEffect(() => onValue(ref(db, '.info/connected'), snap => setOnline(snap.val() === true)), [])
  return online
}

/**
 * Before a tapped room opens Join: is it still a listed lobby with a seat? Reads only the room's phase, listing and
 * seats. A failed read (offline) lets Join report the real problem.
 */
export async function whyDead(code: string, max?: number): Promise<LeftReason | null> {
  try {
    const [phase, open, players] = await Promise.all(['phase', 'open', 'players'].map(k => get(ref(db, `games/${code}/${k}`))))
    if (!phase.exists()) return 'unlisted'
    return deadReason({ phase: phase.val(), open: open.val(), players: Object.keys(players.val() ?? {}).length }, max)
  } catch { return null }
}

/** Why a room that just left the list left it: started, or taken off (filled is known from the list itself). */
export async function whyLeft(code: string): Promise<LeftReason> {
  try {
    const phase = await get(ref(db, `games/${code}/phase`))
    return phase.exists() && phase.val() !== 'lobby' ? 'started' : 'unlisted'
  } catch { return 'unlisted' }
}
