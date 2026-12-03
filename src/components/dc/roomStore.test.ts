import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readRoom, roomKeys, writeRoom } from './roomStore'

/** A localStorage that holds `cap` characters in all, and throws past it as a full phone does. */
function fakeStorage(cap = Infinity) {
  const m = new Map<string, string>()
  const used = () => [...m].reduce((t, [k, v]) => t + k.length + v.length, 0)
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const was = m.get(k)
      m.set(k, v)
      if (used() > cap) { if (was === undefined) m.delete(k); else m.set(k, was); throw new Error('QuotaExceededError') }
    },
    removeItem: (k: string) => { m.delete(k) },
    keys: () => [...m.keys()],
  }
}

describe('roomStore', () => {
  let store: ReturnType<typeof fakeStorage>
  beforeEach(() => { store = fakeStorage(); vi.stubGlobal('localStorage', store) })
  afterEach(() => { vi.unstubAllGlobals() })

  it('keeps the last few of a kind, oldest out first', () => {
    for (let i = 0; i < 5; i++) writeRoom('pg-t', `pg-t:${i}`, { i })
    expect(roomKeys('pg-t')).toEqual(['pg-t:2', 'pg-t:3', 'pg-t:4'])
    expect(readRoom('pg-t:0')).toBeNull()
    expect(readRoom<{ i: number }>('pg-t:4')).toEqual({ i: 4 })
  })
  it('keeps as many as asked', () => {
    for (let i = 0; i < 12; i++) writeRoom('pg-a', `pg-a:${i}`, i, 10)
    expect(roomKeys('pg-a').length).toBe(10)
    expect(roomKeys('pg-a')[0]).toBe('pg-a:2')
  })
  it('rewriting a key moves it to the newest', () => {
    writeRoom('pg-t', 'pg-t:a', 1); writeRoom('pg-t', 'pg-t:b', 1); writeRoom('pg-t', 'pg-t:a', 2)
    expect(roomKeys('pg-t')).toEqual(['pg-t:b', 'pg-t:a'])
  })
  it('a full phone drops the oldest of the kind and tries again', () => {
    store = fakeStorage(400)
    vi.stubGlobal('localStorage', store)
    const big = 'x'.repeat(150)
    writeRoom('pg-t', 'pg-t:1', big, 10)
    writeRoom('pg-t', 'pg-t:2', big, 10)
    writeRoom('pg-t', 'pg-t:3', big, 10)
    expect(readRoom('pg-t:3')).toBe(big)
    expect(readRoom('pg-t:1')).toBeNull()
    expect(roomKeys('pg-t')).toEqual(['pg-t:2', 'pg-t:3'])
  })
  it('never throws when there is no storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') }, removeItem: () => { throw new Error('no') } })
    expect(() => writeRoom('pg-t', 'pg-t:1', 1)).not.toThrow()
    expect(readRoom('pg-t:1')).toBeNull()
    expect(roomKeys('pg-t')).toEqual([])
  })
})
