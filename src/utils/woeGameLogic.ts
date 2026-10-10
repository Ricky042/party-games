import {
  WOEEarthCard, WOEGameState, WOEPlayer, WOETeam, WOETeamId, WOEAbduction, WOE_COLORS,
  WOE_TRACK_LENGTH, WOE_SKIPS_BY_QUADRANT, WOE_TEAM_LABELS,
} from '../types/whatOnEarth'
import { WOE_CONCEPTS } from '../data/whatOnEarthWords'

const BOOST_EVERY = 3          // every N concepts guessed collectively nets Humans a bonus space
const SHUTOUT_MIN_GUESSES = 3  // an Alien needs this many (while the other gets 0) for a shutout bonus

// ── Teams mode constants ───────────────────────────────────────────────────────
const MIN_TEAM_SIZE = 2               // 1 Alien + at least 1 Human, always
const WOE_TEAM_TURN_SECONDS = 120     // 2 minutes per turn, per the physical team rules

// Every new turn's timer is padded with a brief client-side-only "role reveal" delay (and, when
// following an ordinary turn, a "recap" of the team that just finished) before the real
// countdown starts — baked directly into turnTimerEndsAt so no extra host round-trip is needed;
// the UI just derives which phase to show from elapsed time. See WhatOnEarthPlayScreen.tsx.
export const WOE_REVEAL_MS = 4000
export const WOE_RECAP_MS = 4000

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
    firstTeamId: null,
    currentTeamId: null,
    unlimitedSkips: false,
    finalRoundTriggered: false,
    activeAbduction: null,
    activeInvasion: null,
    turnStartPositions: { A: 0, B: 0 },
    turnRecap: null,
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
    turnTimerEndsAt: Date.now() + WOE_REVEAL_MS + turnDurationSeconds * 1000,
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
// Faithful digital port of the physical 2-team ruleset: teams ALTERNATE turns (never
// simultaneous) racing around a 16-space Orbit Tracker (4 quadrants of 4 spaces each).

export function otherTeam(teamId: WOETeamId): WOETeamId {
  return teamId === 'A' ? 'B' : 'A'
}

export function quadrantOf(position: number): number {
  const clamped = Math.max(0, Math.min(position, WOE_TRACK_LENGTH))
  return Math.max(1, Math.ceil(clamped / 4))
}

export function skipLimitFor(gs: WOEGameState, teamId: WOETeamId): number {
  if (gs.unlimitedSkips) return Infinity
  return WOE_SKIPS_BY_QUADRANT[quadrantOf(gs.teams![teamId].position)]
}

export function canStartWOETeams(teamAIds: string[], teamBIds: string[]): boolean {
  return teamAIds.length >= MIN_TEAM_SIZE && teamBIds.length >= MIN_TEAM_SIZE
}

// Eligible when the leading team is in Quadrant 4 (while the trailer isn't), or the leader is
// in Quadrant 3 specifically while the trailer is still in Quadrant 1 — exactly the two cases
// named in the rules, not a general "gap of N quadrants" rule (Q3-vs-Q2 doesn't qualify, e.g.).
export function canInvade(gs: WOEGameState, invadingTeamId: WOETeamId): boolean {
  if (!gs.teams || gs.activeInvasion || gs.activeAbduction) return false
  const leaderId = otherTeam(invadingTeamId)
  if (gs.currentTeamId !== leaderId) return false
  const trailer = gs.teams[invadingTeamId].position
  const leader = gs.teams[leaderId].position
  if (trailer >= leader) return false
  const leaderQ = quadrantOf(leader)
  const trailerQ = quadrantOf(trailer)
  if (leaderQ === 4 && trailerQ !== 4) return true
  if (leaderQ === 3 && trailerQ === 1) return true
  return false
}

export function declareInvasion(gs: WOEGameState, invadingTeamId: WOETeamId, invaderPlayerId: string): Partial<WOEGameState> {
  if (!canInvade(gs, invadingTeamId)) return {}
  return { activeInvasion: { invadingTeamId, invaderPlayerId } }
}

export function startWOETeamGame(
  gs: WOEGameState,
  teamAIds: string[],
  teamBIds: string[],
  unlimitedSkips: boolean
): Partial<WOEGameState> {
  const deck0 = buildShuffledDeck()
  const { concept, deck } = drawTwoConcepts(deck0)

  const resetPlayers: Record<string, WOEPlayer> = {}
  for (const [id, p] of Object.entries(gs.players)) {
    resetPlayers[id] = { ...p, score: 0, alienTurnsPlayed: 0 }
  }

  const teamA: WOETeam = { memberIds: shuffle(teamAIds), alienIndex: 0, position: 0, skipsUsedThisTurn: 0 }
  const teamB: WOETeam = { memberIds: shuffle(teamBIds), alienIndex: 0, position: 0, skipsUsedThisTurn: 0 }
  const firstTeamId: WOETeamId = Math.random() < 0.5 ? 'A' : 'B'

  return {
    phase: 'playing',
    mode: 'teams',
    players: resetPlayers,
    deck,
    teams: { A: teamA, B: teamB },
    firstTeamId,
    currentTeamId: firstTeamId,
    unlimitedSkips,
    finalRoundTriggered: false,
    activeAbduction: null,
    activeInvasion: null,
    turnStartPositions: { A: 0, B: 0 },
    turnRecap: null,
    currentConcept: concept,
    currentConceptSide: 'A',
    turnDurationSeconds: WOE_TEAM_TURN_SECONDS,
    turnTimerEndsAt: Date.now() + WOE_REVEAL_MS + WOE_TEAM_TURN_SECONDS * 1000,
    turnResolved: false,
    // ffa-only fields, cleared/irrelevant in Teams mode
    targetScore: 0, startOffset: 0, turnIndex: 0, alienIds: null,
    alienGuessCounts: {}, triggeredAtTurnIndex: null, isTiebreaker: false, tiebreakerIds: [],
    winnerIds: [], winReason: null,
  }
}

// Detects the two "someone completed an orbit" cases. Only ever fires the moment
// finalRoundTriggered would newly flip true, or the moment the game newly ends outright —
// re-checking after that is a harmless no-op since the guard conditions no longer hold.
function checkOrbitCompletion(gs: WOEGameState, teams: Record<WOETeamId, WOETeam>, moverTeamId: WOETeamId): Partial<WOEGameState> {
  if (teams[moverTeamId].position < WOE_TRACK_LENGTH) return {}
  if (gs.finalRoundTriggered) return {}
  if (moverTeamId === gs.firstTeamId) {
    // The team that went first completes an orbit first — the other team still gets their
    // turn (handled by resolveTeamTurn's ordinary rotation) before anything is decided.
    return { finalRoundTriggered: true }
  }
  // The team that went SECOND completes an orbit first — by definition both teams have had
  // an equal number of turns at this point, so there's no fairness reason to wait.
  return {
    phase: 'ended', winnerIds: teams[moverTeamId].memberIds,
    winReason: `Team ${WOE_TEAM_LABELS[moverTeamId]} completes their orbit and wins!`,
    turnTimerEndsAt: null,
  }
}

// A team landing on the exact same space as the other team (Quadrant 2+, once both teams have
// left Quadrant 1) triggers an untimed Abduction Round: both teams' current Aliens race the
// same concept until one side reaches the required guess count.
function checkAbductionTrigger(gs: WOEGameState, teams: Record<WOETeamId, WOETeam>, moverTeamId: WOETeamId): Partial<WOEGameState> | null {
  const other = otherTeam(moverTeamId)
  if (teams[moverTeamId].position !== teams[other].position) return null
  if (quadrantOf(teams[moverTeamId].position) < 2) return null
  const requiredGuesses = quadrantOf(teams[moverTeamId].position) === 4 ? 2 : 1
  const { concept, deck } = drawTwoConcepts(gs.deck)
  const abduction: WOEAbduction = { initiatorTeamId: moverTeamId, requiredGuesses, guessCounts: { A: 0, B: 0 }, isTiebreaker: false }
  return {
    activeAbduction: abduction,
    currentConcept: concept, currentConceptSide: 'A', deck,
    turnTimerEndsAt: null,
  }
}

// The active team's own Alien correctly guessed the shared concept — moves their team forward
// one space, per "move your UFO token forward one space for every correctly guessed concept."
export function markTeamGuess(gs: WOEGameState): Partial<WOEGameState> {
  const teamId = gs.currentTeamId!
  const teams = { ...gs.teams! }
  const team = { ...teams[teamId] }
  team.position += 1
  teams[teamId] = team

  const orbitUpdate = checkOrbitCompletion(gs, teams, teamId)
  if (orbitUpdate.phase === 'ended') return { teams, ...orbitUpdate }

  const abductionUpdate = checkAbductionTrigger(gs, teams, teamId)
  if (abductionUpdate) return { teams, ...orbitUpdate, ...abductionUpdate }

  const { concept, side, deck } = advanceConcept(gs.currentConcept, gs.currentConceptSide, gs.deck)
  return { teams, ...orbitUpdate, currentConcept: concept, currentConceptSide: side, deck }
}

// The trailing team's declared Invader guessed the leading team's concept first — nobody
// scores, but the concept is used up either way, denying the leader's point for that round.
export function markInvaderGuess(gs: WOEGameState): Partial<WOEGameState> {
  const { concept, side, deck } = advanceConcept(gs.currentConcept, gs.currentConceptSide, gs.deck)
  return { currentConcept: concept, currentConceptSide: side, deck }
}

// The active team skips a concept that's too hard — capped per turn by their current
// quadrant's skip limit (or unlimited, if the host enabled that for a first game).
export function skipTeamConcept(gs: WOEGameState): Partial<WOEGameState> {
  const teamId = gs.currentTeamId!
  const teams = { ...gs.teams! }
  const team = { ...teams[teamId] }
  if (team.skipsUsedThisTurn >= skipLimitFor(gs, teamId)) return {}
  team.skipsUsedThisTurn += 1
  teams[teamId] = team
  const { concept, side, deck } = advanceConcept(gs.currentConcept, gs.currentConceptSide, gs.deck)
  return { teams, currentConcept: concept, currentConceptSide: side, deck }
}

// A team's Alien guessed correctly during an Abduction Round. Once a side reaches the required
// count they win the round (+1 space, unless this is the game-ending tiebreaker); the ABDUCTED
// team (whoever got landed on, not necessarily the round's winner) always takes the next turn.
export function markAbductionGuess(gs: WOEGameState, teamId: WOETeamId): Partial<WOEGameState> {
  const abduction = gs.activeAbduction!
  const guessCounts = { ...abduction.guessCounts, [teamId]: (abduction.guessCounts[teamId] ?? 0) + 1 }

  if (guessCounts[teamId] < abduction.requiredGuesses) {
    const { concept, deck } = drawTwoConcepts(gs.deck)
    return {
      activeAbduction: { ...abduction, guessCounts },
      currentConcept: concept, currentConceptSide: 'A', deck,
    }
  }

  if (abduction.isTiebreaker) {
    return {
      phase: 'ended', winnerIds: gs.teams![teamId].memberIds,
      winReason: `Team ${WOE_TEAM_LABELS[teamId]} wins the tiebreaker and the game!`,
      activeAbduction: null, turnTimerEndsAt: null,
    }
  }

  const teams = { ...gs.teams! }
  const winner = { ...teams[teamId] }
  winner.position += 1
  teams[teamId] = winner

  const abductedTeamId = otherTeam(abduction.initiatorTeamId)
  const { concept, deck } = drawTwoConcepts(gs.deck)

  const orbitUpdate = checkOrbitCompletion(gs, teams, teamId)
  return {
    teams, activeAbduction: null, currentTeamId: abductedTeamId,
    turnStartPositions: { ...gs.turnStartPositions, [abductedTeamId]: teams[abductedTeamId].position },
    turnRecap: null, // no recap after an Abduction — its own outcome screen already covered it
    currentConcept: concept, currentConceptSide: 'A', deck,
    turnTimerEndsAt: orbitUpdate.phase === 'ended' ? null : Date.now() + WOE_REVEAL_MS + gs.turnDurationSeconds * 1000,
    ...orbitUpdate,
  }
}

// Called when the shared turn timer runs out on an ordinary (non-Abduction) turn. If we're
// already in the post-orbit grace period and it's the granted second turn wrapping up, decide
// the game (or kick off a tiebreaker). Otherwise, rotate the finishing team's Alien, clear
// their skip count and any invasion against them, flip to the other team, deal a fresh concept.
export function resolveTeamTurn(gs: WOEGameState): Partial<WOEGameState> {
  if (gs.finalRoundTriggered && gs.currentTeamId !== gs.firstTeamId) {
    const teams = gs.teams!
    const posA = teams.A.position, posB = teams.B.position
    if (posA === posB) {
      const { concept, deck } = drawTwoConcepts(gs.deck)
      return {
        activeAbduction: { initiatorTeamId: gs.firstTeamId!, requiredGuesses: 2, guessCounts: { A: 0, B: 0 }, isTiebreaker: true },
        currentConcept: concept, currentConceptSide: 'A', deck,
        turnTimerEndsAt: null, turnResolved: false,
      }
    }
    const winnerId: WOETeamId = posA > posB ? 'A' : 'B'
    return {
      phase: 'ended', winnerIds: teams[winnerId].memberIds,
      winReason: `Team ${WOE_TEAM_LABELS[winnerId]} finishes furthest past the start and wins!`,
      turnTimerEndsAt: null,
    }
  }

  const finishedTeamId = gs.currentTeamId!
  const nextTeamId = otherTeam(finishedTeamId)
  const teams = { ...gs.teams! }
  const finished = { ...teams[finishedTeamId] }
  finished.alienIndex = (finished.alienIndex + 1) % finished.memberIds.length
  finished.skipsUsedThisTurn = 0
  teams[finishedTeamId] = finished

  const { concept, deck } = drawTwoConcepts(gs.deck)

  const recap = {
    teamId: finishedTeamId,
    fromPosition: gs.turnStartPositions[finishedTeamId] ?? 0,
    toPosition: teams[finishedTeamId].position,
  }

  return {
    teams, currentTeamId: nextTeamId, activeInvasion: null,
    turnStartPositions: { ...gs.turnStartPositions, [nextTeamId]: teams[nextTeamId].position },
    turnRecap: recap,
    currentConcept: concept, currentConceptSide: 'A', deck,
    turnTimerEndsAt: Date.now() + WOE_RECAP_MS + WOE_REVEAL_MS + gs.turnDurationSeconds * 1000,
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
  const players = { ...gs.players }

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
      turnTimerEndsAt: Date.now() + WOE_REVEAL_MS + gs.turnDurationSeconds * 1000,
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
      turnTimerEndsAt: Date.now() + WOE_REVEAL_MS + gs.turnDurationSeconds * 1000,
      triggeredAtTurnIndex,
    }
  }

  const { concept, deck } = drawTwoConcepts(gs.deck)
  return {
    players, turnIndex: nextTurnIndex, alienIds: aliensForTurn(gs, nextTurnIndex),
    currentConcept: concept, currentConceptSide: 'A', deck,
    alienGuessCounts: {}, turnResolved: false,
    turnTimerEndsAt: Date.now() + WOE_REVEAL_MS + gs.turnDurationSeconds * 1000,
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
    firstTeamId: null,
    currentTeamId: null,
    unlimitedSkips: false,
    finalRoundTriggered: false,
    activeAbduction: null,
    activeInvasion: null,
    turnStartPositions: { A: 0, B: 0 },
    turnRecap: null,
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

/**
 * Someone joins a game in progress (the lobby's "Allow late joining"). They start level with whoever is
 * last, so arriving late is neither a head start nor a handicap. Returns the paths to write.
 *
 * Free-for-all: the Aliens are worked out from the seat order and the turn count, so the newcomer is
 * seated where this lap ends (just before the seat that began it) and the count is restarted from the
 * lap's start. The turn in progress, and who follows whom, stay as they were; the lap is one turn longer.
 * Teams: they join the smaller team, at the end of its rotation.
 */
export function joinWOELate(gs: WOEGameState, player: WOEPlayer): Record<string, unknown> {
  const scores = Object.values(gs.players).map(p => p.score)
  const joiner: WOEPlayer = { ...player, score: scores.length ? Math.min(...scores) : 0, seatIndex: gs.seatOrder.length }
  const paths: Record<string, unknown> = { [`players/${joiner.id}`]: joiner }

  if (gs.mode === 'teams' && gs.teams) {
    const tid: WOETeamId = gs.teams.A.memberIds.length <= gs.teams.B.memberIds.length ? 'A' : 'B'
    paths[`teams/${tid}/memberIds`] = [...gs.teams[tid].memberIds, joiner.id]
    paths.seatOrder = [...gs.seatOrder, joiner.id]
    return paths
  }

  const n = gs.seatOrder.length
  const done = gs.turnIndex % n                                  // turns already begun before this one, this lap
  const lapStart = (gs.startOffset + gs.turnIndex - done) % n    // the seat that began this lap
  paths.seatOrder = [...gs.seatOrder.slice(0, lapStart), joiner.id, ...gs.seatOrder.slice(lapStart)]
  paths.startOffset = lapStart + 1
  paths.turnIndex = done
  if (gs.triggeredAtTurnIndex !== null) paths.triggeredAtTurnIndex = Math.min(gs.triggeredAtTurnIndex, done)
  return paths
}
