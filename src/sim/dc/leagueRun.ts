// The lab's `lineages` stage: a league of lineages, exploiters and cross-play (rules in league.ts, plans in plans.ts).
// npm run sim:lab -- lineages --out sim-out/league [--from shipped|<file>] [--lineages open,madness,dredge,red,white,blue]
//   [--explore 2400] [--explore-nodes <nodes>] [--eps 0.25] [--apx 1] [--pcx 0.3] [--pcb 1.5] [--b0 1] [--hold 3] [--bdecay 0.7]
//   [--gate-every 2] [--batch 50] [--mu1 1.05] [--max-keys 1600] [--hof-deals 150] [--yard 300] [--exploit-every 2]
//   [--cross-every 3] [--cross 100] [--reseed 1] [--decay 0.5] [--ridge 800] [--ridge-pair 100] [--rounds N] [--human 1]
// A round: explore at shared tables (each lineage's explorer, with plan commitments and the pool), fit and gate the due
// lineages (a sequential test), train or check an exploiter, and every few rounds cross-play for ratings. Every step
// writes its file, so the same command picks a stopped run up again; <out>/STOP stops it between steps. Nothing here
// writes to src/: a champion reaches the app only by hand, with the user's approval (#362).
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { clampAnswers } from '../../utils/dc/bots/answers'
import type { ExpertModel } from '../../utils/dc/bots/expert'
import { expertModel } from '../../utils/dc/bots/tuned'
import { AnswerGrad, stepAnswers } from './answerSearch'
import { hofOk, lite, type LiftLite } from './climb'
import { FitSums, fitModel } from './fit'
import {
  bradleyTerry, explorerLabel, exploreTables, exploiterNext, gateDue, leagueHtml, leagueMd, likeness, lineageAfterCross, pairWins, seatLabel, sprt, SPRT,
  type ExploiterState, type GateRec, type LineageState, type RoundRecord,
} from './league'
import { biasModel, lineageBias, PLANS } from './plans'
import { chunks, runPool, type Row, type Task } from './pool'
import { COUNT_WEIGHT, Tally } from './stats'

export interface LeagueCtx {
  out: string
  workers: number
  seed: number
  scale: number
  nodes: number
  counts: number[]
  status?: (s: Record<string, unknown>) => void
  a: Record<string, string>
}

const games = (c: LeagueCtx, n: number) => Math.max(20, Math.round(n * c.scale / 20) * 20)
const mixOf = (c: LeagueCtx, n: number): [number, number][] => c.counts.map(p => [p, games(c, n * (COUNT_WEIGHT[p] ?? 0.1) / 0.4)])
const save = (dir: string, name: string, x: unknown) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, name), typeof x === 'string' ? x : JSON.stringify(x, null, 1)) }
const readJson = <T,>(f: string): T | undefined => { try { return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : undefined } catch { return undefined } }
const pad = (n: number, w = 4) => String(n).padStart(w, '0')
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '–')
type Key = [number, number, number]
const lifted = (xs: Key[]) => { const t = new Tally(); for (const [n, , w] of xs) t.add(n, w); return lite(t.lift()) }

/** Play tasks; throws when under 90% of the games came back (a stop or a crash), so a step never saves half a result. */
async function play(c: LeagueCtx, what: string, tasks: Task[], onRows: (t: Task, rows: Row[]) => void): Promise<void> {
  const t0 = Date.now()
  let last = 0, got = 0
  const want = tasks.reduce((s, t) => s + (t.to - t.from), 0)
  try {
    await runPool(tasks, {
      workers: c.workers,
      onRows: (t, rows) => { got += rows.length; onRows(t, rows) },
      onProgress: (done, total) => {
        if (Date.now() - last < 5000 && done < total) return
        last = Date.now()
        const secs = (Date.now() - t0) / 1000
        c.status?.({ what, done, total, gamesPerSec: +(done / Math.max(1, secs)).toFixed(2), etaMin: +((total - done) / Math.max(0.01, done / Math.max(1, secs)) / 60).toFixed(1) })
      },
    })
  } catch (e) {
    appendFileSync(join(c.out, 'errors.log'), `${new Date().toISOString()} ${what}: ${e instanceof Error ? e.message : String(e)}\n`)
  }
  if (got < want * 0.9) throw new Error(`${what}: only ${got} of ${want} games came back`)
}

/** A against B at 4 and 5 players, each deal played both ways round: A's mean share a deal */
async function mirrored(c: LeagueCtx, what: string, A: string, B: string, la: string, deals: number, seed: number, from = 0): Promise<Key[]> {
  const half: Record<string, [number?, number?]> = {}
  const tasks = [4, 5].flatMap(p => [[A, B], [B, A]].flatMap(bots => chunks({ set: 'wol', seed, bots }, [p], deals, 10, from)))
  tasks.sort((x, y) => y.players - x.players)
  await play(c, what, tasks, (t, rows) => {
    const order = t.bots[0] === A ? 0 : 1
    for (const r of rows) {
      const mine = r.s.filter(s => s.b === la)
      if (!mine.length || mine.length === r.s.length) continue
      ;(half[`${r.n}:${r.g}`] ??= [])[order] = mine.reduce((n, s) => n + s.w, 0) / mine.length
    }
  })
  return Object.entries(half).filter(([, v]) => v[0] !== undefined && v[1] !== undefined).map(([k, v]) => [Number(k.split(':')[0]), Number(k.split(':')[1]), (v[0]! + v[1]!) / 2] as Key)
}

/** one seat of `focal` at a table of `field`, 4 and 5 players: its lift */
async function alone(c: LeagueCtx, what: string, focal: string, label: string, field: string, deals: number, seed: number): Promise<LiftLite> {
  const t = new Tally()
  let me = 0, them = 0, n = 0, m = 0
  const tasks = [5, 4].flatMap(p => chunks({ set: 'wol', seed, bots: [focal, ...Array(p - 1).fill(field)] }, [p], deals, 10))
  await play(c, what, tasks, (_t, rows) => {
    for (const r of rows) {
      const s = r.s.find(x => x.b === label)
      if (!s) continue
      t.add(r.n, s.w); me += s.vp; n += 1
      for (const o of r.s) if (o !== s) { them += o.vp; m += 1 }
    }
  })
  return { ...lite(t.lift()), vp: { me: +(me / Math.max(1, n)).toFixed(2), field: +(them / Math.max(1, m)).toFixed(2) } }
}

interface LeagueState {
  round: number
  startedAt: string
  codeHash: string
  leader: string
  lineages: LineageState[]
  exploiters: ExploiterState[]
  /** the leader's champion file the last exploiter was made against */
  lastTarget?: string
  /** reserve plans for reseeding, in order */
  reserve: string[]
}

export async function stageLineages(c: LeagueCtx): Promise<string> {
  const dir = c.out
  const p = (...xs: string[]) => join(dir, ...xs)
  mkdirSync(dir, { recursive: true })
  if (existsSync(p('STOP'))) unlinkSync(p('STOP'))
  const stopped = () => existsSync(p('STOP'))
  const log = (s: string) => { appendFileSync(p('league.log'), `${new Date().toISOString()} ${s}\n`); console.log(s) }
  const A = c.a, num = (k: string, d: number) => Number(A[k] ?? d)
  const S = c.seed, N = c.nodes, EN = num('explore-nodes', N)
  const EXP = num('explore', 2400), eps = A.eps ?? '0.25', apx = num('apx', 1), pcx = num('pcx', 0.3), pcb = num('pcb', 1.5)
  const biasO = { b0: num('b0', 1), hold: num('hold', 3), decay: num('bdecay', 0.7), floor: 0.05 }
  const GE = num('gate-every', 2), BATCH = games(c, num('batch', 50)), HD = games(c, num('hof-deals', 150)), YARD = games(c, num('yard', 300))
  const XE = num('exploit-every', 2), CE = num('cross-every', 3), CD = games(c, num('cross', 100)), reseed = num('reseed', 1) > 0
  const decay = num('decay', 0.5), ridge = num('ridge', 800), ridgePair = num('ridge-pair', 100), most = num('rounds', Infinity)
  const sp = { ...SPRT, mu1: num('mu1', 1.05), minKeys: Math.max(40, Math.round(SPRT.minKeys * Math.min(1, c.scale * 4))), maxKeys: 2 * games(c, num('max-keys', 1600) / 2) }
  const spec = (file: string, as: string, extra = '', nodes = N) => `x:m=${file},n=${nodes}${extra},as=${as}`
  const biasOf = (l: LineageState) => (l.plan === 'open' ? 0 : lineageBias(l.gates, biasO))
  const lean = (l: LineageState) => { const b = biasOf(l); return b ? `,pl=${l.plan},pb=${b}` : '' }
  const champOf = (l: LineageState) => l.champs.find(x => x.id === l.champion)!
  const codeHash = createHash('sha1').update(readFileSync(process.argv[1])).digest('hex').slice(0, 12)

  // the lineages: each starts from --from with its plan's answers
  let state = readJson<LeagueState>(p('state.json'))
  if (state && state.codeHash !== codeHash) log(`warning: the bundle changed since this run began (${state.codeHash} → ${codeHash})`)
  if (!state) {
    const from = A.from ?? 'shipped'
    const loaded: ExpertModel = from === 'shipped' ? { ...expertModel('wol')! } : JSON.parse(readFileSync(resolve(from), 'utf8')) as ExpertModel
    // --human 1 (the default): decision 463's deeper play on from the start, and Attacks aimed at the leader to begin with
    const base: ExpertModel = A.human === '0' ? loaded : { ...loaded, human: loaded.human ?? { turnBuy: 1, odds: 3, look: 1 }, answers: { aimLead: 1, ...(loaded.answers ?? {}) } }
    const ids = (A.lineages ?? 'open,madness,dredge,red,white,blue').split(',').filter(x => PLANS[x])
    const lineages = ids.map(id => newLineage(id, id, base, from, 1))
    state = { round: 1, startedAt: new Date().toISOString(), codeHash, leader: lineages[0].id, lineages, exploiters: [], reserve: ['violet', 'black', 'yellow', 'attack', 'vp'].filter(x => !ids.includes(x)) }
    save(dir, 'config.json', A)
  }
  function newLineage(id: string, plan: string, base: ExpertModel, from: string, round: number): LineageState {
    const ld = p('lineages', id, 'champions')
    mkdirSync(ld, { recursive: true })
    const file = join(ld, 'c000.json')
    if (!existsSync(file)) save(ld, 'c000.json', { ...base, nodes: N, answers: clampAnswers({ ...(base.answers ?? {}), ...(PLANS[plan].answers ?? {}) }), note: `${id} c000: from ${from}` })
    return { id, plan, born: round, champion: 'c000', champs: [{ id: 'c000', file, round: round - 1 }], tenureFrom: round, gates: 0, below: 0 }
  }
  state.codeHash = codeHash
  const saveState = () => save(dir, 'state.json', state)
  saveState()

  const status: Record<string, unknown> = { pid: process.pid, startedAt: state.startedAt }
  const writeStatus = () => { try { writeFileSync(p('status.json'), JSON.stringify({ ...status, updatedAt: new Date().toISOString() }, null, 1)) } catch { /* being read */ } }
  c.status = now => { status.now = now; writeStatus() }
  const roundsDone: RoundRecord[] = existsSync(p('progress.jsonl')) ? readFileSync(p('progress.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as RoundRecord) : []
  const alikeNow = () => {
    const live = state!.lineages.filter(l => !l.dormant)
    const vals = new Map(live.map(l => [l.id, readJson<ExpertModel>(champOf(l).file)?.values ?? {}]))
    const out: [string, string, number][] = []
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) out.push([live[i].id, live[j].id, likeness(vals.get(live[i].id)!, vals.get(live[j].id)!)])
    return out
  }
  // each live lineage's champion pair weights, and how much data stands behind them (from its latest fit)
  const synergyNow = () => {
    const out: Record<string, { pairs: Record<string, number>; support: Record<string, number> }> = {}
    for (const l of state!.lineages) {
      if (l.dormant) continue
      const pairs = readJson<ExpertModel>(champOf(l).file)?.pairs
      if (!pairs) continue
      let support: Record<string, number> = {}
      for (let k = roundsDone.length + 1; k >= 1; k--) { const f = readJson<{ support?: Record<string, number> }>(p('rounds', `r${pad(k)}`, 'fit', `${l.id}.fit.json`)); if (f?.support) { support = f.support; break } }
      out[l.id] = { pairs, support }
    }
    return out
  }
  const render = () => {
    save(dir, 'progress.md', leagueMd(roundsDone, state!.lineages, state!.exploiters, alikeNow(), synergyNow()))
    save(dir, 'progress.html', leagueHtml(roundsDone, state!.lineages, state!.exploiters))
    // the leader as it plays now, bias baked in, for endless --model
    for (const l of state!.lineages) {
      const m = readJson<ExpertModel>(champOf(l).file)
      if (m) save(p('release'), `${l.id}.json`, biasOf(l) ? biasModel(m, PLANS[l.plan], biasOf(l)) : m)
    }
    const lead = state!.lineages.find(l => l.id === state!.leader)
    if (lead) save(dir, 'best.json', { lineage: lead.id, champion: lead.champion, file: champOf(lead).file, release: p('release', `${lead.id}.json`), bias: biasOf(lead) })
  }
  render()

  // the yardstick: alone against the shipped Expert on fixed deals, cached across runs by what plays
  const yardOf = async (file: string, extra: string, what: string): Promise<LiftLite> => {
    const key = createHash('sha1').update(readFileSync(file)).update(extra).update(codeHash).update(String(YARD)).digest('hex').slice(0, 16)
    const cf = resolve('sim-out', 'yard-cache', `${key}.json`)
    const hit = readJson<LiftLite>(cf)
    if (hit?.vp) return hit
    const l = await alone(c, `yardstick ${what}`, spec(file, 'CH', extra), 'CH', spec('shipped', 'XS'), YARD, 9100)
    save(resolve('sim-out', 'yard-cache'), `${key}.json`, l)
    return l
  }
  // every champion's yardstick, past ones included, carries its average score (filled in once for runs from before scores)
  for (const l of state.lineages) {
    for (const ch of l.champs) {
      if (ch.yard?.vp || (l.dormant && ch.yard) || !existsSync(ch.file)) continue
      ch.yard = await yardOf(ch.file, lean(l), `${l.id} ${ch.id}`); saveState()
      log(`${l.id} ${ch.id} on the yardstick: ${f2(ch.yard.headline)} v the shipped Expert, average score ${ch.yard.vp?.me} (theirs ${ch.yard.vp?.field})`)
      if (stopped()) break
    }
    if (stopped()) break
  }
  render()

  let ran = 0
  while (!stopped() && ran < most) {
    const r = state.round, rd = p('rounds', `r${pad(r)}`)
    const t0 = Date.now()
    const live = state.lineages.filter(l => !l.dormant)
    Object.assign(status, { round: r, leader: state.leader }); writeStatus()
    log(`round ${r}: ${live.map(l => `${l.id} ${l.champion}`).join(', ')}; leader ${state.leader}`)
    const rec: RoundRecord = readJson<RoundRecord>(join(rd, 'partial.json')) ?? { round: r, at: '', minutes: 0, explore: { games: 0, seats: {}, decisions: {} }, gates: {}, leader: state.leader }
    const savePartial = () => save(rd, 'partial.json', rec)

    // ── explore: shared tables, each explorer seat feeding its own lineage ──
    const ed = join(rd, 'explore')
    if (!existsSync(join(ed, 'done.json'))) {
      status.step = 'explore'
      const byLabel = new Map(live.map(l => [explorerLabel(l.id), l.id]))
      const explorers = live.map(l => spec(champOf(l).file, explorerLabel(l.id), `${lean(l)},eps=${eps},apx=${apx},pcx=${pcx},pcb=${pcb}`, EN))
      const pool: { spec: string; w: number }[] = [{ spec: spec('shipped', 'P-Expert', '', EN), w: 1 }, { spec: 'hard-v0:as=P-hard', w: 0.5 }, { spec: 'thin:as=P-thin', w: 0.5 }]
      for (const l of live) for (const ch of l.champs.filter(x => x.id !== l.champion).slice(-2)) pool.push({ spec: spec(ch.file, `P-${l.id}-${ch.id}`, '', EN), w: 0.5 })
      for (const x of state.exploiters) if (x.status === 'active' || x.status === 'retired') pool.push({ spec: spec(x.file, `P-${x.id}`, '', EN), w: x.status === 'active' ? 2 : 0.25 })
      const sums = new Map(live.map(l => [l.id, new FitSums()])), grads = new Map(live.map(l => [l.id, new AnswerGrad()]))
      const plans: Record<string, Tally> = {}
      const tasks: Task[] = []
      for (const [n, k] of mixOf(c, EXP)) {
        const tables = exploreTables(S + n, r, Math.ceil(k / 20), explorers, pool)
        tables.forEach((bots, i) => tasks.push({ set: 'wol', seed: S + 1000 * r, players: n, from: i * 20, to: Math.min(k, i * 20 + 20), bots }))
      }
      tasks.sort((a, b) => a.from - b.from || b.players - a.players)
      let gamesN = 0
      const vps: Record<string, [number, number]> = {}
      const vpAdd = (k: string, v: number) => { const q = (vps[k] ??= [0, 0]); q[0] += v; q[1] += 1 }
      await play(c, `round ${r}: exploring`, tasks, (_t, rows) => {
        for (const row of rows) {
          gamesN += 1
          for (const d of row.d ?? []) { const id = byLabel.get(seatLabel(row, d.pid) ?? ''); if (id) { sums.get(id)!.add(d); rec.explore.decisions[id] = (rec.explore.decisions[id] ?? 0) + 1 } }
          for (const s of row.s) {
            if (s.b === 'P-Expert') vpAdd('Expert', s.vp)
            const id = byLabel.get(s.b)
            if (!id) continue
            vpAdd(id, s.vp)
            rec.explore.seats[id] = (rec.explore.seats[id] ?? 0) + 1
            if (s.ap) grads.get(id)!.add(row.n, s.w, s.ap)
            if (s.pc) (plans[s.pc] ??= new Tally()).add(row.n, s.w)
          }
        }
      })
      mkdirSync(ed, { recursive: true })
      for (const l of live) {
        writeFileSync(join(ed, `${l.id}.sums.bin`), sums.get(l.id)!.toBuffer())
        save(ed, `${l.id}.sums.json`, { count: sums.get(l.id)!.count, n: sums.get(l.id)!.n })
        save(ed, `${l.id}.grad.json`, grads.get(l.id)!)
      }
      rec.explore.games = gamesN
      rec.explore.vp = Object.fromEntries(Object.entries(vps).map(([k, [a, b]]) => [k, +(a / b).toFixed(2)]))
      rec.plans = Object.fromEntries(Object.entries(plans).map(([k, t]) => [k, lite(t.lift())]))
      save(ed, 'done.json', { at: new Date().toISOString() }); savePartial()
      log(`round ${r}: explored ${gamesN} games; decisions ${Object.entries(rec.explore.decisions).map(([k, v]) => `${k} ${v}`).join(', ')}`)
      if (stopped()) break
    }

    // ── fit and gate the due lineages ──
    for (const [idx, l] of state.lineages.entries()) {
      if (l.dormant || !gateDue(idx, r, GE) || rec.gates[l.id] || stopped()) continue
      const ch = champOf(l)
      const fd = join(rd, 'fit')
      const cand = join(fd, `${l.id}.cand.json`)
      if (!existsSync(cand)) {
        status.step = `fit ${l.id}`
        const total = new FitSums(), grad = new AnswerGrad()
        const carry = p('lineages', l.id, 'carry', `${ch.id}.bin`)
        if (existsSync(carry)) { try { total.merge(FitSums.fromBuffer(readFileSync(carry), readJson(p('lineages', l.id, 'carry', `${ch.id}.json`)) ?? {})) } catch (e) { log(`${l.id}: carry dropped (${e instanceof Error ? e.message : e})`) } }
        for (let k = l.tenureFrom; k <= r; k++) {
          const kd = p('rounds', `r${pad(k)}`, 'explore')
          if (!existsSync(join(kd, `${l.id}.sums.bin`))) continue
          try { total.merge(FitSums.fromBuffer(readFileSync(join(kd, `${l.id}.sums.bin`)), readJson<{ count: Record<string, number[]> }>(join(kd, `${l.id}.sums.json`))?.count ?? {})) } catch (e) { log(`${l.id}: round ${k} sums dropped (${e instanceof Error ? e.message : e})`) }
          const g = readJson(join(kd, `${l.id}.grad.json`)); if (g) grad.merge(AnswerGrad.fromJSON(g as Parameters<typeof AnswerGrad.fromJSON>[0]))
        }
        const prior = readJson<ExpertModel>(ch.file)!
        const { model, info } = fitModel(total, { nodes: N, ridgeCard: ridge, ridgeCurve: ridge, ridgeSlope: ridge, ridgeOther: ridge, ridgePair, prior, note: `${l.id} round ${r}: ${Math.round(total.n)} buy decisions over ${ch.id}` })
        const { next, moved } = stepAnswers(clampAnswers(prior.answers), grad.result())
        model.answers = next
        save(fd, `${l.id}.fit.json`, { decisions: info.decisions, moved, pairs: model.pairs, support: info.support })
        save(fd, `${l.id}.cand.json`, model)
      }
      // the gate: candidate against champion, both with the lineage's lean, in batches until the test is sure
      const gf = join(rd, 'gate', `${l.id}.json`)
      const gs = readJson<{ keys: Key[]; verdict?: 'pass' | 'fail'; llr?: number }>(gf) ?? { keys: [] }
      const NEW = spec(cand, 'NEW', lean(l)), OLD = spec(ch.file, 'OLD', lean(l))
      while (!gs.verdict && !stopped()) {
        status.step = `gate ${l.id}`
        const from = gs.keys.length / 2
        gs.keys.push(...await mirrored(c, `round ${r}: ${l.id} candidate v ${ch.id}`, NEW, OLD, 'NEW', BATCH, S + 1000 * r + 1 + idx * 7, from))
        const lt = lifted(gs.keys), t = sprt(lt, gs.keys.length, sp)
        gs.llr = t.llr
        if (t.verdict !== 'more') gs.verdict = t.verdict
        save(join(rd, 'gate'), `${l.id}.json`, gs)
      }
      if (!gs.verdict) break
      const gl = lifted(gs.keys)
      const g: GateRec = { verdict: gs.verdict === 'pass' ? 'promoted' : 'rejected:gate', headline: gl.headline, se: gl.se, keys: gs.keys.length, llr: gs.llr ?? 0, bias: biasOf(l), moved: readJson<{ moved: Record<string, [number, number]> }>(join(fd, `${l.id}.fit.json`))?.moved ?? {} }
      if (gs.verdict === 'pass') {
        // the hall of fame: not clearly worse than the champion before
        const before = l.champs.filter(x => x.id !== l.champion).slice(-1)[0]
        if (before) {
          const hf = join(rd, 'hof', `${l.id}.json`)
          let h = readJson<LiftLite>(hf)
          if (!h) { h = lifted(await mirrored(c, `round ${r}: ${l.id} candidate v ${before.id}`, NEW, spec(before.file, 'OLD', lean(l)), 'NEW', HD, S + 1000 * r + 2)); save(join(rd, 'hof'), `${l.id}.json`, h) }
          g.hof = h
          if (!hofOk(h)) g.verdict = 'rejected:hof'
        }
        // the leader must not get easier to exploit
        const active = state.exploiters.filter(x => x.status === 'active')
        if (g.verdict === 'promoted' && l.id === state.leader && active.length) {
          const xf = join(rd, 'xcheck', `${l.id}.json`)
          let xs = readJson<{ id: string; diff: number; se: number }[]>(xf)
          if (!xs) {
            xs = []
            for (const x of active) {
              const a = await alone(c, `round ${r}: ${x.id} v the candidate`, spec(x.file, 'XP'), 'XP', NEW, HD, S + 1000 * r + 3)
              const b = await alone(c, `round ${r}: ${x.id} v the champion`, spec(x.file, 'XP'), 'XP', OLD, HD, S + 1000 * r + 3)
              xs.push({ id: x.id, diff: +(a.headline - b.headline).toFixed(4), se: +Math.sqrt(a.se ** 2 + b.se ** 2).toFixed(4) })
            }
            save(join(rd, 'xcheck'), `${l.id}.json`, xs)
          }
          g.exploit = xs
          if (xs.some(x => x.diff > 0.05 && x.diff / Math.max(1e-6, x.se) >= 2)) g.verdict = 'rejected:exploit'
        }
      }
      if (g.verdict === 'promoted') {
        let entry = l.champs.find(x => x.round === r)
        if (!entry) {
          const id = `c${pad(l.champs.length, 3)}`
          const file = p('lineages', l.id, 'champions', `${id}.json`)
          copyFileSync(cand, file)
          entry = { id, file, round: r }
          // what the new champion carries: the old carry and this tenure's decisions, at the decayed weight
          const carry = new FitSums()
          const oc = p('lineages', l.id, 'carry', `${ch.id}.bin`)
          if (existsSync(oc)) { try { carry.merge(FitSums.fromBuffer(readFileSync(oc), readJson(p('lineages', l.id, 'carry', `${ch.id}.json`)) ?? {})) } catch { /* dropped */ } }
          for (let k = l.tenureFrom; k <= r; k++) { const kd = p('rounds', `r${pad(k)}`, 'explore'); try { carry.merge(FitSums.fromBuffer(readFileSync(join(kd, `${l.id}.sums.bin`)), readJson<{ count: Record<string, number[]> }>(join(kd, `${l.id}.sums.json`))?.count ?? {})) } catch { /* none that round */ } }
          const kept = carry.scale(decay)
          mkdirSync(p('lineages', l.id, 'carry'), { recursive: true })
          writeFileSync(p('lineages', l.id, 'carry', `${id}.bin`), kept.toBuffer()); save(p('lineages', l.id, 'carry'), `${id}.json`, kept.count)
          l.champs.push(entry)
          l.champion = id; l.tenureFrom = r + 1
        }
        g.newChampion = entry.id
        l.gates += 1
        saveState()
        entry.yard ??= await yardOf(entry.file, lean(l), `${l.id} ${entry.id}`)
        g.yard = entry.yard
      } else l.gates += 1
      rec.gates[l.id] = g; savePartial(); saveState()
      log(`round ${r}: ${l.id} ${g.verdict}${g.newChampion ? ` → ${g.newChampion}` : ''}, candidate v ${ch.id} ${f2(g.headline)} ± ${f2(1.96 * g.se)} over ${g.keys} deals${g.yard ? `; v Expert ${f2(g.yard.headline)}` : ''}${Object.keys(g.moved ?? {}).length ? `; answers ${Object.entries(g.moved!).map(([k, [a, b]]) => `${k} ${a}→${b}`).join(', ')}` : ''}`)
    }
    if (stopped()) break

    // ── exploiters: one in training at a time, made against the leader ──
    const lead = state.lineages.find(l => l.id === state!.leader)!
    const leadSpec = (as: string) => spec(champOf(lead).file, as, lean(lead))
    const xd = join(rd, 'exploiter')
    if (XE > 0 && r % XE === 0 && !existsSync(join(xd, 'done.json'))) {
      status.step = 'exploiter'
      let x = state.exploiters.find(e => e.status === 'training')
      if (!x && state.exploiters.filter(e => e.status === 'active').length < 3 && state.lastTarget !== champOf(lead).file) {
        // the probe: the leader's own table pushed hard toward each plan, alone at the leader's table; the best is x000
        const probe = readJson<Record<string, LiftLite>>(join(xd, 'probe.json')) ?? {}
        const lm = readJson<ExpertModel>(champOf(lead).file)!
        for (const pl of Object.keys(PLANS).filter(q => q !== 'open')) {
          if (probe[pl] || stopped()) continue
          save(join(xd, 'probe'), `${pl}.json`, biasModel(lm, PLANS[pl], 2))
          probe[pl] = await alone(c, `round ${r}: probe ${pl}`, spec(join(xd, 'probe', `${pl}.json`), 'XP'), 'XP', leadSpec('L'), games(c, 60), S + 1000 * r + 5)
          save(xd, 'probe.json', probe)
        }
        if (stopped()) break
        const best = Object.entries(probe).sort((a, b) => b[1].headline - a[1].headline)[0]
        const id = `x${pad(state.exploiters.length, 2)}`
        const xdir = p('exploiters', id)
        mkdirSync(xdir, { recursive: true })
        copyFileSync(join(xd, 'probe', `${best[0]}.json`), join(xdir, 'x000.json'))
        x = { id, target: `${lead.id}/${lead.champion}`, plan: best[0], born: r, file: join(xdir, 'x000.json'), gens: 0, fails: 0, status: 'training', best: best[1] }
        state.exploiters.push(x); state.lastTarget = champOf(lead).file; saveState()
        log(`round ${r}: exploiter ${id} made against ${x.target}, plan ${best[0]} (alone ${f2(best[1].headline)})`)
      }
      if (x && x.status === 'training') {
        // one generation: its explorer alone at the leader's tables, a fit, then measured alone at the leader's table
        const sums = new FitSums(), grad = new AnswerGrad()
        const E = spec(x.file, 'XE', `,eps=0.35,apx=1`, EN)
        const tasks = [4, 5].flatMap(n => chunks({ set: 'wol', seed: S + 1000 * r + 6, bots: [E, ...Array(n - 1).fill(leadSpec('L'))] }, [n], games(c, 600), 20))
        await play(c, `round ${r}: ${x.id} exploring`, tasks, (_t, rows) => { for (const row of rows) { for (const d of row.d ?? []) if (seatLabel(row, d.pid) === 'XE') sums.add(d); for (const s of row.s) if (s.b === 'XE' && s.ap) grad.add(row.n, s.w, s.ap) } })
        const prior = readJson<ExpertModel>(x.file)!
        const { model } = fitModel(sums, { nodes: N, ridgeCard: ridge, ridgeCurve: ridge, ridgeSlope: ridge, ridgeOther: ridge, ridgePair, prior, note: `${x.id} gen ${x.gens + 1}` })
        model.answers = stepAnswers(clampAnswers(prior.answers), grad.result()).next
        const cf = join(p('exploiters', x.id), `x${pad(x.gens + 1, 3)}.json`)
        save(p('exploiters', x.id), `x${pad(x.gens + 1, 3)}.json`, model)
        const al = await alone(c, `round ${r}: ${x.id} candidate alone v the leader`, spec(cf, 'XP'), 'XP', leadSpec('L'), HD, S + 1000 * r + 7)
        const was = x.best?.headline ?? 0
        const nx = exploiterNext(x, al, r)
        Object.assign(x, nx, { gens: x.gens + 1, ...(al.headline > was ? { file: cf } : {}) })
        rec.exploiter = { id: x.id, verdict: x.status, alone: al }
        log(`round ${r}: exploiter ${x.id} gen ${x.gens}: alone v the leader ${f2(al.headline)} ± ${f2(1.96 * al.se)} → ${x.status}`)
      }
      save(xd, 'done.json', { at: new Date().toISOString() }); savePartial(); saveState()
      if (stopped()) break
    }

    // ── cross-play: the lineages and the shipped Expert at shared tables; ratings and the leader ──
    if ((r === 1 || r % CE === 0) && !rec.cross) {
      status.step = 'cross'
      const ents = state.lineages.filter(l => !l.dormant)
      const labels = [...ents.map(l => l.id), 'Expert']
      const bots = [...ents.map(l => spec(champOf(l).file, l.id, lean(l))), spec('shipped', 'Expert')]
      const rows: Row[] = []
      await play(c, `round ${r}: cross-play`, [5, 4].flatMap(n => chunks({ set: 'wol', seed: 9200 + r, bots }, [n], CD, 10)), (_t, rs) => rows.push(...rs.map(x => ({ ...x, d: undefined }))))
      const elo = bradleyTerry(pairWins(rows, labels), labels.length - 1)
      const field: Record<string, LiftLite> = {}
      for (const lb of labels) { const t = new Tally(); for (const row of rows) for (const s of row.s) if (s.b === lb) t.add(row.n, s.w); field[lb] = lite(t.lift()) }
      const eloOf = Object.fromEntries(labels.map((lb, i) => [lb, elo[i]]))
      const leader = ents.reduce((a, b) => (eloOf[b.id] > eloOf[a.id] ? b : a)).id
      rec.cross = { elo: eloOf, field, leader, games: rows.length }
      // dormancy: far below with no bias left, or a near copy of a stronger lineage
      const alike = alikeNow()
      for (const l of ents) {
        const nl = lineageAfterCross(l, eloOf[l.id], eloOf[leader], biasOf(l), r)
        Object.assign(l, nl)
        if (!l.dormant && l.id !== leader && biasOf(l) === 0 && alike.some(([a, b, k]) => k > 0.98 && (a === l.id || b === l.id) && biasOf(state!.lineages.find(q => q.id === (a === l.id ? b : a))!) === 0 && eloOf[a === l.id ? b : a] > eloOf[l.id])) l.dormant = r
        if (l.dormant === r) {
          log(`round ${r}: ${l.id} goes dormant (Elo ${Math.round(eloOf[l.id])}, leader ${Math.round(eloOf[leader])})`)
          const next = state.reserve.shift()
          if (reseed && next) {
            const lm = readJson<ExpertModel>(champOf(state.lineages.find(q => q.id === leader)!).file)!
            // a reserve entry is a plan, or `id:plan` to run a plan again under a new id (a refill after the first nine)
            const [nid, nplan = nid] = next.split(':')
            state.lineages.push(newLineage(nid, nplan, lm, `${leader}/${state.lineages.find(q => q.id === leader)!.champion}`, r + 1))
            log(`round ${r}: new lineage ${nid} from the leader`)
          }
        }
      }
      state.leader = leader
      // exploiters that no longer beat the leader retire
      for (const x of state.exploiters.filter(e => e.status === 'active')) {
        const al = await alone(c, `round ${r}: ${x.id} check v the leader`, spec(x.file, 'XP'), 'XP', spec(champOf(state.lineages.find(q => q.id === leader)!).file, 'L', lean(state.lineages.find(q => q.id === leader)!)), HD, S + 1000 * r + 8)
        Object.assign(x, exploiterNext(x, al, r))
      }
      savePartial(); saveState()
      log(`round ${r}: cross-play over ${rows.length} games: ${labels.map(lb => `${lb} ${Math.round(eloOf[lb])}`).join(', ')}; leader ${leader}`)
    }

    rec.leader = state.leader
    rec.at = new Date().toISOString()
    rec.minutes += (Date.now() - t0) / 60000
    save(rd, 'verdict.json', rec)
    if (!roundsDone.some(x => x.round === r)) { roundsDone.push(rec); appendFileSync(p('progress.jsonl'), JSON.stringify(rec) + '\n') }
    render()
    state.round = r + 1; saveState(); ran += 1
  }
  status.step = stopped() ? 'stopped' : 'done'; writeStatus()
  render()
  return `${roundsDone.length} rounds; leader ${state.leader}. Chart: ${p('progress.html')}`
}

export async function stageLineagesReport(c: LeagueCtx): Promise<string> {
  const st = readJson<LeagueState>(join(c.out, 'state.json'))
  if (!st) return 'no league here'
  const rounds = existsSync(join(c.out, 'progress.jsonl')) ? readFileSync(join(c.out, 'progress.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as RoundRecord) : []
  const md = leagueMd(rounds, st.lineages, st.exploiters)
  save(c.out, 'progress.md', md); save(c.out, 'progress.html', leagueHtml(rounds, st.lineages, st.exploiters))
  return md
}

