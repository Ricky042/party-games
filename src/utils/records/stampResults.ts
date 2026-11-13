// What the host adds to the room's `rec` stamp so the leaderboards can rate the game (docs/spectate-leaderboards-plan.md):
// who won, lost or drew, how the losers placed when the game ranks its seats, and the sides in a team game. Pure; read
// from the same adapters as every phone's own record. Keyed by seat id (api/board.js maps seats to uids from the room).
import type { GameKey, GameStates } from '../../hooks/gameDefs'
import { RESULT_ADAPTERS } from './adapters'
import type { RecResults } from './adapters'
import type { ResultAdapter } from './types'

/** Games scored side against side (Elo averages each side's rating). */
const TEAM_GAMES: ReadonlySet<GameKey> = new Set<GameKey>(['botc', 'fakeArtist', 'spyfall'])

const short = (s: string | undefined) => (s ? s.slice(0, 32) : undefined)

/**
 * The results for the stamp, or null when the game isn't over, has no result in its state (Two Rooms), or fewer than two
 * human seats can be rated. Bots are left out. Never throws.
 */
export function stampResults<K extends GameKey>(key: K, state: GameStates[K] | null | undefined): RecResults | null {
  try {
    if (!state) return null
    const adapter = RESULT_ADAPTERS[key] as unknown as ResultAdapter<NonNullable<GameStates[K]>>
    const st = state as NonNullable<GameStates[K]>
    if (adapter.noResult || !adapter.isOver(st)) return null
    const raw = adapter.seats(st)
    if (!raw) return null
    const all = Object.entries(raw)
    if (all.length < 2 || all.length > 20) return null
    const drawn = adapter.draw ? adapter.draw(st) : all.every(([, s]) => s.won)
    const ranked = !!adapter.ranked?.(st)

    const res: Record<string, 'w' | 'l' | 'd'> = {}
    const rk: Record<string, number> = {}
    for (const [id, s] of all) {
      if (s.bot) continue
      res[id] = drawn ? 'd' : s.won ? 'w' : 'l'
      if (ranked && !drawn && !s.won && typeof s.score === 'number') {
        rk[id] = 1 + all.filter(([o, t]) => o !== id && (t.won || (t.score ?? -Infinity) > s.score!)).length
      }
    }
    if (Object.keys(res).length < 2) return null

    const out: RecResults = { game: key, res }
    const variant = short(adapter.variant?.(st))
    if (variant) out.variant = variant
    if (Object.keys(rk).length) out.rk = rk
    const teams = TEAM_GAMES.has(key) || (key === 'whatOnEarth' && variant === 'teams')
    if (teams) {
      const sd: Record<string, string> = {}
      for (const [id, s] of all) if (res[id] && s.side) sd[id] = s.side.slice(0, 32)
      if (Object.keys(sd).length === Object.keys(res).length && new Set(Object.values(sd)).size > 1) out.sd = sd
    }
    return out
  } catch {
    return null
  }
}
