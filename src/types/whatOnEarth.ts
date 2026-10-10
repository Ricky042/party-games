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

// One side's roster + board state in Teams mode. Membership is fixed for the whole game; only
// the Alien slot rotates through memberIds each time this team takes a turn. Teams alternate
// turns (never simultaneous) racing around a 16-space Orbit Tracker (4 quadrants of 4 spaces).
export interface WOETeam {
  memberIds: string[]        // rotation order within the team (min 2: 1 Alien + 1+ Humans)
  alienIndex: number         // index into memberIds currently acting as Alien
  position: number           // spaces past the Start space; >= WOE_TRACK_LENGTH = orbit complete
  skipsUsedThisTurn: number  // resets to 0 whenever this team's turn begins
}

export const WOE_TRACK_LENGTH = 16       // 4 quadrants x 4 spaces, per the physical Orbit Tracker
export const WOE_SKIPS_BY_QUADRANT: Record<number, number> = { 1: 4, 2: 3, 3: 2, 4: 1 }
export const WOE_TEAM_LABELS: Record<WOETeamId, string> = { A: 'Green', B: 'Blue' }
export const WOE_TEAM_COLORS: Record<WOETeamId, string> = { A: '#7ee0a8', B: '#4a90d9' }

// A same-space landing (Quadrant 2+) triggers an Abduction: both teams' current Aliens race the
// same concept, untimed, until one side reaches requiredGuesses. Winner moves +1; the ABDUCTED
// team (not necessarily the winner) always takes the next ordinary turn once it resolves.
export interface WOEAbduction {
  initiatorTeamId: WOETeamId    // the team whose move landed them on the other team's space
  requiredGuesses: number       // 1 in Quadrant 2/3, 2 in Quadrant 4 or a game-ending tiebreaker
  guessCounts: Record<WOETeamId, number>
  isTiebreaker: boolean         // true only for the game-ending tiebreaker variant
}

// A trailing team may declare a sabotage Invasion against the current leader's turn once
// eligible (Quadrant gap rules — see canInvade()). The invader races the leader's own Alien for
// each concept; if the invader guesses first, nobody scores but the leader's point is denied.
export interface WOEInvasion {
  invadingTeamId: WOETeamId
  invaderPlayerId: string
}

// Recap of the team whose ordinary turn just finished — shown briefly (client-side, timed off
// turnTimerEndsAt) before the next team's role-reveal card and action phase.
export interface WOETurnRecap {
  teamId: WOETeamId
  fromPosition: number
  toPosition: number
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

  /** Lobby setting: someone with the code can join a game in progress as a new player (joinWOELate). */
  allowLateJoin?: boolean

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
  firstTeamId: WOETeamId | null       // whichever team took the game's very first turn
  currentTeamId: WOETeamId | null     // whose ordinary turn it currently is
  unlimitedSkips: boolean             // lobby toggle — recommended for a first game
  finalRoundTriggered: boolean        // true once firstTeamId completes an orbit; awaiting the
                                       // other team's one remaining turn before ending
  activeAbduction: WOEAbduction | null
  activeInvasion: WOEInvasion | null  // cleared whenever the invaded turn ends
  turnStartPositions: Record<WOETeamId, number>  // each team's position at the start of their current/most recent turn
  turnRecap: WOETurnRecap | null                 // set when an ordinary turn ends; displayed briefly, then reveal, then action

  winnerIds: string[]
  winReason: string | null
}
