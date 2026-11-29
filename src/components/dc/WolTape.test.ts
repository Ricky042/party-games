import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DcLogEntry, DcState } from '../../types/dc'
import { WolTapeRecorder } from './WolTape'

// the component draws nothing, so it is called as a function: its one ref kept between calls, its effect run at once
const held = vi.hoisted(() => ({ ref: { current: null as unknown }, push: vi.fn() }))
vi.mock('react', () => ({ useRef: () => held.ref, useEffect: (effect: () => void) => { effect() } }))
vi.mock('firebase/database', () => ({ ref: (_db: unknown, path: string) => path, push: held.push, serverTimestamp: () => ({ '.sv': 'timestamp' }) }))
vi.mock('../../firebase', () => ({ db: {} }))

vi.stubGlobal('__BUILD_HASH__', 'abc1234')

const player = (bot?: string) => ({ name: 'Ann', hero: 'h', deck: [], hand: [], discard: [], locations: [], underHero: [], scorePile: [], ...(bot ? { bot } : {}) })
const log: DcLogEntry[] = [{ n: 1, kind: 'turn', by: 'a' }, { n: 2, kind: 'buy', by: 'a', card: 'first#1', from: 'lineUp' }]
const room = (phase: 'lobby' | 'playing' | 'ended', extra: object = {}) => ({
  wol: true, roomCode: 'K7QM2X', phase, seatOrder: ['a', 'b'], players: { a: player(), b: player('champion') }, log, logCount: 2, turn: { pid: 'a' },
  ...(phase === 'ended' ? { scores: [{ pid: 'a', vp: 9 }, { pid: 'b', vp: 4 }], winners: ['a'] } : {}), ...extra,
}) as unknown as DcState
const see = (gs: DcState | null, over: object = {}) => WolTapeRecorder({ game: { dcGameState: gs, dcAmHost: true, isSoloMode: false, ...over } as never })

describe('WolTapeRecorder', () => {
  beforeEach(() => { held.ref.current = null; held.push.mockReset().mockReturnValue(Promise.resolve()) })

  it('adds one tape when a game it watched ends, and nothing about who played', () => {
    see(room('playing'))
    see(room('ended'))
    see(room('ended'))
    expect(held.push).toHaveBeenCalledTimes(1)
    const [path, row] = held.push.mock.calls[0]
    expect(path).toBe('wolTapes')
    expect(Object.keys(row)).toEqual(['v', 'at', 't'])
    expect(JSON.parse(row.t)).toMatchObject({ v: 1, partial: false, seats: [{ k: 'h', buys: [[1, 'first']], w: true }, { k: 'c' }] })
    expect(row.t).not.toMatch(/Ann|K7QM2X/)
    // the next game in the room is another tape
    see(room('lobby'))
    see(room('playing'))
    see(room('ended'))
    expect(held.push).toHaveBeenCalledTimes(2)
  })

  it('keeps quiet for anyone but the host of a game against the Champion', () => {
    for (const over of [{ dcAmHost: false }, { isSoloMode: true }]) { see(room('playing'), over); see(room('ended'), over) }
    const noChampion = { players: { a: player(), b: player('master') } }
    see(room('playing', noChampion))
    see(room('ended', noChampion))
    see(room('playing', { wol: undefined }))
    see(room('ended', { wol: undefined }))
    // opened at its end
    held.ref.current = null
    see(room('ended'))
    see(null)
    expect(held.push).not.toHaveBeenCalled()
  })

  it('never throws: a refused write, a broken write and a broken room are dropped', async () => {
    held.push.mockReturnValue(Promise.reject(new Error('PERMISSION_DENIED')))
    see(room('playing'))
    see(room('ended'))
    held.push.mockImplementation(() => { throw new Error('no database') })
    see(room('lobby'))
    see(room('playing'))
    expect(() => see(room('ended'))).not.toThrow()
    expect(() => see(room('playing', { log: null }))).not.toThrow()
    expect(held.push).toHaveBeenCalledTimes(2)
    // a rejection left unhandled fails the run
    await new Promise(done => setTimeout(done, 20))
  })
})
