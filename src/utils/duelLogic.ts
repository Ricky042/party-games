// 7 Wonders Duel: the rules engine (design_handoff_party_games/final_A/sevenwonders/HANDOFF_SEVENWONDERS.md §9).
// Step 2 has only what a room needs before the game exists: a seat, the lobby state, and putting a stored room
// back into shape (Firebase drops empty arrays and objects). The rules arrive in step 3.

import type { DuelPlayer, DuelState } from '../types/duel'

/** Exactly two: 7 Wonders Duel is a game for two. */
export const DUEL_PLAYERS = 2

export function buildDuelPlayer(id: string, name: string, isHost: boolean): DuelPlayer {
  return { id, name, isHost, connected: true, coins: 0, city: [], wonders: [], progress: [] }
}

export function buildInitialDuelState(roomCode: string, hostId: string, hostName: string): DuelState {
  return {
    gameType: 'duel', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildDuelPlayer(hostId, hostName, true) },
    expansions: { pantheon: false, agora: false },
    draftStarts: 'random',
    age: 1,
    // a lobby has one or two seats; the tuple type describes a game in play
    seatOrder: [hostId] as unknown as [string, string],
    turn: hostId,
    structure: [], discard: [],
    pawn: 0, militaryTokens: [], progressOnBoard: [],
  }
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])

/** Firebase drops empty arrays and empty objects: put every list back. */
export function normalizeDuel(raw: unknown): DuelState {
  const g = raw as DuelState
  const players: Record<string, DuelPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    players[id] = {
      ...p, id, connected: p.connected !== false, coins: p.coins ?? 0,
      city: arr(p.city), wonders: arr(p.wonders), progress: arr(p.progress),
    }
  }
  return {
    ...g,
    players,
    expansions: { pantheon: !!g.expansions?.pantheon, agora: !!g.expansions?.agora },
    draftStarts: g.draftStarts ?? 'random',
    age: g.age ?? 1,
    seatOrder: arr<string>(g.seatOrder).filter(id => players[id]) as unknown as [string, string],
    structure: arr(g.structure).map(s => ({ ...(s as DuelState['structure'][number]), coveredBy: arr<number>((s as DuelState['structure'][number]).coveredBy) })),
    discard: arr(g.discard),
    pawn: g.pawn ?? 0,
    militaryTokens: arr(g.militaryTokens),
    progressOnBoard: arr(g.progressOnBoard),
    ...(g.draft ? { draft: { ...g.draft, offer: arr<string>(g.draft.offer) } } : {}),
    ...(g.pending ? { pending: { ...g.pending, options: arr<string>(g.pending.options) } } : {}),
  }
}
