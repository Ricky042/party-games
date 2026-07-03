export const WOE_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
]

export type WOEPhase = 'lobby' | 'playing' | 'ended'
export type WOEMode = 'ffa' | 'teams'
export type WOETeamId = 'A' | 'B'

export interface WOEPlayer {
  id: string
  name: string
  color: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  score: number             // spaces moved on the Orbit Tracker
  alienTurnsPlayed: number  // tracked so the final round can give everyone equal turns
}

export interface WOEEarthCard {
  conceptA: string
  conceptB: string
}

// One side's roster + score in Teams mode. Membership is fixed for the whole game; only the
// Alien slot rotates through memberIds as turns pass. Both teams race the SAME shared concept
// (gs.currentConcept) each round — there's no per-team secret, just whichever Alien guesses
// first.
export interface WOETeam {
  memberIds: string[]               // rotation order within the team (min 2: 1 Alien + 1+ Humans)
  alienIndex: number                // index into memberIds currently acting as Alien
  score: number
  winsThisTurn: number              // races this team has won so far this turn; every 3rd nets a boost
}

export interface WOEGameState {
  gameType: 'whatOnEarth'
  roomCode: string
  phase: WOEPhase
  players: Record<string, WOEPlayer>
  seatOrder: string[]
  hostId: string
  createdAt: number

  mode: WOEMode

  targetScore: number   // first to reach this wins (ffa: triggers final round; teams: wins immediately)

  // Deck of shuffled concept indices not yet drawn this game — reshuffled whenever exhausted.
  // Shared by both teams in Teams mode so they never describe the same concept simultaneously.
  deck: number[]

  turnTimerEndsAt: number | null
  turnDurationSeconds: number        // default 150 (2.5 minutes)
  turnResolved: boolean

  // Current concept: in ffa mode, only the current Aliens' concept; in teams mode, the single
  // shared concept BOTH teams are simultaneously racing to guess.
  currentConcept: WOEEarthCard | null
  currentConceptSide: 'A' | 'B'

  // ── Free-for-all mode ────────────────────────────────────────────────────
  startOffset: number                // random seat offset chosen at game start, so turn 0 isn't always seat 0/1
  turnIndex: number                  // global turn counter; aliens = seatOrder[(startOffset+i)%n] & [(startOffset+i+1)%n]
  alienIds: string[] | null          // exactly 2 during normal rotation; 2+ during a tiebreaker
  alienGuessCounts: Record<string, number>  // this turn only, keyed by alien playerId

  // Set the turn a player first reaches targetScore — the current sliding-window round (a full
  // lap of all seats) is played out to completion before the game actually ends, so every
  // player gets equal Alien turns.
  triggeredAtTurnIndex: number | null

  // Tiebreaker (kicks in once the triggered round finishes with 2+ players tied for the lead)
  isTiebreaker: boolean
  tiebreakerIds: string[]

  // ── Teams mode ───────────────────────────────────────────────────────────
  teams: Record<WOETeamId, WOETeam> | null

  winnerIds: string[]
  winReason: string | null
}
