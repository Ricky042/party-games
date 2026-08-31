import { describe, it, expect } from 'vitest'
import { startFAGame, resolveFAGuessPhase, endFAVoting, buildFAPlayer } from './faGameLogic'
import type { FAGameState } from '../types/fakeArtist'

function buildBaseState(seatOrder: string[], overrides: Partial<FAGameState> = {}): FAGameState {
  const players = Object.fromEntries(
    seatOrder.map((id, i) => [id, buildFAPlayer(id, `Player ${i}`, i === 0, i)])
  )
  return {
    gameType: 'fakeArtist',
    roomCode: 'ABCDEF',
    phase: 'lobby',
    players,
    seatOrder,
    hostId: seatOrder[0],
    category: 'Animals',
    word: 'Elephant',
    fakeArtistId: '',
    drawOrder: [],
    drawStep: 0,
    drawTimerEndsAt: null,
    strokes: {},
    fakeArtistGuess: null,
    guessTimerEndsAt: null,
    votes: {},
    voteTimerEndsAt: null,
    winner: null,
    winReason: null,
    ...overrides,
  }
}

describe('startFAGame', () => {
  it('always picks the Fake Artist from among the seated players', () => {
    const seatOrder = ['p1', 'p2', 'p3', 'p4', 'p5']
    // Randomised — run it a bunch of times rather than trust one roll.
    for (let i = 0; i < 50; i++) {
      const gs = buildBaseState(seatOrder)
      const updates = startFAGame(gs, 'Animals', 'Elephant') as { fakeArtistId: string; drawOrder: string[] }
      expect(seatOrder).toContain(updates.fakeArtistId)
      // drawOrder must be a permutation of seatOrder — same players, none dropped or duplicated.
      expect([...updates.drawOrder].sort()).toEqual([...seatOrder].sort())
    }
  })
})

describe('resolveFAGuessPhase', () => {
  it('wins the game for the Fake Artist on a correct guess, trimmed and case-insensitive', () => {
    const gs = buildBaseState(['p1', 'p2'], { word: 'Elephant', fakeArtistGuess: '  elephant  ' })
    const result = resolveFAGuessPhase(gs)
    expect(result.phase).toBe('ended')
    expect(result.winner).toBe('fakeArtist')
  })

  it('moves to voting on a wrong guess', () => {
    const gs = buildBaseState(['p1', 'p2'], { word: 'Elephant', fakeArtistGuess: 'Giraffe' })
    const result = resolveFAGuessPhase(gs)
    expect(result.phase).toBe('voting')
    expect(result.winner).toBeNull()
  })

  it('treats never having submitted a guess as wrong, not a crash', () => {
    const gs = buildBaseState(['p1', 'p2'], { word: 'Elephant', fakeArtistGuess: null })
    const result = resolveFAGuessPhase(gs)
    expect(result.phase).toBe('voting')
  })
})

describe('endFAVoting', () => {
  it('artists win when the village correctly votes out the Fake Artist', () => {
    const gs = buildBaseState(['p1', 'p2', 'p3'], {
      fakeArtistId: 'p1',
      votes: { p2: 'p1', p3: 'p1' },
    })
    const result = endFAVoting(gs)
    expect(result.winner).toBe('artists')
  })

  it('the Fake Artist wins when the village votes out an innocent player', () => {
    const gs = buildBaseState(['p1', 'p2', 'p3'], {
      fakeArtistId: 'p1',
      votes: { p1: 'p3', p2: 'p3' },
    })
    const result = endFAVoting(gs)
    expect(result.winner).toBe('fakeArtist')
  })
})
