// Paired comparison of two arms on the same deals, the racing cut and the accept rule of the rebalance tuner. Pure.
import { COUNT_WEIGHT } from '../stats'
import { jOf, type Deal, type Norm } from './objective'

export interface Paired {
  /** deals matched */
  n: number
  /** candidate J less baseline J (negative: better) */
  mean: number
  se: number
  z: number
  byCount: Record<number, { n: number; mean: number; se: number }>
}

/** Per deal (`players:game`, one judge, one seed) d = j_cand − j_base; per count mean and se; weighted over the counts that
 *  were played. Deals only one arm has are dropped. */
export function pairedJ(base: readonly Deal[], cand: readonly Deal[], norm: Norm): Paired {
  const b = new Map(base.map(d => [d.k, d]))
  const by: Record<number, number[]> = {}
  for (const c of cand) { const x = b.get(c.k); if (x) (by[c.n] ??= []).push(jOf(c, norm) - jOf(x, norm)) }
  const counts = Object.keys(by).map(Number)
  const tot = counts.reduce((s, n) => s + (COUNT_WEIGHT[n] ?? 0), 0) || 1
  const byCount: Paired['byCount'] = {}
  let mean = 0, varr = 0, n = 0
  for (const k of counts) {
    const d = by[k]
    const m = d.reduce((s, v) => s + v, 0) / d.length
    const sd = Math.sqrt(d.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, d.length - 1))
    const se = sd / Math.sqrt(d.length)
    const w = (COUNT_WEIGHT[k] ?? 0) / tot
    byCount[k] = { n: d.length, mean: m, se }
    mean += w * m; varr += (w * se) ** 2; n += d.length
  }
  const se = Math.sqrt(varr)
  return { n, mean, se, z: se > 0 ? mean / se : 0, byCount }
}

/** A racing cut: the best `keep` by paired ΔJ, dropping any that is worse (ΔJ > 0) with z above `dropZ`. */
export function raceCut<T extends { res: Paired }>(arms: readonly T[], keep: number, dropZ = 1): T[] {
  return [...arms].filter(a => !(a.res.mean > 0 && a.res.z > dropZ)).sort((a, b) => a.res.mean - b.res.mean).slice(0, keep)
}

export const Z_A = -2.24
export const Z_B = -1.0

export interface Verdict { accept: boolean; reason: string }

/** Accept only what both judges agree on: A's ΔJ < 0 with z ≤ −2.24, B's ΔJ ≤ 0 with z ≤ −1.0, no guard failed under either.
 *  B null: not tested (a rule never reaches here without B unless `--judges A`). */
export function decide(a: Paired, b: Paired | null, guardsA: readonly string[], guardsB: readonly string[]): Verdict {
  if (!(a.mean < 0 && a.z <= Z_A)) return { accept: false, reason: `A ΔJ ${a.mean.toFixed(4)} z ${a.z.toFixed(2)}` }
  if (b && !(b.mean <= 0 && b.z <= Z_B)) return { accept: false, reason: `B ΔJ ${b.mean.toFixed(4)} z ${b.z.toFixed(2)}` }
  if (guardsA.length) return { accept: false, reason: `guard (A): ${guardsA.join(', ')}` }
  if (guardsB.length) return { accept: false, reason: `guard (B): ${guardsB.join(', ')}` }
  return { accept: true, reason: 'ok' }
}

/** Which accepted candidates merge into the composite: the best by A ΔJ, then up to `max − 1` more, each touching different
 *  cards and rule keys from everything taken so far. */
export function mergeSet<T extends { res: Paired; keys: readonly string[] }>(accepted: readonly T[], max: number): T[] {
  const out: T[] = [], used = new Set<string>()
  for (const c of [...accepted].sort((x, y) => x.res.mean - y.res.mean)) {
    if (out.length >= max) break
    if (c.keys.some(k => used.has(k))) continue
    out.push(c); for (const k of c.keys) used.add(k)
  }
  return out
}
