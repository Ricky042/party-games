// The win-chance bar and the game review's chart (docs/ml.md "Champion hints"): one reading of every seat's share of the
// game per turn, from the room's own Champion net, on the room as nobody knows more of it (moment.ts publicRoom), so it
// shows nothing hidden. Worked out on this phone and kept here (localStorage, the last few rooms'); never written to
// Firebase. Nothing heavy is imported until a reading is asked for.
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { DcState } from '../../types/dc'
import { gradesOn, hintsOn } from '../../utils/dcLogic'
import { netSetOf } from '../../utils/dc/ml/moment'
import { smoothOdds, type OddsPoint } from '../../utils/dc/review'
import { readRoom, writeRoom } from './roomStore'

export type { OddsPoint }

const PREFIX = 'pg-dc-odds'
const storeKey = (st: Pick<DcState, 'roomCode' | 'createdAt'>) => `${PREFIX}:${st.roomCode}:${st.createdAt ?? 0}`

let room = ''
let points: OddsPoint[] = []
/** turn counts asked for and not yet answered */
const asking = new Set<number>()
const listeners = new Set<() => void>()
const emit = () => { for (const f of listeners) f() }

/** Readings this many turns past the room are a new game in it (Play again keeps the room's createdAt). */
const NEW_GAME_TURNS = 2

function load(st: DcState) {
  const k = storeKey(st)
  if (room !== k) {
    room = k
    asking.clear()
    const got = readRoom<OddsPoint[]>(k)
    points = Array.isArray(got) ? got : []
  }
  if (st.phase !== 'lobby' && points.some(p => p.turn > (st.turnCount ?? 0) + NEW_GAME_TURNS)) {
    points = []
    asking.clear()
    writeRoom(PREFIX, room, points)
    emit()
  }
}

function put(p: OddsPoint) {
  points = [...points.filter(x => x.turn !== p.turn), p].sort((a, b) => a.turn - b.turn)
  writeRoom(PREFIX, room, points)
  emit()
}

/** Whether a room works out the odds: a set with a Champion net, with the hints or the grades on. */
export const oddsOn = (st: DcState) => !!netSetOf(st) && (hintsOn(st) || gradesOn(st))

/** Ask for this turn's reading, once per turn count, while the game is on. */
export function noteOdds(st: DcState): void {
  if (st.phase !== 'playing' || !st.turn || !oddsOn(st)) return
  load(st)
  const turn = st.turnCount ?? 0
  if (points.some(p => p.turn === turn) || asking.has(turn)) return
  asking.add(turn)
  const key = room
  const pid = st.turn.pid
  Promise.all([import('../../utils/dc/ml/hintsClient'), import('../../utils/dc/ml/moment')]).then(([client, moment]) => {
    client.askOdds({ id: `${key}:${turn}`, st: moment.publicRoom(st) }, shares => {
      asking.delete(turn)
      if (!shares || room !== key || shares.length !== st.seatOrder.length) return
      put({ turn, pid, shares: Object.fromEntries(st.seatOrder.map((id, i) => [id, shares[i]])) })
    })
  }).catch((e: unknown) => { asking.delete(turn); console.warn('win odds unavailable', e) })
}

/** An Undo took the room back to turn count `turnCount`: the readings after it go. */
export function forgetOddsAfter(st: DcState, turnCount: number): void {
  load(st)
  const kept = points.filter(p => p.turn <= turnCount)
  if (kept.length === points.length) return
  points = kept
  writeRoom(PREFIX, room, points)
  emit()
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
const snapshot = () => points

/** This phone's readings for the room `st`, and the bar: each seat's share averaged over the last round (one reading
 *  per seat, so whose turn it is doesn't tilt it). `ask`: read each new turn (the game screen; the end screen only
 *  reads). */
export function useWinOdds(st: DcState | null | undefined, ask = true): { points: readonly OddsPoint[]; bar: Record<string, number> | null } {
  const list = useSyncExternalStore(subscribe, snapshot, snapshot)
  const on = !!st && oddsOn(st)
  const k = st ? storeKey(st) : ''
  useEffect(() => {
    if (!on || !st) return
    const before = room
    load(st)
    if (room !== before) emit()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, k])
  const turn = st?.turnCount ?? 0
  const phase = st?.phase
  useEffect(() => {
    if (on && ask && st && phase === 'playing') noteOdds(st)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, ask, k, turn, phase])
  const mine = on && room === k ? list : EMPTY
  const n = st?.seatOrder.length ?? 0
  const bar = useMemo(() => {
    // only once a whole round is read: one reading alone leans to whoever's turn it was
    if (mine.length < n) return null
    const s = smoothOdds(mine, n)
    return s.length ? s[s.length - 1].shares : null
  }, [mine, n])
  return { points: mine, bar }
}

const EMPTY: readonly OddsPoint[] = []

/** The lab's: readings as given. */
export function seedOdds(st: DcState, list: readonly OddsPoint[]): void {
  load(st)
  points = [...list]
  emit()
}
