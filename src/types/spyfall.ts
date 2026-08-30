export const SPYFALL_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
]

export type SpyfallPhase = 'lobby' | 'locations' | 'playing'
export type SpyfallLocationMode = 'preset' | 'custom'

export interface SpyfallPlayer {
  id: string
  name: string
  color: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  score: number   // cumulative across rounds within a game session; reset to 0 on Start Game
}

// In 'custom' mode, entirely player-authored — the whole point of that mode is that the group
// builds its own pool together on a shared screen before playing. In 'preset' mode, seeded
// from SPYFALL_PRESET_LOCATIONS (data/spyfallLocations.ts) with addedBy set to the host, and
// `roles` carried over from the curated list.
export interface SpyfallLocation {
  id: string
  text: string
  addedBy: string      // playerId — credited in custom mode; the host's id for preset entries
  roles?: string[]     // curated roles (preset only) — undefined for custom-mode locations
}

export interface SpyfallRound {
  spyId: string
  locationId: string
  location: string          // denormalized text, so the reveal doesn't need a locations lookup
  // null while a custom (roleless) location is still waiting on every non-Spy to submit a role
  // — the discussion clock doesn't start until then. Always set immediately for preset locations
  // (roles are auto-assigned instantly, so there's nothing to wait on).
  timerEndsAt: number | null
  // Every non-Spy player's role at this location, keyed by playerId. For a preset location
  // (one with curated `roles`) every non-Spy is auto-assigned one the instant the round starts.
  // For a custom location (no curated roles to draw from) this starts empty and each non-Spy
  // player fills in their own entry by typing a role once the round begins — the Spy never
  // gets one either way, since they don't know the location to invent a role in.
  roleAssignments: Record<string, string>
  // Lowercased role text that's been rejected this round because two players tried to claim it
  // at once — both lose the assignment and neither (nor anyone else) may pick it again this round.
  bannedRoles: string[]
}

// An in-progress accusation vote — pulls every player into a mandatory full-screen VotePage for
// the full VOTE_WINDOW_MS (30s), always; it never resolves early. Any player may call one at any
// time during a round, and everyone can freely change their vote as many times as they like right
// up until the deadline. Only once the deadline passes is the final tally checked: it resolves
// (ending the round either way) if every player OTHER THAN one suspect voted for that same
// suspect (unanimous minus the accused, not majority — see tallyUnanimous/
// resolveSpyfallVoteTimeout in spyfallLogic.ts; a player can never vote for themselves, so the
// accused's own vote is never required) — correctly naming the Spy ends the round in the
// non-Spies' favor, unanimously accusing an innocent player ends it in the Spy's favor. Anything
// short of that (a split vote, or no votes at all) resolves to nothing and discussion resumes.
export interface SpyfallVote {
  callerPlayerId: string
  deadline: number
  votes: Record<string, string>   // voterPlayerId -> suspectPlayerId
}

// Shown transiently after a vote times out without reaching unanimity — cleared the moment
// another vote is called. (A vote that DOES resolve always ends the round via roundResult
// instead, so this is only ever set by a timeout now.)
export interface SpyfallVoteOutcome {
  accusedId: string | null
  wasSpy: boolean
}

export type SpyfallRoundResult =
  | { kind: 'spyCaught'; spyId: string; location: string }
  | { kind: 'spyEscapedVote'; spyId: string; location: string; accusedId: string }
  | { kind: 'spyGuessedRight'; spyId: string; location: string }
  | { kind: 'spyGuessedWrong'; spyId: string; location: string; guess: string }
  | { kind: 'timeExpired'; spyId: string; location: string }

export interface SpyfallGameState {
  gameType: 'spyfall'
  roomCode: string
  phase: SpyfallPhase
  players: Record<string, SpyfallPlayer>
  seatOrder: string[]
  hostId: string
  createdAt: number

  locationMode: SpyfallLocationMode   // host-chosen in the lobby, before Start Game
  locations: SpyfallLocation[]
  usedLocationIds: string[]   // drawn already this session; reshuffled back in once exhausted

  discussionSeconds: number   // host-configurable round length, default 480 (8 min)

  currentRound: SpyfallRound | null
  activeVote: SpyfallVote | null
  lastVoteOutcome: SpyfallVoteOutcome | null
  roundResult: SpyfallRoundResult | null
}
