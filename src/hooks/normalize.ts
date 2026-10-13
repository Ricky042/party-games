// Firebase drops empty lists and objects, so each game's room is rebuilt into the shape its screens expect.
// (Harmonies and 7 Wonders Duel keep theirs beside their rules: normalizeHarmonies, normalizeDuel.)
import type { GameEvent, GameState, NightEntry, NightInfoPayload, NightLogEntry, Nomination, RoleId } from '../types/game'
import type { FAGameState } from '../types/fakeArtist'
import type { SkullGameState, SkullPlayer } from '../types/skull'
import type { WOEGameState } from '../types/whatOnEarth'
import type { SpyfallGameState } from '../types/spyfall'
import type { TRBGameState } from '../types/twoRooms'

// Firebase omits empty objects/arrays; ensure we always have sensible defaults
export function normalize(data: unknown): GameState {
  const gs = data as GameState
  return {
    ...gs,
    players:            gs.players           ?? {},
    seatOrder:          Array.isArray(gs.seatOrder)          ? gs.seatOrder          : Object.values(gs.seatOrder          ?? {}),
    nightActors:        Array.isArray(gs.nightActors)        ? gs.nightActors        : Object.values(gs.nightActors        ?? {}),
    nightInfoMap:       normalizeNightInfo(gs.nightInfoMap),
    nightChoices:       gs.nightChoices      ?? {},
    nightTimerEndsAt:   gs.nightTimerEndsAt  ?? null,
    nightResolved:      gs.nightResolved     ?? false,
    dawnTimerEndsAt:    gs.dawnTimerEndsAt   ?? null,
    nominations:        normalizeNominations(gs.nominations),
    nightLog:           normalizeNightLog(gs.nightLog),
    killedLastNightIds: Array.isArray(gs.killedLastNightIds) ? gs.killedLastNightIds : Object.values(gs.killedLastNightIds ?? {}),
    eventLog:           toArray<GameEvent>(gs.eventLog).map(ev =>
                          ev.t === 'nightDeaths' ? { ...ev, deaths: toArray<string>(ev.deaths) }
                          : ev.t === 'nomination' ? { ...ev, votes: toArray<string>(ev.votes) } : ev),
    soothsayerGuessedIds: toArray<string>(gs.soothsayerGuessedIds),
    nightTruth:         Object.fromEntries(Object.entries(gs.nightTruth ?? {}).map(([k, v]) =>
                          [k, { poisoned: toArray<string>(v?.poisoned), drunk: toArray<string>(v?.drunk) }])),
    demonBluffs:        Array.isArray(gs.demonBluffs)        ? gs.demonBluffs        : Object.values(gs.demonBluffs        ?? {}),
  }
}

// Firebase silently drops empty arrays inside objects; this restores them
export function toArray<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[]
  if (v && typeof v === 'object') return Object.values(v) as T[]
  return []
}

export function normalizeNightInfo(raw: unknown): Record<string, NightInfoPayload> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, NightInfoPayload> = {}
  for (const [id, payload] of Object.entries(raw as Record<string, NightInfoPayload>)) {
    const p = payload
    if (!p) continue
    if (p.kind === 'evilReveal') {
      result[id] = {
        ...p,
        minionEntries: toArray(p.minionEntries),
        bluffs: toArray(p.bluffs),
      }
    } else if (p.kind === 'grimoire') {
      result[id] = {
        ...p,
        entries: toArray(p.entries),
      }
    } else {
      result[id] = p
    }
  }
  return result
}

export function normalizeNightLog(raw: unknown): Record<string, NightLogEntry[]> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, NightLogEntry[]> = {}
  for (const [id, entries] of Object.entries(raw as Record<string, unknown>)) {
    const list = Array.isArray(entries) ? entries as NightLogEntry[] : Object.values(entries ?? {}) as NightLogEntry[]
    result[id] = list.map(entry => (entry?.e ? { ...entry, e: normalizeNightEntry(entry.e) } : entry))
  }
  return result
}

// Firebase drops empty arrays, so a structured night entry can come back without its lists (a Minion's team
// entry has no bluffs): put them back so the history can always map over them.
export function normalizeNightEntry(e: NightEntry): NightEntry {
  switch (e.k) {
    case 'act': return { ...e, targets: toArray<string>(e.targets) }
    case 'oneOf': return { ...e, ids: toArray<string>(e.ids) }
    case 'yesNo': return { ...e, ids: toArray<string>(e.ids) }
    case 'count': return e.ids ? { ...e, ids: toArray<string>(e.ids) } : e
    case 'team': return { ...e, minionIds: toArray<string>(e.minionIds), bluffs: toArray<RoleId>(e.bluffs), ...(e.minionRoles ? { minionRoles: toArray<RoleId>(e.minionRoles) } : {}) }
    case 'grimoire': return { ...e, rows: toArray(e.rows) }
    case 'roles': return { ...e, roles: toArray<RoleId>(e.roles) }
    default: return e
  }
}

export function normalizeNominations(raw: unknown): Record<string, Nomination> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, Nomination> = {}
  for (const [id, nom] of Object.entries(raw as Record<string, unknown>)) {
    const n = nom as Nomination
    result[id] = {
      ...n,
      votes: Array.isArray(n.votes) ? n.votes : Object.values((n.votes as unknown) ?? {}),
      voteDeadlineAt: n.voteDeadlineAt ?? null,
    }
  }
  return result
}

export function normalizeFAGame(data: unknown): FAGameState {
  const gs = data as FAGameState
  return {
    ...gs,
    players:   gs.players   ?? {},
    strokes:   gs.strokes   ?? {},
    votes:     gs.votes     ?? {},
    seatOrder: Array.isArray(gs.seatOrder)  ? gs.seatOrder  : Object.values(gs.seatOrder  ?? {}),
    drawOrder: Array.isArray(gs.drawOrder)  ? gs.drawOrder  : Object.values(gs.drawOrder  ?? {}),
    fakeArtistGuess: gs.fakeArtistGuess ?? null,
    guessTimerEndsAt: gs.guessTimerEndsAt ?? null,
    voteTimerEndsAt:  gs.voteTimerEndsAt  ?? null,
    drawTimerEndsAt:  gs.drawTimerEndsAt  ?? null,
    winner:    gs.winner    ?? null,
    winReason: gs.winReason ?? null,
  }
}

export function normalizeSkullGame(data: unknown): SkullGameState {
  const gs = data as SkullGameState
  const players: Record<string, SkullPlayer> = {}
  for (const [id, p] of Object.entries(gs.players ?? {})) {
    players[id] = {
      ...p,
      hand:  Array.isArray(p.hand)  ? p.hand  : Object.values(p.hand  ?? {}),
      stack: Array.isArray(p.stack) ? p.stack : Object.values(p.stack ?? {}),
    }
  }
  return {
    ...gs,
    players,
    seatOrder:     Array.isArray(gs.seatOrder) ? gs.seatOrder : Object.values(gs.seatOrder ?? {}),
    flippedCounts: gs.flippedCounts ?? {},
    roundResult:   gs.roundResult   ?? null,
    roundWinnerId: gs.roundWinnerId ?? null,
    skullOwnerId:  gs.skullOwnerId  ?? null,
    winner:        gs.winner        ?? null,
  }
}

export function normalizeWOEGame(data: unknown): WOEGameState {
  const gs = data as WOEGameState
  let teams: WOEGameState['teams'] = null
  if (gs.teams) {
    teams = {} as NonNullable<WOEGameState['teams']>
    for (const [tid, team] of Object.entries(gs.teams)) {
      teams[tid as 'A' | 'B'] = {
        ...team,
        memberIds: Array.isArray(team.memberIds) ? team.memberIds : Object.values(team.memberIds ?? {}),
      }
    }
  }
  return {
    ...gs,
    mode: gs.mode ?? 'ffa',
    players:   gs.players   ?? {},
    seatOrder: Array.isArray(gs.seatOrder) ? gs.seatOrder : Object.values(gs.seatOrder ?? {}),
    deck:      Array.isArray(gs.deck)      ? gs.deck      : Object.values(gs.deck      ?? {}),
    alienIds:  Array.isArray(gs.alienIds)  ? gs.alienIds  : (gs.alienIds ? Object.values(gs.alienIds) : null),
    tiebreakerIds: Array.isArray(gs.tiebreakerIds) ? gs.tiebreakerIds : Object.values(gs.tiebreakerIds ?? {}),
    winnerIds: Array.isArray(gs.winnerIds) ? gs.winnerIds : Object.values(gs.winnerIds ?? {}),
    alienGuessCounts: gs.alienGuessCounts ?? {},
    currentConcept: gs.currentConcept ?? null,
    turnTimerEndsAt: gs.turnTimerEndsAt ?? null,
    triggeredAtTurnIndex: gs.triggeredAtTurnIndex ?? null,
    winReason: gs.winReason ?? null,
    teams,
    firstTeamId: gs.firstTeamId ?? null,
    currentTeamId: gs.currentTeamId ?? null,
    unlimitedSkips: gs.unlimitedSkips ?? false,
    finalRoundTriggered: gs.finalRoundTriggered ?? false,
    activeAbduction: gs.activeAbduction ?? null,
    activeInvasion: gs.activeInvasion ?? null,
    turnStartPositions: gs.turnStartPositions ?? { A: 0, B: 0 },
    turnRecap: gs.turnRecap ?? null,
  }
}

export function normalizeSpyfallGame(data: unknown): SpyfallGameState {
  const gs = data as SpyfallGameState
  return {
    ...gs,
    players:   gs.players   ?? {},
    seatOrder: Array.isArray(gs.seatOrder) ? gs.seatOrder : Object.values(gs.seatOrder ?? {}),
    locationMode: gs.locationMode ?? 'custom',
    locations: Array.isArray(gs.locations) ? gs.locations : Object.values(gs.locations ?? {}),
    usedLocationIds: Array.isArray(gs.usedLocationIds) ? gs.usedLocationIds : Object.values(gs.usedLocationIds ?? {}),
    currentRound: gs.currentRound
      ? {
          ...gs.currentRound,
          timerEndsAt: gs.currentRound.timerEndsAt ?? null,
          roleAssignments: gs.currentRound.roleAssignments ?? {},
          bannedRoles: Array.isArray(gs.currentRound.bannedRoles) ? gs.currentRound.bannedRoles : Object.values(gs.currentRound.bannedRoles ?? {}),
        }
      : null,
    activeVote: gs.activeVote
      ? { ...gs.activeVote, votes: gs.activeVote.votes ?? {} }
      : null,
    lastVoteOutcome: gs.lastVoteOutcome ?? null,
    roundResult: gs.roundResult ?? null,
  }
}

export function normalizeTRBGame(data: unknown): TRBGameState {
  const gs = data as TRBGameState
  return {
    ...gs,
    players:   gs.players   ?? {},
    seatOrder: Array.isArray(gs.seatOrder) ? gs.seatOrder : Object.values(gs.seatOrder ?? {}),
    roundIndex: gs.roundIndex ?? -1,
    roundTimerEndsAt: gs.roundTimerEndsAt ?? null,
  }
}
