// War of Light ML bot (docs/ml.md): the command line. Bundle it, then run the bundle (the workers fork it):
//   npx esbuild src/sim/dc/ml/cli.ts --bundle --platform=node --format=esm --outfile=sim-out/bundle/ml.mjs --log-level=warning
// Every command that plays games takes --set wol|base (War of Light by default): the set its games are of, Master's set,
// and the card space its nets and shards read (actors write that set's meta.json and cards.bin in the run's folder).
// --pool balanced deals War of Light as War of Light Balanced (the rework's rules and cards).
//   node sim-out/bundle/ml.mjs actors --run <name> --mode self|bc|dagger [--games 1000] [--players 2,3,4] [--workers 18]
//        [--weights <file> | --net-seed 1] [--beta 0.5] [--temp 1] [--no-write] [--seed 1] [--chunk 10]
//     writes sim-out/ml/<run>/traj/*.wls, status.json and progress.md; one pool of workers takes the chunks in order,
//     and a file named STOP in the run's folder ends it after those being played
//   node sim-out/bundle/ml.mjs actors --plan <plan.json> [--workers 18]
//     one league iteration: self-play with the plan's line-ups, into the plan's folder (and games.jsonl, a line a game).
//     A task may be practice (practice.ts): status.json counts its seat in byBot as 'practice' and each kind in `practice`
//     (engine practice as engine:<name>)
//   node sim-out/bundle/ml.mjs eval --cand <bot> [--vs master | --field "<bot>|<bot>|..."] [--players 2,3,4]
//        [--games 300,600,300] [--workers 18] [--seed 9001] [--out <file.json>] [--detail 2] [--rows <rows.jsonl>]
//        [--per] [--sprt 30 [--max-games 3000]]
//     the candidate at one seat a game (each seat in turn), the rest the opponent; prints the share, edge and Elo per
//     count and pooled; --sprt plays batches until the sequential test of that many Elo decides. --field: the other
//     seats are drawn from several bots a 10-game chunk at a time (field.ts), the same for the same --seed; --per: the
//     json also lists [players, game, the candidate's share] for every game, to pair two runs on the same deals
//   node sim-out/bundle/ml.mjs habits --cand <bot> [--players 4,5] [--games 200,200] [--seed 4401] [--workers 18]
//        --out <dir> [--prev <habits.json>] [--base <habits.json>]
//   node sim-out/bundle/ml.mjs habits --trend <habits.jsonl> --out <habits-trend.md>
//     the habit checklist (habits.ts) over self-play games of one bot: habits.json and habits.md, beside the champion
//     before (--prev) and the starting net (--base) when given
//   node sim-out/bundle/ml.mjs discover --rows <rows.jsonl> --cand <name> [--min 40] (--out <lifts.json> | --vs <name> --md <file.md>)
//     from an eval's rows (--detail 2): --out, the cards the candidate's seats did best and worst with; --md, a
//     discovery report's body (discover.ts): how it plays beside --vs, what it buys more of, its commanders, cards, pairs
//   node sim-out/bundle/ml.mjs style --rows <rows.jsonl> --cand <name> [--vs master] [--prev <style.json>] --out <dir>
//     how the candidate played in an eval run with --detail 2 (style.json and style.md)
// Every command here plays its nets on the faster maths, the same numbers (utils/dc/ml/fastNet.ts). The environment
// variable WOL_NET_ENGINE=plain turns that off (ts: its TypeScript kernel in place of WebAssembly).
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { botOf, setNetMaker } from '../bots'
import { chunks, playTask, runPool, type Row, type Task } from '../pool'
import { playActors, type ActorMode, type ActorRow, type ActorTask } from './actors'
import { FIELD_CHUNK, drawField, missingModel } from './field'
import { addSums, habitsMd, habitsTrendMd, type Habits } from './habits'
import { playHabits, type HabitsTask } from './habitsRun'
import { cardLifts, discoveryMd } from './discover'
import { cardOf } from '../../../utils/dcLogic'
import { heroSeat, type Practice } from './practice'
import { pooled, render, sprtCells, summarize, type EvalCell, type Sprt } from './evalStats'
import { styleMd, styleOf, type Style } from './style'
import type { StyleSpec } from '../../../utils/dc/ml/styles'
import type { MlSet } from '../../../utils/dc/ml/encode'
import { engineOf, netWith } from '../../../utils/dc/ml/fastNet'
import { writeMeta } from './dump'

const argv = process.argv.slice(2)
const arg = (k: string, d: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d }
const flag = (k: string) => argv.includes(`--${k}`)
const nums = (s: string) => s.split(',').filter(Boolean).map(Number)
/** --set: the set the games are of (War of Light by default) */
function setArg(): MlSet {
  const s = arg('set', 'wol')
  if (s !== 'wol' && s !== 'base') throw new Error(`ml: --set wol or base, not ${s}`)
  return s
}
/** --pool balanced: War of Light's games dealt as War of Light Balanced (setups.ts reads it, and the workers inherit it
 *  through WOL_POOL); meta.json says so, and the league checks it against its config's "pool" */
{
  const pool = arg('pool', 'wol')
  if (pool !== 'wol' && pool !== 'balanced') throw new Error(`ml: --pool wol or balanced, not ${pool}`)
  if (pool === 'balanced' && setArg() !== 'wol') throw new Error('ml: --pool balanced deals War of Light only')
}

// before any net is made, here and in each worker (they run this file too)
const engine = engineOf(process.env.WOL_NET_ENGINE)
setNetMaker(w => netWith(w, engine))

if (flag('worker')) {
  process.on('message', (t: Task | ActorTask | HabitsTask | 'bye') => {
    if (t === 'bye') process.exit(0)
    try {
      const ml = (t as ActorTask | HabitsTask).ml
      const rows = ml === 'actors' ? [playActors(t as ActorTask)] : ml === 'habits' ? [playHabits(t as unknown as HabitsTask)] : playTask(t as Task)
      process.send!({ id: t.id, rows })
    } catch (e) { process.send!({ id: t.id, rows: [], error: e instanceof Error ? `${e.message}\n${e.stack}` : String(e) }) }
  })
} else {
  const cmd = argv[0]
  const run = cmd === 'actors' ? actors : cmd === 'eval' ? evaluate : cmd === 'habits' ? habits : cmd === 'discover' ? discover : cmd === 'style' ? style : null
  if (!run) { console.error('ml: actors | eval | habits | discover | style'); process.exit(2) }
  run().catch(e => { console.error(e); process.exit(1) })
}

/** A plan (the league's, ml/wolml/league.py): one iteration's games, who sits in each, and where they go. `style`: the
 *  learner's, in every game (a rival's step). */
interface Plan { iter: number; seed: number; set?: MlSet; weights: string; temp?: number; moveCap?: number; style?: StyleSpec; out: string; tasks: { players: number; from: number; to: number; lineup: string[]; practice?: Practice }[] }

// (a function, not a const: the command runs from above, before a const down here would exist)
function sha(b: Buffer | string) { return createHash('sha256').update(b).digest('hex').slice(0, 16) }

async function actors() {
  const workers = Number(arg('workers', '18'))
  if (argv.includes('--plan')) {
    const text = readFileSync(arg('plan', ''), 'utf8')
    const p = JSON.parse(text) as Plan
    const set = p.set ?? setArg()
    const weightsSha = sha(readFileSync(p.weights))
    const temperature = p.temp ?? 1
    mkdirSync(join(p.out, 'traj'), { recursive: true })
    const tasks: ActorTask[] = p.tasks.map(t => ({ ml: 'actors', set, mode: 'self', seed: p.seed, bots: t.lineup, players: t.players, from: t.from, to: t.to, lineup: t.lineup,
      weights: p.weights, temperature, ...(p.style ? { style: p.style } : {}), ...(t.practice ? { practice: t.practice } : {}), moveCap: p.moveCap ?? 5000, out: join(p.out, 'traj', 'self'), meta: { iter: p.iter, weightsSha, temp: temperature, sample: true } }))
    await runActors(tasks, p.out, set, 'self', workers, { iter: p.iter, planSha: sha(text), weightsSha }, join(p.out, 'games.jsonl'))
    return
  }
  const name = arg('run', 'scratch')
  const dir = join('sim-out/ml', name)
  const mode = arg('mode', 'self') as ActorMode
  const counts = nums(arg('players', '2,3,4'))
  const games = Number(arg('games', '1000'))
  const seed = Number(arg('seed', '1'))
  const size = Number(arg('chunk', '10'))
  const write = !flag('no-write')
  const weights = argv.includes('--weights') ? arg('weights', '') : undefined
  const set = setArg()
  const base: Omit<ActorTask, 'from' | 'to' | 'players'> = {
    ml: 'actors', set, mode, seed, bots: [mode], ...(weights ? { weights } : { netSeed: Number(arg('net-seed', '1')) }),
    temperature: Number(arg('temp', '1')), beta: Number(arg('beta', '0.5')),
    ...(write ? { out: join(dir, 'traj', mode) } : {}), moveCap: Number(arg('move-cap', '12000')),
  }
  const tasks = chunks(base as unknown as Omit<Task, 'from' | 'to' | 'players'>, counts, games, size) as unknown as ActorTask[]
  await runActors(tasks, dir, set, mode, workers, { run: name, set })
}

/** Play actor tasks over the workers, writing `dir`'s status.json as they come in. */
async function runActors(tasks: ActorTask[], dir: string, set: MlSet, mode: ActorMode, workers: number, extra: Record<string, unknown>, jsonl?: string) {
  writeMeta(dir, set)
  const total = { games: 0, decisions: 0, turns: 0, moves: 0, files: [] as string[], issues: {} as ActorRow['issues'], firstIssue: undefined as string | undefined,
    fallbacks: 0, gaveUp: 0, errors: 0, firstError: undefined as string | undefined,
    byPlayers: {} as Record<number, { games: number; share: number; seats: number }>, byBot: {} as Record<string, { seats: number; share: number }>,
    // practice games by kind (engine practice by engine too), with the practice seat's win shares summed, and the same in
    // fair shares (times the seats at its table), which pools the player counts
    practice: {} as Record<string, { games: number; share: number; fair: number }> }
  const labels = { labelled: 0, dropped: 0, studentActs: 0 }
  const of = tasks.reduce((a, t) => a + t.to - t.from, 0)
  // the time workers spent playing, and what the games of each kind and player count took (the league orders the next
  // iteration's tasks by it: ml/wolml/order.py)
  let busy = 0
  const costs: Record<string, { games: number; ms: number }> = {}
  const t0 = Date.now()
  let written = t0
  const status = (state: string) => {
    const s = (Date.now() - t0) / 1000
    const st = { state, ...extra, mode, games: total.games, of, tasks: tasks.length, decisions: total.decisions, files: total.files.length,
      gamesPerSec: +(total.games / s).toFixed(2), decisionsPerSec: Math.round(total.decisions / s), turnsPerGame: +(total.turns / Math.max(1, total.games)).toFixed(1),
      issues: total.issues, firstIssue: total.firstIssue, fallbacks: total.fallbacks, gaveUp: total.gaveUp, errors: total.errors, firstError: total.firstError,
      teacher: mode === 'self' ? undefined : labels, byPlayers: total.byPlayers, byBot: total.byBot, practice: total.practice, seconds: Math.round(s),
      // (chunks still being played aren't counted yet, so `utilisation` reads low until the run is done)
      busySec: Math.round(busy / 1000), utilisation: +(busy / 1000 / (workers * Math.max(0.001, s))).toFixed(3),
      costs: Object.fromEntries(Object.entries(costs).map(([k, c]) => [k, Math.round(c.ms / Math.max(1, c.games))])) }
    // written whole or not at all: a cut-off status.json would stop the league resuming. Windows refuses the rename
    // while something is reading the file, so then it is written in place
    const file = join(dir, 'status.json'), text = JSON.stringify(st, null, 1)
    writeFileSync(`${file}.tmp`, text)
    try { renameSync(`${file}.tmp`, file) } catch { writeFileSync(file, text) }
    written = Date.now()
    return st
  }
  let stopped = false
  const stop = () => (stopped ||= existsSync(join(dir, 'STOP')))
  // a line about every quarter of the games
  let mark = of / 4
  // a chunk that fails is counted and the rest play on: the caller decides how many errors are too many
  const failed = (message: string) => { total.errors += 1; total.firstError ??= message.slice(0, 600) }
  // one pool for every chunk: a worker takes the next as soon as it is free
  if (tasks.length) {
    await runPool(tasks as unknown as Task[], {
      workers,
      stop,
      onError: failed,
      onProgress: done => {
        if (done < mark) return
        while (mark <= done) mark += of / 4
        const st = status('running')
        console.log(`${st.games}/${st.of} games, ${st.gamesPerSec}/s, ${st.decisionsPerSec} decisions/s, ${st.turnsPerGame} turns a game, busy ${st.utilisation}, issues ${JSON.stringify(st.issues)}${st.errors ? `, ${st.errors} errors` : ''}`)
      },
      onRows: (t, rows) => {
        const r = rows[0] as unknown as ActorRow | undefined
        if (!r) return
        busy += r.ms
        const cost = (costs[`${(t as unknown as ActorTask).practice?.kind ?? 'plain'}/${t.players}p`] ??= { games: 0, ms: 0 })
        cost.games += r.games; cost.ms += r.ms
        total.games += r.games; total.decisions += r.decisions; total.turns += r.turns; total.moves += r.moves; total.files.push(...r.files)
        total.fallbacks += r.fallbacks; total.gaveUp += r.gaveUp
        for (const [k, v] of Object.entries(r.issues)) total.issues[k as keyof typeof total.issues] = (total.issues[k as keyof typeof total.issues] ?? 0) + (v ?? 0)
        total.firstIssue ??= r.firstIssue
        if (r.teacher) { labels.labelled += r.teacher.labelled; labels.dropped += r.teacher.dropped; labels.studentActs += r.teacher.studentActs }
        const bp = (total.byPlayers[t.players] ??= { games: 0, share: 0, seats: 0 })
        bp.games += r.games; bp.share += r.share; bp.seats += r.learnerSeats
        for (const line of r.lines) {
          // the practice seat is counted apart, so 'learner' stays the learner playing as it likes
          const mine = line.p ? heroSeat(line.n, line.g) : -1
          line.b.forEach((b, i) => { const x = (total.byBot[i === mine ? 'practice' : b] ??= { seats: 0, share: 0 }); x.seats += 1; x.share += line.w[i] })
          if (line.p) {
            const y = (total.practice[line.e ? `${line.p}:${line.e}` : line.p] ??= { games: 0, share: 0, fair: 0 })
            y.games += 1; y.share += line.w[mine]; y.fair += line.w[mine] * line.n
          }
        }
        if (jsonl && r.lines.length) appendFileSync(jsonl, r.lines.map(l => JSON.stringify(l)).join('\n') + '\n')
        if (Date.now() - written >= 5000) status('running')
      },
      // (the pool's own rejection only says again what onError has counted)
    }).catch(e => { if (!total.errors) failed(e instanceof Error ? e.message : String(e)) })
  }
  if (stopped) { status('stopped'); console.log('STOP found'); return }
  const st = status('done')
  appendFileSync(join(dir, 'progress.md'), `- ${new Date().toISOString().slice(0, 16)} actors ${mode}: ${st.games} games, ${st.decisions} decisions, ${st.files} shards, ${st.gamesPerSec} games/s, issues ${JSON.stringify(st.issues)}${st.errors ? `, ${st.errors} errors` : ''}\n`)
  console.log(JSON.stringify(st, null, 1))
}

async function evaluate() {
  const cand = arg('cand', '')
  if (!cand) throw new Error('eval: --cand <bot>')
  const vs = arg('vs', 'master')
  const counts = nums(arg('players', '2,3,4'))
  const gl = nums(arg('games', '300,600,300'))
  const seed = Number(arg('seed', '9001'))
  const workers = Number(arg('workers', '18'))
  const detail = Number(arg('detail', '0')) as Task['detail']
  // --sprt <elo>: play batches until the sequential test decides, or --max-games
  const sprt = argv.includes('--sprt') ? Number(arg('sprt', '30')) : null
  const maxGames = Number(arg('max-games', '3000'))
  const rowsOut = argv.includes('--rows') ? arg('rows', '') : ''
  // --field: several opponents in place of one, '|' between them
  const field = argv.includes('--field') ? arg('field', '').split('|').filter(Boolean) : null
  const others = field ?? [vs]
  for (const spec of [cand, ...others]) {
    const gone = missingModel(spec, existsSync)
    if (gone) throw new Error(`eval: no model file ${gone} for ${spec}`)
  }
  const set = setArg()
  const candName = botOf(cand, set).name
  const names = others.map(s => botOf(s, set).name)
  if (names.includes(candName)) throw new Error(`eval: the candidate and an opponent are both called ${candName} (use as=)`)
  if (new Set(names).size !== names.length) throw new Error(`eval: two bots of the field share a name (use as=): ${names.join(', ')}`)
  const vsName = field ? 'the field' : names[0]
  const base = (n: number) => ({ set, seed, bots: [cand, ...Array(n - 1).fill(vs) as string[]], ...(detail ? { detail } : {}) })
  // a field's opponents are drawn for each chunk of games
  const dealt = (tasks: Task[]) => (field ? tasks.map(t => ({ ...t, bots: [cand, ...drawField(field, seed, t.players, t.from / FIELD_CHUNK)] })) : tasks)
  const per: [number, number, number][] = []
  const wantPer = flag('per')
  const shares = new Map<number, number[]>()
  const issues: string[] = []
  const t0 = Date.now()
  if (rowsOut) { mkdirSync(dirname(rowsOut), { recursive: true }); writeFileSync(rowsOut, '') }
  const play = (tasks: Task[]) => runPool(dealt(tasks), {
    workers,
    ...(rowsOut ? { jsonl: rowsOut } : {}),
    onRows: (_t, rows) => {
      for (const r of rows as Row[]) {
        if (r.issue) { issues.push(r.issue); continue }
        const s = r.s.filter(x => x.b === candName).reduce((a, x) => a + x.w, 0)
        ;(shares.get(r.n) ?? shares.set(r.n, []).get(r.n)!).push(s)
        if (wantPer) per.push([r.n, r.g, s])
      }
    },
    onProgress: (d, t) => { if (d % 100 === 0 || d === t) process.stdout.write(`\r${d}/${t} games`) },
  })
  let test: Sprt | null = null
  if (sprt === null) {
    await play(counts.flatMap((n, i) => chunks(base(n), [n], gl[i] ?? gl[gl.length - 1], FIELD_CHUNK)))
  } else {
    // batches of about 200 games in the proportions of --games
    const weight = counts.map((_, i) => gl[i] ?? gl[gl.length - 1])
    const sum = weight.reduce((a, b) => a + b, 0)
    const batch = weight.map(w => Math.max(10, Math.round((200 * w) / sum / 10) * 10))
    const from = counts.map(() => 0)
    for (let played = 0; played < maxGames;) {
      await play(counts.flatMap((n, i) => chunks(base(n), [n], batch[i], FIELD_CHUNK, from[i])))
      counts.forEach((_, i) => { from[i] += batch[i] })
      played += batch.reduce((a, b) => a + b, 0)
      test = sprtCells(shares, sprt)
      console.log(`\r${played} games, LLR ${test.llr.toFixed(2)} in [${test.lower.toFixed(2)}, ${test.upper.toFixed(2)}]: ${test.verdict}`)
      if (test.verdict !== 'continue' || issues.length > 20) break
    }
  }
  process.stdout.write('\n')
  const cells: EvalCell[] = counts.map(n => summarize(shares.get(n) ?? [], n))
  const all = pooled(cells)
  const text = render(cells, candName, vsName)
  console.log(text)
  console.log(`pooled Elo ${all.elo.toFixed(0)} [${all.eloLo.toFixed(0)}, ${all.eloHi.toFixed(0)}]${test ? `, sequential test: ${test.verdict}` : ''}`)
  console.log(`${issues.length} issues${issues.length ? `: ${issues[0]}` : ''}; ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  const out = arg('out', '')
  if (out) {
    mkdirSync(dirname(out), { recursive: true })
    // whole or not at all: the league takes a file that is there as a finished test
    writeFileSync(`${out}.tmp`, JSON.stringify({ cand, ...(field ? { field } : { vs }), seed, cells, pooled: all, ...(test ? { sprt: test } : {}), table: text, issues: issues.length, firstIssue: issues[0], seconds: (Date.now() - t0) / 1000,
      // in order, whichever worker finished first
      ...(wantPer ? { per: per.sort((a, b) => a[0] - b[0] || a[1] - b[1]) } : {}) }, null, wantPer ? 0 : 1))
    renameSync(`${out}.tmp`, out)
  }
}

/** The habit checklist over self-play games of one bot, into --out. */
async function habits() {
  if (argv.includes('--trend')) {
    const rows = readFileSync(arg('trend', ''), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l) as Habits & { label: string })
    writeFileSync(arg('out', 'habits-trend.md'), habitsTrendMd(rows) + '\n')
    return
  }
  const cand = arg('cand', '')
  if (!cand) throw new Error('habits: --cand <bot>')
  if (setArg() !== 'wol') throw new Error('habits: the checklist is War of Light\'s')
  const counts = nums(arg('players', '4,5'))
  const gl = nums(arg('games', '200,200'))
  const seed = Number(arg('seed', '4401'))
  const workers = Number(arg('workers', '18'))
  const dir = arg('out', '')
  if (!dir) throw new Error('habits: --out <dir>')
  const total: Habits = { games: 0, errors: 0, sums: {} }
  const tasks = counts.flatMap((n, i) => chunks({ set: 'wol', seed, bots: [cand] }, [n], gl[i] ?? gl[gl.length - 1], 10))
    .map(t => ({ ...t, ml: 'habits' }))
  await runPool(tasks as unknown as Task[], {
    workers,
    onRows: (_t, rows) => {
      for (const h of rows as unknown as Habits[]) {
        total.games += h.games; total.errors += h.errors; total.firstIssue ??= h.firstIssue
        addSums(total.sums, h.sums)
      }
    },
  })
  const read = (key: string) => { const p = argv.includes(`--${key}`) ? arg(key, '') : ''; return p && existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) as Habits : undefined }
  const md = habitsMd(total, read('prev'), read('base'))
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'habits.md'), md + '\n')
  // the last file written, and whole or not at all: the league takes it as the checklist being done
  writeFileSync(join(dir, 'habits.json.tmp'), JSON.stringify(total, null, 1))
  renameSync(join(dir, 'habits.json.tmp'), join(dir, 'habits.json'))
  console.log(md)
}

/** The candidate's card lifts from an eval's rows into --out, or a discovery report's body into --md. */
async function discover() {
  const rows = readRows(arg('rows', ''))
  const cand = arg('cand', 'cand')
  const min = Number(arg('min', '40'))
  if (argv.includes('--md')) {
    const md = arg('md', '')
    mkdirSync(dirname(md), { recursive: true })
    writeFileSync(md, discoveryMd(rows, cand, arg('vs', 'master'), min) + '\n')
    return
  }
  const out = arg('out', '')
  if (!out) throw new Error('discover: --out <lifts.json> or --md <file.md>')
  const lifts = cardLifts(rows, s => s.b === cand, min).map(l => ({ ...l, name: cardOf(l.id).name }))
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(`${out}.tmp`, JSON.stringify(lifts))
  renameSync(`${out}.tmp`, out)
  console.log(`${lifts.length} cards from ${rows.length} games`)
}

// (a function: see sha above)
function readRows(path: string): Row[] { return readFileSync(path, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as Row) }

/** --rows <eval rows.jsonl> --cand <name> --vs <name> [--prev <style.json>] --out <dir>: how the candidate plays. */
async function style() {
  const rows = readRows(arg('rows', ''))
  const vs = arg('vs', 'master')
  const cand = styleOf(rows, arg('cand', 'cand')), field = styleOf(rows, vs)
  const prevPath = argv.includes('--prev') ? arg('prev', '') : ''
  const prev = prevPath && existsSync(prevPath) ? JSON.parse(readFileSync(prevPath, 'utf8')) as Style : undefined
  const dir = arg('out', '.')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'style.json'), JSON.stringify(cand, null, 1))
  writeFileSync(join(dir, 'style.md'), styleMd(cand, field, vs, prev) + '\n')
}
