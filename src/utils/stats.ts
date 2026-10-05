// Clocktower stats: what's saved about a finished game, and the sums drawn on the stats page. Pure (no Firebase):
// statsStore.ts does the reading and writing. Only games finished after this shipped are recorded, and never a
// solo test game.
import type { BotcScript, GameState, RoleId } from '../types/game'
import { ROLES } from '../data/roles'

export interface StatPlayer {
  name: string
  role: RoleId          // their true character (the Drunk is the Drunk)
  evil: boolean         // their side when the game ended (the Goon can change)
  alive: boolean
  won: boolean
}

/** One finished game, saved once at `stats/games/<gameId>`. */
export interface GameRecord {
  at: number            // when it ended
  script: BotcScript
  playerCount: number
  days: number
  winner: 'good' | 'evil'
  players: Record<string, StatPlayer>   // by the game's player id
}

/** A rate is only shown once there are this many games behind it: three games say nothing. */
export const MIN_GAMES_FOR_RATE = 5

export function buildGameRecord(gs: GameState, now: number = Date.now()): GameRecord | null {
  if (!gs.winner) return null
  const players: Record<string, StatPlayer> = {}
  for (const p of Object.values(gs.players)) {
    if (!ROLES[p.role]) continue
    const evil = p.role === 'goon' ? (gs.goonIsEvil ?? false) : ROLES[p.role].alignment === 'evil'
    players[p.id] = { name: p.name, role: p.role, evil, alive: p.alive, won: evil === (gs.winner === 'evil') }
  }
  return { at: now, script: gs.script, playerCount: Object.keys(players).length, days: gs.dayNumber, winner: gs.winner, players }
}

export interface Tally { games: number; wins: number }
export interface RoleStat extends Tally { role: RoleId }
export interface PersonStat extends Tally {
  key: string           // their phone's id, or "name:<name>" when the phone never reported one
  name: string          // the name they used most recently
  good: Tally
  evil: Tally
  lastAt: number
}
export interface StatsSummary {
  games: number
  goodWins: number
  byScript: Partial<Record<BotcScript, { games: number; goodWins: number }>>
  /** good wins by table size */
  bySize: { size: number; games: number; goodWins: number }[]
  roles: RoleStat[]     // most played first
  people: PersonStat[]  // most games first
  averageDays: number
}

/** `devices[gameId][playerId]` is the phone that played that seat, so a person is the same across games and names. */
export function summarize(games: Record<string, GameRecord>, devices: Record<string, Record<string, string>> = {}): StatsSummary {
  const list = Object.entries(games).filter(([, g]) => g && (g.winner === 'good' || g.winner === 'evil') && g.players)
  const byScript: StatsSummary['byScript'] = {}
  const sizes = new Map<number, { games: number; goodWins: number }>()
  const roles = new Map<RoleId, RoleStat>()
  const people = new Map<string, PersonStat>()
  let goodWins = 0, days = 0

  for (const [gameId, g] of list) {
    const good = g.winner === 'good'
    if (good) goodWins++
    days += g.days ?? 0
    const s = byScript[g.script] ?? (byScript[g.script] = { games: 0, goodWins: 0 })
    s.games++; if (good) s.goodWins++
    const size = Object.keys(g.players).length
    const z = sizes.get(size) ?? { games: 0, goodWins: 0 }
    z.games++; if (good) z.goodWins++
    sizes.set(size, z)

    for (const [playerId, p] of Object.entries(g.players)) {
      const r = roles.get(p.role) ?? { role: p.role, games: 0, wins: 0 }
      r.games++; if (p.won) r.wins++
      roles.set(p.role, r)

      const key = devices[gameId]?.[playerId] ?? `name:${p.name.trim().toLowerCase()}`
      const person = people.get(key) ?? { key, name: p.name, games: 0, wins: 0, good: { games: 0, wins: 0 }, evil: { games: 0, wins: 0 }, lastAt: 0 }
      person.games++; if (p.won) person.wins++
      const side = p.evil ? person.evil : person.good
      side.games++; if (p.won) side.wins++
      if (g.at >= person.lastAt) { person.lastAt = g.at; person.name = p.name }
      people.set(key, person)
    }
  }

  return {
    games: list.length,
    goodWins,
    byScript,
    bySize: [...sizes.entries()].map(([size, v]) => ({ size, ...v })).sort((a, b) => a.size - b.size),
    roles: [...roles.values()].sort((a, b) => b.games - a.games || a.role.localeCompare(b.role)),
    people: [...people.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name)),
    averageDays: list.length ? days / list.length : 0,
  }
}

/** "64%", or null when there aren't enough games to say. */
export function rate(wins: number, games: number, min: number = MIN_GAMES_FOR_RATE): string | null {
  return games >= min ? `${Math.round((wins / games) * 100)}%` : null
}
