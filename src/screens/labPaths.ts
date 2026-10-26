// The motion labs and design previews run real screens on a local table: their fake updateRoomPaths applies the
// patch to a copy here instead of writing to Firebase (null or undefined removes the key, as Firebase does).
export function applyPaths<T>(st: T, paths: Record<string, unknown>, normalize: (raw: unknown) => T): T {
  const o = JSON.parse(JSON.stringify(st)) as Record<string, unknown>
  for (const [path, v] of Object.entries(paths)) {
    const keys = path.split('/')
    let cur = o
    for (const k of keys.slice(0, -1)) {
      if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {}
      cur = cur[k] as Record<string, unknown>
    }
    const last = keys[keys.length - 1]
    if (v === null || v === undefined) delete cur[last]
    else cur[last] = JSON.parse(JSON.stringify(v))
  }
  return normalize(o)
}
