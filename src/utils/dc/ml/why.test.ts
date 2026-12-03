import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { promptOf, waitingOn } from '../../dcLogic'
import { canAct, clone } from '../core'
import { legalMoves } from '../bots/moves'
import { RANDOM } from '../bots/random'
import { moveLabel } from './advice'
import { redactFor } from './moment'
import { Net, randomWeights } from './net'
import { HABITS } from './rules'
import { WHY_MOVES, whyLines } from './why'

function rooms(n: number, set: 'wol' | 'base') {
  const out: DcState[] = []
  for (let g = 0; out.length < n && g < 30; g++) {
    let c = 0
    runGame({ set, players: 2 + (g % 3), seed: 91, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1200, onState: st => {
      if (st.phase !== 'playing' || !st.turn || waitingOn(st).length || promptOf(st, st.turn.pid)) return
      if (++c % 23 === 0 && canAct(st, st.turn.pid) && legalMoves(st, st.turn.pid).length > 2 && out.length < n) out.push(clone(st))
    } })
  }
  return out
}

for (const set of ['wol', 'base'] as const) {
  describe(`“Why?”: ${set}`, () => {
    const net = new Net(randomWeights(21))
    const list = rooms(5, set)
    const rules = set === 'wol' ? HABITS : undefined
    it('has rooms', () => expect(list.length).toBe(5))
    it('a line per move, at most three moves, only cards the seat has seen, the same twice', () => {
      for (const st of list) {
        const me = st.turn!.pid
        const r = redactFor(st, me)
        const moves = legalMoves(r, me).slice(0, 4)
        const lines = whyLines(net, r, me, moves, rules)
        expect(lines).toHaveLength(moves.length)
        expect(whyLines(net, r, me, moves, rules)).toEqual(lines)
        const hand = r.players[me].hand.map(c => moveLabel(r, me, { kind: 'play', pid: me, inst: c }))
        lines.forEach((l, i) => {
          if (moves[i].kind === 'end') expect(l).toEqual([])
          if (!l) return
          expect(l.length).toBeLessThanOrEqual(WHY_MOVES)
          for (const x of l) if (x.startsWith('Play ')) expect(hand).toContain(x)
        })
      }
    }, 120_000)
  })
}
