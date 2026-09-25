import { describe, it, expect } from 'vitest'
import {
  buildInitialSpyfallState, buildSpyfallPlayer, addLocation, removeLocation,
  castSpyfallVote, resolveSpyfallVoteTimeout, MAX_LOCATIONS,
  startSpyfallRound, nextSpyfallRound, editSpyfallLocations, returnToSpyfallLobby, beginSpyfallSetup,
} from './spyfallLogic'
import type { SpyfallGameState } from '../types/spyfall'

describe('addLocation / removeLocation', () => {
  it('dedupes case- and whitespace-insensitively', () => {
    let gs = buildInitialSpyfallState('ABCDEF', 'host', 'Host')
    gs = { ...gs, ...addLocation(gs, 'Airplane', 'host') } as SpyfallGameState
    gs = { ...gs, ...addLocation(gs, '  airplane  ', 'host') } as SpyfallGameState
    expect(gs.locations).toHaveLength(1)
  })

  it('stops accepting new locations once the pool hits MAX_LOCATIONS', () => {
    let gs = buildInitialSpyfallState('ABCDEF', 'host', 'Host')
    for (let i = 0; i < MAX_LOCATIONS; i++) {
      gs = { ...gs, ...addLocation(gs, `Location ${i}`, 'host') } as SpyfallGameState
    }
    expect(gs.locations).toHaveLength(MAX_LOCATIONS)
    gs = { ...gs, ...addLocation(gs, 'One Too Many', 'host') } as SpyfallGameState
    expect(gs.locations).toHaveLength(MAX_LOCATIONS)
  })

  it('removeLocation removes only the targeted entry', () => {
    let gs = buildInitialSpyfallState('ABCDEF', 'host', 'Host')
    gs = { ...gs, ...addLocation(gs, 'Airplane', 'host') } as SpyfallGameState
    gs = { ...gs, ...addLocation(gs, 'Bank', 'host') } as SpyfallGameState
    const toRemove = gs.locations[0].id
    gs = { ...gs, ...removeLocation(gs, toRemove) } as SpyfallGameState
    expect(gs.locations).toHaveLength(1)
    expect(gs.locations[0].text).toBe('Bank')
  })
})

// 4 players: p1 is the Spy. p2/p3/p4 vote.
function buildVoteFixture(): SpyfallGameState {
  const base = buildInitialSpyfallState('ABCDEF', 'p1', 'Alice')
  const players = {
    p1: buildSpyfallPlayer('p1', 'Alice', true, 0),
    p2: buildSpyfallPlayer('p2', 'Bob', false, 1),
    p3: buildSpyfallPlayer('p3', 'Cara', false, 2),
    p4: buildSpyfallPlayer('p4', 'Dan', false, 3),
  }
  return {
    ...base,
    players,
    seatOrder: ['p1', 'p2', 'p3', 'p4'],
    phase: 'playing',
    currentRound: {
      spyId: 'p1',
      locationId: 'loc1',
      location: 'Airplane',
      timerEndsAt: Date.now() + 480_000,
      roleAssignments: {},
      bannedRoles: [],
    },
    activeVote: { callerPlayerId: 'p2', deadline: Date.now() + 30_000, votes: {} },
  }
}

function castAll(gs: SpyfallGameState, votes: [string, string][]): SpyfallGameState {
  for (const [voter, suspect] of votes) {
    gs = { ...gs, ...castSpyfallVote(gs, voter, suspect) } as SpyfallGameState
  }
  return gs
}

describe('Spyfall voting', () => {
  it('never resolves early — mid-vote, the round is untouched no matter how the votes land', () => {
    let gs = buildVoteFixture()
    gs = castAll(gs, [['p2', 'p1'], ['p3', 'p1']])
    expect(gs.roundResult).toBeNull()
    expect(gs.activeVote).not.toBeNull()
  })

  it('resolves spyCaught at the deadline when every OTHER player unanimously names the real Spy — the accused (p1) never votes at all, regression for the self-vote bug', () => {
    let gs = buildVoteFixture()
    gs = castAll(gs, [['p2', 'p1'], ['p3', 'p1'], ['p4', 'p1']])
    const result = resolveSpyfallVoteTimeout(gs)
    expect(result.roundResult).toEqual({ kind: 'spyCaught', spyId: 'p1', location: 'Airplane' })
    // Every non-Spy scores at least the base win; all three also voted correctly, so they each
    // get the correct-voter bonus too.
    expect(result.players?.p2.score).toBe(2)
    expect(result.players?.p3.score).toBe(2)
    expect(result.players?.p4.score).toBe(2)
  })

  it('resolves spyEscapedVote when the group unanimously accuses an innocent player', () => {
    let gs = buildVoteFixture()
    gs = castAll(gs, [['p1', 'p2'], ['p3', 'p2'], ['p4', 'p2']])
    const result = resolveSpyfallVoteTimeout(gs)
    expect(result.roundResult).toEqual({ kind: 'spyEscapedVote', spyId: 'p1', location: 'Airplane', accusedId: 'p2' })
  })

  it('resolves to nothing when the vote is split — no roundResult, discussion just continues', () => {
    let gs = buildVoteFixture()
    gs = castAll(gs, [['p2', 'p1'], ['p3', 'p4'], ['p4', 'p2']])
    const result = resolveSpyfallVoteTimeout(gs)
    expect(result.roundResult).toBeUndefined()
    expect(result.activeVote).toBeNull()
    expect(result.lastVoteOutcome).toEqual({ accusedId: null, wasSpy: false })
  })
})

describe('keeping build-your-own locations between rounds', () => {
  function customGameWithRound(): SpyfallGameState {
    let gs = buildInitialSpyfallState('ABCDEF', 'p1', 'Alice')
    for (const [id, name] of [['p2', 'Bob'], ['p3', 'Cara']]) {
      gs = { ...gs, players: { ...gs.players, [id]: buildSpyfallPlayer(id, name, false, gs.seatOrder.length) }, seatOrder: [...gs.seatOrder, id] }
    }
    for (const loc of ['Submarine', 'Diner', 'Airport', 'Zoo', 'Library']) {
      gs = { ...gs, ...addLocation(gs, loc, 'p1') } as SpyfallGameState
    }
    return { ...gs, ...startSpyfallRound(gs) } as SpyfallGameState
  }

  it('Next round, Edit locations and Back to the lobby all keep the list', () => {
    const gs = customGameWithRound()
    const texts = gs.locations.map(l => l.text)
    for (const step of [nextSpyfallRound, editSpyfallLocations, returnToSpyfallLobby]) {
      const next = { ...gs, ...step(gs) } as SpyfallGameState
      expect(next.locations.map(l => l.text)).toEqual(texts)
    }
  })

  it('Edit locations goes straight to the Locations screen with no round in progress', () => {
    const gs = customGameWithRound()
    const next = { ...gs, ...editSpyfallLocations(gs) } as SpyfallGameState
    expect(next.phase).toBe('locations')
    expect(next.currentRound).toBeNull()
    expect(next.roundResult).toBeNull()
  })

  it('starting again from the lobby in build-your-own mode keeps the list', () => {
    const gs = customGameWithRound()
    const lobby = { ...gs, ...returnToSpyfallLobby(gs) } as SpyfallGameState
    const again = { ...lobby, ...beginSpyfallSetup(lobby) } as SpyfallGameState
    expect(again.phase).toBe('locations')
    expect(again.locations).toHaveLength(5)
  })
})
