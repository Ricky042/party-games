import { WOEEarthCard, WOEGameState, WOEPlayer, WOETeam, WOETeamId, WOE_COLORS } from '../types/whatOnEarth'
import { WOE_CONCEPTS } from '../data/whatOnEarthWords'

const BOOST_EVERY = 3          // every N concepts guessed collectively nets Humans a bonus space
const SHUTOUT_MIN_GUESSES = 3  // an Alien needs this many (while the other gets 0) for a shutout bonus

// ── Teams mode scoring constants ──────────────────────────────────────────────
// Both teams race the same shared concept — whichever Alien guesses it first wins the race.
const TEAM_RACE_WIN_POINTS = 2   // awarded to whichever team's Alien guesses first
const TEAM_BOOST_EVERY = 3       // every N races the SAME team wins in a row this turn
const TEAM_BOOST_BONUS = 1       // ...nets that team this many bonus points
const MIN_TEAM_SIZE = 2          // 1 Alien + at least 1 Human, always

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function buildShuffledDeck(): number[] {
  return shuffle(WOE_CONCEPTS.map((_, i) => i))
}

// Pops two concept indices off the deck, reshuffling a fresh deck first if it's running low.
function drawTwoConcepts(deck: number[]): { concept: WOEEarthCard; deck: number[] } {
  let d = deck
  if (d.length < 2) d = buildShuffledDeck()
  const [i1, i2, ...rest] = d
  return { concept: { conceptA: WOE_CONCEPTS[i1], conceptB: WOE_CONCEPTS[i2] }, deck: rest }
}

// Mid-turn advance: flip to side B of the same card, or draw a brand new card once both
// concepts on the current one have been used. Shared by ffa (gs's own concept) and each
// team's independent concept in Teams mode.
function advanceConcept(current: WOEEarthCard | null, side: 'A' | 'B', deck: number[]): { concept: WOEEarthCard; side: 'A' | 'B'; deck: number[] } {
  if (side === 'A' && current) return { concept: current, side: 'B', deck }
  const { concept, deck: newDeck } = drawTwoConcepts(deck)
  return { concept, side: 'A', deck: newDeck }
}

function advanceWithinTurn(gs: WOEGameState) {
  return advanceConcept(gs.currentConcept, gs.currentConceptSide, gs.deck)
}

export function buildWOEPlayer(id: string, name: string, isHost: boolean, seatIndex: number): WOEPlayer {
  return {
    id, name, isHost, seatIndex, connected: true,
    color: WOE_COLORS[seatIndex % WOE_COLORS.length],
    score: 0,
    alienTurnsPlayed: 0,
  }
}

export function buildInitialWOEState(roomCode: string, hostId: string, hostName: string): WOEGameState {
  const hostPlayer = buildWOEPlayer(hostId, hostName, true, 0)
  return {
    gameType: 'whatOnEarth',
    roomCode,
    phase: 'lobby',
    players: { [hostId]: hostPlayer },
    seatOrder: [hostId],
    hostId,
    createdAt: Date.now(),
    mode: 'ffa',
    targetScore: 20,
    deck: [],
    teams: null,
    startOffset: 0,
    turnIndex: 0,
    alienIds: null,
    currentConcept: null,
    currentConceptSide: 'A',
    turnTimerEndsAt: null,
    turnDurationSeconds: 150,
    turnResolved: false,
    alienGuessCounts: {},
    triggeredAtTurnIndex: null,
    isTiebreaker: false,
    tiebreakerIds: [],
    winnerIds: [],
    winReason: null,
  }
}

// Aliens for a given (0-based) global turn index during normal rotation — a sliding window of
// 2 seats that advances by 1 each turn, so over a full lap (n turns) every seat is covered
// exactly twice: once entering the window, once leaving it.
function aliensForTurn(gs: WOEGameState, turnIndex: number): string[] {
  const n = gs.seatOrder.length
  const i = (gs.startOffset + turnIndex) % n
  const j = (gs.startOffset + turnIndex + 1) % n
  return [gs.seatOrder[i], gs.seatOrder[j]]
}

export function startWOEGame(
  gs: WOEGameState,
  targetScore: number,
  turnDurationSeconds: number
): Partial<WOEGameState> {
  const deck = buildShuffledDeck()
  const { concept, deck: deck2 } = drawTwoConcepts(deck)
  const startOffset = Math.floor(Math.random() * gs.seatOrder.length)
  const gsForAliens = { ...gs, startOffset }

  // Reset every player's running total for a fresh game (matters on "play again").
  const resetPlayers: Record<string, WOEPlayer> = {}
  for (const [id, p] of Object.entries(gs.players)) {
    resetPlayers[id] = { ...p, score: 0, alienTurnsPlayed: 0 }
  }

  return {
    phase: 'playing',
    mode: 'ffa',
    players: resetPlayers,
    targetScore,
    turnDurationSeconds,
    deck: deck2,
    teams: null,
    startOffset,
    turnIndex: 0,
    alienIds: aliensForTurn(gsForAliens, 0),
    currentConcept: concept,
    currentConceptSide: 'A',
    turnTimerEndsAt: Date.now() + turnDurationSeconds * 1000,
    turnResolved: false,
    alienGuessCounts: {},
    triggeredAtTurnIndex: null,
    isTiebreaker: false,
    tiebreakerIds: [],
    winnerIds: [],
    winReason: null,
  }
}

// ── Teams mode ─────────────────────────────────────────────────────────────────

export function canStartWOETeams(teamAIds: string[], teamBIds: string[]): boolean {
  return teamAIds.length >= MIN_TEAM_SIZE && teamBIds.length >= MIN_TEAM_SIZE
}

export function startWOETeamGame(
  gs: WOEGameState,
  teamAIds: string[],
  teamBIds: string[],
  targetScore: number,
  turnDurationSeconds: number
): Partial<WOEGameState> {
  const deck0 = buildShuffledDeck()
  const { concept, deck } = drawTwoConcepts(deck0)

  const resetPlayers: Record<string, WOEPlayer> = {}
  for (const [id, p] of Object.entries(gs.players)) {
    resetPlayers[id] = { ...p, score: 0, alienTurnsPlayed: 0 }
  }

  const teamA: WOETeam = { memberIds: shuffle(teamAIds), alienIndex: 0, score: 0, winsThisTurn: 0 }
  const teamB: WOETeam = { memberIds: shuffle(teamBIds), alienIndex: 0, score: 0, winsThisTurn: 0 }

  return {
    phase: 'playing',
    mode: 'teams',
    players: resetPlayers,
    targetScore,
    turnDurationSeconds,
    deck,
    teams: { A: teamA, B: teamB },
    currentConcept: concept,
    currentConceptSide: 'A',
    turnTimerEndsAt: Date.now() + turnDurationSeconds * 1000,
    turnResolved: false,
    // ffa-only fields, cleared/irrelevant in Teams mode
    startOffset: 0, turnIndex: 0, alienIds: null,
    alienGuessCounts: {}, triggeredAtTurnIndex: null, isTiebreaker: false, tiebreakerIds: [],
    winnerIds: [], winReason: null,
  }
}

// Both teams race the same shared concept (gs.currentConcept) — a Human on EITHER team can
// mark which team's Alien guessed it first (the word isn't secret to one side, so anyone in
// the room can judge either Alien's shout-out). The winning team scores; the concept then
// advances for both teams simultaneously — there's no "second place" credit for the same word.
export function markTeamRaceWin(gs: WOEGameState, winningTeamId: WOETeamId): Partial<WOEGameState> {
  const teams = { ...gs.teams! }
  const winnerTeam = { ...teams[winningTeamId] }

  winnerTeam.score += TEAM_RACE_WIN_POINTS
  winnerTeam.winsThisTurn += 1
  if (winnerTeam.winsThisTurn % TEAM_BOOST_EVERY === 0) {
    winnerTeam.score += TEAM_BOOST_BONUS
  }
  teams[winningTeamId] = winnerTeam

  const { concept, side, deck } = advanceConcept(gs.currentConcept, gs.currentConceptSide, gs.deck)
  const updates: Partial<WOEGameState> = { teams, currentConcept: concept, currentConceptSide: side, deck }

  // First team to reach the target wins immediately — Teams mode has no shared "round" the
  // way ffa does (each team's Alien rotation is independent), so there's no lap to finish.
  if (teams[winningTeamId].score >= gs.targetScore) {
    updates.phase = 'ended'
    updates.winnerIds = teams[winningTeamId].memberIds
    updates.winReason = `Team ${winningTeamId} wins!`
    updates.turnTimerEndsAt = null
  }

  return updates
}

// Anyone can skip the shared concept if it's too hard for either team — no score change.
export function skipTeamConcept(gs: WOEGameState): Partial<WOEGameState> {
  const { concept, side, deck } = advanceConcept(gs.currentConcept, gs.currentConceptSide, gs.deck)
  return { currentConcept: concept, currentConceptSide: side, deck }
}

// Called when the shared turn timer runs out in Teams mode. Rotates each team's Alien to the
// next member, deals a fresh shared concept, and resets the timer. Scoring already happened
// live (via markTeamRaceWin) so there's nothing to tally here.
export function resolveTeamTurn(gs: WOEGameState): Partial<WOEGameState> {
  const teams = { ...gs.teams! }
  for (const tid of ['A', 'B'] as WOETeamId[]) {
    const team = { ...teams[tid] }
    team.alienIndex = (team.alienIndex + 1) % team.memberIds.length
    team.winsThisTurn = 0
    teams[tid] = team
  }

  const { concept, deck } = drawTwoConcepts(gs.deck)

  return {
    teams, deck,
    currentConcept: concept,
    currentConceptSide: 'A',
    turnTimerEndsAt: Date.now() + gs.turnDurationSeconds * 1000,
    turnResolved: false,
  }
}

// A Human marks that the named Alien just correctly guessed the current concept — increments
// their tally and advances to the next concept. No limit on guesses, no penalty for misses,
// per the rules — there's deliberately no "wrong guess" action, only "correct" or "skip".
export function markWOEGuess(gs: WOEGameState, alienId: string): Partial<WOEGameState> {
  const counts = { ...(gs.alienGuessCounts ?? {}) }
  counts[alienId] = (counts[alienId] ?? 0) + 1
  const { concept, side, deck } = advanceWithinTurn(gs)
  return { alienGuessCounts: counts, currentConcept: concept, currentConceptSide: side, deck }
}

// Humans (or a stuck Alien) can skip a concept that's too hard — no score change.
export function skipWOEConcept(gs: WOEGameState): Partial<WOEGameState> {
  const { concept, side, deck } = advanceWithinTurn(gs)
  return { currentConcept: concept, currentConceptSide: side, deck }
}

// Called when the turn timer runs out. Scores the turn, then either sets up the next turn in
// the rotation, kicks off a tiebreaker, or ends the game.
export function resolveWOETurn(gs: WOEGameState): Partial<WOEGameState> {
  const n = gs.seatOrder.length
  const aliens = gs.alienIds ?? []
  const counts = gs.alienGuessCounts ?? {}
  let players = { ...gs.players }

  // 1. Each Alien moves forward one space per concept they personally guessed correctly.
  for (const id of aliens) {
    if (!players[id]) continue
    players[id] = { ...players[id], score: players[id].score + (counts[id] ?? 0), alienTurnsPlayed: players[id].alienTurnsPlayed + 1 }
  }

  // 2. Boost: every 3 concepts the Aliens collectively guess, every Human also moves forward 1.
  const totalGuessed = aliens.reduce((sum, id) => sum + (counts[id] ?? 0), 0)
  const boosts = Math.floor(totalGuessed / BOOST_EVERY)
  if (boosts > 0) {
    for (const id of gs.seatOrder) {
      if (!aliens.includes(id) && players[id]) {
        players[id] = { ...players[id], score: players[id].score + boosts }
      }
    }
  }

  // 3. Shutout: with exactly 2 Aliens, if one guessed 3+ while the other guessed none, the
  // victor gets one extra space. (Not defined for 3+-way tiebreaker turns — skipped there.)
  if (aliens.length === 2) {
    const [a, b] = aliens
    const ca = counts[a] ?? 0, cb = counts[b] ?? 0
    if (ca >= SHUTOUT_MIN_GUESSES && cb === 0 && players[a]) players[a] = { ...players[a], score: players[a].score + 1 }
    if (cb >= SHUTOUT_MIN_GUESSES && ca === 0 && players[b]) players[b] = { ...players[b], score: players[b].score + 1 }
  }

  // ── Resolving a tiebreaker turn ──────────────────────────────────────────
  if (gs.isTiebreaker) {
    const tied = gs.tiebreakerIds
    const maxScore = Math.max(...tied.map(id => players[id]?.score ?? 0))
    const stillTied = tied.filter(id => (players[id]?.score ?? 0) === maxScore)
    if (stillTied.length === 1) {
      const winnerName = players[stillTied[0]]?.name ?? '?'
      return { players, phase: 'ended', winnerIds: stillTied, winReason: `${winnerName} won the tiebreaker!`,
               turnResolved: true, turnTimerEndsAt: null }
    }
    const { concept, deck } = drawTwoConcepts(gs.deck)
    return {
      players, tiebreakerIds: stillTied, alienIds: stillTied,
      currentConcept: concept, currentConceptSide: 'A', deck,
      alienGuessCounts: {}, turnResolved: false,
      turnTimerEndsAt: Date.now() + gs.turnDurationSeconds * 1000,
    }
  }

  // ── Normal rotation ──────────────────────────────────────────────────────
  // Once any player reaches the target, the current round (one full lap of the sliding
  // window, guaranteeing every seat gets equal Alien turns) still plays out before ending.
  let triggeredAtTurnIndex = gs.triggeredAtTurnIndex
  if (triggeredAtTurnIndex === null && Object.values(players).some(p => p.score >= gs.targetScore)) {
    triggeredAtTurnIndex = gs.turnIndex
  }

  const nextTurnIndex = gs.turnIndex + 1
  const roundJustFinished = nextTurnIndex % n === 0

  if (triggeredAtTurnIndex !== null && roundJustFinished) {
    const maxScore = Math.max(...Object.values(players).map(p => p.score))
    const leaders = Object.values(players).filter(p => p.score === maxScore).map(p => p.id)
    if (leaders.length === 1) {
      const winnerName = players[leaders[0]]?.name ?? '?'
      return { players, phase: 'ended', winnerIds: leaders, winReason: `${winnerName} wins!`,
               turnResolved: true, turnTimerEndsAt: null, triggeredAtTurnIndex }
    }
    const { concept, deck } = drawTwoConcepts(gs.deck)
    return {
      players, isTiebreaker: true, tiebreakerIds: leaders, alienIds: leaders,
      currentConcept: concept, currentConceptSide: 'A', deck,
      alienGuessCounts: {}, turnResolved: false,
      turnTimerEndsAt: Date.now() + gs.turnDurationSeconds * 1000,
      triggeredAtTurnIndex,
    }
  }

  const { concept, deck } = drawTwoConcepts(gs.deck)
  return {
    players, turnIndex: nextTurnIndex, alienIds: aliensForTurn(gs, nextTurnIndex),
    currentConcept: concept, currentConceptSide: 'A', deck,
    alienGuessCounts: {}, turnResolved: false,
    turnTimerEndsAt: Date.now() + gs.turnDurationSeconds * 1000,
    triggeredAtTurnIndex,
  }
}

export function returnToWOELobby(gs: WOEGameState): Partial<WOEGameState> {
  const resetPlayers: Record<string, WOEPlayer> = {}
  for (const [id, p] of Object.entries(gs.players)) {
    resetPlayers[id] = { ...p, score: 0, alienTurnsPlayed: 0 }
  }
  return {
    phase: 'lobby',
    mode: 'ffa',
    players: resetPlayers,
    deck: [],
    teams: null,
    turnIndex: 0,
    alienIds: null,
    currentConcept: null,
    currentConceptSide: 'A',
    turnTimerEndsAt: null,
    turnResolved: false,
    alienGuessCounts: {},
    triggeredAtTurnIndex: null,
    isTiebreaker: false,
    tiebreakerIds: [],
    winnerIds: [],
    winReason: null,
  }
}
