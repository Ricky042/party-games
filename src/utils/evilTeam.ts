import { useCallback, useEffect, useState } from 'react'
import type { GameState } from '../types/game'
import { ROLES } from '../data/roles'

/**
 * Clocktower: when you are on the evil team (Demon or Minion), your teammates' tokens are marked red so you
 * don't pick or nominate them by mistake. Only this phone's setting (localStorage, default on) decides whether
 * the mark shows; it is never written to the game. Evil players learn their team on the first night anyway.
 */
const EVENT = 'pg-evil-mark'
const KEY = 'botc_mark_evil_team'

const read = () => {
  try { return localStorage.getItem(KEY) !== 'off' } catch { return true }
}

export function useEvilMark() {
  const [on, setOn] = useState(read)
  useEffect(() => {
    const sync = () => setOn(read())
    window.addEventListener(EVENT, sync)
    return () => window.removeEventListener(EVENT, sync)
  }, [])
  const set = useCallback((next: boolean) => {
    try { localStorage.setItem(KEY, next ? 'on' : 'off') } catch { /* storage blocked: lasts until reload */ }
    setOn(next)
    window.dispatchEvent(new Event(EVENT))
  }, [])
  return [on, set] as const
}

export type EvilKind = 'demon' | 'minion'

const evilKind = (gs: GameState, id: string): EvilKind | null => {
  const p = gs.players[id]
  if (!p) return null
  const type = ROLES[p.role]?.type
  if (type === 'demon' || gs.impOwnerId === id) return 'demon'
  return type === 'minion' ? 'minion' : null
}

/** Your evil teammates to mark, by id, and whether each is the Demon or a Minion (empty if you are not evil, or the setting is off). */
export function useEvilTeammates(gs: GameState, myPlayerId: string): Record<string, EvilKind> {
  const [on] = useEvilMark()
  const out: Record<string, EvilKind> = {}
  if (!on || !evilKind(gs, myPlayerId)) return out
  for (const id of Object.keys(gs.players)) {
    const k = id === myPlayerId ? null : evilKind(gs, id)
    if (k) out[id] = k
  }
  return out
}
