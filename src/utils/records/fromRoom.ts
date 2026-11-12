// A phone's record of the game in its room, read from the room as Firebase holds it (docs/phase1-plan.md, "Who
// writes"). Pure. The game's normaliser shapes the state the adapters read (it fills in what Firebase drops, like
// empty arrays); it drops fields it doesn't know, so each seat's `uid` is put back from the raw room.
import { GAME_DEFS, gameKeyOf } from '../../hooks/gameDefs'
import type { GameKey, GameStates } from '../../hooks/gameDefs'
import { RESULT_ADAPTERS } from './adapters'
import type { RecStamp } from './adapters'
import { buildRecord } from './build'
import type { GameRecordV1, ResultAdapter } from './types'

type RawRoom = { gameType?: string; roomCode?: string; solo?: boolean; rec?: RecStamp | null; players?: Record<string, unknown> }

/** Whether the game in this (normalised) state is over, as its adapter sees it. False when it can't be read. */
export function isGameOver<K extends GameKey>(key: K, state: GameStates[K] | null | undefined): boolean {
  if (!state) return false
  try {
    return (RESULT_ADAPTERS[key] as unknown as ResultAdapter<NonNullable<GameStates[K]>>).isOver(state as NonNullable<GameStates[K]>)
  } catch {
    return false
  }
}

/** The state with each seat's `uid` from the raw room put back on its player. */
export function withSeatUids<S>(state: S, raw: RawRoom): S {
  const players = (state as { players?: Record<string, unknown> }).players
  if (!players || !raw.players) return state
  let changed = false
  const out: Record<string, unknown> = {}
  for (const [id, p] of Object.entries(players)) {
    const uid = (raw.players[id] as { uid?: unknown } | null)?.uid
    if (typeof uid === 'string' && uid && p && typeof p === 'object') { out[id] = { ...p, uid }; changed = true }
    else out[id] = p
  }
  return changed ? ({ ...state, players: out } as S) : state
}

/**
 * This seat's record of the game the host stamped (`rec` on the room), under the stamp's id and time; null when there
 * is no stamp, it's a solo test room, the seat isn't at the table or the game isn't over. Never throws.
 */
export function roomRecord(raw: RawRoom | null | undefined, mySeat: string, solo = false): { id: string; rec: GameRecordV1 } | null {
  try {
    const stamp = raw?.rec
    if (!raw || !stamp?.id || typeof stamp.at !== 'number' || solo || raw.solo || !mySeat || !raw.players?.[mySeat]) return null
    const key = gameKeyOf(raw)
    const state = withSeatUids(GAME_DEFS[key].normalize(raw), raw)
    const rec = buildRecord(key, state as GameStates[typeof key], raw.roomCode ?? stamp.id.slice(0, 6), mySeat, Math.min(stamp.at, Date.now()), { solo })
    return rec ? { id: stamp.id, rec } : null
  } catch {
    return null
  }
}
