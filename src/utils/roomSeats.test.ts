import { describe, it, expect } from 'vitest'
import {
  awaySeats, canJoinLate, canWatchFromLobby, heirOf, emptyWithout, hostOf, hostPaths, nextHost, nobodyElseConnected, shouldCloseRoom,
  EMPTY_ROOM_MS, EMPTY_SOLO_ROOM_MS, PAUSED_GAME_MS, OLD_ROOM_MS, MAX_ROOM_MS,
} from './roomSeats'
import type { Room, Seat } from './roomSeats'
import { buildInitialWOEState, buildWOEPlayer, joinWOELate, resolveWOETurn, startWOEGame } from './woeGameLogic'
import type { WOEGameState } from '../types/whatOnEarth'

const seat = (id: string, extra: Partial<Seat> = {}): Seat => ({ id, name: id.toUpperCase(), connected: true, ...extra })
const room = (seats: Seat[], extra: Partial<Room> = {}): Room => ({
  phase: 'playing', players: Object.fromEntries(seats.map(s => [s.id, s])), seatOrder: seats.map(s => s.id), ...extra,
})

describe('seats in a room', () => {
  it('offers only seats whose phone is away, and never a bot', () => {
    const r = room([seat('a', { isHost: true }), seat('b', { connected: false }), seat('c'), seat('d', { connected: false, bot: 'hard' })])
    expect(awaySeats(r).map(s => s.id)).toEqual(['b'])
  })

  it('hands the host to the next connected person in seat order', () => {
    const r = room([seat('a'), seat('b', { isHost: true }), seat('c', { connected: false }), seat('d', { bot: 'easy' }), seat('e')], { hostId: 'b' })
    expect(hostOf(r)?.id).toBe('b')
    expect(nextHost(r, 'b')?.id).toBe('e')
    expect(hostPaths(r, 'e')).toEqual({ 'players/b/isHost': false, 'players/e/isHost': true, hostId: 'e' })
  })

  it('wraps round the table, and finds nobody when everyone else is away', () => {
    expect(nextHost(room([seat('a'), seat('b', { connected: false }), seat('c', { isHost: true })]), 'c')?.id).toBe('a')
    expect(nextHost(room([seat('a', { isHost: true }), seat('b', { connected: false })]), 'a')).toBeNull()
  })

  it('only writes hostId for games that keep one', () => {
    expect(hostPaths(room([seat('a', { isHost: true }), seat('b')]), 'b')).toEqual({ 'players/a/isHost': false, 'players/b/isHost': true })
  })

  it('closes the room when the last person leaves, but not while someone is only away', () => {
    const left = { connected: false, left: true }
    expect(emptyWithout(room([seat('a'), seat('b', left), seat('c', { bot: 'easy' })]), 'a')).toBe(true)
    const away = room([seat('a'), seat('b', { connected: false })])
    expect(emptyWithout(away, 'a')).toBe(false)
    expect(nobodyElseConnected(away, 'a')).toBe(true)
    expect(nobodyElseConnected(room([seat('a'), seat('b')]), 'a')).toBe(false)
  })

  it('lets new players join late only in What On Earth, mid-game, unless the host turned it off', () => {
    expect(canJoinLate(room([], { gameType: 'whatOnEarth', allowLateJoin: true }))).toBe(true)
    expect(canJoinLate(room([], { gameType: 'whatOnEarth', allowLateJoin: false }))).toBe(false)
    expect(canJoinLate(room([], { gameType: 'whatOnEarth', phase: 'ended' }))).toBe(false)
    expect(canJoinLate(room([], { gameType: 'skull' }))).toBe(false)
    expect(canJoinLate(room([]))).toBe(false) // Clocktower, until travellers exist
  })
})

describe('closing unattended rooms', () => {
  const now = 1_800_000_000_000
  const MIN = 60 * 1000, DAY = 24 * 60 * MIN
  const gone = [seat('a', { connected: false }), seat('b', { connected: false })]

  it('keeps a game in progress for a week after the last phone goes, so it can be picked up later', () => {
    const paused = (idleFor: number, phase = 'playing') => room(gone, { phase, idleAt: now - idleFor, createdAt: now - idleFor - MIN })
    expect(shouldCloseRoom(paused(31 * MIN), now)).toBe(false)
    expect(shouldCloseRoom(paused(3 * DAY), now)).toBe(false)             // older than a day, still kept
    expect(shouldCloseRoom(paused(3 * DAY, 'lastRound'), now)).toBe(false)
    expect(shouldCloseRoom(paused(3 * DAY, 'night'), now)).toBe(false)
    expect(shouldCloseRoom(paused(PAUSED_GAME_MS), now)).toBe(true)
  })

  it('closes a lobby or a finished game after half an hour, and a solo test room after five minutes', () => {
    for (const phase of ['lobby', 'ended']) {
      expect(shouldCloseRoom(room(gone, { phase, idleAt: now - 29 * MIN }), now)).toBe(false)
      expect(shouldCloseRoom(room(gone, { phase, idleAt: now - EMPTY_ROOM_MS }), now)).toBe(true)
    }
    expect(shouldCloseRoom(room(gone, { solo: true, idleAt: now - 4 * MIN }), now)).toBe(false)
    expect(shouldCloseRoom(room(gone, { solo: true, idleAt: now - EMPTY_SOLO_ROOM_MS }), now)).toBe(true)
  })

  it('never closes a room someone is connected to, until the 30-day limit', () => {
    const live = (age: number) => room([seat('a'), seat('b', { connected: false })], { createdAt: now - age })
    expect(shouldCloseRoom(live(2 * OLD_ROOM_MS), now)).toBe(false)
    expect(shouldCloseRoom(live(MAX_ROOM_MS), now)).toBe(true)
  })

  it('closes a day-old room with no idle stamp and nobody connected (from before the stamp existed)', () => {
    expect(shouldCloseRoom(room(gone, { createdAt: now - OLD_ROOM_MS }), now)).toBe(true)
    expect(shouldCloseRoom(room(gone, { createdAt: now - OLD_ROOM_MS + MIN }), now)).toBe(false)
  })
})

/** Apply Firebase-style paths ('players/x', 'teams/A/memberIds') to a state. */
function apply(gs: WOEGameState, paths: Record<string, unknown>): WOEGameState {
  const out = JSON.parse(JSON.stringify(gs))
  for (const [path, value] of Object.entries(paths)) {
    const keys = path.split('/')
    let at = out
    for (const k of keys.slice(0, -1)) at = at[k]
    at[keys[keys.length - 1]] = JSON.parse(JSON.stringify(value))
  }
  return out
}

function table(n: number): WOEGameState {
  let gs = buildInitialWOEState('ABCDEF', 'p0', 'P0')
  for (let i = 1; i < n; i++) {
    gs = { ...gs, players: { ...gs.players, [`p${i}`]: buildWOEPlayer(`p${i}`, `P${i}`, false, i) }, seatOrder: [...gs.seatOrder, `p${i}`] }
  }
  return { ...gs, ...startWOEGame(gs, 99, 150) } as WOEGameState
}
const next = (gs: WOEGameState) => ({ ...gs, ...resolveWOETurn(gs) }) as WOEGameState

describe('joining What On Earth late (free-for-all)', () => {
  it('starts level with whoever is last', () => {
    let gs = table(4)
    gs = { ...gs, players: { ...gs.players, p0: { ...gs.players.p0, score: 7 }, p1: { ...gs.players.p1, score: 3 }, p2: { ...gs.players.p2, score: 5 }, p3: { ...gs.players.p3, score: 4 } } }
    const after = apply(gs, joinWOELate(gs, buildWOEPlayer('new', 'New', false, 4)))
    expect(after.players.new.score).toBe(3)
    expect(after.seatOrder).toHaveLength(5)
  })

  it('keeps the rotation going from any point in a lap, and gives the newcomer the last seat of it', () => {
    for (let n = 4; n <= 7; n++) {
      for (let played = 0; played < 2 * n; played++) {
        let gs = table(n)
        for (let i = 0; i < played; i++) gs = next(gs)
        const [, second] = gs.alienIds!
        const left = n - 1 - (gs.turnIndex % n)                 // turns left in the lap after this one, before the join
        let after = apply(gs, joinWOELate(gs, buildWOEPlayer('new', 'New', false, n)))

        // the lap's remaining turns carry on as they would have: each turn's first Alien was the last turn's second
        const firsts: string[] = []
        for (let i = 0; i < left; i++) { after = next(after); firsts.push(after.alienIds![0]) }
        if (left > 0) expect(firsts[0]).toBe(second)
        expect(firsts).not.toContain('new')
        // then one extra turn, led by the newcomer, before the next lap begins
        after = next(after)
        expect(after.alienIds![0]).toBe('new')
        expect((after.turnIndex + 1) % (n + 1)).toBe(0)
      }
    }
  })
})

describe('joining What On Earth late (teams)', () => {
  it('joins the smaller team at the end of its rotation', () => {
    const gs = { ...table(5), mode: 'teams' as const, teams: {
      A: { memberIds: ['p0', 'p1', 'p2'], alienIndex: 1, position: 0, skipsUsedThisTurn: 0 },
      B: { memberIds: ['p3', 'p4'], alienIndex: 0, position: 0, skipsUsedThisTurn: 0 },
    } }
    const after = apply(gs, joinWOELate(gs, buildWOEPlayer('new', 'New', false, 5)))
    expect(after.teams!.B.memberIds).toEqual(['p3', 'p4', 'new'])
    expect(after.teams!.A.memberIds).toEqual(['p0', 'p1', 'p2'])
  })
})

describe('canWatchFromLobby', () => {
  const seat = (name: string, extra: Record<string, unknown> = {}) => ({ id: name, name, ...extra })
  const lobby = (players: Record<string, ReturnType<typeof seat>>, extra: Record<string, unknown> = {}) => ({ phase: 'lobby', players, ...extra }) as Parameters<typeof canWatchFromLobby>[0]
  it('is offered in a lobby with another person at the table', () => {
    expect(canWatchFromLobby(lobby({ a: seat('a'), b: seat('b') }), 'a')).toBe(true)
  })
  it('is not offered to the only person, or when the others are bots', () => {
    expect(canWatchFromLobby(lobby({ a: seat('a') }), 'a')).toBe(false)
    expect(canWatchFromLobby(lobby({ a: seat('a'), b: seat('b', { bot: 'easy' }) }), 'a')).toBe(false)
  })
  it('is not offered once the game has started, in a solo room, or with watching off', () => {
    expect(canWatchFromLobby({ ...lobby({ a: seat('a'), b: seat('b') }), phase: 'playing' }, 'a')).toBe(false)
    expect(canWatchFromLobby(lobby({ a: seat('a'), b: seat('b') }, { solo: true }), 'a')).toBe(false)
    expect(canWatchFromLobby(lobby({ a: seat('a'), b: seat('b') }, { watch: false }), 'a')).toBe(false)
    expect(canWatchFromLobby(lobby({ a: seat('a'), b: seat('b') }), 'zz')).toBe(false)
  })
  it('names the first other person as the heir', () => {
    expect(heirOf(lobby({ a: seat('a'), x: seat('x', { bot: 'easy' }), b: seat('b') })!, 'a')?.name).toBe('b')
  })
})
