// Building a player's record of a finished game (docs/phase1-plan.md). Pure: historyStore.ts writes it.
import type { GameKey, GameStates } from '../../hooks/gameDefs'
import type { GameRecordV1, RecordResult, ResultAdapter, SeatResult } from './types'
import { RESULT_ADAPTERS } from './adapters'

/** A copy Firebase will take as written: no undefined (refused), no null or empty strings, no NaN, and no empty objects
 *  or arrays (dropped, so a read wouldn't match the write). */
export function compact<T>(value: T): T {
  return clean(value) as T
}

function clean(v: unknown): unknown {
  if (v === undefined || v === null || v === '') return undefined
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined
  if (Array.isArray(v)) {
    const out = v.map(clean).filter(x => x !== undefined)
    return out.length ? out : undefined
  }
  if (typeof v === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      const c = clean(x)
      if (c !== undefined) out[k] = c
    }
    return Object.keys(out).length ? out : undefined
  }
  return v
}

/** The rules' limits: names 1-20 characters, short strings 32. */
const cut = (s: string | undefined, max: number) => (typeof s === 'string' ? s.slice(0, max) : undefined)

function tidySeat(s: SeatResult): SeatResult {
  return {
    name: cut(s.name, 20) || '?',
    won: !!s.won,
    score: s.score,
    role: cut(s.role, 32),
    side: cut(s.side, 32),
    uid: cut(s.uid, 128),
    bot: s.bot ? true : undefined,
  }
}

export interface BuildOptions {
  /** a solo test room (`solo` on the room): never recorded */
  solo?: boolean
}

/**
 * This seat's record of the game in `state`, or null when the game isn't over, it's a solo test room, or the seat isn't
 * at the table. `room` is the room code.
 */
export function buildRecord<K extends GameKey>(
  key: K,
  state: GameStates[K] | null | undefined,
  room: string,
  mySeat: string,
  now: number,
  opts: BuildOptions = {},
): GameRecordV1 | null {
  if (!state || opts.solo || (state as { solo?: unknown }).solo === true) return null
  const adapter = RESULT_ADAPTERS[key] as unknown as ResultAdapter<NonNullable<GameStates[K]>>
  const st = state as NonNullable<GameStates[K]>
  if (!adapter.isOver(st)) return null
  const raw = adapter.seats(st)
  if (!raw || !raw[mySeat]) return null

  const players: Record<string, SeatResult> = {}
  for (const [id, s] of Object.entries(raw)) players[id] = tidySeat(s)
  const ids = Object.keys(players)
  if (ids.length < 1 || ids.length > 20) return null
  const me = players[mySeat]

  let result: RecordResult
  if (adapter.noResult) result = 'none'
  else if (adapter.draw ? adapter.draw(st) : ids.length > 1 && ids.every(id => players[id].won)) result = 'draw'
  else result = me.won ? 'win' : 'loss'

  let rank: number | undefined
  if (adapter.ranked?.(st) && typeof me.score === 'number' && result !== 'none') {
    rank = me.won ? 1 : 1 + ids.filter(id => id !== mySeat && (players[id].won || (players[id].score ?? -Infinity) > me.score!)).length
  }

  const rec: GameRecordV1 = {
    v: 1,
    game: key,
    variant: cut(adapter.variant?.(st), 32),
    at: now,
    room,
    n: ids.length,
    me: mySeat,
    result,
    by: cut(adapter.by?.(st), 32),
    score: me.score,
    rank,
    role: me.role,
    side: me.side,
    len: adapter.len?.(st),
    players,
  }
  return compact(rec)
}
