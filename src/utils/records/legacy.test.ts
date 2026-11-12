import { describe, it, expect } from 'vitest'
import { legacyToRecords, myDevices, toLegacyGames, REC_ID_PATTERN } from './legacy'
import { buildRecord } from './build'
import { summarize } from '../stats'
import type { GameRecord } from '../stats'
import type { GameState, Player } from '../../types/game'

// The fixtures of stats.test.ts, under ids the history rules take (the old `g1`/`g2` don't match the pattern).
const G1 = 'ABCDEF-1', G2 = 'ABCDEF-2'
const game = (at: number, winner: 'good' | 'evil', names: [string, string]): GameRecord => ({
  at, script: 'troubleBrewing', playerCount: 2, days: 2, winner,
  players: {
    x: { name: names[0], role: 'chef', evil: false, alive: true, won: winner === 'good' },
    y: { name: names[1], role: 'imp', evil: true, alive: false, won: winner === 'evil' },
  },
})
const games = { [G1]: game(1, 'good', ['Sam', 'Iris']), [G2]: game(2, 'evil', ['Sammy', 'Iris']) }
const devices = { [G1]: { x: 'phoneA' }, [G2]: { x: 'phoneA' } }

describe('legacyToRecords', () => {
  it('keeps only the games this phone reported a seat for, under the same ids', () => {
    const recs = legacyToRecords(games, devices, 'phoneA')
    expect(Object.keys(recs).sort()).toEqual([G1, G2])
    expect(recs[G1]).toEqual({
      v: 1, game: 'botc', variant: 'troubleBrewing', at: 1, room: 'ABCDEF', n: 2, me: 'x', result: 'win', role: 'chef', side: 'good', len: 2, src: 'legacy',
      players: { x: { name: 'Sam', won: true, role: 'chef', side: 'good' }, y: { name: 'Iris', won: false, role: 'imp', side: 'evil' } },
    })
    expect(recs[G2]).toMatchObject({ result: 'loss', me: 'x', at: 2 })
    for (const id of Object.keys(recs)) expect(id).toMatch(REC_ID_PATTERN)
  })
  it('skips other phones, unknown phones, bad ids and games without a winner', () => {
    expect(legacyToRecords(games, devices, 'phoneB')).toEqual({})
    expect(legacyToRecords(games, devices, 'unknown')).toEqual({})
    expect(legacyToRecords(games, {}, 'phoneA')).toEqual({})
    expect(legacyToRecords({ g1: game(1, 'good', ['A', 'B']) }, { g1: { x: 'phoneA' } }, 'phoneA')).toEqual({})
    const noWinner = { ...game(1, 'good', ['A', 'B']), winner: null } as unknown as GameRecord
    expect(legacyToRecords({ [G1]: noWinner }, devices, 'phoneA')).toEqual({})
  })
  it('a seat on the device map that the game has no player for is skipped', () => {
    expect(legacyToRecords(games, { [G1]: { z: 'phoneA' } }, 'phoneA')).toEqual({})
  })
})

describe('toLegacyGames + summarize', () => {
  it('gives the same numbers as stats.test.ts for the games I played in', () => {
    const recs = legacyToRecords(games, devices, 'phoneA')
    const legacy = toLegacyGames(recs)
    const s = summarize(legacy, myDevices(recs, 'phoneA'))
    const was = summarize(games, devices)
    expect(s.games).toBe(2)
    expect(s.goodWins).toBe(1)
    expect(s.roles.find(r => r.role === 'imp')).toMatchObject({ games: 2, wins: 1 })
    expect(s.people.find(x => x.key === 'phoneA')).toMatchObject({ name: 'Sammy', games: 2, wins: 1, good: { games: 2, wins: 1 } })
    expect(s.people.find(x => x.key === 'name:iris')).toMatchObject({ games: 2, evil: { games: 2, wins: 1 } })
    expect(s.bySize).toEqual([{ size: 2, games: 2, goodWins: 1 }])
    // identical to the old sums, field for field
    expect(s).toEqual(was)
  })
  it('works out the winning side from my seat, either side', () => {
    const recs = legacyToRecords(games, { [G1]: { y: 'p' }, [G2]: { y: 'p' } }, 'p')
    const legacy = toLegacyGames(recs)
    expect(legacy[G1].winner).toBe('good')
    expect(legacy[G2].winner).toBe('evil')
  })
  it('reads records built from a real game, and ignores other games and draws', () => {
    const bp = (id: string, role: string) => ({ id, name: id.toUpperCase(), role, displayRole: role, alive: true } as unknown as Player)
    const gs = { phase: 'ended', script: 'badMoonRising', winner: 'good', dayNumber: 4, players: { a: bp('a', 'chef'), b: bp('b', 'zombuul') } } as unknown as GameState
    const rec = buildRecord('botc', gs, 'ABCDEF', 'b', 9)!
    const other = { ...rec, game: 'skull' as const }
    const legacy = toLegacyGames({ 'ABCDEF-a': rec, 'ABCDEF-b': other, 'ABCDEF-c': { ...rec, result: 'draw' } })
    expect(Object.keys(legacy)).toEqual(['ABCDEF-a'])
    expect(legacy['ABCDEF-a']).toMatchObject({ at: 9, script: 'badMoonRising', winner: 'good', days: 4, playerCount: 2 })
    expect(legacy['ABCDEF-a'].players.b).toMatchObject({ role: 'zombuul', evil: true, won: false })
  })
})
