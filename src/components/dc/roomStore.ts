// A room's own record on this phone (the move grades, the win-chance readings, the whole log, a finished game's
// archive): kept in localStorage under `<prefix>:<room>:<createdAt>` (or `<prefix>:<id>`), only the last few of each
// kind (older ones pruned), so a game can be reviewed after a reload or once it has ended. Never written to Firebase.

/** Rooms kept per kind of record. */
export const ROOMS_KEPT = 3

const indexKey = (prefix: string) => `${prefix}:rooms`

/** The record under `key`; `fallback`: also read sessionStorage (where the grades were kept before). */
export function readRoom<T>(key: string, fallback = false): T | null {
  try {
    const raw = localStorage.getItem(key) ?? (fallback ? sessionStorage.getItem(key) : null)
    return raw ? (JSON.parse(raw) as T) : null
  } catch { return null }
}

/** The keys of `prefix` kept on this phone, oldest first. */
export function roomKeys(prefix: string): string[] {
  try {
    const got = JSON.parse(localStorage.getItem(indexKey(prefix)) ?? '[]') as unknown
    return Array.isArray(got) ? got.filter((k): k is string => typeof k === 'string') : []
  } catch { return [] }
}

/** Write the record under `key`, and forget all but the last `kept` of `prefix`. When the phone's storage is full, the
 *  oldest other record of `prefix` goes and the write is tried once more. */
export function writeRoom(prefix: string, key: string, value: unknown, kept = ROOMS_KEPT): void {
  let raw: string
  try { raw = JSON.stringify(value) } catch { return }
  let rooms = roomKeys(prefix)
  const put = () => localStorage.setItem(key, raw)
  try { put() } catch {
    const old = rooms.find(k => k !== key)
    if (!old) return
    try {
      localStorage.removeItem(old)
      rooms = rooms.filter(k => k !== old)
      localStorage.setItem(indexKey(prefix), JSON.stringify(rooms))
      put()
    } catch { return /* full or private: kept in memory only */ }
  }
  try {
    rooms = [...rooms.filter(k => k !== key), key]
    while (rooms.length > kept) { const old = rooms.shift()!; localStorage.removeItem(old) }
    localStorage.setItem(indexKey(prefix), JSON.stringify(rooms))
  } catch { /* the index couldn't be written: the record stands */ }
}
