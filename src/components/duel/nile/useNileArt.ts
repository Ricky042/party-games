// The Nile card art is ~0.5 MB of SVG: its own chunk, fetched once, on the first card face (or ahead of it, from the lobby).
import { useSyncExternalStore } from 'react'

type ArtMap = Record<string, string>
let art: ArtMap | null = null
let started = false
const listeners = new Set<() => void>()

export function loadNileArt(): void {
  if (started) return
  started = true
  import('./gen/art.js').then(m => { art = m.ART; listeners.forEach(l => l()) }).catch(() => { started = false })
}
const sub = (l: () => void) => { loadNileArt(); listeners.add(l); return () => { listeners.delete(l) } }
/** The art by card id, or null while it loads. */
export function useNileArt(): ArtMap | null {
  return useSyncExternalStore(sub, () => art)
}
