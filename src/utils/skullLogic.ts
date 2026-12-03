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
  const eligible = new Set(seatOrder.filter(id => {
    const p = players[id]
    return p && !p.eliminated && (!skipPassed || !p.passed)
  }))
  if (eligible.size === 0) return currentId
  // Walk forward from currentId in the full seatOrder to find the next eligible player.
  // Using the full seatOrder means currentId is always found even if it was filtered out.
  const n = seatOrder.length
  const start = seatOrder.indexOf(currentId)
  for (let i = 1; i <= n; i++) {
    const candidate = seatOrder[(start + i) % n]
    if (eligible.has(candidate)) return candidate
  }
  return currentId
}

// Active (non-eliminated) player IDs in seat order
export function activePlayers(seatOrder: string[], players: Record<string, SkullPlayer>): string[] {
  return seatOrder.filter(id => players[id] && !players[id].eliminated)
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
    ownSkullPenaltyPending: false,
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
    ownSkullPenaltyPending: false,
    players: updatedPlayers,
  }
}

// ── Moves ────────────────────────────────────────────────────────────────────
// Each takes the table and who moves, and returns the update the screen writes (Firebase paths and fields), or null
// when the move isn't allowed. The screen and the tutorial both go through these.

export type SkullUpdate = Record<string, unknown>

function flippingUpdate(gs: SkullGameState, bidderId: string, bidAmount: number): SkullUpdate {
  const fc: Record<string, number> = {}
  activePlayers(gs.seatOrder, gs.players).forEach(id => { fc[id] = 0 })
  return { phase: 'flipping', currentBid: bidAmount, highBidderId: bidderId, currentTurnId: bidderId, flippedCounts: fc }
}

const maxBidOf = (gs: SkullGameState) =>
  activePlayers(gs.seatOrder, gs.players).reduce((sum, id) => sum + gs.players[id].stack.length, 0)

/** Put a coaster from your hand face down on your stack; the turn passes on. */
export function placeCoasterUpdate(gs: SkullGameState, pid: string, type: CoasterType): SkullUpdate | null {
  const me = gs.players[pid]
  if (!me || gs.phase !== 'placing' || gs.currentTurnId !== pid || me.eliminated) return null
  const newHand = [...me.hand]
  const idx = newHand.indexOf(type)
  if (idx === -1) return null
  newHand.splice(idx, 1)
  return {
    [`players/${pid}/hand`]: newHand,
    [`players/${pid}/stack`]: [...me.stack, type],
    currentTurnId: nextActivePlayer(gs.seatOrder, gs.players, pid),
  }
}

/** Open the bidding at `amount` (the whole table's coasters goes straight to flipping). */
export function startBidUpdate(gs: SkullGameState, pid: string, amount: number): SkullUpdate | null {
  const me = gs.players[pid]
  if (!me || gs.phase !== 'placing' || gs.currentTurnId !== pid || me.stack.length === 0 || me.eliminated) return null
  const maxBid = maxBidOf(gs)
  if (amount < 1 || amount > maxBid) return null
  if (amount === maxBid) return flippingUpdate(gs, pid, amount)
  return {
    phase: 'bidding',
    currentBid: amount,
    highBidderId: pid,
    currentTurnId: nextActivePlayer(gs.seatOrder, gs.players, pid),
    ...Object.fromEntries(activePlayers(gs.seatOrder, gs.players).map(id => [`players/${id}/passed`, false])),
  }
}

/** Raise the bid above the current one. */
export function raiseBidUpdate(gs: SkullGameState, pid: string, amount: number): SkullUpdate | null {
  const me = gs.players[pid]
  if (!me || gs.phase !== 'bidding' || gs.currentTurnId !== pid || me.passed) return null
  if (amount <= gs.currentBid) return null
  if (amount === maxBidOf(gs)) return flippingUpdate(gs, pid, amount)
  return {
    currentBid: amount,
    highBidderId: pid,
    currentTurnId: nextActivePlayer(gs.seatOrder, gs.players, pid, true),
  }
}

/** Pass; when nobody else is left in the bidding, the high bidder starts flipping. */
export function passBidUpdate(gs: SkullGameState, pid: string): SkullUpdate | null {
  const me = gs.players[pid]
  if (!me || gs.phase !== 'bidding' || gs.currentTurnId !== pid || me.passed) return null
  const active = activePlayers(gs.seatOrder, gs.players)
  const updatedPlayers = { ...gs.players, [pid]: { ...gs.players[pid], passed: true } }
  const stillIn = active.filter(id => !updatedPlayers[id].passed && id !== gs.highBidderId)
  if (stillIn.length === 0) {
    const fc: Record<string, number> = {}
    active.forEach(id => { fc[id] = 0 })
    return { [`players/${pid}/passed`]: true, phase: 'flipping', currentTurnId: gs.highBidderId, flippedCounts: fc }
  }
  return {
    [`players/${pid}/passed`]: true,
    currentTurnId: nextActivePlayer(gs.seatOrder, updatedPlayers, pid, true),
  }
}

/** Remove one card of `type` from a player's pool (hand first, then stack); any card if there's none of that type. */
export function poolRemove(hand: CoasterType[], stack: CoasterType[], type: CoasterType): { newHand: CoasterType[]; newStack: CoasterType[] } {
  const hi = hand.indexOf(type)
  if (hi !== -1) { const h = [...hand]; h.splice(hi, 1); return { newHand: h, newStack: stack } }
  const si = stack.indexOf(type)
  if (si !== -1) { const s = [...stack]; s.splice(si, 1); return { newHand: hand, newStack: s } }
  if (hand.length > 0) { const h = [...hand]; h.splice(0, 1); return { newHand: h, newStack: stack } }
  const s = [...stack]; s.splice(0, 1); return { newHand: hand, newStack: s }
}

/** The flipper turns the top coaster of `targetId`'s stack (their own stack first). `rand` picks the coaster lost to
 *  someone else's skull. */
export function flipCoasterUpdate(gs: SkullGameState, pid: string, targetId: string, rand: () => number = Math.random): SkullUpdate | null {
  const me = gs.players[pid]
  const target = gs.players[targetId]
  if (!me || !target || gs.phase !== 'flipping' || gs.currentTurnId !== pid || gs.highBidderId !== pid) return null
  const myFlipped = gs.flippedCounts[pid] ?? 0
  const flipped = gs.flippedCounts[targetId] ?? 0
  if (targetId !== pid && myFlipped < me.stack.length) return null
  if (flipped >= target.stack.length) return null

  // LIFO: last placed = first flipped (top of stack = highest index)
  const coaster = target.stack[target.stack.length - 1 - flipped]
  const newFlippedCounts = { ...gs.flippedCounts, [targetId]: flipped + 1 }
  const newTotal = totalFlipped(gs.flippedCounts) + 1

  if (coaster === 'skull') {
    if (targetId === pid) {
      return {
        phase: 'roundEnd', flippedCounts: newFlippedCounts,
        roundResult: 'skull', roundWinnerId: null,
        skullOwnerId: pid, ownSkullPenaltyPending: true,
      }
    }
    // Hit someone else's skull: a random coaster from the flipper's whole pool. The loss is recorded, not taken: hand
    // and stack stay as they were until the next round, so the stack on show never says where it came from.
    const pool = [...me.hand, ...me.stack]
    const randomType = pool.length > 0 ? pool[Math.floor(rand() * pool.length)] : 'flower'
    return {
      phase: 'roundEnd', flippedCounts: newFlippedCounts,
      roundResult: 'skull', roundWinnerId: null,
      skullOwnerId: targetId,
      [`players/${pid}/lostCoaster`]: randomType,
      [`players/${pid}/eliminated`]: pool.length <= 1,
    }
  }
  if (newTotal >= gs.currentBid) {
    const newTokens = me.tokens + 1
    return {
      phase: 'roundEnd', flippedCounts: newFlippedCounts,
      roundResult: 'success', roundWinnerId: pid, skullOwnerId: null,
      [`players/${pid}/tokens`]: newTokens,
      ...(newTokens >= 2 ? { winner: pid } : {}),
    }
  }
  return { flippedCounts: newFlippedCounts }
}

/** After flipping your own skull: choose the coaster you lose. */
export function ownSkullPenaltyUpdate(gs: SkullGameState, pid: string, type: CoasterType): SkullUpdate | null {
  const me = gs.players[pid]
  if (!me || gs.phase !== 'roundEnd' || !gs.ownSkullPenaltyPending || gs.highBidderId !== pid) return null
  return {
    [`players/${pid}/lostCoaster`]: type,
    [`players/${pid}/eliminated`]: me.hand.length + me.stack.length <= 1,
    ownSkullPenaltyPending: false,
  }
}

/** The next round: everyone's coasters back in hand (the lost one gone), the challenger starts. Null once someone has won. */
export function nextRoundUpdate(gs: SkullGameState): SkullUpdate | null {
  if (gs.winner || gs.phase !== 'roundEnd') return null
  const active = activePlayers(gs.seatOrder, gs.players)
  const aliveActive = active.filter(id => !gs.players[id].eliminated)
  // everyone is out (the last coasters lost together with the pool's last card): nobody could start another round,
  // so the game ends, on the most wins (the first of them in seat order)
  if (aliveActive.length === 0) {
    const best = gs.seatOrder.filter(id => gs.players[id]).reduce((a, b) => (gs.players[b].tokens > gs.players[a].tokens ? b : a))
    return { winner: best }
  }
  const challenger = gs.highBidderId
  const nextStarterId = (challenger && aliveActive.includes(challenger)) ? challenger : (aliveActive[0] ?? active[0])
  const updates: SkullUpdate = {
    phase: 'placing', round: gs.round + 1,
    roundStarterId: nextStarterId, currentTurnId: nextStarterId,
    currentBid: 0, highBidderId: '',
    flippedCounts: {}, roundResult: null, roundWinnerId: null, skullOwnerId: null,
  }
  for (const id of aliveActive) {
    const p = gs.players[id]
    const all = [...(p.hand ?? []), ...(p.stack ?? [])]
    updates[`players/${id}/hand`] = p.lostCoaster ? poolRemove(all, [], p.lostCoaster).newHand : all
    updates[`players/${id}/stack`] = []
    updates[`players/${id}/passed`] = false
    updates[`players/${id}/lostCoaster`] = null
  }
  return updates
}
