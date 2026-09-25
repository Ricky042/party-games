import { get, ref } from 'firebase/database'
import { db } from '../firebase'

/**
 * Whether a room with this code exists right now. Reads only the room's `phase` (one small
 * value), so Home can say "no such room" as soon as the 6th character is typed. Joining
 * still goes through useGame.joinGame, which does the full checks.
 */
export async function roomExists(code: string): Promise<boolean> {
  const snap = await get(ref(db, `games/${code}/phase`))
  return snap.exists()
}
