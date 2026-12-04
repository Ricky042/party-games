import { describe, it, expect } from 'vitest'
import { GAME_DEFS } from '../../hooks/gameDefs'
import { buildInitialSkullState, buildSkullPlayer } from '../skullLogic'
import { recId, recStamp } from './adapters'
import { stampResults } from './stampResults'
import { ranksFromRes } from '../board/elo'

const ROOM = 'ABCDEF'
const AT = 1_763_000_000_000

function skullState(winner: string | null) {
  const st = buildInitialSkullState(ROOM, 'h', 'Hana')
  st.players.b = buildSkullPlayer('b', 'Bo', false, 1)
  st.seatOrder = ['h', 'b']
  return GAME_DEFS.skull.normalize(JSON.parse(JSON.stringify({ ...st, winner })))
}

describe('stampResults', () => {
  it('stamps who won and lost, keyed by seat', () => {
    expect(stampResults('skull', skullState('b'))).toEqual({ game: 'skull', res: { h: 'l', b: 'w' } })
  })

  it('nothing before the end, and nothing for a game with no result in its state', () => {
    expect(stampResults('skull', skullState(null))).toBeNull()
    expect(stampResults('skull', null)).toBeNull()
    const rooms = { phase: 'ended', players: { a: { name: 'A' }, b: { name: 'B' } }, seatOrder: ['a', 'b'] }
    expect(stampResults('twoRooms', rooms as never)).toBeNull()
  })

  it('leaves bots out, and stamps nothing when fewer than two humans remain', () => {
    const st = { phase: 'ended', winner: 'a', players: { a: { name: 'A' }, b: { name: 'B', bot: true } }, seatOrder: ['a', 'b'] }
    expect(stampResults('harmonies', st as never)).toBeNull()
  })

  it('team games carry each seat’s side', () => {
    const st = {
      phase: 'ended', winner: 'fakeArtist', fakeArtistId: 'c',
      players: { a: { name: 'A', points: 0 }, b: { name: 'B', points: 0 }, c: { name: 'C', points: 2 } }, seatOrder: ['a', 'b', 'c'],
    }
    const out = stampResults('fakeArtist', st as never)!
    expect(out.res).toEqual({ a: 'l', b: 'l', c: 'w' })
    expect(out.sd).toEqual({ a: 'artist', b: 'artist', c: 'fakeArtist' })
  })

  it('stamps a drawn game as a draw for everyone', () => {
    expect(stampResults('lotr', { phase: 'ended', winner: { id: null }, players: { a: { name: 'A', side: 'x' }, b: { name: 'B', side: 'y' } }, seatOrder: ['a', 'b'] } as never)).toEqual({
      game: 'lotr', res: { a: 'd', b: 'd' },
    })
  })

  it('rides on the host stamp and still feeds the ranker', () => {
    const results = stampResults('skull', skullState('b'))!
    const write = recStamp({ roomCode: ROOM, rec: null }, true, AT, results)!
    expect(write.rec).toEqual({ id: recId(ROOM, AT), at: AT, game: 'skull', res: { h: 'l', b: 'w' } })
    expect(ranksFromRes(write.rec!.res!)).toEqual({ h: 2, b: 1 })
    // without results the stamp is what it always was
    expect(recStamp({ roomCode: ROOM, rec: null }, true, AT)).toEqual({ rec: { id: recId(ROOM, AT), at: AT } })
  })
})

describe('which games are rated', () => {
  it('every game with a result in its state has a board, and the server agrees; only Two Rooms, Last Light (a co-op prototype) and Crucible (a prototype) are unrated', async () => {
    const { RESULT_ADAPTERS } = await import('./adapters')
    const { RATED_GAMES } = await import('../boardStore')
    // @ts-expect-error: plain JS on purpose (the function has no build step)
    const server = await import('../../../api/_lib/board.js')
    const keys = Object.keys(RESULT_ADAPTERS) as (keyof typeof RESULT_ADAPTERS)[]
    const rated = keys.filter(k => !(RESULT_ADAPTERS[k] as { noResult?: boolean }).noResult)
    expect(keys.filter(k => !rated.includes(k))).toEqual(['twoRooms', 'lastLight', 'crucible'])
    for (const k of rated) {
      expect(RATED_GAMES as readonly string[]).toContain(k)
      expect(server.RATED_GAMES.has(k)).toBe(true)
    }
    expect(server.RATED_GAMES.has('twoRooms')).toBe(false)
  })

  it('Heat stamps a placed finish, ranking the losers by their places', () => {
    const st = {
      phase: 'ended', settings: { track: 'usa' }, seatOrder: ['a', 'b', 'c'],
      players: { a: { name: 'A', rank: 2 }, b: { name: 'B', rank: 1 }, c: { name: 'C', rank: 3 } },
    }
    const out = stampResults('heat', st as never)!
    expect(out.res).toEqual({ a: 'l', b: 'w', c: 'l' })
    expect(out.rk).toEqual({ a: 2, c: 3 })
  })
})
