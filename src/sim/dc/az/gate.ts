// War of Light "az" (docs/az.md, S10): the evaluations. Bundle it, then run the bundle (its workers fork it):
//   npx esbuild src/sim/dc/az/gate.ts --bundle --platform=node --format=esm --outfile=A:/claude-work/az/bundle/gate.mjs --log-level=warning
//   node A:/claude-work/az/bundle/gate.mjs <command> --out <dir> ...
//   h2h    --a <side> --b <side> [--design mirror|ref|solo] [--deals 2000 | 4:2000,5:2000,2:200,3:200] [--players 4,5]
//          one seat one side, the rest the other, on paired deals; mirror (the default) in both directions
//   gate   --candidate <side> --champion <side>
//          the champion rule: 3000/3000/300/300 deals at 4p/5p/2p/3p, the seed the candidate's; writes verdict.json (it
//          crowns nothing)
//   aa     --model <side> [--deals 4:500,5:500]
//          a side against itself: with its best choices (exactly 0), and sampling with dice of each side's own
//   aa     --model <net> --design ref [--seeds 20] [--deals 4:100,5:100]
//          the gate's own statistic on two equal sides with dice of their own, once a seed: how often its interval holds 0
//   panel  --model <side> [--deals 4:1500,5:1500,2:250,3:250] [--opponents master,hard,e0] [--anchors]
//          the benchmark: the side against frozen Master, Hard and E0 (Master at 0); a complete reading goes in the
//          ledger <panel-dir>/rows.jsonl. --anchors also measures Hard and E0 against Master, for the same scale
//   trial  --az <net> --ppo <net> [--extended --az-milestones <hour>=<dir>,... --ppo-milestones ...]
//          [--deals 4:2000,5:2000] [--best-deals 2000] [--search-n 32 --search-deals 200 --search-depth 2]
//          [--slope-deals 1500] [--slope-opponents hard,medium,e0] [--min-deals 2000]
//          S11's verdict. The primary reading: both arms sampling their own policy, a seat's dice the same in both
//          directions; their best choices and a search can only withhold it. After the extension, the benchmark's slope
//          over the last 6 h (the arms sampling there too)
// A <side> is a model directory, blank:<seed>, e0, medium, hard or master. A net side takes --<name>-n <sims> (search at
// play, depth --<name>-depth, default 2), --<name>-sample <salt> (drawn from its odds, not its best) and
// --<name>-weights <file>, <name> being the option that named it (a, b, candidate, champion, model; the trial's az and ppo
// take --az-weights and --ppo-weights alone).
// Common: --out <dir> (required) [--workers 16] [--seed n] [--turn-cap 200] [--move-cap 6000] [--chunk 4]
//   [--panel-dir A:/claude-work/az/panel] [--repo A:/BloodOnTheClocktower] [--no-opt-out]
// How long each takes on this PC: docs/az.md, S10.
// <out> gets config.json, results.jsonl (a line a game, each with the rules hash and the engine's fingerprint),
// summary.json, summary.md and, for gate and trial, verdict.json. The same command again carries on from results.jsonl
// (more deals may be asked); another side, seed, cap, rule or engine under one directory is refused. A STOP file in
// <out> stops it at the chunks in hand. Sim and training only: the app never loads az.
import { fork, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { CARD_HASH, rulesHash } from '../../../utils/dc/az/cards'
import { mix } from '../../../utils/dc/bots/rng'
import { MOVE_CAP, TURN_CAP } from './actor'
import { engineFingerprint } from './fingerprint'
import {
  CUT_LIMIT, GATE_DEALS, GATE_DIFFER, GATE_FLOOR, FLOOR_ON_ESTIMATE, MIX_WEIGHTS, PANEL_DEALS, SLOPE_HOURS, TRIAL_DEALS,
  TRIAL_PASS, TRIAL_WEIGHTS, VARIANTS, cellOf, coverageOf, crownChance, gateVerdict, readable, slopeOf, stalledAt, trialVerdict,
  unready, weighted,
  type Cell, type CutRate, type Design, type Failures, type Milestone, type Pooled, type TrialOptions, type TrialVerdict,
} from './gateStats'
import { ledgerAdd, ledgerRead, type LedgerRow } from './ledger'
import { playMatch } from './match'
import { BOT_KINDS, gateSeed, loadSide, parseSide, settleSide, type Side, type SideEnv, type SideSpec } from './sides'
import { optOut } from './throttle'

const argv = process.argv.slice(2)
const flag = (k: string) => argv.includes(`--${k}`)
const arg = (k: string, d = '') => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d }
const need = (k: string) => { const v = arg(k); if (!v) throw new Error(`az gate: --${k} is needed`); return v }
const int = (k: string, d: number) => {
  const v = Number(arg(k, String(d)))
  if (!Number.isSafeInteger(v) || v < 0) throw new Error(`az gate: --${k} takes a whole number, not ${arg(k)}`)
  return v
}
const short = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 12)

interface Header { seed: number; turnCap: number; moveCap: number; rules: string; cards: string; engine: string }
/** `salt`: deals of its own under one run's seed (the ref A/A's seeds) */
interface Matchup { name: string; design: Design; a: Side; b: Side; salt?: number }
type Deals = Record<number, number>
/** One game. */
interface Line { m: string; p: number; g: number; v: number; s: number; c: number; t: number; mv: number; ms: number; fb?: number; err?: string; id: string; rules: string; engine: string }
interface Job { matchup: Matchup; id: string; p: number; deals: number[]; have: string[]; header: Header; env: SideEnv }

/** What a game of `m` was played between and under (rules and engine stand beside it in every line). */
const idOf = (m: Matchup, h: Header) => short(JSON.stringify([m.design, m.a.id, m.b.id, h.seed, h.turnCap, h.moveCap, h.cards, m.salt ?? 0]))
const keyOf = (m: string, p: number, g: number, v: number) => `${m}|${p}|${g}|${v}`

/** The deals of a job, every variant not yet played. The deal, the seat (g % players) and the room's dice are by (seed,
 *  players, g) alone (and the matchup's salt), so every variant and every matchup of a seed plays the same cards from the
 *  same seats. A sampling seat's dice are the deal's and the seat's, whichever side sits in it. */
function playJob(j: Job): Line[] {
  const { matchup: m, p, header } = j
  const have = new Set(j.have)
  const seed = (m.salt === undefined ? mix(header.seed, p) : mix(header.seed, p, m.salt)) >>> 0
  const lines: Line[] = []
  for (const g of j.deals) {
    VARIANTS[m.design].forEach(([guest, table], v) => {
      if (have.has(`${g}|${v}`)) return
      const k = g % p
      const t0 = performance.now()
      const seats = Array.from({ length: p }, (_, seat) => loadSide(m[seat === k ? guest : table], j.env)({ seed, players: p, game: g, seat }))
      const r = playMatch({ players: p, seed, game: g, seats, turnCap: header.turnCap, moveCap: header.moveCap })
      const winners = r.error ? [] : r.end.winners ?? []
      lines.push({
        m: m.name, p, g, v, s: winners.includes(r.end.seatOrder[k]) ? 1 / winners.length : 0, c: r.capped, t: r.turns, mv: r.moves,
        ms: Math.round(performance.now() - t0), ...(r.fallbacks ? { fb: r.fallbacks } : {}), ...(r.error ? { err: r.error.slice(0, 2000) } : {}),
        id: j.id, rules: header.rules, engine: header.engine,
      })
    })
  }
  return lines
}

// ── the run ──

function atomic(file: string, text: string) {
  writeFileSync(`${file}.tmp`, text)
  for (let i = 0; ; i++) {
    try { renameSync(`${file}.tmp`, file); return } catch (e) {
      // something else is reading it (Windows): a moment later
      if (i >= 50) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
    }
  }
}
const json = (file: string, v: unknown) => atomic(file, JSON.stringify(v, null, 1))

interface Tally { matchup: Matchup; cells: Cell[]; failures: Failures; cuts: CutRate[]; turns: Record<number, number>; fallbacks: number; errors: string[] }

/** Who a variant seats where: 'A at B's table', or a table's own ('B at its own table'). */
function directionOf(design: Design, v: number): string {
  const [guest, table] = VARIANTS[design][v].map(x => x.toUpperCase())
  return guest === table ? `${guest} at its own table` : `${guest} at ${table}'s table`
}

class Run {
  readonly lines = new Map<string, Line>()
  private config: Header & { matchups: Record<string, string> }
  private kids: ChildProcess[] = []
  private readonly t0 = Date.now()
  private played = 0
  stopped = false

  constructor(readonly out: string, readonly header: Header, readonly env: SideEnv, private readonly o: { workers: number; chunk: number; optOut: boolean }) {
    mkdirSync(out, { recursive: true })
    const file = join(out, 'config.json')
    const kept = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Header & { matchups: Record<string, string> } : null
    if (kept) {
      const moved = (Object.keys(header) as (keyof Header)[]).filter(k => kept[k] !== header[k])
      const hint = moved.includes('seed') ? " (a gate's seed is its candidate's unless --seed gives one: each candidate takes its own --out)" : ''
      if (moved.length) throw new Error(`az gate: ${out} holds a run under another ${moved.map(k => `${k} (${kept[k]}, now ${header[k]})`).join(', ')}: use another --out${hint}`)
    }
    this.config = kept ?? { ...header, matchups: {} }
    const results = join(out, 'results.jsonl')
    if (existsSync(results)) {
      const text = readFileSync(results, 'utf8')
      // a run killed mid-write leaves half a line: it is dropped, and the next line starts on its own
      for (const row of text.split('\n')) {
        let l: Line
        try { l = JSON.parse(row) as Line } catch { continue }
        if (l.rules !== header.rules || l.engine !== header.engine) throw new Error(`az gate: ${results} holds games under other rules or another engine`)
        this.lines.set(keyOf(l.m, l.p, l.g, l.v), l)
      }
      if (text && !text.endsWith('\n')) appendFileSync(results, '\n')
    }
  }

  private async hire(n: number) {
    const fresh: ChildProcess[] = []
    while (this.kids.length < n) {
      const k = fork(process.argv[1], ['--worker'], { execArgv: process.execArgv })
      this.kids.push(k)
      fresh.push(k)
    }
    await Promise.all(fresh.map(k => new Promise<void>((done, fail) => {
      k.once('message', () => done())
      k.once('error', fail)
      k.once('exit', code => fail(new Error(`az gate: a worker left as it started (${code})`)))
    })))
    for (const k of fresh) k.removeAllListeners('exit')
    if (fresh.length && this.o.optOut) optOut(fresh.map(k => k.pid!))
  }

  private ask(k: ChildProcess, job: Job) {
    return new Promise<Line[]>((done, fail) => {
      const left = (code: number | null) => fail(new Error(`az gate: a worker left in the middle of a job (${code})`))
      k.once('exit', left)
      k.once('message', (m: { lines?: Line[]; error?: string }) => { k.off('exit', left); if (m.error) fail(new Error(m.error)); else done(m.lines!) })
      k.send(job)
    })
  }

  /** Play whatever of these matchups' first `deals` deals isn't there yet. */
  async play(matchups: readonly Matchup[], deals: Deals): Promise<void> {
    for (const m of matchups) {
      const id = idOf(m, this.header), was = this.config.matchups[m.name]
      const other = (was && was !== id) || [...this.lines.values()].some(l => l.m === m.name && l.id !== id)
      if (other) throw new Error(`az gate: ${this.out} holds "${m.name}" between other sides: use another --out`)
      this.config.matchups[m.name] = id
    }
    json(join(this.out, 'config.json'), this.config)
    const jobs: (Job & { at: number })[] = []
    let games = 0
    for (const m of matchups) {
      const n = VARIANTS[m.design].length
      // a searched game takes minutes: a deal a job, so that little is lost to a stop or a crash
      const chunk = m.a.n || m.b.n ? 1 : this.o.chunk
      for (const [p, count] of Object.entries(deals).map(([p, c]) => [Number(p), c])) {
        const todo: number[] = []
        for (let g = 0; g < count; g++) if (Array.from({ length: n }, (_, v) => this.lines.has(keyOf(m.name, p, g, v))).some(x => !x)) todo.push(g)
        for (let i = 0; i < todo.length; i += chunk) {
          const some = todo.slice(i, i + chunk)
          const have = some.flatMap(g => Array.from({ length: n }, (_, v) => v).filter(v => this.lines.has(keyOf(m.name, p, g, v))).map(v => `${g}|${v}`))
          games += some.length * n - have.length
          // `at`: how far through its matchup and count the job is, so every cell fills at the same pace
          jobs.push({ matchup: m, id: idOf(m, this.header), p, deals: some, have, header: this.header, env: this.env, at: i / todo.length })
        }
      }
    }
    if (!jobs.length) return
    jobs.sort((a, b) => a.at - b.at)
    await this.hire(Math.min(this.o.workers, jobs.length))
    console.log(`az gate: ${games} games to play (${this.lines.size} already there) on ${this.kids.length} workers`)
    const results = join(this.out, 'results.jsonl')
    const t0 = Date.now()
    let next = 0, done = 0, said = t0
    await Promise.all(this.kids.map(async k => {
      while (next < jobs.length) {
        if (existsSync(join(this.out, 'STOP'))) { this.stopped = true; return }
        const { at: _at, ...job } = jobs[next++]
        const lines = await this.ask(k, job)
        appendFileSync(results, lines.map(l => JSON.stringify(l) + '\n').join(''))
        for (const l of lines) this.lines.set(keyOf(l.m, l.p, l.g, l.v), l)
        done += lines.length
        this.played += lines.length
        if (Date.now() - said > 20_000) {
          said = Date.now()
          const rate = done / ((said - t0) / 1000)
          console.log(`  ${done}/${games} games, ${rate.toFixed(1)} a second, about ${Math.ceil((games - done) / rate / 60)} min left`)
        }
      }
    }))
    if (this.stopped) console.log(`az gate: STOP in ${this.out}: stopped with ${done} of ${games} games played`)
  }

  /** The cells of a matchup over its first `deals` deals: a deal counts when every game of it is there and none failed.
   *  The cut-off rates are over every game there, a count and a direction at a time. */
  tally(m: Matchup, deals: Deals): Tally {
    const n = VARIANTS[m.design].length
    const cells: Cell[] = [], errors: string[] = [], cuts: CutRate[] = []
    const failed: Record<number, number> = {}, turns: Record<number, number> = {}
    let games = 0, bad = 0, fallbacks = 0
    for (const [p, count] of Object.entries(deals).map(([p, c]) => [Number(p), c])) {
      const a: number[] = [], b: number[] = []
      const seen = new Array<number>(n).fill(0), cut = new Array<number>(n).fill(0)
      let long = 0
      for (let g = 0; g < count; g++) {
        const of = Array.from({ length: n }, (_, v) => this.lines.get(keyOf(m.name, p, g, v)))
        of.forEach((l, v) => {
          if (!l) return
          games++; seen[v]++; long += l.t; cut[v] += l.c ? 1 : 0; fallbacks += l.fb ?? 0
          if (l.err) { bad++; if (errors.length < 5) errors.push(l.err) }
        })
        if (of.some(l => !l)) continue
        if (of.some(l => l!.err)) { failed[p] = (failed[p] ?? 0) + 1; continue }
        a.push(of[0]!.s)
        if (n > 1) b.push(of[1]!.s)
      }
      if (!count) continue
      cells.push(cellOf(m.design, p, a, b))
      seen.forEach((s, v) => cuts.push({ players: p, variant: v, direction: directionOf(m.design, v), games: s, cut: cut[v], rate: s ? cut[v] / s : 0 }))
      const all = seen.reduce((x, y) => x + y, 0)
      turns[p] = all ? long / all : 0
    }
    cells.sort((x, y) => x.players - y.players)
    cuts.sort((x, y) => x.players - y.players || x.variant - y.variant)
    return { matchup: m, cells, failures: { games, errors: bad, deals: failed }, cuts, turns, fallbacks, errors }
  }

  /** This start's clock: seconds, games played and games a second. */
  clock() {
    const secs = (Date.now() - this.t0) / 1000
    return { secs: Math.round(secs * 10) / 10, games: this.played, gamesPerSec: Math.round((this.played / secs) * 100) / 100 }
  }

  close() { for (const k of this.kids) { k.removeAllListeners('exit'); k.send('bye') } }
}

/** A tally as `unready` reads it. */
const named = (t: Tally) => ({ name: t.matchup.name, cells: t.cells, failures: t.failures })

// ── the reports ──

const num = (x: number, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '-')
const span = (x: { elo: number; lo: number; hi: number; edge?: boolean }) => `${num(x.elo)} [${num(x.lo)}, ${num(x.hi)}]${x.edge ? ' (a bound)' : ''}`
const pooledLine = (what: string, x: Pooled, weights: Readonly<Record<number, number>>) =>
  `**${what}: ${span(x)} Elo**, weighted ${x.counts.map(p => `${p}p ${weights[p]}`).join(', ')}${x.missing.length ? ` (no deals at ${x.missing.map(p => `${p}p`).join(', ')}: the rest scaled up)` : ''}.`

function table(t: Tally): string[] {
  const d = t.matchup.design
  const extra = d === 'ref' ? ['B at that seat', 'c', 'corr', 'deals differing', 'plain paired', 'A alone']
    : d === 'mirror' ? ['A at B\'s table', 'B at A\'s table', 'B\'s share', 'corr'] : []
  const ways = VARIANTS[d].map((_, v) => `cut off: ${directionOf(d, v)}`)
  const head = ['players', 'deals', 'A share', 'fair', 'Elo A over B [95%]', ...extra, 'turns', ...ways]
  const rows = t.cells.map(c => [
    c.players, c.deals, num(c.share, 3), num(c.fair, 3), span(c),
    ...(c.ref ? [num(c.ref.share, 3), num(c.ref.c, 2), num(c.corr ?? 0, 2), c.differ ?? 0, span(c.ref.paired), span(c.guest)] : []),
    ...(c.other ? [span(c.guest), span(c.other), num(c.other.share, 3), num(c.corr ?? 0, 2)] : []),
    num(t.turns[c.players]),
    ...VARIANTS[d].map((_, v) => { const x = t.cuts.find(r => r.players === c.players && r.variant === v); return x ? `${num(100 * x.rate)}% (${x.cut}/${x.games})` : '-' }),
  ])
  return [
    `A = ${t.matchup.a.label} (\`${t.matchup.a.id}\`), B = ${t.matchup.b.label} (\`${t.matchup.b.id}\`), ${d}.`, '',
    `| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map(r => `| ${r.join(' | ')} |`),
  ]
}

function notes(run: Run, tallies: readonly Tally[]): string[] {
  const out: string[] = []
  const sides = new Map(tallies.flatMap(t => [t.matchup.a, t.matchup.b]).map(s => [s.id, s]))
  for (const s of sides.values()) if (s.notes.length) out.push(`${s.label} was saved under other ${s.notes.join(', ')}: it is measured under this run's.`)
  const errors = tallies.reduce((n, t) => n + t.failures.errors, 0), falls = tallies.reduce((n, t) => n + t.fallbacks, 0)
  if (errors) out.push(`${errors} games failed (their deals are left out). First: ${tallies.flatMap(t => t.errors)[0]}`)
  if (falls) out.push(`${falls} answers were stood in for (a seat reached no allowed count, or was refused).`)
  const stuck = tallies.filter(t => stalledAt(t.cuts).length).map(t => t.matchup.name)
  if (stuck.length) out.push(`Over ${100 * CUT_LIMIT}% of a direction's games were cut off at a cap in: ${stuck.length > 8 ? `${stuck.slice(0, 8).join(', ')} and ${stuck.length - 8} more` : stuck.join(', ')}.`)
  const h = run.header, c = run.clock()
  out.push(`Rules ${h.rules}, cards ${h.cards}, engine ${h.engine}, seed ${h.seed}, caps ${h.turnCap} turns / ${h.moveCap} moves.`)
  out.push(c.games ? `This start: ${c.games} games in ${c.secs} s (${c.gamesPerSec} a second).` : 'This start played nothing: every game was there.')
  return out
}

function write(run: Run, command: string, title: string, tallies: readonly Tally[], body: string[], extra: Record<string, unknown> = {}) {
  const md = [`# ${title}`, '', ...body, '', ...notes(run, tallies).map(n => `- ${n}`)]
  atomic(join(run.out, 'summary.md'), md.join('\n') + '\n')
  json(join(run.out, 'summary.json'), {
    command, at: new Date().toISOString(), stopped: run.stopped, header: run.header, clock: run.clock(),
    matchups: tallies.map(t => ({
      name: t.matchup.name, design: t.matchup.design, a: t.matchup.a, b: t.matchup.b, cells: t.cells,
      pooled: weighted(t.cells, MIX_WEIGHTS), failures: t.failures, cutOff: t.cuts, turns: t.turns, fallbacks: t.fallbacks,
    })),
    ...extra,
  })
  console.log(readFileSync(join(run.out, 'summary.md'), 'utf8'))
}

// ── the commands ──

function dealsFrom(d: Readonly<Deals>): Deals {
  const text = arg('deals')
  const players = arg('players')
  const counts = players ? players.split(',').map(Number) : Object.keys(d).map(Number)
  const out: Deals = {}
  if (text.includes(':')) {
    for (const part of text.split(',')) { const [p, n] = part.split(':').map(Number); out[p] = n }
  } else for (const p of counts) out[p] = text ? Number(text) : d[p] ?? Math.max(...Object.values(d))
  for (const [p, n] of Object.entries(out)) if (![2, 3, 4, 5].includes(Number(p)) || !Number.isSafeInteger(n) || n < 0) throw new Error(`az gate: --deals ${text} / --players ${players}: no`)
  return out
}

/** What every command starts with; `open` makes the run, under `seed` unless --seed gives one. */
function setup() {
  const out = need('out')
  if (/[\\/]sim-out([\\/]|$)/i.test(resolve(out))) throw new Error('az gate: sim-out/ holds the frozen ppo runs: use another --out')
  // the run's own process works too (the fingerprint, the bots' marks)
  if (!flag('no-opt-out')) optOut([process.pid])
  const env: SideEnv = { panelDir: resolve(arg('panel-dir', 'A:/claude-work/az/panel')), repo: resolve(arg('repo', 'A:/BloodOnTheClocktower')) }
  const under = { turnCap: int('turn-cap', TURN_CAP), moveCap: int('move-cap', MOVE_CAP), engine: engineFingerprint() }
  const settle = (spec: SideSpec) => settleSide(spec, env, { turnCap: under.turnCap, moveCap: under.moveCap, engineHash: under.engine })
  const side = (text: string, name: string) => settle(parseSide(text, {
    weights: arg(`${name}-weights`) || undefined, n: int(`${name}-n`, 0), depth: int(`${name}-depth`, 2), sample: int(`${name}-sample`, 0),
  }))
  const open = (seed: number) => new Run(resolve(out), { seed: int('seed', seed), ...under, rules: rulesHash(), cards: CARD_HASH }, env,
    { workers: Math.max(1, int('workers', 16)), chunk: Math.max(1, int('chunk', 4)), optOut: !flag('no-opt-out') })
  return { env, settle, side, open }
}

async function h2h() {
  const { side, open } = setup()
  const design = arg('design', 'mirror') as Design
  if (!VARIANTS[design]) throw new Error(`az gate: --design is mirror, ref or solo, not ${design}`)
  const m: Matchup = { name: 'h2h', design, a: side(need('a'), 'a'), b: side(need('b'), 'b') }
  const run = open(0x11ead)
  const deals = dealsFrom(TRIAL_DEALS)
  await run.play([m], deals)
  const t = run.tally(m, deals)
  write(run, 'h2h', `Head to head: ${m.a.label} against ${m.b.label}`, [t], [pooledLine('A over B', weighted(t.cells), MIX_WEIGHTS), '', ...table(t)])
  run.close()
}

async function gate() {
  const { side, open } = setup()
  const m: Matchup = { name: 'gate', design: 'ref', a: side(need('candidate'), 'candidate'), b: side(need('champion'), 'champion') }
  const run = open(gateSeed(m.a.id))
  const deals = dealsFrom(GATE_DEALS)
  await run.play([m], deals)
  const t = run.tally(m, deals)
  const v = gateVerdict(t.cells, { failures: t.failures, cuts: t.cuts })
  const chances = [0, 10, 20, 30, 50].map(delta => ({ delta, chance: crownChance(t.cells, delta) }))
  json(join(run.out, 'verdict.json'), {
    ...v, at: new Date().toISOString(), candidate: m.a, champion: m.b, header: run.header, chances,
    cells: t.cells.map(c => ({ players: c.players, deals: c.deals, differ: c.differ, elo: c.elo, lo: c.lo, hi: c.hi, edge: c.edge })),
    floor: { elo: GATE_FLOOR, onTheEstimateAt: FLOOR_ON_ESTIMATE }, differNeeded: GATE_DIFFER, cutOff: { limit: CUT_LIMIT, rates: t.cuts },
  })
  write(run, 'gate', `Champion gate: ${v.verdict}`, [t], [
    `**Verdict: ${v.verdict}**${v.verdict === v.would ? '' : ` (on these numbers the rule would say: ${v.would})`}. ${v.reasons.join('; ')}. Measurement only: nothing is crowned in the app.`, '',
    pooledLine('Candidate over champion', v.weighted, MIX_WEIGHTS), '', ...table(t), '',
    t.cells.some(c => c.edge) ? 'A count where one side won everything or nothing: its Elo is a bound, and no crown chances are estimated.'
      : `With intervals this wide the rule crowns a candidate truly ahead at every count by ${chances.map(c => `${c.delta} Elo ${num(100 * c.chance)}%`).join(', ')} of the time.`,
  ], { verdict: v })
  run.close()
}

/** A net side sampling its own odds with dice `salt`. */
const sampling = (s: Side, salt: number): Side => ({ ...s, sample: salt, id: `${s.id},sample=${salt}`, label: `${s.label} sampling (dice ${salt})` })

async function aa() {
  const { side, open } = setup()
  const model = side(need('model'), 'model')
  const design = arg('design', 'mirror')
  if (design !== 'mirror' && design !== 'ref') throw new Error(`az gate: aa takes --design mirror or ref, not ${design}`)
  const net = !BOT_KINDS.includes(model.kind) && !model.n && !model.sample
  if (design === 'ref' && !net) throw new Error('az gate: aa --design ref needs a net on its best choice (it makes it sample)')
  const run = open(0xaa17)
  if (design === 'ref') await aaRef(run, model)
  else {
    const matchups: Matchup[] = [{ name: 'same', design: 'mirror', a: model, b: model }]
    if (net) matchups.push({ name: 'noise', design: 'mirror', a: sampling(model, 1), b: sampling(model, 2) })
    const deals = dealsFrom({ 4: 500, 5: 500 })
    await run.play(matchups, deals)
    const tallies = matchups.map(m => run.tally(m, deals))
    write(run, 'aa', `A/A: ${model.label} against itself`, tallies, tallies.flatMap(t => {
      const alone = t.cells.map(c => ({ ...c, ...c.guest }))
      return [
        `## ${t.matchup.name === 'same' ? 'The same choices on both sides (the paired reading must be exactly 0)' : 'Each side sampling with dice of its own (noise: the interval must cover 0)'}`, '',
        pooledLine('A over B', weighted(t.cells), MIX_WEIGHTS),
        pooledLine('One direction alone, against a fair seat (unpaired)', weighted(alone), MIX_WEIGHTS), '', ...table(t), '',
      ]
    }))
  }
  run.close()
}

/** The gate's statistic on two equal sides that choose with other dice, seed after seed: the truth is 0, so how often its
 *  interval holds 0 and how the estimates spread against what the intervals claim are what it is worth. */
async function aaRef(run: Run, model: Side) {
  const a = sampling(model, 1), b = sampling(model, 2)
  const matchups: Matchup[] = Array.from({ length: Math.max(1, int('seeds', 20)) }, (_, i) => ({ name: `ref-${i + 1}`, design: 'ref', a, b, salt: i + 1 }))
  const deals = dealsFrom({ 4: 100, 5: 100 })
  await run.play(matchups, deals)
  const tallies = matchups.map(m => run.tally(m, deals))
  const counts = Object.keys(deals).map(Number).sort((x, y) => x - y)
  const estimators: [string, (c: Cell) => Cell][] = [
    ['the gate\'s (ref)', c => c],
    ['plain paired difference', c => ({ ...c, ...c.ref!.paired })],
    ['guest alone', c => ({ ...c, ...c.guest })],
  ]
  const coverage = estimators.flatMap(([estimator, of]) => {
    const cells = tallies.map(t => t.cells.filter(c => c.deals > 0).map(of))
    const rows = counts.map(p => ({ estimator, what: `${p}p`, ...coverageOf(cells.map(cs => cs.find(c => c.players === p)).filter((c): c is Cell => !!c)) }))
    return [...rows, { estimator, what: 'weighted', ...coverageOf(cells.map(cs => weighted(cs))) }]
  })
  const meanOf = (p: number, f: (c: Cell) => number) => {
    const xs = tallies.flatMap(t => t.cells.filter(c => c.players === p && c.deals > 0).map(f))
    return xs.reduce((x, y) => x + y, 0) / Math.max(1, xs.length)
  }
  write(run, 'aa', `A/A of the gate's statistic: ${model.label} against itself, ${matchups.length} seeds`, tallies, [
    'Both sides are this net sampling its own odds, each with dice of its own; the candidate\'s game and the champion\'s share the deal and the other seats\' dice. The true difference is 0.', '',
    '| estimator | count | readings | intervals holding 0 | mean Elo (its standard error) | spread of the estimates | spread the intervals claim |', '| --- | --- | --- | --- | --- | --- | --- |',
    ...coverage.map(c => `| ${c.estimator} | ${c.what} | ${c.n} | ${c.held} (${num(100 * c.held / Math.max(1, c.n))}%) | ${num(c.mean, 1)} (${num(c.sd / Math.sqrt(Math.max(1, c.n)), 1)}) | ${num(c.sd, 1)} | ${num(c.claimed, 1)} |`), '',
    ...counts.map(p => `At ${p}p: mean coefficient c ${num(meanOf(p, c => c.ref!.c), 2)}, correlation of a deal's two games ${num(meanOf(p, c => c.corr ?? 0), 2)}, deals differing ${num(meanOf(p, c => c.differ ?? 0), 1)} of ${deals[p]}.`), '',
    `| seed | weighted [95%] | ${counts.map(p => `${p}p [95%]`).join(' | ')} |`, `| --- | --- | ${counts.map(() => '---').join(' | ')} |`,
    ...tallies.map((t, i) => `| ${i + 1} | ${span(weighted(t.cells))} | ${t.cells.map(c => span(c)).join(' | ')} |`),
  ], { coverage })
}

/** What two panel readings must share to be set side by side. */
const panelKey = (h: Header, deals: Deals, opponents: readonly Side[]) => JSON.stringify([h.rules, h.cards, h.engine, h.seed, h.turnCap, h.moveCap, deals, opponents.map(o => o.id)])

async function panel() {
  const { env, side, open } = setup()
  const model = side(need('model'), 'model')
  const names = arg('opponents', 'master,hard,e0').split(',')
  const opponents = names.map(n => settleSide(parseSide(n), env))
  const matchups: Matchup[] = opponents.map((o, i) => ({ name: `vs-${names[i]}`, design: 'solo', a: model, b: o }))
  if (flag('anchors')) {
    const master = settleSide(parseSide('master'), env)
    for (const n of ['hard', 'e0']) matchups.push({ name: `anchor-${n}`, design: 'solo', a: settleSide(parseSide(n), env), b: master })
  }
  const run = open(0x9a7e1)
  const deals = dealsFrom(PANEL_DEALS)
  await run.play(matchups, deals)
  const tallies = matchups.map(m => run.tally(m, deals))
  const against = tallies.filter(t => t.matchup.name.startsWith('vs-'))
  const not = unready(tallies.map(named), deals, run.stopped)
  const complete = !not
  const key = panelKey(run.header, deals, opponents)
  const row: LedgerRow = {
    at: new Date().toISOString(), model: model.label, id: model.id, key, rules: run.header.rules, engine: run.header.engine,
    opponents: Object.fromEntries(against.map(t => {
      const all = weighted(t.cells)
      return [t.matchup.name.slice(3), { elo: all.elo, lo: all.lo, hi: all.hi, counts: Object.fromEntries(t.cells.map(c => [c.players, c.elo])) }]
    })),
  }
  const ledger = arg('ledger', join(env.panelDir, 'rows.jsonl'))
  if (complete) ledgerAdd(ledger, row)
  const rows = ledgerRead(ledger)
  const comparable = rows.filter(r => r.key === key)
  const master = row.opponents.master
  const anchors = tallies.filter(t => t.matchup.name.startsWith('anchor-'))
  write(run, 'panel', `Benchmark panel: ${model.label}`, tallies, [
    master ? `**On the Master scale (Master = 0): ${model.label} ${span({ ...master })}**${anchors.map(t => `, ${t.matchup.a.label} ${span(weighted(t.cells))}`).join('')}.` : 'Master was left out, so nothing is on the Master scale.',
    ...(not ? [`This reading is ${not.verdict}, so it is not in the ledger: ${not.why}.`] : []), '',
    ...tallies.flatMap(t => [`## ${t.matchup.a.label} against ${t.matchup.b.label}`, '', pooledLine('Elo over that table', weighted(t.cells), MIX_WEIGHTS), '', ...table(t), '']),
    `## The ledger's readings under the same rules, engine, bots, seed and deals (${comparable.length}; ${rows.length - comparable.length} others are not comparable)`, '',
    `| when | model | ${names.map(n => `vs ${n}`).join(' | ')} |`, `| --- | --- | ${names.map(() => '---').join(' | ')} |`,
    ...comparable.slice(-40).map(r => `| ${r.at.slice(0, 16)} | ${r.model} | ${names.map(n => (r.opponents[n] ? span(r.opponents[n]) : '-')).join(' | ')} |`),
  ], { complete, row })
  run.close()
}

function milestones(k: string): { hour: number; dir: string }[] {
  return arg(k).split(',').filter(Boolean).map(x => {
    const i = x.indexOf('='), hour = Number(x.slice(0, i))
    if (i < 1 || !Number.isFinite(hour)) throw new Error(`az gate: --${k} takes <hour>=<dir>,..., not ${x}`)
    return { hour, dir: x.slice(i + 1) }
  })
}

/** The benchmark's slope over each arm's last SLOPE_HOURS: every milestone, sampling its own odds, against one frozen
 *  opponent, the first that can be read at all of them. */
async function slopePhase(run: Run, env: SideEnv, settle: (s: SideSpec) => Side) {
  const text: string[] = [], tallies: Tally[] = []
  const done = (options: Pick<TrialOptions, 'slopes' | 'slopeProblem'>) => ({ options, text, tallies })
  const stop = (verdict: 'incomplete' | 'invalid', why: string) => done({ slopeProblem: { verdict, why } })
  const arms = { az: milestones('az-milestones'), ppo: milestones('ppo-milestones') }
  // only the last hours are played: the slope reads no others
  for (const a of ['az', 'ppo'] as const) {
    const last = Math.max(...arms[a].map(m => m.hour))
    arms[a] = arms[a].filter(m => m.hour >= last - SLOPE_HOURS)
  }
  if (arms.az.length < 2 || arms.ppo.length < 2) {
    return stop('incomplete', `give two or more milestones from each arm's last ${SLOPE_HOURS} h (--az-milestones, --ppo-milestones <hour>=<dir>,...) and run the same command again`)
  }
  const each = int('slope-deals', 1500)
  const deals: Deals = { 4: each, 5: each }
  // Hard; Medium for arms too young to be read against it; E0 for arms past it. Not Master unless asked: its table costs
  // about 20 times theirs (hours over the milestones), and it stands between Hard and E0
  for (const name of arg('slope-opponents', 'hard,medium,e0').split(',')) {
    const opponent = settleSide(parseSide(name), env)
    const list = (['az', 'ppo'] as const).flatMap(a => arms[a].map(m => ({
      arm: a, hour: m.hour,
      matchup: { name: `slope-${a}-h${m.hour}-vs-${name}`, design: 'solo' as Design, a: settle(parseSide(m.dir, { weights: arg(`${a}-weights`) || undefined, sample: 1 })), b: opponent },
    })))
    await run.play(list.map(x => x.matchup), deals)
    const read = list.map(x => ({ ...x, t: run.tally(x.matchup, deals) }))
    tallies.push(...read.map(x => x.t))
    text.push('', `## Benchmark against ${opponent.label}`, '', '| arm | hour | Elo [95%] | 4p share | 5p share | cut off 4p, 5p |', '| --- | --- | --- | --- | --- | --- |',
      ...read.map(x => `| ${x.arm} | ${x.hour} | ${span(weighted(x.t.cells, TRIAL_WEIGHTS))} | ${x.t.cells.map(c => num(c.share, 3)).join(' | ')} | ${x.t.cuts.map(c => `${num(100 * c.rate)}%`).join(', ')} |`))
    const not = unready(read.map(x => named(x.t)), deals, run.stopped)
    if (not) return done({ slopeProblem: { verdict: not.verdict, why: `the slope games: ${not.why}` } })
    if (!read.every(x => readable(x.t.cells))) { text.push('', `${opponent.label} can't be read at every milestone (too few wins or losses): the next opponent is tried.`); continue }
    const points = (a: 'az' | 'ppo'): Milestone[] => read.filter(x => x.arm === a).map(x => {
      const all = weighted(x.t.cells, TRIAL_WEIGHTS)
      return { hour: x.hour, elo: all.elo, half: all.half }
    })
    const a = slopeOf(points('az')), p = slopeOf(points('ppo'))
    if (!a || !p) return stop('incomplete', 'each arm needs milestones at two different hours')
    text.push('', `Slope over the last ${SLOPE_HOURS} h, Elo an hour: AZ ${num(a.slope, 1)} ± ${num(1.96 * a.se, 1)} (hours ${a.from} to ${a.to}), PPO ${num(p.slope, 1)} ± ${num(1.96 * p.se, 1)} (hours ${p.from} to ${p.to}).`)
    return done({ slopes: { az: a, ppo: p, against: opponent.label } })
  }
  return done({})
}

async function trial() {
  const { env, settle, open } = setup()
  for (const k of ['az', 'ppo']) {
    for (const o of ['n', 'depth', 'sample']) if (flag(`${k}-${o}`)) throw new Error(`az gate: the trial says how its nets choose: no --${k}-${o}`)
  }
  const sims = int('search-n', 32), depth = int('search-depth', 2)
  if (!sims) throw new Error('az gate: the trial\'s search reading needs --search-n of 1 or more')
  const arm = (k: 'az' | 'ppo', how: Partial<SideSpec>) => settle(parseSide(need(k), { weights: arg(`${k}-weights`) || undefined, ...how }))
  // the same salt on both arms: a seat's dice are the same whichever arm sits in it (common random numbers)
  const primary: Matchup = { name: 'az-v-ppo', design: 'mirror', a: arm('az', { sample: 1 }), b: arm('ppo', { sample: 1 }) }
  const best: Matchup = { name: 'az-v-ppo-best', design: 'mirror', a: arm('az', {}), b: arm('ppo', {}) }
  const searched: Matchup = { name: 'az-v-ppo-search', design: 'mirror', a: arm('az', { n: sims, depth }), b: arm('ppo', { n: sims, depth }) }
  const run = open(0x7121a1)
  const deals = dealsFrom(TRIAL_DEALS)
  const both = (n: number): Deals => ({ 4: n, 5: n })
  const bestDeals = both(int('best-deals', TRIAL_DEALS[4])), searchDeals = both(int('search-deals', 200))
  const extended = flag('extended')
  // the deals a verdict needs at 4p and 5p (fewer only to try the command out; verdict.json says what it was)
  const least = int('min-deals', TRIAL_DEALS[4])
  await run.play([primary], deals)
  await run.play([best], bestDeals)
  await run.play([searched], searchDeals)
  const t = run.tally(primary, deals), tb = run.tally(best, bestDeals), ts = run.tally(searched, searchDeals)
  const secondary = [
    { name: 'best move', cells: tb.cells, failures: tb.failures, need: bestDeals, cuts: tb.cuts },
    { name: `search n=${sims}`, cells: ts.cells, failures: ts.failures, need: searchDeals, cuts: ts.cuts },
  ]
  const rule: TrialOptions = { extended, need: both(least), failures: t.failures, cuts: t.cuts, secondary }
  let verdict: TrialVerdict = trialVerdict(t.cells, rule)
  let slope: Awaited<ReturnType<typeof slopePhase>> | null = null
  if (extended && verdict.verdict === 'inconclusive') {
    slope = await slopePhase(run, env, settle)
    verdict = trialVerdict(t.cells, { ...rule, ...slope.options })
  }
  const tallies = [t, tb, ts, ...(slope?.tallies ?? [])]

  json(join(run.out, 'verdict.json'), {
    ...verdict, at: new Date().toISOString(), extended, az: primary.a, ppo: primary.b, header: run.header, pass: TRIAL_PASS,
    primary: 'both arms sampling their own policy at temperature 1, a seat\'s dice the same in both directions',
    need: rule.need, secondaryNeed: { best: bestDeals, search: searchDeals },
    cells: t.cells.map(c => ({ players: c.players, deals: c.deals, elo: c.elo, lo: c.lo, hi: c.hi })),
    secondaryCells: secondary.map(s => ({ name: s.name, cells: s.cells.map(c => ({ players: c.players, deals: c.deals, elo: c.elo, lo: c.lo, hi: c.hi })) })),
    cutOff: { limit: CUT_LIMIT, matchups: Object.fromEntries(tallies.map(x => [x.matchup.name, x.cuts])) },
  })
  const reading = (title: string, x: Tally) => ['', `## ${title}`, '', pooledLine('AZ over PPO', weighted(x.cells, TRIAL_WEIGHTS), TRIAL_WEIGHTS), '', ...table(x)]
  write(run, 'trial', `Trial, AZ against PPO: ${verdict.verdict}${verdict.arm ? ` (${verdict.arm.toUpperCase()}, by the ${verdict.by})` : ''}`, tallies, [
    `**Verdict: ${verdict.verdict}.** ${verdict.next}.${verdict.withheld ? ` ${verdict.withheld}.` : ''}${verdict.stalled.length ? ` Cut off: ${verdict.stalled.map(c => `${c.players}p ${c.direction} ${num(100 * c.rate)}%`).join(', ')}.` : ''}`,
    ...reading('The primary reading: both arms sampling their own policy (common dice)', t),
    ...reading('Secondary: both arms\' best choices (can withhold, never give)', tb),
    ...reading(`Secondary: both arms with a search at play, n=${sims}, depth ${depth} (can withhold, never give)`, ts),
    ...(slope?.text ?? []),
  ], { verdict })
  run.close()
}

// ── start ──

if (flag('worker')) {
  process.on('disconnect', () => process.exit(0))
  process.on('message', (j: Job | 'bye') => {
    if (j === 'bye') process.exit(0)
    try { process.send!({ lines: playJob(j) }) } catch (e) {
      try { process.send!({ error: e instanceof Error ? e.stack ?? e.message : String(e) }) } catch { process.exit(1) }
    }
  })
  process.send!({ ready: process.pid })
} else {
  const commands: Record<string, () => Promise<void>> = { h2h, gate, aa, panel, trial }
  const run = commands[argv[0]]
  if (!run) { console.error(`az gate: ${Object.keys(commands).join(' | ')} --out <dir> ... (see the top of src/sim/dc/az/gate.ts)`); process.exit(2) }
  run().then(() => process.exit(0), e => { console.error(e instanceof Error ? e.message : e); process.exit(1) })
}
