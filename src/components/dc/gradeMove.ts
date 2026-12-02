// Move grades (docs/games/dc-war-of-light.md "Move grades"): which move a write was, and which log row its mark goes on.
// Loaded only once a room with the grades on has a move to grade. The real room is used only to name the move (the engine
// is deterministic, so the move that makes the same room is the one made); the grading sees only the redacted room.
import type { DcLogEntry, DcState } from '../../types/dc'
import { canAct, promptOf } from '../../utils/dcLogic'
import { applyMove, legalMoves } from '../../utils/dc/bots/moves'
import type { Move } from '../../utils/dc/bots/types'
import { LOG_QUIET } from './view'

const newEntries = (cur: DcState, next: DcState) => next.log.filter(e => e.n > cur.logCount)

/** What a move changed, as far as telling it apart goes. */
function sig(cur: DcState, st: DcState, me: string): string {
  const p = st.players[me]
  return JSON.stringify([
    st.logCount, newEntries(cur, st).map(e => [e.kind, e.by, e.card ?? '', e.from ?? '', e.slot ?? -1, e.to ?? '', e.count ?? 0]),
    p?.hand, p?.discard, st.turn?.played, st.turn?.power, st.lineUp, st.pending?.id ?? -1, st.turn?.pid ?? '',
  ])
}

/** The move `me` made on their turn that took the room from `cur` to `next`, or null: not their move to make, several
 *  moves in one write (Play All), or nothing that makes it. */
export function whichMove(cur: DcState, next: DcState, me: string): Move | null {
  if (cur.phase !== 'playing' || cur.turn?.pid !== me || promptOf(cur, me) || !canAct(cur, me)) return null
  const want = sig(cur, next, me)
  const first = newEntries(cur, next).find(e => e.by === me)
  const legal = legalMoves(cur, me)
  // the likely ones first: a play or buy of the card the first new entry names
  const score = (m: Move) => {
    if (!first?.card) return 2
    if (m.kind === 'play' && m.inst === first.card) return 0
    if (m.kind === 'buy' && 'inst' in m.buy && m.buy.inst === first.card) return 1
    return 2
  }
  for (const m of [...legal].sort((a, b) => score(a) - score(b))) {
    const s = applyMove(cur, m)
    if (s && sig(cur, s, me) === want) return m
  }
  return null
}

/** Where a move's mark goes in the log: its first new row by `me` the log shows (`n`), or, for a move that wrote none
 *  (ending the turn), the heading of `me`'s turn (`turnN`). */
export function logRowOf(cur: DcState, next: DcState, me: string): { n: number; kind: DcLogEntry['kind']; card: string } | { turnN: number } | null {
  const row = newEntries(cur, next).find(e => e.by === me && !LOG_QUIET.has(e.kind) && e.kind !== 'attack')
  if (row) return { n: row.n, kind: row.kind, card: row.card ?? '' }
  const turn = [...cur.log].reverse().find(e => e.kind === 'turn' && e.by === me)
  return turn ? { turnN: turn.n } : null
}
