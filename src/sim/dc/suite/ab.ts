// The A/B test's statistics (pure, no games): a patch is played against the game as it stands on the SAME deals, the per-deal
// differences are averaged, and a sequential rule (O'Brien-Fleming boundaries over four looks) stops early when the answer is clear.
// A pass must then be re-checked on fresh deals, so a lucky run cannot ship a change.

/** Mean, standard error and z of a list of paired differences (patched minus as-is, one per deal). */
export function pairedStat(d: readonly number[]): { n: number; mean: number; se: number; z: number } {
  const n = d.length
  if (n < 2) return { n, mean: n ? d[0] : 0, se: Infinity, z: 0 }
  const mean = d.reduce((a, b) => a + b, 0) / n
  const v = d.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)
  const se = Math.sqrt(v / n)
  return { n, mean, se, z: se > 0 ? mean / se : 0 }
}

/** Control variate: y - beta (x - xMean), where x is a quantity with a known mean that moves with y (a deal's opening strength,
 *  the seat's draw luck). The mean of y is unchanged, its variance shrinks by the share x explains. */
export function cvAdjust(y: readonly number[], x: readonly number[], xMean: number): { adj: number[]; beta: number; shrink: number } {
  const n = y.length
  if (n < 3 || x.length !== n) return { adj: [...y], beta: 0, shrink: 1 }
  const my = y.reduce((a, b) => a + b, 0) / n, mx = x.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2 }
  const beta = sxx > 0 ? sxy / sxx : 0
  const adj = y.map((v, i) => v - beta * (x[i] - xMean))
  const va = pairedStat(adj).se ** 2, vy = pairedStat(y).se ** 2
  return { adj, beta, shrink: vy > 0 ? va / vy : 1 }
}

/** Two-sided critical z at each of four equally spaced looks, overall alpha 0.05 (O'Brien-Fleming: hard to stop early, easy at the end). */
export const OBF_Z = [4.049, 2.863, 2.337, 2.024] as const
/** A patch that is still this far from helping at look 2 or later is dropped (futility). */
export const FUTILITY_Z = 0

export type Verdict = 'pass' | 'fail' | 'continue'
/** The decision at look `k` (0-based) for a z, where a positive z is an improvement. 'fail' means the patch is clearly worse
 *  or hopeless; 'pass' that it clearly helps. After the last look 'continue' becomes a fail (no proof of help). */
export function lookVerdict(k: number, z: number): Verdict {
  const last = k >= OBF_Z.length - 1
  if (z >= OBF_Z[Math.min(k, OBF_Z.length - 1)]) return 'pass'
  if (z <= -OBF_Z[Math.min(k, OBF_Z.length - 1)]) return 'fail'
  if (k >= 1 && z < FUTILITY_Z) return 'fail'
  return last ? 'fail' : 'continue'
}

/** A pass only counts when a fresh-seed re-run agrees: same sign, and at least one-sided 95% on its own. */
export const CONFIRM_Z = 1.645
export const confirms = (first: { mean: number }, fresh: { z: number; mean: number }): boolean => fresh.z >= CONFIRM_Z && Math.sign(fresh.mean) === Math.sign(first.mean)

/** Run a whole sequential test over a stream of differences handed out in four equal blocks. `fresh` supplies the confirm run. */
export function sequentialTest(blocks: readonly (readonly number[])[], fresh?: readonly number[]): { verdict: Verdict; look: number; stat: ReturnType<typeof pairedStat>; confirmed?: boolean } {
  const all: number[] = []
  for (let k = 0; k < blocks.length; k++) {
    all.push(...blocks[k])
    const stat = pairedStat(all)
    const v = lookVerdict(k, stat.z)
    if (v !== 'continue') {
      if (v === 'pass' && fresh) return { verdict: v, look: k, stat, confirmed: confirms(stat, pairedStat(fresh)) }
      return { verdict: v, look: k, stat }
    }
  }
  return { verdict: 'fail', look: blocks.length - 1, stat: pairedStat(all) }
}
