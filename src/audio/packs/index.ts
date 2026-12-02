// Every sound pack. A game's pack is its own small chunk, loaded the first time its screen asks for a cue (loadPack);
// the shared pack is always there. Add a game's pack here as it is written.

import { claimOwnPack, hasPack, registerPack } from '../engine'
import type { SoundPack } from '../types'

export const PACK_LOADERS: Record<string, () => Promise<{ default: SoundPack }>> = {
  duel: () => import('./duel'),
  dc: () => import('./dc'),
  tend: () => import('./tend'),
  home: () => import('./home'),
  heat: () => import('./heat'),
  harmonies: () => import('./harmonies'),
  lotr: () => import('./lotr'),
  wingspan: () => import('./wingspan'),
}

// A game listed here never borrows the shared sounds (engine.ts), even before its pack has loaded.
Object.keys(PACK_LOADERS).forEach(claimOwnPack)

const loading = new Map<string, Promise<void>>()

/** Load and register a game's pack (once). A game with no pack of its own just uses the shared sounds. */
export function loadPack(id: string): Promise<void> {
  const load = PACK_LOADERS[id]
  if (!load || hasPack(id)) return Promise.resolve()
  let p = loading.get(id)
  if (!p) {
    p = load().then(m => { registerPack(m.default) }).catch(() => { loading.delete(id) })
    loading.set(id, p)
  }
  return p
}

/** Every pack, loaded (the sound lab). */
export async function loadAllPacks(): Promise<SoundPack[]> {
  await Promise.all(Object.keys(PACK_LOADERS).map(loadPack))
  const mods = await Promise.all(Object.values(PACK_LOADERS).map(l => l()))
  return mods.map(m => m.default)
}
