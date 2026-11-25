// The league's rules and its progress page (the lab's `lineages` stage: leagueRun.ts). Pure: no files, no games.
//   Several lineages, each pushed at first toward its own plan (plans.ts), explore together at shared tables; each
//   gates its own candidates (a sequential test that stops as soon as it is sure); exploiters are trained to beat the
//   leader and join the opponents; every few rounds the lineages play each other and get a rating.
import { mix, mulberry32 } from '../../utils/dc/bots/rng'
import type { LiftLite } from './climb'
import type { Row } from './pool'

export interface ChampRef { id: string; file: string; round: number; yard?: LiftLite }
export interface LineageState {
  id: string
  plan: string
  born: number
  champion: string
  champs: ChampRef[]
  /** the first round whose explore data counts toward this champion's fit */
  tenureFrom: number
  /** gates held (the age that sets the plan's bias) */
  gates: number
  /** crosses in a row well below the leader with no bias left */
  below: number
  dormant?: number
}
export interface ExploiterState {
  id: string
  /** the lineage whose leader it was trained against */
  target: string
  plan: string
  born: number
  /** its current model file */
  file: string
  gens: number
  fails: number
  status: 'training' | 'active' | 'retired' | 'abandoned'
  best?: LiftLite
}
export interface GateRec { verdict: 'promoted' | 'rejected:gate' | 'rejected:hof' | 'rejected:exploit'; headline: number; se: number; keys: number; llr: number; newChampion?: string; hof?: LiftLite; exploit?: { id: string; diff: number; se: number }[]; yard?: LiftLite; moved?: Record<string, [number, number]>; bias: number }
export interface RoundRecord {
  round: number
  at: string
  minutes: number
  explore: { games: number; seats: Record<string, number>; decisions: Record<string, number>; /** average final score of each lineage's explore seats, and the shipped Expert's ('Expert') */ vp?: Record<string, number> }
  gates: Record<string, GateRec>
  exploiter?: { id: string; verdict: string; alone?: LiftLite }
  cross?: { elo: Record<string, number>; field: Record<string, LiftLite>; leader: string; games: number }
  /** whole-game plans in explore: the committed seat's lift */
  plans?: Record<string, LiftLite>
  leader: string
}

// ── the gate: a sequential probability ratio test on the lift (normal approximation, as chess engine testers use) ──

export const SPRT = { mu0: 1, mu1: 1.05, alpha: 0.025, beta: 0.2, minKeys: 200, maxKeys: 1600, minLift: 1.02 }
export function sprt(l: { headline: number; se: number }, keys: number, o = SPRT): { llr: number; verdict: 'pass' | 'fail' | 'more' } {
  const se = Math.max(1e-6, l.se)
  const llr = ((l.headline - o.mu0) ** 2 - (l.headline - o.mu1) ** 2) / (2 * se * se)
  const up = Math.log((1 - o.beta) / o.alpha), down = Math.log(o.beta / (1 - o.alpha))
  const round = +llr.toFixed(3)
  if (keys >= o.maxKeys) return { llr: round, verdict: l.headline - 2.24 * se > 1 && l.headline >= o.minLift ? 'pass' : 'fail' }
  if (keys < o.minKeys) return { llr: round, verdict: 'more' }
  if (llr >= up) return { llr: round, verdict: l.headline >= o.minLift ? 'pass' : 'more' }
  if (llr <= down) return { llr: round, verdict: 'fail' }
  return { llr: round, verdict: 'more' }
}

// ── ratings from cross-play ──

/** Bradley-Terry strengths from pairwise wins (w[i][j]: times i beat j), as Elo with the anchor at 0. Each entrant gets a
 *  virtual win and loss against the anchor, so one that never wins stays finite. */
export function bradleyTerry(w: number[][], anchor: number, iters = 300): number[] {
  const n = w.length
  const W = w.map(r => [...r])
  for (let i = 0; i < n; i++) if (i !== anchor) { W[i][anchor] += 1; W[anchor][i] += 1 }
  let p = Array.from({ length: n }, () => 1)
  for (let it = 0; it < iters; it++) {
    const next = p.map((pi, i) => {
      let wins = 0, den = 0
      for (let j = 0; j < n; j++) if (j !== i) { wins += W[i][j]; const nij = W[i][j] + W[j][i]; if (nij) den += nij / (pi + p[j]) }
      return den ? Math.max(1e-9, wins / den) : pi
    })
    const a = next[anchor]
    p = next.map(x => x / a)
  }
  return p.map(x => +(400 * Math.log10(x)).toFixed(1))
}

/** pairwise wins from rows: i beat j when i's share was larger (a shared win is half each) */
export function pairWins(rows: Row[], labels: string[]): number[][] {
  const at = new Map(labels.map((l, i) => [l, i]))
  const w = labels.map(() => labels.map(() => 0))
  for (const r of rows) for (const a of r.s) for (const b of r.s) {
    const i = at.get(a.b), j = at.get(b.b)
    if (i === undefined || j === undefined || i === j || a === b) continue
    if (a.w > b.w) w[i][j] += 1
    else if (a.w === b.w && a.w > 0) w[i][j] += 0.5
  }
  return w
}

// ── explore tables ──

export const seatLabel = (r: Row, pid: string): string | undefined => r.s[Number(pid.slice(1))]?.b
export const explorerLabel = (id: string) => `E-${id}`

/** The bots at each explore chunk: 40% a lineage alone, 40% two lineages sharing the table, 20% a lineage with the pool.
 *  Fixed by the seed, the round and the chunk. */
export function exploreTables(seed: number, round: number, chunksN: number, explorers: string[], pool: { spec: string; w: number }[]): string[][] {
  if (!explorers.length) return []
  const r = mulberry32(mix(seed, round, 4111))
  const pick = () => explorers[Math.floor(r() * explorers.length)]
  const total = pool.reduce((s, p) => s + p.w, 0)
  const fromPool = () => { let x = r() * total; for (const p of pool) { x -= p.w; if (x <= 0) return p.spec } return pool[pool.length - 1].spec }
  const out: string[][] = []
  // every explorer gets the same number of alone tables first, so no lineage starves
  for (let i = 0; i < chunksN; i++) {
    const u = r()
    const a = explorers[i % explorers.length]
    if (u < 0.4 || explorers.length === 1 && !pool.length) out.push([a])
    else if (u < 0.8 && explorers.length > 1) { let b = pick(); while (b === a) b = pick(); out.push([a, b]) }
    else if (pool.length) out.push([a, fromPool(), a, fromPool()].slice(0, 2 + Math.floor(r() * 3)))
    else out.push([a])
  }
  return out
}

/** whether a lineage holds a gate this round: every `every` rounds, staggered by its index */
export const gateDue = (idx: number, round: number, every: number) => every <= 1 || (round + idx) % every === 0

// ── lifecycle ──

/** After a cross: a lineage with no bias left that stays far below the leader goes dormant. */
export function lineageAfterCross(l: LineageState, elo: number, leaderElo: number, bias: number, round: number, gap = 100): LineageState {
  if (l.dormant) return l
  const below = bias === 0 && leaderElo - elo > gap ? l.below + 1 : 0
  return { ...l, below, ...(below >= 2 ? { dormant: round } : {}) }
}

/** An exploiter's next status after a measure of it alone at the leader's table. */
export function exploiterNext(x: ExploiterState, alone: LiftLite, round: number, o = { on: 1.1, keep: 1.05, maxAge: 10, maxFails: 3 }): ExploiterState {
  const lo = alone.headline - 1.96 * alone.se
  if (x.status === 'training') {
    const better = !x.best || alone.headline > x.best.headline
    const fails = better ? x.fails : x.fails + 1
    if (alone.headline >= o.on && lo > 1) return { ...x, status: 'active', best: alone, fails }
    if (fails >= o.maxFails) return { ...x, status: 'abandoned', fails, ...(better ? { best: alone } : {}) }
    return { ...x, fails, ...(better ? { best: alone } : {}) }
  }
  if (x.status === 'active' && (alone.headline < o.keep || round - x.born >= o.maxAge)) return { ...x, status: 'retired', best: alone }
  return x
}

/** how alike two value tables are (correlation over the card values they share) */
export function likeness(a: Record<string, number[]>, b: Record<string, number[]>): number {
  const xs: number[] = [], ys: number[] = []
  for (const [k, v] of Object.entries(a)) { const u = b[k]; if (u) v.forEach((x, i) => { if (u[i] !== undefined) { xs.push(x); ys.push(u[i]) } }) }
  if (xs.length < 3) return 0
  const m = (q: number[]) => q.reduce((s, x) => s + x, 0) / q.length
  const mx = m(xs), my = m(ys)
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2 }
  return sxx && syy ? +(sxy / Math.sqrt(sxx * syy)).toFixed(3) : 0
}

// ── the progress page ──

const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '–')
const ci = (l?: { headline: number; se: number }) => (l ? `${f2(l.headline)} (${f2(l.headline - 1.96 * l.se)}–${f2(l.headline + 1.96 * l.se)})` : '–')
export const LANE: Record<string, string> = { open: '#6b7280', yellow: '#d69e2e', black: '#4a4a4a', red: '#c53030', white: '#a0aec0', blue: '#3182ce', violet: '#805ad5', madness: '#b7791f', dredge: '#2f855a', attack: '#dd6b20', vp: '#319795' }
const laneOf = (plan: string) => LANE[plan] ?? '#718096'
const vpOf = (l?: { vp?: { me: number; field: number } }) => (l?.vp ? `${l.vp.me.toFixed(1)} (${l.vp.field.toFixed(1)})` : '–')
const EXPERT_LANE = '#a39e93'

export function leagueMd(rounds: RoundRecord[], lineages: LineageState[], exploiters: ExploiterState[], alike: [string, string, number][] = [], synergy: Record<string, { pairs: Record<string, number>; support?: Record<string, number> }> = {}): string {
  const leader = rounds[rounds.length - 1]?.leader ?? lineages[0]?.id ?? '–'
  const lastCross = [...rounds].reverse().find(r => r.cross)?.cross
  const out = ['# The league', '', `${rounds.length} rounds, ${lineages.length} lineages, ${exploiters.length} exploiters; leader **${leader}**. Lift is win share × players (1.00 is an even share); intervals 95%; Elo with the shipped Expert at 0.`, '']
  out.push('| lineage | plan | champion | champions | v Expert (yardstick) | average score (the Experts’) | Elo | state |', '| --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const l of lineages) {
    const c = l.champs[l.champs.length - 1]
    out.push(`| ${l.id} | ${l.plan} | ${l.champion} | ${l.champs.length} | ${ci(c?.yard)} | ${vpOf(c?.yard)} | ${lastCross?.elo[l.id] !== undefined ? Math.round(lastCross.elo[l.id]) : '–'} | ${l.dormant ? `dormant since ${l.dormant}` : 'live'} |`)
  }
  if (exploiters.length) {
    out.push('', '| exploiter | target | plan | status | alone v leader |', '| --- | --- | --- | --- | --- |')
    for (const x of exploiters) out.push(`| ${x.id} | ${x.target} | ${x.plan} | ${x.status} | ${ci(x.best)} |`)
  }
  if (alike.length) out.push('', `How alike the champions' value tables are (1 = the same): ${alike.map(([a, b, r]) => `${a}/${b} ${f2(r)}`).join(' · ')}`)
  const live = lineages.filter(l => !l.dormant && synergy[l.id])
  if (live.length) {
    const WATCH = ['madness<toss', 'undying<toss', 'tithe<crypt', 'resurrect<crypt', 'delirium<toss']
    const num = (v: number | undefined) => (Number.isFinite(v) ? (v as number) : 0)
    const cell = (id: string, k: string) => { const w = num(synergy[id].pairs[k]); return `${k} ${w >= 0 ? '+' : ''}${w.toFixed(3)} (n ${Math.round(num(synergy[id].support?.[k]))})` }
    out.push('', '## Synergy (pair weights)', '', 'What an enabler and a payoff are worth together to each live champion (win share per unit of the deck share; n is the data behind it).', '')
    for (const l of live) {
      const ps = synergy[l.id].pairs
      const top = Object.keys(ps).sort((a, b) => Math.abs(num(ps[b])) - Math.abs(num(ps[a])) || (a < b ? -1 : 1)).slice(0, 6)
      out.push(`- **${l.id}** top: ${top.map(k => cell(l.id, k)).join(' · ') || '–'}`, `  - watch: ${WATCH.map(k => cell(l.id, k)).join(' · ')}`)
    }
  }
  const plans: Record<string, { s: number; se2: number; n: number }> = {}
  for (const r of rounds) for (const [p, l] of Object.entries(r.plans ?? {})) { const q = (plans[p] ??= { s: 0, se2: 0, n: 0 }); q.s += l.headline; q.se2 += l.se * l.se; q.n += 1 }
  if (Object.keys(plans).length) out.push('', `Whole-game plans in explore (lift of the committed seat, averaged over rounds): ${Object.entries(plans).sort((a, b) => b[1].s / b[1].n - a[1].s / a[1].n).map(([p, q]) => `${p} ${f2(q.s / q.n)}`).join(' · ')}`)
  out.push('', '| round | gates | exploiter | cross leader | average scores in practice | min |', '| --- | --- | --- | --- | --- | --- |')
  for (const r of rounds) {
    const g = Object.entries(r.gates).map(([id, x]) => `${id} ${x.verdict === 'promoted' ? `**→ ${x.newChampion}**` : x.verdict.replace('rejected:', '✗ ')} ${f2(x.headline)} (${x.keys})`).join('; ') || '–'
    out.push(`| ${r.round} | ${g} | ${r.exploiter ? `${r.exploiter.id} ${r.exploiter.verdict}` : '–'} | ${r.cross ? r.cross.leader : '–'} | ${r.explore.vp ? Object.entries(r.explore.vp).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') : '–'} | ${Math.round(r.minutes)} |`)
  }
  return out.join('\n') + '\n'
}

export function leagueHtml(rounds: RoundRecord[], lineages: LineageState[], exploiters: ExploiterState[]): string {
  const W = 640, H = 240, L = 44, R = 12, T = 16, B = 26
  const maxR = Math.max(1, ...rounds.map(r => r.round))
  const X = (r: number) => L + (r / maxR) * (W - L - R)
  const chart = (title: string, series: { id: string; colour: string; pts: [number, number][] }[], even?: number) => {
    const ys = series.flatMap(s => s.pts.map(p => p[1]))
    if (even !== undefined) ys.push(even)
    if (!ys.length) ys.push(0, 1)
    const lo = Math.min(...ys), hi = Math.max(...ys), pad = Math.max(0.05, (hi - lo) * 0.08)
    const Y = (v: number) => T + (1 - (v - lo + pad) / Math.max(1e-6, hi - lo + 2 * pad)) * (H - T - B)
    const lines = series.filter(s => s.pts.length).map(s => `<polyline points="${s.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}" fill="none" stroke="${s.colour}" stroke-width="2"/>${s.pts.map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="3" fill="${s.colour}"/>`).join('')}`).join('')
    const ticks = [lo, (lo + hi) / 2, hi].map(v => `<text x="${L - 6}" y="${Y(v) + 4}" class="tick" text-anchor="end">${Math.abs(hi) > 20 ? Math.round(v) : v.toFixed(2)}</text><line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/>`).join('')
    const ev = even !== undefined ? `<line x1="${L}" x2="${W - R}" y1="${Y(even)}" y2="${Y(even)}" class="even"/>` : ''
    return `<div class="key">${title}</div><svg viewBox="0 0 ${W} ${H}">${ticks}${ev}${lines}<text x="${X(0)}" y="${H - 8}" class="tick">0</text><text x="${X(maxR)}" y="${H - 8}" class="tick" text-anchor="end">round ${maxR}</text></svg>`
  }
  const yard = lineages.map(l => ({ id: l.id, colour: laneOf(l.plan), pts: l.champs.filter(c => c.yard).map(c => [c.round, c.yard!.headline] as [number, number]) }))
  const elo = lineages.map(l => ({ id: l.id, colour: laneOf(l.plan), pts: rounds.filter(r => r.cross?.elo[l.id] !== undefined).map(r => [r.round, r.cross!.elo[l.id]] as [number, number]) }))
  const yvp = lineages.map(l => ({ id: l.id, colour: laneOf(l.plan), pts: l.champs.filter(c => c.yard?.vp).map(c => [c.round, c.yard!.vp!.me] as [number, number]) }))
  const yvpField = lineages.map(l => ({ id: l.id + '-field', colour: EXPERT_LANE, pts: l.champs.filter(c => c.yard?.vp).map(c => [c.round, c.yard!.vp!.field] as [number, number]) }))
  const evp = [...lineages.map(l => ({ id: l.id, colour: laneOf(l.plan) })), { id: 'Expert', colour: EXPERT_LANE }].map(s => ({ ...s, pts: rounds.filter(r => r.explore.vp?.[s.id] !== undefined).map(r => [r.round, r.explore.vp![s.id]] as [number, number]) }))
  const key = lineages.map(l => `<span style="background:${laneOf(l.plan)}"></span>${l.id}${l.dormant ? ' (dormant)' : ''}`).join(' ')
  const rows = rounds.map(r => `<tr><td>${r.round}</td><td>${Object.entries(r.gates).map(([id, g]) => `<span class="${g.verdict === 'promoted' ? 'ok' : ''}">${id} ${g.verdict === 'promoted' ? '→ ' + g.newChampion : '✗'} ${f2(g.headline)}</span>`).join('<br>') || '–'}</td><td>${r.exploiter ? `${r.exploiter.id} ${r.exploiter.verdict}` : '–'}</td><td>${r.leader}</td><td>${Math.round(r.minutes)}</td></tr>`).join('')
  const xs = exploiters.map(x => `<tr><td>${x.id}</td><td>${x.target}</td><td>${x.plan}</td><td>${x.status}</td><td>${ci(x.best)}</td></tr>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bot league</title>
<style>
:root{--bg:#fbfaf7;--fg:#1d1d1b;--mute:#77746c;--grid:#e6e3dc;--ok:#2f855a}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#17181a;--fg:#ecebe7;--mute:#9a978f;--grid:#2c2d30;--ok:#5fcf8f}}
body{background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,sans-serif;margin:0;padding:16px;max-width:720px}
h1{font-size:20px;margin:0 0 4px}p{color:var(--mute);margin:4px 0 12px}svg{width:100%;height:auto;display:block;margin:4px 0 18px}
.grid{stroke:var(--grid)}.even{stroke:var(--mute);stroke-dasharray:4 3}.tick{fill:var(--mute);font-size:10px}
table{border-collapse:collapse;width:100%;font-size:12px;margin-bottom:16px}td,th{padding:4px 6px;border-bottom:1px solid var(--grid);text-align:left;vertical-align:top}.ok{color:var(--ok);font-weight:600}
.key span{display:inline-block;width:10px;height:10px;border-radius:5px;margin:0 4px 0 10px;vertical-align:-1px}
</style></head><body>
<h1>The bot league</h1>
<p>${rounds.length} rounds; leader ${rounds[rounds.length - 1]?.leader ?? '–'}. Lift = win share × players (1.00 is even).</p>
<div class="key">${key}</div>
${chart('Each lineage’s champion alone against the shipped Expert (fixed deals)', yard, 1)}
${chart('Ratings from cross-play (Elo, the shipped Expert at 0)', elo, 0)}
${chart('Average final score of each champion against the shipped Experts (grey: the Experts’ average at those tables)', [...yvpField, ...yvp])}
${chart('Average final score in each round’s practice games (grey: the shipped Expert)', evp)}
${xs ? `<table><tr><th>exploiter</th><th>target</th><th>plan</th><th>status</th><th>alone v leader</th></tr>${xs}</table>` : ''}
<table><tr><th>round</th><th>gates</th><th>exploiter</th><th>leader</th><th>min</th></tr>${rows}</table>
</body></html>
`
}
