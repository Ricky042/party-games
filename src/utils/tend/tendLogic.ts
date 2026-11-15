// Tend: the room. Builders and the moves the screens make on a room (docs/adding-a-game.md). Each phone writes only its
// own players/<id>/* paths; the shared `table` is written by the host (setup, advancing rounds, season scoring).
// Pure: state in, next state (or null when the move isn't allowed) out. tendPatch sends only what changed.
import type { TendPlayer, TendSheet, TendState } from '../../types/tend'
import { discardNeighbor, drawNeighborPair, newTendGame, nextRound, normalizeTendGame, scoreSeasonFor, validTaskChoice, TEND_ROUNDS } from './tendRound'
import { withScratchSeed } from './tendScratch'
import { newSheet, normalizeSheet } from './tendSheet'

export const TEND_MIN_PLAYERS = 1
export const TEND_MAX_PLAYERS = 6
type Rng = () => number

export function buildTendPlayer(id: string, name: string, isHost: boolean, seatIndex: number): TendPlayer {
  return { id, name, isHost, connected: true, seatIndex, sheet: newSheet(), picks: [], doneRound: 0, seasonPoints: [0, 0, 0], hand: [] }
}

export function buildInitialTendState(roomCode: string, hostId: string, hostName: string): TendState {
  return {
    gameType: 'tend', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildTendPlayer(hostId, hostName, true, 0) },
    seatOrder: [hostId],
    settings: { advanced: false },
  }
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

/** The room as Firebase returns it (empty lists and objects dropped) -> the state the screens read. */
export function normalizeTend(raw: unknown): TendState {
  const g = (raw ?? {}) as Partial<TendState>
  const players: Record<string, TendPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    const sp = arr<number>(p.seasonPoints).map((n) => num(n))
    players[id] = {
      id, name: p.name, isHost: !!p.isHost, connected: p.connected !== false, seatIndex: num(p.seatIndex),
      sheet: normalizeSheet(p.sheet), picks: arr<string>(p.picks), doneRound: num(p.doneRound),
      seasonPoints: [sp[0] ?? 0, sp[1] ?? 0, sp[2] ?? 0], hand: arr<string>(p.hand),
    }
  }
  return {
    gameType: 'tend', roomCode: g.roomCode ?? '', phase: g.phase === 'playing' || g.phase === 'ended' ? g.phase : 'lobby',
    hostId: g.hostId ?? '', createdAt: num(g.createdAt),
    players, seatOrder: arr<string>(g.seatOrder).filter((id) => players[id]),
    settings: { advanced: g.settings?.advanced === true },
    ...(g.table ? { table: normalizeTendGame(g.table) } : {}),
  }
}

export function setTendAdvanced(st: TendState, advanced: boolean): TendState | null {
  return st.phase === 'lobby' ? { ...clone(st), settings: { advanced } } : null
}

/** Host deals the game: the table, a scratch-off card and four neighbor cards (two kept, two discarded) per player. */
export function startTend(st: TendState, rand: Rng = Math.random): TendState | null {
  const seats = st.seatOrder.filter((id) => st.players[id])
  if (st.phase !== 'lobby' || seats.length < TEND_MIN_PLAYERS || seats.length > TEND_MAX_PLAYERS) return null
  let table = newTendGame(rand, st.settings.advanced)
  const next = clone(st)
  for (const id of seats) {
    const first = drawNeighborPair(table, rand)
    const second = drawNeighborPair(first.game, rand)
    table = second.game
    const four = [...first.pair, ...second.pair]
    // One card beside each track, the other two discarded. (Picking which is the player's call, later: for now the
    // first of each pair.)
    const keep = [four[0], four[2]].filter((c): c is string => !!c)
    table = discardNeighbor(table, [four[1], four[3]].filter((c): c is string => !!c))
    next.players[id] = {
      ...next.players[id],
      sheet: withScratchSeed(newSheet(), Math.floor(rand() * 2 ** 31) + 1),
      picks: [], doneRound: 0, seasonPoints: [0, 0, 0], hand: keep,
    }
  }
  return { ...next, phase: 'playing', table }
}

/** A player chooses this round's two task cards. */
export function chooseTasks(st: TendState, pid: string, picks: string[]): TendState | null {
  const p = st.players[pid]
  if (st.phase !== 'playing' || !st.table || !p || p.doneRound >= st.table.round || !validTaskChoice(st.table, picks)) return null
  const next = clone(st)
  next.players[pid].picks = picks
  return next
}

/** A player's sheet after a move (every sheet change goes through the engine functions, then lands here). */
export function setSheet(st: TendState, pid: string, sheet: TendSheet): TendState | null {
  if (st.phase !== 'playing' || !st.players[pid]) return null
  const next = clone(st)
  next.players[pid].sheet = sheet
  return next
}

/** A player finishes the task phase for the round (flips the guide card). */
export function finishRound(st: TendState, pid: string): TendState | null {
  const p = st.players[pid]
  if (st.phase !== 'playing' || !st.table || !p || p.doneRound >= st.table.round) return null
  const next = clone(st)
  next.players[pid].doneRound = st.table.round
  return next
}

export const everyoneDone = (st: TendState) =>
  !!st.table && st.seatOrder.every((id) => (st.players[id]?.doneRound ?? 0) >= st.table!.round)

/** Host: everyone is done, so begin the next round; take season points when one is due, and end after round 12. */
export function advanceRound(st: TendState, rand: Rng = Math.random): TendState | null {
  if (st.phase !== 'playing' || !st.table || !everyoneDone(st)) return null
  const next = clone(st)
  const table = nextRound(st.table, rand)
  // Season points come from each sheet as it stands when the new round begins (or the game ends).
  if (table.scoreSeason) {
    const season = table.scoreSeason
    for (const id of next.seatOrder) next.players[id].seasonPoints[season - 1] = scoreSeasonFor(table, season, next.players[id].sheet)
  }
  for (const id of next.seatOrder) next.players[id].picks = []
  next.table = { ...table, scoreSeason: 0 }
  if (table.round > TEND_ROUNDS) next.phase = 'ended'
  return next
}

/** Back to the lobby with the same people. */
export function resetTend(st: TendState): TendState {
  const players: Record<string, TendPlayer> = {}
  for (const id of st.seatOrder) {
    const p = st.players[id]
    players[id] = { ...buildTendPlayer(id, p.name, p.isHost, p.seatIndex), connected: p.connected }
  }
  return { gameType: 'tend', roomCode: st.roomCode, phase: 'lobby', hostId: st.hostId, createdAt: st.createdAt, players, seatOrder: st.seatOrder, settings: { ...st.settings } }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const PLAYER_FIELDS: Array<keyof TendPlayer> = ['name', 'isHost', 'seatIndex', 'sheet', 'picks', 'doneRound', 'seasonPoints', 'hand']

/** What to send to Firebase for a move: only changed fields, `connected` left to presence, gone keys as null. */
export function tendPatch(prev: TendState, next: TendState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof TendState>
  for (const k of keys) {
    if (k === 'players') continue
    if (!same(prev[k], next[k])) patch[k] = next[k] === undefined ? null : clone(next[k])
  }
  for (const id of new Set([...Object.keys(prev.players), ...Object.keys(next.players)])) {
    const a = prev.players[id], b = next.players[id]
    if (!b) { patch[`players/${id}`] = null; continue }
    if (!a) { patch[`players/${id}`] = clone(b); continue }
    for (const f of PLAYER_FIELDS) if (!same(a[f], b[f])) patch[`players/${id}/${f}`] = clone(b[f])
  }
  return patch
}
