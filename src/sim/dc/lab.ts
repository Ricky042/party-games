// The War of Light lab: the league, the fit, the balance scorecard and the trials, played on many cores (pool.ts).
// Run from a bundle (tools: `npm run sim:lab -- <stage> …`, which builds sim-out/bundle/lab.mjs and runs it):
//   play      --bots "a;b;…" --counts 4,5 --games 200          a table of bots, lift by bot
//   league    candidates against the frozen Hard (hard-v0), both ways round, and against each other
//   exploit   every specialist (a colour, a keyword, attack, power…) alone against a table of the expert
//   fit       self-play with exploring bots, a value table fitted, the new bot played against the last; repeated
//   score     the balance scorecard (heroes, seats, commanders, cards, archetypes, keywords, length, degenerate turns)
//   full      the full read: two tables at detail 3 (cards, buy timing, archetypes, keywords, deck size, Power curve, pairs,
//             commanders), written to <out>/full/{summary.md,result.json,rows.jsonl,proposals.md}
//   thin      the thin-deck bot against the expert, the field, ablations, heroes, rule levers and the oracle ceiling
//   ablate    each hero's commander: never called, as the bot calls it, called on sight
//   trials    forced-buy trials: a seat that buys X whenever it can against the same seat never buying it
//   pairs     the same for pairs of cards
//   patches   every patch in sim-out/patches against the game as it is
//   oracle    the search oracle against the expert
//   climb     the champion loop: self-play, fit, gate, hall of fame, promote; until <out>/STOP (climb.ts); climb-report
//   endless   play the full read's tables until <out>/endless/STOP exists (or it's killed); report: the full read of them all
//   rebalance the auto-balance tuner: rounds of candidate changes raced on paired deals under two judges (rebalance/run.ts; docs/sim.md); rebalance-report
//   suite     the balance suite (suite/run.ts; docs/sim.md): --do score = the scorecard of the game as it stands (--pool balanced: Balanced)
//   value     the card value ledger (base set): what each card makes when played, in Power-equivalents, by phase and
//             against a cost curve (value/; docs/sim.md), written to <out>/value/{summary.md,result.json,batches/};
//             --endless [--hours h] keeps adding batches until <out>/value/STOP; --reread values the pile without playing
//   overnight every stage in turn, each resumable, with a status file
// Common: --out <dir> --workers 12 --seed 1 --scale 1 --model <file|none|shipped> --nodes <cap> --counts 2,3,4,5
// Nothing here writes to src/: a fitted model is a file under sim-out/ until someone copies it into tuned/wolExpert.json.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, appendFileSync, copyFileSync, unlinkSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { PLAN_KINDS } from '../../utils/dc/bots/planner'
import { FitSums, fitModel, fitSpace } from './fit'
import { chunks, runPool, workerMain, HEROES, type Row, type Task } from './pool'
import { loadPatch } from './patch'
import { CARDS, DRAWS, NAME, Score, scoreMd } from './balance'
import { Full, fullMd, proposalsMd, type FullExtra } from './analysis'
import { COUNT_WEIGHT, Paired, Tally, f1, f2, liftCells, liftLine, pct, table } from './stats'
import { AnswerGrad, stepAnswers } from './answerSearch'
import { gateVerdict, hofOk, hofPick, lite, progressHtml, progressMd, type ChampionEntry, type GenRecord } from './climb'
import { clampAnswers, DEFAULT_ANSWER_PARAMS, type AnswerParams } from '../../utils/dc/bots/answers'
import type { ExpertModel } from '../../utils/dc/bots/expert'
import { expertModel } from '../../utils/dc/bots/tuned'
import { stageLineages, stageLineagesReport } from './leagueRun'
import { stageRebalance, stageRebalanceReport } from './rebalance/run'
import { stageSuite } from './suite/run'
import { valuate } from './value/valuate'
import { valueMd } from './value/report'
import type { GameLedger } from './value/ledger'
import type { SetKey } from './setups'

/** The set the run plays (--game, default War of Light) and the field its candidates are measured against (--field:
 *  War of Light's frozen Hard, or the base set's own Hard). Set once in main, before any stage runs. */
let GAME: SetKey = 'wol'
let FIELD = 'hard-v0'

// ── arguments ────────────────────────────────────────────────────────────────────────────────────────────────────

function args(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) continue
    const eq = a.indexOf('=')
    if (eq > 0) out[a.slice(2, eq)] = a.slice(eq + 1)
    else out[a.slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true'
  }
  return out
}

interface Ctx {
  out: string
  workers: number
  seed: number
  scale: number
  /** the expert's model file ('none': the planner's scores) and node cap */
  model: string
  nodes: number
  counts: number[]
  status?: (s: Record<string, unknown>) => void
  a: Record<string, string>
}

const X = (c: Ctx, extra = '', as = 'X') => `x:m=${c.model},n=${c.nodes}${extra ? ',' + extra : ''},as=${as}`
const games = (c: Ctx, n: number) => Math.max(20, Math.round(n * c.scale / 20) * 20)
/** games at each count, in the shares the user plays them (4 and 5 the most) */
const mix = (c: Ctx, n: number): [number, number][] => c.counts.map(p => [p, games(c, n * (COUNT_WEIGHT[p] ?? 0.1) / 0.4)])
const save = (dir: string, name: string, x: unknown) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, name), typeof x === 'string' ? x : JSON.stringify(x, null, 1)) }
const isDone = (dir: string) => existsSync(join(dir, 'done.json'))
const finish = (dir: string, md: string, result: unknown) => { save(dir, 'summary.md', md); save(dir, 'result.json', result); save(dir, 'done.json', { at: new Date().toISOString() }); return md }

/** Play tasks, telling the status file how far along they are. Errors are logged, never thrown: a stage's numbers stand
 *  on the games that played. */
async function play(c: Ctx, what: string, tasks: Task[], onRows: (t: Task, rows: Row[]) => void, jsonl?: string): Promise<void> {
  const t0 = Date.now()
  let last = 0
  try {
    await runPool(tasks, {
      workers: c.workers, onRows, jsonl,
      onProgress: (done, total) => {
        if (Date.now() - last < 5000 && done < total) return
        last = Date.now()
        const secs = (Date.now() - t0) / 1000
        c.status?.({ what, done, total, gamesPerSec: +(done / Math.max(1, secs)).toFixed(2), etaMin: +((total - done) / Math.max(0.01, done / Math.max(1, secs)) / 60).toFixed(1) })
      },
    })
  } catch (e) {
    const msg = `${new Date().toISOString()} ${what}: ${e instanceof Error ? e.message : String(e)}\n`
    mkdirSync(c.out, { recursive: true })
    appendFileSync(join(c.out, 'errors.log'), msg)
    console.error(msg)
  }
}

/** One focal bot against a table of the field. */
function versus(focal: string, field: string, counts: [number, number][], seed: number, extra: Partial<Task> = {}): Task[] {
  return counts.flatMap(([p, n]) => chunks({ set: GAME, seed, bots: [focal, ...Array(p - 1).fill(field)], ...extra }, [p], n))
}
const focalShare = (r: Row, label: string): number | null => { const s = r.s.find(x => x.b === label); return s ? s.w : null }

// ── play ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function stagePlay(c: Ctx): Promise<string> {
  const bots = (c.a.bots ?? 'expert;hard-v0').split(';')
  const by: Record<string, Tally> = {}
  let n = 0, moves = 0, issues = 0
  const t0 = Date.now()
  const tasks = c.counts.flatMap(p => chunks({ set: GAME, seed: c.seed, bots, ...(c.a.patch ? { patch: resolve(c.a.patch) } : {}), detail: Number(c.a.detail ?? 0) as 0 | 1 | 2 }, [p], games(c, Number(c.a.games ?? 200)), Number(c.a.chunk ?? 20)))
  await play(c, 'play', tasks, (_t, rows) => { for (const r of rows) { n += 1; moves += r.moves; if (r.issue) issues += 1; for (const s of r.s) (by[s.b] ??= new Tally()).add(r.n, s.w) } }, c.a.jsonl)
  const secs = (Date.now() - t0) / 1000
  const md = [`${n} games in ${f1(secs)} s (${f2(n / secs)} games/s on ${c.workers} workers), ${Math.round(moves / Math.max(1, n))} moves a game, ${issues} with an issue`, '',
    table(['bot', 'lift (95%)', '2p', '3p', '4p', '5p'], Object.entries(by).map(([b, t]) => { const l = t.lift(); return [b, liftLine(l), ...liftCells(l)] }))].join('\n')
  save(c.out, 'play.md', md)
  return md
}

// ── league ───────────────────────────────────────────────────────────────────────────────────────────────────────

async function stageLeague(c: Ctx): Promise<string> {
  const dir = join(c.out, 'league')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  const cands: [string, string][] = (c.a.cands ? c.a.cands.split(';').map(s => s.split('@') as [string, string]) : [
    ['expert', X(c, '', 'C')],
    ['expert-n0', `x:m=${c.model},n=0,as=C`],
    ['expert-n12', `x:m=${c.model},n=12,as=C`],
    ['expert-n150', `x:m=${c.model},n=150,as=C`],
    ['expert-prior', `x:m=none,n=${c.nodes},as=C`],
    ['hard', 'hard'], ['planner', 'planner'], ['heuristic', 'heuristic'], ['greedy', 'greedy'], ['random', 'random'],
  ])
  const G = Number(c.a.games ?? 300)
  const res: Record<string, { one: Tally; many: Tally; secs: number; n: number }> = {}
  for (const [name, spec] of cands) {
    const label = spec.includes('as=C') ? 'C' : spec
    const r = (res[name] = { one: new Tally(), many: new Tally(), secs: 0, n: 0 })
    const t0 = Date.now()
    // one candidate at a table of the frozen Hard
    await play(c, `league ${name} (1 v rest)`, versus(spec, FIELD, mix(c, G), c.seed), (_t, rows) => { for (const row of rows) { const w = focalShare(row, label); if (w !== null) { r.one.add(row.n, w); r.n += 1 } } })
    // a table of the candidate with one frozen Hard: the candidates' mean share
    await play(c, `league ${name} (rest v 1)`, versus(FIELD, spec, mix(c, G / 2), c.seed + 1), (_t, rows) => { for (const row of rows) for (const s of row.s) if (s.b === label) r.many.add(row.n, s.w) })
    r.secs = (Date.now() - t0) / 1000
    save(dir, 'partial.json', Object.fromEntries(Object.entries(res).map(([k, v]) => [k, { one: v.one.lift(), many: v.many.lift() }])))
  }
  const rowsOut = Object.entries(res).map(([name, r]) => { const a = r.one.lift(), b = r.many.lift(); return [name, liftLine(a), ...liftCells(a), liftLine(b), f1(r.secs / 60)] })
  const md = ['# League against the frozen Hard (hard-v0)', '', 'Lift = win share × players (1.00 is an even share). "alone": one candidate, the rest hard-v0. "crowd": every seat the candidate but one hard-v0 (the candidates\' mean; above 1.00 means the lone Hard does worse than even).', '',
    table(['candidate', 'alone: lift (95%)', '2p', '3p', '4p', '5p', 'crowd: lift (95%)', 'minutes'], rowsOut)].join('\n')
  return finish(dir, md, Object.fromEntries(Object.entries(res).map(([k, v]) => [k, { one: v.one.lift(), many: v.many.lift() }])))
}

// ── exploitability and the specialists ───────────────────────────────────────────────────────────────────────────

async function stageExploit(c: Ctx): Promise<string> {
  const dir = join(c.out, 'exploit')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  const kinds = PLAN_KINDS.map(b => b.name).filter(n => n !== 'planner')
  const G = Number(c.a.games ?? 240)
  const res: Record<string, { t: Tally; peakPower: number; peakDraws: number; pw: number; turns: number }> = {}
  for (const k of kinds) {
    const r = (res[k] = { t: new Tally(), peakPower: 0, peakDraws: 0, pw: 0, turns: 0 })
    await play(c, `exploit ${k}`, versus(k, X(c), mix(c, G), c.seed + 7, { detail: 2 }), (_t, rows) => {
      for (const row of rows) for (const s of row.s) if (s.b === k) { r.t.add(row.n, s.w); if (s.st) { r.peakPower = Math.max(r.peakPower, s.st.peakPower); r.peakDraws = Math.max(r.peakDraws, s.st.peakDraws); r.pw += s.st.powerTotal; r.turns += s.st.turns } }
    })
  }
  const out = Object.entries(res).map(([k, r]) => ({ kind: k, lift: r.t.lift(), powerPerTurn: r.pw / Math.max(1, r.turns), peakPower: r.peakPower, peakDraws: r.peakDraws })).sort((a, b) => b.lift.headline - a.lift.headline)
  const md = ['# One specialist against a table of the expert', '', 'A specialist that buys one colour, one keyword, only Attacks or only Power. A lift above 1.15 is a hole in the expert (or a strategy too strong); "power" at 0.80 or under is the no-engine canary passing; "attack" should sit in 0.85–1.20.', '',
    table(['specialist', 'lift (95%)', '2p', '3p', '4p', '5p', 'Power a turn', 'peak Power', 'peak draws', 'flag'], out.map(o => [o.kind, liftLine(o.lift), ...liftCells(o.lift), f1(o.powerPerTurn), o.peakPower, o.peakDraws,
      o.lift.lo > 1.15 ? 'HOLE' : o.kind === 'power' && o.lift.headline > 0.8 ? 'canary: Power alone does too well' : o.kind === 'attack' && (o.lift.headline < 0.85 || o.lift.headline > 1.2) ? 'attack out of band' : '']))].join('\n')
  return finish(dir, md, out)
}

// ── fit ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async function stageFit(c: Ctx): Promise<string> {
  const dir = join(c.out, 'fit')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  mkdirSync(dir, { recursive: true })
  const gens = Number(c.a.gens ?? 4), G = Number(c.a.games ?? 2400), E = Number(c.a.eval ?? 800), eps = c.a.eps ?? '0.25'
  let best = c.model
  const lines: (string | number)[][] = []
  const log: Record<string, unknown>[] = existsSync(join(dir, 'gens.json')) ? JSON.parse(readFileSync(join(dir, 'gens.json'), 'utf8')) : []
  let small = 0
  for (let g = 1; g <= gens; g++) {
    const file = resolve(dir, `model-${g}.json`)
    const prior = log.find(x => x.gen === g)
    if (prior && existsSync(file)) { if (prior.kept) best = file; lines.push(prior.line as (string | number)[]); continue }
    // explore: every seat the best bot so far, a share of its buys picked at random
    const sums = new FitSums(fitSpace(GAME))
    await play(c, `fit gen ${g}: exploring`, mix(c, G).flatMap(([p, n]) => chunks({ set: GAME, seed: c.seed + 100 * g, bots: [`x:m=${best},n=${c.nodes},eps=${eps},as=E`] }, [p], n)), (_t, rows) => { for (const r of rows) for (const d of r.d ?? []) sums.add(d) })
    const { model, info } = fitModel(sums, { nodes: c.nodes, ridgeCard: Number(c.a.ridge ?? 800), ridgePair: Number(c.a['ridge-pair'] ?? 100), note: `generation ${g}: ${sums.n} explored buy decisions over the bot of ${best === 'none' ? 'the planner\'s scores' : 'generation ' + (g - 1)}` })
    save(dir, `model-${g}.json`, model)
    save(dir, `info-${g}.json`, info)
    // the new bot against the best so far: two of each in turn round the table
    const vs = new Tally(), hv = new Tally()
    const A = `x:m=${file},n=${c.nodes},as=NEW`, B = `x:m=${best},n=${c.nodes},as=OLD`
    await play(c, `fit gen ${g}: new v old`, [4, 5].flatMap(p => chunks({ set: GAME, seed: c.seed + 100 * g + 1, bots: [A, B] }, [p], games(c, E))), (_t, rows) => {
      for (const r of rows) { const news = r.s.filter(s => s.b === 'NEW'); if (!news.length || news.length === r.s.length) continue; vs.add(r.n, news.reduce((n, s) => n + s.w, 0) / news.length) }
    })
    await play(c, `fit gen ${g}: new v hard-v0`, versus(A, FIELD, [[4, games(c, E / 2)], [5, games(c, E / 2)]], c.seed + 100 * g + 2), (_t, rows) => { for (const r of rows) { const w = focalShare(r, 'NEW'); if (w !== null) hv.add(r.n, w) } })
    const l = vs.lift(), h = hv.lift()
    // kept only when it clearly wins more than its share against the bot it came from
    const kept = l.headline - l.se > 1.0
    const line = [g, sums.n, liftLine(l), liftLine(h), kept ? 'kept' : 'dropped']
    lines.push(line)
    log.push({ gen: g, decisions: sums.n, vsOld: l, vsHard: h, kept, line })
    save(dir, 'gens.json', log)
    if (kept) { best = file; copyFileSync(file, join(dir, 'best.json')) }
    small = l.headline < 1.04 ? small + 1 : 0
    if (small >= 2) break
  }
  const md = ['# The expert\'s value table, fitted by self-play', '', `Each generation: games of the best bot so far with ${eps} of its buys picked at random; a ridge regression of the result on the buy; then the new bot at the same table as the old (lift above 1.00: the new one wins more than its share).`, '',
    table(['generation', 'decisions', 'new v old: lift (95%)', 'alone v hard-v0: lift (95%)', ''], lines), '', `Best model: ${best}`].join('\n')
  save(dir, 'best.txt', best)
  return finish(dir, md, { best, gens: log })
}

// ── the scorecard (balance.ts) ────────────────────────────────────────────────────────────

async function scoreRun(c: Ctx, what: string, G: number, patch?: string, bots?: string[], jsonl?: string): Promise<Score> {
  const sc = new Score()
  const tasks = mix(c, G).flatMap(([p, n]) => chunks({ set: GAME, seed: c.seed + 500, bots: bots ?? [X(c)], detail: 2, ...(patch ? { patch } : {}) }, [p], n))
  await play(c, what, tasks, (_t, rows) => { for (const r of rows) sc.add(r) }, jsonl)
  return sc
}

async function stageScore(c: Ctx): Promise<string> {
  const dir = join(c.out, c.a.name ?? 'b0')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  const sc = await scoreRun(c, 'scorecard', Number(c.a.games ?? 3000), c.a.patch ? resolve(c.a.patch) : undefined)
  const res = sc.result()
  return finish(dir, scoreMd(`War of Light scorecard${c.a.patch ? ` under ${c.a.patch}` : ' (B0: the game as it is)'}`, res), res)
}

// ── the full read (analysis.ts) ────────────────────────────────────────────────────────────

const readJson = <T,>(f: string): T | undefined => { try { return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : undefined } catch { return undefined } }

async function stageFull(c: Ctx): Promise<string> {
  const dir = join(c.out, 'full')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  mkdirSync(dir, { recursive: true })
  const G = Number(c.a.games ?? 3000)
  const jsonl = join(dir, 'rows.jsonl')
  const refSeed = c.seed + 500, mixSeed = c.seed + 501
  const part = readJson<{ ref?: boolean; mix?: boolean }>(join(dir, 'partial.json')) ?? {}
  const full = new Full()
  // resume: the rows of a finished table are read back; an unfinished table's rows are dropped and played again
  const keep: string[] = []
  if (existsSync(jsonl)) {
    for (const line of readFileSync(jsonl, 'utf8').split('\n')) {
      if (!line) continue
      const r = JSON.parse(line) as Row
      if (r.seed === refSeed && part.ref) { full.add(r, 'ref'); keep.push(line) } else if (r.seed === mixSeed && part.mix) { full.add(r, 'mix'); keep.push(line) }
    }
  }
  writeFileSync(jsonl, keep.length ? keep.join('\n') + '\n' : '')
  if (!part.ref) {
    const tasks = mix(c, G).flatMap(([p, n]) => chunks({ set: GAME, seed: refSeed, bots: [X(c)], detail: 3 }, [p], n))
    await play(c, 'full: reference table', tasks, (_t, rows) => { for (const r of rows) full.add(r, 'ref') }, jsonl)
    part.ref = true; save(dir, 'partial.json', part)
  }
  if (!part.mix) {
    const tasks = mix(c, G / 2).flatMap(([p, n]) => chunks({ set: GAME, seed: mixSeed, bots: [X(c), 'hard', 'planner', 'heuristic', 'greedy'], detail: 3 }, [p], n))
    await play(c, 'full: mixed table', tasks, (_t, rows) => { for (const r of rows) full.add(r, 'mix') }, jsonl)
    part.mix = true; save(dir, 'partial.json', part)
  }
  const extra: FullExtra = { trials: readJson(join(c.out, 'trials', 'partial.json')), ablate: readJson(join(c.out, 'ablate', 'partial.json')) }
  const res = full.result(extra)
  save(dir, 'proposals.md', proposalsMd(res, c.out))
  return finish(dir, fullMd(res), res)
}

// ── endless: keep playing until told to stop, then report on everything ─────────────────────────────────────────
// `endless` plays batches of the full read's two tables (the expert in every seat; the expert against the other bots),
// each batch new games, appending every row to <out>/endless/rows.jsonl, until <out>/endless/STOP exists or the
// process is killed (a chunk cut short is only lost, never half written). `report` reads every row back and writes the
// full read (cards, timing, archetypes, keywords, heroes, commanders, the scorecard) to <out>/endless/report/.

const ENDLESS_REF = 7100, ENDLESS_MIX = 7101

async function stageEndless(c: Ctx): Promise<string> {
  const dir = join(c.out, 'endless')
  mkdirSync(dir, { recursive: true })
  const jsonl = join(dir, 'rows.jsonl'), stop = join(dir, 'STOP'), statusFile = join(dir, 'status.json')
  // a STOP left from the last run is cleared, so the run can be picked up again
  if (existsSync(stop)) (await import('node:fs')).unlinkSync(stop)
  const B = Number(c.a.batch ?? 400)
  const st = readJson<{ batches: number; ref: number; mix: number; startedAt: string }>(statusFile)
  const state = { startedAt: st?.startedAt ?? new Date().toISOString(), updatedAt: '', pid: process.pid, batches: st?.batches ?? 0, ref: st?.ref ?? 0, mix: st?.mix ?? 0, now: {} as Record<string, unknown>, stopped: false }
  const write = () => { state.updatedAt = new Date().toISOString(); try { writeFileSync(statusFile, JSON.stringify(state, null, 1)) } catch { /* being read */ } }
  c.status = now => { state.now = now; write() }
  // --batches N: stop after N batches in all (a smoke run); otherwise only STOP or a kill ends it
  const most = Number(c.a.batches ?? Infinity)
  while (!existsSync(stop) && state.batches < most) {
    // every batch is new games: the game index runs on from where the last batch ended
    const from = state.batches * B
    const ref = mix(c, B).flatMap(([p, n]) => chunks({ set: GAME, seed: ENDLESS_REF, bots: [X(c)], detail: 3 }, [p], n, 20, from))
    await play(c, `endless batch ${state.batches + 1}: reference table`, ref, (_t, rows) => { state.ref += rows.length }, jsonl)
    if (existsSync(stop)) break
    const mx = mix(c, B / 2).flatMap(([p, n]) => chunks({ set: GAME, seed: ENDLESS_MIX, bots: [X(c), 'hard', 'planner', 'heuristic', 'greedy'], detail: 3 }, [p], n, 20, from))
    await play(c, `endless batch ${state.batches + 1}: mixed table`, mx, (_t, rows) => { state.mix += rows.length }, jsonl)
    state.batches += 1
    write()
    console.log(`${new Date().toISOString()} batch ${state.batches}: ${state.ref} reference games, ${state.mix} mixed games`)
  }
  state.stopped = true; write()
  return `stopped after ${state.batches} batches: ${state.ref} reference games, ${state.mix} mixed games. Run \`npm run sim:lab -- report --out ${c.out}\``
}

async function stageReport(c: Ctx): Promise<string> {
  const dir = join(c.out, 'endless'), jsonl = join(dir, 'rows.jsonl')
  if (!existsSync(jsonl)) return `no rows at ${jsonl}`
  const full = new Full()
  const { createReadStream } = await import('node:fs')
  const { createInterface } = await import('node:readline')
  let bad = 0
  const seen = new Set<string>()
  for await (const line of createInterface({ input: createReadStream(jsonl), crlfDelay: Infinity })) {
    if (!line) continue
    let r: Row
    try { r = JSON.parse(line) as Row } catch { bad += 1; continue }
    // a batch cut short and played again on resume writes its games twice: each game counts once
    const key = `${r.seed}:${r.n}:${r.g}`
    if (seen.has(key)) continue
    seen.add(key)
    if (r.seed === ENDLESS_REF) full.add(r, 'ref'); else if (r.seed === ENDLESS_MIX) full.add(r, 'mix')
  }
  const out = join(dir, 'report')
  const res = full.result({ trials: readJson(join(c.out, 'trials', 'partial.json')), ablate: readJson(join(c.out, 'ablate', 'partial.json')) })
  save(out, 'proposals.md', proposalsMd(res, c.out))
  save(out, 'result.json', res)
  const md = `${full.games.ref} reference games and ${full.games.mix} mixed games${bad ? ` (${bad} unreadable lines skipped)` : ''}, read ${new Date().toISOString()}\n\n` + fullMd(res)
  save(out, 'summary.md', md)
  return md
}

// ── climb: the champion loop (climb.ts) ──────────────────────────────────────────────────────────────────────────
// npm run sim:lab -- climb --out sim-out/climb [--from shipped|none|<file>] [--explore 1600] [--eps 0.25] [--apx 1]
//   [--deals 400] [--hof 3] [--hof-deals 200] [--yard 600] [--decay 0.5] [--ridge 800] [--ridge-pair 100] [--gens N]
// Runs until <out>/STOP exists (checked between steps) or it's killed; the same command picks it up again. Every file
// it writes is under <out>; a champion reaches the app only by hand (tuned/wolExpert.json), with the user's approval.

const pad = (n: number, w = 4) => String(n).padStart(w, '0')

/** NEW against OLD at 4 and 5 players, each deal played twice with the seats swapped: one score per deal (NEW's mean
 *  win share over both orders), so the deal's luck cancels. */
async function mirrored(c: Ctx, what: string, newBot: string, oldBot: string, deals: number, seed: number, from = 0): Promise<[number, number, number][]> {
  const half: Record<string, [number?, number?]> = {}
  const tasks = [4, 5].flatMap(p => [[newBot, oldBot], [oldBot, newBot]].flatMap(bots => chunks({ set: GAME, seed, bots }, [p], deals, 20, from)))
  await play(c, what, tasks, (t, rows) => {
    const order = t.bots[0] === newBot ? 0 : 1
    for (const r of rows) {
      const news = r.s.filter(s => s.b === 'NEW')
      if (!news.length || news.length === r.s.length) continue
      ;(half[`${r.n}:${r.g}`] ??= [])[order] = news.reduce((n, s) => n + s.w, 0) / news.length
    }
  })
  const out = Object.entries(half).filter(([, v]) => v[0] !== undefined && v[1] !== undefined).map(([k, v]) => [Number(k.split(':')[0]), Number(k.split(':')[1]), (v[0]! + v[1]!) / 2] as [number, number, number])
  // workers killed part way (a stop, a shutdown): never save a half-played match as the result
  if (out.length < 2 * deals * 0.9) throw new Error(`${what}: only ${out.length} of ${2 * deals} deals came back`)
  return out
}
const deal = (xs: [number, number, number][]) => { const t = new Tally(); for (const [n, , w] of xs) t.add(n, w); return lite(t.lift()) }

async function stageClimb(c: Ctx): Promise<string> {
  const dir = c.out
  const p = (...xs: string[]) => join(dir, ...xs)
  for (const d of ['champions', 'gens', 'carry']) mkdirSync(p(d), { recursive: true })
  if (existsSync(p('STOP'))) unlinkSync(p('STOP'))
  const stopped = () => existsSync(p('STOP'))
  const log = (s: string) => { appendFileSync(p('climb.log'), `${new Date().toISOString()} ${s}\n`); console.log(s) }
  const S = c.seed
  const EXP = Number(c.a.explore ?? 1600), eps = c.a.eps ?? '0.25', apx = Number(c.a.apx ?? 1)
  const D = games(c, Number(c.a.deals ?? 400)), HOF = Number(c.a.hof ?? 3), HD = games(c, Number(c.a['hof-deals'] ?? 200))
  const YARD = Number(c.a.yard ?? 600), decay = Number(c.a.decay ?? 0.5), ridge = Number(c.a.ridge ?? 800)
  const most = Number(c.a.gens ?? Infinity)
  const bot = (file: string, as: string, extra = '') => `x:m=${file},n=${c.nodes}${extra},as=${as}`

  // the champions; c000 from --from
  const champs: ChampionEntry[] = readJson<ChampionEntry[]>(p('champions', 'index.json')) ?? []
  const saveChamps = () => save(p('champions'), 'index.json', champs)
  let state = readJson<{ gen: number; champion: string; tenureFrom: number; startedAt: string; codeHash: string }>(p('state.json'))
  const codeHash = createHash('sha1').update(readFileSync(process.argv[1])).digest('hex').slice(0, 12)
  if (state && state.codeHash !== codeHash) log(`warning: the bundle changed since this run began (${state.codeHash} → ${codeHash}): the lineage now plays different code`)
  const yardOf = async (file: string, id: string) => {
    const t: Record<string, Tally> = { expert: new Tally(), hard: new Tally() }
    const counts = mix(c, YARD)
    await play(c, `yardstick ${id} v the shipped Expert`, counts.flatMap(([n, g]) => versus(bot(file, 'CH'), bot('shipped', 'XS'), [[n, g]], 9100)), (_t, rows) => { for (const r of rows) { const w = focalShare(r, 'CH'); if (w !== null) t.expert.add(r.n, w) } })
    await play(c, `yardstick ${id} v hard-v0`, counts.flatMap(([n, g]) => versus(bot(file, 'CH'), FIELD, [[n, g]], 9101)), (_t, rows) => { for (const r of rows) { const w = focalShare(r, 'CH'); if (w !== null) t.hard.add(r.n, w) } })
    return { expert: lite(t.expert.lift()), hard: lite(t.hard.lift()) }
  }
  if (!champs.length) {
    const from = c.a.from ?? 'shipped'
    const base: ExpertModel = from === 'shipped' ? { ...expertModel(GAME === 'wolAges' || GAME === 'forge' ? 'wol' : GAME)! } : from === 'none' ? { values: {}, slopes: {} } : JSON.parse(readFileSync(resolve(from), 'utf8')) as ExpertModel
    const model: ExpertModel = { ...base, nodes: c.nodes, answers: clampAnswers(base.answers), note: `c000: the start (${from})` }
    const file = p('champions', 'c000.json')
    save(p('champions'), 'c000.json', model)
    champs.push({ id: 'c000', file, gen: 0, at: new Date().toISOString(), answers: model.answers as AnswerParams })
    saveChamps()
  }
  if (!champs[0].yard) { champs[0].yard = await yardOf(champs[0].file, 'c000'); saveChamps(); log(`c000 on the yardstick: v Expert ${f2(champs[0].yard.expert.headline)}, v hard-v0 ${f2(champs[0].yard.hard.headline)} (about 1.00 v the Expert is right)`) }
  state ??= { gen: 1, champion: 'c000', tenureFrom: 1, startedAt: new Date().toISOString(), codeHash }
  state.codeHash = codeHash
  const saveState = () => save(dir, 'state.json', state)
  saveState()

  const status: Record<string, unknown> = { pid: process.pid, startedAt: state.startedAt }
  const writeStatus = () => { try { writeFileSync(p('status.json'), JSON.stringify({ ...status, updatedAt: new Date().toISOString() }, null, 1)) } catch { /* being read */ } }
  c.status = now => { status.now = now; writeStatus() }
  const gensDone: GenRecord[] = existsSync(p('progress.jsonl')) ? readFileSync(p('progress.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as GenRecord) : []
  const render = () => { save(dir, 'progress.md', progressMd(gensDone, champs, DEFAULT_ANSWER_PARAMS)); save(dir, 'progress.html', progressHtml(gensDone, champs)) }
  render()

  let ran = 0
  while (!stopped() && ran < most) {
    const g = state.gen, gd = p('gens', `g${pad(g)}`)
    mkdirSync(gd, { recursive: true })
    const champ = champs.find(x => x.id === state!.champion)!
    const t0 = Date.now()
    Object.assign(status, { gen: g, champion: champ.id }); writeStatus()
    log(`generation ${g}: champion ${champ.id}`)

    // explore: the champion in every seat, a share of its buys at random, its answers nudged
    if (!existsSync(join(gd, 'explore.json'))) {
      status.step = 'explore'
      const sums = new FitSums(fitSpace(GAME)), grad = new AnswerGrad()
      const tasks = mix(c, EXP).flatMap(([n, k]) => chunks({ set: GAME, seed: S + 1000 * g, bots: [bot(champ.file, 'E', `,eps=${eps},apx=${apx}`)] }, [n], k))
      let played = 0
      const want = mix(c, EXP).reduce((n, [, k]) => n + k, 0)
      await play(c, `gen ${g}: exploring`, tasks, (_t, rows) => { played += rows.length; for (const r of rows) { for (const d of r.d ?? []) sums.add(d); for (const s of r.s) if (s.ap) grad.add(r.n, s.w, s.ap) } })
      if (played < want * 0.9) throw new Error(`gen ${g}: only ${played} of ${want} exploring games came back`)
      writeFileSync(join(gd, 'sums.bin'), sums.toBuffer())
      save(gd, 'sums.json', { count: sums.count, n: sums.n })
      save(gd, 'grad.json', grad)
      save(gd, 'explore.json', { decisions: sums.n, seats: grad.n })
      if (stopped()) break
    }
    // fit: every decision since this champion stood, plus the earlier champions' at a decayed weight; the answers a step
    if (!existsSync(join(gd, 'cand.json'))) {
      const total = new FitSums(fitSpace(GAME)), grad = new AnswerGrad()
      const carry = p('carry', `${champ.id}.bin`)
      if (existsSync(carry)) { try { total.merge(FitSums.fromBuffer(readFileSync(carry), readJson(p('carry', `${champ.id}.json`)) ?? {}, fitSpace(GAME))) } catch (e) { log(`carry dropped: ${e instanceof Error ? e.message : e}`) } }
      for (let k = state.tenureFrom; k <= g; k++) {
        const kd = p('gens', `g${pad(k)}`)
        try { total.merge(FitSums.fromBuffer(readFileSync(join(kd, 'sums.bin')), readJson<{ count: Record<string, number[]> }>(join(kd, 'sums.json'))?.count ?? {}, fitSpace(GAME))) } catch (e) { log(`gen ${k} sums dropped: ${e instanceof Error ? e.message : e}`) }
        grad.merge(AnswerGrad.fromJSON(readJson(join(kd, 'grad.json'))))
      }
      const { model, info } = fitModel(total, { nodes: c.nodes, ridgeCard: ridge, ridgeCurve: ridge, ridgeSlope: ridge, ridgeOther: ridge, ridgePair: Number(c.a['ridge-pair'] ?? 100), prior: readJson<ExpertModel>(champ.file) ?? undefined, note: `generation ${g}: ${Math.round(total.n)} buy decisions (carry included) over ${champ.id}` })
      const gr = grad.result()
      const { next, moved } = stepAnswers(champ.answers, gr)
      model.answers = next
      save(gd, 'cand.json', model)
      save(gd, 'fit.json', { decisions: info.decisions, moved, grad: gr })
    }
    const cand = join(gd, 'cand.json')
    const fitInfo = readJson<{ decisions: number; moved: Record<string, [number, number]>; grad: GenRecord['grad'] }>(join(gd, 'fit.json'))!
    const NEW = bot(cand, 'NEW'), OLD = bot(champ.file, 'OLD')

    // the gate: candidate against champion, mirrored, one look and maybe a second
    status.step = 'gate'
    let pairs = readJson<[number, number, number][]>(join(gd, 'gate.json'))
    if (!pairs) { pairs = await mirrored(c, `gen ${g}: candidate v champion`, NEW, OLD, D, S + 1000 * g + 1); save(gd, 'gate.json', pairs) }
    let gate = deal(pairs), looks: 1 | 2 = 1
    let v = gateVerdict(gate, 1)
    if (v === 'more') {
      if (stopped()) break
      status.step = 'gate2'
      let more = readJson<[number, number, number][]>(join(gd, 'gate2.json'))
      if (!more) { more = await mirrored(c, `gen ${g}: candidate v champion, second look`, NEW, OLD, D, S + 1000 * g + 1, D); save(gd, 'gate2.json', more) }
      gate = deal([...pairs, ...more]); looks = 2
      v = gateVerdict(gate, 2)
    }
    // the hall of fame: it must not clearly lose to older champions
    const hof: GenRecord['hof'] = []
    if (v === 'pass') {
      if (stopped()) break
      status.step = 'hof'
      const saved = readJson<GenRecord['hof']>(join(gd, 'hof.json'))
      if (saved) hof.push(...saved)
      else {
        for (const h of hofPick(champs, champ.id, HOF)) {
          const l = deal(await mirrored(c, `gen ${g}: candidate v ${h.id}`, NEW, bot(h.file, 'OLD'), HD, S + 1000 * g + 2))
          hof.push({ vs: h.id, headline: l.headline, se: l.se })
        }
        save(gd, 'hof.json', hof)
      }
    }
    const promoted = v === 'pass' && hof.every(hofOk)
    const rec: GenRecord = {
      gen: g, at: new Date().toISOString(), champion: champ.id, verdict: promoted ? 'promoted' : v === 'pass' ? 'rejected:hof' : 'rejected:gate',
      decisions: fitInfo.decisions, gate: { ...gate, looks }, hof, moved: fitInfo.moved as Record<string, [number, number]>, grad: fitInfo.grad, minutes: 0,
    }
    if (promoted) {
      if (stopped()) break
      status.step = 'yard'
      const id = `c${pad(champs.length, 3)}`
      let entry = champs.find(x => x.gen === g)
      if (!entry) {
        const file = p('champions', `${id}.json`)
        copyFileSync(cand, file)
        entry = { id, file, gen: g, at: rec.at, answers: (readJson<ExpertModel>(file)!.answers ?? DEFAULT_ANSWER_PARAMS) as AnswerParams }
        champs.push(entry); saveChamps()
      }
      // what the new champion carries: the old carry and this champion's own decisions, at the decayed weight
      const carry = new FitSums(fitSpace(GAME))
      const oldCarry = p('carry', `${champ.id}.bin`)
      if (existsSync(oldCarry)) { try { carry.merge(FitSums.fromBuffer(readFileSync(oldCarry), readJson(p('carry', `${champ.id}.json`)) ?? {}, fitSpace(GAME))) } catch { /* dropped */ } }
      for (let k = state.tenureFrom; k <= g; k++) { const kd = p('gens', `g${pad(k)}`); try { carry.merge(FitSums.fromBuffer(readFileSync(join(kd, 'sums.bin')), readJson<{ count: Record<string, number[]> }>(join(kd, 'sums.json'))?.count ?? {}, fitSpace(GAME))) } catch { /* dropped */ } }
      const kept = carry.scale(decay)
      writeFileSync(p('carry', `${entry.id}.bin`), kept.toBuffer()); save(p('carry'), `${entry.id}.json`, kept.count)
      entry.yard ??= readJson(join(gd, 'yard.json')) ?? await yardOf(entry.file, entry.id)
      save(gd, 'yard.json', entry.yard); saveChamps()
      rec.newChampion = entry.id; rec.yard = entry.yard
      state.champion = entry.id; state.tenureFrom = g + 1
    }
    rec.minutes = (Date.now() - t0) / 60000 + (readJson<{ minutes?: number }>(join(gd, 'verdict.json'))?.minutes ?? 0)
    save(gd, 'verdict.json', rec)
    if (!gensDone.some(x => x.gen === g)) { gensDone.push(rec); appendFileSync(p('progress.jsonl'), JSON.stringify(rec) + '\n') }
    render()
    state.gen = g + 1; saveState(); ran += 1
    log(`generation ${g}: ${rec.verdict}, candidate v champion ${f2(gate.headline)} ± ${f2(1.96 * gate.se)} over ${gate.games} deals${hof.length ? `; hall of fame worst ${f2(Math.min(...hof.map(h => h.headline)))}` : ''}${Object.keys(rec.moved).length ? `; answers ${Object.entries(rec.moved).map(([k, [a, b]]) => `${k} ${a}→${b}`).join(', ')}` : ''}${rec.yard ? `; v Expert ${f2(rec.yard.expert.headline)}, v hard-v0 ${f2(rec.yard.hard.headline)}` : ''}`)
  }
  status.step = stopped() ? 'stopped' : 'done'; writeStatus()
  return `${gensDone.length} generations, ${champs.length} champions (now ${state.champion}). Chart: ${p('progress.html')}`
}

async function stageClimbReport(c: Ctx): Promise<string> {
  const gens = existsSync(join(c.out, 'progress.jsonl')) ? readFileSync(join(c.out, 'progress.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as GenRecord) : []
  const champs = readJson<ChampionEntry[]>(join(c.out, 'champions', 'index.json')) ?? []
  const md = progressMd(gens, champs, DEFAULT_ANSWER_PARAMS)
  save(c.out, 'progress.md', md); save(c.out, 'progress.html', progressHtml(gens, champs))
  return md
}

// ── commander ablation (and each hero's lift on its own sample) ────────────────────────────────────────────────

async function stageAblate(c: Ctx): Promise<string> {
  const dir = join(c.out, 'ablate')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  const G = Number(c.a.games ?? 300)
  const partial: Record<string, unknown> = existsSync(join(dir, 'partial.json')) ? JSON.parse(readFileSync(join(dir, 'partial.json'), 'utf8')) : {}
  for (const hero of HEROES) {
    if (partial[hero]) continue
    const arms: Record<string, Tally> = { asPlayed: new Tally(), never: new Tally(), always: new Tally() }
    const pn = new Paired(), pa = new Paired()
    let called = 0, seats = 0
    for (const arm of ['asPlayed', 'never', 'always'] as const) {
      const focal = X(c, arm === 'asPlayed' ? '' : `call=${arm}`, 'F')
      await play(c, `ablate ${NAME(hero)}: ${arm}`, versus(focal, X(c), mix(c, G).filter(([p]) => p >= 3), c.seed + 900, { heroFor: { F: hero }, detail: arm === 'asPlayed' ? 2 : 0 }), (_t, rows) => {
        for (const r of rows) {
          const s = r.s.find(x => x.b === 'F'); if (!s) continue
          arms[arm].add(r.n, s.w)
          if (arm === 'asPlayed') { pn.add('a', r.n, r.g, s.w); pa.add('b', r.n, r.g, s.w); seats += 1; if ((s.st?.called ?? -1) >= 0) called += 1 }
          if (arm === 'never') pn.add('b', r.n, r.g, s.w)
          if (arm === 'always') pa.add('a', r.n, r.g, s.w)
        }
      })
    }
    partial[hero] = { lift: arms.asPlayed.lift(), never: arms.never.lift(), always: arms.always.lift(), impact: pn.result(), alwaysLessAsPlayed: pa.result(), called: called / Math.max(1, seats) }
    save(dir, 'partial.json', partial)
  }
  type R = { lift: ReturnType<Tally['lift']>; never: ReturnType<Tally['lift']>; always: ReturnType<Tally['lift']>; impact: ReturnType<Paired['result']>; alwaysLessAsPlayed: ReturnType<Paired['result']>; called: number }
  const rows = Object.entries(partial as Record<string, R>).sort((a, b) => b[1].lift.headline - a[1].lift.headline)
  const pts = (p: ReturnType<Paired['result']>) => `${p.liftDiff >= 0 ? '+' : ''}${f2(p.liftDiff)} ±${f2(1.96 * p.se)}`
  const md = ['# Heroes and their commanders', '', 'One seat holds the hero (the expert), the others are the expert with heroes dealt at random; 3, 4 and 5 players. "Impact": the hero\'s lift when the bot calls its commander as it sees fit, less its lift when it may never call it, on the same games (wanted +0.12 to +0.50 of lift, about +3 to +12 points at four players). "Always": called on sight, less as played (below zero: the bot\'s timing is better than calling on sight).', '',
    table(['hero', 'lift (95%)', '3p', '4p', '5p', 'never called', 'impact', 'always less as played', 'called', 'flag'], rows.map(([h, r]) => [NAME(h), liftLine(r.lift), ...liftCells(r.lift).slice(1), f2(r.never.headline), pts(r.impact), pts(r.alwaysLessAsPlayed), pct(r.called),
      [r.lift.lo > 1.25 ? 'hero HIGH' : r.lift.hi < 0.8 ? 'hero LOW' : '', r.impact.liftDiff - 1.96 * r.impact.se > 0.5 ? 'commander too strong' : r.impact.liftDiff + 1.96 * r.impact.se < 0.12 ? 'commander too weak' : '', r.called < 0.6 ? 'seldom called' : ''].filter(Boolean).join(', ')]))].join('\n')
  return finish(dir, md, partial)
}

// ── forced-buy trials ────────────────────────────────────────────────────────────────────────────────────────────

async function trial(c: Ctx, what: string, armA: string, armB: string, G: number, seed: number, extra: Partial<Task> = {}): Promise<{ a: ReturnType<Tally['lift']>; b: ReturnType<Tally['lift']>; diff: ReturnType<Paired['result']> }> {
  const pr = new Paired(), ta = new Tally(), tb = new Tally()
  const counts = mix(c, G).filter(([p]) => p >= 3)
  await play(c, `${what}: A`, versus(X(c, armA, 'F'), X(c), counts, seed, extra), (_t, rows) => { for (const r of rows) { const w = focalShare(r, 'F'); if (w !== null) { pr.add('a', r.n, r.g, w); ta.add(r.n, w) } } })
  await play(c, `${what}: B`, versus(X(c, armB, 'F'), X(c), counts, seed, extra), (_t, rows) => { for (const r of rows) { const w = focalShare(r, 'F'); if (w !== null) { pr.add('b', r.n, r.g, w); tb.add(r.n, w) } } })
  return { a: ta.lift(), b: tb.lift(), diff: pr.result() }
}

function trialCards(c: Ctx): string[] {
  if (c.a.cards === 'all') return [...CARDS.keys()]
  if (c.a.cards) return c.a.cards.split(',')
  // the cards the fit and the scorecard point at: the best and the worst against their cost, and every card that draws
  const pick = new Set<string>()
  const info = [4, 3, 2, 1].map(g => join(c.out, 'fit', `info-${g}.json`)).find(existsSync)
  if (info) {
    const dev = (JSON.parse(readFileSync(info, 'utf8')) as { dev: Record<string, number[]> }).dev
    const ranked = Object.entries(dev).filter(([id]) => CARDS.has(id)).map(([id, d]) => [id, d[0] + d[1] + d[2]] as [string, number]).sort((a, b) => b[1] - a[1])
    ranked.slice(0, 14).forEach(([id]) => pick.add(id)); ranked.slice(-10).forEach(([id]) => pick.add(id))
  }
  const full = join(c.out, 'full', 'result.json')
  if (existsSync(full)) { const l = (JSON.parse(readFileSync(full, 'utf8')) as { lists?: { strong?: string[]; weak?: string[] } }).lists; for (const id of [...(l?.strong ?? []), ...(l?.weak ?? [])]) if (CARDS.has(id)) pick.add(id) }
  const b0 = join(c.out, 'b0', 'result.json')
  if (existsSync(b0)) {
    const cards = (JSON.parse(readFileSync(b0, 'utf8')) as ReturnType<Score['result']>).cards.filter(x => x.owners >= 100).sort((a, b) => b.ownerLift - a.ownerLift)
    cards.slice(0, 10).forEach(x => pick.add(x.id)); cards.slice(-6).forEach(x => pick.add(x.id))
  }
  for (const id of DRAWS) if ((CARDS.get(id)?.cost ?? 0) >= 4) pick.add(id)
  for (const id of ['wlZamaron', 'wlDeborah']) if (CARDS.has(id)) pick.add(id)
  return [...pick]
}

async function stageTrials(c: Ctx): Promise<string> {
  const dir = join(c.out, 'trials')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  const G = Number(c.a.games ?? 400)
  type R = Awaited<ReturnType<typeof trial>>
  const partial: Record<string, R> = existsSync(join(dir, 'partial.json')) ? JSON.parse(readFileSync(join(dir, 'partial.json'), 'utf8')) : {}
  for (const id of trialCards(c)) {
    if (partial[id]) continue
    partial[id] = await trial(c, `trial ${NAME(id)}`, `force=${id}`, `never=${id}`, G, c.seed + 2000)
    save(dir, 'partial.json', partial)
  }
  const rows = Object.entries(partial).sort((a, b) => b[1].diff.liftDiff - a[1].diff.liftDiff)
  const md = ['# Forced-buy trials', '', 'One seat buys the card whenever it is offered and it can pay (one copy), against the same seat on the same games never buying it; the rest of the table is the expert. The difference is in lift (win share × players): +0.20 is about +5 points of win share at four players. Wanted: −0.12 to +0.32 (the plan\'s −3 to +8 points). A card well above is too good for its cost at any time; well below is a trap.', '',
    table(['card', 'cost', 'colour', 'draws', 'buys it', 'never', 'difference ±95%', 'z', 'games', 'flag'], rows.map(([id, r]) => { const cd = CARDS.get(id); return [NAME(id), cd?.cost ?? '', cd?.wl?.colour ?? '', DRAWS.has(id) ? 'yes' : '', f2(r.a.headline), f2(r.b.headline), `${r.diff.liftDiff >= 0 ? '+' : ''}${f2(r.diff.liftDiff)} ±${f2(1.96 * r.diff.se)}`, f1(r.diff.z), r.diff.n, r.diff.liftDiff - 1.96 * r.diff.se > 0.32 ? 'TOO GOOD' : r.diff.liftDiff + 1.96 * r.diff.se < -0.12 ? 'TRAP' : r.diff.liftDiff > 0.32 ? '(high?)' : r.diff.liftDiff < -0.12 ? '(low?)' : ''] }))].join('\n')
  return finish(dir, md, partial)
}

async function stagePairs(c: Ctx): Promise<string> {
  const dir = join(c.out, 'pairs')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  const G = Number(c.a.games ?? 300)
  const b0 = join(c.out, 'b0', 'result.json')
  const list: string[] = c.a.pairs ? c.a.pairs.split(',') : existsSync(b0) ? (JSON.parse(readFileSync(b0, 'utf8')) as ReturnType<Score['result']>).pairs.slice(0, Number(c.a.top ?? 12)).map(p => p.pair) : []
  type R = { both: Awaited<ReturnType<typeof trial>>; a: Awaited<ReturnType<typeof trial>>; b: Awaited<ReturnType<typeof trial>> }
  const partial: Record<string, R> = existsSync(join(dir, 'partial.json')) ? JSON.parse(readFileSync(join(dir, 'partial.json'), 'utf8')) : {}
  for (const pair of list) {
    if (partial[pair]) continue
    const [a, b] = pair.split('+')
    partial[pair] = {
      both: await trial(c, `pair ${pair}`, `both=${pair}`, `never=${pair}`, G, c.seed + 3000),
      a: await trial(c, `pair ${pair}: first alone`, `force=${a},never=${b}`, `never=${pair}`, G, c.seed + 3000),
      b: await trial(c, `pair ${pair}: second alone`, `force=${b},never=${a}`, `never=${pair}`, G, c.seed + 3000),
    }
    save(dir, 'partial.json', partial)
  }
  const md = ['# Pair trials', '', 'A seat that buys both cards whenever it can, against the same seat buying neither; and each card alone. "Together" above the two alone added up is a combo; a pair worth more than +0.60 of lift (about +15 points at four players) is flagged.', '',
    table(['pair', 'both', 'first alone', 'second alone', 'together over the sum', 'flag'], Object.entries(partial).map(([k, r]) => { const syn = r.both.diff.liftDiff - r.a.diff.liftDiff - r.b.diff.liftDiff; return [k.split('+').map(NAME).join(' + '), `${f2(r.both.diff.liftDiff)} ±${f2(1.96 * r.both.diff.se)}`, f2(r.a.diff.liftDiff), f2(r.b.diff.liftDiff), f2(syn), r.both.diff.liftDiff - 1.96 * r.both.diff.se > 0.6 ? 'TOO STRONG' : syn > 0.2 ? 'combo' : ''] }))].join('\n')
  return finish(dir, md, partial)
}

// ── patches ──────────────────────────────────────────────────────────────────────────────────────────────────────

const spread = (m: Record<string, ReturnType<Tally['lift']>>) => { const v = Object.values(m).filter(l => l.games >= 50).map(l => l.headline); return v.length ? Math.max(...v) - Math.min(...v) : NaN }

function headline(s: ReturnType<Score['result']>) {
  const top = Object.entries(s.hero).sort((a, b) => b[1].headline - a[1].headline)
  return { rounds4: s.rounds[4], rounds5: s.rounds[5], boughtShare: s.winner.boughtShare, winnerVp: s.winner.vp, winnerSv: s.winner.superVillains, heroSpread: spread(s.hero), topHero: top[0] ? `${NAME(top[0][0])} ${f2(top[0][1].headline)}` : '', bottomHero: top.length ? `${NAME(top[top.length - 1][0])} ${f2(top[top.length - 1][1].headline)}` : '', seatSpread: spread(s.pos), colourSpread: spread(s.colour), stalls: ((s.ends.stall ?? 0) + (s.ends.error ?? 0)) / Math.max(1, s.games), power25: s.peaks.power25 / Math.max(1, s.peaks.seats), draws15: s.peaks.draws15 / Math.max(1, s.peaks.seats) }
}

async function stagePatches(c: Ctx): Promise<string> {
  const dir = join(c.out, 'patches')
  mkdirSync(dir, { recursive: true })
  const src = resolve(c.a.dir ?? 'sim-out/patches')
  const files = readdirSync(src).filter(f => f.endsWith('.json')).filter(f => !c.a.only || c.a.only.split(',').includes(f.replace(/\.json$/, '')))
  const G = Number(c.a.games ?? 900), H = Number(c.a.hero ?? 500)
  type H1 = ReturnType<typeof headline>
  type R = { why: string; global?: H1; hero?: { expert: [number, number, number]; hard: [number, number, number] }; card?: { diff: number; se: number } }
  const partial: Record<string, R> = existsSync(join(dir, 'partial.json')) ? JSON.parse(readFileSync(join(dir, 'partial.json'), 'utf8')) : {}
  const focalLift = async (what: string, hero: string, patch: string | undefined, hard: boolean): Promise<[number, number, number]> => {
    const t = new Tally()
    const tasks = hard ? versus('hard-v0:as=F', 'hard-v0', mix(c, H).filter(([p]) => p >= 3), c.seed + 4000, { heroFor: { F: hero }, ...(patch ? { patch } : {}) })
      : versus(X(c, '', 'F'), X(c), mix(c, H).filter(([p]) => p >= 3), c.seed + 4000, { heroFor: { F: hero }, ...(patch ? { patch } : {}) })
    await play(c, what, tasks, (_t, rows) => { for (const r of rows) { const w = focalShare(r, 'F'); if (w !== null) t.add(r.n, w) } })
    const l = t.lift(); return [l.headline, l.lo, l.hi]
  }
  // the game as it is, on the same seeds and sizes
  if (!partial['(as it is)']) {
    const sc = await scoreRun(c, 'patches: the game as it is', G)
    partial['(as it is)'] = { why: 'no patch', global: headline(sc.result()) }
    save(dir, 'base-result.json', sc.result()); save(dir, 'partial.json', partial)
  }
  const baseHero: Record<string, { expert: [number, number, number]; hard: [number, number, number] }> = existsSync(join(dir, 'base-hero.json')) ? JSON.parse(readFileSync(join(dir, 'base-hero.json'), 'utf8')) : {}
  for (const f of files) {
    const name = f.replace(/\.json$/, '')
    if (partial[name]) continue
    const file = join(src, f)
    let p
    try { p = loadPatch(file) } catch (e) { appendFileSync(join(c.out, 'errors.log'), `patch ${f}: ${String(e)}\n`); continue }
    const r: R = { why: p.why ?? '' }
    const sc = await scoreRun(c, `patch ${name}: whole game`, G, file)
    r.global = headline(sc.result())
    save(dir, `${name}-result.json`, sc.result())
    if (p.test?.hero) {
      const h = p.test.hero
      if (!baseHero[h]) { baseHero[h] = { expert: await focalLift(`${NAME(h)} as it is (expert)`, h, undefined, false), hard: await focalLift(`${NAME(h)} as it is (hard-v0)`, h, undefined, true) }; save(dir, 'base-hero.json', baseHero) }
      r.hero = { expert: await focalLift(`patch ${name}: ${NAME(h)} (expert)`, h, file, false), hard: await focalLift(`patch ${name}: ${NAME(h)} (hard-v0)`, h, file, true) }
    }
    if (p.test?.card) {
      const t = await trial(c, `patch ${name}: ${NAME(p.test.card)}`, `force=${p.test.card}`, `never=${p.test.card}`, H, c.seed + 2000, { patch: file })
      r.card = { diff: t.diff.liftDiff, se: t.diff.se }
    }
    partial[name] = r
    save(dir, 'partial.json', partial)
  }
  const g = (r: R) => r.global
  const cell = (x: [number, number, number] | undefined) => (x ? `${f2(x[0])} (${f2(x[1])}–${f2(x[2])})` : '-')
  const heroOf = (name: string) => { try { return loadPatch(join(src, `${name}.json`)).test?.hero } catch { return undefined } }
  const md = ['# Patches against the game as it is', '', `Each patch: ${games(c, G)} games at four and five players (fewer at two and three) with every seat the expert; a patch about a hero also has that hero held by one seat, under the expert and under the frozen Hard (a change should look right to both). Nothing here is in the card data: every row is a file in sim-out/patches.`, '',
    '## The whole game', '',
    table(['patch', 'rounds 4p', 'rounds 5p', 'bought VP share', 'winner VP', 'winner SVs', 'hero spread', 'top hero', 'bottom hero', 'seat spread', 'colour spread', 'stalls', '25+ Power turns', '15+ draw turns'],
      Object.entries(partial).filter(([, r]) => g(r)).map(([k, r]) => { const x = g(r)!; return [k, f1(x.rounds4), f1(x.rounds5), pct(x.boughtShare), f1(x.winnerVp), f1(x.winnerSv), f2(x.heroSpread), x.topHero, x.bottomHero, f2(x.seatSpread), f2(x.colourSpread), pct(x.stalls), pct(x.power25), pct(x.draws15)] })), '',
    '## Hero patches: the hero\'s own lift (band 0.80–1.25)', '',
    table(['patch', 'hero', 'as it is: expert', 'patched: expert', 'as it is: hard-v0', 'patched: hard-v0', 'why'], Object.entries(partial).filter(([, r]) => r.hero).map(([k, r]) => { const h = heroOf(k) ?? ''; return [k, NAME(h), cell(baseHero[h]?.expert), cell(r.hero!.expert), cell(baseHero[h]?.hard), cell(r.hero!.hard), r.why] })), '',
    '## Card patches: the forced-buy difference under the patch', '',
    table(['patch', 'difference ±95%', 'why'], Object.entries(partial).filter(([, r]) => r.card).map(([k, r]) => [k, `${f2(r.card!.diff)} ±${f2(1.96 * r.card!.se)}`, r.why])),
  ].join('\n')
  save(dir, 'summary.md', md); save(dir, 'result.json', { patches: partial, baseHero }); save(dir, 'done.json', { at: new Date().toISOString(), files })
  return md
}

// ── the oracle ───────────────────────────────────────────────────────────────────────────────────────────────────

async function stageOracle(c: Ctx): Promise<string> {
  const dir = join(c.out, 'oracle')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  const G = Number(c.a.games ?? 60)
  const t = new Tally()
  const t0 = Date.now()
  const model = c.model === 'none' || c.model === 'shipped' ? '' : `,m=${c.model}`
  await play(c, 'oracle v expert', [3, 4].flatMap(p => chunks({ set: GAME, seed: c.seed + 6000, bots: [`oracle:k=${c.a.k ?? 4},top=3,rounds=2${model}`, ...Array(p - 1).fill(X(c))] }, [p], games(c, G), 2)), (_t, rows) => { for (const r of rows) { const s = r.s.find(x => x.b.startsWith('oracle')); if (s) t.add(r.n, s.w) } })
  const l = t.lift()
  const md = ['# The search oracle against the expert', '', 'The oracle is the expert, except that at each buy it plays its best three options out for two rounds on reshuffled hidden cards and takes the one whose futures look best. It is hundreds of times too slow for a phone; it is here as a ceiling. A lift near 1.00 means looking ahead finds little the expert\'s table does not already know; well above 1.00 is strength still on the table.', '',
    table(['', 'lift (95%)', '2p', '3p', '4p', '5p', 'games', 'minutes'], [['oracle alone v the expert', liftLine(l), ...liftCells(l), l.games, f1((Date.now() - t0) / 60000)]]), '',
    'With this few games the interval is wide: read it as a rough ceiling only.'].join('\n')
  return finish(dir, md, { lift: l })
}

// ── the thin-deck bot (policies/thin.ts) ───────────────────────────────────────────────────────────────────────────

/** What one table of games said about the focal seat(s): all plain data, so a stage can pick up where it stopped. */
interface ThinCell {
  /** the focal seat's win share by "players:game" (for paired differences) */
  shares: Record<string, number>
  lift: ReturnType<Tally['lift']>
  /** the other label's lift (a crowd table's lone seat) */
  other?: ReturnType<Tally['lift']>
  /** sums by own turn (index 0 is turn 1) of cycle size, junk and Power, with the seats that reached it */
  cur: { size: number[]; junk: number[]; pw: number[]; n: number[] }
  /** the own turn the junk reached 0: [seats, sum of turns]; seats counted */
  clean: [number, number]
  seats: number
  /** thin's own record: first Dredge card, Score phase, Victory Points and Super-Villains at the start of each own turn */
  rec: { n: number; fd: [number, number]; p3: [number, number]; vpEnd: number; svEnd: number; vb: number; vp: number[]; sv: number[]; vpN: number[]; /** seats, then those that saw in their first four turns: a Dredge card, a Devour or destroy of their own, a Dredge card within their Power, a Devour or destroy within their Power, a thinner of either kind within their Power */ ava: number[] }
  /** the shell the deck had at turn 5: label → [seats, share sum, sum of share x players] */
  shell: Record<string, [number, number, number]>
  issues: number
  stalls: number
  secs: number
}

const THIN_FIELDS = ['greedy', 'heuristic', 'hard-v0']
const THIN_ABLATE: [string, string][] = [['no Dredge', 'dredge=0'], ['no Victory Points', 'vp=0'], ['Victory Points only (no thinning)', 'vponly=1'], ['no Resurrect', 'res=0'], ['no Defense', 'def=0'], ['Dredge 1', 'dredge=1'], ['Dredge 3', 'dredge=3'], ['target 6', 'target=6'], ['target 8', 'target=8'], ['target 10', 'target=10'], ['target 12', 'target=12']]
const THIN_LEVERS = ['rule-vp4', 'rule-vp5', 'rule-vp-supply30', 'rule-sweep1', 'rule-sweep3', 'rule-cycle2']
const TURNS = 12

async function stageThin(c: Ctx): Promise<string> {
  const dir = join(c.out, 'thin')
  if (isDone(dir)) return readFileSync(join(dir, 'summary.md'), 'utf8')
  mkdirSync(dir, { recursive: true })
  const G = Number(c.a.games ?? 400)
  const only = c.a.only ? c.a.only.split(',') : null
  const want = (s: string) => !only || only.includes(s)
  const T = (extra = '') => `thin:${extra ? extra + ',' : ''}as=T`
  const E = X(c, '', 'F')
  const partial: Record<string, ThinCell> = readJson(join(dir, 'partial.json')) ?? {}
  const patchFile = (n: string) => resolve(c.a.dir ?? 'sim-out/patches', n + '.json')

  /** Play one table (the focal seat's label read), or take it from the partial file. */
  const cellOf = async (name: string, label: string, mk: (p: number) => string[], counts: number[], g: number, seed: number, extra: Partial<Task> = {}, other?: string): Promise<ThinCell> => {
    if (partial[name]) return partial[name]
    const t0 = Date.now()
    const tally = new Tally(), tOther = new Tally()
    const cell: ThinCell = { shares: {}, lift: tally.lift(), cur: { size: Array(TURNS).fill(0), junk: Array(TURNS).fill(0), pw: Array(TURNS).fill(0), n: Array(TURNS).fill(0) }, clean: [0, 0], seats: 0,
      rec: { n: 0, fd: [0, 0], p3: [0, 0], vpEnd: 0, svEnd: 0, vb: 0, vp: Array(TURNS).fill(0), sv: Array(TURNS).fill(0), vpN: Array(TURNS).fill(0), ava: Array(6).fill(0) }, shell: {}, issues: 0, stalls: 0, secs: 0 }
    const tasks = counts.flatMap(p => chunks({ set: GAME, seed, bots: mk(p), detail: 3, ...extra }, [p], g))
    await play(c, `thin: ${name}`, tasks, (_t, rows) => {
      for (const r of rows) {
        if (r.issue) cell.issues += 1
        if (r.end === 'stall' || r.end === 'error') cell.stalls += 1
        const mine = r.s.filter(s => s.b === label)
        if (mine.length) cell.shares[`${r.n}:${r.g}`] = mine.reduce((n, s) => n + s.w, 0) / mine.length
        for (const s of mine) {
          tally.add(r.n, s.w); cell.seats += 1
          const st = s.st
          if (st) {
            for (let i = 0; i < TURNS; i++) {
              if (st.size && st.size[i] !== undefined) { cell.cur.size[i] += st.size[i]; cell.cur.junk[i] += st.junk?.[i] ?? 0; cell.cur.n[i] += 1 }
              if (st.pw && st.pw[i] !== undefined) cell.cur.pw[i] += st.pw[i]
            }
            const j0 = st.junk ? st.junk.findIndex(x => x <= 0) : -1
            if (j0 >= 0) { cell.clean[0] += 1; cell.clean[1] += j0 + 1 }
          }
          if (s.t) {
            const t = s.t, k = cell.rec
            k.n += 1; k.vb += s.vb; k.vpEnd += t.vp[t.vp.length - 1] ?? 0; k.svEnd += t.sv[t.sv.length - 1] ?? 0
            if (t.firstDredge) { k.fd[0] += 1; k.fd[1] += t.firstDredge }
            if (t.phase3) { k.p3[0] += 1; k.p3[1] += t.phase3 }
            for (let i = 0; i < TURNS; i++) if (t.vp[i] !== undefined) { k.vp[i] += t.vp[i]; k.sv[i] += t.sv[i] ?? 0; k.vpN[i] += 1 }
            const av = (t.ava ?? []).slice(0, 4), k2 = k.ava
            k2[0] += 1; if (av.some(b => b & 1)) k2[1] += 1; if (av.some(b => b & 2)) k2[2] += 1; if (av.some(b => b & 4)) k2[3] += 1; if (av.some(b => b & 8)) k2[4] += 1; if (av.some(b => b & 12)) k2[5] += 1
            if (t.shell) { const x = (cell.shell[t.shell] ??= [0, 0, 0]); x[0] += 1; x[1] += s.w; x[2] += s.w * r.n }
          }
        }
        if (other) { const o = r.s.filter(s => s.b === other); if (o.length) tOther.add(r.n, o.reduce((n, s) => n + s.w, 0) / o.length) }
      }
    })
    cell.lift = tally.lift()
    if (other) cell.other = tOther.lift()
    cell.secs = (Date.now() - t0) / 1000
    partial[name] = cell
    save(dir, 'partial.json', partial)
    return cell
  }
  const vs = (field: string) => (p: number) => [...Array(1).fill('@'), ...Array(p - 1).fill(field)]
  const focal = (spec: string, field: string) => (p: number) => vs(field)(p).map(x => (x === '@' ? spec : x))
  const SEED = c.seed + 7000
  const fieldList = c.a.fields ? c.a.fields.split(',').map(f => (f === 'x' ? X(c) : f)) : [...THIN_FIELDS, X(c)]
  const C = c.counts
  const C45 = c.counts.filter(p => p >= 4)
  const pairD = (a: ThinCell, b: ThinCell) => { const pr = new Paired(); for (const [k, v] of Object.entries(a.shares)) { const [n, g] = k.split(':').map(Number); pr.add('a', n, g, v) } for (const [k, v] of Object.entries(b.shares)) { const [n, g] = k.split(':').map(Number); pr.add('b', n, g, v) } return pr.result() }
  const dTxt = (d: ReturnType<typeof pairD>) => `${d.liftDiff >= 0 ? '+' : ''}${f2(d.liftDiff)} ±${f2(1.96 * d.se)}`

  // 1: thin alone against each field, and the expert in the same seat on the same games
  if (want('focal')) {
    for (const f of fieldList) {
      await cellOf(`thin v ${f}`, 'T', focal(T(), f), C, G, SEED)
      await cellOf(`expert v ${f}`, 'F', focal(E, f), C, G, SEED)
    }
  }
  // 2: crowds: every seat thin but one expert; two thin and the rest expert
  if (want('crowd')) {
    await cellOf('crowd: one expert among thin', 'T', p => [X(c, '', 'E'), ...Array(p - 1).fill(T())], C.filter(p => p >= 3), Math.round(G / 2), c.seed + 7050, {}, 'E')
    await cellOf('crowd: two thin among experts', 'T', p => [T(), T(), ...Array(p - 2).fill(X(c, '', 'E'))], C.filter(p => p >= 3), Math.round(G / 2), c.seed + 7060, {}, 'E')
  }
  // 3: ablations, at four and five players, against the expert field
  if (want('ablate')) {
    await cellOf('abl: full thin', 'T', focal(T(), X(c)), C45, G, SEED)
    await cellOf('abl: expert', 'F', focal(E, X(c)), C45, G, SEED)
    for (const [name, o] of THIN_ABLATE) await cellOf(`abl: ${name}`, 'T', focal(T(o), X(c)), C45, G, SEED)
  }
  // 4: each hero held by the focal seat, four players
  const heroN = Math.max(20, Math.round(G / 2))
  if (want('heroes')) {
    for (const h of HEROES) {
      await cellOf(`hero ${h}: thin`, 'T', focal(T(), X(c)), [4], heroN, c.seed + 7100, { heroFor: { T: h } })
      await cellOf(`hero ${h}: expert`, 'F', focal(E, X(c)), [4], heroN, c.seed + 7100, { heroFor: { F: h } })
    }
  }
  // 5: the levers: the Victory Point and cycle rules, in sim-out/patches
  const levers = THIN_LEVERS.filter(n => existsSync(patchFile(n)))
  if (want('levers')) {
    for (const n of levers) {
      await cellOf(`lever ${n}: thin`, 'T', focal(T(), X(c)), C45, Math.round(G / 2), c.seed + 7200, { patch: patchFile(n) })
      await cellOf(`lever ${n}: expert`, 'F', focal(E, X(c)), C45, Math.round(G / 2), c.seed + 7200, { patch: patchFile(n) })
    }
  }
  // 6: a ceiling: the oracle looking ahead round thin's top three options
  const ceilN = Number(c.a.ceil ?? 60)
  const oracle = 'oracle:k=4,top=3,rounds=2,thin=1'
  if (want('ceiling')) {
    await cellOf('ceiling: thin', 'T', focal(T(), X(c)), [3, 4], ceilN, c.seed + 7300)
    await cellOf('ceiling: oracle round thin', oracle, focal(oracle, X(c)), [3, 4], ceilN, c.seed + 7300)
  }

  // ── the page ──
  const L = (x: ThinCell | undefined) => (x ? [liftLine(x.lift), ...liftCells(x.lift)] : ['-', '-', '-', '-', '-'])
  const at = (x: ThinCell, p: number) => x.lift.byCount[p]?.lift ?? NaN
  const md: string[] = ['# The thin-deck bot', '',
    'Lift = win share × players (1.00 is even; the headline weighs 4p and 5p 40% each, 3p 15%, 2p 5%). Thin buys a Dredge card first, thins the deck to Dredge and good cards, keeps spare Power for Victory Points and values cards by the shell the deck has (no colour lean). "Expert" rows are the shipped expert in the same seat on the same games.', '']
  const fo = fieldList
  if (fo.some(f => partial[`thin v ${f}`])) {
    md.push('## Thin alone against each field', '', table(['field', 'seat', 'lift (95%)', '2p', '3p', '4p', '5p', 'thin less expert (paired)'],
      fo.filter(f => partial[`thin v ${f}`]).flatMap(f => [[f === X(c) ? 'expert' : f, 'thin', ...L(partial[`thin v ${f}`]), partial[`expert v ${f}`] ? dTxt(pairD(partial[`thin v ${f}`], partial[`expert v ${f}`])) : '-'], ['', 'expert', ...L(partial[`expert v ${f}`]), '']])), '')
    const tx = partial[`thin v ${X(c)}`], ex = partial[`expert v ${X(c)}`]
    if (tx) {
      const t4 = at(tx, 4), t5 = at(tx, 5)
      const lever = levers.map(n => partial[`lever ${n}: thin`]).filter(Boolean).some(x => at(x, 4) >= 0.85 && at(x, 5) >= 0.85 && at(x, 4) <= 1.15 && at(x, 5) <= 1.15)
      const fair = (v: number) => v >= 0.85 && v <= 1.15
      const verdict = [t4, t5].every(v => v > 1.15) ? 'DEGENERATE: thin beats the expert at four and five players'
        : fair(t4) && fair(t5) ? 'FAIR: thin and the expert are within 0.85-1.15'
        : fair(t4) && t5 < 0.85 ? 'HEALTHY: the trap shows only at five players'
        : t4 < 0.85 && t5 < 0.85 ? (lever ? 'TRAP, and the VP price is the cause (a Victory Point lever brings it back to fair)' : 'TRAP: thin does worse than the expert at four and five players')
        : t4 > 1.15 || t5 > 1.15 ? 'STRONG at one count: see the table' : 'MIXED: see the table'
      md.push('## Verdict', '', `Thin v the expert field: 4p ${f2(t4)}, 5p ${f2(t5)}. **${verdict}**`, '')
      // the curves
      const row = (name: string, f: (x: ThinCell, i: number) => number, d = 1) => [name, ...Array.from({ length: TURNS }, (_, i) => (ex && tx ? [f(tx, i), f(ex, i)].map(v => (Number.isFinite(v) ? v.toFixed(d) : '-')).join(' / ') : '-'))]
      const mean = (sum: number[], i: number, x: ThinCell) => (x.cur.n[i] ? sum[i] / x.cur.n[i] : NaN)
      const clean = (x: ThinCell) => (x.clean[0] ? `${f1(x.clean[1] / x.clean[0])} (${pct(x.clean[0] / Math.max(1, x.seats))} reach 0)` : 'never')
      md.push('## Clean turn and curves (thin / expert, same games)', '',
        table(['', 'thin', 'expert'], [['own turn the junk reached 0', clean(tx), ex ? clean(ex) : '-'],
          ['first Dredge card (own turn)', tx.rec.fd[0] ? f1(tx.rec.fd[1] / tx.rec.fd[0]) : 'never', ''], ['Score phase begins (own turn)', tx.rec.p3[0] ? `${f1(tx.rec.p3[1] / tx.rec.p3[0])} (${pct(tx.rec.p3[0] / Math.max(1, tx.rec.n))})` : 'never', ''],
          ['Line-Up in the first 4 own turns: a Dredge card shown / affordable', tx.rec.ava[0] ? `${pct(tx.rec.ava[1] / tx.rec.ava[0])} / ${pct(tx.rec.ava[3] / tx.rec.ava[0])}` : '-', ''],
          ['... a Devour or destroy of its own shown / affordable', tx.rec.ava[0] ? `${pct(tx.rec.ava[2] / tx.rec.ava[0])} / ${pct(tx.rec.ava[4] / tx.rec.ava[0])}` : '-', ''],
          ['... any thinner affordable', tx.rec.ava[0] ? pct(tx.rec.ava[5] / tx.rec.ava[0]) : '-', ''],
          ['Victory Points bought a game', f2(tx.rec.vb / Math.max(1, tx.rec.n)), ''], ['Super-Villains owned at the end', f2(tx.rec.svEnd / Math.max(1, tx.rec.n)), '']]), '',
        table(['by own turn', ...Array.from({ length: TURNS }, (_, i) => String(i + 1))], [
          row('cycle size', (x, i) => mean(x.cur.size, i, x)), row('junk left', (x, i) => mean(x.cur.junk, i, x)), row('Power made', (x, i) => mean(x.cur.pw, i, x)),
          ['thin Victory Points owned', ...Array.from({ length: TURNS }, (_, i) => (tx.rec.vpN[i] ? (tx.rec.vp[i] / tx.rec.vpN[i]).toFixed(1) : '-'))],
          ['thin Super-Villains owned', ...Array.from({ length: TURNS }, (_, i) => (tx.rec.vpN[i] ? (tx.rec.sv[i] / tx.rec.vpN[i]).toFixed(1) : '-'))]]), '')
      const sh = Object.entries(tx.shell).sort((a, b) => b[1][0] - a[1][0])
      if (sh.length) md.push('## Win rate by the shell the deck settled on (own turn 5, against the expert field)', '', table(['shell', 'seats', 'lift'], sh.map(([k, v]) => [k, v[0], f2(v[2] / v[0])])), '')
    }
  }
  const cr = [partial['crowd: one expert among thin'], partial['crowd: two thin among experts']]
  if (cr[0] || cr[1]) md.push('## Crowds', '', table(['table', 'thin seats: lift (95%)', '3p', '4p', '5p', 'the expert seats: lift'], [['every seat thin, one expert', ...L(cr[0]).slice(0, 1), ...L(cr[0]).slice(2, 5), cr[0]?.other ? f2(cr[0].other.headline) : '-'], ['two thin, the rest expert', ...L(cr[1]).slice(0, 1), ...L(cr[1]).slice(2, 5), cr[1]?.other ? f2(cr[1].other.headline) : '-']]), '')
  if (partial['abl: full thin']) {
    const full = partial['abl: full thin'], ex = partial['abl: expert']
    md.push('## Ablations (four and five players, against the expert field)', '', table(['variant', 'lift (95%)', '4p', '5p', 'less full thin', 'less expert'],
      [['full thin', ...L(full).slice(0, 1), ...L(full).slice(3, 5), '', ex ? dTxt(pairD(full, ex)) : '-'], ...THIN_ABLATE.filter(([n]) => partial[`abl: ${n}`]).map(([n]) => { const x = partial[`abl: ${n}`]; return [n, ...L(x).slice(0, 1), ...L(x).slice(3, 5), dTxt(pairD(x, full)), ex ? dTxt(pairD(x, ex)) : '-'] })]), '')
  }
  if (HEROES.some(h => partial[`hero ${h}: thin`])) md.push('## Heroes (four players, the hero on the focal seat)', '', table(['hero', 'thin lift', 'expert lift', 'thin less expert'], HEROES.filter(h => partial[`hero ${h}: thin`]).map(h => { const a = partial[`hero ${h}: thin`], b = partial[`hero ${h}: expert`]; return [NAME(h), f2(at(a, 4)), b ? f2(at(b, 4)) : '-', b ? dTxt(pairD(a, b)) : '-'] })), '')
  if (levers.some(n => partial[`lever ${n}: thin`])) md.push('## Levers (rule patches in sim-out/patches; four and five players)', '', table(['patch', 'thin 4p', 'thin 5p', 'expert 4p', 'expert 5p', 'thin less expert'], levers.filter(n => partial[`lever ${n}: thin`]).map(n => { const a = partial[`lever ${n}: thin`], b = partial[`lever ${n}: expert`]; return [n, f2(at(a, 4)), f2(at(a, 5)), b ? f2(at(b, 4)) : '-', b ? f2(at(b, 5)) : '-', b ? dTxt(pairD(a, b)) : '-'] })), '')
  if (partial['ceiling: oracle round thin']) { const a = partial['ceiling: thin'], b = partial['ceiling: oracle round thin']; md.push('## Ceiling (3p and 4p, against the expert field)', '', table(['', 'lift (95%)', 'games'], [['thin', liftLine(a.lift), a.lift.games], ['oracle looking ahead round thin\'s top three', liftLine(b.lift), b.lift.games]]), '', 'A ceiling only: the games are few.', '') }
  const bad = Object.entries(partial).filter(([, x]) => x.issues || x.stalls)
  if (bad.length) md.push('## Issues and stalls', '', table(['table', 'games with an issue', 'stalls'], bad.map(([k, x]) => [k, x.issues, x.stalls])), '')
  return finish(dir, md.join('\n'), partial)
}

// ── overnight ────────────────────────────────────────────────────────────────────────────────────────────────────

// ── the card value ledger ──────────────────────────────────────────────────────────────────────────────────────

/** The value ledger's games, kept as gzipped batches of one GameLedger a line (value/batches/b0001.jsonl.gz …). */
function* valueGames(dir: string): Generator<GameLedger> {
  const bd = join(dir, 'batches')
  if (!existsSync(bd)) return
  for (const f of readdirSync(bd).filter(x => x.endsWith('.jsonl.gz')).sort()) {
    for (const line of gunzipSync(readFileSync(join(bd, f))).toString('utf8').split('\n')) if (line) yield JSON.parse(line) as GameLedger
  }
}

/** Games in the pile, counted without parsing them. */
const valueCount = (dir: string): number => {
  const bd = join(dir, 'batches')
  if (!existsSync(bd)) return 0
  let n = 0
  for (const f of readdirSync(bd).filter(x => x.endsWith('.jsonl.gz'))) { const b = gunzipSync(readFileSync(join(bd, f))); for (let i = 0; i < b.length; i++) if (b[i] === 10) n++ }
  return n
}

/** The card value ledger, base set: batches of games (--games n a batch, mixed over the player counts), each saved and
 *  added to the pile, until <out>/value/STOP exists, --hours run out or --batches are done (default 1). The report is
 *  re-valued over every game kept once the pile has grown by a quarter since the last time, and at the end. --reread
 *  values the pile again without playing. */
async function stageValue(c: Ctx): Promise<string> {
  if (GAME !== 'base') throw new Error('value: the base set only for now (--game base)')
  const dir = join(c.out, 'value')
  const bd = join(dir, 'batches')
  mkdirSync(bd, { recursive: true })
  const bots = c.a.bots ?? X(c)
  const G = Number(c.a.games ?? 800)
  const maxBatches = c.a.endless ? Infinity : Number(c.a.batches ?? 1)
  const until = c.a.hours ? Date.now() + Number(c.a.hours) * 3600e3 : Infinity
  const stopFile = join(dir, 'STOP')
  if (existsSync(stopFile)) unlinkSync(stopFile)
  // an older run's rows.jsonl becomes the first batch
  const old = join(dir, 'rows.jsonl')
  if (existsSync(old)) {
    const lvs = readFileSync(old, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as Row).filter(r => r.lv && !r.issue).map(r => JSON.stringify(r.lv))
    writeFileSync(join(bd, 'b0000.jsonl.gz'), gzipSync(lvs.join('\n') + '\n'))
    unlinkSync(old)
  }
  const t0 = Date.now()
  // counted by lines, not parsed: the whole pile never fits in memory
  let kept = valueCount(dir)
  let valuedAt = 0
  let md = ''
  const revalue = () => {
    const res = valuate(() => valueGames(dir))
    md = finish(dir, valueMd(res, { bots, minutes: (Date.now() - t0) / 60000 }), res)
    valuedAt = res.games
  }
  if (c.a.reread) { revalue(); return md }
  for (let k = 0; k < maxBatches && Date.now() < until && !existsSync(stopFile); k++) {
    const n = readdirSync(bd).filter(x => x.endsWith('.jsonl.gz')).length
    const seed = c.seed + 700 + 7919 * n
    const lvs: string[] = []
    const tasks = mix(c, G).flatMap(([p, m]) => chunks({ set: GAME, seed, bots: [bots], value: true }, [p], m))
    await play(c, `value batch ${n} (${kept} games kept)`, tasks, (_t, rows) => { for (const r of rows) if (r.lv && !r.issue) lvs.push(JSON.stringify(r.lv)) })
    writeFileSync(join(bd, `b${String(n).padStart(4, '0')}.jsonl.gz`), gzipSync(lvs.join('\n') + '\n'))
    kept += lvs.length
    if (kept >= valuedAt * 1.25) revalue()
    c.status?.({ what: 'value', kept, valuedAt, batches: n + 1, minutes: +((Date.now() - t0) / 60000).toFixed(1) })
  }
  if (valuedAt < kept) revalue()
  return md
}

const STAGES: Record<string, (c: Ctx) => Promise<string>> = { value: stageValue, play: stagePlay, endless: stageEndless, report: stageReport, climb: stageClimb, 'climb-report': stageClimbReport, lineages: stageLineages, 'lineages-report': stageLineagesReport, full: stageFull, thin: stageThin, league: stageLeague, exploit: stageExploit, fit: stageFit, score: stageScore, ablate: stageAblate, trials: stageTrials, pairs: stagePairs, patches: stagePatches, oracle: stageOracle, rebalance: stageRebalance, 'rebalance-report': stageRebalanceReport, suite: stageSuite }

async function overnight(c: Ctx): Promise<void> {
  mkdirSync(c.out, { recursive: true })
  const order = (c.a.stages ?? 'fit,league,exploit,score,full,ablate,trials,pairs,patches,oracle').split(',')
  const statusFile = join(c.out, 'status.json')
  const state: { startedAt: string; updatedAt: string; pid: number; order: string[]; done: Record<string, { minutes: number; ok: boolean }>; stage: string | null; now: Record<string, unknown>; model: string; finished: boolean } =
    { startedAt: new Date().toISOString(), updatedAt: '', pid: process.pid, order, done: {}, stage: null, now: {}, model: c.model, finished: false }
  const write = () => { state.updatedAt = new Date().toISOString(); state.model = c.model; try { writeFileSync(statusFile, JSON.stringify(state, null, 1)) } catch { /* the file is being read */ } }
  c.status = now => { state.now = now; write() }
  const log = (s: string) => { appendFileSync(join(c.out, 'overnight.log'), `${new Date().toISOString()} ${s}\n`); console.log(s) }
  for (const name of order) {
    state.stage = name; state.now = {}; write()
    const t0 = Date.now()
    log(`stage ${name}: start (model ${c.model})`)
    let ok = true
    try {
      // each stage's own sizes: --<stage>.games etc. come through as plain names when given as stage:key=value in --set
      const own: Record<string, string> = {}
      for (const kv of (c.a.set ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); const [st, key] = k.split(':'); if (st === name) own[key] = v }
      const a = { ...c.a, ...own }
      delete a.games; delete a.name
      if (own.games) a.games = own.games
      const md = await STAGES[name]({ ...c, a })
      // the fit's best model is what every later stage plays
      if (name === 'fit') { const best = join(c.out, 'fit', 'best.txt'); if (existsSync(best)) c.model = readFileSync(best, 'utf8').trim() }
      log(`stage ${name}: done in ${f1((Date.now() - t0) / 60000)} min\n${md.split('\n').slice(0, 6).join('\n')}`)
    } catch (e) {
      ok = false
      const msg = e instanceof Error ? `${e.message}\n${e.stack}` : String(e)
      appendFileSync(join(c.out, 'errors.log'), `${new Date().toISOString()} stage ${name} failed: ${msg}\n`)
      log(`stage ${name}: FAILED ${msg.split('\n')[0]}`)
    }
    state.done[name] = { minutes: +((Date.now() - t0) / 60000).toFixed(1), ok }
    write()
  }
  // one page over every stage
  const parts = order.map(n => { const d = n === 'score' ? 'b0' : n; const f = join(c.out, d, 'summary.md'); return existsSync(f) ? readFileSync(f, 'utf8') : `# ${n}\n\n(no summary: see errors.log)` })
  save(c.out, 'summary.md', [`Run finished ${new Date().toISOString()}; the expert's model: ${c.model}`, '', ...parts].join('\n\n'))
  state.stage = null; state.finished = true; write()
  log('all stages done')
}

// ── main ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function main() {
  if (process.argv.includes('--worker')) { workerMain(); return }
  const stage = process.argv[2]
  const a = args(process.argv.slice(3))
  if (a.game) GAME = a.game as SetKey
  FIELD = a.field ?? (GAME === 'wol' ? 'hard-v0' : 'hard')
  if ((stage === 'lineages' || stage === 'thin' || stage === 'patch' || stage === 'rebalance' || stage === 'rebalance-report' || stage === 'suite') && GAME !== 'wol') { console.error(`${stage} is War of Light only`); process.exit(2) }
  const out = resolve(a.out ?? 'sim-out/lab')
  let model = a.model ?? 'shipped'
  if (model !== 'none' && model !== 'shipped') model = resolve(model)
  // a run picked up again plays the model its fit chose
  const best = join(out, 'fit', 'best.txt')
  if (!a.model && existsSync(best)) model = readFileSync(best, 'utf8').trim()
  const c: Ctx = { out, workers: Number(a.workers ?? 12), seed: Number(a.seed ?? 1), scale: Number(a.scale ?? 1), model, nodes: Number(a.nodes ?? 40), counts: (a.counts ?? '2,3,4,5').split(',').map(Number), a }
  if (stage === 'overnight') { await overnight(c); process.exit(0) }
  const fn = STAGES[stage]
  if (!fn) { console.error(`stages: ${Object.keys(STAGES).join(' | ')} | overnight`); process.exit(2) }
  let last = 0
  c.status = s => { if (Date.now() - last > 30000) { last = Date.now(); console.error(JSON.stringify(s)) } }
  console.log(await fn(c))
  process.exit(0)
}

main().catch(e => { console.error(e); process.exit(1) })
