// Starting a challenge and reporting the day's deal: the server's day wins around midnight, a finished day says so, and a
// ranked result is reported until the server counts it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const store = vi.hoisted(() => ({ startDaily: vi.fn(), reportDaily: vi.fn() }))
const champ = vi.hoisted(() => ({ loadChampion: vi.fn(async () => {}), loadBaseChampion: vi.fn(async () => {}) }))
vi.mock('../../utils/dailyStore', () => store)
vi.mock('../../utils/dc/ml/champion', () => champ)

import { buildInitialDcState } from '../../utils/dc/core'
import { dailySeed, dailySet } from '../../utils/board/daily'
import { reportPendingDaily, runChallenge, runError } from './challengeRun'
import { readDaily, writeDaily } from './ladderStore'

function fakeStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } }
}
const challengeIn = (paths: Record<string, unknown>) => {
  for (const [k, v] of Object.entries(paths)) if (k === 'challenge' || k.endsWith('/challenge')) return v as Record<string, unknown>
  return null
}

describe('runChallenge: the day’s deal', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', fakeStorage()); store.startDaily.mockReset(); champ.loadChampion.mockClear(); champ.loadBaseChampion.mockClear() })
  afterEach(() => { vi.unstubAllGlobals() })

  it('deals the server’s day when the phone and the server disagree around midnight', async () => {
    const phone = '2026-12-03', server = '2026-12-04'
    expect(dailySet(phone)).not.toBe(dailySet(server))
    store.startDaily.mockResolvedValue({ ok: true, key: server })
    let written: Record<string, unknown> = {}
    const r = await runChallenge({ gs: buildInitialDcState('ABCDEF', 'me', 'Me'), me: 'me', start: { kind: 'daily', key: phone }, write: async p => { written = p } })
    expect(r).toEqual({ ok: true })
    const set = dailySet(server)
    expect(challengeIn(written)).toMatchObject({ kind: 'daily', id: server, set, seed: dailySeed(server, set), ranked: true })
    expect(readDaily()).toMatchObject({ key: server, set, ranked: true })
    // both sets' Champions were loaded: the phone's guess first, then the server's day
    expect(champ.loadChampion).toHaveBeenCalledTimes(1)
    expect(champ.loadBaseChampion).toHaveBeenCalledTimes(1)
  })
  it('says a finished day is finished, and a started one where to finish it', async () => {
    store.startDaily.mockResolvedValue({ ok: false, reason: 'taken', room: 'ABCDEF', done: true })
    const r = await runChallenge({ gs: buildInitialDcState('ABCDEF', 'me', 'Me'), me: 'me', start: { kind: 'daily', key: '2026-12-03' }, write: async () => {} })
    expect(r).toEqual({ ok: false, reason: 'taken', room: 'ABCDEF', done: true })
    expect(runError(r)).toBe('You’ve played today’s deal — compare in You → Leaderboards.')
    expect(runError({ ok: false, reason: 'taken', room: 'ZZZZ22' })).toContain('room ZZZZ22')
  })
})

describe('reportPendingDaily', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', fakeStorage()); store.reportDaily.mockReset() })
  afterEach(() => { vi.unstubAllGlobals() })
  const finished = () => writeDaily({ v: 1, key: '2026-12-03', set: 'wol', room: 'ABCDEF', ranked: true, res: 'w', vp: 34, opp: 27 })
  const noWait = async () => {}

  it('retries a failed report, then marks it counted and stops', async () => {
    finished()
    store.reportDaily.mockResolvedValueOnce('failed').mockResolvedValueOnce('failed').mockResolvedValueOnce('counted')
    const waits: number[] = []
    expect(await reportPendingDaily({ wait: async ms => { waits.push(ms) } })).toBe(true)
    expect(store.reportDaily).toHaveBeenCalledTimes(3)
    expect(waits).toEqual([3_000, 10_000])
    expect(readDaily()?.counted).toBe(true)
    // counted: never asked again
    expect(await reportPendingDaily({ wait: noWait })).toBe(true)
    expect(store.reportDaily).toHaveBeenCalledTimes(3)
  })
  it('gives up after its tries, and stops at once on a refusal', async () => {
    finished()
    store.reportDaily.mockResolvedValue('failed')
    expect(await reportPendingDaily({ wait: noWait })).toBe(false)
    expect(store.reportDaily).toHaveBeenCalledTimes(4)
    expect(readDaily()?.counted).toBeUndefined()
    store.reportDaily.mockReset().mockResolvedValue('refused')
    expect(await reportPendingDaily({ wait: noWait })).toBe(false)
    expect(store.reportDaily).toHaveBeenCalledTimes(1)
  })
  it('reports nothing unranked or unfinished, and runs one at a time', async () => {
    writeDaily({ v: 1, key: '2026-12-03', set: 'wol', room: 'ABCDEF', ranked: false, res: 'w', vp: 1, opp: 0 })
    expect(await reportPendingDaily({ wait: noWait })).toBe(false)
    writeDaily({ v: 1, key: '2026-12-03', set: 'wol', room: 'ABCDEF', ranked: true })
    expect(await reportPendingDaily({ wait: noWait })).toBe(false)
    expect(store.reportDaily).not.toHaveBeenCalled()
    finished()
    let release = (_: 'counted') => {}
    store.reportDaily.mockReturnValue(new Promise(r => { release = r }))
    const a = reportPendingDaily({ wait: noWait }), b = reportPendingDaily({ wait: noWait })
    expect(a).toBe(b)
    release('counted')
    expect(await a).toBe(true)
    expect(store.reportDaily).toHaveBeenCalledTimes(1)
  })
})
