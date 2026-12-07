// The balance suite's stage (`npm run sim:lab -- suite --do score`). Plays the five designs that make a scorecard, resumable (every
// design's rows go to <out>/score/<design>.jsonl, and a finished design is not played again), with a STOP file and a status.json.
//   champ   the Champion net against itself, each game with the win-chance curve and the opening deal
//   rot     Master and three Hard bots, every deal with each player in each seat (luck against skill, and Master's skill gap)
//   skillC  the Champion alone against Masters
//   plans   each keyword plan on one Master seat against open Masters
// `--pool balanced` plays War of Light Balanced (setups.ts), else War of Light as printed. `--scale 0.2` for a smoke run.
import { appendFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chunks, runPool, type Row, type Task } from '../pool'
import { PLANS } from '../plans'
import { balancedPool } from '../setups'
import { buildScorecard, compare, type Designs, type Scorecard } from './scorecard'
import { renderScorecardMd } from './report'
import { MAKEOVERS } from './makeovers'
import rules from './ruleCandidates.json'
import { abTest } from './abrun'
import { stageCorps } from './corps'
import { BUNDLES } from './bundles'
import type { Patch } from '../patch'
import { judgeOf } from './judges'

export interface SuiteCtx { out: string; workers: number; seed: number; scale: number; counts: number[]; status?: (s: Record<string, unknown>) => void; a: Record<string, string> }

const CHAMPION = 'src/data/ml/wolChampion.bin'
const MASTER = 'src/utils/dc/bots/tuned/wolMaster.json'
/** the judges' bots: every name here is how the rows label the seat */
export const champBot = (as: string) => `net:${resolve(CHAMPION)},rules=punch+dodge+plague+hold,as=${as}`
export const masterBot = (as: string, extra = '') => `x:m=${resolve(MASTER)},n=12,rv=1${extra ? ',' + extra : ''},as=${as}`
export const CHAMPION_PATH = () => resolve(CHAMPION)

/** The plans a strategy test forces on one seat (plans.ts), the open one being the field. */
export const PLAN_IDS = Object.keys(PLANS).filter(k => k !== 'open')

const g = (n: number, scale: number) => Math.max(20, Math.round((n * scale) / 20) * 20)

/** Every design's games at scale 1 (the sizes the plan's compute estimate was made for). */
export function designTasks(seed: number, scale: number): Record<keyof Designs, Task[]> {
  const set = 'wol' as const
  const champ = [[4, 600], [5, 600], [3, 150], [2, 100]].flatMap(([p, n]) => chunks({ set, seed, bots: [champBot('A')], detail: 2, curve: 2, oddsNet: CHAMPION_PATH() }, [p], g(n, scale)))
  // Master and three Hard bots (five seats: four), every deal with each player in each seat
  const rot = [4, 5].flatMap(p => Array.from({ length: p }, (_v, k) => k).flatMap(k => chunks({ set, seed: seed + 11, bots: [masterBot('M'), ...Array(p - 1).fill('hard')], detail: 0, rot: k }, [p], g(300, scale))))
  const skillC = [4, 5].flatMap(p => chunks({ set, seed: seed + 33, bots: [champBot('A'), ...Array(p - 1).fill(masterBot('B'))], detail: 0 }, [p], g(300, scale)))
  const plans = PLAN_IDS.flatMap(pl => [4, 5].flatMap(p => chunks({ set, seed: seed + 44 + PLAN_IDS.indexOf(pl) * 7, bots: [masterBot(pl, `pl=${pl},pb=2`), ...Array(p - 1).fill(masterBot('open'))], detail: 0 }, [p], g(120, scale))))
  return { champ, rot, skillC, plans }
}

const readRows = (f: string): Row[] => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as Row) : [])

/** Play (or load) the five designs. */
export async function playDesigns(c: SuiteCtx, dir: string, tasks: Record<keyof Designs, Task[]>, only?: (keyof Designs)[]): Promise<Designs> {
  mkdirSync(dir, { recursive: true })
  const stopped = () => existsSync(join(c.out, 'STOP'))
  const out = {} as Designs
  for (const key of Object.keys(tasks) as (keyof Designs)[]) {
    const f = join(dir, `${key}.jsonl`), mark = join(dir, `${key}.done`)
    if (only && !only.includes(key)) { out[key] = []; continue }
    if (!existsSync(mark)) {
      if (stopped()) { out[key] = readRows(f); continue }
      if (existsSync(f)) unlinkSync(f)
      const t0 = Date.now()
      let last = 0
      try {
        await runPool(tasks[key].map(t => ({ ...t })), {
          workers: c.workers, jsonl: f, stop: stopped,
          onError: m => appendFileSync(join(c.out, 'errors.log'), `${new Date().toISOString()} ${key}: ${m}\n`),
          onProgress: (done, total) => {
            if (Date.now() - last < 5000 && done < total) return
            last = Date.now()
            const secs = (Date.now() - t0) / 1000
            c.status?.({ stage: 'suite', design: key, done, total, gamesPerSec: +(done / Math.max(1, secs)).toFixed(2), etaMin: +((total - done) / Math.max(0.01, done / Math.max(1, secs)) / 60).toFixed(1) })
          },
        })
        if (!stopped()) writeFileSync(mark, new Date().toISOString())
      } catch (e) { appendFileSync(join(c.out, 'errors.log'), `${new Date().toISOString()} ${key}: ${String(e)}\n`) }
    }
    out[key] = readRows(f)
  }
  return out
}

/** `suite --do score`: the baseline scorecard of the game as it stands (War of Light, or Balanced with `--pool balanced`). */
export async function stageSuite(c: SuiteCtx): Promise<string> {
  const what = c.a.do ?? 'score'
  mkdirSync(c.out, { recursive: true })
  if (existsSync(join(c.out, 'STOP'))) unlinkSync(join(c.out, 'STOP'))
  const pool = balancedPool() ? 'balanced' : 'wol'
  if (what === 'score') {
    const dir = join(c.out, 'score')
    // --patch <makeover or rule id | file>: the whole scorecard of the game with that change (a what-if)
    const pn = c.a.patch ?? ''
    const pm = [...MAKEOVERS, ...rules].find(m => m.id === pn)
    const pp = pm ? pm.patch : pn && existsSync(pn) ? JSON.parse(readFileSync(pn, 'utf8')) : undefined
    const tk = designTasks(c.seed, c.scale)
    if (pp) for (const k of Object.keys(tk) as (keyof Designs)[]) tk[k] = tk[k].map(t => ({ ...t, patch: pp as Patch }))
    const d = await playDesigns(c, dir, tk)
    const sc = buildScorecard(d, pool)
    writeFileSync(join(c.out, 'scorecard.json'), JSON.stringify(sc, null, 1))
    const baseFile = c.a.base ? resolve(c.a.base) : ''
    const base = baseFile && existsSync(baseFile) ? JSON.parse(readFileSync(baseFile, 'utf8')) as Scorecard : undefined
    const md = renderScorecardMd(sc, base ? compare(base, sc) : undefined)
    writeFileSync(join(c.out, 'scorecard.md'), md)
    return md
  }
  if (what === 'ab') {
    // --patch <makeover id | patch file> --judge A|B|C --deals 400
    const name = c.a.patch ?? ''
    const mk = MAKEOVERS.find(m => m.id === name)
    const patch = mk ? mk.patch : name && existsSync(name) ? JSON.parse(readFileSync(name, 'utf8')) : null
    if (!patch) return 'suite ab: give --patch <makeover id or patch file>'
    const r = await abTest(judgeOf(c.a.judge ?? 'B'), patch, { out: join(c.out, 'ab', name.replace(/[^\w.-]/g, '_')), workers: c.workers, seed: c.seed, deals: Math.round(Number(c.a.deals ?? 400) * c.scale), stop: () => existsSync(join(c.out, 'STOP')) })
    const txt = JSON.stringify(r, null, 1)
    writeFileSync(join(c.out, 'ab-' + name.replace(/[^\w.-]/g, '_') + '.json'), txt)
    return txt
  }
  if (what === 'corps') return stageCorps(c)
  if (what === 'screen') {
    // every makeover not rejected through the A/B under judge B; passers are re-tried under A and C. Resumable (screen.json), STOP-able.
    const f = join(c.out, 'screen.json')
    const res: Record<string, unknown> = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}
    const cands = (c.a.set === 'bundles' ? BUNDLES.map(b => ({ id: b.id, status: 'proposed', patch: b.patch() })) : c.a.set === 'rules' ? rules.map(r => ({ ...r, status: 'proposed' })) : MAKEOVERS) as { id: string; status: string; patch: Patch }[]
    const goal = c.a.set === 'rules' || c.a.set === 'bundles' ? 'snow' as const : undefined
    const todo = cands.filter(m => m.status !== 'rejected' && !res[m.id])
    let i = 0
    for (const m of todo) {
      if (existsSync(join(c.out, 'STOP'))) break
      c.status?.({ stage: 'screen', makeover: m.id, done: i++, total: todo.length })
      const o = { goal, out: join(c.out, 'ab', m.id), workers: c.workers, seed: c.seed, deals: Math.round(Number(c.a.deals ?? 400) * c.scale), stop: () => existsSync(join(c.out, 'STOP')) }
      const b = await abTest(judgeOf('B'), m.patch, o)
      const extra: Record<string, unknown> = {}
      if (b.verdict === 'pass' && b.confirmed) for (const j of ['A', 'C']) extra[j] = await abTest(judgeOf(j), m.patch, { ...o, out: join(o.out, j) })
      res[m.id] = { B: b, ...extra }
      writeFileSync(f, JSON.stringify(res, null, 1))
    }
    return JSON.stringify(res, null, 1)
  }
  return `suite: unknown --do ${what} (score, ab, screen)`
}
