import { describe, expect, it } from 'vitest'
import type { DcLogEntry, DcState } from '../../types/dc'
import { runGame } from '../../sim/dc/runGame'
import { GREEDY } from '../../sim/dc/policies/greedy'
import { logTurns, setWolView } from '../../components/dc/view'
import { archiveState, buildArchive, firstRound, isArchive } from './archive'
import { mergeLog } from './fullLog'
import { buildReview, logStats, powerSeries, type ReviewEntry } from './review'

/** A whole bot game, its log gathered as a phone would: the room's last 120 entries merged in after every move. */
function played(set: 'wol' | 'base', players: number, seed: number) {
  let full: DcLogEntry[] = []
  const r = runGame({ set, players, seed, game: 0, bots: GREEDY, roundTripEvery: 0, keepEnd: true, onState: st => { full = mergeLog(full, st.log) } })
  const end = r.end as DcState
  full = mergeLog(full, end.log)
  return { end, full }
}

describe('A finished game’s archive', () => {
  for (const [set, n, seed] of [['wol', 5, 11], ['base', 4, 12]] as const) {
    it(`${set} at ${n}: the whole log, read back the same, small enough to keep`, () => {
      setWolView(set === 'wol')
      try {
        const { end, full } = played(set, n, seed)
        expect(end.phase).toBe('ended')
        expect(full[0].n).toBe(1)
        expect(full.length).toBe(full[full.length - 1].n)
        const me = end.seatOrder[0]
        const a = buildArchive({ st: end, me, recId: `${end.roomCode}-abc`, at: 1, marks: [], odds: [], log: full })
        const back = JSON.parse(JSON.stringify(a))
        expect(isArchive(back)).toBe(true)
        expect(back).toEqual(a)
        expect(a.from).toBe(1)
        // every turn of the game, read from the archive as from the room with its whole log
        const real = logTurns({ ...end, log: full }, me)
        expect(logTurns(archiveState(back), me)).toEqual(real)
        expect(real.length).toBeGreaterThan(n * 5)
        const kb = JSON.stringify(a).length / 1024
        console.log(`DC archive, ${set} at ${n}: ${full.length} log entries, ${a.log.length} kept, ${kb.toFixed(1)} KB`)
        expect(kb).toBeLessThan(350)
        // and the review has its numbers
        const rv = buildReview([], [], a.seatOrder, a.winners, false, a.log, me)
        expect(rv.shown).toBe(true)
        expect(rv.power?.lines.length).toBe(n)
        expect(rv.stats?.best?.power).toBeGreaterThan(0)
      } finally { setWolView(false) }
    }, 60_000)
  }
})

const e = (n: number, kind: string, by: string, more: Partial<ReviewEntry> = {}): ReviewEntry => ({ n, kind, by, ...more })

describe('The game in numbers', () => {
  // two seats, two rounds: p0 makes 5 then 9, p1 makes 7 then 3; p1 beat a Super-Villain, p0 bought twice
  const log: ReviewEntry[] = [
    e(1, 'turn', 'p0', { count: 1 }), e(2, 'buy', 'p0', { card: 'kick#0' }), e(3, 'cleanup', 'p0', { power: 5 }),
    e(4, 'turn', 'p1', { count: 2 }), e(5, 'defeat', 'p1', { card: 'joker#0' }), e(6, 'cleanup', 'p1', { power: 7 }),
    e(7, 'turn', 'p0', { count: 3 }), e(8, 'buy', 'p0', { card: 'kick#1' }), e(9, 'cleanup', 'p0', { power: 9 }),
    e(10, 'turn', 'p1', { count: 4 }), e(11, 'buy', 'p1', { card: 'kick#2' }), e(12, 'undo', 'p1', { count: 1 }), e(13, 'cleanup', 'p1', { power: 3 }),
  ]
  it('each seat’s Power by round', () => {
    expect(powerSeries(log, ['p0', 'p1'])).toEqual({ x: [1, 2], pid: [null, null], lines: [{ id: 'p0', y: [5, 9] }, { id: 'p1', y: [7, 3] }] })
  })
  it('a round a seat has no turn in is a gap', () => {
    const s = powerSeries(log.slice(3), ['p0', 'p1'])!
    expect(s.x).toEqual([1, 2])
    expect(Number.isNaN(s.lines[0].y[0])).toBe(true)
  })
  it('your best turn, Super-Villains beaten, cards bought (an undone buy not counted)', () => {
    const s = logStats(log, 'p0', ['p0', 'p1'])
    expect(s.best).toEqual({ power: 9, round: 2 })
    expect(s.villains).toEqual({ p0: 0, p1: 1 })
    expect(s.buys).toEqual({ p0: 2, p1: 0 })
    expect(s.avgPower).toEqual({ p0: 7, p1: 5 })
  })
  it('where this phone’s log begins', () => {
    expect(firstRound(log as DcLogEntry[], 2)).toBe(1)
    expect(firstRound(log.slice(6) as DcLogEntry[], 2)).toBe(2)
  })
})
