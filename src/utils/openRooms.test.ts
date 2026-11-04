import { describe, it, expect } from 'vitest'
import { deadReason, joinable, listOpenRooms, listingMax, listingState, openRoomEntry, openedAgo, seatsText } from './openRooms'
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

  it('lists nothing once the game starts, when not opened, or in solo test mode', () => {
    expect(openRoomEntry(lobby({ phase: 'night' }), 'botc')).toBeNull()
    expect(openRoomEntry(lobby({ open: null }), 'botc')).toBeNull()
    expect(openRoomEntry(lobby({ solo: true }), 'botc')).toBeNull()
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
