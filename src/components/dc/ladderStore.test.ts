// The solo challenges kept on this phone: the ladder's order, one result a game, the badges, the day's deal.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { badgesOf, gameKeyOf, isCleared, ladderDone, noteResult, noteTry, clearChallengesOpen, openChallengesOnLobby, openRungs, readDaily, readLadder, wantsChallengesOpen, writeDaily } from './ladderStore'

function fakeStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } }
}

describe('ladderStore', () => {
  let store: ReturnType<typeof fakeStorage>
  beforeEach(() => { store = fakeStorage(); vi.stubGlobal('localStorage', store) })
  afterEach(() => { vi.unstubAllGlobals() })

  it('opens rung 1 of each ladder, and each rung after a cleared one', () => {
    expect([...openRungs('base')]).toEqual(['base-1'])
    expect([...openRungs('wol')]).toEqual(['wol-1'])
    noteTry('base-1')
    noteResult('g1', 'base-1', false, 20, 30)
    expect([...openRungs('base')]).toEqual(['base-1'])
    expect(readLadder().rungs['base-1']).toEqual({ tries: 1 })
    noteTry('base-1')
    noteResult('g2', 'base-1', true, 31, 25)
    expect([...openRungs('base')]).toEqual(['base-1', 'base-2'])
    expect(readLadder().rungs['base-1']).toMatchObject({ tries: 2, vp: 31, opp: 25 })
    expect(badgesOf('base')).toEqual(['base-1'])
    expect(badgesOf('wol')).toEqual([])
  })
  it('counts a game once', () => {
    expect(noteResult('g1', 'wol-1', true, 30, 20)).toBe(true)
    expect(noteResult('g1', 'wol-1', true, 30, 20)).toBe(false)
    expect(readLadder().seen).toEqual(['g1'])
  })
  it('keeps the first win', () => {
    noteResult('g1', 'wol-1', true, 30, 20, 100)
    noteResult('g2', 'wol-1', true, 40, 20, 200)
    expect(readLadder().rungs['wol-1']).toMatchObject({ won: 100, vp: 30 })
  })
  it('clears the ladder with all six', () => {
    for (let n = 1; n <= 6; n++) {
      expect(ladderDone('wol')).toBe(false)
      noteResult(`g${n}`, `wol-${n}`, true, 30, 20)
    }
    expect(ladderDone('wol')).toBe(true)
    expect(isCleared(readLadder(), 'wol-6')).toBe(true)
    expect(ladderDone('base')).toBe(false)
  })
  it('reads corrupt or missing storage as empty', () => {
    store.setItem('pg-dc-ladder', '{not json')
    expect(readLadder()).toEqual({ v: 1, rungs: {}, seen: [] })
    store.setItem('pg-dc-ladder', JSON.stringify({ v: 2, rungs: { 'base-1': { tries: 1, won: 1 } } }))
    expect(readLadder().rungs).toEqual({})
    store.setItem('pg-dc-daily', '[]')
    expect(readDaily()).toBeNull()
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
    expect(readLadder().rungs).toEqual({})
    expect(() => noteTry('base-1')).not.toThrow()
  })
  it('keeps the day’s deal', () => {
    writeDaily({ v: 1, key: '2026-12-03', set: 'wol', room: 'ABCDEF', ranked: true })
    expect(readDaily()).toEqual({ v: 1, key: '2026-12-03', set: 'wol', room: 'ABCDEF', ranked: true })
    writeDaily({ v: 1, key: '2026-12-03', set: 'wol', room: 'ABCDEF', ranked: true, res: 'w', vp: 34, opp: 27 })
    expect(readDaily()).toMatchObject({ res: 'w', vp: 34, opp: 27 })
  })
  it('tells one game from the next', () => {
    const a = gameKeyOf({ roomCode: 'ABCDEF', seed: 1, turnCount: 20, logCount: 300, challenge: { seed: 101 } })
    expect(gameKeyOf({ roomCode: 'ABCDEF', seed: 2, turnCount: 20, logCount: 300, challenge: { seed: 101 } })).not.toBe(a)
  })
  it('opens the sheet on the lobby once', () => {
    expect(wantsChallengesOpen()).toBe(false)
    openChallengesOnLobby()
    expect(wantsChallengesOpen()).toBe(true)
    expect(wantsChallengesOpen()).toBe(true)
    clearChallengesOpen()
    expect(wantsChallengesOpen()).toBe(false)
  })
})
