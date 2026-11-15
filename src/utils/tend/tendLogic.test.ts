import { describe, expect, it } from 'vitest'
import { advanceRound, buildInitialTendState, buildTendPlayer, chooseTasks, everyoneDone, finishRound, normalizeTend, setPlay, startTend, tendPatch } from './tendLogic'
import { rng } from './tendScratch'
import { drawOffer, finishNeighbor, pickOffer } from './tendNeighbors'
import { finalScores } from './tendRound'
import type { TendState } from '../../types/tend'

function lobby(n: number): TendState {
  let st = buildInitialTendState('ABCD', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st = { ...st, players: { ...st.players, [`p${i}`]: buildTendPlayer(`p${i}`, `P${i}`, false, i) }, seatOrder: [...st.seatOrder, `p${i}`] }
  }
  return st
}

/** A player's neighbor phase: keep the first of each drawn pair, then finish. */
function neighborPhase(st: TendState, id: string): TendState {
  while (st.players[id].hand.includes('')) {
    st = drawOffer(st, id, rng(7))!
    st = pickOffer(st, id, st.players[id].offer[0])!
  }
  return finishNeighbor(st, id)!
}

describe('tend room', () => {
  it('deals a game: table, scratch seed and empty neighbor places each', () => {
    const st = startTend(lobby(3), rng(1))!
    expect(st.phase).toBe('playing')
    expect(st.table!.round).toBe(1)
    for (const id of st.seatOrder) {
      expect(st.players[id].hand).toHaveLength(2)
      expect(st.players[id].sheet.scratch.seed).toBeGreaterThan(0)
    }
    expect(st.table!.neighborDeck.length + st.table!.neighborDiscard.length).toBe(36)
  })
  it('plays twelve rounds to the end for two players, scoring each season', () => {
    let st = startTend(lobby(2), rng(2))!
    for (let r = 1; r <= 12; r++) {
      expect(advanceRound(st, rng(r))).toBeNull() // nobody is done yet
      for (const id of st.seatOrder) {
        expect(finishRound(st, id)).toBeNull() // the neighbor phase comes first
        st = neighborPhase(st, id)
        st = chooseTasks(st, id, [st.table!.faceUp[0], st.table!.faceUp[1]])!
        expect(chooseTasks(st, id, [st.table!.faceUp[0], st.table!.faceUp[0]])).toBeNull()
        st = finishRound(st, id)!
        expect(finishRound(st, id)).toBeNull()
      }
      expect(everyoneDone(st)).toBe(true)
      st = advanceRound(st, rng(100 + r))!
    }
    // Round 13: the extra neighbor phase, then the game ends.
    expect(st.phase).toBe('playing')
    expect(st.table!.round).toBe(13)
    for (const id of st.seatOrder) st = finishNeighbor(st, id)!
    expect(everyoneDone(st)).toBe(true)
    st = advanceRound(st)!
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

describe('tend goods in hand', () => {
  it('saves the sheet and tray together in one patch, keeps them through Firebase, and loses leftovers when the round is finished', () => {
    let st = startTend(lobby(2), rng(6))!
    st = neighborPhase(st, 'p0')
    const prev = st
    st = setPlay(st, 'p0', { sheet: st.players.p0.sheet, tray: ['coin', 'wild'] })!
    expect(Object.keys(tendPatch(prev, st))).toEqual(['players/p0/tray'])
    const stripped = JSON.parse(JSON.stringify(prev, (_k, v) => (Array.isArray(v) && !v.length ? undefined : v)))
    expect(normalizeTend(stripped).players.p0.tray).toEqual([])
    expect(normalizeTend(JSON.parse(JSON.stringify(st))).players.p0.tray).toEqual(['coin', 'wild'])
    st = chooseTasks(st, 'p0', [st.table!.faceUp[0], st.table!.faceUp[1]])!
    st = finishRound(st, 'p0')!
    expect(st.players.p0.tray).toEqual([])
    expect(setPlay(st, 'nobody', { tray: [] })).toBeNull()
  })
})

describe('tend task state in the room', () => {
  it('keeps the running task, claimed card halves and free tasks through Firebase, and resets them with the round', () => {
    let st = startTend(lobby(1), rng(8))!
    st = neighborPhase(st, 'p0')
    st = chooseTasks(st, 'p0', [st.table!.faceUp[0], st.table!.faceUp[1]])!
    expect(st.players.p0.cards).toBe('0000')
    const work = { task: 'fish', from: 'free' as const, left: 2, energy: 0 }
    const next = setPlay(st, 'p0', { work, cards: '1000', free: ['any'] })!
    expect(Object.keys(tendPatch(st, next)).sort()).toEqual(['players/p0/cards', 'players/p0/free', 'players/p0/work'])
    const back = normalizeTend(JSON.parse(JSON.stringify(next, (_k, v) => (Array.isArray(v) && !v.length ? undefined : v))))
    expect(back.players.p0).toMatchObject({ work, cards: '1000', free: ['any'] })
    expect(normalizeTend(JSON.parse(JSON.stringify(st))).players.p0.work).toBeNull()
    const cleared = setPlay(next, 'p0', { work: null })!
    expect(cleared.players.p0.work).toBeNull()
    expect(finishRound(next, 'p0')!.players.p0).toMatchObject({ work: null, free: [], tray: [] })
  })
})
