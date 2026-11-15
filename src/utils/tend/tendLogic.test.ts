import { describe, expect, it } from 'vitest'
import { advanceRound, buildInitialTendState, buildTendPlayer, chooseTasks, everyoneDone, finishRound, normalizeTend, startTend, tendPatch } from './tendLogic'
import { rng } from './tendScratch'
import { finalScores } from './tendRound'
import type { TendState } from '../../types/tend'

function lobby(n: number): TendState {
  let st = buildInitialTendState('ABCD', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st = { ...st, players: { ...st.players, [`p${i}`]: buildTendPlayer(`p${i}`, `P${i}`, false, i) }, seatOrder: [...st.seatOrder, `p${i}`] }
  }
  return st
}

describe('tend room', () => {
  it('deals a game: table, scratch seed and a neighbor hand each', () => {
    const st = startTend(lobby(3), rng(1))!
    expect(st.phase).toBe('playing')
    expect(st.table!.round).toBe(1)
    for (const id of st.seatOrder) {
      expect(st.players[id].hand).toHaveLength(2)
      expect(st.players[id].sheet.scratch.seed).toBeGreaterThan(0)
    }
    expect(st.table!.neighborDeck.length + st.table!.neighborDiscard.length + 6).toBe(36)
  })
  it('plays twelve rounds to the end for two players, scoring each season', () => {
    let st = startTend(lobby(2), rng(2))!
    for (let r = 1; r <= 12; r++) {
      expect(advanceRound(st, rng(r))).toBeNull() // nobody is done yet
      for (const id of st.seatOrder) {
        st = chooseTasks(st, id, [st.table!.faceUp[0], st.table!.faceUp[1]])!
        expect(chooseTasks(st, id, [st.table!.faceUp[0], st.table!.faceUp[0]])).toBeNull()
        st = finishRound(st, id)!
        expect(finishRound(st, id)).toBeNull()
      }
      expect(everyoneDone(st)).toBe(true)
      st = advanceRound(st, rng(100 + r))!
    }
    expect(st.phase).toBe('ended')
    const scores = finalScores(st.seatOrder.map((id) => st.players[id].sheet), st.seatOrder.map((id) => st.players[id].seasonPoints))
    expect(scores).toHaveLength(2)
  })
  it('refuses a start with nobody seated beyond six, and a move on a lobby', () => {
    expect(chooseTasks(lobby(2), 'p0', ['a', 'b'])).toBeNull()
    expect(startTend(startTend(lobby(1), rng(3))!, rng(3))).toBeNull()
  })
  it('survives a round trip through Firebase dropping empty things, and patches only what changed', () => {
    const st = startTend(lobby(2), rng(4))!
    const stripped = JSON.parse(JSON.stringify(st, (_k, v) => (Array.isArray(v) && !v.length ? undefined : v)))
    const back = normalizeTend(stripped)
    expect(back.players.p0.picks).toEqual([])
    const next = chooseTasks(back, 'p0', [back.table!.faceUp[0], back.table!.faceUp[1]])!
    expect(Object.keys(tendPatch(back, next))).toEqual(['players/p0/picks'])
  })
})
