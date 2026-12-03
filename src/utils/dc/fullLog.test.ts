import { describe, expect, it } from 'vitest'
import type { DcLogEntry } from '../../types/dc'
import { isNewGame, mergeLog, sameGame } from './fullLog'

const e = (n: number, kind: DcLogEntry['kind'] = 'play', by = 'p0', card?: string, more: Partial<DcLogEntry> = {}): DcLogEntry =>
  ({ n, kind, by, ...(card ? { card } : {}), ...more })
const run = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => e(a + i, 'play', 'p0', `punch#${a + i}`))

describe('The full log: merging the room’s copies', () => {
  it('appends what the room adds, in order', () => {
    const one = mergeLog([], run(1, 5))
    expect(one.map(x => x.n)).toEqual([1, 2, 3, 4, 5])
    const two = mergeLog(one, run(3, 9))
    expect(two.map(x => x.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })
  it('keeps entries the room has let go', () => {
    const all = mergeLog(run(1, 200), run(81, 210))
    expect(all.length).toBe(210)
    expect(all[0].n).toBe(1)
  })
  it('takes the room’s copy of an entry that changed (a play’s Power, filled in later)', () => {
    const before = [e(1, 'turn'), e(2, 'play', 'p0', 'punch#0')]
    const after = mergeLog(before, [e(1, 'turn'), e(2, 'play', 'p0', 'punch#0', { power: 1 })])
    expect(after[1].power).toBe(1)
    expect(after.length).toBe(2)
  })
  it('keeps a gap as a gap', () => {
    const all = mergeLog(run(1, 10), run(40, 50))
    expect(all.map(x => x.n)).toEqual([...Array.from({ length: 10 }, (_, i) => i + 1), ...Array.from({ length: 11 }, (_, i) => 40 + i)])
  })
  it('is idempotent: the same room twice changes nothing (and returns the stored log itself)', () => {
    const a = mergeLog(run(1, 30), run(10, 40))
    const b = mergeLog(a, run(10, 40))
    expect(b).toBe(a)
    expect(mergeLog(a, [])).toBe(a)
  })
  it('a stored entry past the room’s last is kept', () => {
    const all = mergeLog(run(1, 12), run(5, 10))
    expect(all.map(x => x.n)).toEqual(run(1, 12).map(x => x.n))
  })
})

describe('The full log: a new game in the same room', () => {
  it('a different entry at the same number is another game', () => {
    expect(sameGame(run(1, 10), run(5, 12))).toBe(true)
    expect(sameGame(run(1, 10), [e(3, 'buy', 'p1', 'kick#0')])).toBe(false)
    // mid-game, one entry two phones wrote at once can differ for a moment: still the same game
    expect(sameGame(run(1, 10), [e(8, 'buy', 'p1', 'kick#0')])).toBe(true)
    expect(isNewGame(run(1, 10), { phase: 'playing', log: [e(3, 'buy', 'p1', 'kick#0')], logCount: 3 })).toBe(true)
  })
  it('a stored log far past the room’s count is another game', () => {
    expect(isNewGame(run(1, 200), { phase: 'playing', log: [], logCount: 10 })).toBe(true)
    expect(isNewGame(run(1, 60), { phase: 'playing', log: [], logCount: 10 })).toBe(false)
  })
  it('never in the lobby', () => {
    expect(isNewGame(run(1, 200), { phase: 'lobby', log: [], logCount: 0 })).toBe(false)
  })
  it('the same game is not a new one', () => {
    expect(isNewGame(run(1, 100), { phase: 'ended', log: run(1, 100).slice(-20), logCount: 100 })).toBe(false)
  })
})
