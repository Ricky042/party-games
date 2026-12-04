// Move grades (docs/games/dc-war-of-light.md "Move grades"): the marks this phone has for its own seat's moves, kept on
// the phone only (in localStorage, the last few rooms', so the end screen can review the game after a reload). Nothing
// heavy is imported until a move is to be graded.
import { useEffect, useSyncExternalStore } from 'react'
import type { DcLogEntry, DcState } from '../../types/dc'
import { gradesOn } from '../../utils/dcLogic'
import type { GradeKind, GradeResult } from '../../utils/dc/ml/grades'
import type { GradeQuestion } from '../../utils/dc/ml/hints.worker'
import { readRoom, writeRoom } from './roomStore'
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
  /** what it cost against the best move tried (points, as grades.ts) and that cost's standard error */
  loss?: number
  se?: number
  /** the Power the move made and the best move lead to this turn (when moves were tried out) */
  power?: number
  bestPower?: number
  /** the room's turn count, the seat's own turn number (1: its first), and the players at the table */
  turn?: number
  ownTurn?: number
  players?: number
}

const KEPT = 300
let room = ''
let marks: Mark[] = []
let lastMove = 0
const listeners = new Set<() => void>()
const emit = () => { for (const f of listeners) f() }

const PREFIX = 'pg-dc-grades'
const storeKey = (st: DcState) => `${PREFIX}:${st.roomCode}:${st.createdAt ?? 0}`

/** A log this far behind the marks is a new game in the same room (Play again keeps the room's createdAt; a phone a
 *  move or two behind the marks it just made is not). */
const NEW_GAME_LOGS = 60

function load(st: DcState) {
  const k = storeKey(st)
  if (room !== k) {
    room = k
    marks = []
    backlog = []
    // (sessionStorage: where a game's marks were kept before they moved to localStorage)
    const got = readRoom<Mark[]>(k, true)
    marks = Array.isArray(got) ? got : []
  }
  if (st.phase !== 'lobby' && marks.some(m => m.after > (st.logCount ?? 0) + NEW_GAME_LOGS)) {
    marks = []
    backlog = []
    save()
    emit()
  }
}

function save() {
  writeRoom(PREFIX, room, marks.slice(-KEPT))
}

/** Grades the worker let go for newer ones (it keeps only the newest few), and with the grades off every move: asked,
 *  one at a time, once the game has ended, so the review has every move (the user, 2026-12-04: a chess-style review
 *  of every move). Memory only. */
const BACKLOG_KEPT = 600
let backlog: { q: GradeQuestion; after: number; make: (g: GradeResult) => Mark }[] = []
let draining = false
/** The end-of-game grading: how many there were to grade when it began, and how many are left. */
let progress = { total: 0, left: 0 }
const setProgress = (left: number) => { progress = { total: Math.max(progress.total, left), left }; emit() }

/** Whether a room's moves are graded at all: the sets with a Champion net (War of Light and the plain base set). With the
 *  host's MOVE GRADES on each is graded as it is made and shown at once; otherwise only once the game is over, for the
 *  review. */
// (not Lantern Ages: no Champion net knows its structure, docs/games/wol-ages.md)
export const reviewOn = (st: Pick<DcState, 'wol' | 'bn' | 'set' | 'wlAges'>) => !st.wlAges && (!!st.wol || (!st.bn && !st.set))

/** A mark for grade `g` of the move described. */
function markOf(g: GradeResult, base: Omit<Mark, 'kind' | 'label' | 'at'>): Mark {
  return {
    ...base, kind: g.kind, label: g.label, ...(g.best ? { best: g.best } : {}), at: Date.now(), loss: g.loss, se: g.se,
    ...(g.power !== undefined ? { power: g.power } : {}), ...(g.bestPower !== undefined ? { bestPower: g.bestPower } : {}),
  }
}

function put(m: Mark) {
  marks = [...marks.filter(x => x.after !== m.after), m].slice(-KEPT)
  save()
  emit()
}

/** A move of `me`'s was just made (`cur` → `next`): grade it, if the room has the grades on and it's one to grade. */
export function noteGradeMove(cur: DcState, next: DcState, me: string): void {
  if (!reviewOn(cur) || cur.turn?.pid !== me || cur.pending || cur.players[me]?.bot) return
  const live = gradesOn(cur)
  load(cur)
  const movedAt = Date.now()
  lastMove = movedAt
  const after = next.logCount
  // off the tap's frame
  window.setTimeout(() => {
    Promise.all([import('./gradeMove'), import('../../utils/dc/ml/moment')]).then(async ([gm, moment]) => {
      const move = gm.whichMove(cur, next, me)
      if (!move) return
      const row = gm.logRowOf(cur, next, me)
      const ownTurn = Math.floor(((cur.turnCount ?? 1) - 1) / Math.max(1, cur.seatOrder.length)) + 1
      const key = storeKey(cur)
      const base = {
        after, movedAt, turn: cur.turnCount ?? 0, ownTurn, players: cur.seatOrder.length,
        ...(row && 'n' in row ? { n: row.n, logKind: row.kind, card: row.card } : {}),
        ...(row && 'turnN' in row ? { turnN: row.turnN } : {}),
      }
      const q: GradeQuestion = { id: `${cur.roomCode}:${after}:${movedAt}`, st: moment.redactFor(cur, me), pid: me, move, ownTurn }
      // a late one (from the backlog) never pops: its move is long gone
      const make = (g: GradeResult) => markOf(g, { ...base, movedAt: 0 })
      if (room !== key) return
      // the grades off: nothing is worked out during the game; the end screen grades it all
      if (!live) { backlog = [...backlog.filter(b => b.after !== after), { q, after, make }].slice(-BACKLOG_KEPT); return }
      const client = await import('../../utils/dc/ml/hintsClient')
      client.askGrade(q, (g, dropped) => {
        if (room !== key) return
        if (dropped) { backlog = [...backlog.filter(b => b.q.id !== q.id), { q, after, make }].slice(-BACKLOG_KEPT); return }
        if (g) put(markOf(g, base))
      })
    }).catch((e: unknown) => console.warn('move grades unavailable', e))
  }, 120)
}

/** The game has ended: grade the moves let go on the way, one at a time (the end screen calls it). */
export function drainGradeBacklog(st: DcState): void {
  load(st)
  if (draining || !backlog.length) return
  const key = room
  draining = true
  progress = { total: backlog.length, left: backlog.length }
  emit()
  import('../../utils/dc/ml/hintsClient').then(client => {
    const next = () => {
      const b = backlog.shift()
      if (!b || room !== key) { draining = false; setProgress(0); return }
      client.askGrade(b.q, g => {
        if (g && room === key && !marks.some(m => m.after === b.after)) put(b.make(g))
        setProgress(backlog.length)
        next()
      })
    }
    next()
  }).catch(() => { draining = false; setProgress(0) })
}

/** An Undo took the room back to the state whose log count was `logCount`: the marks of the moves it took back go. */
export function forgetGradesAfter(st: DcState, logCount: number): void {
  load(st)
  const kept = marks.filter(m => m.after <= logCount)
  backlog = backlog.filter(b => b.after <= logCount)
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

/** one empty list, so a room with the grades off doesn't hand out a new one every render */
const NO_MARKS: readonly Mark[] = []

/** This phone's marks for the room `st` (none outside the sets graded; with the grades off, none until the game is
 *  over and graded). */
export function useMoveGrades(st: DcState | null | undefined): readonly Mark[] {
  const list = useSyncExternalStore(subscribe, snapshot, snapshot)
  const on = !!st && reviewOn(st)
  const k = st ? storeKey(st) : ''
  useEffect(() => {
    if (!on || !st) return
    const before = room
    load(st)
    if (room !== before) emit()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, k])
  return on && room === k ? list : NO_MARKS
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

/** The lab's: a finished game's marks, as the review reads them. */
export function seedReview(st: DcState, list: readonly Mark[]): void {
  load(st)
  marks = [...list]
  emit()
}

const progressSnap = () => progress
/** The end-of-game grading's progress (left 0: nothing being graded). */
export function useGradeProgress(): { total: number; left: number } {
  return useSyncExternalStore(subscribe, progressSnap, progressSnap)
}
