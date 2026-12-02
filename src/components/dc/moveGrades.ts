// Move grades (docs/games/dc-war-of-light.md "Move grades"): the marks this phone has for its own seat's moves, kept on
// the phone only (and for a reload, in sessionStorage). Nothing heavy is imported until a move is to be graded.
import { useEffect, useSyncExternalStore } from 'react'
import type { DcLogEntry, DcState } from '../../types/dc'
import { gradesOn } from '../../utils/dcLogic'
import type { GradeKind } from '../../utils/dc/ml/grades'
import { LOG_QUIET } from './view'

export interface Mark {
  kind: GradeKind
  /** the move made, and the best move tried when it wasn't that */
  label: string
  best?: string
  /** the log row it goes on (its kind and card, so a row an undo reused doesn't take it), or the turn's heading */
  n?: number
  logKind?: DcLogEntry['kind']
  card?: string
  turnN?: number
  /** the room's log count once the move was made (Undo takes back marks past it) */
  after: number
  /** when the move was made, and when its mark came */
  movedAt: number
  at: number
}

const KEPT = 300
let room = ''
let marks: Mark[] = []
let lastMove = 0
const listeners = new Set<() => void>()
const emit = () => { for (const f of listeners) f() }

const storeKey = (st: DcState) => `pg-dc-grades:${st.roomCode}:${st.createdAt ?? 0}`

function load(st: DcState) {
  const k = storeKey(st)
  if (room === k) return
  room = k
  marks = []
  try { const raw = sessionStorage.getItem(k); if (raw) marks = JSON.parse(raw) as Mark[] } catch { marks = [] }
}

function save() {
  try { sessionStorage.setItem(room, JSON.stringify(marks.slice(-KEPT))) } catch { /* full or private: the marks stay in memory */ }
}

function put(m: Mark) {
  marks = [...marks.filter(x => x.after !== m.after), m].slice(-KEPT)
  save()
  emit()
}

/** A move of `me`'s was just made (`cur` → `next`): grade it, if the room has the grades on and it's one to grade. */
export function noteGradeMove(cur: DcState, next: DcState, me: string): void {
  if (!gradesOn(cur) || cur.turn?.pid !== me || cur.pending || cur.players[me]?.bot) return
  load(cur)
  const movedAt = Date.now()
  lastMove = movedAt
  const after = next.logCount
  // off the tap's frame
  window.setTimeout(() => {
    Promise.all([import('./gradeMove'), import('../../utils/dc/ml/hintsClient'), import('../../utils/dc/ml/moment')]).then(([gm, client, moment]) => {
      const move = gm.whichMove(cur, next, me)
      if (!move) return
      const row = gm.logRowOf(cur, next, me)
      const ownTurn = Math.floor(((cur.turnCount ?? 1) - 1) / Math.max(1, cur.seatOrder.length)) + 1
      client.askGrade({ id: `${cur.roomCode}:${after}:${movedAt}`, st: moment.redactFor(cur, me), pid: me, move, ownTurn }, g => {
        if (!g || room !== storeKey(cur)) return
        put({
          kind: g.kind, label: g.label, ...(g.best ? { best: g.best } : {}), after, movedAt, at: Date.now(),
          ...(row && 'n' in row ? { n: row.n, logKind: row.kind, card: row.card } : {}),
          ...(row && 'turnN' in row ? { turnN: row.turnN } : {}),
        })
      })
    }).catch((e: unknown) => console.warn('move grades unavailable', e))
  }, 120)
}

/** An Undo took the room back to the state whose log count was `logCount`: the marks of the moves it took back go. */
export function forgetGradesAfter(st: DcState, logCount: number): void {
  load(st)
  const kept = marks.filter(m => m.after <= logCount)
  if (kept.length === marks.length) return
  marks = kept
  save()
  emit()
}

/** The mark on log entry `e`, if any. */
export function markAt(e: Pick<DcLogEntry, 'n' | 'kind' | 'card'>, list: readonly Mark[] = marks): Mark | null {
  return list.find(m => m.n === e.n && m.logKind === e.kind && (m.card ?? '') === (e.card ?? '')) ?? null
}

/** The mark on the heading of the turn begun at log entry `n` (the turn was ended with it). */
export function turnMarkAt(n: number, list: readonly Mark[] = marks): Mark | null {
  return list.find(m => m.turnN === n && m.n === undefined) ?? null
}

/** How long a mark stays up once it has come, and how late after its move it may still come (the first one waits for the
 *  Champion to load, which took over 6 s in a fresh browser; it is still the latest move, or it isn't shown). */
export const POP_MS = 2400
const LATE_MS = 20_000

/** The newest mark, while it should be showing: the latest move's, come within a few seconds of it. */
export function popNow(now = Date.now(), list: readonly Mark[] = marks): Mark | null {
  const m = list[list.length - 1]
  if (!m || m.movedAt !== lastMove || m.at - m.movedAt > LATE_MS || now - m.at > POP_MS) return null
  return m
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
const snapshot = () => marks

/** This phone's marks for the room `st` (none when the grades are off). */
export function useMoveGrades(st: DcState | null | undefined): readonly Mark[] {
  const list = useSyncExternalStore(subscribe, snapshot, snapshot)
  const on = !!st && gradesOn(st)
  const k = st ? storeKey(st) : ''
  useEffect(() => {
    if (!on || !st) return
    const before = room
    load(st)
    if (room !== before) emit()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, k])
  return on && room === k ? list : []
}

/** The lab's: every grade on the log's last rows (anyone's), the first popped and kept up. */
export function seedGallery(st: DcState, kinds: readonly GradeKind[]): void {
  load(st)
  const rows = st.log.filter(e => !LOG_QUIET.has(e.kind) && e.kind !== 'attack').slice(-kinds.length)
  const now = Date.now()
  lastMove = now + 1e9
  marks = rows.map((e, i) => ({ kind: kinds[kinds.length - rows.length + i], label: 'A move', n: e.n, logKind: e.kind, card: e.card ?? '', after: e.n, movedAt: now, at: now }))
  const first = kinds[0]
  marks.push({ kind: first, label: 'Defeat the Super-Villain', after: st.logCount + 1, movedAt: lastMove, at: now + 1e9 - POP_MS / 2 })
  emit()
}
