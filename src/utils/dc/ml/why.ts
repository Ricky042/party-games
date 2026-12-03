// The Champion hint's "Why?" (docs/ml.md "Champion hints"): what a turn move leads to, as the net would play on after it.
// One guessed world (search.ts guessWorld, the first), the move played, then the same bot powerOutlook plays on with, for
// up to three of the seat's own moves. It stops at the end of the turn, or before the first card the seat hasn't seen (a
// card it would draw, a Line-Up card that would come in), so it never tells what the guess dealt.
import { canAct, defaultAnswer, promptOf, settleDc, waitingOn } from '../../dcLogic'
import type { DcState } from '../../../types/dc'
import { applyMove, legalMoves } from '../bots/moves'
import { mix, mulberry32 } from '../bots/rng'
import type { Move } from '../bots/types'
import { moveLabel } from './advice'
import type { Net } from './net'
import { netBot, seatView } from './netBot'
import { sightFor, withPassiveRules, type PassiveRules } from './rules'
import { guessWorld } from './search'

/** How many of the seat's own moves after the one asked about are named. */
export const WHY_MOVES = 3

/** For each move (of `pid`'s, on its turn in `st`, the room redacted for it): the labels of the moves the net would make
 *  next, or null when the move can't be played. An End turn leads to nothing. */
export function whyLines(net: Net, st: DcState, pid: string, moves: readonly Move[], rules?: PassiveRules): (string[] | null)[] {
  const see = sightFor(rules)
  const plain = netBot(net, { name: 'why', see })
  const bot = rules ? withPassiveRules(plain, rules) : plain
  const g = guessWorld(st, pid, 0)
  const hand = new Set(st.players[pid]?.hand ?? [])
  const line = new Set(st.lineUp)
  // a card the seat has seen: one in its hand, or in the Line-Up now (a Kick, a Super-Villain, a Crypt are all in view)
  const seen = (m: Move) => (m.kind === 'play' ? hand.has(m.inst) : m.kind === 'buy' && m.buy.from === 'lineUp' ? line.has(m.buy.inst) : true)
  return moves.map(m => {
    if (m.kind === 'end') return []
    const first = applyMove(g, m)
    if (!first) return null
    let s: DcState = first
    const rng = mulberry32(mix(0, st.logCount, 5))
    const out: string[] = []
    for (let i = 0; i < 250 && out.length < WHY_MOVES; i++) {
      if (s.phase !== 'playing' || s.turn?.pid !== pid) break
      const waiting = waitingOn(s)
      if (!waiting.length) { const x = settleDc(s); if (x) { s = x; continue } }
      const legal = canAct(s, pid) ? legalMoves(s, pid) : []
      const planned = legal.length ? bot.plan!(s, pid, legal, rng) : null
      if (waiting.length && (!legal.length || planned === 'wait')) {
        const w = waiting[0]
        const found = promptOf(s, w)
        if (!found) break
        const answer = bot.answerAt!(s, w, found.prompt, rng) ?? bot.answer(seatView(s, w), found.prompt, rng)
        const next: DcState | null = applyMove(s, { kind: 'answer', pid: w, answer }) ?? applyMove(s, { kind: 'answer', pid: w, answer: defaultAnswer(found.prompt) })
        if (!next) break
        s = next
        continue
      }
      if (!planned || planned === 'wait' || planned.kind === 'end' || !seen(planned)) break
      // named in the asked room, so nothing the guess dealt shows (a crypt's owner, the Super-Villain on top)
      out.push(moveLabel(st, pid, planned))
      const next = applyMove(s, planned)
      if (!next) break
      s = next
    }
    return out
  })
}
