// The Firebase side of rooms that needs no React: making a code, clearing out rooms nobody is in, solo test storage.
import { ref, update, get, remove, query, orderByChild, startAt, endAt } from 'firebase/database'
import { db } from '../firebase'
import { generateRoomCode, getStoredRoom, getSoloRoom, storeSoloRoom } from '../utils/roomCode'
import { shouldCloseRoom, EMPTY_SOLO_ROOM_MS, OLD_ROOM_MS } from '../utils/roomSeats'
import type { Room } from '../utils/roomSeats'

export const SOLO_NAMES = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Hank', 'Iris', 'Jack', 'Kate', 'Liam', 'Mia', 'Noah', 'Olivia']

export function gamesRef(roomCode: string) {
  return ref(db, `games/${roomCode}`)
}

// generateRoomCode() has no collision check of its own — with 33^6 ≈ 1.3B possible codes a
// collision is rare, but a raw set() on a collision would silently overwrite someone else's
// live game. Confirm the code is actually free before handing it back.
export async function generateUniqueRoomCode(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const code = generateRoomCode()
    const snap = await get(gamesRef(code))
    if (!snap.exists()) return code
  }
  throw new Error('Could not generate a unique room code — please try again.')
}

// Look at rooms more than a day old that the idle sweep can't see (no idle stamp): ones from before the stamp
// existed, with nobody connected, and anything past the 30-day limit. Runs fire-and-forget on room creation.
export async function cleanupStaleRooms() {
  const now = Date.now()
  try {
    const staleQ = query(ref(db, 'games'), orderByChild('createdAt'), endAt(now - OLD_ROOM_MS))
    const snap   = await get(staleQ)
    if (snap.exists()) {
      const deletions: Record<string, null> = {}
      snap.forEach(child => { if (shouldCloseRoom(child.val() as Room, now)) deletions[`games/${child.key}`] = null })
      if (Object.keys(deletions).length) await update(ref(db), deletions)
    }
  } catch { /* non-critical */ }
  sweepEmptyRooms()
}

// Delete rooms nobody has been connected to for long enough: 30 minutes for a lobby or a finished game,
// 7 days for a game in progress (a table that stopped for the night), 5 minutes for a solo test room.
// The last phone to drop leaves `idleAt` behind (onDisconnect), since by then no phone is around to delete the room itself.
export async function sweepEmptyRooms() {
  const now = Date.now()
  try {
    const idleQ = query(ref(db, 'games'), orderByChild('idleAt'), startAt(1), endAt(now - EMPTY_SOLO_ROOM_MS))
    const snap  = await get(idleQ)
    if (!snap.exists()) return
    const deletions: Record<string, null> = {}
    snap.forEach(child => { if (shouldCloseRoom(child.val() as Room, now)) deletions[`games/${child.key}`] = null })
    if (Object.keys(deletions).length) await update(ref(db), deletions)
  } catch { /* non-critical */ }
}

// A solo test room this phone left open (the tab was closed mid-test): nothing can get back into it,
// so delete it unless another tab is still in it.
export async function clearOrphanSoloRoom() {
  const code = getSoloRoom()
  if (!code || code === getStoredRoom()) return
  try {
    const snap = await get(ref(db, `games/${code}/idleAt`))
    if (snap.exists()) await remove(gamesRef(code))
    storeSoloRoom('')
  } catch { /* try again next time */ }
}

export function loadSoloIds(): string[] {
  try { return JSON.parse(sessionStorage.getItem('botc_solo_players') ?? '[]') } catch { return [] }
}

export function clearSoloStorage() {
  sessionStorage.removeItem('botc_solo_players')
  sessionStorage.removeItem('botc_solo_active')
}

// Firebase update() requires dot-notation paths for nested objects.
// Empty objects ({}) are treated as null so they delete the Firebase path
// rather than silently becoming a no-op (Firebase ignores empty subtrees).
export function flattenForFirebase(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}/${key}` : key
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const nested = flattenForFirebase(value as Record<string, unknown>, path)
      if (Object.keys(nested).length === 0) {
        result[path] = null  // Empty object → delete Firebase path
      } else {
        Object.assign(result, nested)
      }
    } else {
      result[path] = value
    }
  }
  return result
}
