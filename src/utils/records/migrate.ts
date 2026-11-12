// Moving this phone's Clocktower games out of the old device-id stats (`stats/games`, `stats/devices`) into the player's
// own history, once (docs/phase1-plan.md, "Migrating device-id stats"). The decisions are pure (tested); the run is
// best-effort: it never throws, never blocks a screen, and leaves no stamp if any write is refused, so it tries again
// on a later launch.
import { ref, set, update } from 'firebase/database'
import { db, ensureSignedIn } from '../../firebase'
import { ensureProfile } from '../profileStore'
import { historyPath, loadMyHistory } from '../historyStore'
import { loadStats } from '../statsStore'
import { getStoredName } from '../roomCode'
import { legacyToRecords } from './legacy'
import type { GameRecordV1, Profile } from './types'

const DEVICE_KEY = 'pg_device_id'

/** Whether to migrate: a signed-in phone with a real device id whose profile exists and hasn't been migrated. */
export function shouldMigrate(uid: string | null | undefined, deviceId: string | null | undefined, profile: Profile | null | undefined): boolean {
  if (!uid || !deviceId || deviceId === 'unknown') return false
  if (!profile) return false // the stamp lives on the profile, which needs a name first: tried again later
  return !profile.migrated?.stats
}

/** The records to write: the ones not already in the history. */
export function missingRecords(records: Record<string, GameRecordV1>, existing: Record<string, unknown> | null | undefined): Record<string, GameRecordV1> {
  const out: Record<string, GameRecordV1> = {}
  for (const [id, r] of Object.entries(records ?? {})) if (!existing?.[id]) out[id] = r
  return out
}

/** The profile write once every record is in: the stamp, and the device id it came from. */
export function migratedWrite(deviceId: string, now: number): Record<string, unknown> {
  return { 'migrated/stats': now, 'legacy/deviceId': deviceId.slice(0, 64), updatedAt: now }
}

function storedDeviceId(): string | null {
  try { return localStorage.getItem(DEVICE_KEY) } catch { return null }
}

let started = false

/** Runs the migration once per app launch. Never rejects. */
export async function migrateLegacyStats(now: () => number = Date.now): Promise<void> {
  if (started) return
  started = true
  try {
    const deviceId = storedDeviceId()
    if (!deviceId || deviceId === 'unknown') return
    const uid = await ensureSignedIn()
    if (!uid) return
    const profile = await ensureProfile(uid, getStoredName())
    if (!shouldMigrate(uid, deviceId, profile)) return
    const { games, devices } = await loadStats()
    const mine = legacyToRecords(games, devices, deviceId)
    const existing = Object.keys(mine).length ? await loadMyHistory(uid, 10_000) : {}
    const todo = missingRecords(mine, existing)
    // a refused write throws here, so nothing is stamped and a later launch tries again
    await Promise.all(Object.entries(todo).map(([id, rec]) => set(ref(db, historyPath(uid, id)), rec)))
    await update(ref(db, `profiles/${uid}`), migratedWrite(deviceId, now()))
  } catch { /* best-effort: the rules may not be deployed yet, or the phone is offline */ }
}
