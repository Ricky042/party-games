// Paired comparison of two arms on the same deals, the racing cut and the accept rule of the rebalance tuner. Pure.
import { COUNT_WEIGHT } from '../stats'
import { countWeights, jOf, MAIN_IDS, SHRINK_N, DEAD_BELOW, MIN_OFF, type Deal, type Norm } from './objective'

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
export function pairedJ(base: readonly Deal[], cand: readonly Deal[], norm: Norm, boots = BOOTS): Paired {
  return norm.w && norm.v0 && norm.d0 ? pairedBoot(base, cand, norm, boots) : pairedPlain(base, cand, norm)
}

function pairedPlain(base: readonly Deal[], cand: readonly Deal[], norm: Norm): Paired {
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

// ── the paired bootstrap: V and D are aggregates over a set of games, so the per-deal z does not cover them ──
export const BOOTS = 400
const K = MAIN_IDS.length
const IDX = new Map(MAIN_IDS.map((id, i) => [id, i]))
function mulberry32(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

/** A deal's per-card numbers, dense: [offered, bought, early buyers, lift sum] for every main-deck card. */
function pack(d: Deal): Float64Array {
  const a = new Float64Array(4 * K)
  for (const [id, c] of Object.entries(d.cc ?? {})) { const i = IDX.get(id); if (i !== undefined) { a[4 * i] = c[0]; a[4 * i + 1] = c[1]; a[4 * i + 2] = c[2]; a[4 * i + 3] = c[3] } }
  return a
}
/** V and D from summed dense numbers (the same definition as objective.ts vdOf). */
function vdSums(t: Float64Array): { v: number; d: number } {
  let ws = 0, m = 0, d = 0, k = 0
  const str = new Float64Array(K)
  for (let i = 0; i < K; i++) {
    const off = t[4 * i], eb = t[4 * i + 2]
    str[i] = eb > 0 ? 1 + (t[4 * i + 3] / eb - 1) * (eb / (eb + SHRINK_N)) : 1
    if (off > 0) { ws += off; m += off * str[i] }
  }
  m = ws ? m / ws : 1
  let vv = 0
  for (let i = 0; i < K; i++) {
    const off = t[4 * i]
    if (off > 0) vv += off * (str[i] - m) ** 2
    if (off >= MIN_OFF) { k++; d += Math.max(0, DEAD_BELOW - t[4 * i + 1] / off) / DEAD_BELOW }
  }
  return { v: ws ? Math.sqrt(vv / ws) : 0, d: k ? d / k : 0 }
}

/** ΔJ (candidate − baseline) over the deals both have, J including V and D. The se is the sd of ΔJ over `boots` resamples of the
 *  deals (the same drawn deals for both arms, drawn within each player count so the mix stays fixed); z = ΔJ / se. */
function pairedBoot(base: readonly Deal[], cand: readonly Deal[], norm: Norm, boots: number): Paired {
  const b = new Map(base.map(d => [d.k, d]))
  const strata: Record<number, { a: Deal; c: Deal }[]> = {}
  for (const c of cand) { const x = b.get(c.k); if (x) (strata[c.n] ??= []).push({ a: x, c }) }
  const counts = Object.keys(strata).map(Number)
  const W = countWeights(counts)
  const w = norm.w!
  const data = counts.map(n => strata[n].map(p => ({ ja: jOf(p.a, norm), jc: jOf(p.c, norm), pa: pack(p.a), pc: pack(p.c) })))
  const total = (draw: (m: number) => number[]) => {
    let dj = 0
    const ta = new Float64Array(4 * K), tc = new Float64Array(4 * K)
    counts.forEach((n, ci) => {
      const rows = data[ci], pick = draw(rows.length)
      let sa = 0, sc = 0
      for (const i of pick) { const r = rows[i]; sa += r.ja; sc += r.jc; const pa = r.pa, pc = r.pc; for (let j = 0; j < 4 * K; j++) { ta[j] += pa[j]; tc[j] += pc[j] } }
      dj += W[n] * (sc - sa) / Math.max(1, pick.length)
    })
    const va = vdSums(ta), vc = vdSums(tc)
    return dj + w.v * (vc.v - va.v) / norm.v0! + w.d * (vc.d - va.d) / norm.d0!
  }
  const mean = total(m => Array.from({ length: m }, (_x, i) => i))
  const rnd = mulberry32(20261206)
  const reps: number[] = []
  for (let r = 0; r < boots; r++) reps.push(total(m => Array.from({ length: m }, () => Math.floor(rnd() * m))))
  const rm = reps.reduce((s, v) => s + v, 0) / Math.max(1, reps.length)
  const se = Math.sqrt(reps.reduce((s, v) => s + (v - rm) ** 2, 0) / Math.max(1, reps.length - 1))
  const byCount: Paired['byCount'] = {}
  let n = 0
  counts.forEach((k, ci) => {
    const d = data[ci].map(r => r.jc - r.ja)
    const m = d.reduce((s, v) => s + v, 0) / d.length
    const sd = Math.sqrt(d.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, d.length - 1))
    byCount[k] = { n: d.length, mean: m, se: sd / Math.sqrt(d.length) }
    n += d.length
  })
  return { n, mean, se, z: se > 0 ? mean / se : 0, byCount }
}
