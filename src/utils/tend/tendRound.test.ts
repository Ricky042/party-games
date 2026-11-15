import { describe, expect, it } from 'vitest'
import { OBJECTIVE_CARDS } from '../../data/tend/objectives'
import { TASK_CARD_BY_ID, TEND_ROUNDS, discardNeighbor, drawNeighborPair, finalScores, isOver, newTendGame, nextRound, normalizeTendGame, seasonOf, validTaskChoice } from './tendRound'
import { rng } from './tendScratch'
import { newSheet, placeGood } from './tendSheet'

describe('tend rounds', () => {
  it('sets the table: 5 starter cards up, two season decks of 11, one objective per season', () => {
    const g = newTendGame(rng(1))
    expect(g.faceUp).toHaveLength(5)
    expect(g.faceUp.every((id) => TASK_CARD_BY_ID[id]?.deck === 'starter')).toBe(true)
    expect(g.seasonDecks.map((d) => d.length)).toEqual([11, 11])
    expect(g.neighborDeck).toHaveLength(36)
    g.objectives.forEach((id, i) => expect(OBJECTIVE_CARDS.find((c) => c.id === id)?.season).toBe(i + 1))
    expect(g.seasonDecks[0].slice(0, 4).every((id) => TASK_CARD_BY_ID[id].deck === 's1')).toBe(true)
    expect(g.seasonDecks[0].slice(8).every((id) => TASK_CARD_BY_ID[id].deck === 's3')).toBe(true)
  })
  it('plays 12 rounds: 3 deck cards and one card from each season deck every round, scoring at rounds 6, 10 and the end', () => {
    let g = newTendGame(rng(2))
    const scored: number[] = []
    for (let r = 2; r <= TEND_ROUNDS; r++) {
      g = nextRound(g, rng(r))
      expect(g.round).toBe(r)
      expect(g.faceUp).toHaveLength(5)
      expect(g.faceUp.slice(3).every((id) => TASK_CARD_BY_ID[id].deck !== 'starter')).toBe(true)
      expect(seasonOf(g)).toBe(r <= 5 ? 1 : r <= 9 ? 2 : 3)
      if (g.scoreSeason) scored.push(g.scoreSeason)
    }
    expect(g.seasonDecks.map((d) => d.length)).toEqual([0, 0])
    g = nextRound(g, rng(99))
    expect(isOver(g)).toBe(true)
    expect(g.round).toBe(13) // the extra neighbor phase; season 3 is scored when it ends (tendLogic)
    expect(scored).toEqual([1, 2])
  })
  it('keeps the starter deck going by reshuffling the discard pile', () => {
    let g = newTendGame(rng(3))
    for (let r = 2; r <= TEND_ROUNDS; r++) g = nextRound(g, rng(r))
    expect(g.faceUp.slice(0, 3).every(Boolean)).toBe(true)
  })
  it('a task choice is two different face-up cards', () => {
    const g = newTendGame(rng(4))
    expect(validTaskChoice(g, [g.faceUp[0], g.faceUp[1]])).toBe(true)
    expect(validTaskChoice(g, [g.faceUp[0], g.faceUp[0]])).toBe(false)
    expect(validTaskChoice(g, [g.faceUp[0], 'nope'])).toBe(false)
  })
  it('draws neighbor cards in pairs and reshuffles the discard pile when the deck runs dry', () => {
    let g = newTendGame(rng(5))
    for (let i = 0; i < 18; i++) { const r = drawNeighborPair(g, rng(i)); g = discardNeighbor(r.game, r.pair) }
    expect(g.neighborDeck).toHaveLength(0)
    const r = drawNeighborPair(g, rng(7))
    expect(r.pair).toHaveLength(2)
    expect(r.game.neighborDeck).toHaveLength(34)
  })
  it('survives Firebase dropping empty arrays', () => {
    const g = normalizeTendGame({ round: 12, faceUp: ['a'] } as never)
    expect(g.seasonDecks).toEqual([[], []])
    expect(g.taskDeck).toEqual([])
  })
  it('final scores add objectives, stalls, badges and neighbor points', () => {
    const a = placeGood(newSheet(), 'bone', [[0, 0], [0, 1], [0, 2]])!
    const [fa, fb] = finalScores([a, newSheet()], [[10, 5, 20], []])
    expect(fa.objectives).toBe(35)
    expect(fa.total).toBe(fa.objectives + fa.stalls + fa.badges + fa.neighbor)
    expect(fb.objectives).toBe(0)
  })
})
