// A player's own game records at `history/<uid>/<gameId>` (docs/phase1-plan.md, database.rules.json). Best-effort:
// a record never gets in the way of a game.
import { get, limitToLast, orderByChild, query, ref, set } from 'firebase/database'
import { db } from '../firebase'
import type { GameRecordV1 } from './records/types'

export const historyPath = (uid: string, id?: string) => (id ? `history/${uid}/${id}` : `history/${uid}`)

/** Writes one record. The rules take each id once, so a second write of the same game is refused (and ignored here).
 *  `set` is right here: a record is a new path of its own, never part of a live room. */
export function saveRecord(uid: string, id: string, rec: GameRecordV1): Promise<void> {
  if (!uid || !id) return Promise.resolve()
  return set(ref(db, historyPath(uid, id)), rec).catch(() => {})
}

/** The latest `limit` records, by when they ended, keyed by game id. */
export async function loadMyHistory(uid: string, limit = 200): Promise<Record<string, GameRecordV1>> {
  if (!uid) return {}
  const snap = await get(query(ref(db, historyPath(uid)), orderByChild('at'), limitToLast(limit)))
  return (snap.exists() ? snap.val() : {}) as Record<string, GameRecordV1>
}
