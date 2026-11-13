export type SkullPhase = 'lobby' | 'placing' | 'bidding' | 'flipping' | 'roundEnd' | 'ended'
export type CoasterType = 'flower' | 'skull'

export const SKULL_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6', '#f97316',
]

export interface SkullPlayer {
  id: string
  name: string
  color: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  tokens: number
  hand: CoasterType[]    // coasters in hand (not placed)
  stack: CoasterType[]   // coasters placed this round (bottom to top)
  passed: boolean        // passed this bidding round
  eliminated: boolean    // lost all coasters
  /** The coaster lost this round; taken from the pool when the next round starts, so the stack on show never changes at round end. */
  lostCoaster?: CoasterType | null
}

export interface SkullGameState {
  gameType: 'skull'
  roomCode: string
  phase: SkullPhase
  players: Record<string, SkullPlayer>
  seatOrder: string[]
  hostId: string
  createdAt: number

  round: number
  roundStarterId: string   // who goes first this round
  currentTurnId: string    // whose turn it is to act

  // Bidding
  currentBid: number       // 0 = no bid started yet
  highBidderId: string     // player who made the highest bid ('' if none)

  // Flipping
  flippedCounts: Record<string, number>  // playerId → coasters revealed from their stack

  // Round result (populated during roundEnd phase)
  roundResult: 'success' | 'skull' | null
  roundWinnerId: string | null
  skullOwnerId: string | null
  ownSkullPenaltyPending: boolean   // true while high bidder chooses which card to lose

  winner: string | null
}
