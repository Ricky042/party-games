import { beforeEach, describe, expect, it, vi } from 'vitest'

// a stand-in for Firebase: one listener we can feed snapshots to, and the last write
type Listener = (snap: unknown) => void
const h = vi.hoisted(() => ({ listener: null as null | ((s: unknown) => void), written: null as null | { path: string; value: Record<string, unknown> } }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/database', () => ({
  ref: (_db: unknown, path: string) => ({ path }),
  onValue: (_r: unknown, f: Listener) => { h.listener = f; return () => { h.listener = null } },
  set: (r: { path: string }, value: Record<string, unknown>) => { h.written = { path: r.path, value }; return Promise.resolve() },
  push: vi.fn(), remove: vi.fn(),
  serverTimestamp: () => ({ '.sv': 'timestamp' }),
}))
import { sendCrowd, subscribeCrowd } from './talkStore'
import type { CrowdBurst } from './talkStore'

const snap = (o: Record<string, { e: string; at: number; name?: string }>) => ({ forEach: (f: (c: { key: string; val: () => unknown }) => void) => Object.entries(o).forEach(([key, v]) => f({ key, val: () => v })) })

describe('crowd emotes: sending', () => {
  beforeEach(() => { h.written = null })
  it('writes the emote, the server stamp and a trimmed name, and leaves the name key out when there is none', async () => {
    await sendCrowd('ABCD', 'u1', 'pow')
    expect(h.written?.path).toBe('talk/ABCD/crowd/u1')
    expect(Object.keys(h.written!.value).sort()).toEqual(['at', 'e'])
    await sendCrowd('ABCD', 'u1', 'gg', '  Sam  ')
    expect(h.written!.value.name).toBe('Sam')
    await sendCrowd('ABCD', 'u1', 'gg', '   ')
    expect('name' in h.written!.value).toBe(false)
    expect(Object.values(h.written!.value)).not.toContain(undefined)
  })
})

describe('crowd emotes: subscribing', () => {
  it('plays each emote once: not the ones already there, and not the second look at a write', () => {
    const now = Date.now()
    const got: CrowdBurst[] = []
    const off = subscribeCrowd('ABCD', b => got.push(b))
    h.listener!(snap({ old: { e: 'wow', at: now - 60000 } }))
    expect(got).toEqual([])
    // a new one, as Firebase first shows it (the local guess), then again with the server's stamp a few ms later
    h.listener!(snap({ old: { e: 'wow', at: now - 60000 }, w1: { e: 'pow', at: now } }))
    h.listener!(snap({ old: { e: 'wow', at: now - 60000 }, w1: { e: 'pow', at: now + 40 } }))
    expect(got.map(b => [b.from, b.e])).toEqual([['w1', 'pow']])
    // the same watcher, 3 s later: plays; another watcher at once: plays
    h.listener!(snap({ w1: { e: 'gg', at: now + 3100 }, w2: { e: 'haha', at: now + 3150, name: 'Kim' } }))
    expect(got.map(b => [b.from, b.e, b.name])).toEqual([['w1', 'pow', undefined], ['w1', 'gg', undefined], ['w2', 'haha', 'Kim']])
    off()
    expect(h.listener).toBeNull()
  })
  it('ignores an emote it does not know, and one stamped long ago', () => {
    const now = Date.now()
    const got: CrowdBurst[] = []
    subscribeCrowd('ABCD', b => got.push(b))
    h.listener!(snap({}))
    h.listener!(snap({ a: { e: 'nope', at: now }, b: { e: 'oof', at: now - 60000 } }))
    expect(got).toEqual([])
  })
})
