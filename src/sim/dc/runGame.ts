// One whole simulated game (#113): deal, then ask the bots for moves and answers until the game ends, checking the
// state after every move. Anything wrong (an engine throw, a legal move refused, a card lost or copied, negative Power,
// a state that doesn't survive Firebase, a stall) stops the game and is kept with what's needed to replay it.
import type { DcLogEntry, DcScore, DcState } from '../../types/dc'
import {
  baseId, canAct, cardOf, defaultAnswer, normalizeDc, ownedCards, promptOf, scoresOf, settleDc, startDc, waitingOn, wolHolds,
} from '../../utils/dcLogic'
import { agesCards } from '../../utils/dc/wolAges'
import { agesBotMove } from '../../utils/dc/bots/drive'
import type { BotSet } from '../../utils/dc/bots/types'
import { trimLog } from '../../utils/dc/trimLog'
import { newTracker, type Behaviour } from './behaviour'
import { applyMove, describeMove, legalMoves } from './moves'
import { Ledger, type GameLedger } from './value/ledger'
import { dealSeed, policyRng, type Rng } from './rng'
import { winSharesOf } from '../../utils/dc/ml/odds'
import type { Net } from '../../utils/dc/ml/net'
import { lobbyFor, type SetKey, type SetupOptions } from './setups'
import type { Bot, Move } from './types'
import { viewOf } from './view'

export type IssueKind = 'throw' | 'refused' | 'answerRefused' | 'conservation' | 'duplicate' | 'negativePower' | 'roundTrip'
  | 'moveCap' | 'noBuy' | 'stuck'

/** Something that went wrong, with what replays it: the set, the seats, the run's seed and the game's index (or the
 *  deal seed and the policy seed), the move it happened on and the log before it. */
export interface Issue {
  kind: IssueKind
  message: string
  set: SetKey
  players: number
  seed: number
  game: number
  dealSeed: number
  move: number
  lastMoves: string[]
  lastLog: DcLogEntry[]
}

export type EndReason = 'superVillains' | 'mainDeck' | 'other' | 'stall' | 'error'

export interface GameRecord {
  /** RunOptions.ledger: what each card did when played (value/ledger.ts) */
  ledger?: GameLedger
  set: SetKey
  players: number
  seed: number
  game: number
  dealSeed: number
  /** by seat */
  seats: string[]
  policies: string[]
  heroes: string[]
  winners: string[]
  scores: DcScore[]
  /** turns taken in all */
  turns: number
  moves: number
  endReason: EndReason
  /** every log entry of the game, in order (the state keeps only the latest) */
  log: DcLogEntry[]
  /** each card instance that was in the Line-Up, with the turn it was first seen there */
  lineUpSeen: Record<string, number>
  issues: Issue[]
  /** the player of each answer the engine refused, the plainest answer made in its place (the policy's fault) */
  answerFallbacks: string[]
  /** what each bot did and was offered (behaviour.ts), by bot name */
  behaviour?: Behaviour
  /** the same by seat (the order of `seats`) */
  seatBehaviour?: Record<string, { offered: number; used: number }>[]
  /** by seat, when asked for (RunOptions.stats) */
  stats?: SeatStats[]
  /** the seat that took the first turn */
  firstSeat?: number
  /** RunOptions.curve: Victory Points by seat after each round (round 1 first); the last entry is not the final score */
  curve?: number[][]
  /** RunOptions.keepStart: the room as the first turn begins */
  start?: DcState
  /** RunOptions.oddsNet: win chance by seat after each round */
  odds?: number[][]
  /** card id → player-turns in which it lay in the Line-Up and the player could pay for it (RunOptions.stats) */
  offered?: Record<string, number>
  /** the room as it ended (RunOptions.keepEnd) */
  end?: DcState
  /** the scores when round RunOptions.snapRound ended (the --leader read) */
  snap?: DcScore[]
}

/** What one seat did over a game, for the balance scorecard (balance.ts). */
export interface SeatStats {
  turns: number
  /** the most Power made in one turn, the most cards drawn in one, the most moves in one */
  peakPower: number
  peakDraws: number
  peakMoves: number
  powerTotal: number
  /** with RunOptions.early: the Power made in the seat's first `early` own turns */
  pwE?: number
  draws: number
  /** [the player's own turn number, card id, the Power made that turn so far] for each Line-Up card bought; 'vp' and 'sv' too */
  buys: [number, string, number][]
  /** the player's own turn number the commander was first called on (-1: never) */
  called: number
  /** conditional lines met and seen when their card was played: mill, delirium, tithe, two (discards), other */
  conds: Record<string, [number, number]>
  /** War of Light: [Super-Villain id, 1 taken as a weapon or 0 kept as a trophy] for each choice made (the last
   *  Super-Villain asks nothing, so it isn't here) */
  spoils?: [string, number][]
  // ── what RunOptions.trace adds (the full stage, analysis.ts); absent otherwise, so rows at detail 2 are unchanged ──
  /** by own turn: cards in the cycle (deck + hand + discard pile + played) when it began */
  size?: number[]
  /** by own turn: the starters and Weaknesses among them */
  junk?: number[]
  /** by own turn: the Power made */
  pw?: number[]
  /** by own turn: the hand's size when it began */
  hand0?: number[]
  /** card id (or 'vp', 'sv') → turns that ended (End turn) with the card still on offer and affordable */
  declined?: Record<string, number>
  /** card id (or 'vp', 'sv') → own turns it was on offer and affordable at some point */
  seen?: Record<string, number>
  /** keyword counts from the log: madness, replay, rebirth, resurrectOwn, resurrectFoe, dredgeTake, dredgeJunk, dredgeReal,
   *  dredgeBL, aimed, cycle, weaknessGain, surveil, surveilBinned */
  kw?: Record<string, number>
}

export interface RunOptions {
  /** the card value ledger (value/ledger.ts): credit each logged effect and the Power made to the card that did it.
   *  Base-engine sets only; the game plays the same. */
  ledger?: boolean
  set: SetKey
  players: number
  /** the run's seed; with `game` it makes the deal seed and the bots' generator */
  seed: number
  game?: number
  /** one bot for every seat, or one per seat (cycled) */
  bots: Bot | Bot[]
  setup?: SetupOptions
  /** moves before the game is called a stall */
  moveCap?: number
  /** turns in a row with nothing bought or defeated before the game is called a stall */
  noBuyTurns?: number
  /** check the Firebase round trip every this many moves (1: every move; 0: never) */
  roundTripEvery?: number
  /** check the cards and the Power (checkState) every this many moves, and on the move that ends the game by the rules
   *  (default 1; 0: never) */
  checkEvery?: number
  /** cut the room's log to the current turn after reading it (utils/dc/trimLog.ts: faster, the same game; the record's
   *  log is still whole, but a bot or `onState` that reads st.log sees less) */
  trimLog?: boolean
  /** while the turn's player could act, the chance a waiting answer goes first (the attack track) */
  answerFirst?: number
  /** called with each new state (debugging, repro tools) */
  onState?: (st: DcState) => void
  /** keep what each seat did (SeatStats) and what was offered */
  stats?: boolean
  /** with stats: count each seat's Power over its first this many own turns (SeatStats.pwE; no random numbers used) */
  early?: number
  /** with stats: also the per-turn series and keyword counts (SeatStats.size…kw). Never calls the generator. */
  trace?: boolean
  /** keep the room as it ended */
  keepEnd?: boolean
  /** keep the whole log (default true; the pool turns it off) */
  keepLog?: boolean
  /** the room as dealt (heroes named included) made into the one the game starts from (a practice game); not with `from` */
  prepare?: (st: DcState) => DcState
  /** carry on from this room instead of dealing (the search oracle's rollouts); with `maxTurns`, stop after that many more turns */
  from?: DcState
  maxTurns?: number
  /** the seat each bot takes, instead of the rotation by game: bots[botAt[seat]] */
  botAt?: number[]
  /** record the scores once this many rounds have been played (GameRecord.snap) */
  snapRound?: number
  /** the balance suite's trace: every seat's Victory Points at the end of each round (GameRecord.curve). Reads the room, draws no
   *  random numbers: the game is the same with it on or off */
  curve?: boolean
  /** with `curve`: also the win chance of each seat from this net at the end of each round (GameRecord.odds; ml/odds.ts) */
  oddsNet?: Net
  /** keep the room as dealt (GameRecord.start), for the opening features */
  keepStart?: boolean
  /** replay the same deal with the bots' own choices drawn differently (deal-luck measure): 0 is the plain game */
  salt?: number
}

const REPRO_LOG = 20

/** Every card in the room wherever it is, a War of Light commander aside (it waits beside its player until called). */
export function allCards(st: DcState): string[] {
  const out = [...st.mainDeck, ...st.lineUp.filter(Boolean), ...st.kicks, ...st.weaknesses, ...st.superVillains, ...st.destroyed,
    ...(st.transformZone ?? []), ...(st.wlHoard ?? []), ...agesCards(st), ...(st.srMirages ?? []), ...(st.wlbBottle ?? [])]
  for (const id of st.seatOrder) {
    const p = st.players[id]
    out.push(...ownedCards(p), ...(p.dealt ?? []).filter(c => c.includes('#')), ...(p.srReserve ?? []))
  }
  if (st.turn) out.push(...st.turn.played, ...st.turn.borrowed.filter(b => !b.control).map(b => b.inst))
  // a commander or a Saltroad Boon waits beside its player, out of the count
  return out.filter(c => !c.startsWith('wlc') && !c.startsWith('srb'))
}

const normalizerOf = (_st: DcState) => normalizeDc

/** Firebase's copy of a value: no undefined, and empty lists and objects dropped. */
function throughFirebase(v: unknown): unknown {
  if (Array.isArray(v)) { const a = v.map(throughFirebase).filter(x => x !== undefined); return a.length ? a : undefined }
  if (v && typeof v === 'object') {
    const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, throughFirebase(x)]).filter(([, x]) => x !== undefined))
    return Object.keys(o).length ? o : undefined
  }
  return v === null ? undefined : v
}

/** Nothing, as Firebase stores it: missing, null, an empty list or object (the engine reads lists through arr()). */
const isEmpty = (v: unknown) => v === undefined || v === null || (Array.isArray(v) && !v.length) || (!!v && typeof v === 'object' && !Object.keys(v).length)
/** A list of slots without its empty slots at the end (normalizeDc pads the Line-Up to its size with ''). */
const trimSlots = (v: unknown[]) => { let n = v.length; while (n && v[n - 1] === '') n--; return n === v.length ? v : v.slice(0, n) }

/** Where two plain JSON values first differ (key order aside, and nothing as Firebase stores it the same as an empty
 *  list or object), or null when they're the same. */
export function firstDiff(a: unknown, b: unknown, path = ''): string | null {
  if (a === b) return null
  if (Array.isArray(a)) a = trimSlots(a)
  if (Array.isArray(b)) b = trimSlots(b)
  if (isEmpty(a) && isEmpty(b)) return null
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${path || '.'}: length ${a.length} vs ${b.length}`
    for (let i = 0; i < a.length; i++) { const d = firstDiff(a[i], b[i], `${path}[${i}]`); if (d) return d }
    return null
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const ra = a as Record<string, unknown>, rb = b as Record<string, unknown>
    for (const k of new Set([...Object.keys(ra), ...Object.keys(rb)])) {
      // an answer's `none` only keeps an empty answer from being dropped; it's read back as { cards: [] }
      if (k === 'none' && /answers\.[^.]+$/.test(path)) continue
      if (ra[k] === undefined && rb[k] === undefined) continue
      const d = firstDiff(ra[k], rb[k], `${path}.${k}`)
      if (d) return d
    }
    return null
  }
  return `${path || '.'}: ${JSON.stringify(a)?.slice(0, 80)} vs ${JSON.stringify(b)?.slice(0, 80)}`
}

/** The state as another phone reads it back, against the state itself: where they differ, or null. */
export function roundTripDiff(st: DcState): string | null {
  // what Firebase holds, against what the reading phone makes of it (an empty list or object read back where nothing
  // was stored is the same; something lost or changed is not)
  const stored = throughFirebase(JSON.parse(JSON.stringify(st)))
  const back = normalizerOf(st)(stored)
  return firstDiff(stored, JSON.parse(JSON.stringify(back)))
}

/** The invariants every state keeps once the turns have begun: no card in two places, the count unchanged, no
 *  negative Power. `count` is the cards there were when the first turn began (null before). */
export function checkState(st: DcState, count: number | null): { kind: IssueKind; message: string } | null {
  const all = allCards(st)
  const seen = new Set<string>()
  const dup = all.filter(c => (seen.has(c) ? true : (seen.add(c), false)))
  if (dup.length) return { kind: 'duplicate', message: `in two places: ${[...new Set(dup)].slice(0, 5).join(', ')}` }
  if (count !== null && all.length !== count) return { kind: 'conservation', message: `${all.length} cards, ${count} when the first turn began` }
  if (st.turn && st.turn.power < 0) return { kind: 'negativePower', message: `${st.turn.pid} has ${st.turn.power} Power` }
  return null
}

function shuffled<T>(xs: readonly T[], rng: Rng): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

const whyEnded = (st: DcState): EndReason => (!st.superVillains.length ? 'superVillains' : st.mainDeck.length < 1 ? 'mainDeck' : 'other')

/** Keyword counts by seat from a whole game's log (SeatStats.kw). */
function traceKeywords(log: readonly DcLogEntry[], seats: string[], stats: SeatStats[]) {
  let turnNo = 0
  const cycled = new Set<number>()
  for (const e of log) {
    if (e.kind === 'turn') { turnNo += 1; continue }
    const i = e.by ? seats.indexOf(e.by) : -1
    if (i < 0) continue
    const kw = stats[i].kw!
    const bump = (k: string, n = 1) => { kw[k] = (kw[k] ?? 0) + n }
    switch (e.kind) {
      case 'madness': bump('madness'); break
      case 'replay': bump('replay'); break
      case 'rebirth': bump('rebirth'); break
      case 'surveil': bump('surveil'); bump('surveilBinned', e.count ?? 0); break
      case 'sweep': if (!cycled.has(turnNo)) { cycled.add(turnNo); bump('cycle') } break
      case 'gain': if (e.from === 'weakness') bump('weaknessGain'); break
      case 'discard': bump(e.from === 'deck' ? 'milled' : 'discarded'); break
      case 'keyword': if (e.note) bump(`kw:${e.note}`); break
      case 'take':
        if (e.source) bump('dredgeTake')
        else if (e.from === 'crypt') bump(e.to ? 'resurrectFoe' : 'resurrectOwn')
        break
      case 'destroy': {
        if (e.from === 'lineUp' || e.from === 'mainDeck' || !e.card) break
        if (e.source) {
          const c = cardOf(e.card)
          bump(c.type === 'starter' || c.type === 'weakness' ? 'dredgeJunk' : c.blBack ? 'dredgeBL' : 'dredgeReal')
        } else bump('aimed')
        break
      }
      default: break
    }
  }
}

export function runGame(o: RunOptions): GameRecord {
  const game = o.game ?? 0
  const seed = dealSeed(o.seed, game)
  const rng: Rng = policyRng(o.seed + (o.salt ?? 0) * 104729, game)
  const bots = Array.isArray(o.bots) ? o.bots : [o.bots]
  const moveCap = o.moveCap ?? 12000
  const noBuyTurns = o.noBuyTurns ?? 80
  const every = o.roundTripEvery ?? 1
  const checkEvery = o.checkEvery ?? 1
  const answerFirst = o.answerFirst ?? 0.5

  const lobby = lobbyFor(o.set, o.players, o.setup)
  // the bots' name for the set (Lantern Ages is War of Light's mode)
  const botSet: BotSet = o.set === 'wolAges' || o.set === 'forge' ? 'wol' : o.set
  let snap: DcScore[] | undefined
  const curve: number[][] = [], odds: number[][] = []
  const seats = [...lobby.seatOrder]
  // the bots take turns at the seats, game by game, so the first seat's edge is shared out evenly between them
  // (more bots than seats: a seeded draw of who sits, so every pairing comes up in time)
  const sitting = bots.length > seats.length ? shuffled(bots, policyRng(o.seed + 7919, game)).slice(0, seats.length) : bots
  const botOf0 = (pid: string) => botOf(pid).name
  const botOf = (pid: string) => (o.botAt ? bots[o.botAt[seats.indexOf(pid)] % bots.length] : sitting[(seats.indexOf(pid) + game) % sitting.length])
  const log: DcLogEntry[] = []
  const lineUpSeen: Record<string, number> = {}
  const issues: Issue[] = []
  const answerFallbacks: string[] = []
  const lastMoves: string[] = []
  let lastN = 0
  let moves = 0
  let count: number | null = null
  let quietTurns = 0
  let ended: EndReason | null = null

  const track = newTracker()
  let st = o.from ?? startDc(lobby, seed) as DcState
  // heroes named for the seats (a measurement of one hero, or a hero against the field): dealt before the first move
  if (!o.from && o.setup?.heroes) seats.forEach((pid, i) => { const h = o.setup!.heroes![i]; if (h) st.players[pid].hero = h })
  if (!o.from && o.prepare) st = o.prepare(st)
  const firstSeat = Math.max(0, seats.indexOf(st.turn?.pid ?? seats[0]))
  const startState = st
  const startTurn = st.turnCount ?? 0
  const tr = !!o.trace
  const stats: SeatStats[] | null = o.stats ? seats.map(() => ({ turns: 0, peakPower: 0, peakDraws: 0, peakMoves: 0, powerTotal: 0, draws: 0, buys: [], called: -1, conds: {},
    ...(o.early ? { pwE: 0 } : {}),
    ...(tr ? { size: [], junk: [], pw: [], hand0: [], declined: {}, seen: {}, kw: {} } : {}) } as SeatStats)) : null
  const offered: Record<string, number> = {}
  let cur = { pid: '', power: 0, draws: 0, moves: 0, seen: new Set<string>(), seenX: new Set<string>() }
  const closeTurn = () => {
    if (!stats || !cur.pid) return
    const x = stats[seats.indexOf(cur.pid)]
    if (tr) { x.pw!.push(cur.power); for (const id of cur.seenX) x.seen![id] = (x.seen![id] ?? 0) + 1 }
    if (o.early && x.turns < o.early) x.pwE = (x.pwE ?? 0) + cur.power
    x.turns += 1; x.powerTotal += cur.power; x.draws += cur.draws
    x.peakPower = Math.max(x.peakPower, cur.power); x.peakDraws = Math.max(x.peakDraws, cur.draws); x.peakMoves = Math.max(x.peakMoves, cur.moves)
    for (const id of cur.seen) offered[id] = (offered[id] ?? 0) + 1
  }
  const condKey = (c: Record<string, unknown>) => ('mill' in c ? 'mill' : 'delirium' in c ? 'delirium' : 'tithe' in c ? 'tithe' : 'mem' in c && c.mem === 'discHand' && Number(c.min ?? 1) >= 2 ? 'two' : 'other')
  const fail = (kind: IssueKind, message: string) => {
    issues.push({ kind, message, set: o.set, players: o.players, seed: o.seed, game, dealSeed: seed, move: moves, lastMoves: lastMoves.slice(-10), lastLog: log.slice(-REPRO_LOG) })
    ended = kind === 'moveCap' || kind === 'noBuy' ? 'stall' : 'error'
  }
  const take = (s: DcState) => {
    for (const e of s.log) {
      if (e.n <= lastN) continue
      log.push(e)
      lastN = e.n
      if (e.kind === 'turn') quietTurns += 1
      if (e.kind === 'buy' || e.kind === 'defeat') quietTurns = 0
      if (stats) {
        if (e.kind === 'turn') {
          closeTurn(); cur = { pid: e.by, power: 0, draws: 0, moves: 0, seen: new Set(), seenX: new Set() }
          const q = tr ? s.players[e.by] : null
          if (q) {
            const x = stats[seats.indexOf(e.by)]
            const cyc = [...q.deck, ...q.hand, ...q.discard, ...(s.turn?.pid === e.by ? s.turn.played : [])]
            x.size!.push(cyc.length)
            x.junk!.push(cyc.filter(c => { const t = cardOf(c).type; return t === 'starter' || t === 'weakness' }).length)
            x.hand0!.push(q.hand.length)
          }
        }
        else if (e.kind === 'draw' && e.by === cur.pid) cur.draws += e.count ?? 1
        // the choice can be answered after the turn's other effects, so it isn't tied to whose turn it is
        else if (e.kind === 'spoils' && e.card && seats.includes(e.by)) (stats[seats.indexOf(e.by)].spoils ??= []).push([baseId(e.card), e.note === 'weapon' ? 1 : 0])
        else if ((e.kind === 'buy' || e.kind === 'defeat') && e.by === cur.pid) {
          const x = stats[seats.indexOf(e.by)]
          x.buys.push([x.turns + 1, e.kind === 'defeat' ? 'sv' : e.from === 'kick' ? 'vp' : e.card ? baseId(e.card) : '?', Math.max(cur.power, (s.turn?.power ?? 0) + (s.turn?.spent ?? 0))])
        }
      }
    }
    const turn = s.turnCount ?? 0
    for (const c of s.lineUp) if (c && lineUpSeen[c] === undefined) lineUpSeen[c] = turn
  }
  take(st)
  const led = o.ledger ? new Ledger(seats) : null
  led?.begin(st)
  if (o.trimLog) st = trimLog(st)

  while (st.phase === 'playing' && !ended) {
    if (o.maxTurns !== undefined && (st.turnCount ?? 0) - startTurn >= o.maxTurns) break
    if (moves >= moveCap) { fail('moveCap', `no end after ${moves} moves`); break }
    if (quietTurns > noBuyTurns) { fail('noBuy', `${quietTurns} turns with nothing bought or defeated`); break }
    // every answer is in but nothing has carried on (an attack answered while the turn's player was busy): the turn's
    // phone settles it, as the screen does
    const settled = waitingOn(st).length ? null : led ? led.during(() => settleDc(st)) : settleDc(st)
    if (settled) { lastMoves.push('settle'); st = settled; moves += 1; take(st); led?.after(st); o.onState?.(st); if (o.trimLog) st = trimLog(st); continue }
    const waiting = waitingOn(st)
    const turnPid = st.turn?.pid
    const turnCan = !!turnPid && canAct(st, turnPid)
    // the turn's player with nothing to do but wait (End turn waits for an attack being answered) answers nothing
    const legal = turnCan ? legalMoves(st, turnPid) : []
    let move: Move
    // a bot that looks ahead with the engine plans its own move; 'wait': it wants nothing until the others have answered
    const planned = turnCan && legal.length ? botOf(turnPid).plan?.(st, turnPid, legal, rng) ?? null : null
    if (waiting.length && (!legal.length || planned === 'wait' || rng() < answerFirst)) {
      const pid = waiting[0]
      const found = promptOf(st, pid)
      if (!found) { fail('stuck', `waiting on ${pid}, who has no prompt`); break }
      move = { kind: 'answer', pid, answer: botOf(pid).answerAt?.(st, pid, found.prompt, rng) ?? botOf(pid).answer(viewOf(st, pid, botSet), found.prompt, rng) }
      track.answered(botOf(pid).name, found.prompt, move.answer.cards, pid)
    } else if (turnCan) {
      if (!legal.length) { fail('stuck', `${turnPid} can act but has no legal move (attack track: ${JSON.stringify(st.bg).slice(0, 200)})`); break }
      move = agesBotMove(st, turnPid, planned && planned !== 'wait' ? planned : botOf(turnPid).move(viewOf(st, turnPid, botSet), legal, rng))
      track.decided(botOf(turnPid).name, botSet, legal, move, turnPid)
      if (led && move.kind === 'buy') led.chose(st, turnPid, move.buy, legal.flatMap(m => (m.kind === 'buy' ? [m.buy] : [])))
      if (stats) {
        for (const m of legal) if (m.kind === 'buy' && m.buy.from === 'lineUp') cur.seen.add(baseId(m.buy.inst))
        const x = stats[seats.indexOf(turnPid)]
        if (tr) {
          const here = new Set<string>()
          for (const m of legal) if (m.kind === 'buy') here.add(m.buy.from === 'lineUp' ? baseId(m.buy.inst) : m.buy.from === 'crypt' ? `crypt:${baseId(m.buy.inst)}` : m.buy.from === 'kick' ? 'vp' : 'sv')
          for (const id of here) { cur.seenX.add(id); if (move.kind === 'end') x.declined![id] = (x.declined![id] ?? 0) + 1 }
        }
        if (move.kind === 'ability' && move.key.startsWith('call:') && x.called < 0) x.called = x.turns + 1
        const inst = move.kind === 'play' ? move.inst : move.kind === 'ability' && move.key.startsWith('undying:') ? move.key.slice(8) : ''
        for (const op of (inst ? cardOf(inst).wl?.fx : undefined) ?? []) {
          if (op.k !== 'if') continue
          const r = (x.conds[condKey(op.c as Record<string, unknown>)] ??= [0, 0])
          r[1] += 1
          if (wolHolds(st, turnPid, inst, op.c)) r[0] += 1
        }
      }
    } else { fail('stuck', `nobody can act and no prompt is waiting`); break }

    lastMoves.push(describeMove(move))
    let next: DcState | null
    try {
      const cur0 = st
      next = led ? led.during(() => applyMove(cur0, move)) : applyMove(st, move)
      // a policy's answer the engine refused: the plainest answer instead (the policy's fault, not the engine's)
      if (!next && move.kind === 'answer') {
        const found = promptOf(st, move.pid)!
        answerFallbacks.push(move.pid)
        const fb: Move = { ...move, answer: defaultAnswer(found.prompt) }
        next = led ? led.during(() => applyMove(cur0, fb)) : applyMove(st, fb)
        if (!next) { fail('answerRefused', `even the default answer was refused: ${JSON.stringify(found.prompt).slice(0, 300)}`); break }
      }
    } catch (e) { fail('throw', e instanceof Error ? e.message : String(e)); break }
    if (!next) { fail('refused', `the engine refused a legal move: ${describeMove(move)}`); break }
    track.moved(botOf(move.pid).name, st, next, move.pid)
    st = next
    moves += 1
    if (stats && st.turn && st.turn.pid === cur.pid) { cur.moves += 1; cur.power = Math.max(cur.power, st.turn.power + (st.turn.spent ?? 0)) }
    o.onState?.(st)
    take(st)
    led?.after(st)
    if (o.snapRound && !snap && st.phase === 'playing' && (st.turnCount ?? 0) > o.snapRound * seats.length) snap = scoresOf(st)
    if (o.curve && st.phase === 'playing' && (st.turnCount ?? 0) > (curve.length + 1) * seats.length) {
      const sc = scoresOf(st)
      curve.push(seats.map(pid => sc.find(x => x.pid === pid)?.vp ?? 0))
      if (o.oddsNet) { const w = winSharesOf(o.oddsNet, st); odds.push(w ?? seats.map(() => 1 / seats.length)) }
    }

    if (checkEvery && count === null && st.turn) count = allCards(st).length
    if (checkEvery && (moves % checkEvery === 0 || st.phase !== 'playing')) {
      const bad = checkState(st, count)
      if (bad) { fail(bad.kind, bad.message); break }
    }
    if (every && moves % every === 0) {
      const d = roundTripDiff(st)
      if (d) { fail('roundTrip', `not the same through Firebase at ${d}`); break }
    }
    if (o.trimLog) st = trimLog(st)
  }

  track.fromLog(log, botOf0)
  closeTurn()
  // a Dredge card owned at the end and never used
  for (const pid of seats) {
    const q = st.players[pid]
    if (![...q.deck, ...q.hand, ...q.discard].some(c => cardOf(c).wl?.dredge)) continue
    track.add(botOf0(pid), 'dredgeOwnedNoUse', 1, log.some(e => e.kind === 'take' && e.by === pid && e.source) ? 0 : 1, pid)
  }
  if (stats && tr) traceKeywords(log, seats, stats)
  const scores = st.scores ?? []
  return {
    set: o.set, players: o.players, seed: o.seed, game, dealSeed: seed, seats,
    policies: seats.map(pid => botOf(pid).name),
    heroes: seats.map(pid => st.players[pid].hero),
    winners: st.phase === 'ended' ? st.winners ?? [] : [],
    scores, turns: st.turnCount ?? 0, moves,
    endReason: ended ?? (st.phase === 'ended' ? whyEnded(st) : 'error'),
    log: o.keepLog === false ? [] : log, lineUpSeen, issues, answerFallbacks, behaviour: track.behaviour, firstSeat,
    seatBehaviour: seats.map(pid => track.bySeat[pid] ?? {}),
    ...(stats ? { stats, offered } : {}), ...(o.keepEnd ? { end: st } : {}), ...(snap ? { snap } : {}),
    ...(o.keepStart ? { start: startState } : {}),
    ...(o.curve ? { curve, ...(o.oddsNet ? { odds } : {}) } : {}),
    ...(led ? { ledger: led.finish(st, st.phase === 'ended' ? st.winners ?? [] : [], scores) } : {}),
  }
}
