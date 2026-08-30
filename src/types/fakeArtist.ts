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
  // Every player MUST type something during the reveal phase (the real Fake Artist a real
  // guess via submitFAGuess, everyone else a decoy via submitFADecoy) — since players are
  // physically in the same room, someone visibly NOT typing while everyone else is would out
  // the Fake Artist. The phase only ever advances once every seated player has submitted (or
  // the timer runs out) — never the instant any one person, including the real Fake Artist,
  // submits — so the group's screens always change together, with no timing tell either.
  guessSubmitted?: Record<string, boolean>  // playerId → has submitted (real guess or decoy)
  winner: 'artists' | 'fakeArtist' | null
  winReason: string | null
  createdAt?: number
}
