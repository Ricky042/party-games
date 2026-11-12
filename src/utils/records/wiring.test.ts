// The data layer's wiring (plan steps 5-8): the record a phone builds from its room, the host's stamp, the migration's
// decisions and the Stats screen's choice between the history and the old stats.
import { describe, it, expect } from 'vitest'
import { roomRecord, isGameOver, withSeatUids } from './fromRoom'
import { recId, recStamp } from './adapters'
import { missingRecords, migratedWrite, shouldMigrate } from './migrate'
import { historySummary } from './statsSource'
import { legacyToRecords, REC_ID_PATTERN } from './legacy'
import { summarize } from '../stats'
import type { GameRecord } from '../stats'
import type { Profile } from './types'
import { GAME_DEFS } from '../../hooks/gameDefs'
import { buildInitialSkullState, buildSkullPlayer } from '../skullLogic'

const ROOM = 'ABCDEF'
const AT = 1_763_000_000_000
const ID = recId(ROOM, AT)

/** A finished Skull room as Firebase holds it: uids on the seats, the host's stamp. */
function skullRoom(extra: Record<string, unknown> = {}) {
  const st = buildInitialSkullState(ROOM, 'h', 'Hana')
  st.players.b = buildSkullPlayer('b', 'Bo', false, 1)
  st.seatOrder = ['h', 'b']
  const raw = JSON.parse(JSON.stringify({ ...st, winner: 'b' })) as Record<string, unknown> & { players: Record<string, Record<string, unknown>> }
  raw.players.h.uid = 'uidH'
  raw.players.b.uid = 'uidB'
  return { ...raw, rec: { id: ID, at: AT }, ...extra }
}

describe('roomRecord', () => {
  it('builds my record under the stamp, with uids put back from the raw room', () => {
    const made = roomRecord(skullRoom(), 'h')!
    expect(made.id).toBe(ID)
    expect(made.id).toMatch(REC_ID_PATTERN)
    expect(made.rec).toMatchObject({ game: 'skull', at: AT, room: ROOM, me: 'h', result: 'loss', n: 2 })
    expect(made.rec.players.b).toMatchObject({ won: true, uid: 'uidB' })
    expect(made.rec.players.h.uid).toBe('uidH')
    // what Firebase stores is what was written
    expect(JSON.parse(JSON.stringify(made.rec))).toEqual(made.rec)
  })
  it('nothing without a stamp, in a solo room, for a phone with no seat, or before the end', () => {
    expect(roomRecord(skullRoom({ rec: null }), 'h')).toBeNull()
    expect(roomRecord(skullRoom({ solo: true }), 'h')).toBeNull()
    expect(roomRecord(skullRoom(), 'h', true)).toBeNull()
    expect(roomRecord(skullRoom(), 'zz')).toBeNull()
    expect(roomRecord(skullRoom({ winner: null }), 'h')).toBeNull()
    expect(roomRecord(null, 'h')).toBeNull()
    expect(roomRecord({ rec: { id: ID, at: AT }, players: { h: {} } }, 'h')).toBeNull() // unreadable: no throw
  })
  it('withSeatUids leaves a state without uids as it was', () => {
    const st = { players: { a: { name: 'A' } } }
    expect(withSeatUids(st, { players: { a: { name: 'A' } } })).toBe(st)
  })
})

describe('the host stamp', () => {
  it('stamps once when the game ends and clears it when play resumes', () => {
    const over = GAME_DEFS.skull.normalize(skullRoom({ rec: null }))
    expect(isGameOver('skull', over)).toBe(true)
    expect(recStamp({ roomCode: ROOM, rec: null }, isGameOver('skull', over), AT)).toEqual({ rec: { id: ID, at: AT } })
    // already stamped: nothing
    expect(recStamp({ roomCode: ROOM, rec: { id: ID, at: AT } }, true, AT + 5)).toBeNull()
    const playing = GAME_DEFS.skull.normalize(skullRoom({ winner: null }))
    expect(isGameOver('skull', playing)).toBe(false)
    expect(recStamp({ roomCode: ROOM, rec: { id: ID, at: AT } }, false)).toEqual({ rec: null })
    expect(recStamp({ roomCode: ROOM, rec: null }, false)).toBeNull()
    // never in a solo test room
    expect(recStamp({ roomCode: ROOM, solo: true }, true, AT)).toBeNull()
  })
  it('isGameOver is false for no state', () => {
    expect(isGameOver('botc', null)).toBe(false)
  })
})

describe('migration decisions', () => {
  const profile: Profile = { v: 1, name: 'Sam', createdAt: 1 }
  it('runs only for a signed-in phone with a real device id and an unmigrated profile', () => {
    expect(shouldMigrate('u', 'd123', profile)).toBe(true)
    expect(shouldMigrate(null, 'd123', profile)).toBe(false)
    expect(shouldMigrate('u', null, profile)).toBe(false)
    expect(shouldMigrate('u', 'unknown', profile)).toBe(false)
    expect(shouldMigrate('u', 'd123', null)).toBe(false)
    expect(shouldMigrate('u', 'd123', { ...profile, migrated: { stats: 5 } })).toBe(false)
  })
  it('writes only the records the history lacks, then stamps', () => {
    const g = (at: number): GameRecord => ({ at, script: 'troubleBrewing', playerCount: 1, days: 1, winner: 'good', players: { x: { name: 'Sam', role: 'chef', evil: false, alive: true, won: true } } })
    const recs = legacyToRecords({ 'ABCDEF-1': g(1), 'ABCDEF-2': g(2) }, { 'ABCDEF-1': { x: 'd' }, 'ABCDEF-2': { x: 'd' } }, 'd')
    expect(Object.keys(missingRecords(recs, { 'ABCDEF-1': {} }))).toEqual(['ABCDEF-2'])
    expect(Object.keys(missingRecords(recs, null)).sort()).toEqual(['ABCDEF-1', 'ABCDEF-2'])
    expect(migratedWrite('d', 9)).toEqual({ 'migrated/stats': 9, 'legacy/deviceId': 'd', updatedAt: 9 })
  })
})

describe('Stats: history first, old stats as the fallback', () => {
  const g = (winner: 'good' | 'evil'): GameRecord => ({
    at: 1, script: 'troubleBrewing', playerCount: 2, days: 2, winner,
    players: { x: { name: 'Sam', role: 'chef', evil: false, alive: true, won: winner === 'good' }, y: { name: 'Iris', role: 'imp', evil: true, alive: false, won: winner === 'evil' } },
  })
  const games = { 'ABCDEF-1': g('good'), 'ABCDEF-2': g('evil') }
  const devices = { 'ABCDEF-1': { x: 'me' }, 'ABCDEF-2': { x: 'me' } }
  it('null (fall back) when the history is empty, unreadable or has no Clocktower games', () => {
    expect(historySummary(null, 'me', true)).toBeNull()
    expect(historySummary({}, 'me', true)).toBeNull()
    const skull = roomRecord(skullRoom(), 'h')!
    expect(historySummary({ [skull.id]: skull.rec }, 'me', true)).toBeNull()
  })
  it('null (keep the old stats) until the migration is stamped, so one new record cannot hide the older games', () => {
    const recs = legacyToRecords(games, devices, 'me')
    expect(historySummary(recs, 'me', false)).toBeNull()
  })
  it('the history\'s numbers when it has games, matching the old sums', () => {
    const recs = legacyToRecords(games, devices, 'me')
    expect(historySummary(recs, 'me', true)).toEqual(summarize(games, devices))
  })
})
