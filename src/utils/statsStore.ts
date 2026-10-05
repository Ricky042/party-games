// Reading and writing Clocktower's stats in Firebase (`stats/…`, see database.rules.json). Every write is
// best-effort: stats never get in the way of a game.
import { get, ref, set } from 'firebase/database'
import { db } from '../firebase'
import type { GameRecord } from './stats'

const DEVICE_KEY = 'pg_device_id'

/** This phone's permanent id (localStorage), so a person's stats follow them from game to game. */
export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY)
    if (existing) return existing
    const id = `d${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
    localStorage.setItem(DEVICE_KEY, id)
    return id
  } catch {
    return 'unknown'  // storage blocked: this phone's games are grouped by name instead
  }
}

/** The host saves the finished game. The rules allow a game to be written once, so a repeat is refused. */
export function saveGameRecord(gameId: string, record: GameRecord): Promise<void> {
  return set(ref(db, `stats/games/${gameId}`), record).catch(() => {})
}

/** Every phone says which seat it played, so the same person can be followed across games. */
export function saveDevice(gameId: string, playerId: string): Promise<void> {
  const id = getDeviceId()
  if (id === 'unknown') return Promise.resolve()
  return set(ref(db, `stats/devices/${gameId}/${playerId}`), id).catch(() => {})
}

export async function loadStats(): Promise<{ games: Record<string, GameRecord>; devices: Record<string, Record<string, string>> }> {
  const snap = await get(ref(db, 'stats'))
  const v = (snap.exists() ? snap.val() : {}) as { games?: Record<string, GameRecord>; devices?: Record<string, Record<string, string>> }
  return { games: v.games ?? {}, devices: v.devices ?? {} }
}
