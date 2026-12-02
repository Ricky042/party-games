import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DcState } from '../../../types/dc'
import type { GradeQuestion, HintQuestion } from './hints.worker'
import { fitsNet, netSetOf } from './moment'

const { championWeights, buffers } = vi.hoisted(() => {
  const buffers = { wol: new ArrayBuffer(8), base: new ArrayBuffer(16) }
  return { buffers, championWeights: vi.fn((set?: 'wol' | 'base') => Promise.resolve({ weights: set === 'base' ? buffers.base : buffers.wol, name: 'shipped' })) }
})
vi.mock('./weights', () => ({ championWeights }))

/** A stand-in for the hints worker: records what it is sent. */
class FakeWorker {
  static made: FakeWorker[] = []
  sent: unknown[] = []
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: ((e: { message: string }) => void) | null = null
  terminated = false
  constructor() { FakeWorker.made.push(this) }
  postMessage(m: unknown) { this.sent.push(m) }
  terminate() { this.terminated = true }
}

const room = (o: Partial<DcState>) => ({ roomCode: 'R', ...o }) as DcState
const hint = (st: DcState, key = 'k'): HintQuestion => ({ key, st, pid: 'p0', picked: [] })
const grade = (st: DcState, id: string): GradeQuestion => ({ id, st, pid: 'p0', move: { kind: 'end', pid: 'p0' }, ownTurn: 3 })
const flush = () => new Promise(r => setTimeout(r, 0))

beforeEach(() => {
  vi.resetModules()
  championWeights.mockClear()
  FakeWorker.made = []
  vi.stubGlobal('Worker', FakeWorker)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('Champion hints: which net a room gets', () => {
  it('names the set: War of Light, the plain base set, none with Blackest Night or Justice League Dark', () => {
    expect(netSetOf(room({ wol: true }))).toBe('wol')
    expect(netSetOf(room({}))).toBe('base')
    expect(netSetOf(room({ draft: true }))).toBe('base')
    expect(netSetOf(room({ bn: true }))).toBeNull()
    expect(netSetOf(room({ set: 'jld' }))).toBeNull()
  })
  it('a worker runs only its own set’s rooms', () => {
    expect(fitsNet(room({}), 'base')).toBe(true)
    expect(fitsNet(room({}), 'wol')).toBe(false)
    expect(fitsNet(room({ wol: true }), 'base')).toBe(false)
    expect(fitsNet(room({ wol: true }), 'wol')).toBe(true)
    expect(fitsNet(room({ bn: true }), 'base')).toBe(false)
    expect(fitsNet(room({}), null)).toBe(false)
  })
  it('a base room loads the base net, named, into its own worker', async () => {
    const { askHints, askGrade } = await import('./hintsClient')
    askHints(hint(room({})), () => {})
    askGrade(grade(room({}), 'g1'), () => {})
    await flush()
    expect(championWeights).toHaveBeenCalledWith('base')
    expect(championWeights).not.toHaveBeenCalledWith('wol')
    expect(championWeights.mock.calls.every(c => c.length === 1)).toBe(true)
    expect(FakeWorker.made.length).toBe(1)
    expect(FakeWorker.made[0].sent[0]).toEqual({ set: 'base', weights: buffers.base })
  })
  it('a War of Light room gets a separate worker with War of Light’s net', async () => {
    const { askHints, askGrade } = await import('./hintsClient')
    askGrade(grade(room({}), 'g1'), () => {})
    askHints(hint(room({ wol: true })), () => {})
    await flush()
    expect(championWeights).toHaveBeenCalledWith('base')
    expect(championWeights).toHaveBeenCalledWith('wol')
    expect(FakeWorker.made.length).toBe(2)
    const firsts = FakeWorker.made.map(w => w.sent[0] as { set: string; weights: ArrayBuffer })
    expect(firsts).toContainEqual({ set: 'base', weights: buffers.base })
    expect(firsts).toContainEqual({ set: 'wol', weights: buffers.wol })
  })
  it('a Blackest Night or Justice League Dark room fails at once and never loads weights', async () => {
    const { askHints, askGrade } = await import('./hintsClient')
    const replies: unknown[] = []
    askHints(hint(room({ bn: true })), r => replies.push(r))
    askGrade(grade(room({ set: 'jld' }), 'g1'), g => replies.push(g))
    await flush()
    expect(replies).toEqual(['failed', null])
    expect(championWeights).not.toHaveBeenCalled()
    expect(FakeWorker.made.length).toBe(0)
  })
  it('a base worker failing doesn’t fail a War of Light reply', async () => {
    const { askGrade } = await import('./hintsClient')
    const wol: unknown[] = [], base: unknown[] = []
    askGrade(grade(room({ wol: true }), 'w1'), g => wol.push(g))
    askGrade(grade(room({}), 'b1'), g => base.push(g))
    await flush()
    const ww = FakeWorker.made.find(w => (w.sent[0] as { set: string }).set === 'wol')!
    const bw = FakeWorker.made.find(w => (w.sent[0] as { set: string }).set === 'base')!
    bw.onerror!({ message: 'boom' })
    expect(base).toEqual([null])
    expect(bw.terminated).toBe(true)
    expect(wol).toEqual([])
    expect(ww.terminated).toBe(false)
    ww.onmessage!({ data: { gradeId: 'w1', grade: { kind: 'best' } } })
    expect(wol).toEqual([{ kind: 'best' }])
  })
})
