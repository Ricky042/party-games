import { CoasterType, SkullPlayer, SkullGameState, SKULL_COLORS } from '../types/skull'

export function buildSkullPlayer(
  id: string, name: string, isHost: boolean, seatIndex: number,
): SkullPlayer {
  return {
    id, name, isHost, seatIndex, connected: true,
    color: SKULL_COLORS[seatIndex % SKULL_COLORS.length],
    tokens: 0,
    hand: ['flower', 'flower', 'flower', 'skull'] as CoasterType[],
    stack: [],
    passed: false,
    eliminated: false,
  }
}

// Next non-eliminated player clockwise from currentId.
// If skipPassed=true, also skip passed players (used during bidding).
export function nextActivePlayer(
  seatOrder: string[],
  players: Record<string, SkullPlayer>,
  currentId: string,
  skipPassed = false,
): string {
  const active = seatOrder.filter(id => {
    const p = players[id]
    return p && !p.eliminated && (!skipPassed || !p.passed)
  })
  if (active.length === 0) return currentId
  const idx = active.indexOf(currentId)
  return active[(idx + 1) % active.length]
}

// Active (non-eliminated) player IDs in seat order
export function activePlayers(seatOrder: string[], players: Record<string, SkullPlayer>): string[] {
  return seatOrder.filter(id => players[id] && !players[id].eliminated)
}

// Total coasters placed across all stacks
export function totalPlaced(players: Record<string, SkullPlayer>): number {
  return Object.values(players).reduce((sum, p) => sum + p.stack.length, 0)
}

// Total coasters flipped so far in the flipping phase
export function totalFlipped(flippedCounts: Record<string, number>): number {
  return Object.values(flippedCounts).reduce((sum, n) => sum + n, 0)
}

// Build the initial empty game state (pre-start)
export function buildInitialSkullState(
  roomCode: string,
  hostId: string,
  hostName: string,
): SkullGameState {
  const hostPlayer = buildSkullPlayer(hostId, hostName, true, 0)
  return {
    gameType: 'skull',
    roomCode,
    phase: 'lobby',
    players: { [hostId]: hostPlayer },
    seatOrder: [hostId],
    hostId,
    createdAt: Date.now(),
    round: 0,
    roundStarterId: '',
    currentTurnId: '',
    currentBid: 0,
    highBidderId: '',
    flippedCounts: {},
    roundResult: null,
    roundWinnerId: null,
    skullOwnerId: null,
    winner: null,
  }
}

// Build the placing phase state for a new round
export function startRound(state: SkullGameState, starterId: string): Partial<SkullGameState> {
  const updatedPlayers: Record<string, SkullPlayer> = {}
  for (const [id, p] of Object.entries(state.players)) {
    updatedPlayers[id] = { ...p, stack: [], passed: false }
  }
  return {
    phase: 'placing',
    round: state.round + 1,
    roundStarterId: starterId,
    currentTurnId: starterId,
    currentBid: 0,
    highBidderId: '',
    flippedCounts: {},
    roundResult: null,
    roundWinnerId: null,
    skullOwnerId: null,
    players: updatedPlayers,
  }
}
