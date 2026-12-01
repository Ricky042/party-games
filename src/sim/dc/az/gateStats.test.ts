// The evaluations' statistics (docs/az.md, S10), on made-up games whose true strength is known: the Elo found again, the
// 95% interval holding it about 95 times in 100, two equal sides reading 0, and the verdicts' rules.
import { describe, expect, it } from 'vitest'
import { mulberry32, type Rng } from '../../../utils/dc/bots/rng'
import { eloOf, shareOf, summarize } from '../ml/evalStats'
import {
  cellOf, coverageOf, crownChance, gateVerdict, normalCdf, readable, slopeOf, solo, stalledAt, trialVerdict, unready, weighted,
  type Cell, type CutRate, type Design, type TrialOptions,
} from './gateStats'

/** One seat's wins and losses in `n` games at share `s`. */
const wins = (n: number, s: number, rng: Rng) => Array.from({ length: n }, () => (rng() < s ? 1 : 0))
/** Two games a deal at shares `s` and `t`, with the same luck in `shared` of the deals. */
function pairs(n: number, s: number, t: number, shared: number, rng: Rng): [number[], number[]] {
  const a: number[] = [], b: number[] = []
  for (let i = 0; i < n; i++) {
    const u = rng(), v = rng() < shared ? u : rng()
    a.push(u < s ? 1 : 0)
    b.push(v < t ? 1 : 0)
  }
  return [a, b]
}

/** Over many made-up runs: the mean Elo, the share of intervals holding `truth`, and the mean half-width. */
function runs(truth: number, make: (rng: Rng) => Cell, reps = 600) {
  const rng = mulberry32(11)
  let sum = 0, held = 0, half = 0
  for (let r = 0; r < reps; r++) {
    const c = make(rng)
    sum += c.elo
    half += c.half
    if (c.lo <= truth && truth <= c.hi) held++
  }
  return { elo: sum / reps, covered: held / reps, half: half / reps }
}

describe('az gate statistics: one seat against the rest', () => {
  it('reads Elo as evalStats does', () => {
    const xs = wins(1000, 0.3, mulberry32(2))
    expect(solo(xs, 4).elo).toBeCloseTo(summarize(xs, 4).elo, 9)
    // the delta method's half-width against the mean of evalStats' two sides
    const s = summarize(xs, 4)
    expect(solo(xs, 4).half).toBeCloseTo((s.eloHi - s.eloLo) / 2, 0)
  })

  for (const design of ['solo', 'ref', 'mirror'] as Design[]) for (const players of [2, 4, 5]) {
    it(`${design} at ${players}p finds a known edge, its interval holding it about 95 times in 100`, () => {
      const truth = 40
      const up = shareOf(truth, players)
      const got = runs(truth, rng => {
        if (design === 'solo') return cellOf('solo', players, wins(600, up, rng))
        // the champion at its own table is fair; B as a guest at A's table is as far under as A is over
        const [a, b] = pairs(600, up, design === 'ref' ? 1 / players : shareOf(-truth, players), 0.4, rng)
        return cellOf(design, players, a, b)
      })
      expect(Math.abs(got.elo - truth)).toBeLessThan(4)
      expect(got.covered).toBeGreaterThan(0.92)
      expect(got.covered).toBeLessThan(0.98)
    })
  }

  it('narrows the gate\'s interval by what the two games share, and is never wider than either simpler reading', () => {
    for (const [shared, gain] of [[0, 0.99], [0.3, 0.97], [0.9, 0.6]] as const) {
      const [a, b] = pairs(4000, 0.27, 0.25, shared, mulberry32(5))
      const c = cellOf('ref', 4, a, b)
      expect(c.half).toBeLessThanOrEqual(c.guest.half * 1.001)
      expect(c.half).toBeLessThanOrEqual(c.ref!.paired.half * 1.001)
      expect(c.half).toBeLessThanOrEqual(c.guest.half * gain * 1.02)
    }
    // with little in common the plain paired difference is wider than not pairing at all
    const [a, b] = pairs(4000, 0.27, 0.25, 0.3, mulberry32(6))
    const c = cellOf('ref', 4, a, b)
    expect(c.ref!.paired.half).toBeGreaterThan(c.guest.half * 1.1)
  })

  it('reads two equal sides exactly 0 on the same games', () => {
    const xs = wins(501, 0.22, mulberry32(7))
    for (const design of ['ref', 'mirror'] as const) {
      const c = cellOf(design, 5, xs, [...xs])
      expect(Math.abs(c.elo)).toBeLessThan(1e-9)
      expect(c.half).toBeLessThan(1e-6)
    }
  })

  it('reads them level too where the shares never vary', () => {
    for (const x of [0, 1, 0.25]) {
      const c = cellOf('ref', 2, [x, x], [x, x])
      expect(Math.abs(c.elo)).toBeLessThan(1e-9)
      expect(c.half).toBeLessThan(1e-6)
    }
  })

  it('keeps a wide interval where a share is nothing or everything', () => {
    const none = new Array(250).fill(0), all = new Array(250).fill(1)
    for (const c of [cellOf('solo', 4, none), cellOf('ref', 4, none, wins(250, 0.25, mulberry32(1))), cellOf('mirror', 4, none, all)]) {
      expect(c.edge).toBe(true)
      expect(Number.isFinite(c.elo)).toBe(true)
      expect(c.elo).toBeLessThan(-600)
      expect(c.half).toBeGreaterThan(100)
    }
    expect(solo(all, 2).edge).toBe(true)
    expect(solo([], 2).half).toBe(Infinity)
  })

  it('refuses two lists of different lengths', () => {
    expect(() => cellOf('ref', 4, [1, 0], [1])).toThrow()
  })
})

const cell = (players: number, deals: number, elo: number, half: number, share = 1 / players): Cell => ({
  design: 'ref', players, deals, fair: 1 / players, share, elo, half, lo: elo - half, hi: elo + half, edge: false,
  guest: { share, elo, half, lo: elo - half, hi: elo + half, edge: false }, differ: Math.floor(deals / 2),
})
const gateCells = (elo: number, big: number, small: number, two = elo) => [cell(2, 300, two, small), cell(3, 300, elo, small), cell(4, 3000, elo, big), cell(5, 3000, elo, big)]
const cutAt = (players: number, variant: number, cut: number, games = 100): CutRate => ({ players, variant, direction: `way ${variant}`, games, cut, rate: cut / games })

describe('az gate statistics: the pooled Elo and the verdicts', () => {
  it('weights the counts, sums their errors as independent, and says which are missing', () => {
    const all = weighted([cell(2, 10, 100, 40), cell(3, 10, 0, 40), cell(4, 10, 10, 10), cell(5, 10, 30, 10)])
    expect(all.elo).toBeCloseTo(0.05 * 100 + 0.45 * 10 + 0.45 * 30, 9)
    expect(all.half).toBeCloseTo(Math.sqrt(2 * (0.05 * 40) ** 2 + 2 * (0.45 * 10) ** 2), 9)
    const two = weighted([cell(4, 10, 10, 10), cell(5, 10, 30, 10)])
    expect(two.elo).toBeCloseTo(20, 9)
    expect(two.missing.sort()).toEqual([2, 3])
    expect(weighted([]).half).toBe(Infinity)
  })

  it('crowns only a weighted bound above 0 with no count under the floor', () => {
    expect(gateVerdict(gateCells(40, 14, 40)).verdict).toBe('crown')
    expect(gateVerdict(gateCells(8, 14, 20)).verdict).toBe('keep')
  })

  it('floors the estimate at 2p and 3p, and the lower bound at 4p and 5p', () => {
    // 2p: a bound far under -30 is no bar, an estimate under it is
    expect(gateVerdict(gateCells(40, 14, 40, 5))).toMatchObject({ verdict: 'crown', under: [] })
    expect(gateVerdict(gateCells(40, 14, 40, -30))).toMatchObject({ verdict: 'crown', under: [] })
    const two = gateVerdict(gateCells(40, 14, 40, -31))
    expect(two).toMatchObject({ verdict: 'keep', under: [2] })
    expect(two.weighted.lo).toBeGreaterThan(0)
    expect(two.reasons.join()).toContain('2p estimate -31.0 is under -30')
    // 4p: the estimate above the floor, the bound under it
    const four = [cell(2, 300, 40, 40), cell(3, 300, 40, 40), cell(4, 3000, -17, 14), cell(5, 3000, 90, 14)]
    expect(gateVerdict(four)).toMatchObject({ verdict: 'keep', under: [4] })
    expect(gateVerdict(four).reasons.join()).toContain('4p lower bound -31.0 is under -30')
    expect(gateVerdict([...four.slice(0, 2), cell(4, 3000, -16, 14), four[3]]).under).toEqual([])
  })

  it('crowns nothing unless 30 deals differ at 4p and at 5p', () => {
    const with4 = (differ: number) => gateCells(40, 14, 40).map(c => (c.players === 4 ? { ...c, differ } : c))
    expect(gateVerdict(with4(30))).toMatchObject({ verdict: 'crown', alike: [] })
    const few = gateVerdict(with4(29))
    expect(few).toMatchObject({ verdict: 'keep', alike: [4] })
    expect(few.reasons.join()).toContain('only 29 deals differ at 4p')
    // 2p and 3p aren't asked
    expect(gateVerdict(gateCells(40, 14, 40).map(c => (c.players < 4 ? { ...c, differ: 0 } : c))).verdict).toBe('crown')
  })

  it('stalls a gate where more than a quarter of one direction\'s games were cut off', () => {
    expect(stalledAt([cutAt(4, 0, 25), cutAt(4, 1, 0)])).toEqual([])
    expect(stalledAt([cutAt(4, 0, 0), cutAt(4, 1, 26)])).toHaveLength(1)
    const v = gateVerdict(gateCells(40, 14, 40), { cuts: [cutAt(4, 0, 10), cutAt(2, 1, 30)] })
    expect(v).toMatchObject({ verdict: 'stalled', would: 'stalled' })
    expect(v.reasons[0]).toContain('2p, way 1: 30 of 100 games cut off')
    // not crown, and not keep either
    expect(gateVerdict(gateCells(-40, 14, 40), { cuts: [cutAt(5, 0, 90)] }).verdict).toBe('stalled')
  })

  it('gives no verdict on too few deals or too many failed games', () => {
    const few = gateCells(40, 14, 40).map(c => (c.players === 4 ? { ...c, deals: 2999 } : c))
    expect(gateVerdict(few)).toMatchObject({ verdict: 'incomplete', would: 'crown' })
    expect(gateVerdict(few, { cuts: [cutAt(4, 0, 99)] })).toMatchObject({ verdict: 'incomplete', would: 'stalled' })
    // a failed deal counts as played
    expect(gateVerdict(few, { failures: { games: 13200, errors: 2, deals: { 4: 1 } } }).verdict).toBe('crown')
    expect(gateVerdict(few, { failures: { games: 13200, errors: 20, deals: { 4: 1 } } }).verdict).toBe('invalid')
    expect(gateVerdict(gateCells(40, 14, 40).slice(2)).verdict).toBe('incomplete')
  })

  it('says how often the rule would crown a candidate of a given strength', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6)
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 4)
    const cells = gateCells(0, 14, 40)
    const at = [0, 20, 40, 200].map(d => crownChance(cells, d))
    expect(at[0]).toBeLessThan(0.025)
    expect(at[1]).toBeGreaterThan(at[0])
    expect(at[2]).toBeGreaterThan(at[1])
    expect(at[3]).toBeGreaterThan(0.99)
    // a wide 2p interval hardly costs a candidate level there: its floor reads the estimate
    expect(crownChance(gateCells(0, 14, 40), 0)).toBeLessThan(crownChance(gateCells(0, 14, 40), 20))
    expect(crownChance([cell(4, 3000, 0, 14), cell(2, 300, 0, 40)], 20)).toBeGreaterThan(crownChance([cell(4, 3000, 0, 14), cell(5, 300, 0, 40)], 20))
  })

  const two = (elo: number, half: number, deals = 2000) => [cell(4, deals, elo, half), cell(5, deals, elo, half)]
  const second = (best: number, search: number, half = 20) => [
    { name: 'best move', cells: two(best, half), need: { 4: 2000, 5: 2000 } },
    { name: 'search n=32', cells: two(search, half, 200), need: { 4: 200, 5: 200 } },
  ]
  const trial = (elo: number, half: number, o: TrialOptions = {}) => trialVerdict(two(elo, half), { secondary: second(0, 0), ...o })
  const line = (slope: number) => slopeOf(Array.from({ length: 7 }, (_, i) => ({ hour: 18 + i, elo: slope * i, half: 10 })))!
  const slopes = { az: line(12), ppo: line(4), against: 'Hard' }

  it('passes, fails or waits as the trial\'s rule says', () => {
    expect(trial(60, 20)).toMatchObject({ verdict: 'pass', arm: 'az', by: 'head to head' })
    expect(trial(-60, 20)).toMatchObject({ verdict: 'fail', arm: 'ppo' })
    // ahead by 30 but not surely, surely ahead but by less, and level
    expect(trial(35, 60).verdict).toBe('inconclusive')
    expect(trial(25, 10).verdict).toBe('inconclusive')
    expect(trial(-5, 20)).toMatchObject({ verdict: 'inconclusive', arm: null })
    expect(trial(-5, 20).next).toContain('12 h')
    expect(trialVerdict(two(60, 20, 1999), { secondary: second(0, 0) }).verdict).toBe('incomplete')
    expect(trial(60, 20, { failures: { games: 8000, errors: 30 } }).verdict).toBe('invalid')
  })

  it('withholds a pass or a fail that a secondary reading contradicts', () => {
    // significantly the other way: either secondary does it
    for (const secondary of [second(-40, 0), second(0, -40)]) {
      const v = trial(60, 20, { secondary })
      expect(v).toMatchObject({ verdict: 'inconclusive', arm: null })
      expect(v.withheld).toContain('a pass is withheld')
      expect(v.next).toContain('12 h')
    }
    expect(trial(-60, 20, { secondary: second(40, 0) }).withheld).toContain('a fail is withheld')
    // behind but not surely, or on the same side
    expect(trial(60, 20, { secondary: second(-10, 90) }).verdict).toBe('pass')
    expect(trial(-60, 20, { secondary: second(10, -90) }).verdict).toBe('fail')
    // one whose own games mostly looped withholds nothing
    expect(trial(60, 20, { secondary: second(-40, 0).map((s, i) => (i ? s : { ...s, cuts: [cutAt(4, 0, 90)] })) }).verdict).toBe('pass')
    // they never give one
    expect(trial(5, 20, { secondary: second(200, 200) }).verdict).toBe('inconclusive')
    // after the extension a withheld pass goes to the slope
    expect(trial(60, 20, { secondary: second(-40, 0), extended: true, slopes })).toMatchObject({ verdict: 'inconclusive', arm: 'az', by: 'slope' })
  })

  it('gives no verdict without both secondary readings whole', () => {
    expect(trialVerdict(two(60, 20)).verdict).toBe('incomplete')
    const short = second(0, 0)
    short[1] = { ...short[1], cells: two(0, 20, 199) }
    expect(trial(60, 20, { secondary: short }).verdict).toBe('incomplete')
    const none = second(0, 0)
    none[0] = { ...none[0], cells: [], need: { 4: 0, 5: 0 } }
    expect(trial(60, 20, { secondary: none }).verdict).toBe('incomplete')
    const broken = second(0, 0).map(s => ({ ...s, failures: { games: 100, errors: 5 } }))
    expect(trial(60, 20, { secondary: broken }).verdict).toBe('invalid')
  })

  it('stalls a trial once as an extension, twice as a person\'s call', () => {
    const cuts = [cutAt(4, 0, 10), cutAt(5, 1, 40)]
    const first = trial(60, 20, { cuts })
    expect(first).toMatchObject({ verdict: 'stalled', arm: null, by: null })
    expect(first.next).toContain('12 h')
    const again = trial(60, 20, { cuts, extended: true, slopes })
    expect(again).toMatchObject({ verdict: 'stalled', arm: null, by: null })
    expect(again.next).toContain('a person decides')
  })

  it('takes the steeper slope after the extension, unless the slope games leave no verdict', () => {
    expect(trial(5, 20, { extended: true }).arm).toBeNull()
    expect(trial(5, 20, { extended: true, slopes })).toMatchObject({ verdict: 'inconclusive', arm: 'az', by: 'slope' })
    expect(trial(5, 20, { extended: true, slopes: { ...slopes, az: line(1) } }).arm).toBe('ppo')
    for (const verdict of ['incomplete', 'invalid'] as const) {
      expect(trial(5, 20, { extended: true, slopeProblem: { verdict, why: 'x' } })).toMatchObject({ verdict, arm: null, next: 'x' })
    }
    // a head to head that has become clear outranks the slope
    expect(trial(-60, 20, { extended: true, slopes }).arm).toBe('ppo')
  })

  it('says why a set of matchups is not ready', () => {
    const r = (deals: number, errors = 0) => ({ name: 'm', cells: two(0, 10, deals), failures: { games: 4000, errors } })
    const need = { 4: 100, 5: 100 }
    expect(unready([r(100), r(100)], need, false)).toBeNull()
    expect(unready([r(100), r(99)], need, false)).toMatchObject({ verdict: 'incomplete' })
    expect(unready([r(100)], need, true)).toMatchObject({ verdict: 'incomplete' })
    expect(unready([r(100), r(100, 5)], need, false)).toMatchObject({ verdict: 'invalid' })
    expect(unready([r(100, 4)], need, false)).toBeNull()
    // too many failures is said even where it was also stopped
    expect(unready([r(10, 50)], need, true)).toMatchObject({ verdict: 'invalid' })
  })

  it('counts how often intervals hold the truth', () => {
    const c = coverageOf([-30, -10, 0, 10, 30].map(elo => ({ elo, half: 19.6, lo: elo - 19.6, hi: elo + 19.6 })))
    expect(c).toMatchObject({ n: 5, held: 3 })
    expect(c.mean).toBeCloseTo(0, 9)
    expect(c.sd).toBeCloseTo(Math.sqrt(500), 9)
    expect(c.claimed).toBeCloseTo(10, 9)
  })

  it('fits the slope on the last 6 hours only', () => {
    const points = Array.from({ length: 12 }, (_, i) => ({ hour: i + 1, elo: i < 5 ? 500 - i : 100 + 7 * (i + 1), half: 10 }))
    const s = slopeOf(points)!
    expect(s.slope).toBeCloseTo(7, 9)
    expect([s.from, s.to, s.points.length]).toEqual([6, 12, 7])
    expect(s.se).toBeGreaterThan(0.5)
    expect(slopeOf(points.slice(0, 1))).toBeNull()
  })

  it('reads a benchmark only with wins and losses enough at both counts', () => {
    expect(readable([cell(4, 1500, 0, 10, 0.02), cell(5, 1500, 0, 10, 0.02)])).toBe(true)
    expect(readable([cell(4, 1500, 0, 10, 0.012), cell(5, 1500, 0, 10, 0.2)])).toBe(false)
    expect(readable([cell(4, 1500, 0, 10, 0.995), cell(5, 1500, 0, 10, 0.2)])).toBe(false)
    expect(readable([cell(4, 1500, 0, 10, 0.2)])).toBe(false)
    expect(eloOf(0.25, 4)).toBeCloseTo(0, 9)
  })
})
