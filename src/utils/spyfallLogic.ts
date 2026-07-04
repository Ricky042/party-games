import {
  SpyfallGameState, SpyfallPlayer, SpyfallLocation, SPYFALL_COLORS,
} from '../types/spyfall'

export const MIN_PLAYERS = 3
export const MIN_LOCATIONS = 6            // enough for the "Start Game" gate — more is better
export const DEFAULT_DISCUSSION_SECONDS = 480  // 8 minutes
export const VOTE_WINDOW_MS = 20_000

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function buildSpyfallPlayer(id: string, name: string, isHost: boolean, seatIndex: number): SpyfallPlayer {
  return { id, name, isHost, seatIndex, connected: true, color: SPYFALL_COLORS[seatIndex % SPYFALL_COLORS.length] }
}

export function buildInitialSpyfallState(roomCode: string, hostId: string, hostName: string): SpyfallGameState {
  const hostPlayer = buildSpyfallPlayer(hostId, hostName, true, 0)
  return {
    gameType: 'spyfall',
    roomCode,
    phase: 'lobby',
    players: { [hostId]: hostPlayer },
    seatOrder: [hostId],
    hostId,
    createdAt: Date.now(),
    locations: [],
    usedLocationIds: [],
    discussionSeconds: DEFAULT_DISCUSSION_SECONDS,
    currentRound: null,
    activeVote: null,
    lastVoteOutcome: null,
    roundResult: null,
  }
}

function randomLocationId(): string {
  return `loc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

// Case/whitespace-insensitive de-dupe — casual party input, not a strict data model.
export function addLocation(gs: SpyfallGameState, text: string, addedBy: string): Partial<SpyfallGameState> {
  const clean = text.trim()
  if (!clean) return {}
  const exists = gs.locations.some(l => l.text.toLowerCase() === clean.toLowerCase())
  if (exists) return {}
  const loc: SpyfallLocation = { id: randomLocationId(), text: clean, addedBy }
  return { locations: [...gs.locations, loc] }
}

export function removeLocation(gs: SpyfallGameState, locationId: string): Partial<SpyfallGameState> {
  return { locations: gs.locations.filter(l => l.id !== locationId) }
}

export function canStartSpyfall(gs: SpyfallGameState): boolean {
  return gs.seatOrder.length >= MIN_PLAYERS && gs.locations.length >= MIN_LOCATIONS
}

// Draws a random not-yet-used location, reshuffling the whole pool back in first if every
// location has already been drawn this session (so the game never just runs out).
function drawLocation(gs: SpyfallGameState): { location: SpyfallLocation; usedLocationIds: string[] } {
  let pool = gs.locations.filter(l => !gs.usedLocationIds.includes(l.id))
  let usedLocationIds = gs.usedLocationIds
  if (pool.length === 0) {
    pool = gs.locations
    usedLocationIds = []
  }
  const location = shuffle(pool)[0]
  return { location, usedLocationIds: [...usedLocationIds, location.id] }
}

function startRoundCommon(gs: SpyfallGameState): Partial<SpyfallGameState> {
  const { location, usedLocationIds } = drawLocation(gs)
  const spyId = gs.seatOrder[Math.floor(Math.random() * gs.seatOrder.length)]
  return {
    phase: 'playing',
    usedLocationIds,
    currentRound: {
      spyId,
      locationId: location.id,
      location: location.text,
      timerEndsAt: Date.now() + gs.discussionSeconds * 1000,
    },
    activeVote: null,
    lastVoteOutcome: null,
    roundResult: null,
  }
}

export function startSpyfallRound(gs: SpyfallGameState): Partial<SpyfallGameState> {
  return startRoundCommon(gs)
}

export function nextSpyfallRound(gs: SpyfallGameState): Partial<SpyfallGameState> {
  return startRoundCommon(gs)
}

export function returnToSpyfallLobby(_gs: SpyfallGameState): Partial<SpyfallGameState> {
  return {
    phase: 'lobby',
    usedLocationIds: [],
    currentRound: null,
    activeVote: null,
    lastVoteOutcome: null,
    roundResult: null,
  }
}

export function callSpyfallVote(gs: SpyfallGameState, callerPlayerId: string): Partial<SpyfallGameState> {
  if (!gs.currentRound || gs.activeVote || gs.roundResult) return {}
  return {
    activeVote: { callerPlayerId, deadline: Date.now() + VOTE_WINDOW_MS, votes: {} },
    lastVoteOutcome: null,
  }
}

function requiredMajority(gs: SpyfallGameState): number {
  return Math.floor(gs.seatOrder.length / 2) + 1
}

// Tallies votes cast so far; returns the suspect with a strict majority, if any.
function tallyMajority(gs: SpyfallGameState, votes: Record<string, string>): string | null {
  const counts: Record<string, number> = {}
  for (const suspectId of Object.values(votes)) {
    counts[suspectId] = (counts[suspectId] ?? 0) + 1
  }
  const needed = requiredMajority(gs)
  for (const [suspectId, count] of Object.entries(counts)) {
    if (count >= needed) return suspectId
  }
  return null
}

// A vote for a suspect resolves the instant a majority is reached — no need to wait for
// everyone to weigh in. If the accused is the Spy, the round ends; if not, the vote just
// clears (no penalty) and discussion continues, with a transient banner shown client-side.
export function castSpyfallVote(gs: SpyfallGameState, voterPlayerId: string, suspectId: string): Partial<SpyfallGameState> {
  if (!gs.activeVote || !gs.currentRound) return {}
  const votes = { ...gs.activeVote.votes, [voterPlayerId]: suspectId }
  const majoritySuspect = tallyMajority(gs, votes)

  if (!majoritySuspect) {
    return { activeVote: { ...gs.activeVote, votes } }
  }

  const wasSpy = majoritySuspect === gs.currentRound.spyId
  if (wasSpy) {
    return {
      activeVote: null,
      lastVoteOutcome: { accusedId: majoritySuspect, wasSpy: true },
      roundResult: { kind: 'spyCaught', spyId: gs.currentRound.spyId, location: gs.currentRound.location },
    }
  }
  return {
    activeVote: null,
    lastVoteOutcome: { accusedId: majoritySuspect, wasSpy: false },
  }
}

// Deadline passed with no majority reached — nothing happens, round continues.
export function resolveSpyfallVoteTimeout(gs: SpyfallGameState): Partial<SpyfallGameState> {
  if (!gs.activeVote) return {}
  return {
    activeVote: null,
    lastVoteOutcome: { accusedId: null, wasSpy: false },
  }
}

// The Spy's own private action — may be attempted at any time, independent of any vote.
export function guessSpyfallLocation(gs: SpyfallGameState, guessText: string): Partial<SpyfallGameState> {
  if (!gs.currentRound || gs.roundResult) return {}
  const correct = guessText.trim().toLowerCase() === gs.currentRound.location.trim().toLowerCase()
  if (correct) {
    return { roundResult: { kind: 'spyGuessedRight', spyId: gs.currentRound.spyId, location: gs.currentRound.location } }
  }
  return { roundResult: { kind: 'spyGuessedWrong', spyId: gs.currentRound.spyId, location: gs.currentRound.location, guess: guessText } }
}

// Discussion timer ran out with no other resolution — the Spy survives and wins the round.
export function resolveSpyfallRoundTimeout(gs: SpyfallGameState): Partial<SpyfallGameState> {
  if (!gs.currentRound || gs.roundResult) return {}
  return { roundResult: { kind: 'timeExpired', spyId: gs.currentRound.spyId, location: gs.currentRound.location } }
}
