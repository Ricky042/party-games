// War of Light "az" (docs/az.md, S6): one self-play game and the training rows it leaves. The game follows runGame's
// rules and order (settle once every answer is in; a waiting answer goes before the turn's move on a coin; answers step
// by step), in a loop of its own that asks a seat for a choice only when the choice is used.
//
//   seats      the current net, or (snapshotShare of the draws, one seat always the current net) an older snapshot
//   decisions  every turn move and answer step with two or more choices. A current-net seat searches it with probability
//              p (gumbelSearch, Gumbel noise on) and plays the halving's winner; every other decision is sampled from the
//              seat's policy. What is recorded (record):
//                'searched' (AZ, the default)  only searched decisions (the search itself leaves out one-option decisions
//                                              and those whose top prior is over 0.97)
//                'all' (PPO, p 0)              every decision a current-net seat sampled among two or more options
//                                              (lookalikes merged), with its log odds and the value head's share there
//   end        by the rules, or at a cap (turnCap turns, moveCap moves): once a cap is reached the game stops where
//              its round ends, so every seat has had as many turns (equal turns), and is scored as the rules score
//              (scoredAt: borrowed cards go home, the cards in play count, the tie-break), never zero. A game that
//              reaches no round's end in moveSlack more moves is cut where it stands
//
// Three generators a game, all from (seed, game): the room's flow (who answers first, the stand-in for an answer that
// can't be made), the choices (which decisions are searched, the sampling, the Gumbel noise) and the seats. So a game
// is the same again from the same nets, and a replay can feed the choices made (the tape) to the same loop with no net.
// Sim and training only: the app never loads az.
import type { DcState } from '../../../types/dc'
import { canAct, defaultAnswer, promptOf, settleDc, startDc, waitingOn } from '../../../utils/dcLogic'
import { clone, endGame } from '../../../utils/dc/core'
import { wolReturnBorrowed } from '../../../utils/dc/wol'
import { trimLog } from '../../../utils/dc/trimLog'
import { applyMove, legalMoves } from '../../../utils/dc/bots/moves'
import { randomAnswer } from '../../../utils/dc/bots/random'
import { dealSeed, mix, mulberry32, policyRng, type Rng } from '../../../utils/dc/bots/rng'
import type { Move } from '../../../utils/dc/bots/types'
import type { Brain } from '../../../utils/dc/az/brain'
import { SEATS, encodeCounts, type Enc } from '../../../utils/dc/az/encode'
import { SIDE, SIDE_AT, SIDE_SCALE } from '../../../utils/dc/az/net'
import { gumbelSearch, softmaxOf } from '../../../utils/dc/az/search'
import { finishAnswer, type Point } from '../../../utils/dc/az/walker'
import { allCards, checkState } from '../runGame'
import { lobbyFor } from '../setups'

/** Players by game number, over each 20 games: 2p 5%, 3p 5%, 4p 45%, 5p 45%. */
export const PLAYER_MIX: readonly number[] = [2, 4, 5, 4, 5, 4, 5, 4, 5, 4, 3, 5, 4, 5, 4, 5, 4, 5, 4, 5]
export const playersOf = (game: number) => PLAYER_MIX[game % PLAYER_MIX.length]

export const MOVE_CAP = 6000
export const TURN_CAP = 200
/** the moves past the move cap a game may take to reach its round's end */
export const MOVE_SLACK = 1000
export const CHECK_EVERY = 50
export const SNAPSHOT_SHARE = 0.2

/** Which decisions leave a row: the searched ones (AZ), or every one a current-net seat sampled (PPO). */
export type Recording = 'searched' | 'all'

/** How a game stopped: by the rules, or at a cap (the turns' or the moves'; then scored by scoredAt). */
export const CAPPED = { no: 0, moves: 1, turns: 2 } as const
export type Capped = (typeof CAPPED)[keyof typeof CAPPED]

/** What a search leaves of a decision. */
export interface Searched {
  enc: Enc
  /** the move made, as an index into the encoding's options */
  chosen: number
  /** simulations run */
  sims: number
  /** the value head's share for the deciding seat, before the search */
  rootValue: number
  /** over the encoding's options: the target π', the net's odds, the visits, and q̂ (0 where not visited). All four are
   *  empty on a sampled row */
  pi: Float32Array
  prior: Float32Array
  visits: Uint16Array
  q: Float32Array
  /** only on a sampled row (record 'all'): the log of the odds the move made had when it was drawn, over the encoding's
   *  options. Its sims are 0 and its rootValue is the value head's share for the deciding seat there */
  logp?: number
}

/** One training row: a searched (or sampled) decision, where it was taken, and how its game came out. */
export interface Row extends Searched {
  game: number
  /** which choice of the game it was (its place in the tape), the room's move number, and its turn (0: the draft) */
  at: number
  move: number
  turn: number
  players: number
  /** the deciding seat's place in the seat order */
  seat: number
  /** 0 a turn move, 1 a step of an answer */
  ask: 0 | 1
  capped: Capped
  /** each seat's share of the win, the deciding seat first then clockwise (0 where there is no seat) */
  value: Float32Array
  /** the side head's targets in the net's layout and scales (net.ts SIDE_AT, SIDE_SCALE): final VP per seat / 30, the
   *  turns left / 100, Super-Villains beaten per seat; seat-relative, 0 where there is no seat */
  side: Float32Array
}

/** A choice: the index in the point's choices, and what is to be recorded of it, if anything: what the search left of
 *  it, or (with a logp) what the sampling did. */
export interface Decided { index: number; searched?: Searched }

export interface RoomOptions {
  players: number
  seed: number
  game: number
  decide: (pt: Point, at: number) => Decided
  moveCap?: number
  moveSlack?: number
  turnCap?: number
  /** check the cards and the Power every this many moves, and when the rules end the game (0: never) */
  checkEvery?: number
  /** changes the dealt room before the first move (the engine's fingerprint arranges its games with it) */
  prepare?: (st: DcState) => void
  /** called with each room the game reaches (tests) */
  onState?: (st: DcState) => void
}

export interface RoomOut {
  /** the rows of the searched decisions, their targets filled in; none when the game failed */
  rows: Row[]
  /** the room as scored: ended by the rules, or a copy ended at a cap */
  end: DcState
  /** the moves made and the turns played (a turn a cap kept from beginning isn't one) */
  moves: number
  turns: number
  capped: Capped
  /** choices asked for */
  asked: number
  /** answers whose picks reached no allowed count, and answers the engine refused (a stand-in made each time; the rows
   *  of that answer's steps are dropped) */
  gaveUp: number
  refusedAnswers: number
  droppedRows: number
  /** what stopped a game that failed: the engine threw, refused a legal move, broke an invariant, or nobody could act */
  error?: string
}

/** The room a game is dealt: the commander draft on, nothing in it from the clock. */
export function dealRoom(players: number, seed: number, game: number): DcState {
  const lobby = lobbyFor('wol', players, { draft: true })
  const st = startDc({ ...lobby, createdAt: 0 }, dealSeed(seed, game))
  if (!st) throw new Error(`az: no deal for ${players} players`)
  return st as DcState
}

/** A room cut off, scored as the rules would score it where it stands: a copy with the turn's borrowed cards back with
 *  their owners (as at a turn's end), then ended (the cards in play count, and the tie-break). */
export function scoredAt(st: DcState): DcState {
  const end = clone(st)
  if (end.turn) wolReturnBorrowed(end, end.turn.pid)
  endGame(end)
  return end
}

/** Whether the move from `before` to `after` begins the first seat's turn again, the round before it complete. */
const beginsRound = (before: DcState, after: DcState) =>
  after.phase === 'playing' && (after.turnCount ?? 0) > (before.turnCount ?? 0) && after.turn?.pid === after.wlFirst

/** Each seat's targets from the room as it ended, for a decision of seat `seat` taken in turn `turn`. The turns left
 *  count to the last turn played (`end.turnCount`), however the game ended. */
export function targetsOf(end: DcState, seat: number, turn: number): { value: Float32Array; side: Float32Array } {
  const n = end.seatOrder.length
  const value = new Float32Array(SEATS)
  const side = new Float32Array(SIDE)
  const winners = end.winners ?? []
  for (let i = 0; i < n; i++) {
    const id = end.seatOrder[(seat + i) % n]
    const s = end.scores?.find(x => x.pid === id)
    if (!s) throw new Error(`az: no score for ${id}`)
    value[i] = winners.includes(id) ? 1 / winners.length : 0
    side[SIDE_AT.vp + i] = s.vp / SIDE_SCALE.vp
    side[SIDE_AT.beaten + i] = s.superVillains / SIDE_SCALE.beaten
  }
  side[SIDE_AT.turns] = Math.max(0, (end.turnCount ?? 0) - turn) / SIDE_SCALE.turns
  return { value, side }
}

/** Play one room to its end, every choice from `decide`. */
export function playRoom(o: RoomOptions): RoomOut {
  const moveCap = o.moveCap ?? MOVE_CAP, turnCap = o.turnCap ?? TURN_CAP, checkEvery = o.checkEvery ?? CHECK_EVERY
  const moveSlack = o.moveSlack ?? MOVE_SLACK
  const flow = policyRng(o.seed, o.game)
  const rows: Row[] = []
  const dealt = dealRoom(o.players, o.seed, o.game)
  o.prepare?.(dealt)
  let st = trimLog(dealt)
  let moves = 0, asked = 0, gaveUp = 0, refusedAnswers = 0, droppedRows = 0
  let capped: Capped = CAPPED.no
  let count: number | null = null
  let error: string | undefined

  const choose = (pt: Point): number => {
    const at = asked++
    const d = o.decide(pt, at)
    if (d.searched) {
      rows.push({
        ...d.searched, game: o.game, at, move: moves, turn: pt.st.turnCount ?? 0, players: o.players,
        seat: pt.st.seatOrder.indexOf(pt.pid), ask: pt.ask.kind === 'move' ? 0 : 1,
        capped: CAPPED.no, value: new Float32Array(0), side: new Float32Array(0),
      })
    }
    return d.index
  }

  try {
    o.onState?.(st)
    while (st.phase === 'playing') {
      // no round's end in sight (a turn that goes on and on): cut where it stands
      if (moves >= moveCap + moveSlack) { capped = CAPPED.moves; break }
      const waiting = waitingOn(st)
      // every answer in but nothing carried on: the turn's phone settles it, as the screen does
      const settled = waiting.length ? null : settleDc(st)
      let next: DcState | null = settled
      if (!settled) {
        const turnPid = st.turn?.pid
        // the turn's player with nothing to do but wait answers nothing
        const legal = turnPid && canAct(st, turnPid) ? legalMoves(st, turnPid) : []
        if (waiting.length && (!legal.length || flow() < 0.5)) {
          const pid = waiting[0]
          const found = promptOf(st, pid)
          if (!found) { error = `waiting on ${pid}, who has no prompt`; break }
          const mark = rows.length
          const { answer } = finishAnswer(st, pid, found.prompt, [], flow, choose)
          next = answer ? applyMove(st, { kind: 'answer', pid, answer }) : null
          if (!next) {
            if (answer) refusedAnswers++
            else gaveUp++
            droppedRows += rows.length - mark
            rows.length = mark
            if (!answer) next = applyMove(st, { kind: 'answer', pid, answer: randomAnswer(found.prompt, flow) })
            next ??= applyMove(st, { kind: 'answer', pid, answer: defaultAnswer(found.prompt) })
            if (!next) { error = `even the default answer was refused: ${JSON.stringify(found.prompt).slice(0, 300)}`; break }
          }
        } else if (legal.length) {
          const i = legal.length === 1 ? 0 : choose({ st, pid: turnPid!, ask: { kind: 'move' }, choices: legal })
          next = applyMove(st, legal[i] as Move)
          if (!next) { error = `the engine refused a legal move: ${JSON.stringify(legal[i])}`; break }
        } else { error = 'nobody can act and no prompt is waiting'; break }
      }
      // a cap reached stops the game where a round ends: the move that would begin the next round isn't kept
      if (beginsRound(st, next!)) {
        const played = st.turnCount ?? 0
        if (played >= turnCap || moves >= moveCap) { capped = played >= turnCap ? CAPPED.turns : CAPPED.moves; break }
      }
      st = next!
      moves++
      o.onState?.(st)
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

  let end = st
  if (!error && st.phase === 'playing') end = scoredAt(st)
  if (error) { droppedRows += rows.length; rows.length = 0 }
  for (const row of rows) Object.assign(row, targetsOf(end, row.seat, row.turn), { capped })
  return {
    rows, end, moves, turns: st.turnCount ?? 0, capped, asked, gaveUp, refusedAnswers, droppedRows,
    ...(error ? { error: `${error} (seed ${o.seed}, game ${o.game}, ${o.players} players, move ${moves})` } : {}),
  }
}

export interface Brains {
  current: Brain<Enc>
  /** older nets some seats are played by, each loaded when first seated */
  snapshots?: { name: string; brain: () => Brain<Enc> }[]
}

export interface GameOptions extends Omit<RoomOptions, 'players' | 'decide'> {
  /** the chance a current-net seat's decision is searched */
  p: number
  /** the search's simulations (16) and depth past the candidate (2) */
  n?: number
  depth?: number
  /** default: the mix, by game number */
  players?: number
  snapshotShare?: number
  /** which decisions leave a row (default 'searched'); 'all' is for a game with no search: p must be 0 */
  record?: Recording
  /** keep every choice made, as indices into each point's choices */
  keepTape?: boolean
}

export interface GameOut extends RoomOut {
  game: number
  players: number
  /** by seat: '' the current net, else the snapshot's name */
  seats: string[]
  /** current-net choices drawn for a search, searched, and drawn but not searched (one option, or the net was sure).
   *  With record 'all' nothing is searched and the rows are the sampled ones */
  drawn: number
  searched: number
  skipped: number
  /** simulations run, and those whose candidate the world refused */
  sims: number
  refusedSims: number
  /** encodings made, those cut short (at MAX_TOK tokens, at MAX_OPT choices), and rows cut short */
  encodes: number
  tokenCuts: number
  optionCuts: number
  rowCuts: number
  tape?: number[]
}

/** Who sits where: '' the current net, else a snapshot's index; at least one seat is the current net's. */
export function seatsFor(players: number, snapshots: number, share: number, rng: Rng): number[] {
  const at = Array.from({ length: players }, () => (snapshots && rng() < share ? Math.floor(rng() * snapshots) : -1))
  if (at.every(i => i >= 0)) at[Math.floor(rng() * players)] = -1
  return at
}

const NONE = new Float32Array(0)
const NO_VISITS = new Uint16Array(0)

/** The log of option `i`'s odds under the logits `l` (from the logits, so it is finite however small the odds). */
export function logOdds(l: ArrayLike<number>, i: number): number {
  let m = -Infinity
  for (let k = 0; k < l.length; k++) if (l[k] > m) m = l[k]
  let sum = 0
  for (let k = 0; k < l.length; k++) sum += Math.exp(l[k] - m)
  return l[i] - m - Math.log(sum)
}

/** One self-play game. */
export function playGame(brains: Brains, o: GameOptions): GameOut {
  const record = o.record ?? 'searched'
  if (record === 'all' && o.p !== 0) throw new Error(`az: record 'all' keeps sampled decisions only, so p must be 0, not ${o.p}`)
  const players = o.players ?? playersOf(o.game)
  const snapshots = brains.snapshots ?? []
  const seatAt = seatsFor(players, snapshots.length, o.snapshotShare ?? SNAPSHOT_SHARE, mulberry32(mix(o.seed, o.game, 4)))
  const dice = mulberry32(mix(o.seed, o.game, 3))
  const n = o.n ?? 16, depth = o.depth ?? 2
  let drawn = 0, searched = 0, sims = 0, refusedSims = 0
  const tape: number[] = []
  const before = { ...encodeCounts }

  /** a place in the odds `p`, by chance */
  const draw = (p: ArrayLike<number>) => {
    let x = dice(), i = 0
    while (i < p.length - 1 && (x -= p[i]) > 0) i++
    return i
  }
  /** a move drawn from the brain's odds; `keeping`: with what a sampled row holds of it, when there was a choice */
  const sample = (brain: Brain<Enc>, pt: Point, keeping = false): Decided => {
    const r = brain.read(pt.st, pt.pid, pt.ask, pt.choices)
    if (r.keep.length === 1) return { index: r.keep[0] }
    const logits = brain.logits(r.enc)
    const i = draw(softmaxOf(logits))
    if (!keeping) return { index: r.keep[i] }
    return {
      index: r.keep[i],
      searched: {
        enc: r.enc, chosen: i, sims: 0, rootValue: brain.value(r.enc, players)[0], logp: logOdds(logits, i),
        pi: NONE, prior: NONE, visits: NO_VISITS, q: NONE,
      },
    }
  }
  const decide = (pt: Point): Decided => {
    const snap = seatAt[pt.st.seatOrder.indexOf(pt.pid)]
    if (snap >= 0) return sample(snapshots[snap].brain(), pt)
    if (dice() >= o.p) return sample(brains.current, pt, record === 'all')
    drawn++
    const r = gumbelSearch(brains.current, pt, { n, depth, gumbel: true }, dice)
    if (!r.searched) return { index: r.keep[draw(r.pi)] }
    searched++
    sims += r.sims
    refusedSims += r.refused
    return {
      index: r.index,
      searched: {
        enc: r.enc as Enc, chosen: r.keep.indexOf(r.index), sims: r.sims, rootValue: r.rootValue,
        pi: Float32Array.from(r.pi), prior: Float32Array.from(softmaxOf(r.logits)), visits: Uint16Array.from(r.visits),
        q: Float32Array.from(r.q),
      },
    }
  }
  const out = playRoom({
    ...o, players,
    decide: o.keepTape ? pt => { const d = decide(pt); tape.push(d.index); return d } : decide,
  })
  return {
    ...out, game: o.game, players, seats: seatAt.map(i => (i < 0 ? '' : snapshots[i].name)),
    drawn, searched, skipped: drawn - searched, sims, refusedSims,
    encodes: encodeCounts.encodes - before.encodes, tokenCuts: encodeCounts.tokenCut - before.tokenCut,
    optionCuts: encodeCounts.optionCut - before.optionCut, rowCuts: out.rows.filter(r => r.enc.cut).length,
    ...(o.keepTape ? { tape } : {}),
  }
}
