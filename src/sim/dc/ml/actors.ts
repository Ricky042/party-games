// War of Light ML bot (docs/ml.md): actors. A worker plays a chunk of games and writes every decision the learner
// seats faced to a shard (shard.ts), with the value targets filled in when each game ends.
//   self    the net at every seat, or at the seats a lineup names 'learner' (the rest other bots: snapshots, Master...),
//           playing from its odds: self-play trajectories (stage c). A stalled game is kept, every share 0, so stalling
//           can't hide a lost game from the learner.
//   bc      Master at every seat, each decision labelled with Master's option: behaviour cloning (stage b)
//   dagger  the net acts on a share of the decisions (1 − beta) and Master labels them all (stage b's second half)
// A self-mode task may be practice (practice.ts): lineup[0] is the practice seat, with its deal and forced moves.
// A game with an engine error, or with a learner's answer refused (what was played isn't what was recorded), is dropped.
// `set`: War of Light, or the base set (encode.ts's card spaces); Master is the set's own, and practice is War of Light's.
import { botOf, loadNet, netFrom } from '../bots'
import { runGame, type EndReason, type IssueKind } from '../runGame'
import type { MlSet } from '../../../utils/dc/ml/encode'
import { randomWeights, type Net } from '../../../utils/dc/ml/net'
import { netBot, netChooser, type Step } from '../../../utils/dc/ml/netBot'
import { biasOf, styleOfSpec, type StyleSpec } from '../../../utils/dc/ml/styles'
import { BASE_PRACTICE, heroSeat, practiceForcer, practiceStart, type Practice, type PracticeKind } from './practice'
import { ShardWriter } from './shard'
import { teacherBot, type TeacherStats } from './teacher'

export type ActorMode = 'self' | 'bc' | 'dagger'

export interface ActorTask {
  ml: 'actors'
  id?: number
  set: MlSet
  mode: ActorMode
  players: number
  seed: number
  from: number
  to: number
  /** the pool's timeout message reads these */
  bots: string[]
  /** a weights file, else a fresh net from netSeed */
  weights?: string
  netSeed?: number
  temperature?: number
  beta?: number
  /** self mode: one bot a seat, 'learner' or a sim name (bots.ts), taking turns at the seats game by game; none: the
   *  learner at every seat */
  lineup?: string[]
  /** self mode: the learner's buys are nudged towards a style (a rival's step) */
  style?: StyleSpec
  /** self mode: every game is practice, the seat of lineup[0] (a learner) the practice seat */
  practice?: Practice
  /** shard file prefix (a folder and a name start); none: play only, write nothing (the refusal gate) */
  out?: string
  moveCap?: number
  /** more for the shards' headers */
  meta?: Record<string, unknown>
}

/** One game as it went: the bots by seat and each seat's win share. `p`: a practice game's kind, its practice seat
 *  heroSeat(n, g). `e`: the engine of an engine practice game. */
export interface GameLine { n: number; g: number; b: string[]; w: number[]; end: EndReason; turns: number; p?: PracticeKind; e?: string }

export interface ActorRow {
  games: number
  /** decisions the learner seats made (or Master labelled), kept or not */
  decisions: number
  /** games a learner seat won a share of, summed */
  share: number
  learnerSeats: number
  turns: number
  moves: number
  ms: number
  issues: Partial<Record<IssueKind, number>>
  firstIssue?: string
  files: string[]
  teacher?: TeacherStats
  /** every game played, dropped ones too */
  lines: GameLine[]
  /** games dropped because a learner's answer was refused */
  fallbacks: number
  /** answers the net gave up on (no allowed count reachable), their decisions forgotten */
  gaveUp: number
}

const netCache = new Map<string, Net>()
function netOf(t: ActorTask): Net {
  if (t.weights) return loadNet(t.weights)
  const key = `seed:${t.netSeed ?? 1}`
  let n = netCache.get(key)
  if (!n) { n = netFrom(randomWeights(t.netSeed ?? 1)); netCache.set(key, n) }
  return n
}

/** Play an actor task in this process. */
export function playActors(t: ActorTask): ActorRow {
  const t0 = Date.now()
  const writer = t.out ? new ShardWriter(`${t.out}-${t.seed}-${t.players}p-${t.from}`, Infinity, { mode: t.mode, players: t.players, seed: t.seed, from: t.from, ...t.meta }) : null
  const row: ActorRow = { games: 0, decisions: 0, share: 0, learnerSeats: 0, turns: 0, moves: 0, ms: 0, issues: {}, files: [], lines: [], fallbacks: 0, gaveUp: 0 }
  const record = (s: Step) => { row.decisions += 1; writer?.add(s.d, s.chosen, s.logp, s.pid, s.src, s.bias) }
  const unrecord = (n: number) => { row.decisions -= n; row.gaveUp += 1; writer?.unrecord(n) }
  const stats: TeacherStats = { labelled: 0, dropped: 0, studentActs: 0 }
  const own = () => ({ name: 'learner', sample: true, temperature: t.temperature ?? 1, record, unrecord, ...(t.style ? { bias: biasOf(styleOfSpec(t.style)) } : {}) })
  const learner = t.mode === 'self'
    ? netBot(netOf(t), own())
    : teacherBot(botOf('master', t.set), { name: 'learner', record, stats, ...(t.mode === 'dagger' ? { student: netChooser(netOf(t)), beta: t.beta ?? 0.5 } : {}) })
  if (t.lineup && (t.mode !== 'self' || t.lineup.length !== t.players)) throw new Error(`actors: a lineup is one bot a seat, in self mode (${t.mode}, ${t.players}p, ${t.lineup.join(' ')})`)
  const bots = t.lineup ? t.lineup.map(s => (s === 'learner' ? learner : botOf(s, t.set))) : learner
  if (Array.isArray(bots) && bots.some(b => b !== learner && b.name === 'learner')) throw new Error('actors: only the learner may be called learner (use as=)')
  const practice = t.practice
  if (practice && t.lineup?.[0] !== 'learner') throw new Error('actors: a practice game has the learner first in its lineup')
  if (practice && t.set !== 'wol' && !BASE_PRACTICE.includes(practice.kind)) throw new Error(`actors: ${practice.kind} practice is War of Light's, not ${t.set}'s`)
  for (let g = t.from; g < t.to; g++) {
    // the practice seat is the learner with a forcer of its own, new each game (a lesson's buys are used up)
    const table = practice && Array.isArray(bots) ? [netBot(netOf(t), { ...own(), forcer: practiceForcer(practice, netOf(t)) }), ...bots.slice(1)] : bots
    // answerFirst 0: a planned move is always the one made, so what the learner recorded is what it did
    const rec = runGame({ set: t.set, players: t.players, seed: t.seed, game: g, bots: table, setup: { draft: false }, roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: t.moveCap ?? 12000,
      ...(practice ? { prepare: practiceStart(practice, heroSeat(t.players, g)) } : {}) })
    row.games += 1; row.turns += rec.turns; row.moves += rec.moves
    const share = (pid: string) => (rec.winners.includes(pid) ? 1 / rec.winners.length : 0)
    row.lines.push({ n: t.players, g, b: rec.policies, w: rec.seats.map(share), end: rec.endReason, turns: rec.turns,
      ...(practice ? { p: practice.kind, ...(practice.kind === 'engine' ? { e: practice.engine } : {}) } : {}) })
    const kind = rec.issues[0]?.kind
    if (kind) {
      row.issues[kind] = (row.issues[kind] ?? 0) + 1
      row.firstIssue ??= `${kind}: ${rec.issues[0].message} (seed ${t.seed} game ${g} ${t.players}p)`.slice(0, 300)
    }
    const fellBack = rec.answerFallbacks.some(pid => rec.policies[rec.seats.indexOf(pid)] === 'learner')
    if (fellBack) row.fallbacks += 1
    const stalled = rec.endReason === 'stall'
    // a stall counts against the learner in self-play; elsewhere (Master labelling) it would only teach the loop it was in
    if (fellBack || (kind && !(stalled && t.mode === 'self'))) { writer?.dropGame(); continue }
    rec.seats.forEach((pid, i) => { if (rec.policies[i] === 'learner') { row.learnerSeats += 1; row.share += share(pid) } })
    writer?.endGame(rec.seats, share, stalled ? 1 : 0)
  }
  const f = writer?.flush()
  if (f) row.files.push(f)
  if (t.mode !== 'self') row.teacher = stats
  row.ms = Date.now() - t0
  return row
}
