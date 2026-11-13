import { describe, it, expect } from 'vitest'
import { GAME_DEFS, NO_GAME, RETIRED_GAME_KEYS, activeGameKey, gameKeyOf, retiredGameOf } from './gameDefs'
import type { GameKey } from './gameDefs'

const KEYS = Object.keys(GAME_DEFS) as GameKey[]

describe('game definitions', () => {
  it('has one for every game state', () => {
    expect(KEYS.sort()).toEqual(Object.keys(NO_GAME).sort())
  })

  it.each(KEYS)('%s: a new room is a lobby with the host seated', key => {
    const room = GAME_DEFS[key].initial('ABCDEF', 'host', 'Ana') as Record<string, any>
    // database.rules.json refuses a room without these two
    expect(room.roomCode).toBe('ABCDEF')
    expect(room.phase).toBe('lobby')
    expect(room.players.host).toMatchObject({ name: 'Ana', isHost: true })
    expect(room.seatOrder).toEqual(['host'])
    expect(room.gameType).toBe(key === 'botc' ? undefined : key)
    if (GAME_DEFS[key].hostIdOnRoom) expect(room.hostId).toBe('host')
    // Firebase rejects undefined anywhere in a write
    expect(JSON.stringify(room)).toBe(JSON.stringify(JSON.parse(JSON.stringify(room))))
    expect(Object.values(room)).not.toContain(undefined)
  })

  it.each(KEYS)('%s: a joining player is not the host, and the room reads back', key => {
    const def = GAME_DEFS[key]
    const room = def.initial('ABCDEF', 'host', 'Ana') as Record<string, any>
    const guest = def.player('guest', 'Ben', false, 1) as Record<string, any>
    expect(guest).toMatchObject({ name: 'Ben', isHost: false })
    expect(Object.values(guest)).not.toContain(undefined)
    // through Firebase and back: empty lists and objects are dropped on the way
    const stored = JSON.parse(JSON.stringify({ ...room, players: { ...room.players, guest }, seatOrder: ['host', 'guest'] }))
    const state = def.normalize(stored)
    expect(gameKeyOf(stored)).toBe(key)
    expect(Object.keys(state.players)).toEqual(['host', 'guest'])
    expect(activeGameKey({ ...NO_GAME, [key]: state })).toBe(key)
  })

  it('reads a room with no game type, or an unknown one, as Clocktower', () => {
    expect(gameKeyOf({})).toBe('botc')
    expect(gameKeyOf(null)).toBe('botc')
    expect(gameKeyOf({ gameType: 'toString' })).toBe('botc')
    expect(activeGameKey(NO_GAME)).toBeNull()
  })

  it("knows a retired game's room (the Rework, DC Origins) and never makes it a live game", () => {
    expect(retiredGameOf({ gameType: 'dcRework' })).toBe('dcRework')
    expect(retiredGameOf({ gameType: 'dcOrigins' })).toBe('dcOrigins')
    for (const key of [...KEYS, undefined, 'toString']) expect(retiredGameOf({ gameType: key })).toBeNull()
    expect(retiredGameOf(null)).toBeNull()
    for (const key of RETIRED_GAME_KEYS) expect(Object.keys(GAME_DEFS)).not.toContain(key)
  })
})
