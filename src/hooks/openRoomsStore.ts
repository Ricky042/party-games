// Reading and writing the open rooms list (`openRooms/…`, see utils/openRooms.ts and database.rules.json).
// Best-effort: the list never gets in the way of a room.
import { useEffect, useState } from 'react'
import { ref, onValue, set, update, onDisconnect } from 'firebase/database'
import { db } from '../firebase'
import { listOpenRooms } from '../utils/openRooms'
import type { ListedRoom, OpenRoom } from '../utils/openRooms'

/** The host keeps their room's entry; if the host's phone drops, Firebase removes it, and it's written again on return. */
export function publishOpenRoom(code: string, entry: OpenRoom): void {
  const r = ref(db, `openRooms/${code}`)
  set(r, entry).catch(() => {})
  onDisconnect(r).remove().catch(() => {})
}

export function unpublishOpenRoom(code: string): void {
  const r = ref(db, `openRooms/${code}`)
  onDisconnect(r).cancel().catch(() => {})
  update(ref(db), { [`openRooms/${code}`]: null }).catch(() => {})
}

/** The open rooms, live, newest first. */
export function useOpenRooms(): ListedRoom[] {
  const [rooms, setRooms] = useState<ListedRoom[]>([])
  useEffect(() => onValue(ref(db, 'openRooms'), snap => setRooms(listOpenRooms(snap.val())), () => setRooms([])), [])
  return rooms
}
