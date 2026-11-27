// War of Light ML bot (docs/ml.md): actors. A worker plays a chunk of games and writes every decision the learner
// seats faced to a shard (shard.ts), with the value targets filled in when each game ends.
//   self    the net at every seat (or beside --opp bots), playing from its odds: self-play trajectories (stage c)
//   bc      Master at every seat, each decision labelled with Master's option: behaviour cloning (stage b)
//   dagger  the net acts on a share of the decisions (1 − beta) and Master labels them all (stage b's second half)
import { botOf, loadNet } from '../bots'
import { runGame, type IssueKind } from '../runGame'
import { Net, randomWeights } from '../../../utils/dc/ml/net'
import { netBot, netChooser, type Step } from '../../../utils/dc/ml/netBot'
import { ShardWriter } from './shard'
import { teacherBot, type TeacherStats } from './teacher'

export type ActorMode = 'self' | 'bc' | 'dagger'

export interface ActorTask {
  ml: 'actors'
  id?: number
  set: 'wol'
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
  /** bots beside the learner (sim names); none: the learner at every seat */
  opp?: string[]
  /** shard file prefix (a folder and a name start); none: play only, write nothing (the refusal gate) */
  out?: string
  moveCap?: number
}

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
}

const netCache = new Map<string, Net>()
function netOf(t: ActorTask): Net {
  if (t.weights) return loadNet(t.weights)
  const key = `seed:${t.netSeed ?? 1}`
  let n = netCache.get(key)
  if (!n) { n = new Net(randomWeights(t.netSeed ?? 1)); netCache.set(key, n) }
  return n
}

/** Play an actor task in this process. */
export function playActors(t: ActorTask): ActorRow {
  const t0 = Date.now()
  const writer = t.out ? new ShardWriter(`${t.out}-${t.seed}-${t.players}p-${t.from}`, Infinity, { mode: t.mode, players: t.players, seed: t.seed, from: t.from }) : null
  let steps = 0
  const record = (s: Step) => { steps += 1; writer?.add(s.d, s.chosen, s.logp, s.pid) }
  const stats: TeacherStats = { labelled: 0, dropped: 0, studentActs: 0 }
  const learner = t.mode === 'self'
    ? netBot(netOf(t), { name: 'learner', sample: true, temperature: t.temperature ?? 1, record })
    : teacherBot(botOf('master', 'wol'), { name: 'learner', record, stats, ...(t.mode === 'dagger' ? { student: netChooser(netOf(t)), beta: t.beta ?? 0.5 } : {}) })
  const opp = (t.opp ?? []).map(s => botOf(s, 'wol'))
  const bots = opp.length ? [learner, ...Array.from({ length: t.players - 1 }, (_, i) => opp[i % opp.length])] : learner
  const row: ActorRow = { games: 0, decisions: 0, share: 0, learnerSeats: 0, turns: 0, moves: 0, ms: 0, issues: {}, files: [] }
  for (let g = t.from; g < t.to; g++) {
    const rec = runGame({ set: 'wol', players: t.players, seed: t.seed, game: g, bots, setup: { draft: false }, roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: t.moveCap ?? 12000 })
    row.games += 1; row.turns += rec.turns; row.moves += rec.moves
    if (rec.issues.length) {
      const k = rec.issues[0].kind
      row.issues[k] = (row.issues[k] ?? 0) + 1
      row.firstIssue ??= `${k}: ${rec.issues[0].message} (seed ${t.seed} game ${g} ${t.players}p)`.slice(0, 300)
      writer?.dropGame()
      continue
    }
    const share = (pid: string) => (rec.winners.includes(pid) ? 1 / rec.winners.length : 0)
    rec.seats.forEach((pid, i) => { if (rec.policies[i] === 'learner') { row.learnerSeats += 1; row.share += share(pid) } })
    writer?.endGame(rec.seats, share)
  }
  row.decisions = steps
  const f = writer?.flush()
  if (f) row.files.push(f)
  if (t.mode !== 'self') row.teacher = stats
  row.ms = Date.now() - t0
  return row
}
