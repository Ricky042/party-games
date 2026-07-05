import {
  SpyfallGameState, SpyfallPlayer, SpyfallLocation, SPYFALL_COLORS,
} from '../types/spyfall'
import { SPYFALL_PRESET_LOCATIONS } from '../data/spyfallLocations'

export const MIN_PLAYERS = 3
export const MIN_LOCATIONS = 6            // custom mode: min pool size before Next is enabled
export const MAX_LOCATIONS = 30           // custom mode: contribution screen stops accepting more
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
    locationMode: 'custom',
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

// Case/whitespace-insensitive de-dupe — casual party input, not a strict data model. Stops
// accepting new entries once the pool hits MAX_LOCATIONS (the shared contribution screen shows
// this as "pool full" rather than silently dropping the submission).
export function addLocation(gs: SpyfallGameState, text: string, addedBy: string): Partial<SpyfallGameState> {
  const clean = text.trim()
  if (!clean || gs.locations.length >= MAX_LOCATIONS) return {}
  const exists = gs.locations.some(l => l.text.toLowerCase() === clean.toLowerCase())
  if (exists) return {}
  const loc: SpyfallLocation = { id: randomLocationId(), text: clean, addedBy }
  return { locations: [...gs.locations, loc] }
}

export function removeLocation(gs: SpyfallGameState, locationId: string): Partial<SpyfallGameState> {
  return { locations: gs.locations.filter(l => l.id !== locationId) }
}

// Lobby gate: enough players seated to bother starting at all (locations aren't checked here —
// preset mode doesn't need any, and custom mode's pool is built on the next screen).
export function canBeginSpyfallSetup(gs: SpyfallGameState): boolean {
  return gs.seatOrder.length >= MIN_PLAYERS
}

// Shared Locations screen gate: enough of a pool built to bother playing with it.
export function canProceedFromSpyfallLocations(gs: SpyfallGameState): boolean {
  return gs.locations.length >= MIN_LOCATIONS
}

// The Lobby's "Start Game" action. Preset mode seeds the built-in location bank and jumps
// straight into the first round — no contribution step needed. Custom mode instead moves
// everyone to the shared SpyfallLocationsScreen (phase: 'locations'); the actual round only
// starts once the host taps "Next" there (see startSpyfallRound below).
export function beginSpyfallSetup(gs: SpyfallGameState): Partial<SpyfallGameState> {
  if (gs.locationMode === 'preset') {
    const presetLocations: SpyfallLocation[] = SPYFALL_PRESET_LOCATIONS.map(loc => ({
      id: randomLocationId(), text: loc.name, addedBy: gs.hostId, roles: loc.roles,
    }))
    const gsWithPreset: SpyfallGameState = { ...gs, locations: presetLocations, usedLocationIds: [] }
    return { locations: presetLocations, usedLocationIds: [], ...startRoundCommon(gsWithPreset) }
  }
  return { phase: 'locations' }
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

// Preset locations carry a curated role list — every non-Spy gets one dealt automatically the
// instant the round starts (shuffled, cycling back through the list if there are more non-Spies
// than roles). Custom locations have no curated roles to draw from, so roleAssignments starts
// empty and each non-Spy player fills in their own by typing one in (see setSpyfallRole below).
function assignRoles(gs: SpyfallGameState, location: SpyfallLocation, spyId: string): Record<string, string> {
  if (!location.roles || location.roles.length === 0) return {}
  const nonSpies = gs.seatOrder.filter(id => id !== spyId)
  const shuffledRoles = shuffle(location.roles)
  const assignments: Record<string, string> = {}
  nonSpies.forEach((playerId, i) => {
    assignments[playerId] = shuffledRoles[i % shuffledRoles.length]
  })
  return assignments
}

function nonSpyCount(gs: SpyfallGameState): number {
  return gs.seatOrder.length - 1
}

// The discussion clock only starts once every non-Spy has a role — instant for preset locations
// (roles are auto-assigned below), but potentially not yet true for a custom location where
// players are still typing theirs in.
function timerEndsAtIfReady(gs: SpyfallGameState, roleAssignments: Record<string, string>): number | null {
  return Object.keys(roleAssignments).length >= nonSpyCount(gs) ? Date.now() + gs.discussionSeconds * 1000 : null
}

function startRoundCommon(gs: SpyfallGameState): Partial<SpyfallGameState> {
  const { location, usedLocationIds } = drawLocation(gs)
  const spyId = gs.seatOrder[Math.floor(Math.random() * gs.seatOrder.length)]
  const roleAssignments = assignRoles(gs, location, spyId)
  return {
    phase: 'playing',
    usedLocationIds,
    currentRound: {
      spyId,
      locationId: location.id,
      location: location.text,
      timerEndsAt: timerEndsAtIfReady(gs, roleAssignments),
      roleAssignments,
      bannedRoles: [],
    },
    activeVote: null,
    lastVoteOutcome: null,
    roundResult: null,
  }
}

// A non-Spy player at a custom (roleless) location types in their own role once the round
// starts. If it matches another non-Spy's already-claimed role (case-insensitive), BOTH players
// lose the assignment and that role text is banned for the rest of the round — neither of them
// (nor anyone else) can claim it again; both just see the input reappear and have to try again.
// No-op for the Spy (they never get a role), an already-banned role, or once the round has ended.
export function setSpyfallRole(gs: SpyfallGameState, playerId: string, roleText: string): Partial<SpyfallGameState> {
  const clean = roleText.trim()
  const round = gs.currentRound
  if (!clean || !round || gs.roundResult || playerId === round.spyId) return {}
  const lower = clean.toLowerCase()
  if (round.bannedRoles.includes(lower)) return {}

  const duplicateHolderId = Object.entries(round.roleAssignments)
    .find(([pid, role]) => pid !== playerId && role.toLowerCase() === lower)?.[0]

  const roleAssignments = { ...round.roleAssignments }
  let bannedRoles = round.bannedRoles
  if (duplicateHolderId) {
    delete roleAssignments[duplicateHolderId]
    delete roleAssignments[playerId]
    bannedRoles = [...bannedRoles, lower]
  } else {
    roleAssignments[playerId] = clean
  }

  return {
    currentRound: {
      ...round,
      roleAssignments,
      bannedRoles,
      timerEndsAt: round.timerEndsAt ?? timerEndsAtIfReady(gs, roleAssignments),
    },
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
