import {
  SpyfallGameState, SpyfallPlayer, SpyfallLocation, SPYFALL_COLORS,
} from '../types/spyfall'
import { SPYFALL_PRESET_LOCATIONS } from '../data/spyfallLocations'

export const MIN_PLAYERS = 3
export const MIN_LOCATIONS = 6            // custom mode: min pool size before Next is enabled
export const MAX_LOCATIONS = 30           // custom mode: contribution screen stops accepting more
export const DEFAULT_DISCUSSION_SECONDS = 480  // 8 minutes
export const VOTE_WINDOW_MS = 30_000
// Once every player has voted without reaching unanimity, the vote is locked (see
// castSpyfallVote) but the group shouldn't have to sit and stare at a dead vote for whatever's
// left of the full 30s — it shortens to this brief reveal beat instead before bouncing back.
export const LOCKED_VOTE_REVEAL_MS = 5_000

// Scoring, loosely modeled on Spyfall's official rules (adapted to this app's simplified,
// no-penalty-for-a-failed-vote round structure — see design decision in HANDOFF.md):
export const SCORE_NON_SPY_WIN = 1          // every non-Spy when they win (spyCaught / spyGuessedWrong)
export const SCORE_CORRECT_VOTER_BONUS = 1  // extra point for anyone who personally voted for the real Spy
export const SCORE_SPY_GUESS_RIGHT = 4      // Spy actively deduces the location and wins
export const SCORE_SPY_ESCAPES = 2          // Spy wins passively (survives the timer, or an unanimous-but-wrong vote)

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function buildSpyfallPlayer(id: string, name: string, isHost: boolean, seatIndex: number): SpyfallPlayer {
  return { id, name, isHost, seatIndex, connected: true, color: SPYFALL_COLORS[seatIndex % SPYFALL_COLORS.length], score: 0 }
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
// starts once the host taps "Next" there (see startSpyfallRound below). Scores are deliberately
// NOT touched here — they only ever reset when the room itself is destroyed (closeRoom() wipes
// the whole Firebase room, so a brand-new room's players naturally start at score 0 anyway);
// pressing Start Game again after a "Play Again"/"Back to Lobby" trip keeps every score intact.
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

// Unanimous, not majority — but "everyone" means everyone EXCEPT the accused: a player can never
// vote for themselves (see the candidate list in VotePage), so requiring literally all N seated
// players to agree on one of the N players would make unanimity mathematically unreachable.
// Instead, for each potential suspect, this checks whether every OTHER seated player has voted
// for them — the suspect's own vote (whatever/whoever it's for, or if they haven't voted at all)
// never counts for or against it. Returns the first suspect satisfying that, or null if none do yet.
function tallyUnanimous(gs: SpyfallGameState, votes: Record<string, string>): string | null {
  for (const suspectId of gs.seatOrder) {
    const requiredVoterIds = gs.seatOrder.filter(id => id !== suspectId)
    if (requiredVoterIds.length > 0 && requiredVoterIds.every(id => votes[id] === suspectId)) return suspectId
  }
  return null
}

// Awards every non-Spy SCORE_NON_SPY_WIN, plus SCORE_CORRECT_VOTER_BONUS to whichever of them
// personally voted for the real Spy (only meaningful for a correctly-resolved vote).
function awardNonSpyWin(gs: SpyfallGameState, spyId: string, correctVoterIds: string[] = []): Record<string, SpyfallPlayer> {
  const players = { ...gs.players }
  for (const id of gs.seatOrder) {
    if (id === spyId || !players[id]) continue
    const bonus = correctVoterIds.includes(id) ? SCORE_CORRECT_VOTER_BONUS : 0
    players[id] = { ...players[id], score: players[id].score + SCORE_NON_SPY_WIN + bonus }
  }
  return players
}

function awardSpyWin(gs: SpyfallGameState, spyId: string, points: number): Record<string, SpyfallPlayer> {
  const players = { ...gs.players }
  if (players[spyId]) players[spyId] = { ...players[spyId], score: players[spyId].score + points }
  return players
}

// A vote resolves the moment every player OTHER THAN one suspect has voted for that same suspect
// (see tallyUnanimous) — this always ends the round, one way or the other: naming the real Spy
// hands the win (and score) to every other player, while unanimously accusing an innocent hands
// the Spy the win instead (a costly mistake, matching the physical game's spirit). This can
// resolve before every single player has voted (the accused's own vote is never required), so a
// group that all agrees on one suspect doesn't have to wait on that suspect to also vote. Falling
// short of that just keeps collecting votes — see resolveSpyfallVoteTimeout for what happens if
// the clock runs out before that. Votes LOCK once every player has voted once without reaching a
// resolution — if that final tally wasn't unanimous, nobody (not even someone changing their
// mind) can vote again; the group just has to wait out the rest of VOTE_WINDOW_MS with no further
// negotiating.
export function castSpyfallVote(gs: SpyfallGameState, voterPlayerId: string, suspectId: string): Partial<SpyfallGameState> {
  if (!gs.activeVote || !gs.currentRound) return {}
  if (Object.keys(gs.activeVote.votes).length >= gs.seatOrder.length) return {}
  const votes = { ...gs.activeVote.votes, [voterPlayerId]: suspectId }
  const unanimousSuspect = tallyUnanimous(gs, votes)

  if (!unanimousSuspect) {
    // Everyone just voted (this submission completed the set) but it wasn't unanimous — lock in
    // and shorten the remaining wait to a brief reveal beat instead of the rest of VOTE_WINDOW_MS.
    const justLocked = Object.keys(votes).length >= gs.seatOrder.length
    return {
      activeVote: {
        ...gs.activeVote,
        votes,
        deadline: justLocked ? Date.now() + LOCKED_VOTE_REVEAL_MS : gs.activeVote.deadline,
      },
    }
  }

  const wasSpy = unanimousSuspect === gs.currentRound.spyId
  if (wasSpy) {
    const correctVoterIds = Object.entries(votes).filter(([, s]) => s === unanimousSuspect).map(([voterId]) => voterId)
    return {
      activeVote: null,
      lastVoteOutcome: { accusedId: unanimousSuspect, wasSpy: true },
      roundResult: { kind: 'spyCaught', spyId: gs.currentRound.spyId, location: gs.currentRound.location },
      players: awardNonSpyWin(gs, gs.currentRound.spyId, correctVoterIds),
    }
  }
  return {
    activeVote: null,
    lastVoteOutcome: { accusedId: unanimousSuspect, wasSpy: false },
    roundResult: { kind: 'spyEscapedVote', spyId: gs.currentRound.spyId, location: gs.currentRound.location, accusedId: unanimousSuspect },
    players: awardSpyWin(gs, gs.currentRound.spyId, SCORE_SPY_ESCAPES),
  }
}

// Deadline passed without everyone agreeing unanimously — nothing happens, round continues.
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
    return {
      roundResult: { kind: 'spyGuessedRight', spyId: gs.currentRound.spyId, location: gs.currentRound.location },
      players: awardSpyWin(gs, gs.currentRound.spyId, SCORE_SPY_GUESS_RIGHT),
    }
  }
  return {
    roundResult: { kind: 'spyGuessedWrong', spyId: gs.currentRound.spyId, location: gs.currentRound.location, guess: guessText },
    players: awardNonSpyWin(gs, gs.currentRound.spyId),
  }
}

// Discussion timer ran out with no other resolution — the Spy survives and wins the round.
export function resolveSpyfallRoundTimeout(gs: SpyfallGameState): Partial<SpyfallGameState> {
  if (!gs.currentRound || gs.roundResult) return {}
  return {
    roundResult: { kind: 'timeExpired', spyId: gs.currentRound.spyId, location: gs.currentRound.location },
    players: awardSpyWin(gs, gs.currentRound.spyId, SCORE_SPY_ESCAPES),
  }
}
