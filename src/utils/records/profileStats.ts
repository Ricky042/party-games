// What the profile sheet shows, worked out from game records (pure; tested in profileStats.test.ts).
import type { GameRecordV1 } from './types'

export interface GameLine { game: string; games: number; wins: number; losses: number; draws: number; none: number; last: number }

/** One line per game played, the most played first (ties: the most recent first). */
export function summarizeByGame(records: Record<string, GameRecordV1> | null | undefined): GameLine[] {
  const by = new Map<string, GameLine>()
  for (const r of Object.values(records ?? {})) {
    if (!r || typeof r.game !== 'string') continue
    const l = by.get(r.game) ?? { game: r.game, games: 0, wins: 0, losses: 0, draws: 0, none: 0, last: 0 }
    l.games += 1
    if (r.result === 'win') l.wins += 1
    else if (r.result === 'loss') l.losses += 1
    else if (r.result === 'draw') l.draws += 1
    else l.none += 1
    l.last = Math.max(l.last, r.at ?? 0)
    by.set(r.game, l)
  }
  return [...by.values()].sort((a, b) => b.games - a.games || b.last - a.last)
}

/** The latest `n` games, newest first. */
export function recentGames(records: Record<string, GameRecordV1> | null | undefined, n = 20): { id: string; rec: GameRecordV1 }[] {
  return Object.entries(records ?? {})
    .filter(([, r]) => r && typeof r.at === 'number')
    .map(([id, rec]) => ({ id, rec }))
    .sort((a, b) => b.rec.at - a.rec.at)
    .slice(0, n)
}

export interface EveryoneSummary {
  /** phones with at least one record */
  players: number
  /** distinct games (every player holds a copy of their own, so a game counts once) */
  games: number
  perGame: { game: string; games: number }[]
  recent: { id: string; rec: GameRecordV1 }[]
}

/** A developer's view of the whole `history` node. */
export function everyoneSummary(all: Record<string, Record<string, GameRecordV1>> | null | undefined, n = 20): EveryoneSummary {
  const seen = new Map<string, GameRecordV1>()
  let players = 0
  for (const mine of Object.values(all ?? {})) {
    if (!mine || !Object.keys(mine).length) continue
    players += 1
    for (const [id, rec] of Object.entries(mine)) if (rec && !seen.has(id)) seen.set(id, rec)
  }
  const per = new Map<string, number>()
  for (const r of seen.values()) per.set(r.game, (per.get(r.game) ?? 0) + 1)
  return {
    players, games: seen.size,
    perGame: [...per].map(([game, games]) => ({ game, games })).sort((a, b) => b.games - a.games),
    recent: recentGames(Object.fromEntries(seen), n),
  }
}

const RESULT_WORD: Record<string, string> = { win: 'Won', loss: 'Lost', draw: 'Drew', none: 'Played' }
export const resultWord = (r: string) => RESULT_WORD[r] ?? 'Played'

/** "3 Nov" / "3 Nov 2025" (the year only when it isn't this one). */
export function shortDate(at: number, now: number = Date.now()): string {
  const d = new Date(at)
  const month = d.toLocaleString('en-GB', { month: 'short' })
  return d.getFullYear() === new Date(now).getFullYear() ? `${d.getDate()} ${month}` : `${d.getDate()} ${month} ${d.getFullYear()}`
}

/** The recap shown when a game has been saved: what was saved and the running record for that game. */
export function recapText(gameName: string, line: GameLine | undefined, result: string): { message: string; detail: string } {
  const message = result === 'win' ? 'Saved: you won' : result === 'loss' ? 'Saved: you lost' : result === 'draw' ? 'Saved: a draw' : 'Saved to your record'
  if (!line) return { message, detail: gameName }
  const won = line.wins ? `, ${line.wins} won` : ''
  return { message, detail: `${gameName}: ${line.games} ${line.games === 1 ? 'game' : 'games'}${won}` }
}
