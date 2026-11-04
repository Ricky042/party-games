import { describe, it, expect } from 'vitest'
import { listOpenRooms, openRoomEntry, openedAgo } from './openRooms'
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

  it('shows newest first and leaves out full rooms and bad entries', () => {
    const list = listOpenRooms({
      AAAAAA: { game: 'duel', host: 'X', players: 2, max: 2, at: 5 },
      BBBBBB: { game: 'botc', host: 'Y', players: 4, at: 1 },
      CCCCCC: { game: 'harmonies', host: 'Z', players: 1, max: 6, at: 9 },
      DDDDDD: { game: 'botc' },
    })
    expect(list.map(r => r.code)).toEqual(['CCCCCC', 'BBBBBB'])
  })

  it('says how long ago a room was opened', () => {
    expect(openedAgo(0, 30_000)).toBe('just now')
    expect(openedAgo(0, 5 * 60_000)).toBe('5 min ago')
    expect(openedAgo(0, 125 * 60_000)).toBe('2 h ago')
  })
})
