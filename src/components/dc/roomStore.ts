// A room's own record on this phone (the move grades, the win-chance readings): kept in localStorage under
// `<prefix>:<room>:<createdAt>`, only the last few rooms' (older ones pruned), so a game can be reviewed after a reload or
// once it has ended. Never written to Firebase.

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

/** Write the record under `key`, and forget all but the last ROOMS_KEPT rooms of `prefix`. */
export function writeRoom(prefix: string, key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    let rooms: string[] = []
    try { rooms = JSON.parse(localStorage.getItem(indexKey(prefix)) ?? '[]') as string[] } catch { rooms = [] }
    rooms = [...rooms.filter(k => k !== key), key]
    while (rooms.length > ROOMS_KEPT) { const old = rooms.shift()!; localStorage.removeItem(old) }
    localStorage.setItem(indexKey(prefix), JSON.stringify(rooms))
  } catch { /* full or private: kept in memory only */ }
}
