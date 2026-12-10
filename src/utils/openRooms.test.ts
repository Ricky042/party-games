import { describe, it, expect } from 'vitest'
import { deadReason, joinable, listable, listOpenRooms, listingMax, listingState, openRoomEntry, openedAgo, seatsText } from './openRooms'
import type { Room } from './roomSeats'

const lobby = (extra: Partial<Room & { open: number | null; script: string }> = {}) => ({
  phase: 'lobby',
  players: { a: { id: 'a', name: 'Ann', isHost: true }, b: { id: 'b', name: 'Bo' } },
  open: 1000,
  ...extra,
})

describe('open rooms', () => {
  it('lists an open lobby with its host and player count', () => {
    expect(openRoomEntry(lobby(), 'harmonies', 6)).toEqual({ game: 'harmonies', host: 'Ann', players: 2, max: 6, at: 1000 })
  })

  it('keeps the Clocktower script so Prey shows as Prey', () => {
    expect(openRoomEntry(lobby({ script: 'prey' }), 'botc')?.script).toBe('prey')
  })

  it('lists nothing in solo test mode', () => {
    expect(openRoomEntry(lobby({ solo: true }), 'botc')).toBeNull()
    expect(openRoomEntry(lobby({ solo: true, open: null }), 'botc')).toBeNull()
  })

  it('reads newest first, marks full rooms and drops bad entries', () => {
    const list = listOpenRooms({
      AAAAAA: { game: 'duel', host: 'X', players: 2, max: 2, at: 5 },
      BBBBBB: { game: 'botc', host: 'Y', players: 4, at: 1 },
      CCCCCC: { game: 'harmonies', host: 'Z', players: 1, max: 6, at: 9 },
      DDDDDD: { game: 'botc' },
    })
    expect(list.map(r => r.code)).toEqual(['CCCCCC', 'AAAAAA', 'BBBBBB'])
    expect(list[1].full).toBe(true)
    expect(joinable(list).map(r => r.code)).toEqual(['CCCCCC', 'BBBBBB'])
  })

  it('gives the lobby its listing state: off, on, full or offline', () => {
    expect(listingState(lobby({ open: null }), 6, true)).toBe('off')
    expect(listingState(lobby({ phase: 'play' }), 6, true)).toBe('off')
    expect(listingState(lobby(), 6, true)).toBe('on')
    expect(listingState(lobby(), 2, true)).toBe('full')
    expect(listingState(lobby(), 6, false)).toBe('offline')
    expect(listingState(lobby(), undefined, true)).toBe('on')
  })

  it('lists Clocktower with 15 seats, and other games with their join limit', () => {
    expect(listingMax('botc')).toBe(15)
    expect(listingMax('harmonies', 6)).toBe(6)
    expect(listingMax('whatOnEarth')).toBeUndefined()
  })

  it('says why a tapped room can no longer be joined', () => {
    expect(deadReason(null)).toBe('unlisted')
    expect(deadReason({ phase: 'night', open: 1 })).toBe('started')
    expect(deadReason({ phase: 'lobby', open: 1, players: 2 }, 2)).toBe('filled')
    expect(deadReason({ phase: 'lobby', open: null, players: 1 }, 2)).toBe('unlisted')
    expect(deadReason({ phase: 'lobby', open: 1, players: 1 }, 2)).toBeNull()
  })

  it('counts seats and says how long ago a room was listed', () => {
    expect(seatsText(6, 15)).toBe('6 of 15')
    expect(seatsText(3)).toBe('3 joined')
    expect(openedAgo(0, 30_000)).toBe('just now')
    expect(openedAgo(0, 5 * 60_000)).toBe('5 min ago')
    expect(openedAgo(0, 125 * 60_000)).toBe('2 h ago')
  })
})

describe('open rooms: a started game stays on the list, to watch', () => {
  const started = (over: Partial<Room> = {}): Room => ({
    phase: 'playing', live: 500, players: { a: { id: 'a', name: 'Ann', isHost: true }, b: { id: 'b', name: 'Bo' } }, ...over,
  } as Room)
  it('is listed as live, with the time it was first listed', () => {
    expect(openRoomEntry(started(), 'skull', 6)).toEqual({ game: 'skull', host: 'Ann', players: 2, at: 500, max: 6, live: true })
  })
  it('is not listed once the host turns watching off, in a solo room, or if it was never listed', () => {
    expect(openRoomEntry(started({ watch: false }), 'skull')).toBeNull()
    expect(openRoomEntry(started({ solo: true }), 'skull')).toBeNull()
    // the moment after the start, before the host's phone has moved `open` to `live`: already live, no gap
    expect(openRoomEntry(started({ live: null, open: 400 }), 'skull')).toEqual({ game: 'skull', host: 'Ann', players: 2, at: 400, live: true })
  })
  it('back in its lobby it is joinable only if the host lists it again', () => {
    expect(openRoomEntry(started({ phase: 'lobby' }), 'skull')).toEqual({ game: 'skull', host: 'Ann', players: 2, at: 0, watchOnly: true })
    expect(openRoomEntry(started({ phase: 'lobby', open: 900 }), 'skull')).toEqual({ game: 'skull', host: 'Ann', players: 2, at: 900 })
  })
  it('the list keeps it apart: never full, never joinable, shown', () => {
    const rooms = listOpenRooms({
      AAAAAA: { game: 'skull', host: 'Ann', players: 6, max: 6, at: 3, live: true },
      BBBBBB: { game: 'skull', host: 'Bo', players: 6, max: 6, at: 2 },
      CCCCCC: { game: 'skull', host: 'Cy', players: 2, max: 6, at: 1 },
    })
    expect(rooms.map(r => [r.code, !!r.live, !!r.full])).toEqual([['BBBBBB', false, true], ['CCCCCC', false, false], ['AAAAAA', true, false]])
    expect(joinable(rooms).map(r => r.code)).toEqual(['CCCCCC'])
    expect(listable(rooms).map(r => r.code)).toEqual(['CCCCCC', 'AAAAAA'])
  })
})

describe('open rooms: every room is on the list, only listed lobbies are joinable', () => {
  const base = { players: { a: { id: 'a', name: 'Ann', isHost: true }, b: { id: 'b', name: 'Bo' } }, createdAt: 200 }
  const room = (over: Partial<Room & { open: number | null }> = {}) => ({ phase: 'lobby', ...base, ...over }) as Room
  const E = { game: 'skull', host: 'Ann', players: 2 }

  it('an unlisted lobby is watch only, timed from when the room was made', () => {
    expect(openRoomEntry(room(), 'skull')).toEqual({ ...E, at: 200, watchOnly: true })
    expect(openRoomEntry(room({ open: null }), 'skull', 6)).toEqual({ ...E, at: 200, max: 6, watchOnly: true })
  })
  it('a listed lobby is joinable: no marker, timed from when it was listed', () => {
    expect(openRoomEntry(room({ open: 900 }), 'skull')).toEqual({ ...E, at: 900 })
  })
  it('watching off: no entry, unless it is a lobby listed for joining (noWatch)', () => {
    expect(openRoomEntry(room({ watch: false }), 'skull')).toBeNull()
    expect(openRoomEntry(room({ watch: false, open: 900 }), 'skull')).toEqual({ ...E, at: 900, noWatch: true })
    expect(openRoomEntry(room({ phase: 'playing', watch: false, live: 900 }), 'skull')).toBeNull()
    expect(openRoomEntry(room({ phase: 'playing', watch: false }), 'skull')).toBeNull()
  })
  it('a game in play that was never listed is live and watch only', () => {
    expect(openRoomEntry(room({ phase: 'playing' }), 'skull')).toEqual({ ...E, at: 200, live: true, watchOnly: true })
    expect(openRoomEntry(room({ phase: 'night', open: null }), 'botc')).toMatchObject({ live: true, watchOnly: true })
  })
  it('a listed game in play is live and keeps its listed time, with no watchOnly', () => {
    expect(openRoomEntry(room({ phase: 'playing', live: 700 }), 'skull')).toEqual({ ...E, at: 700, live: true })
  })
  it('solo rooms and rooms with no host have no entry', () => {
    expect(openRoomEntry(room({ solo: true }), 'skull')).toBeNull()
    expect(openRoomEntry({ phase: 'lobby', players: { b: { id: 'b', name: 'Bo' } } } as Room, 'skull')).toBeNull()
  })
  it('a room with no createdAt still gets a stable time', () => {
    expect(openRoomEntry(room({ createdAt: undefined }), 'skull')?.at).toBe(0)
  })

  const raw = {
    PRIV11: { game: 'skull', host: 'P', players: 3, max: 3, at: 50, watchOnly: true },
    PLAY11: { game: 'skull', host: 'L', players: 3, at: 10, live: true },
    PLAY22: { game: 'skull', host: 'M', players: 3, at: 30, live: true, watchOnly: true },
    LOBB11: { game: 'skull', host: 'J', players: 1, max: 6, at: 20 },
    LOBB22: { game: 'skull', host: 'K', players: 2, max: 6, at: 40, noWatch: true },
    PRIV22: { game: 'skull', host: 'Q', players: 1, at: 60, watchOnly: true },
    FULL11: { game: 'skull', host: 'F', players: 6, max: 6, at: 70 },
  }
  const rooms = listOpenRooms(raw)
  it('orders joinable lobbies, then games in play, then private lobbies, each newest first', () => {
    expect(rooms.map(r => r.code)).toEqual(['FULL11', 'LOBB22', 'LOBB11', 'PLAY22', 'PLAY11', 'PRIV22', 'PRIV11'])
  })
  it('only listed, not-full lobbies are joinable; all but full ones are listable', () => {
    expect(joinable(rooms).map(r => r.code)).toEqual(['LOBB22', 'LOBB11'])
    expect(listable(rooms).map(r => r.code)).toEqual(['LOBB22', 'LOBB11', 'PLAY22', 'PLAY11', 'PRIV22', 'PRIV11'])
  })
  it('a private lobby is never marked full, and the markers survive reading', () => {
    expect(rooms.find(r => r.code === 'PRIV11')).toMatchObject({ watchOnly: true })
    expect(rooms.find(r => r.code === 'PRIV11')?.full).toBeUndefined()
    expect(rooms.find(r => r.code === 'LOBB22')?.noWatch).toBe(true)
    expect(rooms.find(r => r.code === 'FULL11')?.full).toBe(true)
  })
})
