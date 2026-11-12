// Moving Clocktower's device-id stats (`stats/games`, `stats/devices`) into a player's own history, and reading that
// history back in the shape the old Stats screen sums (docs/phase1-plan.md, "Migrating device-id stats"). Pure.
import type { GameRecord, StatPlayer } from '../stats'
import type { GameRecordV1, SeatResult } from './types'
import { compact } from './build'

/** The rules' pattern for a history key (database.rules.json `history/$uid/$gameId`). */
export const REC_ID_PATTERN = /^[A-HJ-NP-Z2-9]{6}-[a-z0-9]{1,12}$/

/**
 * This phone's games out of the old stats: the ones where `devices[gameId][seat] === deviceId`, each as a record kept
 * under the same game id. Games the phone never reported a seat for are skipped (names aren't safe to match), and so
 * are ids the rules would refuse.
 */
export function legacyToRecords(
  games: Record<string, GameRecord>,
  devices: Record<string, Record<string, string>>,
  deviceId: string,
): Record<string, GameRecordV1> {
  const out: Record<string, GameRecordV1> = {}
  if (!deviceId || deviceId === 'unknown') return out
  for (const [gameId, g] of Object.entries(games ?? {})) {
    if (!REC_ID_PATTERN.test(gameId) || !g?.players || (g.winner !== 'good' && g.winner !== 'evil')) continue
    const seat = Object.entries(devices?.[gameId] ?? {}).find(([, d]) => d === deviceId)?.[0]
    if (!seat || !g.players[seat]) continue
    const players: Record<string, SeatResult> = {}
    for (const [id, p] of Object.entries(g.players)) {
      players[id] = { name: (p.name ?? '').slice(0, 20) || '?', won: !!p.won, role: p.role, side: p.evil ? 'evil' : 'good' }
    }
    const n = Object.keys(players).length
    if (n < 1 || n > 20) continue
    const me = players[seat]
    out[gameId] = compact<GameRecordV1>({
      v: 1, game: 'botc', variant: g.script, at: g.at, room: gameId.slice(0, 6), n, me: seat,
      result: me.won ? 'win' : 'loss', role: me.role, side: me.side, len: g.days, src: 'legacy', players,
    })
  }
  return out
}

/**
 * Clocktower's records in the old stats shape, for `summarize()`. Records don't keep whether a seat was alive at the
 * end, so every seat reads as alive (summarize doesn't use it). A record of a game without a winner is left out.
 */
export function toLegacyGames(records: Record<string, GameRecordV1>): Record<string, GameRecord> {
  const out: Record<string, GameRecord> = {}
  for (const [id, r] of Object.entries(records ?? {})) {
    if (r?.game !== 'botc' || !r.players || (r.result !== 'win' && r.result !== 'loss')) continue
    const me = r.players[r.me]
    if (!me) continue
    // my side won if I won: evil won when I was evil and won, or good and lost
    const winner: 'good' | 'evil' = (me.side === 'evil') === me.won ? 'evil' : 'good'
    const players: Record<string, StatPlayer> = {}
    for (const [seat, p] of Object.entries(r.players)) {
      players[seat] = { name: p.name, role: (p.role ?? '') as StatPlayer['role'], evil: p.side === 'evil', alive: true, won: p.won }
    }
    out[id] = {
      at: r.at, script: (r.variant ?? 'troubleBrewing') as GameRecord['script'], playerCount: r.n, days: r.len ?? 0, winner, players,
    }
  }
  return out
}

/** The `devices` map for `summarize()` that makes every record's own seat one person, `key`: "games I played in". */
export function myDevices(records: Record<string, GameRecordV1>, key = 'me'): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {}
  for (const [id, r] of Object.entries(records ?? {})) if (r?.me) out[id] = { [r.me]: key }
  return out
}
