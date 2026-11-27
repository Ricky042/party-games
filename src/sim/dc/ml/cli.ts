// War of Light ML bot (docs/ml.md): the command line. Bundle it, then run the bundle (the workers fork it):
//   npx esbuild src/sim/dc/ml/cli.ts --bundle --platform=node --format=esm --outfile=sim-out/bundle/ml.mjs --log-level=warning
//   node sim-out/bundle/ml.mjs actors --run <name> --mode self|bc|dagger [--games 1000] [--players 2,3,4] [--workers 18]
//        [--weights <file> | --net-seed 1] [--beta 0.5] [--temp 1] [--opp master,...] [--no-write] [--seed 1] [--chunk 10]
//     writes sim-out/ml/<run>/traj/*.wls, status.json and progress.md; a file named STOP in the run's folder ends it
//     after the chunks being played
//   node sim-out/bundle/ml.mjs eval --cand <bot> [--vs master] [--players 2,3,4] [--games 300,600,300] [--workers 18]
//        [--seed 9001] [--out <file.json>]
//     the candidate at one seat a game (each seat in turn), the rest the opponent; prints the share, edge and Elo per count
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { botOf } from '../bots'
import { chunks, playTask, runPool, type Row, type Task } from '../pool'
import { playActors, type ActorMode, type ActorRow, type ActorTask } from './actors'
import { render, summarize, type EvalCell } from './evalStats'
import { writeMeta } from './dump'

const argv = process.argv.slice(2)
const arg = (k: string, d: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d }
const flag = (k: string) => argv.includes(`--${k}`)
const nums = (s: string) => s.split(',').filter(Boolean).map(Number)

if (flag('worker')) {
  process.on('message', (t: Task | ActorTask | 'bye') => {
    if (t === 'bye') process.exit(0)
    try {
      const rows = (t as ActorTask).ml === 'actors' ? [playActors(t as ActorTask)] : playTask(t as Task)
      process.send!({ id: t.id, rows })
    } catch (e) { process.send!({ id: t.id, rows: [], error: e instanceof Error ? `${e.message}\n${e.stack}` : String(e) }) }
  })
} else {
  const cmd = argv[0]
  const run = cmd === 'actors' ? actors : cmd === 'eval' ? evaluate : null
  if (!run) { console.error('ml: actors | eval'); process.exit(2) }
  run().catch(e => { console.error(e); process.exit(1) })
}

async function actors() {
  const name = arg('run', 'scratch')
  const dir = join('sim-out/ml', name)
  mkdirSync(join(dir, 'traj'), { recursive: true })
  writeMeta(dir)
  const mode = arg('mode', 'self') as ActorMode
  const counts = nums(arg('players', '2,3,4'))
  const games = Number(arg('games', '1000'))
  const workers = Number(arg('workers', '18'))
  const seed = Number(arg('seed', '1'))
  const size = Number(arg('chunk', '10'))
  const write = !flag('no-write')
  const weights = argv.includes('--weights') ? arg('weights', '') : undefined
  const base: Omit<ActorTask, 'from' | 'to' | 'players'> = {
    ml: 'actors', set: 'wol', mode, seed, bots: [mode], ...(weights ? { weights } : { netSeed: Number(arg('net-seed', '1')) }),
    temperature: Number(arg('temp', '1')), beta: Number(arg('beta', '0.5')),
    ...(argv.includes('--opp') ? { opp: arg('opp', '').split(',').filter(Boolean) } : {}),
    ...(write ? { out: join(dir, 'traj', mode) } : {}), moveCap: Number(arg('move-cap', '12000')),
  }
  const tasks = chunks(base as unknown as Omit<Task, 'from' | 'to' | 'players'>, counts, games, size) as unknown as ActorTask[]
  const total: ActorRow & { byPlayers: Record<number, { games: number; share: number; seats: number }> } = { games: 0, decisions: 0, share: 0, learnerSeats: 0, turns: 0, moves: 0, ms: 0, issues: {}, files: [], byPlayers: {} }
  const labels = { labelled: 0, dropped: 0, studentActs: 0 }
  const t0 = Date.now()
  const status = (state: string) => {
    const s = (Date.now() - t0) / 1000
    const st = { state, run: name, mode, games: total.games, of: tasks.reduce((a, t) => a + t.to - t.from, 0), decisions: total.decisions, files: total.files.length,
      gamesPerSec: +(total.games / s).toFixed(2), decisionsPerSec: Math.round(total.decisions / s), turnsPerGame: +(total.turns / Math.max(1, total.games)).toFixed(1),
      issues: total.issues, firstIssue: total.firstIssue, teacher: mode === 'self' ? undefined : labels, byPlayers: total.byPlayers, seconds: Math.round(s) }
    writeFileSync(join(dir, 'status.json'), JSON.stringify(st, null, 1))
    return st
  }
  // in rounds, so a STOP file ends the run between them
  const round = workers * 3
  for (let at = 0; at < tasks.length; at += round) {
    if (existsSync(join(dir, 'STOP'))) { status('stopped'); console.log('STOP found'); return }
    await runPool(tasks.slice(at, at + round) as unknown as Task[], {
      workers,
      onRows: (t, rows) => {
        const r = rows[0] as unknown as ActorRow
        total.games += r.games; total.decisions += r.decisions; total.share += r.share; total.learnerSeats += r.learnerSeats
        total.turns += r.turns; total.moves += r.moves; total.files.push(...r.files)
        for (const [k, v] of Object.entries(r.issues)) total.issues[k as keyof typeof total.issues] = (total.issues[k as keyof typeof total.issues] ?? 0) + (v ?? 0)
        total.firstIssue ??= r.firstIssue
        if (r.teacher) { labels.labelled += r.teacher.labelled; labels.dropped += r.teacher.dropped; labels.studentActs += r.teacher.studentActs }
        const bp = (total.byPlayers[t.players] ??= { games: 0, share: 0, seats: 0 })
        bp.games += r.games; bp.share += r.share; bp.seats += r.learnerSeats
      },
    })
    const st = status('running')
    console.log(`${st.games}/${st.of} games, ${st.gamesPerSec}/s, ${st.decisionsPerSec} decisions/s, ${st.turnsPerGame} turns a game, issues ${JSON.stringify(st.issues)}`)
  }
  const st = status('done')
  appendFileSync(join(dir, 'progress.md'), `- ${new Date().toISOString().slice(0, 16)} actors ${mode}: ${st.games} games, ${st.decisions} decisions, ${st.files} shards, ${st.gamesPerSec} games/s, issues ${JSON.stringify(st.issues)}\n`)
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
  const candName = botOf(cand, 'wol').name
  const vsName = botOf(vs, 'wol').name
  if (candName === vsName) throw new Error(`eval: the candidate and the field are both called ${candName} (use as=)`)
  const tasks: Task[] = []
  counts.forEach((n, i) => tasks.push(...chunks({ set: 'wol', seed, bots: [cand, ...Array(n - 1).fill(vs)] }, [n], gl[i] ?? gl[gl.length - 1], 10)))
  const shares = new Map<number, number[]>()
  const issues: string[] = []
  const t0 = Date.now()
  await runPool(tasks, {
    workers,
    onRows: (_t, rows) => {
      for (const r of rows as Row[]) {
        if (r.issue) { issues.push(r.issue); continue }
        const s = r.s.filter(x => x.b === candName).reduce((a, x) => a + x.w, 0)
        ;(shares.get(r.n) ?? shares.set(r.n, []).get(r.n)!).push(s)
      }
    },
    onProgress: (d, t) => { if (d % 100 === 0 || d === t) process.stdout.write(`\r${d}/${t} games`) },
  })
  process.stdout.write('\n')
  const cells: EvalCell[] = counts.map(n => summarize(shares.get(n) ?? [], n))
  const text = render(cells, candName, vsName)
  console.log(text)
  console.log(`${issues.length} issues${issues.length ? `: ${issues[0]}` : ''}; ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  const out = arg('out', '')
  if (out) writeFileSync(out, JSON.stringify({ cand, vs, seed, cells, issues, seconds: (Date.now() - t0) / 1000 }, null, 1))
}
