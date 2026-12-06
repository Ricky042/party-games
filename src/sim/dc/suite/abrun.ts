// Plays a patch against the game as it stands on the same deals and returns per-deal differences for the sequential test (ab.ts).
// Both arms use the same seed, so deal g is the same deal in each; the bots' choices then differ only through the patch.
import { existsSync, mkdirSync, readFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import type { Patch } from '../patch'
import { chunks, runPool, type Row, type Task } from '../pool'
import { lookVerdict, pairedStat, sequentialTest, type Verdict } from './ab'
import type { Judge } from './judges'

export interface DealRead { /** the strong seat's win share minus its fair share */ skill: number; /** 1 if the player ahead at half time won (a snowball) */ snow: number; turns: number }

/** One game's readings (null when the game has no strong seat or no curve). */
export function readDeal(r: Row, strong: string): DealRead | null {
  const seat = r.s.findIndex(x => x.b === strong)
  if (seat < 0 || !r.cv?.length) return null
  const half = Math.max(0, Math.floor(r.cv.length / 2) - 1)
  const vp = r.cv[half]
  let lead = 0
  for (let i = 1; i < vp.length; i++) if (vp[i] > vp[lead]) lead = i
  const tied = vp.filter(v => v === vp[lead]).length > 1
  return { skill: r.s[seat].w - 1 / r.n, snow: tied ? 1 / r.n : r.s[lead].w, turns: r.turns }
}

const key = (r: Row) => `${r.n}:${r.g}`
export function pairRows(base: readonly Row[], cand: readonly Row[], strong: string): { key: string; d: Record<keyof DealRead, number> }[] {
  const b = new Map<string, DealRead>()
  for (const r of base) { const x = readDeal(r, strong); if (x) b.set(key(r), x) }
  const out: { key: string; d: Record<keyof DealRead, number> }[] = []
  for (const r of cand) { const x = readDeal(r, strong), y = b.get(key(r)); if (x && y) out.push({ key: key(r), d: { skill: x.skill - y.skill, snow: x.snow - y.snow, turns: x.turns - y.turns } }) }
  return out
}

export interface AbOpts { /** what must improve: the better player winning more (skill, the default) or the leader at half time winning less (snow) */ goal?: 'skill' | 'snow'; out: string; workers: number; seed: number; deals: number; players?: number[]; stop?: () => boolean }
async function play(label: string, tasks: Task[], o: AbOpts): Promise<Row[]> {
  mkdirSync(o.out, { recursive: true })
  const f = join(o.out, `${label}.jsonl`)
  if (existsSync(f)) unlinkSync(f)
  await runPool(tasks, { workers: o.workers, jsonl: f, stop: o.stop })
  return existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as Row) : []
}
const tasksFor = (j: Judge, seed: number, deals: number, players: number[], patch?: Patch): Task[] =>
  players.flatMap(p => chunks({ set: 'wol', seed, bots: j.bots(p), detail: 0, curve: 1, ...(patch ? { patch } : {}) }, [p], deals))

/** The patch against the game as it stands under one judge, in four looks of deals, then a fresh-seed confirm on a pass. */
export async function abTest(j: Judge, patch: Patch, o: AbOpts): Promise<{ verdict: Verdict; confirmed?: boolean; skill: { mean: number; z: number }; snow: { mean: number; z: number }; turns: { mean: number }; n: number }> {
  const players = o.players ?? [4]
  const per = Math.max(20, Math.round(o.deals / 4 / 20) * 20)
  const blocks: Record<keyof DealRead, number[][]> = { skill: [], snow: [], turns: [] }
  const run = async (seed: number, deals: number, tag: string) => {
    const base = await play(`${j.id}-${tag}-base`, tasksFor(j, seed, deals, players), o)
    const cand = await play(`${j.id}-${tag}-cand`, tasksFor(j, seed, deals, players, patch), o)
    return pairRows(base, cand, j.strong)
  }
  const goalOf = (b: Record<keyof DealRead, number[][]>) => (o.goal === 'snow' ? b.snow.flat().map(v => -v) : b.skill.flat())
  for (let k = 0; k < 4; k++) {
    const pr = await run(o.seed + 101 * k, per, `look${k}`)
    for (const m of ['skill', 'snow', 'turns'] as const) blocks[m].push(pr.map(x => x.d[m]))
    if (lookVerdict(k, pairedStat(goalOf(blocks)).z) !== 'continue') break
  }
  const fresh = await run(o.seed + 7777, per * 2, 'fresh')
  const sign = o.goal === 'snow' ? -1 : 1
  const t = sequentialTest((o.goal === 'snow' ? blocks.snow : blocks.skill).map(b => b.map(v => sign * v)), fresh.map(x => sign * x.d[o.goal ?? 'skill']))
  const sn = sequentialTest(blocks.snow)
  const avg = (b: number[][]) => { const a = b.flat(); return a.reduce((x, y) => x + y, 0) / Math.max(1, a.length) }
  return { verdict: t.verdict, confirmed: t.confirmed, skill: { mean: t.stat.mean, z: t.stat.z }, snow: { mean: sn.stat.mean, z: sn.stat.z }, turns: { mean: avg(blocks.turns) }, n: t.stat.n }
}
