export const SPYFALL_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
]

export type SpyfallPhase = 'lobby' | 'playing'

export interface SpyfallPlayer {
  id: string
  name: string
  color: string
  isHost: boolean
  connected: boolean
  seatIndex: number
}

// A location is entirely player-authored (no bundled word bank) — the whole point of this
// game is that the group builds its own pool at the table before playing.
export interface SpyfallLocation {
  id: string
  text: string
  addedBy: string   // playerId, for the "added by" credit + delete permission
}

export interface SpyfallRound {
  spyId: string
  locationId: string
  location: string          // denormalized text, so the reveal doesn't need a locations lookup
  timerEndsAt: number
}

// An in-progress accusation vote. Any player may call one at any time during a round; it
// resolves the moment a strict majority of all seated players agree on one suspect, or when
// the deadline passes with no majority (nothing happens either way — round just continues).
export interface SpyfallVote {
  callerPlayerId: string
  deadline: number
  votes: Record<string, string>   // voterPlayerId -> suspectPlayerId
}

// Shown transiently after a vote resolves without ending the round (wrong accusation, or no
// majority reached before the deadline) — cleared the moment another vote is called.
export interface SpyfallVoteOutcome {
  accusedId: string | null   // null if no majority was reached at all
  wasSpy: boolean
}

export type SpyfallRoundResult =
  | { kind: 'spyCaught'; spyId: string; location: string }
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

  locations: SpyfallLocation[]
  usedLocationIds: string[]   // drawn already this session; reshuffled back in once exhausted

  discussionSeconds: number   // host-configurable round length, default 480 (8 min)

  currentRound: SpyfallRound | null
  activeVote: SpyfallVote | null
  lastVoteOutcome: SpyfallVoteOutcome | null
  roundResult: SpyfallRoundResult | null
}
