// War of Light "az" (docs/az.md, S10): one evaluation game between seats of any kind: a net (a choice a decision, as the
// self-play actor asks) or a sim bot (Hard and Master, which plan their own turn). The deal, the order of play, the
// stand-ins for a refused answer, the caps and the scoring of a cut game are the actor's (actor.ts playRoom; match.test
// checks a table of nets plays the actor's game move for move), and a table of bots plays runGame's game, which has the
// same order with a bot's plan made before the coin. Sim and training only: the app never loads az.
import type { DcState } from '../../../types/dc'
import { canAct, defaultAnswer, promptOf, settleDc, waitingOn } from '../../../utils/dcLogic'
import { trimLog } from '../../../utils/dc/trimLog'
import { applyMove, legalMoves } from '../../../utils/dc/bots/moves'
import { randomAnswer } from '../../../utils/dc/bots/random'
import { policyRng } from '../../../utils/dc/bots/rng'
import type { Bot, Move } from '../../../utils/dc/bots/types'
import { viewOf } from '../../../utils/dc/bots/view'
import { finishAnswer, type Point } from '../../../utils/dc/az/walker'
import { allCards, checkState } from '../runGame'
import { CAPPED, CHECK_EVERY, MOVE_CAP, MOVE_SLACK, TURN_CAP, dealRoom, scoredAt, type Capped } from './actor'

/** A seat: `pick` chooses at each decision of two or more (an index into the point's choices), or a sim Bot plays it. */
export type Player = { pick: (pt: Point) => number; bot?: undefined } | { bot: Bot; pick?: undefined }

export interface MatchOptions {
  players: number
  seed: number
  game: number
  /** by seat, `players` of them */
  seats: readonly Player[]
  turnCap?: number
  moveCap?: number
  moveSlack?: number
  checkEvery?: number
}

export interface MatchOut {
  /** the room as scored: ended by the rules, or a copy ended at a cap */
  end: DcState
  moves: number
  turns: number
  capped: Capped
  /** answers a seat couldn't make or the engine refused (a stand-in made) */
  fallbacks: number
  error?: string
}

/** As actor.ts: whether the move begins the first seat's turn again. */
const beginsRound = (before: DcState, after: DcState) =>
  after.phase === 'playing' && (after.turnCount ?? 0) > (before.turnCount ?? 0) && after.turn?.pid === after.wlFirst

export function playMatch(o: MatchOptions): MatchOut {
  const moveCap = o.moveCap ?? MOVE_CAP, turnCap = o.turnCap ?? TURN_CAP, checkEvery = o.checkEvery ?? CHECK_EVERY
  const moveSlack = o.moveSlack ?? MOVE_SLACK
  if (o.seats.length !== o.players) throw new Error(`az: ${o.seats.length} seats for ${o.players} players`)
  const flow = policyRng(o.seed, o.game)
  let st = trimLog(dealRoom(o.players, o.seed, o.game))
  let moves = 0, fallbacks = 0
  let capped: Capped = CAPPED.no
  let count: number | null = null
  let error: string | undefined
  const seatOf = (pid: string) => o.seats[st.seatOrder.indexOf(pid)]

  try {
    while (st.phase === 'playing') {
      if (moves >= moveCap + moveSlack) { capped = CAPPED.moves; break }
      const waiting = waitingOn(st)
      const settled = waiting.length ? null : settleDc(st)
      let next: DcState | null = settled
      if (!settled) {
        const turnPid = st.turn?.pid
        const legal = turnPid && canAct(st, turnPid) ? legalMoves(st, turnPid) : []
        // a bot that looks ahead plans before the coin; 'wait': it wants nothing until the others have answered
        const planned = legal.length ? seatOf(turnPid!).bot?.plan?.(st, turnPid!, legal, flow) ?? null : null
        if (waiting.length && (!legal.length || planned === 'wait' || flow() < 0.5)) {
          const pid = waiting[0]
          const found = promptOf(st, pid)
          if (!found) { error = `waiting on ${pid}, who has no prompt`; break }
          const seat = seatOf(pid)
          const answer = seat.bot
            ? seat.bot.answerAt?.(st, pid, found.prompt, flow) ?? seat.bot.answer(viewOf(st, pid, 'wol'), found.prompt, flow)
            : finishAnswer(st, pid, found.prompt, [], flow, seat.pick).answer
          next = answer ? applyMove(st, { kind: 'answer', pid, answer }) : null
          if (!next) {
            fallbacks++
            // as the actor: a net whose picks reach no allowed count answers at random; a refused answer, the plainest
            if (!answer) next = applyMove(st, { kind: 'answer', pid, answer: randomAnswer(found.prompt, flow) })
            next ??= applyMove(st, { kind: 'answer', pid, answer: defaultAnswer(found.prompt) })
            if (!next) { error = `even the default answer was refused: ${JSON.stringify(found.prompt).slice(0, 300)}`; break }
          }
        } else if (legal.length) {
          const seat = seatOf(turnPid!)
          let move: Move
          if (seat.bot) move = planned && planned !== 'wait' ? planned : seat.bot.move(viewOf(st, turnPid!, 'wol'), legal, flow)
          else move = legal[legal.length === 1 ? 0 : seat.pick({ st, pid: turnPid!, ask: { kind: 'move' }, choices: legal })]
          next = applyMove(st, move)
          if (!next) { error = `the engine refused a legal move: ${JSON.stringify(move)}`; break }
        } else { error = 'nobody can act and no prompt is waiting'; break }
      }
      if (beginsRound(st, next!)) {
        const played = st.turnCount ?? 0
        if (played >= turnCap || moves >= moveCap) { capped = played >= turnCap ? CAPPED.turns : CAPPED.moves; break }
      }
      st = next!
      moves++
      if (checkEvery) {
        if (count === null && st.turn) count = allCards(st).length
        if (moves % checkEvery === 0 || st.phase !== 'playing') {
          const bad = checkState(st, count)
          if (bad) { error = `${bad.kind}: ${bad.message}`; break }
        }
      }
      st = trimLog(st)
    }
  } catch (e) {
    error = e instanceof Error ? e.stack ?? e.message : String(e)
  }

  const end = !error && st.phase === 'playing' ? scoredAt(st) : st
  return {
    end, moves, turns: st.turnCount ?? 0, capped, fallbacks,
    ...(error ? { error: `${error} (seed ${o.seed}, game ${o.game}, ${o.players} players, move ${moves})` } : {}),
  }
}
