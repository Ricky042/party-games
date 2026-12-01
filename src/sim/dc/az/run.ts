// War of Light "az" (docs/az.md, S6): the self-play runner. Bundle it, then run the bundle (workers fork it):
//   npx esbuild src/sim/dc/az/run.ts --bundle --platform=node --format=esm --outfile=A:/claude-work/az/bundle/actors.mjs --log-level=warning
//   node A:/claude-work/az/bundle/actors.mjs --out A:/claude-work/az/runs/<name> --p 0.1
//     [--record searched|all]    what leaves a row (actor.ts): the searched decisions (AZ, the default), or with all,
//                                which takes --p 0, every decision a current-net seat sampled (PPO)
//     [--model <dir>]            the current net (model.ts); without it a blank one from --net-seed (default 1)
//     [--snapshots <dir,dir>]    older models, for a fifth of the other seats
//     [--workers 16] [--n 16] [--depth 2] [--games <n>] [--minutes <n>] (this start's; 0: until stopped)
//     [--seed <n>]               the run's seed (default: from the clock; written down in status.json and every shard)
//     [--shard-rows 4096] [--flush-secs 60]  a worker writes a shard when it holds this many rows, or this long
//     [--move-cap 6000] [--turn-cap 200] (a game that reaches one stops at its round's end, actor.ts; shards say
//                                them, and a trainer takes only its model's: modeltool.ts takes the same two)
//     [--game-mins 15] [--engine auto|fma|simd|plain] [--no-opt-out]
//
// Under <out>: shards/<run>-w<worker>-<number>.wls2 (shard.ts), status.json (the counts, written every few seconds),
// games.jsonl (a line a finished game), errors.jsonl, next-game.json (a start in a directory used before goes on from
// the game numbers it dealt, so no seed plays a game twice: runfiles.ts). A file named STOP in <out> (or Ctrl+C) stops
// it: no new games, each worker finishes its game, writes what it holds and exits. A worker that dies or hangs is
// counted, its game and unwritten rows are lost, and another takes its place (a worker that dies three times without
// finishing a game isn't replaced). Times are counted in short ticks, so a process that was suspended isn't charged for
// the pause. Workers opt out of Windows power throttling, as bench.ts's do. Never writes to sim-out/. Sim and training
// only: the app never loads az.
//
// At the start the runner works out the engine's fingerprint (fingerprint.ts, a few seconds); status.json and every
// shard's header carry it.
import { fork, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { gameNumbers, snapshotNames } from './runfiles'
import { azBrain, flatOf, netManifest, randomWeights, type Weights } from '../../../utils/dc/az/net'
import { azNetWith, type AzEngine } from '../../../utils/dc/az/fastNet'
import type { Brain } from '../../../utils/dc/az/brain'
import type { Enc } from '../../../utils/dc/az/encode'
import { CAPPED, MOVE_CAP, TURN_CAP, playGame, type Recording, type Row } from './actor'
import { engineFingerprint } from './fingerprint'
import { readModel } from './model'
import { SHARD_EXT, writeShard } from './shard'
import { optOut } from './throttle'

interface Config {
  out: string
  run: string
  model: string
  netSeed: number
  snapshots: string[]
  seed: number
  n: number
  depth: number
  shardRows: number
  flushSecs: number
  moveCap: number
  turnCap: number
  /** the engine's fingerprint (not `engine`: that is the net's kernel) */
  engineHash: string
  engine: AzEngine
  record: Recording
}

interface GameStats {
  game: number; players: number; moves: number; turns: number; capped: number; asked: number
  drawn: number; searched: number; skipped: number; sims: number; refusedSims: number
  rows: number; gaveUp: number; refusedAnswers: number; droppedRows: number
  encodes: number; tokenCuts: number; optionCuts: number; rowCuts: number
  seats: string[]; ms: number; error?: string
}

type ToWorker = { type: 'config'; config: Config; slot: number } | { type: 'job'; game: number; p: number } | { type: 'stop' }
type FromWorker =
  | { type: 'ready' }
  | { type: 'game'; stats: GameStats }
  | { type: 'shard'; file: string; rows: number; bytes: number }
  | { type: 'bye' }
  | { type: 'fatal'; error: string }

const argv = process.argv.slice(2)
const arg = (k: string, d: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d }
const flag = (k: string) => argv.includes(`--${k}`)
const shaOf = (w: Weights) => { const f = flatOf(w); return createHash('sha256').update(new Uint8Array(f.buffer, f.byteOffset, f.byteLength)).digest('hex') }

// ── a worker ───────────────────────────────────────────────────────────────────────────────────────────────────────

function worker() {
  // Ctrl+C reaches every process of the console: the runner says when to stop
  process.on('SIGINT', () => {})
  let cfg: Config, slot = 0, seq = 0
  let held: Row[] = []
  let heldSince = 0
  let weights = ''
  const snapshotShas: Record<string, string> = {}
  let current: Brain<Enc>
  let snapshots: { name: string; brain: () => Brain<Enc> }[] = []
  const send = (m: FromWorker, then?: () => void) => {
    if (!process.connected) { then?.(); return }
    process.send!(m, undefined, undefined, () => then?.())
  }

  const load = (dir: string) => {
    const w = dir ? readModel(dir).weights : randomWeights(cfg.netSeed)
    return { sha: shaOf(w), brain: azBrain(azNetWith(w, cfg.engine)) }
  }
  const flush = () => {
    if (!held.length) return
    const file = join(cfg.out, 'shards', `${cfg.run}-w${slot}-${process.pid}-${String(seq++).padStart(5, '0')}${SHARD_EXT}`)
    const bytes = writeShard(file, held, { run: cfg.run, worker: slot, seed: cfg.seed, n: cfg.n, depth: cfg.depth, weights, snapshots: snapshotShas, ...(cfg.record === 'all' ? { record: cfg.record } : {}) }, { turnCap: cfg.turnCap, moveCap: cfg.moveCap, engineHash: cfg.engineHash })
    send({ type: 'shard', file: basename(file), rows: held.length, bytes })
    held = []
  }
  const leave = () => {
    try { flush() } catch (e) { send({ type: 'fatal', error: String(e) }, () => process.exit(1)); return }
    send({ type: 'bye' }, () => process.exit(0))
  }

  process.on('disconnect', leave)
  process.on('message', (m: ToWorker) => {
    try {
      if (m.type === 'config') {
        cfg = m.config
        slot = m.slot
        const c = load(cfg.model)
        weights = c.sha
        current = c.brain
        const names = snapshotNames(cfg.snapshots)
        snapshots = cfg.snapshots.map((dir, i) => {
          let kept: Brain<Enc> | null = null
          const name = names[i]
          return { name, brain: () => { if (!kept) { const s = load(dir); kept = s.brain; snapshotShas[name] = s.sha } return kept } }
        })
        send({ type: 'ready' })
      } else if (m.type === 'job') {
        const t0 = performance.now()
        const g = playGame({ current, snapshots }, { seed: cfg.seed, game: m.game, p: m.p, n: cfg.n, depth: cfg.depth, moveCap: cfg.moveCap, turnCap: cfg.turnCap, record: cfg.record })
        // a game's rows join what is held all at once, and a shard is written only between games: no game spans two
        if (g.rows.length) { if (!held.length) heldSince = performance.now(); for (const r of g.rows) held.push(r) }
        if (held.length >= cfg.shardRows || (held.length && performance.now() - heldSince >= cfg.flushSecs * 1000)) flush()
        send({ type: 'game', stats: {
          game: g.game, players: g.players, moves: g.moves, turns: g.turns, capped: g.capped, asked: g.asked,
          drawn: g.drawn, searched: g.searched, skipped: g.skipped, sims: g.sims, refusedSims: g.refusedSims,
          rows: g.rows.length, gaveUp: g.gaveUp, refusedAnswers: g.refusedAnswers, droppedRows: g.droppedRows,
          encodes: g.encodes, tokenCuts: g.tokenCuts, optionCuts: g.optionCuts, rowCuts: g.rowCuts,
          seats: g.seats, ms: Math.round(performance.now() - t0), ...(g.error ? { error: g.error } : {}),
        } })
      } else leave()
    } catch (e) {
      send({ type: 'fatal', error: e instanceof Error ? e.stack ?? e.message : String(e) }, () => process.exit(1))
    }
  })
}

// ── the runner ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Whole or not at all. */
function put(file: string, data: string) {
  writeFileSync(`${file}.tmp`, data)
  for (let i = 0; ; i++) {
    try { renameSync(`${file}.tmp`, file); return } catch (e) {
      // someone reading it at this moment: next time
      if (i >= 5) { console.warn(`az: ${file} not written: ${e}`); return }
    }
  }
}

function runner() {
  const num = (k: string, d: number) => { const x = Number(arg(k, String(d))); if (!Number.isFinite(x)) throw new Error(`--${k} is not a number`); return x }
  const outArg = arg('out', '')
  if (!outArg) throw new Error('az run: --out <dir> is needed')
  const out = resolve(outArg)
  if (/[\\/]sim-out([\\/]|$)/i.test(out)) throw new Error('az run: sim-out/ belongs to the old training runs')
  const stopFile = join(out, 'STOP')
  if (existsSync(stopFile)) throw new Error(`az run: ${stopFile} is there; remove it to start`)
  const p = num('p', NaN)
  if (!(p >= 0 && p <= 1)) throw new Error('az run: --p <0..1> is needed')
  const record = arg('record', 'searched')
  if (record !== 'searched' && record !== 'all') throw new Error('az run: --record is searched or all')
  if (record === 'all' && p !== 0) throw new Error('az run: --record all keeps sampled decisions only: it takes --p 0')
  const wanted = Math.max(1, num('workers', 16))
  const games = num('games', 0), minutes = num('minutes', 0), gameMins = num('game-mins', 15)
  const run = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-')
  const model = arg('model', '')
  const config: Omit<Config, 'engineHash'> = {
    out, run, model: model && resolve(model), netSeed: num('net-seed', 1),
    snapshots: arg('snapshots', '').split(',').filter(Boolean).map(d => resolve(d)),
    seed: num('seed', Date.now() % 2147483647), n: num('n', 16), depth: num('depth', 2),
    shardRows: num('shard-rows', 4096), flushSecs: num('flush-secs', 60),
    moveCap: num('move-cap', MOVE_CAP), turnCap: num('turn-cap', TURN_CAP), engine: arg('engine', 'auto') as AzEngine, record,
  }
  // before anything long: the fingerprint is a few seconds of one core
  if (!flag('no-opt-out')) {
    try { optOut([process.pid]) } catch (e) { console.warn(`az run: the power-throttling opt-out failed: ${e}`) }
  }
  const full: Config = { ...config, engineHash: engineFingerprint() }
  // a model that can't be run stops the run here, not each worker in turn. The caps and the engine are compared for the
  // current net only: an older snapshot is expected to be from before.
  if (full.model) {
    const { changed } = readModel(full.model, 'weights.bin', full)
    if (changed.length) console.warn(`az run: ${full.model} differs from this run in: ${changed.join(', ')}. A trainer on that manifest leaves these shards out until a warm start (modeltool.ts)`)
  }
  for (const d of full.snapshots) {
    const { changed } = readModel(d)
    if (changed.length) console.warn(`az run: snapshot ${d} was made before a change in: ${changed.join(', ')}`)
  }
  mkdirSync(join(out, 'shards'), { recursive: true })
  const deal = gameNumbers(out)
  // what a killed writer left
  for (const f of readdirSync(join(out, 'shards'))) if (f.endsWith('.tmp')) rmSync(join(out, 'shards', f), { force: true })

  const total = {
    games: 0, moves: 0, turns: 0, asked: 0, drawn: 0, searched: 0, skipped: 0, sims: 0, refusedSims: 0,
    rows: 0, rowsWritten: 0, shards: 0, bytes: 0, gaveUp: 0, refusedAnswers: 0, droppedRows: 0,
    encodes: 0, tokenCuts: 0, optionCuts: 0, rowCuts: 0,
    cappedMoves: 0, cappedTurns: 0, errors: 0, crashes: 0, gamesLost: 0,
  }
  const byPlayers: Record<number, number> = {}
  let active = 0, last = performance.now(), dealt = 0, stopping = false, ended = false
  let state: 'starting' | 'running' | 'stopping' | 'stopped' | 'failed' = 'starting'
  const startedAt = new Date().toISOString()

  interface Slot { k: ChildProcess | null; game: number | null; ticks: number; strikes: number; bye: boolean; why?: string }
  const slots: Slot[] = Array.from({ length: wanted }, () => ({ k: null, game: null, ticks: 0, strikes: 0, bye: false }))

  const status = () => {
    const per = (x: number) => (active ? Math.round((x / (active / 1000)) * 1000) / 1000 : 0)
    put(join(out, 'status.json'), JSON.stringify({
      state, run, startedAt, updatedAt: new Date().toISOString(), activeSeconds: Math.round(active / 1000),
      workers: { wanted, alive: slots.filter(s => s.k).length }, p, config: full,
      ...total, gamesByPlayers: byPlayers,
      capped: total.cappedMoves + total.cappedTurns, cappedShare: total.games ? (total.cappedMoves + total.cappedTurns) / total.games : 0,
      gamesPerSec: per(total.games), gamesPerHour: Math.round(per(total.games) * 3600),
      searchedPerHour: Math.round(per(total.searched) * 3600), rowsPerHour: Math.round(per(total.rows) * 3600),
      bytesPerRow: total.rowsWritten ? Math.round(total.bytes / total.rowsWritten) : 0,
    }, null, 1))
  }
  const note = (what: Record<string, unknown>) => appendFileSync(join(out, 'errors.jsonl'), JSON.stringify({ at: new Date().toISOString(), run, seed: config.seed, ...what }) + '\n')

  const finish = () => {
    if (ended || slots.some(s => s.k)) return
    ended = true
    state = stopping ? 'stopped' : 'failed'
    clearInterval(timer)
    status()
    console.log(`az run: ${state}. ${total.games} games, ${total.searched} searched, ${total.rowsWritten} rows in ${total.shards} shards, ${total.errors} errors, ${total.crashes} crashes`)
    process.exitCode = state === 'stopped' ? 0 : 1
  }
  const stop = (why: string) => {
    if (stopping) return
    stopping = true
    state = 'stopping'
    // each worker is told when it next asks for a game: when the one it is playing is done
    console.log(`az run: stopping (${why})`)
  }
  const give = (s: Slot) => {
    if (!s.k) return
    if (games && dealt >= games) stop(`${games} games dealt`)
    if (stopping) { s.game = null; s.k.send({ type: 'stop' } satisfies ToWorker); return }
    s.game = deal()
    dealt++
    s.ticks = 0
    s.k.send({ type: 'job', game: s.game, p } satisfies ToWorker)
  }
  const spawn = (i: number): ChildProcess => {
    const s = slots[i]
    const k = fork(process.argv[1], ['--worker'], { execArgv: process.execArgv })
    s.k = k
    s.game = null
    s.ticks = 0
    s.bye = false
    delete s.why
    k.on('message', (m: FromWorker) => {
      if (m.type === 'ready') give(s)
      else if (m.type === 'shard') { total.shards++; total.rowsWritten += m.rows; total.bytes += m.bytes }
      else if (m.type === 'bye') s.bye = true
      else if (m.type === 'fatal') { s.why = m.error }
      else {
        const g = m.stats
        total.games++
        byPlayers[g.players] = (byPlayers[g.players] ?? 0) + 1
        for (const key of ['moves', 'turns', 'asked', 'drawn', 'searched', 'skipped', 'sims', 'refusedSims', 'rows', 'gaveUp', 'refusedAnswers', 'droppedRows', 'encodes', 'tokenCuts', 'optionCuts', 'rowCuts'] as const) total[key] += g[key]
        if (g.capped === CAPPED.moves) total.cappedMoves++
        if (g.capped === CAPPED.turns) total.cappedTurns++
        if (g.error) { total.errors++; note({ kind: 'game', game: g.game, players: g.players, error: g.error }); console.error(`az run: game ${g.game}: ${g.error}`) }
        appendFileSync(join(out, 'games.jsonl'), JSON.stringify({ run, ...g, error: g.error?.split('\n')[0] }) + '\n')
        s.strikes = 0
        give(s)
      }
    })
    k.on('error', e => { s.why = String(e) })
    // 'close', not 'exit': by then every message it sent has been read
    k.on('close', (code, signal) => {
      s.k = null
      if (!s.bye) {
        total.crashes++
        if (s.game !== null) total.gamesLost++
        s.strikes++
        note({ kind: 'crash', worker: i, game: s.game, code, signal, error: s.why })
        console.error(`az run: worker ${i} died (${s.why ?? signal ?? code})${s.game === null ? '' : ` in game ${s.game}`}`)
        if (!stopping && s.strikes < 3) { start([i]); return }
        if (s.strikes >= 3) console.error(`az run: worker ${i} is not replaced after ${s.strikes} deaths in a row`)
      }
      finish()
    })
    k.send({ type: 'config', config: full, slot: i } satisfies ToWorker)
    return k
  }
  const start = (which: number[]) => {
    const kids = which.map(spawn)
    if (!flag('no-opt-out')) {
      try { optOut(kids.map(k => k.pid!)) } catch (e) { console.warn(`az run: the power-throttling opt-out failed: ${e}`) }
    }
  }

  let sinceStatus = 0, sinceLine = 0
  const timer = setInterval(() => {
    const now = performance.now()
    // a gap longer than two ticks was a suspension (or a stall): not counted
    const dt = Math.min(now - last, 2000)
    last = now
    active += dt
    sinceStatus += dt
    sinceLine += dt
    if (existsSync(stopFile)) stop('STOP file')
    if (minutes && active >= minutes * 60_000) stop(`${minutes} minutes`)
    slots.forEach((s, i) => {
      if (!s.k || s.game === null) return
      s.ticks += dt
      if (s.ticks > gameMins * 60_000) { s.why = `game ${s.game} ran over ${gameMins} minutes`; console.error(`az run: worker ${i}: ${s.why}`); s.ticks = 0; s.k.kill() }
    })
    if (sinceStatus >= 5000) { sinceStatus = 0; status() }
    if (sinceLine >= 30_000) {
      sinceLine = 0
      console.log(`az run: ${Math.round(active / 1000)} s, ${total.games} games (${(total.games / (active / 1000)).toFixed(2)}/s), ${total.searched} searched, ${total.rowsWritten} rows written, capped ${total.cappedMoves + total.cappedTurns}, errors ${total.errors}, crashes ${total.crashes}`)
    }
  }, 1000)
  process.on('SIGINT', () => stop('Ctrl+C'))
  process.on('SIGTERM', () => stop('asked to end'))
  console.log(`az run: ${out}, ${wanted} workers, record ${record}, p ${p}, n ${config.n}, depth ${config.depth}, seed ${config.seed}, ${config.model || `blank net ${config.netSeed}`} (net ${netManifest().net}), engine ${full.engineHash}, ${config.snapshots.length} snapshots`)
  last = performance.now()
  start([...slots.keys()])
  state = 'running'
  status()
}

if (flag('worker')) worker()
else runner()
