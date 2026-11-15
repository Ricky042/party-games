// Tend: the room. Builders and the moves the screens make on a room (docs/adding-a-game.md). Each phone writes only its
// own players/<id>/* paths; the shared `table` is written by the host (setup, advancing rounds, season scoring).
// Pure: state in, next state (or null when the move isn't allowed) out. tendPatch sends only what changed.
import type { TendPlayer, TendSheet, TendState, TendWork } from '../../types/tend'
import { FINAL_NEIGHBOR_ROUND, newTendGame, nextRound, normalizeTendGame, scoreSeasonFor, validTaskChoice, TEND_ROUNDS } from './tendRound'
import { withScratchSeed } from './tendScratch'
import { newSheet, normalizeSheet } from './tendSheet'

export const TEND_MIN_PLAYERS = 1
export const TEND_MAX_PLAYERS = 6
type Rng = () => number

export function buildTendPlayer(id: string, name: string, isHost: boolean, seatIndex: number): TendPlayer {
  return { id, name, isHost, connected: true, seatIndex, sheet: newSheet(), picks: [], doneRound: 0, seasonPoints: [0, 0, 0], hand: ['', ''], gifted: ['', ''], taken: ['', ''], offer: [], nbRound: 0, tray: [], work: null, cards: '0000', free: [] }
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
/** Two places (left, right) that Firebase may have turned into a sparse object. */
const pair = (v: unknown): string[] => {
  const o: string[] = []
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (typeof x === 'string') o[Number(k)] = x
  return [o[0] ?? '', o[1] ?? '']
}

/** The room as Firebase returns it (empty lists and objects dropped) -> the state the screens read. */
export function normalizeTend(raw: unknown): TendState {
  const g = (raw ?? {}) as Partial<TendState>
  const players: Record<string, TendPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    const sp = arr<number>(p.seasonPoints).map((n) => num(n))
    players[id] = {
      id, name: p.name, isHost: !!p.isHost, connected: p.connected !== false, seatIndex: num(p.seatIndex),
      sheet: normalizeSheet(p.sheet), picks: arr<string>(p.picks), doneRound: num(p.doneRound),
      seasonPoints: [sp[0] ?? 0, sp[1] ?? 0, sp[2] ?? 0], hand: pair(p.hand),
      gifted: pair(p.gifted), taken: pair(p.taken), offer: arr<string>(p.offer), nbRound: num(p.nbRound), tray: arr<string>(p.tray),
      work: p.work && typeof p.work === 'object' ? { task: String(p.work.task), from: p.work.from === 'c0' || p.work.from === 'c1' ? p.work.from : 'free', left: num(p.work.left), energy: num(p.work.energy), ...(typeof p.work.fish === 'string' && p.work.fish ? { fish: p.work.fish } : {}) } : null,
      cards: typeof p.cards === 'string' && p.cards.length === 4 ? p.cards : '0000', free: arr<string>(p.free),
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
  const table = newTendGame(rand, st.settings.advanced)
  const next = clone(st)
  for (const id of seats) {
    // Neighbor cards are drawn in round 1's neighbor phase (draw 2, keep 1, for each track).
    next.players[id] = {
      ...buildTendPlayer(id, next.players[id].name, next.players[id].isHost, next.players[id].seatIndex),
      connected: next.players[id].connected,
      sheet: withScratchSeed(newSheet(), Math.floor(rand() * 2 ** 31) + 1),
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
  next.players[pid].cards = '0000'
  return next
}

/** A player's sheet and goods in hand after a move (every change goes through the engine functions, then lands here together). */
export function setPlay(st: TendState, pid: string, change: { sheet?: TendSheet; tray?: string[]; work?: TendWork | null; cards?: string; free?: string[] }): TendState | null {
  if (st.phase !== 'playing' || !st.players[pid]) return null
  const next = clone(st)
  if (change.sheet) next.players[pid].sheet = change.sheet
  if (change.tray) next.players[pid].tray = [...change.tray]
  if (change.work !== undefined) next.players[pid].work = change.work
  if (change.cards) next.players[pid].cards = change.cards
  if (change.free) next.players[pid].free = [...change.free]
  return next
}

/** Kept for callers that only change the sheet. */
export const setSheet = (st: TendState, pid: string, sheet: TendSheet) => setPlay(st, pid, { sheet })

/** A player finishes the task phase for the round (flips the guide card). */
export function finishRound(st: TendState, pid: string): TendState | null {
  const p = st.players[pid]
  if (st.phase !== 'playing' || !st.table || !p || p.doneRound >= st.table.round || p.nbRound < st.table.round || st.table.round > TEND_ROUNDS) return null
  const next = clone(st)
  next.players[pid].doneRound = st.table.round
  Object.assign(next.players[pid], { tray: [], work: null, free: [] }) // no storage: goods, a running task and free tasks not used are lost
  return next
}

export const everyoneDone = (st: TendState) =>
  !!st.table && st.seatOrder.every((id) => (st.players[id]?.doneRound ?? 0) >= st.table!.round)

/** Host: everyone is done, so begin the next round; take season points when one is due, and end after round 12. */
export function advanceRound(st: TendState, rand: Rng = Math.random): TendState | null {
  if (st.phase !== 'playing' || !st.table || !everyoneDone(st)) return null
  const next = clone(st)
  if (st.table.round >= FINAL_NEIGHBOR_ROUND) {
    // The extra neighbor phase is over: score the season 3 objective, then the game is done.
    for (const id of next.seatOrder) next.players[id].seasonPoints[2] = scoreSeasonFor(st.table, 3, next.players[id].sheet)
    next.phase = 'ended'
    return next
  }
  const table = nextRound(st.table, rand)
  // Season points come from each sheet as it stands when the new round begins (or the game ends).
  if (table.scoreSeason) {
    const season = table.scoreSeason
    for (const id of next.seatOrder) next.players[id].seasonPoints[season - 1] = scoreSeasonFor(table, season, next.players[id].sheet)
  }
  for (const id of next.seatOrder) Object.assign(next.players[id], { picks: [], cards: '0000' })
  next.table = { ...table, scoreSeason: 0 }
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
const PLAYER_FIELDS: Array<keyof TendPlayer> = ['name', 'isHost', 'seatIndex', 'sheet', 'picks', 'doneRound', 'seasonPoints', 'hand', 'gifted', 'taken', 'offer', 'nbRound', 'tray', 'work', 'cards', 'free']

/** What to send to Firebase for a move: only changed fields, `connected` left to presence, gone keys as null. */
export function tendPatch(prev: TendState, next: TendState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof TendState>
  for (const k of keys) {
    if (k === 'players') continue
    if (k === 'table' && prev.table && next.table) {
      // Table pieces separately, so two phones drawing different decks at once don't overwrite each other.
      for (const t of Object.keys(next.table) as Array<keyof typeof next.table>) {
        if (!same(prev.table[t], next.table[t])) patch[`table/${t}`] = clone(next.table[t])
      }
      continue
    }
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
