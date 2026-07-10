export const FA_PLAYER_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
]

export interface FAPlayer {
  id: string
  name: string
  color: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  points?: number
}

export interface FAStroke {
  playerId: string
  color: string
  path: string       // SVG path data "M x y L x y ..."
  stepIndex: number  // which draw step
}

export type FAPhase = 'lobby' | 'wordReveal' | 'drawing' | 'reveal' | 'voting' | 'ended'

export interface FAGameState {
  gameType: 'fakeArtist'
  roomCode: string
  phase: FAPhase
  players: Record<string, FAPlayer>
  seatOrder: string[]
  hostId: string
  category: string
  word: string           // empty for the fake artist's view
  fakeArtistId: string
  drawOrder: string[]       // player IDs in drawing sequence (one full round)
  drawTotalSteps?: number   // total draw steps across all rounds (drawOrder.length × numRounds)
  drawStep: number         // current step index
  drawTimerEndsAt: number | null
  strokes: Record<string, FAStroke>  // key = stepIndex string
  fakeArtistGuess: string | null
  guessTimerEndsAt: number | null
  votes: Record<string, string>  // voterId → suspectId
  voteTimerEndsAt: number | null
  winner: 'artists' | 'fakeArtist' | null
  winReason: string | null
  createdAt?: number
}
