export const WOE_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
]

export type WOEPhase = 'lobby' | 'playing' | 'ended'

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

export interface WOEGameState {
  gameType: 'whatOnEarth'
  roomCode: string
  phase: WOEPhase
  players: Record<string, WOEPlayer>
  seatOrder: string[]
  hostId: string
  createdAt: number

  targetScore: number   // first player to reach this triggers the final round (default 20)

  // Deck of shuffled concept indices not yet drawn this game — reshuffled whenever exhausted.
  deck: number[]

  // ── Normal rotation ──────────────────────────────────────────────────────
  startOffset: number                // random seat offset chosen at game start, so turn 0 isn't always seat 0/1
  turnIndex: number                  // global turn counter; aliens = seatOrder[(startOffset+i)%n] & [(startOffset+i+1)%n]
  alienIds: string[] | null          // exactly 2 during normal rotation; 2+ during a tiebreaker
  currentConcept: WOEEarthCard | null
  currentConceptSide: 'A' | 'B'
  turnTimerEndsAt: number | null
  turnDurationSeconds: number        // default 150 (2.5 minutes)
  turnResolved: boolean
  alienGuessCounts: Record<string, number>  // this turn only, keyed by alien playerId

  // Set the turn a player first reaches targetScore — the current sliding-window round (a full
  // lap of all seats) is played out to completion before the game actually ends, so every
  // player gets equal Alien turns.
  triggeredAtTurnIndex: number | null

  // ── Tiebreaker (kicks in once the triggered round finishes with 2+ players tied for the lead) ──
  isTiebreaker: boolean
  tiebreakerIds: string[]

  winnerIds: string[]
  winReason: string | null
}
