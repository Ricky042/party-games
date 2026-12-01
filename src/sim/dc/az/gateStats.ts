// War of Light "az" (docs/az.md, S10): the statistics of the evaluations and their verdicts. Pure, tested.
//
// Every game seats one side (the guest) at seat k = g % players against a table of players − 1 copies of another, and
// gives the guest's win share (a tie shares it). Elo is eloOf (sim/dc/ml/evalStats.ts): 400 · log10(s / o), where
// o = (1 − s) / (players − 1) is an opponent seat's share. So it is the rating difference between one seat of the guest
// and each of players − 1 equal seats of the table under which the guest's share would be s: at 2 players the usual Elo,
// at 4 and 5 the same one-seat-against-the-rest reading. It is a measure of these two against each other at these
// tables, not a ladder: it needn't add up across opponents, and the guest of A at B's table needn't mirror the guest of
// B at A's.
//
// Three designs, each over deals (g) with the same seat and cards in every game of a deal:
//   solo    the guest's games alone (the panel): its share against the fair 1 / players.
//   ref     the gate: also the all-champion game of the same deal. The champion's share at seat k averages exactly
//           1 / players, so what the two games share (the deal's and the seat's luck) is taken out of the guest's share:
//           s = mean(a − c · (b − 1/p)), c the least-squares coefficient cov(a, b) / var(b) kept in [0, 1]. c = 1 is the
//           plain paired difference, c = 0 the guest's games alone; the fitted one is never wider than either. Two equal
//           sides play the same game, so c = 1 and the estimate is exactly fair.
//   mirror  both directions (the trial): A the guest at B's table and B the guest at A's. Elo of A over B =
//           (Elo(A as guest) − Elo(B as guest)) / 2, its interval by the delta method with the two directions'
//           covariance. Two equal sides read exactly 0.
// Intervals are 95%, the normal one on the mean share carried through eloOf's slope.
// A game ended at a cap is scored by the rules as it stands. Where more than CUT_LIMIT of the games of one direction (one
// variant, at one count) end so, the gate and the trial give no crown, pass or fail: `stalled`.
import { eloOf } from '../ml/evalStats'

export type Design = 'solo' | 'ref' | 'mirror'
/** The games of a deal, by variant: which side is the guest and which fills the table. */
export const VARIANTS: Record<Design, readonly (readonly ['a' | 'b', 'a' | 'b'])[]> = {
  solo: [['a', 'b']],
  ref: [['a', 'b'], ['b', 'b']],
  mirror: [['a', 'b'], ['b', 'a']],
}

/** The counts' weights: the training mix (champion gate, panel, head to head), and the trial's two counts. */
export const MIX_WEIGHTS: Readonly<Record<number, number>> = { 2: 0.05, 3: 0.05, 4: 0.45, 5: 0.45 }
export const TRIAL_WEIGHTS: Readonly<Record<number, number>> = { 4: 0.5, 5: 0.5 }

const Z = 1.96
export const GATE_DEALS: Readonly<Record<number, number>> = { 4: 3000, 5: 3000, 2: 300, 3: 300 }
/** no count may be worse than this: its lower bound at 4p and 5p, its estimate at the counts below */
export const GATE_FLOOR = -30
/** the counts the floor reads by their estimate: at 300 deals their intervals are about 39 Elo a side, so a floor on the
 *  lower bound would ask the candidate to be shown ahead there */
export const FLOOR_ON_ESTIMATE: readonly number[] = [2, 3]
/** the deals of a count whose two games must differ in the guest's share, at 4p and 5p, before a candidate is crowned: the
 *  interval of a difference seen in a handful of deals means little */
export const GATE_DIFFER = 30
export const GATE_DIFFER_AT: readonly number[] = [4, 5]
/** the share of one direction's games ended at a cap, at one count, past which a gate or a trial is `stalled` */
export const CUT_LIMIT = 0.25
export const PANEL_DEALS: Readonly<Record<number, number>> = { 4: 1500, 5: 1500, 2: 250, 3: 250 }
export const TRIAL_DEALS: Readonly<Record<number, number>> = { 4: 2000, 5: 2000 }
export const TRIAL_PASS = 30
export const SLOPE_HOURS = 6
/** the wins and the losses (in shares) a cell needs before its Elo says enough to fit a slope on */
export const READABLE = 20
/** failed games, of all played, past which a verdict isn't given */
export const MAX_ERRORS = 0.001

const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
/** the sample covariance (n − 1) */
function cov(a: readonly number[], b: readonly number[]): number {
  const n = a.length
  if (n < 2) return 0
  const ma = mean(a), mb = mean(b)
  let s = 0
  for (let i = 0; i < n; i++) s += (a[i] - ma) * (b[i] - mb)
  return s / (n - 1)
}

/** Elo's slope in the share. */
const slopeAt = (s: number) => 400 / (Math.LN10 * s * (1 - s))

/** A mean share ready for eloOf: one that is nothing or everything is taken as half a win (or loss) in n, its variance
 *  that of such a share, so the interval stays wide and the Elo is a bound (`edge`). */
function held(share: number, variance: number, n: number): { s: number; v: number; edge: boolean } {
  const floor = n ? 0.5 / n : 0.5
  if (share >= floor && share <= 1 - floor) return { s: share, v: variance, edge: false }
  const s = Math.min(1 - floor, Math.max(floor, share))
  return { s, v: Math.max(variance, s * (1 - s)), edge: true }
}

/** A share's Elo with its interval. */
export interface Reading { share: number; elo: number; half: number; lo: number; hi: number; edge: boolean }

function reading(share: number, variance: number, n: number, players: number): Reading {
  if (!n) return { share: 0, elo: 0, half: Infinity, lo: -Infinity, hi: Infinity, edge: true }
  const { s, v, edge } = held(share, variance, n)
  const elo = eloOf(s, players)
  const half = Z * slopeAt(s) * Math.sqrt(v / n)
  return { share, elo, half, lo: elo - half, hi: elo + half, edge }
}

/** The guest's games read alone, against the fair share. */
export const solo = (a: readonly number[], players: number): Reading => reading(mean(a), cov(a, a), a.length, players)

/** One player count of a matchup. `share` is the design's estimate of the guest's share (mirror: A's as a guest). */
export interface Cell extends Reading {
  design: Design
  players: number
  /** deals counted (every variant played and none failed) */
  deals: number
  fair: number
  /** side A as the guest at B's table, its games alone */
  guest: Reading
  /** ref: the all-B game's share at the same seat; the plain paired difference; the coefficient used */
  ref?: { share: number; paired: Reading; c: number }
  /** mirror: side B as the guest at A's table, its games alone */
  other?: Reading
  /** the correlation of a deal's two games (0 where either never varies) */
  corr?: number
  /** ref: the deals whose two games gave the seat different shares */
  differ?: number
}

/** `a` and `b`: the two variants' shares by deal, in the same order (b empty for solo). */
export function cellOf(design: Design, players: number, a: readonly number[], b: readonly number[] = []): Cell {
  const n = a.length, fair = 1 / players
  const guest = solo(a, players)
  const base = { design, players, deals: n, fair, guest }
  if (design === 'solo') return { ...base, ...guest }
  if (b.length !== n) throw new Error(`az: ${n} games against ${b.length}`)
  const va = cov(a, a), vb = cov(b, b), ab = cov(a, b)
  const corr = va > 0 && vb > 0 ? ab / Math.sqrt(va * vb) : 0
  if (design === 'ref') {
    // two sides that played every deal alike are level, however few the deals (and even where b never varies)
    const alike = n > 0 && a.every((x, i) => x === b[i])
    const c = alike ? 1 : vb > 0 ? Math.min(1, Math.max(0, ab / vb)) : 0
    const used = a.map((x, i) => x - c * (b[i] - fair))
    const diff = a.map((x, i) => fair + x - b[i])
    return {
      ...base, ...reading(mean(used), cov(used, used), n, players),
      ref: { share: mean(b), paired: reading(mean(diff), cov(diff, diff), n, players), c }, corr,
      differ: a.reduce((t, x, i) => t + (x !== b[i] ? 1 : 0), 0),
    }
  }
  const other = solo(b, players)
  if (!n) return { ...base, ...guest, other, corr }
  const x = held(mean(a), va, n), y = held(mean(b), vb, n)
  const j1 = slopeAt(x.s), j2 = slopeAt(y.s)
  // a side at an edge has no covariance worth the name: its stand-in variance stands alone
  const shared = x.edge || y.edge ? 0 : ab
  const variance = Math.max(0, j1 * j1 * x.v + j2 * j2 * y.v - 2 * j1 * j2 * shared) / (4 * n)
  const elo = (eloOf(x.s, players) - eloOf(y.s, players)) / 2
  const half = Z * Math.sqrt(variance)
  return { ...base, share: guest.share, elo, half, lo: elo - half, hi: elo + half, edge: x.edge || y.edge, other, corr }
}

export interface Pooled {
  elo: number
  half: number
  lo: number
  hi: number
  /** the counts pooled, and those with a weight that have no deals (the weights left over are scaled up) */
  counts: number[]
  missing: number[]
}

/** The counts as one Elo: the weighted mean, the intervals summed as independent errors. */
export function weighted(cells: readonly Cell[], weights: Readonly<Record<number, number>> = MIX_WEIGHTS): Pooled {
  const used = cells.filter(c => c.deals > 0 && (weights[c.players] ?? 0) > 0)
  const missing = Object.keys(weights).map(Number).filter(p => weights[p] > 0 && !used.some(c => c.players === p))
  const total = used.reduce((t, c) => t + weights[c.players], 0)
  if (!total) return { elo: 0, half: Infinity, lo: -Infinity, hi: Infinity, counts: [], missing }
  const elo = used.reduce((t, c) => t + weights[c.players] * c.elo, 0) / total
  const half = Math.sqrt(used.reduce((t, c) => t + (weights[c.players] * c.half) ** 2, 0)) / total
  return { elo, half, lo: elo - half, hi: elo + half, counts: used.map(c => c.players), missing }
}

/** The normal distribution's cumulative share (Abramowitz and Stegun 26.2.17; error under 1e-7). */
export function normalCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x))
  const tail = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return x >= 0 ? 1 - tail : tail
}

/** The counts with fewer deals than `need` asks for, the failed deals counted as played. */
function short(cells: readonly Cell[], need: Readonly<Record<number, number>>, failed: Readonly<Record<number, number>>): number[] {
  return Object.keys(need).map(Number).filter(p => need[p] > 0 && (cells.find(c => c.players === p)?.deals ?? 0) + (failed[p] ?? 0) < need[p])
}

export interface Failures { games: number; errors: number; /** failed deals by player count */ deals?: Readonly<Record<number, number>> }

export const overLimit = (f: Failures) => f.errors > MAX_ERRORS * f.games

/** The games of one direction (a variant of the design: who is the guest) at one count, and those ended at a cap. */
export interface CutRate { players: number; variant: number; direction: string; games: number; cut: number; rate: number }

/** The directions over the limit. */
export const stalledAt = (cuts: readonly CutRate[]): CutRate[] => cuts.filter(c => c.games > 0 && c.cut > CUT_LIMIT * c.games)

const cutWords = (c: CutRate) => `${c.players}p, ${c.direction}: ${c.cut} of ${c.games} games cut off (${(100 * c.rate).toFixed(0)}%, over ${100 * CUT_LIMIT}%)`

/** Why a set of matchups gives no reading yet: too many failed games in one ('invalid'), a STOP file or deals still to
 *  play ('incomplete'); null: all there. A failed deal counts as played. */
export function unready(
  readings: readonly { name: string; cells: readonly Cell[]; failures: Failures }[], need: Readonly<Record<number, number>>, stopped: boolean,
): { verdict: 'incomplete' | 'invalid'; why: string } | null {
  const failing = readings.filter(r => overLimit(r.failures))
  if (failing.length) return { verdict: 'invalid', why: `too many games failed (${failing.map(r => `${r.name}: ${r.failures.errors} of ${r.failures.games}`).join(', ')}): find out why and run it again` }
  if (stopped) return { verdict: 'incomplete', why: 'stopped by a STOP file: take it away and run the same command again' }
  const lacking = readings.filter(r => short(r.cells, need, r.failures.deals ?? {}).length)
  if (lacking.length) return { verdict: 'incomplete', why: `not every deal has been played (${lacking.map(r => r.name).slice(0, 6).join(', ')}): run the same command again` }
  return null
}

export interface GateVerdict {
  /** 'incomplete': fewer deals than the gate asks; 'invalid': too many games failed; 'stalled': too many ended at a cap */
  verdict: 'crown' | 'keep' | 'stalled' | 'incomplete' | 'invalid'
  /** what the rule says on the games there are, whatever the verdict */
  would: 'crown' | 'keep' | 'stalled'
  weighted: Pooled
  /** the counts under the floor */
  under: number[]
  /** the counts with fewer than GATE_DIFFER deals differing (of those that need them) */
  alike: number[]
  /** the directions over the cut-off limit */
  stalled: CutRate[]
  reasons: string[]
}

const f0 = (x: number) => (Number.isFinite(x) ? `${x >= 0 ? '+' : ''}${x.toFixed(1)}` : String(x))

/** What the floor reads at a count: the estimate at 2p and 3p, the lower bound at 4p and 5p. */
const floorReads = (c: Cell) => (FLOOR_ON_ESTIMATE.includes(c.players) ? c.elo : c.lo)

/** The champion rule: crown if the weighted lower bound is above 0, no count is under -30 (its lower bound at 4p and 5p,
 *  its estimate at 2p and 3p) and at least GATE_DIFFER deals differ at each of 4p and 5p. No crown or keep where more
 *  than CUT_LIMIT of a direction's games ended at a cap. */
export function gateVerdict(cells: readonly Cell[], o: { failures?: Failures; need?: Readonly<Record<number, number>>; cuts?: readonly CutRate[] } = {}): GateVerdict {
  const failures = o.failures ?? { games: 0, errors: 0 }
  const all = weighted(cells, MIX_WEIGHTS)
  const under = cells.filter(c => c.deals > 0 && !(floorReads(c) >= GATE_FLOOR)).map(c => c.players)
  const alike = GATE_DIFFER_AT.filter(p => (cells.find(c => c.players === p)?.differ ?? 0) < GATE_DIFFER)
  const stalled = stalledAt(o.cuts ?? [])
  const would = stalled.length ? 'stalled' : all.lo > 0 && !under.length && !alike.length && !all.missing.length ? 'crown' : 'keep'
  const reasons: string[] = stalled.map(cutWords)
  reasons.push(`weighted lower bound ${f0(all.lo)} ${all.lo > 0 ? 'is' : 'is not'} above 0`)
  for (const p of under) {
    const c = cells.find(x => x.players === p)!
    reasons.push(`${p}p ${FLOOR_ON_ESTIMATE.includes(p) ? 'estimate' : 'lower bound'} ${f0(floorReads(c))} is under ${GATE_FLOOR}`)
  }
  for (const p of alike) reasons.push(`only ${cells.find(c => c.players === p)?.differ ?? 0} deals differ at ${p}p (${GATE_DIFFER} needed)`)
  const lacking = short(cells, o.need ?? GATE_DEALS, failures.deals ?? {})
  let verdict: GateVerdict['verdict'] = would
  if (overLimit(failures)) { verdict = 'invalid'; reasons.push(`${failures.errors} of ${failures.games} games failed`) }
  else if (lacking.length || all.missing.length) { verdict = 'incomplete'; reasons.push(`fewer deals than the gate asks at ${[...new Set([...lacking, ...all.missing])].map(p => `${p}p`).join(', ')}`) }
  return { verdict, would, weighted: all, under, alike, stalled, reasons }
}

/** The chance the rule crowns a candidate that is truly `delta` Elo up at every count, were its intervals as wide as
 *  these (normal estimates; the weighted bound and each count's floor taken as independent, so approximate; the cut-off
 *  limit and the differing deals left out). */
export function crownChance(cells: readonly Cell[], delta: number): number {
  const all = weighted(cells, MIX_WEIGHTS)
  /** the chance an estimate with this half-width lands above `bar` */
  const over = (bar: number, half: number) => (half > 0 ? normalCdf((delta - bar) / (half / Z)) : delta > bar ? 1 : 0)
  // a lower bound clears its bar when the estimate clears the bar by the half-width
  return cells.filter(c => c.deals > 0).reduce(
    (p, c) => p * over(GATE_FLOOR + (FLOOR_ON_ESTIMATE.includes(c.players) ? 0 : c.half), c.half),
    over(all.half, all.half))
}

export interface Milestone { hour: number; elo: number; half: number }
export interface Slope { slope: number; se: number; from: number; to: number; points: Milestone[] }

/** The least-squares Elo an hour over the milestones of the last `hours` hours (null: fewer than two). `se` takes the
 *  points' errors as independent; they are measured on the same deals, so it is a rough guide. */
export function slopeOf(points: readonly Milestone[], hours = SLOPE_HOURS): Slope | null {
  const last = Math.max(...points.map(p => p.hour))
  const used = points.filter(p => p.hour >= last - hours - 1e-9).sort((a, b) => a.hour - b.hour)
  const x = used.map(p => p.hour), xm = mean(x), sxx = x.reduce((t, v) => t + (v - xm) ** 2, 0)
  if (used.length < 2 || !(sxx > 0)) return null
  const slope = used.reduce((t, p) => t + (p.hour - xm) * p.elo, 0) / sxx
  const se = Math.sqrt(used.reduce((t, p) => t + ((p.hour - xm) * p.half / Z) ** 2, 0)) / sxx
  return { slope, se, from: used[0].hour, to: used[used.length - 1].hour, points: used }
}

/** Whether every count of a benchmark reading says enough: READABLE wins and losses (in shares) at each. */
export function readable(cells: readonly Cell[], counts: readonly number[] = [4, 5], least = READABLE): boolean {
  return counts.every(p => {
    const c = cells.find(x => x.players === p)
    if (!c || !c.deals) return false
    const won = c.guest.share * c.deals
    return won >= least && c.deals - won >= least
  })
}

/** A secondary reading of the trial (the arms' best moves; both with search): it can withhold a verdict, never give one,
 *  and not even that when its own games are over the cut-off limit (`cuts`). */
export interface Secondary { name: string; cells: readonly Cell[]; failures?: Failures; need: Readonly<Record<number, number>>; cuts?: readonly CutRate[] }

export interface TrialVerdict {
  /** the head to head's: pass (AZ), fail (PPO clearly ahead), inconclusive, stalled; or no verdict yet */
  verdict: 'pass' | 'fail' | 'inconclusive' | 'stalled' | 'incomplete' | 'invalid'
  /** the arm the long run takes, when it is decided, and by what */
  arm: 'az' | 'ppo' | null
  by: 'head to head' | 'slope' | null
  /** AZ - PPO, the primary reading (both arms sampling their own policy) */
  weighted: Pooled
  secondary: { name: string; weighted: Pooled }[]
  /** why a pass or a fail was withheld */
  withheld?: string
  /** the directions of the primary reading over the cut-off limit */
  stalled: CutRate[]
  slopes?: { az: Slope; ppo: Slope; against: string }
  next: string
}

export interface TrialOptions {
  extended?: boolean
  slopes?: TrialVerdict['slopes']
  /** why the slope games leave the trial without a verdict */
  slopeProblem?: { verdict: 'incomplete' | 'invalid'; why: string }
  failures?: Failures
  need?: Readonly<Record<number, number>>
  /** the primary reading's cut-off rates */
  cuts?: readonly CutRate[]
  secondary?: readonly Secondary[]
}

/** The trial's rule (docs/az.md, S11), `cells` AZ against PPO in both directions with both sampling their own policy:
 *    stalled  more than CUT_LIMIT of a direction's games ended at a cap: as inconclusive the first time; the second, a
 *             person decides (no arm taken)
 *    pass     AZ - PPO >= +30 Elo with the 95% lower bound above 0, and no secondary reading significantly negative
 *    fail     PPO clearly ahead (the 95% upper bound under 0), and no secondary reading significantly positive
 *    else     inconclusive: both arms 12 h more, once; after that (`extended`) the arm whose benchmark climbed faster over
 *             the last 6 h is taken
 *  Without a complete secondary reading there is no verdict. */
export function trialVerdict(cells: readonly Cell[], o: TrialOptions = {}): TrialVerdict {
  const all = weighted(cells, TRIAL_WEIGHTS)
  const failures = o.failures ?? { games: 0, errors: 0 }
  const secondary = o.secondary ?? []
  const readings = secondary.map(x => ({ name: x.name, weighted: weighted(x.cells, TRIAL_WEIGHTS) }))
  const base = { arm: null, by: null, weighted: all, secondary: readings, stalled: stalledAt(o.cuts ?? []) } as const
  const bad = [failures, ...secondary.map(x => x.failures ?? { games: 0, errors: 0 })].find(overLimit)
  if (bad) return { ...base, verdict: 'invalid', next: `${bad.errors} of ${bad.games} games failed: find out why and run it again` }
  const unfinished = short(cells, o.need ?? TRIAL_DEALS, failures.deals ?? {}).length > 0 || all.missing.length > 0 || !secondary.length
    || secondary.some((x, i) => short(x.cells, x.need, x.failures?.deals ?? {}).length > 0 || readings[i].weighted.missing.length > 0)
  if (unfinished) return { ...base, verdict: 'incomplete', next: 'play the rest of the deals, those of the secondary readings too (run the same command again)' }
  const extend = 'extend both arms by 12 h, once, then run this again with --extended and the hourly milestones (a new --out)'
  if (base.stalled.length) {
    return { ...base, verdict: 'stalled', next: o.extended ? 'stalled again after the extension: no arm is taken, a person decides' : extend }
  }
  const lead = all.elo >= TRIAL_PASS && all.lo > 0 ? 'pass' : all.hi < 0 ? 'fail' : null
  // a secondary reading significantly the other way; one whose games mostly looped says nothing about play
  const against = lead && readings.find((x, i) => !stalledAt(secondary[i].cuts ?? []).length && (lead === 'pass' ? x.weighted.hi < 0 : x.weighted.lo > 0))
  if (lead === 'pass' && !against) return { ...base, verdict: 'pass', arm: 'az', by: 'head to head', next: 'the long run is AZ' }
  if (lead === 'fail' && !against) return { ...base, verdict: 'fail', arm: 'ppo', by: 'head to head', next: 'report; the long run is PPO on the v5 stack' }
  const held = against ? { withheld: `a ${lead} is withheld: the ${against.name} reading says the opposite (${f0(against.weighted.elo)} [${f0(against.weighted.lo)}, ${f0(against.weighted.hi)}])` } : {}
  if (!o.extended) return { ...base, ...held, verdict: 'inconclusive', next: extend }
  if (o.slopeProblem) return { ...base, ...held, verdict: o.slopeProblem.verdict, next: o.slopeProblem.why }
  const s = o.slopes
  if (!s) return { ...base, ...held, verdict: 'inconclusive', next: 'no benchmark slope could be fitted (no opponent readable at every milestone): undecided, a person decides' }
  const arm = s.az.slope > s.ppo.slope ? 'az' : 'ppo'
  const gap = Math.abs(s.az.slope - s.ppo.slope), noise = Z * Math.hypot(s.az.se, s.ppo.se)
  return {
    ...base, ...held, verdict: 'inconclusive', arm, by: 'slope', slopes: s,
    next: `the long run is ${arm.toUpperCase()} by the steeper slope against ${s.against}${gap < noise ? ' (the two slopes are within each other\'s noise)' : ''}`,
  }
}

/** How a set of readings of one true value behaved: the intervals that hold it, and the estimates' own spread against the
 *  spread their intervals claim. */
export interface Coverage { n: number; held: number; mean: number; sd: number; claimed: number }
export function coverageOf(readings: readonly { elo: number; half: number; lo: number; hi: number }[], truth = 0): Coverage {
  const xs = readings.map(r => r.elo)
  return {
    n: readings.length,
    held: readings.filter(r => r.lo - 1e-9 <= truth && truth <= r.hi + 1e-9).length,
    mean: mean(xs), sd: Math.sqrt(cov(xs, xs)), claimed: Math.sqrt(mean(readings.map(r => (r.half / Z) ** 2))),
  }
}
