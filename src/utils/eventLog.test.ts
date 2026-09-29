import { describe, it, expect } from 'vitest'
import { initializeGame, addNomination, castVote, resolveVote, endDay } from './gameLogic'
import type { GameState } from '../types/game'

function newGame(): GameState {
  const players = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }))
  const gs = initializeGame('ROOM', players as never, 'troubleBrewing') as GameState
  // A plain day with no Virgin, so nominations don't trigger anything
  for (const p of Object.values(gs.players)) if (p.role === 'virgin') p.role = 'chef'
  return { ...gs, phase: 'day', dayNumber: 1, nominations: {}, eventLog: [] }
}

describe('event log', () => {
  it('records a nomination with its voters, then the execution, once', () => {
    let gs = newGame()
    gs = { ...gs, ...addNomination(gs, 'p0', 'p1')! }
    const nomId = Object.keys(gs.nominations)[0]
    for (const v of ['p0', 'p2', 'p3', 'p4']) gs = { ...gs, ...castVote(gs, nomId, v, true)! }
    gs = { ...gs, ...resolveVote(gs, nomId)! }
    const nom = gs.eventLog![0]
    expect(nom).toMatchObject({ t: 'nomination', n: 1, nominatorId: 'p0', nomineeId: 'p1', votes: ['p0', 'p2', 'p3', 'p4'], needed: 4, passed: true })

    const after = { ...gs, ...endDay(gs) } as GameState
    const outcomes = after.eventLog!.filter(e => e.t === 'execution' || e.t === 'noExecution')
    expect(outcomes).toHaveLength(1)
    expect(outcomes[0]).toMatchObject({ t: 'execution', id: 'p1', n: 1 })
    // Ending the day again (after a pause) doesn't log it twice
    const again = { ...after, ...endDay({ ...after, phase: 'day' }) } as GameState
    expect(again.eventLog!.filter(e => e.t === 'execution' || e.t === 'noExecution')).toHaveLength(1)
  })

  it('records no execution when nothing got enough votes', () => {
    const gs = newGame()
    const after = { ...gs, ...endDay(gs) } as GameState
    expect(after.eventLog).toEqual([{ t: 'noExecution', phase: 'day', n: 1 }])
  })
})
