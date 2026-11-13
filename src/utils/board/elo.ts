// Elo ratings for the leaderboards (docs/spectate-leaderboards-plan.md, "Rulings"). Pure, one rating per game.
// Start 1000; K 32, falling to 16 once a player has 30 rated games. A multiplayer game is scored pairwise by placement
// (every pair of players is a match, the update is the average over opponents); a team game is scored side against side
// on each side's average rating; a draw is half a point. A game with no result (Two Rooms) is never rated.

export const START_RATING = 1000
export const K_NEW = 32
export const K_SETTLED = 16
/** Rated games after which K drops from K_NEW to K_SETTLED. */
export const SETTLE_AFTER = 30

/** One player at the table, as the game stood before it was rated. */
export interface EloEntry {
  id: string
  rating: number
  /** rated games played before this one */
  games: number
  /** 1 is best; equal ranks are a tie (a draw between them) */
  rank: number
  /** set in team games: players on one team are never matched against each other, sides meet on their average rating */
  team?: string
}

export function kFactor(games: number): number {
  return games >= SETTLE_AFTER ? K_SETTLED : K_NEW
}

/** The chance `rating` beats `opp`, 0 to 1. */
export function expected(rating: number, opp: number): number {
  return 1 / (1 + Math.pow(10, (opp - rating) / 400))
}

/** 1 for a better rank, 0.5 for a tie, 0 for a worse one. */
function scoreOf(mine: number, theirs: number): number {
  return mine < theirs ? 1 : mine === theirs ? 0.5 : 0
}

/** The matches one entry plays: [opponent rating, opponent rank]. */
function matchesFor(me: EloEntry, all: EloEntry[]): { rating: number; rank: number }[] {
  if (!me.team) return all.filter(o => o !== me).map(o => ({ rating: o.rating, rank: o.rank }))
  const sides = new Map<string, EloEntry[]>()
  for (const o of all) {
    if (o.team && o.team !== me.team) sides.set(o.team, [...(sides.get(o.team) ?? []), o])
  }
  return [...sides.values()].map(members => ({
    rating: members.reduce((s, m) => s + m.rating, 0) / members.length,
    rank: Math.min(...members.map(m => m.rank)),
  }))
}

/** The change to one player's rating from this game, in whole points (0 when there is no one to play). */
export function eloDelta(me: EloEntry, all: EloEntry[]): number {
  const games = matchesFor(me, all)
  if (!games.length) return 0
  const side = me.team ? all.filter(o => o.team === me.team) : [me]
  const mine = side.reduce((s, m) => s + m.rating, 0) / side.length
  const sum = games.reduce((s, o) => s + (scoreOf(me.rank, o.rank) - expected(mine, o.rating)), 0)
  return Math.round(kFactor(me.games) * (sum / games.length))
}

/** Every entry's change from one game, by id. Fewer than two entries (or one team only) changes nothing. */
export function rateGame(entries: EloEntry[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const e of entries) out[e.id] = eloDelta(e, entries)
  return out
}

/** How a seat finished in the host's stamp: won, lost or drew. */
export type Res = 'w' | 'l' | 'd'

/**
 * Ranks from a stamp's results: winners and drawers share first place; losers follow by `rk` (their placement, when the
 * game ranks its seats) or tie for second when it doesn't. Ranks stay comparable: a loser is always below a winner.
 */
export function ranksFromRes(res: Record<string, Res>, rk?: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [id, r] of Object.entries(res)) {
    out[id] = r === 'l' ? Math.max(2, rk?.[id] ?? 2) : 1
  }
  return out
}
