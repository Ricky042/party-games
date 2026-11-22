// The leaderboards' client side (docs/spectate-leaderboards-plan.md): ask the server to count a finished game, and read a
// game's board. The server (api/board.js) is the only writer of boards; nothing here can change a rating. Best-effort:
// a report never gets in the way of a game.
import { get, limitToLast, orderByChild, query, ref } from 'firebase/database'
import { auth, db } from '../firebase'
import type { BoardEntry } from './board/rank'
import type { GameRecordV1 } from './records/types'

/** The games with a board: every game whose result is in its state (Two Rooms is decided at the table). */
export const RATED_GAMES = ['botc', 'fakeArtist', 'skull', 'whatOnEarth', 'spyfall', 'harmonies', 'duel', 'dc', 'dcRework', 'dcOrigins', 'lotr', 'wingspan', 'tend', 'heat'] as const

/** Asks the server to count the stamped game in this room for this phone. Never throws; true when it was counted. */
export async function reportResult(room: string): Promise<boolean> {
  try {
    const idToken = await auth.currentUser?.getIdToken()
    if (!idToken || !room) return false
    const res = await fetch('/api/board', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room, idToken }),
    })
    if (!res.ok) return false
    const body = await res.json() as { counted?: boolean }
    return body.counted === true
  } catch {
    return false
  }
}

/** The top `limit` of a game's board by rating (the view filters who is listed). */
export async function loadBoard(game: string, limit = 100): Promise<BoardEntry[]> {
  const snap = await get(query(ref(db, `boards/${game}`), orderByChild('rating'), limitToLast(limit)))
  const raw = (snap.exists() ? snap.val() : {}) as Record<string, Omit<BoardEntry, 'uid'>>
  return Object.entries(raw).map(([uid, e]) => ({ ...e, uid }))
}

/** This player's own board entry in each of `games` (only the ones they're on). */
export async function loadMyRatings(uid: string, games: readonly string[]): Promise<Record<string, BoardEntry>> {
  const out: Record<string, BoardEntry> = {}
  await Promise.all(games.map(async g => {
    try {
      const snap = await get(ref(db, `boards/${g}/${uid}`))
      if (snap.exists()) out[g] = { ...(snap.val() as Omit<BoardEntry, 'uid'>), uid }
    } catch { /* a missing rating just isn't shown */ }
  }))
  return out
}

/** The uids of everyone this player has shared a table with, from their own history. */
export function playedWith(records: Record<string, GameRecordV1> | null | undefined, myUid: string): Set<string> {
  const out = new Set<string>()
  for (const rec of Object.values(records ?? {})) {
    for (const p of Object.values(rec.players ?? {})) if (p.uid && p.uid !== myUid && !p.bot) out.add(p.uid)
  }
  return out
}
