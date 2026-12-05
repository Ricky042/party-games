// The lab's `rebalance` stage: the auto-balance tuner (docs/sim.md, "The rebalance tuner").
//   npm run sim:lab -- rebalance --out sim-out/tune/run1 --workers 16 [--smoke] [--rounds 12] [--hours 9] [--cards 5] [--per-card 4]
//     [--rules 0] [--accept 2] [--buffs 5] [--wv 0.4 --wd 0.2 --ws 0.2 --wl 0.2] [--early 4] [--seed 1] [--seedfile sim-out/tune/seed.json]
//     [--reworks src/sim/dc/rebalance/reworks.json] [--judges A,B]      (every size in config.ts's DEFAULTS is a flag too: --r1 100 …)
// A round races candidate changes against the composite on the same deals, judged by two bots (A: the Champion net, B: the Master's
// model with its card values moved for the patch), keeps what both agree on, and merges it. Every step writes its file, so the same
// command picks a stopped run up again; <out>/STOP stops it between steps. Nothing here writes to src/.
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { WL_MAIN_DECK, WL_VP } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { WL_RULES } from '../../../utils/dcLogic'
import { WL_LEVERS } from '../../../utils/dc/wolLevers'
import { chunks, runPool, type Task } from '../pool'
import { applyPatch, patchedCard, pristineCard, resetPatch, type Patch } from '../patch'
import { Tally } from '../stats'
import { driversOf } from './drivers'
import { acceptOn, ladderCandidates, newLadder, ruleCandidates, undoAccept, type Cand, type Ladder, type Rework } from './ladder'
import { buildLibrary } from './library'
import { isEmptyPatch, mergePatch, patchKeys, withoutKeys } from './merge'
import { cellOf, guards, mergeCells, normOf, summarize, type Cell, type Norm, type Summary } from './objective'
import { decide, mergeSet, pairedJ, raceCut } from './paired'
import { renderReport, renderRoundSummary, type Final } from './report'
import type { Seed } from './seed'
import { cardText } from './text'
import { DEFAULTS, nextStep, roundDir, shouldStop, SMOKE, type Change, type Config, type Judge, type RoundProg, type State } from './state'

export interface RebCtx {
  out: string
  workers: number
  seed: number
  scale: number
  status?: (s: Record<string, unknown>) => void
  a: Record<string, string>
}

const CHAMPION = 'src/data/ml/wolChampion.bin'
const MASTER = 'src/utils/dc/bots/tuned/wolMaster.json'
/** the two judges, every seat the same bot */
export const judgeBot = (j: Judge) => j === 'A'
  ? `net:${resolve(CHAMPION)},rules=punch+dodge+plague+hold,as=A`
  : `x:m=${resolve(MASTER)},n=12,rv=1,as=B`

const RULES0: Record<string, number> = Object.fromEntries(Object.entries({ ...WL_RULES, ...WL_LEVERS, vpCost: WL_VP.cost, vpCopies: WL_VP.copies }).filter(([, v]) => typeof v === 'number')) as Record<string, number>
const J = (x: Judge) => x
const readJson = <T,>(f: string): T | undefined => { try { return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : undefined } catch { return undefined } }
const writeJson = (f: string, x: unknown) => { mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, JSON.stringify(x, null, 1)) }
const num = (a: Record<string, string>, k: string, d: number) => (a[k] !== undefined ? Number(a[k]) : d)

/** The config from the flags (--per-card is perCard, and so on). */
export function configOf(a: Record<string, string>): Config {
  const c: Config = { ...DEFAULTS, ...(a.smoke ? SMOKE : {}) }
  const camel = (k: string) => k.replace(/-(\w)/g, (_m, x: string) => x.toUpperCase())
  for (const [k0, v] of Object.entries(a)) {
    const k = camel(k0)
    if (k === 'judges') c.judges = v.split(',').filter(x => x === 'A' || x === 'B') as Judge[]
    else if (k === 'buffs') c.buffs = v === 'false' ? 0 : v === 'true' ? 5 : Number(v)
    else if (k === 'seedfile' || k === 'reworks') (c as unknown as Record<string, unknown>)[k] = v
    else if (k in c && typeof (c as unknown as Record<string, unknown>)[k] === 'number') (c as unknown as Record<string, unknown>)[k] = Number(v)
  }
  return c
}

/** The patch a task carries: the game's own keys only, none when empty. */
const wire = (p: Patch): Patch | undefined => (isEmptyPatch(p) ? undefined : { ...(p.cards ? { cards: p.cards } : {}), ...(p.set ? { set: p.set } : {}), ...(p.rules ? { rules: p.rules } : {}) })

interface Arm { key: string; patch: Patch }
interface Seg { n: number; from: number; to: number }
interface Block { name: string; judge: Judge; seed: number; segs: Seg[] }

export async function stageRebalance(c: RebCtx): Promise<string> {
  const dir = c.out
  const p = (...xs: string[]) => join(dir, ...xs)
  mkdirSync(dir, { recursive: true })
  if (existsSync(p('STOP'))) unlinkSync(p('STOP'))
  const stopped = () => existsSync(p('STOP'))
  const log = (s: string) => { appendFileSync(p('tune.log'), `${new Date().toISOString()} ${s}\n`); console.log(s) }
  const codeHash = createHash('sha1').update(readFileSync(process.argv[1])).digest('hex').slice(0, 12)
  const lib = buildLibrary()
  const config = configOf(c.a)
  config.seed = num(c.a, 'seed', c.seed)

  // ── the saved state ──
  let st = readJson<State>(p('state.json'))
  if (st && st.codeHash !== codeHash) log(`warning: the bundle changed since this run began (${st.codeHash} → ${codeHash})`)
  if (!st) {
    st = { version: 1, round: 1, startedAt: new Date().toISOString(), codeHash, config, composite: {}, changes: [], norm: {}, orig: {}, ladders: {}, ruleTried: [], rejected: [], blacklist: [], accepts: 0, history: [], empty: 0, usedMs: 0 }
    writeJson(p('config.json'), config)
  } else st.config = { ...st.config, ...(c.a.rounds ? { rounds: config.rounds } : {}), ...(c.a.hours ? { hours: config.hours } : {}) }
  const S = st
  const save = () => { S.usedMs += Date.now() - lastSave; lastSave = Date.now(); writeJson(p('state.json'), S) }
  let lastSave = Date.now()
  const cfg = S.config
  const seedFile = readJson<Seed>(resolve(cfg.seedfile))
  if (!seedFile) log(`no seed file at ${cfg.seedfile}: starting without the saved-data seed`)
  const reworks = readJson<Rework[]>(resolve(cfg.reworks)) ?? []
  const weights = { v: cfg.wv, d: cfg.wd, s: cfg.ws, l: cfg.wl }
  const mainIds = new Set(WL_MAIN_DECK.map(x => x.id))
  const elapsedH = () => (S.usedMs + Date.now() - lastSave) / 3_600_000
  const seedOf = (round: number, judge: Judge) => cfg.seed + 7919 * round + (judge === 'B' ? 1 : 0)
  const costOf = (patch: Patch) => (id: string) => patch.cards?.[id]?.cost ?? pristineCard(id).cost

  // ── playing a block of games for some arms: cells on disk, resumable ──
  async function cells(rdir: string, arms: Arm[], block: Block, what: string): Promise<Record<string, Cell>> {
    const out: Record<string, Cell> = {}
    const tasks: Task[] = []
    const meta = new Map<Task, string>()
    const want = block.segs.reduce((s, g) => s + g.to - g.from, 0)
    const parts: Record<string, Cell[]> = {}
    for (const arm of arms) {
      const file = p(rdir, 'cells', `${arm.key}@${block.judge}@${block.name}.json`)
      const have = readJson<Cell>(file)
      if (have) { out[arm.key] = have; continue }
      parts[arm.key] = []
      for (const sg of block.segs) {
        for (const t of chunks({ set: 'wol', seed: block.seed, bots: [judgeBot(block.judge)], detail: 2, early: cfg.early, ...(wire(arm.patch) ? { patch: wire(arm.patch) } : {}) }, [sg.n], sg.to - sg.from, 20, sg.from)) { tasks.push(t); meta.set(t, arm.key) }
      }
    }
    if (tasks.length) {
      const t1 = Date.now()
      let last = 0
      const patchOf = new Map(arms.map(a => [a.key, a.patch]))
      try {
        await runPool(tasks, {
          workers: c.workers,
          stop: () => stopped() || (rdir !== 'final' && elapsedH() >= cfg.hours),
          onError: m => appendFileSync(p('errors.log'), `${new Date().toISOString()} ${what}: ${m}\n`),
          onRows: (t, rows) => { const k = meta.get(t)!; parts[k].push(cellOf(rows, costOf(patchOf.get(k)!), cfg.early)) },
          onProgress: (done, total) => {
            if (Date.now() - last < 5000 && done < total) return
            last = Date.now()
            const secs = (Date.now() - t1) / 1000
            const status = { step: what, round: S.round, done, total, gamesPerSec: +(done / Math.max(1, secs)).toFixed(2), etaMin: +((total - done) / Math.max(0.01, done / Math.max(1, secs)) / 60).toFixed(1), usedHours: +elapsedH().toFixed(2) }
            writeJson(p('status.json'), status); c.status?.(status)
          },
        })
      } catch (e) { appendFileSync(p('errors.log'), `${new Date().toISOString()} ${what}: ${e instanceof Error ? e.message : String(e)}\n`) }
      for (const [k, ps] of Object.entries(parts)) {
        const cell = mergeCells(ps)
        // written only when nearly all of its games came back: a cell cut short is played again on resume
        if (cell.deals.length >= 0.9 * want) { writeJson(p(rdir, 'cells', `${k}@${block.judge}@${block.name}.json`), cell); out[k] = cell }
      }
    }
    return out
  }
  const must = (m: Record<string, Cell>, key: string, what: string): Cell => { if (!m[key]) throw new Error(`${what}: ${key} did not come back`); return m[key] }
  /** a step is only finished when every arm it asked for has its cell; otherwise nothing of it is saved and a resume plays it again */
  const complete = (m: Record<string, Cell>, keys: readonly string[]) => !stopped() && keys.every(k => m[k])
  let halted = false
  const fourFive = (from: number, to: number): Seg[] => [{ n: 4, from, to }, { n: 5, from, to }]

  /** The composite with some candidates' patches laid on it. */
  const armOf = (cand: Cand & { key: string }): Arm => ({ key: cand.key, patch: mergePatch(S.composite, cand.patch) })
  type KCand = Cand & { key: string }
  const withKey = (cs: Cand[]): KCand[] => cs.map((x, i) => ({ ...x, key: `c${String(i).padStart(2, '0')}` }))

  /** The card as the composite has it. */
  const currentCard = (id: string): DcCard => { applyPatch(S.composite); const x = JSON.parse(JSON.stringify(patchedCard(id))) as DcCard; resetPatch(); return x }
  const compositeOf = (changes: Change[]): Patch => changes.reduce((acc, ch) => mergePatch(acc, ch.patch), {} as Patch)

  if (S.changes.length) writePatches()

  // ── the rounds ──
  let reason: string | null = null
  while (!(reason = shouldStop(S, elapsedH(), stopped(), false))) {
    const round = S.round
    const rdir = roundDir(round)
    const progFile = p(rdir, 'prog.json')
    const prog: RoundProg = readJson<RoundProg>(progFile) ?? {}
    const sA = seedOf(round, 'A'), sB = seedOf(round, 'B')
    const step = nextStep(prog, S)
    if (step === 'done') { S.round += 1; save(); continue }
    if (stopped() || elapsedH() >= cfg.hours) break
    log(`round ${round}: ${step}`)
    const base: Arm = { key: 'base', patch: S.composite }
    const normA = S.norm.A

    if (step === 'verify') {
      const { prev, changes } = S.pending!
      const m = await cells(rdir, [base, { key: 'prev', patch: prev }], { name: 'ver', judge: 'A', seed: sA, segs: fourFive(1000, 1000 + cfg.verify) }, 'verify the last merge')
      if (!complete(m, ['base', 'prev'])) { halted = true; break }
      const res = pairedJ(must(m, 'prev', 'verify').deals, must(m, 'base', 'verify').deals, normA!)
      let reverted: string | null = null
      if (changes.length > 1 && !(res.z <= -1)) {
        // the merged changes together aren't clearly better than the composite before: keep the best one alone
        const keep = changes[0]
        reverted = `${changes.length} merged, new vs old ΔJ ${res.mean.toFixed(4)} z ${res.z.toFixed(2)}: kept ${keep.label} alone`
        S.changes = S.changes.filter(x => !changes.some(y => y.id === x.id) || x.id === keep.id)
        for (const ch of changes) if (ch.id !== keep.id && ch.card && S.ladders[ch.card]) S.ladders[ch.card] = undoAccept(S.ladders[ch.card], ch.label)
        S.accepts -= changes.length - 1
      } else if (changes.length === 1 && res.mean > 0) {
        reverted = `${changes[0].label}: new vs old ΔJ ${res.mean.toFixed(4)} > 0, reverted and blacklisted`
        S.changes = S.changes.filter(x => x.id !== changes[0].id)
        S.blacklist.push(changes[0].id)
        if (changes[0].card && S.ladders[changes[0].card]) S.ladders[changes[0].card] = undoAccept(S.ladders[changes[0].card], changes[0].label)
        S.accepts -= 1
      }
      if (reverted) { S.composite = compositeOf(S.changes); S.ruleTried = []; log(`verify: ${reverted}`) }
      delete S.pending
      save()
      prog.verified = { reverted }
      writeJson(progFile, prog)
      continue
    }

    if (step === 'pre') {
      // 4p/5p is the baseline read; 3p and 2p are played only so every count has a norm (1.00 is today's game at each count)
      const lowSegs = (k: number): Seg[] => [{ n: 3, from: 2000, to: 2000 + k }, { n: 2, from: 2000, to: 2000 + k }]
      const m = await cells(rdir, [base], { name: 'pre', judge: 'A', seed: sA, segs: fourFive(2000, 2000 + cfg.pre) }, 'the baseline read (A)')
      const m0 = S.norm.A ? {} : await cells(rdir, [base], { name: 'pre-low', judge: 'A', seed: sA, segs: lowSegs(Math.max(20, Math.round(cfg.pre / 4))) }, 'the baseline read at 3p and 2p (A)')
      if (!complete(m, ['base']) || (!S.norm.A && !complete(m0, ['base']))) { halted = true; break }
      const cell = m.base
      let nb: { norm: Norm; sum: Summary } | null = null
      if (cfg.judges.includes('B') && !S.norm.B) {
        const nB = Math.max(10, Math.round(cfg.pre / 2))
        const mb = await cells(rdir, [base], { name: 'pre', judge: 'B', seed: sB, segs: fourFive(2000, 2000 + nB) }, 'the baseline read (B)')
        const mb0 = await cells(rdir, [base], { name: 'pre-low', judge: 'B', seed: sB, segs: lowSegs(Math.max(20, Math.round(nB / 4))) }, 'the baseline read at 3p and 2p (B)')
        if (!complete(mb, ['base']) || !complete(mb0, ['base'])) { halted = true; break }
        const norm = normOf([...mb.base.deals, ...mb0.base.deals], weights, mb.base.deals)
        nb = { norm, sum: summarize(mb.base, norm) }
      }
      if (!S.norm.A) { S.norm.A = normOf([...cell.deals, ...(m0.base?.deals ?? [])], weights, cell.deals); S.orig.A = summarize(cell, S.norm.A) }
      if (nb && !S.norm.B) { S.norm.B = nb.norm; S.orig.B = nb.sum }
      save()
      prog.pre = true
      writeJson(progFile, prog)
      continue
    }

    if (step === 'cands') {
      const pre = readJson<Cell>(p(rdir, 'cells', `base@A@pre.json`))!
      const d = driversOf(pre, seedFile ?? null, round, cfg.cards, cfg.buffs, mainIds)
      const cands: Cand[] = []
      const newLadders: Record<string, Ladder> = {}
      for (const [dir0, list] of [['nerf', d.nerf], ['buff', d.buff]] as const) {
        for (const drv of list) {
          const ladder = newLadders[drv.id] ?? S.ladders[drv.id] ?? newLadder(drv.id)
          const r = ladderCandidates(ladder, { current: currentCard(drv.id), printed: pristineCard(drv.id), dir: dir0, reworks, lib, accepts: S.accepts, per: cfg.perCard })
          newLadders[drv.id] = r.ladder
          cands.push(...r.cands.filter(x => !S.blacklist.includes(x.id)))
        }
      }
      const rules = ruleCandidates({ ...RULES0, ...(S.composite.rules as Record<string, number> | undefined) }, seedFile?.rules ?? [], new Set(S.ruleTried), cfg.rules)
      cands.push(...rules.filter(x => !S.blacklist.includes(x.id)))
      // the round's candidates are written first; the ladders and tried rules are saved after, so a crash between the two only
      // means those candidates may be offered again some round later
      prog.cands = withKey(cands)
      if (!cands.length) { prog.keep1 = []; prog.keep2 = []; prog.resA = {}; prog.resB = {}; prog.passA = [] }
      writeJson(p(rdir, 'cands.json'), { drivers: d, cands: prog.cands.map(x => ({ key: x.key, id: x.id, label: x.label, dir: x.dir })) })
      writeJson(progFile, prog)
      Object.assign(S.ladders, newLadders)
      S.ruleTried.push(...rules.map(x => x.label.slice(5)))
      save()
      continue
    }

    const cands = prog.cands as KCand[]
    const byKey = new Map(cands.map(x => [x.key, x]))
    const arms = (keys: string[]) => [base, ...keys.map(k => armOf(byKey.get(k)!))]
    const deltas = (m: Record<string, Cell>, keys: string[], norm: Norm) => keys.map(k => ({ key: k, res: pairedJ(must(m, 'base', 'race').deals, must(m, k, 'race').deals, norm) }))

    if (step === 'r1') {
      const m = await cells(rdir, arms(cands.map(x => x.key)), { name: 'r1', judge: 'A', seed: sA, segs: fourFive(0, cfg.r1) }, 'racing 1')
      if (!complete(m, ['base', ...cands.map(x => x.key)])) { halted = true; break }
      const keep = raceCut(deltas(m, cands.filter(x => m[x.key]).map(x => x.key), normA!), cfg.keep1, 1)
      prog.keep1 = keep.map(x => x.key)
      writeJson(p(rdir, 'r1.json'), keep.map(x => ({ key: x.key, label: byKey.get(x.key)!.label, mean: x.res.mean, z: x.res.z })))
      writeJson(progFile, prog)
      continue
    }
    if (step === 'r2') {
      const keys = prog.keep1!
      const m = await cells(rdir, arms(keys), { name: 'r2', judge: 'A', seed: sA, segs: fourFive(cfg.r1, cfg.r1 + cfg.r2) }, 'racing 2')
      const m1 = await cells(rdir, arms(keys), { name: 'r1', judge: 'A', seed: sA, segs: fourFive(0, cfg.r1) }, 'racing 2 (the first block)')
      if (!complete(m, ['base', ...keys]) || !complete(m1, ['base', ...keys])) { halted = true; break }
      const both = Object.fromEntries(['base', ...keys].filter(k => m[k] && m1[k]).map(k => [k, mergeCells([m1[k], m[k]])]))
      const keep = raceCut(deltas(both, keys.filter(k => both[k]), normA!), cfg.keep2, 1)
      prog.keep2 = keep.map(x => x.key)
      writeJson(p(rdir, 'r2.json'), keep.map(x => ({ key: x.key, label: byKey.get(x.key)!.label, mean: x.res.mean, z: x.res.z })))
      writeJson(progFile, prog)
      continue
    }
    if (step === 'r3') {
      const keys = prog.keep2!
      const first = cfg.r1 + cfg.r2
      const segs: Seg[] = [...fourFive(first, first + cfg.r3), { n: 3, from: 0, to: cfg.r3x }]
      const m = await cells(rdir, arms(keys), { name: 'r3', judge: 'A', seed: sA, segs }, 'racing 3 (fresh deals)')
      if (!complete(m, ['base', ...keys])) { halted = true; break }
      const cb = summarize(must(m, 'base', 'r3'), normA!)
      prog.resA = {}
      for (const k of keys) {
        if (!m[k]) continue
        // a buffed card is meant to be bought more: the dead-card guard is for the cards a change might kill
        const touched = byKey.get(k)!.card && byKey.get(k)!.dir === 'nerf' ? [byKey.get(k)!.card!] : []
        prog.resA[k] = { res: pairedJ(m.base.deals, m[k].deals, normA!), guards: guards(summarize(m[k], normA!), cb, S.orig.A!, touched) }
      }
      prog.passA = keys.filter(k => prog.resA![k] && decide(prog.resA![k].res, null, prog.resA![k].guards, []).accept)
      writeJson(progFile, prog)
      continue
    }
    if (step === 'b') {
      const keys = prog.passA!
      prog.resB = {}
      if (keys.length && cfg.judges.includes('B')) {
        const m = await cells(rdir, arms(keys), { name: 'b', judge: 'B', seed: sB, segs: fourFive(0, cfg.b) }, 'judge B on the finalists')
        if (!complete(m, ['base', ...keys])) { halted = true; break }
        const cb = summarize(must(m, 'base', 'b'), S.norm.B!)
        for (const k of keys) if (m[k]) prog.resB[k] = { res: pairedJ(m.base.deals, m[k].deals, S.norm.B!), guards: guards(summarize(m[k], S.norm.B!), cb, S.orig.B!, byKey.get(k)!.card && byKey.get(k)!.dir === 'nerf' ? [byKey.get(k)!.card!] : []) }
      } else for (const k of keys) prog.resB[k] = { res: null, guards: [] }
      writeJson(progFile, prog)
      continue
    }

    // accept and merge
    const okKeys = (prog.passA ?? []).filter(k => prog.resA![k] && prog.resB![k] && decide(prog.resA![k].res, prog.resB![k].res, prog.resA![k].guards, prog.resB![k].guards).accept)
    const take = mergeSet(okKeys.map(k => ({ k, res: prog.resA![k].res, keys: byKey.get(k)!.keys })), cfg.accept)
    const merged: Change[] = take.map(t => {
      const cd = byKey.get(t.k)!
      return { round, id: cd.id, label: cd.label, ...(cd.card ? { card: cd.card } : {}), keys: cd.keys, patch: cd.patch, aDJ: prog.resA![t.k].res.mean, aZ: prog.resA![t.k].res.z, bDJ: prog.resB![t.k].res?.mean ?? null, bZ: prog.resB![t.k].res?.z ?? null }
    })
    const prev = S.composite
    for (const ch of merged) S.composite = mergePatch(S.composite, ch.patch)
    S.changes.push(...merged)
    S.accepts += merged.length
    for (const ch of merged) if (ch.card && S.ladders[ch.card]) S.ladders[ch.card] = acceptOn(S.ladders[ch.card], ch.label)
    if (merged.length) { S.pending = { prev, changes: merged }; S.ruleTried = []; S.empty = 0 } else S.empty += 1
    for (const cd of cands) {
      if (merged.some(x => x.id === cd.id)) continue
      const k = cd.key
      const why = prog.resA?.[k] ? decide(prog.resA[k].res, prog.resB?.[k]?.res ?? null, prog.resA[k].guards, prog.resB?.[k]?.guards ?? []).reason : !prog.keep1?.includes(k) ? 'cut in racing 1' : !prog.keep2?.includes(k) ? 'cut in racing 2' : 'not finished'
      S.rejected.push({ id: cd.id, label: cd.label, round, reason: why })
    }
    S.composite = { ...S.composite, name: `rebalance-r${round}`, why: `the tuner's composite after round ${round}: ${S.changes.length} changes` }
    S.history.push({ round, cands: cands.length, accepted: okKeys.map(k => byKey.get(k)!.label), merged: merged.map(x => x.label), note: '' })
    prog.accepted = okKeys; prog.merged = merged.map(x => x.id)
    S.round += 1
    // nothing left to try on the top drivers after two empty rounds ends the run
    if (S.empty >= 2 && cands.every(x => x.rung === 'rule')) S.finished = true
    // the state moves on in ONE write (composite, changes, ladders, round); the files that describe it follow, and are written
    // again at the start of a resumed run if a crash came between
    save()
    writeJson(progFile, prog)
    writePatches()
    writeFileSync(p(rdir, 'summary.md'), renderRoundSummary(round, prog, cands, merged))
    writeJson(p(rdir, 'done.json'), { at: new Date().toISOString() })
    writeJson(p('rework-wanted.json'), reworkWanted())
    log(`round ${round}: ${cands.length} candidates, ${okKeys.length} passed both judges, merged ${merged.map(x => x.label).join('; ') || 'nothing'}`)
    if (S.finished) break
  }
  reason = reason ?? (S.finished ? 'nothing left to try' : stopped() ? 'STOP file' : halted ? 'a step did not come back whole (see errors.log); it is replayed on resume' : 'time')
  log(`rounds ended: ${reason}`)
  save()

  function writePatches() {
    const composite = { ...S.composite, changes: S.changes.map(x => ({ round: x.round, label: x.label, aDJ: x.aDJ, bDJ: x.bDJ })) }
    writeJson(p('patch', 'composite.json'), composite)
    for (const ch of S.changes) writeJson(p('patch', `${ch.id.replace(/[^\w.-]+/g, '_')}.json`), { name: ch.label, why: `round ${ch.round}: A ΔJ ${ch.aDJ.toFixed(4)} (z ${ch.aZ.toFixed(2)}), B ΔJ ${ch.bDJ === null ? '-' : ch.bDJ.toFixed(4)}`, ...ch.patch, ...(ch.card ? { test: { card: ch.card } } : {}) })
  }
  function reworkWanted() {
    return Object.values(S.ladders).filter(l => l.status === 'wanted').map(l => { const k = currentCard(l.id); return { id: l.id, name: k.name, cost: k.cost, text: cardText(k), tried: l.tried.length } })
  }

  // ── after the rounds: the hold-out, the skill check, the leave-one-outs (these ignore the hours budget: only STOP ends them) ──
  const nameOf = (id: string) => pristineCard(id).name
  const textOf = (id: string) => ({ before: cardText(pristineCard(id)), after: cardText(currentCard(id)) })
  if (!S.changes.length) { const md = renderReport(S, null, textOf, nameOf); writeFileSync(p('report.md'), md); return md }
  if (stopped()) return `stopped; ${S.changes.length} changes so far in ${p('patch', 'composite.json')}`
  const fin = await finalStage()
  const md = renderReport(S, fin, textOf, nameOf)
  writeFileSync(p('report.md'), md)
  writeJson(p('report.json'), { state: { composite: S.composite, changes: S.changes, rejected: S.rejected }, final: fin })
  writeJson(p('rework-wanted.json'), reworkWanted())
  return md

  async function finalStage(): Promise<Final> {
    const hold = cfg.holdout
    const segs = (n45: number): Seg[] => [...fourFive(0, n45), { n: 3, from: 0, to: hold.p3 }, { n: 2, from: 0, to: hold.p2 }]
    // the composite changes from round to round: its cells and skill reads carry its hash, so a later run never reuses an older one
    const hashOf = (pt: Patch) => createHash('sha1').update(JSON.stringify({ c: pt.cards ?? {}, s: pt.set ?? [], r: pt.rules ?? {} })).digest('hex').slice(0, 8)
    const orig: Arm = { key: 'orig', patch: {} }, comp: Arm = { key: `comp-${hashOf(S.composite)}`, patch: S.composite }
    const out: Final = { holdout: {}, loo: [], skill: null }
    for (const j of cfg.judges) {
      const m = await cells('final', [orig, comp], { name: 'hold', judge: j, seed: 900000, segs: segs(hold.p45) }, `hold-out (${J(j)})`)
      if (m.orig && m[comp.key]) {
        const norm = S.norm[j]!
        out.holdout[j] = { orig: summarize(m.orig, norm), comp: summarize(m[comp.key], norm), paired: pairedJ(m.orig.deals, m[comp.key].deals, norm) }
      }
    }
    // the Champion alone at a table of the frozen Hard: does the composite change how a strong bot does against others?
    const lifts: Record<string, number> = {}
    for (const arm of [orig, comp]) {
      const f = p('final', `skill-${arm.key}.json`)
      let lift = readJson<{ lift: number }>(f)?.lift
      if (lift === undefined) {
        const t = new Tally()
        const tasks = [4, 5].flatMap(n => chunks({ set: 'wol', seed: 900002, bots: [judgeBot('A').replace('as=A', 'as=F'), ...Array(n - 1).fill('hard-v0')], detail: 0, ...(wire(arm.patch) ? { patch: wire(arm.patch) } : {}) }, [n], Math.max(20, Math.round(cfg.verify)), 20))
        try { await runPool(tasks, { workers: c.workers, stop: stopped, onRows: (_t, rows) => { for (const r of rows) for (const s of r.s) if (s.b === 'F') t.add(r.n, s.w) } }) } catch (e) { appendFileSync(p('errors.log'), `skill ${arm.key}: ${String(e)}
`) }
        if (stopped()) break
        lift = t.lift().headline
        writeJson(f, { lift })
      }
      lifts[arm.key] = lift
    }
    if (lifts.orig !== undefined && lifts[comp.key] !== undefined) out.skill = { orig: lifts.orig, comp: lifts[comp.key], warn: lifts[comp.key] - 1 < 0.8 * (lifts.orig - 1) }
    // leave one out, per card: the card taken back to its printed text (all its changes off), played against the composite on
    // the same deals (judge A). A rule lever is its own group.
    const normA = S.norm.A!
    const blockLoo: Block = { name: 'loo', judge: 'A', seed: 900000, segs: fourFive(0, cfg.loo) }
    const mc = await cells('final', [comp], blockLoo, 'leave one out: the composite')
    const groups = [...new Map(S.changes.map(ch => [ch.card ?? ch.id, ch])).entries()].slice(-16)
    for (const [key, ch] of groups) {
      if (!mc[comp.key] || stopped()) break
      const rest: Arm = { key: `no-${key.replace(/[^w.-]+/g, '_')}-${hashOf(S.composite)}`, patch: compositeOf(S.changes.filter(x => (x.card ?? x.id) !== key)) }
      const m = await cells('final', [rest], blockLoo, `leave one out: without ${key}`)
      if (m[rest.key]) { const r = pairedJ(m[rest.key].deals, mc[comp.key].deals, normA); out.loo.push({ id: key, label: ch.card ? nameOf(ch.card) : ch.label, mean: r.mean, se: r.se }) }
    }
    writeJson(p('final', 'result.json'), out)
    return out
  }
}

export async function stageRebalanceReport(c: RebCtx): Promise<string> {
  const st = readJson<State>(join(c.out, 'state.json'))
  if (!st) return 'no tuner run here'
  const fin = readJson<Final>(join(c.out, 'final', 'result.json')) ?? null
  const textOf = (id: string) => { applyPatch(st.composite); const after = cardText(patchedCard(id)); resetPatch(); return { before: cardText(pristineCard(id)), after } }
  const md = renderReport(st, fin, textOf, id => pristineCard(id).name)
  writeFileSync(join(c.out, 'report.md'), md)
  return md
}

// the helpers kept in view for the report's tests
export { patchKeys, withoutKeys }
export type { Summary }
