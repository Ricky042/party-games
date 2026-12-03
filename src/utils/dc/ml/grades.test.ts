import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { promptOf, waitingOn } from '../../dcLogic'
import { canAct, clone, knownTopOf } from '../core'
import { legalMoves } from '../bots/moves'
import { RANDOM } from '../bots/random'
import { mulberry32 } from '../bots/rng'
import { classify, GRADE_KINDS, gradeTurnMove, T, type ClassifyIn } from './grades'
import { redactFor } from './moment'
import { Net, randomWeights } from './net'

const base: ClassifyIn = { lossEff: 0, isBest: true, priorRank: 0, priorP: 0.5, netTopLossEff: 0, classes: 4, otherGapEff: 1, ownTurn: 5, missed: false }
const k = (x: Partial<ClassifyIn>) => classify({ ...base, ...x })

describe('Move grades: the cut-offs', () => {
  it('grades by the cost, at each edge', () => {
    expect(k({ lossEff: 0 })).toBe('best')
    expect(k({ lossEff: 0.39, isBest: false })).toBe('excellent')
    expect(k({ lossEff: T.EXCELLENT, isBest: false })).toBe('good')
    expect(k({ lossEff: 1.49, isBest: false })).toBe('good')
    expect(k({ lossEff: T.GOOD, isBest: false })).toBe('inaccuracy')
    expect(k({ lossEff: 3.99, isBest: false })).toBe('inaccuracy')
    expect(k({ lossEff: T.MISTAKE, isBest: false })).toBe('mistake')
    expect(k({ lossEff: 7.99, isBest: false })).toBe('mistake')
    expect(k({ lossEff: T.BLUNDER, isBest: false })).toBe('blunder')
  })
  it('a Miss only between Good and Blunder', () => {
    expect(k({ lossEff: 2, isBest: false, missed: true })).toBe('miss')
    expect(k({ lossEff: 5, isBest: false, missed: true })).toBe('miss')
    expect(k({ lossEff: 1, isBest: false, missed: true })).toBe('good')
    expect(k({ lossEff: 9, isBest: false, missed: true })).toBe('blunder')
  })
  it('Brilliant over Great over Book over Best', () => {
    const all = { priorRank: 3, priorP: 0.05, netTopLossEff: 4.5, otherGapEff: 5, ownTurn: 1 }
    expect(k(all)).toBe('brilliant')
    expect(k({ ...all, netTopLossEff: 1 })).toBe('great')
    expect(k({ ...all, netTopLossEff: 1, otherGapEff: 1, priorRank: 0 })).toBe('book')
    expect(k({ ...all, netTopLossEff: 1, otherGapEff: 1, priorRank: 0, ownTurn: 3 })).toBe('best')
    // the net was sure of it: not Great
    expect(k({ otherGapEff: 5, priorP: 0.7 })).toBe('best')
    // two choices only: not Great
    expect(k({ otherGapEff: 5, classes: 2 })).toBe('best')
    // Brilliant and Great need the best move
    expect(k({ ...all, isBest: false })).toBe('excellent')
  })
  it('has ten grades', () => expect(new Set(GRADE_KINDS).size).toBe(10))
})

/** Turns from a few random War of Light (or base-set) games where the seat can act and nothing is waiting. */
function rooms(n: number, set: 'wol' | 'base' = 'wol') {
  const out: DcState[] = []
  for (let g = 0; out.length < n && g < 40; g++) {
    let c = 0
    runGame({ set, players: 2 + (g % 3), seed: 71, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1200, onState: st => {
      if (st.phase !== 'playing' || !st.turn || waitingOn(st).length || promptOf(st, st.turn.pid)) return
      if (++c % 30 === 0 && canAct(st, st.turn.pid) && legalMoves(st, st.turn.pid).length > 2 && out.length < n) out.push(clone(st))
    } })
  }
  return out
}

function twin(st: DcState, me: string): DcState {
  const rng = mulberry32(991)
  const mixed = <X,>(xs: readonly X[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const out = clone(st)
  for (const id of out.seatOrder) {
    const p = out.players[id]
    if (id === me) { const n = knownTopOf(st, me).length; p.deck = [...p.deck.slice(0, n), ...mixed(p.deck.slice(n))] }
    else { const pool = mixed([...p.hand, ...p.deck]); p.hand = pool.slice(0, p.hand.length); p.deck = pool.slice(p.hand.length) }
  }
  out.mainDeck = mixed(out.mainDeck)
  out.seed = st.seed + 12345
  return out
}

const turns = rooms(8)
const net = new Net(randomWeights(5))
const quick = { worlds: 2, minWorlds: 2 }

describe('Move grades: a turn', () => {
  it('has rooms to grade', () => expect(turns.length).toBe(8))
  it('grades every legal move, never with a negative cost, and the same twice', () => {
    for (const st of turns.slice(0, 4)) {
      const me = st.turn!.pid
      const r = redactFor(st, me)
      for (const m of legalMoves(r, me).slice(0, 4)) {
        const g = gradeTurnMove(net, r, me, m, 5, quick)
        expect(g).not.toBeNull()
        expect(GRADE_KINDS).toContain(g!.kind)
        expect(g!.loss).toBeGreaterThanOrEqual(0)
        expect(g!.label).not.toBe('')
        expect(gradeTurnMove(net, r, me, m, 5, quick)).toEqual(g)
        // moves tried out carry the Power the move made and the best one lead to
        if (g!.worlds > 0) {
          expect(typeof g!.power).toBe('number')
          expect(typeof g!.bestPower).toBe('number')
          if (!g!.best) expect(g!.bestPower).toBe(g!.power)
        } else expect(g!.power).toBeUndefined()
      }
    }
  }, 120_000)
  it('the best move found grades well when made', () => {
    const good = new Set(['brilliant', 'great', 'best', 'excellent', 'book'])
    for (const st of turns.slice(0, 4)) {
      const me = st.turn!.pid
      const r = redactFor(st, me)
      const legal = legalMoves(r, me)
      const g = gradeTurnMove(net, r, me, legal[legal.length - 1], 5, quick)!
      if (!g.best) { expect(good).toContain(g.kind); continue }
      const bestMove = legal.find(m => gradeTurnMove(net, r, me, m, 5, quick)?.label === g.best)
      if (bestMove) expect(good).toContain(gradeTurnMove(net, r, me, bestMove, 5, quick)!.kind)
    }
  }, 120_000)
  it('grades the same in rooms that differ only in what the seat can’t know', () => {
    for (const st of turns.slice(4, 8)) {
      const me = st.turn!.pid
      const m = legalMoves(st, me)[0]
      expect(gradeTurnMove(net, redactFor(twin(st, me), me), me, m, 5, quick)).toEqual(gradeTurnMove(net, redactFor(st, me), me, m, 5, quick))
    }
  }, 120_000)
  it('gives nothing while a question waits or when it isn’t the seat’s turn', () => {
    const st = turns[0]
    const me = st.turn!.pid
    const other = st.seatOrder.find(id => id !== me)!
    expect(gradeTurnMove(net, redactFor(st, other), other, { kind: 'end', pid: other }, 5, quick)).toBeNull()
    expect(gradeTurnMove(net, redactFor(st, me), me, { kind: 'answer', pid: me, answer: { cards: [] } }, 5, quick)).toBeNull()
  })
})

describe('Move grades: the base set (its own Champion net, no War of Light habits)', () => {
  const baseTurns = rooms(6, 'base')
  const baseNet = new Net(randomWeights(6))
  it('has rooms to grade', () => expect(baseTurns.length).toBe(6))
  it('grades every legal move, never with a negative cost, and the same twice', () => {
    for (const st of baseTurns.slice(0, 3)) {
      const me = st.turn!.pid
      const r = redactFor(st, me)
      for (const m of legalMoves(r, me).slice(0, 4)) {
        const g = gradeTurnMove(baseNet, r, me, m, 5, quick)
        expect(g).not.toBeNull()
        expect(GRADE_KINDS).toContain(g!.kind)
        expect(g!.loss).toBeGreaterThanOrEqual(0)
        expect(g!.label).not.toBe('')
        expect(gradeTurnMove(baseNet, r, me, m, 5, quick)).toEqual(g)
      }
    }
  }, 120_000)
  it('grades the same in rooms that differ only in what the seat can’t know', () => {
    for (const st of baseTurns.slice(3, 6)) {
      const me = st.turn!.pid
      const m = legalMoves(st, me)[0]
      expect(gradeTurnMove(baseNet, redactFor(twin(st, me), me), me, m, 5, quick)).toEqual(gradeTurnMove(baseNet, redactFor(st, me), me, m, 5, quick))
    }
  }, 120_000)
  it('gives nothing while a question waits or when it isn’t the seat’s turn', () => {
    const st = baseTurns[0]
    const me = st.turn!.pid
    const other = st.seatOrder.find(id => id !== me)!
    expect(gradeTurnMove(baseNet, redactFor(st, other), other, { kind: 'end', pid: other }, 5, quick)).toBeNull()
    expect(gradeTurnMove(baseNet, redactFor(st, me), me, { kind: 'answer', pid: me, answer: { cards: [] } }, 5, quick)).toBeNull()
  })
})
