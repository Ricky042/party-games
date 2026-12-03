// The DC daily deal's client side (docs/games/dc.md "Solo challenges"): ask the server to start today's ranked try, report
// a finished one, and read the day's table and the board against the Champion. The server (api/daily.js) is the only
// writer of both; nothing here can change a result. Never throws.
import { get, limitToLast, orderByChild, query, ref } from 'firebase/database'
import { auth, db } from '../firebase'
import { loadBoard } from './boardStore'
import type { BoardEntry } from './board/rank'
import { CHAMPION_GAME, compactKey, type DailyEntry } from './board/daily'

/** `key` is the server's day (it decides which day a try counts for, even around midnight); `done` means today's ranked try is finished. */
export type StartDaily = { ok: true; key?: string } | { ok: false; reason: 'taken'; room?: string; done?: boolean } | { ok: false; reason: 'offline' }

async function post(body: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const idToken = await auth.currentUser?.getIdToken()
  if (!idToken) return null
  const res = await fetch('/api/daily', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, idToken }) })
  if (!res.ok) return null
  return await res.json() as Record<string, unknown>
}

/** Today's ranked try, started in this room: refused if it was started in another room. */
export async function startDaily(room: string): Promise<StartDaily> {
  try {
    const out = await post({ action: 'start', room })
    if (!out) return { ok: false, reason: 'offline' }
    if (out.ok === true) return { ok: true, ...(typeof out.key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(out.key) ? { key: out.key } : {}) }
    if (out.reason === 'taken') return {
      ok: false, reason: 'taken',
      ...(typeof out.room === 'string' ? { room: out.room } : {}),
      ...(out.done === true ? { done: true } : {}),
    }
    return { ok: false, reason: 'offline' }
  } catch {
    return { ok: false, reason: 'offline' }
  }
}

/** Ask the server to count this room's finished day's deal: 'counted' (now or before), 'refused' (the server judged the
 *  room and won't count it, so asking again won't help) or 'failed' (no answer, or a server error: worth retrying). */
export async function reportDaily(room: string): Promise<'counted' | 'refused' | 'failed'> {
  try {
    const out = await post({ action: 'finish', room })
    if (!out) return 'failed'
    return out.counted === true ? 'counted' : 'refused'
  } catch {
    return 'failed'
  }
}

/** A day's table (best 100). */
export async function loadDaily(key: string, limit = 100): Promise<DailyEntry[]> {
  const snap = await get(query(ref(db, `boards/dcDaily-${compactKey(key)}`), orderByChild('rating'), limitToLast(limit)))
  const raw = (snap.exists() ? snap.val() : {}) as Record<string, Omit<DailyEntry, 'uid'>>
  return Object.entries(raw).map(([uid, e]) => ({ ...e, uid }))
}

/** The Elo board against the Champion. */
export const loadChampionBoard = (): Promise<BoardEntry[]> => loadBoard(CHAMPION_GAME)
