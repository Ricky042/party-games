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

const onEvilTeam = (gs: GameState, id: string) => {
  const p = gs.players[id]
  if (!p) return false
  const type = ROLES[p.role]?.type
  return type === 'minion' || type === 'demon' || gs.impOwnerId === id
}

/** Ids of your evil teammates to mark (empty if you are not a Demon or Minion, or the setting is off). */
export function useEvilTeammates(gs: GameState, myPlayerId: string): string[] {
  const [on] = useEvilMark()
  if (!on || !onEvilTeam(gs, myPlayerId)) return []
  return Object.keys(gs.players).filter(id => id !== myPlayerId && onEvilTeam(gs, id))
}
