// War of Light "az" (docs/az.md): steps S1 and S2's measurements. Bundle it, then run the bundle (workers fork it):
//   npx esbuild src/sim/dc/az/bench.ts --bundle --platform=node --format=esm --outfile=A:/claude-work/az/bundle/bench.mjs --log-level=warning
//   node A:/claude-work/az/bundle/bench.mjs m1 [--games 3] [--reps 20] [--out <file.json>]
//     one worker's microseconds for clone (and the state's bytes), applyMove by kind, legalMoves, viewOf + publicOf +
//     decision, the net's forward pass (WASM) and guessWorld, at 4p and 5p, early / mid / late, from seeded E0 games
//   node .../bench.mjs m3 [--workers 1,8,12,16,18,20] [--secs 40] [--throttle both|on|off] [--out <file.json>]
//     games a second of pure-net self-play (E0 sampling at every seat, 4p and 5p in turn) at each worker count, with and
//     without the Windows power-throttling opt-out on every worker, and each worker's CPU time. Actors play with the log
//     trimmed to the turn and checkState every 50th move; [--no-trim] [--check-every 1] turn those off (m3, prof)
//   node .../bench.mjs m2 [--positions 60] [--out <file.json>]
//     cost of one simulation at depth 0 and to the turn's end, decisions left in the turn, ms a searched decision (n=16),
//     and (M5) the spread of paired against unpaired q̂ differences of the top two options as worlds are added
//   node .../bench.mjs m4 --out <dir> [--players 4,5] [--games 2000] [--n 16] [--depth inf|0|k] [--seed 7001]
//        [--workers 16] [--chunk 10] [--aa]
//     E0 with Gumbel search (g = 0) at one seat against raw E0, each deal also played raw (the pair); results.jsonl a
//     line a deal, resumed from what is there; summary.json and summary.md. --aa: the searching seat is the az walker
//     with the greedy chooser (must read exactly 0)
//   node --cpu-prof --cpu-prof-dir=A:/claude-work/az/prof .../bench.mjs prof selfplay|search [--secs 30] [--n 16] [--depth 2]
//     one process only (opted out of throttling), for a CPU profile of self-play or of searched decisions
//   node .../bench.mjs s5 [--games 3] [--reps 20] [--weight-seed 1] [--out <file.json>]
//     net v5 on the same seeded states: one worker's microseconds for the encoder, context, logits, value and side head,
//     the reference (net.ts) against both builds of the kernel, with the v4 net (E0) beside them
//   m2 and m3 take [--brain v5] [--weight-seed 1] [--engine auto|fma|simd]: a blank v5 net from that seed instead of E0
//     (m2's positions still come from E0's games, so the states are the same)
// Output lives under A:\claude-work\az\ (never sim-out/ml). Nothing here writes to src/.
import { fork, execFileSync, type ChildProcess } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { cpus } from 'node:os'
import type { DcState } from '../../../types/dc'
import { canAct, promptOf, waitingOn } from '../../../utils/dcLogic'
import { clone } from '../../../utils/dc/core'
import { applyMove, legalMoves } from '../../../utils/dc/bots/moves'
import { mulberry32 } from '../../../utils/dc/bots/rng'
import type { Bot, Move } from '../../../utils/dc/bots/types'
import { viewOf } from '../../../utils/dc/bots/view'
import { FastNet } from '../../../utils/dc/ml/fastNet'
import { weightsFrom, type Net } from '../../../utils/dc/ml/net'
import { netBot, publicOf } from '../../../utils/dc/ml/netBot'
import { guessWorld } from '../../../utils/dc/ml/search'
import { netBrain, type Brain } from '../../../utils/dc/az/brain'
import { encode } from '../../../utils/dc/az/encode'
import { azNetWith, type AzEngine } from '../../../utils/dc/az/fastNet'
import { azBrain, randomWeights, type AzNet } from '../../../utils/dc/az/net'
import { gumbelSearch, playOn, simulate, searchBot, softmaxOf } from '../../../utils/dc/az/search'
import { answerChoices, azWalker, greedyChooser, type Chooser, type Point } from '../../../utils/dc/az/walker'
import { runGame, type GameRecord } from '../runGame'

const argv = process.argv.slice(2)
const arg = (k: string, d: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d }
const flag = (k: string) => argv.includes(`--${k}`)
const nums = (s: string) => s.split(',').filter(Boolean).map(Number)
const ROOT = 'A:/claude-work/az'
const E0 = arg('weights', 'A:/BloodOnTheClocktower/src/data/ml/wolChampion.bin')

let netKept: Net | null = null
function e0(): Net {
  if (netKept) return netKept
  const b = readFileSync(E0)
  netKept = new FastNet(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))), 'auto')
  return netKept
}

// --brain v5: net v5, blank, from --weight-seed
const BRAIN = arg('brain', 'v4')
const WEIGHT_SEED = Number(arg('weight-seed', '1'))
const ENGINE = arg('engine', 'auto') as AzEngine
const v5 = (engine: AzEngine = ENGINE): AzNet => azNetWith(randomWeights(WEIGHT_SEED), engine)
const benchBrain = (): Brain => (BRAIN === 'v5' ? azBrain(v5()) : netBrain(e0()))

/** Every choice drawn from the brain's odds. */
const sampleChooser = (brain: Brain): Chooser => (pt, rng) => {
  const r = brain.read(pt.st, pt.pid, pt.ask, pt.choices)
  if (r.keep.length === 1) return r.keep[0]
  const p = softmaxOf(brain.logits(r.enc))
  let x = rng(), i = 0
  while (i < p.length - 1 && (x -= p[i]) > 0) i++
  return r.keep[i]
}

/** A seat's win share: the winners', or for a stall the rules' own scoring (VP, then Super-Villains beaten). */
export function sharesOf(rec: GameRecord): number[] {
  let win = rec.winners
  if (!win.length && rec.scores.length) {
    const best = Math.max(...rec.scores.map(s => s.vp))
    let top = rec.scores.filter(s => s.vp === best)
    const sv = Math.max(...top.map(s => s.superVillains))
    top = top.filter(s => s.superVillains === sv)
    win = top.map(s => s.pid)
  }
  return rec.seats.map(pid => (win.includes(pid) ? 1 / win.length : 0))
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN }
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN)
const sd = (xs: number[]) => { const m = mean(xs); return xs.length > 1 ? Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)) : NaN }
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '-')

// ── positions from seeded games ──

interface Pos { players: number; stage: 'early' | 'mid' | 'late'; st: DcState }

/** States from E0 games (greedy at every seat), early (10-30% of the game), mid (40-60%), late (70-90%). */
function positions(players: number, games: number, seed: number, per: number): Pos[] {
  const out: Pos[] = []
  const bot = netBot(e0())
  for (let g = 0; g < games; g++) {
    const states: DcState[] = []
    runGame({ set: 'wol', players, seed, game: g, bots: bot, roundTripEvery: 0, keepLog: false, moveCap: 6000, onState: s => states.push(s) })
    const at = (lo: number, hi: number, stage: Pos['stage']) => {
      const a = Math.floor(states.length * lo), b = Math.floor(states.length * hi)
      const step = Math.max(1, Math.floor((b - a) / per))
      for (let i = a; i < b && out.filter(p => p.stage === stage && p.players === players).length < per * (g + 1); i += step) out.push({ players, stage, st: states[i] })
    }
    at(0.1, 0.3, 'early'); at(0.4, 0.6, 'mid'); at(0.7, 0.9, 'late')
  }
  return out
}

/** µs a call of `fn` on each of `xs`, `reps` times over. */
function timeEach<T>(xs: T[], reps: number, fn: (x: T) => unknown): number {
  if (!xs.length) return NaN
  for (const x of xs.slice(0, 5)) fn(x) // warm
  const t0 = process.hrtime.bigint()
  for (let r = 0; r < reps; r++) for (const x of xs) fn(x)
  return Number(process.hrtime.bigint() - t0) / 1000 / (reps * xs.length)
}

// ── M1 ──

function m1() {
  if (!flag('no-opt-out')) optOut([process.pid])
  const games = Number(arg('games', '3')), reps = Number(arg('reps', '20'))
  const brain = netBrain(e0())
  const rows: Record<string, unknown>[] = []
  for (const players of [4, 5]) {
    const pos = positions(players, games, 3101, 15)
    for (const stage of ['early', 'mid', 'late'] as const) {
      const sts = pos.filter(p => p.stage === stage).map(p => p.st)
      const acting = sts.filter(st => st.turn && canAct(st, st.turn.pid))
      const moves = acting.map(st => ({ st, legal: legalMoves(st, st.turn!.pid) }))
      const byKind = new Map<string, { st: DcState; m: Move }[]>()
      for (const { st, legal } of moves) for (const m of legal) { const k = m.kind === 'buy' ? `buy:${m.buy.from}` : m.kind === 'ability' ? `ability:${m.key.split(':')[0]}` : m.kind; (byKind.get(k) ?? byKind.set(k, []).get(k)!).push({ st, m }) }
      const answers = sts.filter(st => waitingOn(st).length).map(st => { const pid = waitingOn(st)[0]; return { st, m: { kind: 'answer', pid, answer: azWalker('g', greedyChooser(brain)).answerAt!(st, pid, promptOf(st, pid)!.prompt, mulberry32(1))! } as Move } })
      if (answers.length) byKind.set('answer', answers)
      const pts: Point[] = moves.map(({ st, legal }) => ({ st, pid: st.turn!.pid, ask: { kind: 'move' }, choices: legal }))
      const reads = pts.map(pt => brain.read(pt.st, pt.pid, pt.ask, pt.choices))
      const net = e0()
      const row: Record<string, unknown> = {
        players, stage, states: sts.length,
        bytes: Math.round(mean(sts.map(st => JSON.stringify(st).length))),
        logLen: Math.round(mean(sts.map(st => st.log.length))),
        clone: timeEach(sts, reps, st => clone(st)),
        legalMoves: timeEach(acting, reps, st => legalMoves(st, st.turn!.pid)),
        options: Math.round(mean(moves.map(x => x.legal.length)) * 10) / 10,
        viewOf: timeEach(acting, reps, st => viewOf(st, st.turn!.pid, 'wol')),
        publicOf: timeEach(acting, reps, st => publicOf(st, st.turn!.pid)),
        read: timeEach(pts, reps, pt => brain.read(pt.st, pt.pid, pt.ask, pt.choices)),
        context: timeEach(reads, reps, r => net.context(r.enc)),
        logits: timeEach(reads, reps, r => net.logits(r.enc)),
        value: timeEach(reads, reps, r => net.value(net.context(r.enc), players)),
        guessWorld: timeEach(acting, reps, st => guessWorld(st, st.turn!.pid, 3)),
      }
      for (const [k, xs] of [...byKind].sort()) row[`apply:${k}`] = timeEach(xs.slice(0, 60), Math.max(2, Math.floor(reps / 4)), x => applyMove(x.st, x.m))
      row.applyN = Object.fromEntries([...byKind].map(([k, xs]) => [k, xs.length]))
      rows.push(row)
      console.log(JSON.stringify(row))
    }
  }
  const out = arg('out', join(ROOT, 'bench/m1.json'))
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), cpu: cpus()[0]?.model, rows }, null, 1))
  console.log(`wrote ${out}`)
}

// ── S5: net v5's forward pass ──

function s5() {
  if (!flag('no-opt-out')) optOut([process.pid])
  const games = Number(arg('games', '3')), reps = Number(arg('reps', '20'))
  // the states M1 measures, every kind of decision: the turn's move, and the first pick of each waiting prompt
  const pts: Point[] = []
  for (const players of [4, 5]) for (const { st } of positions(players, games, 3101, 15)) {
    for (const pid of waitingOn(st)) { const q = promptOf(st, pid); if (q) pts.push({ st, pid, ask: { kind: 'answer', prompt: q.prompt, picked: [] }, choices: answerChoices(q.prompt, []) }) }
    if (st.turn && canAct(st, st.turn.pid)) pts.push({ st, pid: st.turn.pid, ask: { kind: 'move' }, choices: legalMoves(st, st.turn.pid) })
  }
  const reads = pts.map(pt => ({ pt, d: encode(pt.st, pt.pid, pt.ask, pt.choices).enc, players: pt.st.seatOrder.length }))
  const several = reads.filter(r => r.d.nOpt > 1)
  const sizes = { points: pts.length, withChoice: several.length, tokens: mean(reads.map(r => r.d.nTok)), maxTokens: Math.max(...reads.map(r => r.d.nTok)), options: mean(several.map(r => r.d.nOpt)), maxOptions: Math.max(...several.map(r => r.d.nOpt)) }
  const read = timeEach(pts, reps, pt => encode(pt.st, pt.pid, pt.ask, pt.choices))
  const leafRead = timeEach(pts, reps, pt => encode(pt.st, pt.pid, pt.ask, []))
  console.log(JSON.stringify({ ...sizes, read, leafRead }))
  const rows: Record<string, unknown>[] = []
  for (const engine of ['plain', 'fma', 'simd'] as const) {
    const t0 = performance.now()
    const net = v5(engine)
    const buildMs = performance.now() - t0
    // the caches filled: every card embedding and card-and-zone sum these states use
    const t1 = performance.now()
    for (const r of reads) net.logits(r.d, net.context(r.d))
    const firstPassMs = performance.now() - t1
    const n = engine === 'plain' ? 1 : reps
    const sample = engine === 'plain' ? reads.filter((_, i) => i % 4 === 0) : reads
    const withCtx = sample.map(r => ({ ...r, ctx: net.context(r.d) }))
    const choices = withCtx.filter(r => r.d.nOpt > 1)
    const row = {
      engine, buildMs, firstPassMs,
      context: timeEach(sample, n, r => net.context(r.d)),
      logits: timeEach(choices, n, r => net.logits(r.d, r.ctx)),
      value: timeEach(withCtx, n, r => net.value(r.ctx, r.players)),
      side: timeEach(withCtx, n, r => net.sideRaw(r.ctx)),
    }
    rows.push(row)
    console.log(JSON.stringify(row))
  }
  const old = e0(), oldBrain = netBrain(old)
  const olds = pts.map(pt => ({ d: oldBrain.read(pt.st, pt.pid, pt.ask, pt.choices).enc, players: pt.st.seatOrder.length }))
  const oldCtx = olds.map(r => ({ ...r, ctx: old.context(r.d) }))
  const v4 = {
    engine: 'v4 (E0, f64 wasm)',
    read: timeEach(pts, reps, pt => oldBrain.read(pt.st, pt.pid, pt.ask, pt.choices)),
    context: timeEach(olds, reps, r => old.context(r.d)),
    logits: timeEach(oldCtx.filter(r => r.d.options.length > 1), reps, r => old.logits(r.d, r.ctx)),
    value: timeEach(oldCtx, reps, r => old.value(r.ctx, r.players)),
  }
  console.log(JSON.stringify(v4))
  const file = arg('out', join(ROOT, 'bench/s5.json'))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), cpu: cpus()[0]?.model, sizes, read, leafRead, rows, v4 }, null, 1))
  console.log(`wrote ${file}`)
}

// ── M2 and M5 ──

function m2() {
  if (!flag('no-opt-out')) optOut([process.pid])
  const per = Number(arg('positions', '60'))
  const brain = benchBrain()
  const out: Record<string, unknown>[] = []
  const m5: Record<number, { paired: number[]; unpaired: number[] }> = {}
  for (const players of [4, 5]) {
    const pos = positions(players, 4, 3202, Math.ceil(per / 4))
    const pts: Point[] = []
    for (const { st } of pos) {
      if (!st.turn || !canAct(st, st.turn.pid) || waitingOn(st).length) continue
      const pt: Point = { st, pid: st.turn.pid, ask: { kind: 'move' }, choices: legalMoves(st, st.turn.pid) }
      const r = brain.read(pt.st, pt.pid, pt.ask, pt.choices)
      if (r.keep.length < 2) continue
      pts.push(pt)
    }
    const row: Record<string, number> = { players, positions: pts.length }
    // decisions left in the turn (the brain greedy from the real room)
    row.leftInTurn = mean(pts.map(pt => playOn(brain, pt.st, pt.st.turnCount ?? 0, Infinity, mulberry32(5)).decisions))
    const depths: [string, number][] = arg('depths', '0,inf').split(',').map(x => [x === 'inf' ? 'dEnd' : `d${x}`, x === 'inf' ? Infinity : Number(x)])
    const nSims = Number(arg('n', '16'))
    for (const [label, depth] of depths) {
      const ms: number[] = [], perSim: number[] = [], searched: number[] = [], refused: number[] = []
      for (const pt of pts) {
        const t0 = performance.now()
        const r = gumbelSearch(brain, pt, { n: nSims, depth, skipPrior: 2 })
        const t = performance.now() - t0
        ms.push(t); perSim.push(t / Math.max(1, r.sims)); searched.push(r.sims); refused.push(r.refused)
      }
      row[`${label}:msDecision`] = mean(ms); row[`${label}:msDecisionP90`] = [...ms].sort((a, b) => a - b)[Math.floor(ms.length * 0.9)]
      row[`${label}:msSim`] = mean(perSim); row[`${label}:sims`] = mean(searched); row[`${label}:refused`] = mean(refused)
    }
    if (flag('no-m5')) { out.push(row); console.log(JSON.stringify(row)); continue }
    // M5: the two likeliest options in 64 worlds each, to the turn's end
    for (const pt of pts.slice(0, 30)) {
      const r = brain.read(pt.st, pt.pid, pt.ask, pt.choices)
      const l = brain.logits(r.enc)
      const order = [...l.keys()].sort((a, b) => l[b] - l[a])
      const [a, b] = [pt.choices[r.keep[order[0]]], pt.choices[r.keep[order[1]]]]
      const va: number[] = [], vb: number[] = []
      for (let d = 0; d < 64; d++) {
        const w = guessWorld(pt.st, pt.pid, d)
        va.push(simulate(brain, pt, a, w, d, Infinity, NaN).v)
        vb.push(simulate(brain, pt, b, w, d, Infinity, NaN).v)
      }
      for (const W of [4, 8, 16, 32, 64]) {
        const c = (m5[W] ??= { paired: [], unpaired: [] })
        const diff = va.slice(0, W).map((x, i) => x - vb[i])
        // the standard error of the mean difference: paired (same worlds), unpaired (different worlds for b)
        c.paired.push(sd(diff) / Math.sqrt(W))
        const vb2 = vb.slice(32, 32 + Math.min(W, 32)), va2 = va.slice(0, Math.min(W, 32))
        c.unpaired.push(Math.sqrt(sd(va2) ** 2 / va2.length + sd(vb2) ** 2 / vb2.length))
      }
    }
    out.push(row)
    console.log(JSON.stringify(row))
  }
  const m5rows = Object.entries(m5).map(([W, c]) => ({ worlds: Number(W), pairedSE: median(c.paired.filter(Number.isFinite)), unpairedSE: median(c.unpaired.filter(Number.isFinite)) }))
  console.log(JSON.stringify(m5rows))
  const file = arg('out', join(ROOT, 'bench/m2.json'))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), m2: out, m5: m5rows }, null, 1))
  console.log(`wrote ${file}`)
}

// ── workers ──

type Job =
  | { kind: 'm3'; secs: number; seed: number }
  | { kind: 'm4'; players: number; seed: number; from: number; to: number; n: number; depth: number; aa: boolean }
interface M3Out { games: number; turns: number; moves: number; capped: number; wall: number; cpu: number; pid: number }
interface M4Line { p: number; g: number; k: number; raw: number; srch: number; ms: number; dec: number; sims: number; refused: number; skipped: number; stall: number; fb: number; turns: number; maxMs: number }

function playM4(j: Extract<Job, { kind: 'm4' }>): M4Line[] {
  const net = e0()
  const brain: Brain = netBrain(net)
  const raw = netBot(net, { name: 'raw' })
  const lines: M4Line[] = []
  for (let g = j.from; g < j.to; g++) {
    const k = g % j.players
    let ms = 0, dec = 0, sims = 0, refused = 0, skipped = 0, maxMs = 0
    const bot: Bot = j.aa ? azWalker('aa', greedyChooser(brain)) : searchBot(brain, {
      n: j.n, depth: j.depth,
      onSearch: (_pt, r, t) => { if (r.searched) { ms += t; dec += 1; sims += r.sims; refused += r.refused; if (t > maxMs) maxMs = t } else skipped += 1 },
    })
    const common = { set: 'wol' as const, players: j.players, seed: j.seed, game: g, roundTripEvery: 0, keepLog: false, moveCap: 6000 }
    const r0 = runGame({ ...common, bots: raw })
    const r1 = runGame({ ...common, bots: [raw, bot], botAt: [...Array(j.players).keys()].map(i => (i === k ? 1 : 0)) })
    const bad = [...r0.issues, ...r1.issues].filter(x => x.kind !== 'moveCap' && x.kind !== 'noBuy')
    if (bad.length) throw new Error(`m4 ${j.players}p game ${g}: ${bad[0].kind} ${bad[0].message}`)
    lines.push({ p: j.players, g, k, raw: sharesOf(r0)[k], srch: sharesOf(r1)[k], ms: Math.round(ms), dec, sims, refused, skipped, stall: (r0.endReason === 'stall' ? 1 : 0) + (r1.endReason === 'stall' ? 2 : 0), fb: r1.answerFallbacks.filter(p => p === r1.seats[k]).length, turns: r1.turns, maxMs: Math.round(maxMs) })
  }
  return lines
}

// the speed settings a pure-net actor plays with (S3); `--check-every 1 --no-trim` is runGame as it was
const CHECK_EVERY = Number(arg('check-every', '50'))
const TRIM = !flag('no-trim')

function playM3(j: Extract<Job, { kind: 'm3' }>): M3Out {
  const bot = BRAIN === 'v5' ? azWalker('sample', sampleChooser(azBrain(v5()))) : netBot(e0(), { name: 'sample', sample: true })
  const t0 = performance.now(), c0 = process.cpuUsage()
  let games = 0, turns = 0, moves = 0, capped = 0
  while (performance.now() - t0 < j.secs * 1000) {
    const rec = runGame({ set: 'wol', players: games % 2 ? 5 : 4, seed: j.seed, game: games, bots: bot, roundTripEvery: 0, keepLog: false, moveCap: 6000, checkEvery: CHECK_EVERY, trimLog: TRIM })
    games += 1; turns += rec.turns; moves += rec.moves; if (rec.endReason === 'stall') capped += 1
  }
  const c = process.cpuUsage(c0)
  return { games, turns, moves, capped, wall: (performance.now() - t0) / 1000, cpu: (c.user + c.system) / 1e6, pid: process.pid }
}

if (flag('worker')) {
  if (BRAIN !== 'v5') e0()
  process.send!({ ready: process.pid })
  process.on('message', (j: Job | 'bye') => {
    if (j === 'bye') process.exit(0)
    try { process.send!({ out: j.kind === 'm3' ? playM3(j) : playM4(j) }) } catch (e) { process.send!({ error: e instanceof Error ? `${e.message}\n${e.stack}` : String(e) }) }
  })
}

/** Workers, each ready (its net loaded) before the promise resolves. */
function spawnWorkers(n: number): Promise<ChildProcess[]> {
  return Promise.all([...Array(n)].map(() => new Promise<ChildProcess>((resolve, reject) => {
    const k = fork(process.argv[1], ['--worker', '--check-every', String(CHECK_EVERY), ...(TRIM ? [] : ['--no-trim']), '--brain', BRAIN, '--weight-seed', String(WEIGHT_SEED), '--engine', ENGINE], { execArgv: process.execArgv })
    k.once('message', () => resolve(k))
    k.once('error', reject)
  })))
}
const ask = <T,>(k: ChildProcess, j: Job) => new Promise<T>((resolve, reject) => {
  k.once('message', (m: { out?: T; error?: string }) => (m.error ? reject(new Error(m.error)) : resolve(m.out!)))
  k.send(j)
})

// ── power throttling (Windows): execution speed throttling off for the given processes ──

const THROTTLE_PS = `param([string]$Ids, [int]$Off = 1)
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class AzPT {
  [StructLayout(LayoutKind.Sequential)] public struct S { public uint Version; public uint ControlMask; public uint StateMask; }
  [DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr OpenProcess(uint a, bool i, int pid);
  [DllImport("kernel32.dll", SetLastError=true)] public static extern bool SetProcessInformation(IntPtr h, int c, ref S s, int n);
  [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
}
"@
$ok = 0
foreach ($id in $Ids.Split(',')) {
  $h = [AzPT]::OpenProcess(0x1200, $false, [int]$id)
  if ($h -eq [IntPtr]::Zero) { continue }
  $s = New-Object AzPT+S
  $s.Version = 1
  if ($Off -eq 1) { $s.ControlMask = 1; $s.StateMask = 0 } else { $s.ControlMask = 0; $s.StateMask = 0 }
  if ([AzPT]::SetProcessInformation($h, 4, [ref]$s, 12)) { $ok++ }
  [void][AzPT]::CloseHandle($h)
}
Write-Output $ok
`

function optOut(pids: number[]): number {
  const file = join(ROOT, 'tools/throttle.ps1')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, THROTTLE_PS)
  const out = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file, '-Ids', pids.join(',')], { encoding: 'utf8' })
  return Number(out.trim().split(/\s+/).pop())
}

// ── M3 ──

async function m3() {
  const counts = nums(arg('workers', '1,8,12,16,18,20'))
  const secs = Number(arg('secs', '40'))
  const modes = arg('throttle', 'both') === 'both' ? [false, true] : [arg('throttle', 'both') === 'on']
  const file = arg('out', join(ROOT, 'bench/m3.json'))
  mkdirSync(dirname(file), { recursive: true })
  const rows: Record<string, unknown>[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).rows : []
  for (const n of counts) for (const opt of modes) {
    if (rows.some(r => r.workers === n && r.optOut === opt)) continue
    const kids = await spawnWorkers(n)
    const set = opt ? optOut(kids.map(k => k.pid!)) : 0
    const outs = await Promise.all(kids.map((k, i) => ask<M3Out>(k, { kind: 'm3', secs, seed: 9300 + i })))
    for (const k of kids) k.send('bye')
    const gps = outs.map(o => o.games / o.wall)
    const row = {
      workers: n, optOut: opt, optedOut: set, secs,
      gamesPerSec: gps.reduce((a, b) => a + b, 0), gamesPerHour: Math.round(gps.reduce((a, b) => a + b, 0) * 3600),
      perWorker: gps.map(x => Math.round(x * 1000) / 1000), cpuShare: outs.map(o => Math.round((o.cpu / o.wall) * 100) / 100),
      turnsPerSecPerWorker: outs.map(o => Math.round(o.turns / o.wall)),
      brain: BRAIN, games: outs.reduce((a, o) => a + o.games, 0), capped: outs.reduce((a, o) => a + o.capped, 0),
      movesPerGame: Math.round(outs.reduce((a, o) => a + o.moves, 0) / Math.max(1, outs.reduce((a, o) => a + o.games, 0))),
      movesPerSec: Math.round(outs.reduce((a, o) => a + o.moves / o.wall, 0)),
    }
    rows.push(row)
    console.log(JSON.stringify(row))
    writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), cpu: cpus()[0]?.model, rows }, null, 1))
  }
}

// ── one process under the profiler ──

/** Work in this process only, so `node --cpu-prof` sees it: self-play (M3's) or searched decisions (M2's, n 16). */
function prof() {
  const what = argv[1], secs = Number(arg('secs', '30'))
  if (!flag('no-opt-out')) optOut([process.pid])
  const brain = netBrain(e0())
  if (what === 'selfplay') {
    console.log(JSON.stringify(playM3({ kind: 'm3', secs, seed: 9300 })))
    return
  }
  if (what !== 'search') throw new Error('prof selfplay|search')
  const pts: Point[] = []
  for (const players of [4, 5]) for (const { st } of positions(players, 4, 3202, 15)) {
    if (!st.turn || !canAct(st, st.turn.pid) || waitingOn(st).length) continue
    const pt: Point = { st, pid: st.turn.pid, ask: { kind: 'move' }, choices: legalMoves(st, st.turn.pid) }
    if (brain.read(pt.st, pt.pid, pt.ask, pt.choices).keep.length > 1) pts.push(pt)
  }
  const depth = Number(arg('depth', '2')), n = Number(arg('n', '16'))
  const t0 = performance.now()
  let done = 0
  while (performance.now() - t0 < secs * 1000) for (const pt of pts) { gumbelSearch(brain, pt, { n, depth, skipPrior: 2 }); done += 1 }
  console.log(JSON.stringify({ positions: pts.length, searched: done, msDecision: (performance.now() - t0) / done }))
}

// ── M4 ──

/** Elo of a mean share against seats of an equal player: eloOf in sim/dc/ml/evalStats.ts. */
const eloOf = (share: number, players: number) => { const s = Math.min(1 - 1e-6, Math.max(1e-6, share)); return 400 * Math.log10(s / ((1 - s) / (players - 1))) }

export function m4Summary(lines: M4Line[]) {
  const cells = [...new Set(lines.map(l => l.p))].sort().map(p => {
    const xs = lines.filter(l => l.p === p)
    const d = xs.map(l => l.srch - l.raw)
    const fair = 1 / p
    const md = mean(d), se = sd(d) / Math.sqrt(d.length)
    const share = fair + md
    const msDec = xs.reduce((a, l) => a + l.ms, 0) / Math.max(1, xs.reduce((a, l) => a + l.dec, 0))
    return {
      players: p, games: xs.length, srchShare: mean(xs.map(l => l.srch)), rawShare: mean(xs.map(l => l.raw)), diff: md, se,
      elo: eloOf(share, p), eloLo: eloOf(share - 1.96 * se, p), eloHi: eloOf(share + 1.96 * se, p),
      unpairedElo: eloOf(mean(xs.map(l => l.srch)), p),
      msPerSearched: msDec, maxMs: Math.max(...xs.map(l => l.maxMs)), searchedPerGame: mean(xs.map(l => l.dec)), skippedPerGame: mean(xs.map(l => l.skipped)),
      simsPerSearched: xs.reduce((a, l) => a + l.sims, 0) / Math.max(1, xs.reduce((a, l) => a + l.dec, 0)),
      refusedShare: xs.reduce((a, l) => a + l.refused, 0) / Math.max(1, xs.reduce((a, l) => a + l.sims, 0)),
      stallsRaw: xs.filter(l => l.stall & 1).length, stallsSrch: xs.filter(l => l.stall & 2).length, fallbacks: xs.reduce((a, l) => a + l.fb, 0),
      turns: mean(xs.map(l => l.turns)),
    }
  })
  const games = cells.reduce((a, c) => a + c.games, 0)
  const elo = cells.reduce((a, c) => a + c.games * c.elo, 0) / Math.max(1, games)
  const half = Math.sqrt(cells.reduce((a, c) => a + (c.games * (c.eloHi - c.eloLo) / 2) ** 2, 0)) / Math.max(1, games)
  return { cells, pooled: { games, elo, eloLo: elo - half, eloHi: elo + half } }
}

async function m4() {
  const dir = arg('out', '')
  if (!dir) throw new Error('m4 needs --out <dir>')
  mkdirSync(dir, { recursive: true })
  const players = nums(arg('players', '4,5')), games = Number(arg('games', '2000')), chunk = Number(arg('chunk', '10'))
  const n = Number(arg('n', '16')), dArg = arg('depth', 'inf'), depth = dArg === 'inf' ? Infinity : Number(dArg)
  const seed = Number(arg('seed', '7001')), aa = flag('aa'), workers = Number(arg('workers', '16'))
  const cfg = { players, games, n, depth: dArg, seed, aa, weights: E0 }
  const cfgFile = join(dir, 'config.json')
  // the same run (more games may be asked for: it carries on)
  const same = (a: Record<string, unknown>) => JSON.stringify({ ...a, games: 0 }) === JSON.stringify({ ...cfg, games: 0 })
  if (existsSync(cfgFile) && !same(JSON.parse(readFileSync(cfgFile, "utf8")))) throw new Error(`${dir} holds another run: ${readFileSync(cfgFile, "utf8")}`)
  writeFileSync(cfgFile, JSON.stringify(cfg))
  const file = join(dir, 'results.jsonl')
  // one line a deal: a run resumed with another --games or --chunk replays part of a chunk it already holds
  const saved: M4Line[] = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []
  const lines = [...new Map(saved.map(l => [`${l.p}:${l.g}`, l])).values()]
  const done = new Set(lines.map(l => `${l.p}:${l.g}`))
  const jobs: Extract<Job, { kind: 'm4' }>[] = []
  for (let g = 0; g < games; g += chunk) for (const p of players) {
    const to = Math.min(games, g + chunk)
    if ([...Array(to - g).keys()].every(i => done.has(`${p}:${g + i}`))) continue
    jobs.push({ kind: 'm4', players: p, seed, from: g, to, n, depth, aa })
  }
  const total = jobs.length
  console.log(`m4: ${lines.length} deals already, ${total} chunks to play on ${workers} workers`)
  const t0 = Date.now()
  let finished = 0
  const kids = await spawnWorkers(Math.min(workers, Math.max(1, total)))
  if (!flag('no-opt-out')) optOut(kids.map(k => k.pid!))
  const write = () => {
    const s = m4Summary(lines)
    const left = total - finished, rate = finished / ((Date.now() - t0) / 1000)
    writeFileSync(join(dir, 'summary.json'), JSON.stringify({ ...s, config: cfg, chunksLeft: left, minutesLeft: rate ? Math.round(left / rate / 60) : null, at: new Date().toISOString() }, null, 1))
    const md = [`# M4 ${aa ? 'A/A' : `search n=${n} depth=${dArg}`} against raw E0 (seed ${seed})`, '',
      '| players | deals | search share | raw share (same seat, same deal) | paired diff ± se | Elo [95%] | unpaired Elo | ms a searched decision | max ms | searched / game | refused sims |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
      ...s.cells.map(c => `| ${c.players} | ${c.games} | ${f(c.srchShare, 3)} | ${f(c.rawShare, 3)} | ${f(c.diff, 4)} ± ${f(c.se, 4)} | ${f(c.elo, 0)} [${f(c.eloLo, 0)}, ${f(c.eloHi, 0)}] | ${f(c.unpairedElo, 0)} | ${f(c.msPerSearched, 1)} | ${c.maxMs} | ${f(c.searchedPerGame, 0)} | ${f(c.refusedShare * 100, 2)}% |`),
      '', `Pooled: ${f(s.pooled.elo, 0)} Elo [${f(s.pooled.eloLo, 0)}, ${f(s.pooled.eloHi, 0)}] over ${s.pooled.games} deals. Stalls raw/search: ${s.cells.map(c => `${c.stallsRaw}/${c.stallsSrch}`).join(', ')}.`]
    writeFileSync(join(dir, 'summary.md'), md.join('\n') + '\n')
  }
  let next = 0
  await Promise.all(kids.map(async k => {
    while (next < jobs.length && !existsSync(join(dir, 'STOP'))) {
      const j = jobs[next++]
      const out = (await ask<M4Line[]>(k, j)).filter(l => !done.has(`${l.p}:${l.g}`))
      appendFileSync(file, out.map(l => JSON.stringify(l) + '\n').join(''))
      lines.push(...out)
      finished += 1
      if (finished % 4 === 0 || finished === total) {
        write()
        const s = m4Summary(lines)
        console.log(`${finished}/${total} chunks, ${Math.round((Date.now() - t0) / 1000)} s: ${s.cells.map(c => `${c.players}p ${c.games} ${f(c.elo, 0)} [${f(c.eloLo, 0)},${f(c.eloHi, 0)}] ${f(c.msPerSearched, 1)} ms`).join(' | ')}`)
      }
    }
    k.send('bye')
  }))
  write()
  console.log(readFileSync(join(dir, 'summary.md'), 'utf8'))
}

if (!flag('worker')) {
  const cmd = argv[0]
  const run = cmd === 's5' ? async () => s5() : cmd === 'm1' ? async () => m1() : cmd === 'm2' ? async () => m2() : cmd === 'm3' ? m3 : cmd === 'm4' ? m4 : cmd === 'prof' ? async () => prof() : null
  if (!run) { console.error('bench.mjs m1|m2|m3|m4|prof|s5 ...'); process.exit(2) }
  run().then(() => process.exit(0), e => { console.error(e); process.exit(1) })
}

