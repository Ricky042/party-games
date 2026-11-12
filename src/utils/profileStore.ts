// A player's profile at `profiles/<uid>` (docs/phase1-plan.md, database.rules.json): their name and settings, made
// lazily the first time a name is saved. Written with update() on paths, never set(), and never an undefined value.
// The writes are worked out by the pure functions below (tested); the Firebase calls stay thin and best-effort.
import { get, ref, update } from 'firebase/database'
import { currentUid, db } from '../firebase'
import type { Profile } from './records/types'

/** A name the rules take: trimmed, 1-20 characters; '' when there's nothing left. */
export function profileName(name: string): string {
  return (name ?? '').trim().slice(0, 20)
}

/** The write that makes a profile, or null without a name. */
export function newProfile(name: string, now: number): Profile | null {
  const n = profileName(name)
  return n ? { v: 1, name: n, createdAt: now } : null
}

/** The write that saves a name: the whole profile when there's none yet, else the name (createdAt is never
 *  rewritten, the rules hold it fixed); null when there's nothing to write. */
export function nameWrite(existing: Profile | null, name: string, now: number): Record<string, unknown> | null {
  if (!existing) return newProfile(name, now) as Record<string, unknown> | null
  const n = profileName(name)
  return n && n !== existing.name ? { name: n, updatedAt: now } : null
}

/** The write for the settings given, by path (a key left out stays as it was); null when none were given. */
export function settingsWrite(settings: { mute?: boolean; haptics?: boolean }, now: number): Record<string, unknown> | null {
  const paths: Record<string, unknown> = {}
  if (typeof settings?.mute === 'boolean') paths['settings/mute'] = settings.mute
  if (typeof settings?.haptics === 'boolean') paths['settings/haptics'] = settings.haptics
  return Object.keys(paths).length ? { ...paths, updatedAt: now } : null
}

async function loadProfile(uid: string): Promise<Profile | null> {
  const snap = await get(ref(db, `profiles/${uid}`))
  return snap.exists() ? (snap.val() as Profile) : null
}

/** The profile, made with this name if there isn't one yet. Null when it can't be read or made (no name, offline). */
export async function ensureProfile(uid: string, name: string, now: number = Date.now()): Promise<Profile | null> {
  if (!uid) return null
  try {
    const existing = await loadProfile(uid)
    if (existing) return existing
    const made = newProfile(name, now)
    if (made) await update(ref(db, `profiles/${uid}`), { ...made })
    return made
  } catch {
    return null
  }
}

/** Saves the player's name, making the profile if it's their first. */
export async function saveName(uid: string, name: string, now: number = Date.now()): Promise<void> {
  if (!uid || !profileName(name)) return
  try {
    const write = nameWrite(await loadProfile(uid), name, now)
    if (write) await update(ref(db, `profiles/${uid}`), write)
  } catch { /* best-effort */ }
}

/** Saves the settings given. Needs the profile to exist (it can't be made without a name): false when there's none. */
export async function saveSettings(uid: string, settings: { mute?: boolean; haptics?: boolean }, now: number = Date.now()): Promise<boolean> {
  if (!uid) return false
  const write = settingsWrite(settings, now)
  if (!write) return true
  try {
    if (!(await loadProfile(uid))) return false
    await update(ref(db, `profiles/${uid}`), write)
    return true
  } catch {
    return false
  }
}

/** Mirrors a name this phone just stored into its profile (roomCode.storeName). Best-effort, never throws. */
export function mirrorName(name: string): void {
  const uid = currentUid()
  if (uid) void saveName(uid, name)
}
