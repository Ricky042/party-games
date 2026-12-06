// The balance suite's measures (docs/sim.md, "The balance suite"). Pure: rows in (the pool's Row, played with Task.curve for the
// comeback and luck parts), numbers out. Every measure is an `Est` (a value and its standard error) and comes with the plain
// words for what it means for the game, in words.ts. Nothing here plays a game.
//
// Reading guide (the user's three goals):
//   SKILL  skillGap       how much more often the stronger player wins than a fair share (0 = no better than luck, 1 = always)
//          dealLuck       how much of who wins is settled by the deal before any decision differs (replays of one deal)
//          openingExplains how much of who wins the opening hand, the first turn and the Line-Up already tell
//   COMEBACKS comebacks   whether last place at halfway still wins, how often the lead changes, how early it is over
//   STRATEGIES strategies each plan played alone against open play, and which ones are too good or never worth it
//   CARDS     cardTable   each card's strength and how often it is bought when offered (the tuner's, re-exported)
//   HEALTH    health      game length, seat edge, stalls, huge turns
import { COUNT_WEIGHT, Tally, solveRidge } from '../stats'
import type { Row } from '../pool'
import { EARLY, dealOf, statsOf, type CardStat } from '../rebalance/objective'

export interface Est { value: number; se: number; n: number }
const est = (value: number, se: number, n: number): Est => ({ value, se: Number.isFinite(se) ? se : 0, n })

const mean = (a: readonly number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0)
const variance = (a: readonly number[]) => { if (a.length < 2) return 0; const m = mean(a); return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1) }

/** Weigh a per-count estimate the way the user plays (4 and 5 players 40% each, 3 players 15%, 2 players 5%), over the counts present. */
export function byCountHead(per: Record<number, Est>): Est {
  let v = 0, varr = 0, wsum = 0, n = 0
  for (const [k, e] of Object.entries(per)) {
    const w = COUNT_WEIGHT[Number(k)] ?? 0
    if (!w || !e.n) continue
    v += w * e.value; varr += (w * e.se) ** 2; wsum += w; n += e.n
  }
  return wsum ? est(v / wsum, Math.sqrt(varr) / wsum, n) : est(0, 0, 0)
}

const rowsByCount = (rows: readonly Row[]) => {
  const by: Record<number, Row[]> = {}
  for (const r of rows) (by[r.n] ??= []).push(r)
  return by
}

// ---------------------------------------------------------------------------------------------------------------- SKILL

/** The skill gap: how much more often the named bot wins than a fair share, as (share − 1/n) / (1 − 1/n): 0 means it does no
 *  better than chance, 1 means it wins every game. Rows where the bot sat once (the strong bot among weaker ones). */
export function skillGap(rows: readonly Row[], strong: string): { head: Est; byCount: Record<number, Est> } {
  const byCount: Record<number, Est> = {}
  for (const [k, rs] of Object.entries(rowsByCount(rows))) {
    const n = Number(k)
    const x: number[] = []
    for (const r of rs) {
      const seats = r.s.filter(s => s.b === strong)
      if (!seats.length) continue
      // a bot with several seats: its seats' summed share against its share of the table
      const f = seats.length / n
      if (f >= 1) continue
      x.push((seats.reduce((s, q) => s + q.w, 0) - f) / (1 - f))
    }
    if (x.length) byCount[n] = est(mean(x), Math.sqrt(variance(x) / x.length), x.length)
  }
  return { head: byCountHead(byCount), byCount }
}

export interface Shares { /** the deal and the seat */ luck: Est; /** who is playing */ skill: Est; /** the rest: this player in this seat on this deal */ rest: Est }
/** Luck against skill, from deals replayed with the players rotated through every seat (Task.rot; one bot a seat, a Latin square: in
 *  each deal every bot sits in every seat once). The seats' win shares less a fair share split exactly into three parts:
 *    seat effect  = the seat's mean over the rotations: what the deal and the seat give, whoever sits there  → LUCK
 *    player effect = the player's mean over the rotations: how good the player is, wherever they sit        → SKILL
 *    the rest     = this player in this seat on this deal (a good fit, a bad matchup, the bots' own noise)
 *  Each part's share of the total spread (sums of squares over all deals). The standard error is over blocks of deals. */
export function dealShares(rows: readonly Row[]): { head: Shares; byCount: Record<number, Shares>; deals: number } {
  const byCount: Record<number, Shares> = {}
  let deals = 0
  for (const [k, rs] of Object.entries(rowsByCount(rows))) {
    const n = Number(k)
    const groups = new Map<number, Map<number, Row>>()
    for (const r of rs) { if (r.ro === undefined) continue; const m = groups.get(r.g) ?? new Map<number, Row>(); m.set(r.ro, r); groups.set(r.g, m) }
    const parts: [number, number, number][] = []   // per deal: SS luck, SS skill, SS total
    for (const m of groups.values()) {
      if (m.size < n) continue
      const W = Array.from({ length: n }, (_v, seat) => Array.from({ length: n }, (_x, rot) => (m.get(rot)!.s[seat]?.w ?? 0) - 1 / n))
      const seatEff = W.map(row => mean(row))
      const botEff = Array.from({ length: n }, (_v, j) => mean(Array.from({ length: n }, (_x, rot) => W[(j - rot + n * n) % n][rot])))
      const total = W.reduce((s, row) => s + row.reduce((t, v) => t + v * v, 0), 0)
      parts.push([n * seatEff.reduce((s, v) => s + v * v, 0), n * botEff.reduce((s, v) => s + v * v, 0), total])
    }
    if (parts.length < 8) continue
    // variance components from the mean squares (a coin flip gives the seat and the player effects a noise share of their own, which the
    // interaction's mean square measures and takes away): E[MS seat] = σ² + n·σ²seat, likewise the player; MS rest = σ²
    const comp = (ps: [number, number, number][]): [number, number, number] => {
      const D = ps.length, ss = ps.reduce((t, p) => t + p[0], 0), sb = ps.reduce((t, p) => t + p[1], 0), st = ps.reduce((t, p) => t + p[2], 0)
      const mi = Math.max(1e-12, (st - ss - sb) / ((n - 1) ** 2 * D))
      const vs = Math.max(0, (ss / ((n - 1) * D) - mi) / n), vb = Math.max(0, (sb / ((n - 1) * D) - mi) / n)
      const tot = vs + vb + mi
      return [vs / tot, vb / tot, mi / tot]
    }
    const blocks = 8, per = Math.ceil(parts.length / blocks)
    const bs = Array.from({ length: blocks }, (_v, b) => parts.slice(b * per, (b + 1) * per)).filter(x => x.length >= 2)
    const se = (i: 0 | 1 | 2) => Math.sqrt(variance(bs.map(b => comp(b)[i])) / bs.length)
    const [luck, skill, rest] = comp(parts)
    byCount[n] = { luck: est(luck, se(0), parts.length), skill: est(skill, se(1), parts.length), rest: est(rest, se(2), parts.length) }
    deals += parts.length
  }
  const pick = (f: (s: Shares) => Est) => byCountHead(Object.fromEntries(Object.entries(byCount).map(([k, v]) => [k, f(v)])))
  return { head: { luck: pick(s => s.luck), skill: pick(s => s.skill), rest: pick(s => s.rest) }, byCount, deals }
}

/** Gauss-Jordan on a small normal-equation system. */
function solveSmall(A: number[][], b: number[]): number[] {
  const n = b.length
  const M = A.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    ;[M[c], M[p]] = [M[p], M[c]]
    const d = M[c][c] || 1e-9
    for (let j = c; j <= n; j++) M[c][j] /= d
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; if (f) for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j] }
  }
  return M.map(r => r[n])
}

/** Ridge regression fit, then predictions: used for the opening-features R² and for variance reduction. */
export function ridgeFit(X: number[][], y: number[], lambda = 1): (x: number[]) => number {
  const p = X[0]?.length ?? 0
  if (!p) return () => mean(y)
  const my = mean(y), mx = Array.from({ length: p }, (_v, j) => mean(X.map(r => r[j])))
  const A = Array.from({ length: p }, () => new Array<number>(p).fill(0)), b = new Array<number>(p).fill(0)
  X.forEach((r, i) => {
    for (let a = 0; a < p; a++) { b[a] += (r[a] - mx[a]) * (y[i] - my); for (let c = 0; c < p; c++) A[a][c] += (r[a] - mx[a]) * (r[c] - mx[c]) }
  })
  for (let a = 0; a < p; a++) A[a][a] += lambda
  const w = solveSmall(A, b)
  return x => my + w.reduce((s, wj, j) => s + wj * (x[j] - mx[j]), 0)
}

/** What the opening deal explains: the cross-fitted R² of a seat's win share (less a fair share) on its opening (Punches in its first
 *  hand and the next five, its turn position) and the Line-Up it saw first. 0: the opening says nothing; 0.1 would mean a tenth of who
 *  wins is already written when the game starts. */
export function openingExplains(rows: readonly Row[]): { head: Est; byCount: Record<number, Est> } {
  const byCount: Record<number, Est> = {}
  for (const [k, rs] of Object.entries(rowsByCount(rows))) {
    const n = Number(k)
    const X: number[][] = [], y: number[] = [], fold: number[] = []
    for (const r of rs) {
      if (!r.s.every(s => s.op)) continue
      const h1 = r.s.map(s => s.op![0]), h2 = r.s.map(s => s.op![1])
      const m1 = mean(h1), m2 = mean(h2)
      r.s.forEach((s, i) => {
        X.push([h1[i] - m1, h2[i] - m2, ...Array.from({ length: n - 1 }, (_v, j) => (s.pos === j ? 1 : 0) - 1 / n), (r.lu?.[0] ?? 0) * (s.pos === 0 ? 1 : 0)])
        y.push(s.w - 1 / n); fold.push(r.g % 2)
      })
    }
    if (y.length < 200) continue
    let sse = 0, sst = 0
    for (const f of [0, 1]) {
      const tr = X.map((_x, i) => i).filter(i => fold[i] !== f), te = X.map((_x, i) => i).filter(i => fold[i] === f)
      const fit = ridgeFit(tr.map(i => X[i]), tr.map(i => y[i]), 5)
      const mt = mean(tr.map(i => y[i]))
      for (const i of te) { sse += (y[i] - fit(X[i])) ** 2; sst += (y[i] - mt) ** 2 }
    }
    const r2 = sst > 0 ? Math.max(0, 1 - sse / sst) : 0
    byCount[n] = est(r2, Math.sqrt(2 * r2 * (1 - r2) ** 2 / Math.max(1, y.length / 5)), y.length / n)
  }
  return { head: byCountHead(byCount), byCount }
}

// ----------------------------------------------------------------------------------------------------------- COMEBACKS

export interface Comeback {
  /** the win share of the seat that was last at halfway, over a fair share (1 = a fair chance, 0 = never wins) */
  lastAtHalf: Est
  /** the win share of the seat that led at halfway, over a fair share */
  leaderAtHalf: Est
  /** the same at 30% of the game: how much the early lead is worth */
  leaderAt30: Est
  /** times the lead changed hands per game (the final scores count as the last look) */
  leadChanges: Est
  /** how far through the game the eventual winner has led for good (0.5: from halfway; 1: only at the end) */
  decidedAt: Est
  /** with a win-chance curve: the round (as a share of the game) from which the winner's chance stays at 0.8 or more */
  decidedOdds: Est | null
}

/** The seat(s) with the most points and whether it is a clear single leader. */
const topOf = (v: readonly number[]): number => { const m = Math.max(...v); const at = v.map((x, i) => (x === m ? i : -1)).filter(i => i >= 0); return at.length === 1 ? at[0] : -1 }
const lastOf = (v: readonly number[]): number => { const m = Math.min(...v); const at = v.map((x, i) => (x === m ? i : -1)).filter(i => i >= 0); return at.length === 1 ? at[0] : -1 }

/** Comeback measures from the Victory Points by round (rows played with Task.curve). */
export function comebacks(rows: readonly Row[]): { head: Comeback; byCount: Record<number, Comeback> } {
  const per: Record<number, Comeback> = {}
  for (const [k, rs] of Object.entries(rowsByCount(rows))) {
    const n = Number(k)
    const last: number[] = [], lead: number[] = [], lead30: number[] = [], chg: number[] = [], dec: number[] = [], decO: number[] = []
    for (const r of rs) {
      const cv = r.cv
      if (!cv || cv.length < 4) continue
      const fin = r.s.map(s => s.vp)
      const path = [...cv, fin]
      const R = path.length
      const half = path[Math.max(0, Math.floor(R / 2) - 1)], third = path[Math.max(0, Math.floor(R * 0.3) - 1)]
      const l = lastOf(half), t = topOf(half), t3 = topOf(third)
      if (l >= 0) last.push(r.s[l].w * n)
      if (t >= 0) lead.push(r.s[t].w * n)
      if (t3 >= 0) lead30.push(r.s[t3].w * n)
      let changes = 0, prev = -1
      for (const p of path) { const tp = topOf(p); if (tp >= 0) { if (prev >= 0 && tp !== prev) changes += 1; prev = tp } }
      chg.push(changes)
      const win = topOf(fin)
      if (win >= 0) {
        // the last round in which the winner was not (strictly) ahead of everyone else
        let from = 0
        for (let i = 0; i < R; i++) { const ahead = path[i].every((v, j) => j === win || v < path[i][win]); if (!ahead) from = i + 1 }
        dec.push(Math.min(1, from / R))
        if (r.od && r.od.length === cv.length) {
          let f = 0
          for (let i = 0; i < r.od.length; i++) if ((r.od[i][win] ?? 0) < 0.8) f = i + 1
          decO.push(Math.min(1, f / R))
        }
      }
    }
    const se = (a: number[]) => Math.sqrt(variance(a) / Math.max(1, a.length))
    if (last.length) per[n] = {
      lastAtHalf: est(mean(last), se(last), last.length), leaderAtHalf: est(mean(lead), se(lead), lead.length), leaderAt30: est(mean(lead30), se(lead30), lead30.length),
      leadChanges: est(mean(chg), se(chg), chg.length), decidedAt: est(mean(dec), se(dec), dec.length), decidedOdds: decO.length ? est(mean(decO), se(decO), decO.length) : null,
    }
  }
  const pick = (f: (c: Comeback) => Est | null) => byCountHead(Object.fromEntries(Object.entries(per).map(([k, c]) => [k, f(c) ?? est(0, 0, 0)])))
  const anyOdds = Object.values(per).some(c => c.decidedOdds)
  const head: Comeback = {
    lastAtHalf: pick(c => c.lastAtHalf), leaderAtHalf: pick(c => c.leaderAtHalf), leaderAt30: pick(c => c.leaderAt30),
    leadChanges: pick(c => c.leadChanges), decidedAt: pick(c => c.decidedAt), decidedOdds: anyOdds ? pick(c => c.decidedOdds) : null,
  }
  return { head, byCount: per }
}

/** The median win-chance curve of the seat that led / trailed at halfway (for the dashboard): by round share 0..1, 21 points. */
export function oddsCurves(rows: readonly Row[]): { lead: number[]; last: number[]; n: number } {
  const grid = 21
  const leadA: number[][] = Array.from({ length: grid }, () => []), lastA: number[][] = Array.from({ length: grid }, () => [])
  let n = 0
  for (const r of rows) {
    if (!r.od || r.od.length < 4) continue
    const R = r.od.length
    const half = r.cv![Math.max(0, Math.floor((R + 1) / 2) - 1)] ?? r.od[0]
    const t = topOf(half), l = lastOf(half)
    if (t < 0 || l < 0) continue
    n += 1
    for (let g = 0; g < grid; g++) {
      const i = Math.min(R - 1, Math.round((g / (grid - 1)) * (R - 1)))
      leadA[g].push(r.od[i][t]); lastA[g].push(r.od[i][l])
    }
  }
  const med = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
  return { lead: leadA.map(med), last: lastA.map(med), n }
}

// -------------------------------------------------------------------------------------------------------------- CARDS

export type { CardStat }
/** Each main-deck card's strength (its early-buy lift, shrunk), how often it is bought when it is a legal, affordable buy, and the offers. */
export function cardTable(rows: readonly Row[]): Record<string, CardStat> {
  return statsOf(rows.map(r => dealOf(r)))
}

export interface CardLock { id: string; early: number; lock: number; se: number }
/** Does buying a card early lock the game in? For each card: how much earlier a game is decided (as a share of the game) when some
 *  seat bought it in its first EARLY turns than when nobody did. Positive = games with it bought early are over sooner. */
export function cardLock(rows: readonly Row[], minGames = 40): CardLock[] {
  const withIt = new Map<string, number[]>(), without = new Map<string, number[]>(), all: number[] = []
  const decided = (r: Row): number | null => {
    const cv = r.cv
    if (!cv || cv.length < 4) return null
    const fin = r.s.map(s => s.vp), win = topOf(fin)
    if (win < 0) return null
    const path = [...cv, fin]
    let from = 0
    for (let i = 0; i < path.length; i++) if (!path[i].every((v, j) => j === win || v < path[i][win])) from = i + 1
    return Math.min(1, from / path.length)
  }
  const per = rows.map(r => ({ d: decided(r), ids: new Set(r.s.flatMap(s => (s.st?.buys ?? []).filter(([t]) => t <= EARLY).map(([, id]) => id))) }))
  for (const p of per) if (p.d !== null) all.push(p.d)
  const ids = new Set(per.flatMap(p => [...p.ids]))
  for (const id of ids) {
    for (const p of per) { if (p.d === null) continue; const m = p.ids.has(id) ? withIt : without; const a = m.get(id) ?? []; a.push(p.d); m.set(id, a) }
  }
  const out: CardLock[] = []
  for (const id of ids) {
    const a = withIt.get(id) ?? [], b = without.get(id) ?? []
    if (a.length < minGames || b.length < minGames) continue
    out.push({ id, early: a.length, lock: mean(b) - mean(a), se: Math.sqrt(variance(a) / a.length + variance(b) / b.length) })
  }
  return out.sort((x, y) => y.lock - x.lock)
}

// ----------------------------------------------------------------------------------------------------------- STRATEGIES

export interface StrategyLine { name: string; lift: number; lo: number; hi: number; games: number; flag: 'dominant' | 'unviable' | 'ok' }
/** Each named strategy's win lift (win share × players; 1 is even) against open play, with the flags: DOMINANT when even the low end
 *  of its range beats a fair share by 5% and the point by 15%; UNVIABLE when even the high end is under 95% and the point under 85%. */
export function strategies(rows: readonly Row[], names?: readonly string[]): StrategyLine[] {
  const by: Record<string, Tally> = {}
  for (const r of rows) for (const s of r.s) { if (names && !names.includes(s.b)) continue; (by[s.b] ??= new Tally()).add(r.n, s.w) }
  return Object.entries(by).map(([name, t]) => {
    const l = t.lift()
    const flag = l.lo > 1.05 && l.headline > 1.15 ? 'dominant' as const : l.hi < 0.95 && l.headline < 0.85 ? 'unviable' as const : 'ok' as const
    return { name, lift: l.headline, lo: l.lo, hi: l.hi, games: l.games, flag }
  }).sort((a, b) => b.lift - a.lift)
}

/** The round-robin matrix: lift of row-strategy against column-strategy, from rows where exactly those two (and nobody else) sat with
 *  the other seats open. Cell [a][b] is a's lift in games where both a and b sat. A strategy that beats every other is "BEATS-ALL". */
export function roundRobin(rows: readonly Row[], names: readonly string[]): { names: string[]; lift: number[][]; games: number[][]; beatsAll: string[] } {
  const k = names.length
  const sum = Array.from({ length: k }, () => new Array<number>(k).fill(0)), cnt = Array.from({ length: k }, () => new Array<number>(k).fill(0))
  for (const r of rows) {
    const at = names.map(nm => r.s.findIndex(s => s.b === nm))
    for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) {
      if (a === b || at[a] < 0 || at[b] < 0) continue
      sum[a][b] += r.s[at[a]].w * r.n; cnt[a][b] += 1
    }
  }
  const lift = sum.map((row, a) => row.map((s, b) => (cnt[a][b] ? s / cnt[a][b] : NaN)))
  const beatsAll = names.filter((_nm, a) => lift[a].every((v, b) => b === a || (Number.isFinite(v) && v > 1)))
  return { names: [...names], lift, games: cnt, beatsAll }
}

// ---------------------------------------------------------------------------------------------------------------- HEALTH

export interface Health {
  rounds: Est
  /** seat edge by turn position: lift of the seat that went 1st, 2nd…; 1 is fair */
  seatLift: Record<number, number[]>
  /** the largest gap of any position from fair, over counts (0 is perfectly even) */
  seatSkew: Est
  stalls: Est
  /** share of seats with a 25+ Power or 15+ draws turn */
  bigTurns: Est
  /** the most cards any seat drew in one turn, 99th percentile over games */
  drawsP99: number
}

export function health(rows: readonly Row[]): Health {
  const rounds: Record<number, Est> = {}, seatLift: Record<number, number[]> = {}, skew: Record<number, Est> = {}
  const stalls: number[] = [], big: number[] = [], draws: number[] = []
  for (const [k, rs] of Object.entries(rowsByCount(rows))) {
    const n = Number(k)
    const rd = rs.map(r => r.turns / n)
    rounds[n] = est(mean(rd), Math.sqrt(variance(rd) / rd.length), rd.length)
    const lifts = Array.from({ length: n }, (_v, p) => rs.map(r => (r.s.find(s => s.pos === p)?.w ?? 0) * n))
    seatLift[n] = lifts.map(mean)
    const worst = lifts.map(a => Math.abs(mean(a) - 1))
    const wi = worst.indexOf(Math.max(...worst))
    skew[n] = est(worst[wi], Math.sqrt(variance(lifts[wi]) / lifts[wi].length), rs.length)
    for (const r of rs) {
      stalls.push(r.end === 'stall' || r.end === 'error' ? 1 : 0)
      const d = dealOf(r); big.push(d.big)
      for (const s of r.s) if (s.st) draws.push(s.st.peakDraws)
    }
  }
  const se1 = (a: number[]) => est(mean(a), Math.sqrt(variance(a) / Math.max(1, a.length)), a.length)
  draws.sort((a, b) => a - b)
  return { rounds: byCountHead(rounds), seatLift, seatSkew: byCountHead(skew), stalls: se1(stalls), bigTurns: se1(big), drawsP99: draws.length ? draws[Math.floor(draws.length * 0.99)] : 0 }
}

// Exposed for the tests
export const _internals = { solveSmall, variance, mean, solveRidge }
