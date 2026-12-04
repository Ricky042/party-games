import { describe, expect, it } from 'vitest'
import { accuracyOf, chartSeries, gradeCounts, moveAccuracy, movesByTurn, smoothOdds, topMistakes, turningPoint, type OddsPoint, type ReviewMark } from './review'

const mark = (o: Partial<ReviewMark>): ReviewMark => ({ kind: 'best', label: 'Play Punch', turn: 1, ownTurn: 1, players: 4, ...o })

describe('Game review: your mistakes', () => {
  it('only Inaccuracy or worse, worst first by the cost less its error, the earlier on a tie, three at most', () => {
    const list = [
      mark({ kind: 'best', loss: 0 }),
      mark({ kind: 'inaccuracy', loss: 2, se: 0.5, turn: 9, ownTurn: 3, label: 'A' }),
      mark({ kind: 'blunder', loss: 10, se: 1, turn: 13, ownTurn: 4, label: 'B', best: 'Buy a Kick', power: 3, bestPower: 4.5 }),
      mark({ kind: 'mistake', loss: 6, se: 0.5, turn: 5, ownTurn: 2, label: 'C' }),
      mark({ kind: 'miss', loss: 6, se: 0.5, turn: 2, ownTurn: 1, label: 'D', power: 4, bestPower: 4.3 }),
    ]
    const t = topMistakes(list)
    expect(t.map(x => x.made)).toEqual(['B', 'D', 'C'])
    expect(t[0]).toEqual({ turn: 13, ownTurn: 4, kind: 'blunder', made: 'B', champion: 'Buy a Kick', winCost: 10, powerCost: 1.5 })
    // under half a Power isn't said
    expect(t[1].powerCost).toBeNull()
    // the cost in win chance is scaled back from four players
    expect(topMistakes([mark({ kind: 'mistake', loss: 6, players: 2 })])[0].winCost).toBe(12)
    expect(topMistakes([mark({ kind: 'good' })])).toEqual([])
  })
  it('counts each grade', () => {
    expect(gradeCounts([mark({ kind: 'best' }), mark({ kind: 'best' }), mark({ kind: 'blunder' })])).toEqual({ best: 2, blunder: 1 })
  })
})

const pt = (turn: number, pid: string, a: number): OddsPoint => ({ turn, pid, shares: { p0: a, p1: 1 - a } })

describe('Game review: the odds', () => {
  it('a reading is averaged over the round up to it', () => {
    const s = smoothOdds([pt(1, 'p0', 0.6), pt(2, 'p1', 0.4), pt(3, 'p0', 0.8)], 2)
    expect(s[0].shares.p0).toBeCloseTo(0.6)
    expect(s[1].shares.p0).toBeCloseTo(0.5)
    expect(s[2].shares.p0).toBeCloseTo(0.6)
    for (const p of s) expect(p.shares.p0 + p.shares.p1).toBeCloseTo(1)
  })
  it('the chart ends on the real result, x in rounds', () => {
    const c = chartSeries([pt(1, 'p0', 0.5), pt(2, 'p1', 0.5), pt(3, 'p0', 0.5)], ['p0', 'p1'], ['p1'])
    expect(c.x).toEqual([1, 1.5, 2, 2.5])
    expect(c.lines.find(l => l.id === 'p1')!.y.slice(-1)[0]).toBe(1)
    expect(c.lines.find(l => l.id === 'p0')!.y.slice(-1)[0]).toBe(0)
    expect(c.pid.slice(-1)[0]).toBeNull()
  })
  it('the turning point is the biggest step in your line, over a round, not the result', () => {
    const c = chartSeries([pt(1, 'p0', 0.5), pt(2, 'p1', 0.5), pt(3, 'p0', 0.5), pt(4, 'p1', 0.1)], ['p0', 'p1'], ['p1'])
    const t = turningPoint(c, 'p0')!
    // over a round (two readings at two players): from the turn-2 reading to the turn-4 one
    expect(t.x).toBe(c.x[1])
    expect(t.x2).toBe(c.x[3])
    expect(t.from).toBeCloseTo(0.5)
    expect(t.to).toBeCloseTo(0.3)
    expect(turningPoint(chartSeries([], ['p0'], undefined), 'p0')).toBeNull()
  })
})

describe('Game review: every move', () => {
  const m = (turn: number, ownTurn: number, after: number, kind: ReviewMark['kind'], loss = 0, best?: string): ReviewMark =>
    ({ kind, label: `move ${after}`, turn, ownTurn, after, loss, se: 0, players: 2, ...(best ? { best } : {}) })
  it('lists moves by your turn, in the order made', () => {
    const turns = movesByTurn([m(3, 2, 30, 'good', 1, 'Buy X'), m(1, 1, 5, 'best'), m(3, 2, 25, 'blunder', 9, 'Buy Y'), m(1, 1, 7, 'book')])
    expect(turns.map(t => t.ownTurn)).toEqual([1, 2])
    expect(turns[1].moves.map(x => x.made)).toEqual(['move 25', 'move 30'])
    expect(turns[1].moves[0].champion).toBe('Buy Y')
    expect(turns[1].moves[0].winCost).toBeCloseTo(18)
  })
  it('scores accuracy from what each move surely cost', () => {
    expect(moveAccuracy({ loss: 0, se: 0 })).toBeCloseTo(100, 0)
    expect(moveAccuracy({ loss: 2, se: 2 })).toBeCloseTo(100, 0)
    expect(moveAccuracy({ loss: 8, se: 0 })).toBeLessThan(40)
    expect(moveAccuracy({ loss: 1.5, se: 0 })).toBeGreaterThan(80)
    expect(accuracyOf([])).toBeNull()
    expect(accuracyOf([m(1, 1, 1, 'best'), m(2, 1, 2, 'blunder', 100)])).toBeCloseTo(50, 0)
  })
})
