import { describe, it, expect } from 'vitest'
import { buildGameRecord, rate, summarize } from './stats'
import type { GameRecord } from './stats'
import type { GameState, Player } from '../types/game'

const p = (id: string, role: string, alive = true) => ({ id, name: id.toUpperCase(), role, displayRole: role, alive } as unknown as Player)

describe('stats', () => {
  it('records a finished game: true roles, sides and who won', () => {
    const gs = {
      script: 'badMoonRising', winner: 'evil', dayNumber: 3, goonIsEvil: true,
      players: { a: p('a', 'chef'), b: p('b', 'zombuul'), c: p('c', 'goon', false) },
    } as unknown as GameState
    const rec = buildGameRecord(gs, 123)!
    expect(rec).toMatchObject({ at: 123, script: 'badMoonRising', winner: 'evil', days: 3, playerCount: 3 })
    expect(rec.players.a).toMatchObject({ role: 'chef', evil: false, won: false })
    expect(rec.players.b).toMatchObject({ role: 'zombuul', evil: true, won: true })
    // the Goon counts for the side it ended on
    expect(rec.players.c).toMatchObject({ evil: true, won: true, alive: false })
    expect(buildGameRecord({ ...gs, winner: null } as GameState)).toBe(null)
  })

  it('sums teams, characters and people, following a phone across names', () => {
    const game = (at: number, winner: 'good' | 'evil', names: [string, string]): GameRecord => ({
      at, script: 'troubleBrewing', playerCount: 2, days: 2, winner,
      players: {
        x: { name: names[0], role: 'chef', evil: false, alive: true, won: winner === 'good' },
        y: { name: names[1], role: 'imp', evil: true, alive: false, won: winner === 'evil' },
      },
    })
    const games = { g1: game(1, 'good', ['Sam', 'Iris']), g2: game(2, 'evil', ['Sammy', 'Iris']) }
    const devices = { g1: { x: 'phoneA' }, g2: { x: 'phoneA' } }
    const s = summarize(games, devices)
    expect(s.games).toBe(2)
    expect(s.goodWins).toBe(1)
    expect(s.roles.find(r => r.role === 'imp')).toMatchObject({ games: 2, wins: 1 })
    // one person on phoneA, shown under their latest name; Iris has no phone id, so she's grouped by name
    expect(s.people.find(x => x.key === 'phoneA')).toMatchObject({ name: 'Sammy', games: 2, wins: 1, good: { games: 2, wins: 1 } })
    expect(s.people.find(x => x.key === 'name:iris')).toMatchObject({ games: 2, evil: { games: 2, wins: 1 } })
    expect(s.bySize).toEqual([{ size: 2, games: 2, goodWins: 1 }])
  })

  it('holds a rate back until there are enough games', () => {
    expect(rate(2, 3)).toBe(null)
    expect(rate(3, 5)).toBe('60%')
  })
})
