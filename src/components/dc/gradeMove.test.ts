import { describe, expect, it } from 'vitest'
import { runGame } from '../../sim/dc/runGame'
import type { DcState } from '../../types/dc'
import { canAct, promptOf, waitingOn } from '../../utils/dcLogic'
import { clone } from '../../utils/dc/core'
import { applyMove, legalMoves } from '../../utils/dc/bots/moves'
import { RANDOM } from '../../utils/dc/bots/random'
import { logRowOf, whichMove } from './gradeMove'
import { LOG_QUIET } from './view'

function rooms(n: number) {
  const out: DcState[] = []
  for (let g = 0; out.length < n && g < 30; g++) {
    let c = 0
    runGame({ set: 'wol', players: 2 + (g % 3), seed: 83, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1200, onState: st => {
      if (st.phase !== 'playing' || !st.turn || waitingOn(st).length || promptOf(st, st.turn.pid)) return
      if (++c % 20 === 0 && canAct(st, st.turn.pid) && out.length < n) out.push(clone(st))
    } })
  }
  return out
}

const turns = rooms(20)

describe('Move grades: which move a write was', () => {
  it('names every legal move from the room it made', () => {
    let named = 0, all = 0
    for (const st of turns) {
      const me = st.turn!.pid
      for (const m of legalMoves(st, me)) {
        const next = applyMove(st, m)
        if (!next) continue
        all++
        const got = whichMove(st, next, me)
        expect(got).not.toBeNull()
        // two copies of a card make the same room: either is the move made
        if (got) { expect(applyMove(st, got)).toEqual(next); named++ }
      }
    }
    expect(all).toBeGreaterThan(40)
    expect(named).toBe(all)
  })
  it('names nothing for two moves in one write, or another seat', () => {
    let two = 0
    for (const st of turns) {
      const me = st.turn!.pid
      const plays = legalMoves(st, me).filter(m => m.kind === 'play')
      if (plays.length < 2) continue
      const a = applyMove(st, plays[0])
      const b = a && !promptOf(a, me) && !waitingOn(a).length ? applyMove(a, plays[1]) : null
      if (!b) continue
      two++
      expect(whichMove(st, b, me)).toBeNull()
      const other = st.seatOrder.find(id => id !== me)!
      expect(whichMove(st, a!, other)).toBeNull()
    }
    expect(two).toBeGreaterThan(0)
  })
  it('puts the mark on a row the log shows, or on the turn’s heading for ending it', () => {
    for (const st of turns) {
      const me = st.turn!.pid
      for (const m of legalMoves(st, me)) {
        const next = applyMove(st, m)
        if (!next) continue
        const at = logRowOf(st, next, me)
        if (at && 'n' in at) expect(LOG_QUIET.has(at.kind)).toBe(false)
        if (m.kind === 'end' && at && 'turnN' in at) expect(st.log.find(e => e.n === at.turnN)?.kind).toBe('turn')
      }
    }
  })
})
