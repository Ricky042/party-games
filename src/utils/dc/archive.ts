// A finished game kept on this phone for its review and full log (components/dc/archiveStore.ts): War of Light and the
// plain base set, every game, saved as the end screen comes up and reopened from You → Game history. Only what the
// review and the log need: the seats, the result, this phone's marks and readings, the whole log. Never in Firebase.
// Pure.
import type { DcLogEntry, DcState } from '../../types/dc'
import type { Mark } from '../../components/dc/moveGrades'
import type { OddsPoint } from './review'

export interface DcArchiveV1 {
  v: 1
  /** the history record's id (records/adapters.ts recId), when it ended, the room */
  id: string
  at: number
  room: string
  set: 'wol' | 'base'
  /** whose phone this is */
  me: string
  seatOrder: string[]
  players: Record<string, { name: string; hero?: string }>
  winners: string[]
  /** War of Light: what its card faces read (components/dc/view.ts setWolView) */
  wol?: { evolve?: Record<string, number>; weapons?: string[] }
  /** the move grades were on; this phone's marks and win-chance readings */
  graded: boolean
  marks: Mark[]
  odds: OddsPoint[]
  /** the log, what an undo took back gone */
  log: DcLogEntry[]
  /** the first entry this phone had (1: it saw the whole game) */
  from: number
}

/** Entries an undo took back are dropped (core.ts liveLog, here so an archive needs no engine). */
function standing(log: readonly DcLogEntry[]): DcLogEntry[] {
  let cut = Infinity
  const out: DcLogEntry[] = []
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i]
    if (e.n >= cut) continue
    if (e.kind === 'undo') { cut = e.n - (e.count ?? 0); continue }
    out.push(e)
  }
  return out.reverse()
}

/** A log entry as kept: the engine's own bookkeeping for Attacks (which Attack, a hash of the cards hit) goes. */
function keptEntry(e: DcLogEntry): DcLogEntry {
  const { sig: _sig, atk: _atk, moved: _moved, ...rest } = e
  return rest
}

export function buildArchive(o: { st: DcState; me: string; recId: string; at: number; marks: readonly Mark[]; odds: readonly OddsPoint[]; log: readonly DcLogEntry[] }): DcArchiveV1 {
  const { st } = o
  const players = Object.fromEntries(Object.keys(st.players).map(id => {
    const p = st.players[id]
    return [id, { name: p.name ?? '', ...(p.hero ? { hero: p.hero } : {}) }]
  }))
  const evolve = st.wlEvolve && Object.keys(st.wlEvolve).length ? { evolve: { ...st.wlEvolve } } : {}
  const weapons = st.wlWeapons?.length ? { weapons: [...st.wlWeapons] } : {}
  const wol = st.wol && (evolve.evolve || weapons.weapons) ? { wol: { ...evolve, ...weapons } } : {}
  const sorted = [...o.log].sort((a, b) => a.n - b.n)
  return {
    v: 1, id: o.recId, at: o.at, room: st.roomCode, set: st.wol ? 'wol' : 'base', me: o.me,
    seatOrder: [...st.seatOrder], players, winners: [...(st.winners ?? [])], ...wol,
    graded: !!st.champGrades || o.marks.length > 0, marks: o.marks.map(m => ({ ...m })), odds: o.odds.map(p => ({ ...p, shares: { ...p.shares } })),
    log: standing(sorted).map(keptEntry), from: sorted[0]?.n ?? 1,
  }
}

/** Whether `x` reads as an archive (what came back from storage). */
export function isArchive(x: unknown): x is DcArchiveV1 {
  const a = x as DcArchiveV1 | null
  return !!a && a.v === 1 && typeof a.id === 'string' && Array.isArray(a.seatOrder) && Array.isArray(a.log) && !!a.players && Array.isArray(a.marks) && Array.isArray(a.odds)
}

/** A room as the log's reader (components/dc/view.ts logTurns) needs it: the seats, their names and heroes, the log. */
export function archiveState(a: DcArchiveV1): DcState {
  const ids = [...a.seatOrder, ...Object.keys(a.players).filter(id => !a.seatOrder.includes(id))]
  const players = Object.fromEntries(ids.map((id, i) => [id, {
    id, name: a.players[id]?.name ?? '', isHost: false, connected: false, seatIndex: i, hero: a.players[id]?.hero ?? '',
    hand: [], deck: [], discard: [], scorePile: [], locations: [], underHero: [],
  }]))
  return {
    gameType: 'dc', roomCode: a.room, phase: 'ended', hostId: a.seatOrder[0] ?? '', createdAt: 0,
    players, seatOrder: [...a.seatOrder], winners: [...a.winners], log: a.log, logCount: a.log[a.log.length - 1]?.n ?? 0,
    ...(a.set === 'wol' ? { wol: true } : {}),
  } as unknown as DcState
}

/** The round a turn count falls in, at `players` seats. */
export const roundOfTurn = (count: number, players: number) => Math.floor((count - 1) / Math.max(1, players)) + 1

/** The round this phone's log begins in (1 when it saw the whole game). */
export function firstRound(log: readonly DcLogEntry[], players: number): number {
  const t = log.find(e => e.kind === 'turn' && e.count)
  return t?.count ? roundOfTurn(t.count, players) : 1
}
