// The War of Light lab: the league, the fit, the balance scorecard and the trials, played on many cores (pool.ts).
// Run from a bundle (tools: `npm run sim:lab -- <stage> …`, which builds sim-out/bundle/lab.mjs and runs it):
//   play      --bots "a;b;…" --counts 4,5 --games 200          a table of bots, lift by bot
//   league    candidates against the frozen Hard (hard-v0), both ways round, and against each other
//   exploit   every specialist (a colour, a keyword, attack, power…) alone against a table of the expert
//   fit       self-play with exploring bots, a value table fitted, the new bot played against the last; repeated
//   score     the balance scorecard (heroes, seats, commanders, cards, archetypes, keywords, length, degenerate turns)
//   ablate    each hero's commander: never called, as the bot calls it, called on sight
//   trials    forced-buy trials: a seat that buys X whenever it can against the same seat never buying it
//   pairs     the same for pairs of cards
//   patches   every patch in sim-out/patches against the game as it is
//   oracle    the search oracle against the expert
//   overnight every stage in turn, each resumable, with a status file
// Common: --out <dir> --workers 12 --seed 1 --scale 1 --model <file|none|shipped> --nodes <cap> --counts 2,3,4,5
// Nothing here writes to src/: a fitted model is a file under sim-out/ until someone copies it into tuned/wolExpert.json.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, appendFileSync, copyFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { PLAN_KINDS } from '../../utils/dc/bots/planner'
import { FitSums, fitModel } from './fit'
import { chunks, runPool, workerMain, HEROES, type Row, type Task } from './pool'
import { loadPatch } from './patch'
import { CARDS, DRAWS, NAME, Score, scoreMd } from './balance'
import { COUNT_WEIGHT, Paired, Tally, f1, f2, liftCells, liftLine, pct, table } from './stats'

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
  return counts.flatMap(([p, n]) => chunks({ set: 'wol', seed, bots: [focal, ...Array(p - 1).fill(field)], ...extra }, [p], n))
}
const focalShare = (r: Row, label: string): number | null => { const s = r.s.find(x => x.b === label); return s ? s.w : null }

// ── play ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function stagePlay(c: Ctx): Promise<string> {
  const bots = (c.a.bots ?? 'expert;hard-v0').split(';')
  const by: Record<string, Tally> = {}
  let n = 0, moves = 0, issues = 0
  const t0 = Date.now()
  const tasks = c.counts.flatMap(p => chunks({ set: 'wol', seed: c.seed, bots, ...(c.a.patch ? { patch: resolve(c.a.patch) } : {}), detail: Number(c.a.detail ?? 0) as 0 | 1 | 2 }, [p], games(c, Number(c.a.games ?? 200)), Number(c.a.chunk ?? 20)))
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
    await play(c, `league ${name} (1 v rest)`, versus(spec, 'hard-v0', mix(c, G), c.seed), (_t, rows) => { for (const row of rows) { const w = focalShare(row, label); if (w !== null) { r.one.add(row.n, w); r.n += 1 } } })
    // a table of the candidate with one frozen Hard: the candidates' mean share
    await play(c, `league ${name} (rest v 1)`, versus('hard-v0', spec, mix(c, G / 2), c.seed + 1), (_t, rows) => { for (const row of rows) for (const s of row.s) if (s.b === label) r.many.add(row.n, s.w) })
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
    const sums = new FitSums()
    await play(c, `fit gen ${g}: exploring`, mix(c, G).flatMap(([p, n]) => chunks({ set: 'wol', seed: c.seed + 100 * g, bots: [`x:m=${best},n=${c.nodes},eps=${eps},as=E`] }, [p], n)), (_t, rows) => { for (const r of rows) for (const d of r.d ?? []) sums.add(d) })
    const { model, info } = fitModel(sums, { nodes: c.nodes, ridgeCard: Number(c.a.ridge ?? 800), note: `generation ${g}: ${sums.n} explored buy decisions over the bot of ${best === 'none' ? 'the planner\'s scores' : 'generation ' + (g - 1)}` })
    save(dir, `model-${g}.json`, model)
    save(dir, `info-${g}.json`, info)
    // the new bot against the best so far: two of each in turn round the table
    const vs = new Tally(), hv = new Tally()
    const A = `x:m=${file},n=${c.nodes},as=NEW`, B = `x:m=${best},n=${c.nodes},as=OLD`
    await play(c, `fit gen ${g}: new v old`, [4, 5].flatMap(p => chunks({ set: 'wol', seed: c.seed + 100 * g + 1, bots: [A, B] }, [p], games(c, E))), (_t, rows) => {
      for (const r of rows) { const news = r.s.filter(s => s.b === 'NEW'); if (!news.length || news.length === r.s.length) continue; vs.add(r.n, news.reduce((n, s) => n + s.w, 0) / news.length) }
    })
    await play(c, `fit gen ${g}: new v hard-v0`, versus(A, 'hard-v0', [[4, games(c, E / 2)], [5, games(c, E / 2)]], c.seed + 100 * g + 2), (_t, rows) => { for (const r of rows) { const w = focalShare(r, 'NEW'); if (w !== null) hv.add(r.n, w) } })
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
  const tasks = mix(c, G).flatMap(([p, n]) => chunks({ set: 'wol', seed: c.seed + 500, bots: bots ?? [X(c)], detail: 2, ...(patch ? { patch } : {}) }, [p], n))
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
  await play(c, 'oracle v expert', [3, 4].flatMap(p => chunks({ set: 'wol', seed: c.seed + 6000, bots: [`oracle:k=${c.a.k ?? 4},top=3,rounds=2${model}`, ...Array(p - 1).fill(X(c))] }, [p], games(c, G), 2)), (_t, rows) => { for (const r of rows) { const s = r.s.find(x => x.b.startsWith('oracle')); if (s) t.add(r.n, s.w) } })
  const l = t.lift()
  const md = ['# The search oracle against the expert', '', 'The oracle is the expert, except that at each buy it plays its best three options out for two rounds on reshuffled hidden cards and takes the one whose futures look best. It is hundreds of times too slow for a phone; it is here as a ceiling. A lift near 1.00 means looking ahead finds little the expert\'s table does not already know; well above 1.00 is strength still on the table.', '',
    table(['', 'lift (95%)', '2p', '3p', '4p', '5p', 'games', 'minutes'], [['oracle alone v the expert', liftLine(l), ...liftCells(l), l.games, f1((Date.now() - t0) / 60000)]]), '',
    'With this few games the interval is wide: read it as a rough ceiling only.'].join('\n')
  return finish(dir, md, { lift: l })
}

// ── overnight ────────────────────────────────────────────────────────────────────────────────────────────────────

const STAGES: Record<string, (c: Ctx) => Promise<string>> = { play: stagePlay, league: stageLeague, exploit: stageExploit, fit: stageFit, score: stageScore, ablate: stageAblate, trials: stageTrials, pairs: stagePairs, patches: stagePatches, oracle: stageOracle }

async function overnight(c: Ctx): Promise<void> {
  mkdirSync(c.out, { recursive: true })
  const order = (c.a.stages ?? 'fit,league,exploit,score,ablate,trials,pairs,patches,oracle').split(',')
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
