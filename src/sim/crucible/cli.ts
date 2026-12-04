// Crucible's balance simulator: plays bot tables and reports the scorecard (docs/games/crucible.md, "Balance").
//   npm run sim:crucible -- --players 2-5 --games 500 --seed 1 --bots medium [--json out.json]
// It never changes cards: it reports, and the user decides.
import { writeFileSync } from 'node:fs'
import { crCard } from '../../data/crucible'
import type { Shell } from '../../data/crucible'
import type { CrBotLevel, CrPlayer } from '../../types/crucible'
import { winners } from '../../utils/crucible/crucibleLogic'
import { seated, vpOf } from '../../utils/crucible/ops'
import { playGame } from '../../utils/crucible/crSim'

const args = process.argv.slice(2)
const arg = (k: string, d: string) => { const i = args.indexOf(`--${k}`); return i >= 0 && args[i + 1] ? args[i + 1] : d }
const [lo, hi] = arg('players', '2-5').split('-').map(Number)
const games = Number(arg('games', '300'))
const seed0 = Number(arg('seed', '1'))
const bots = arg('bots', 'medium').split(',') as CrBotLevel[]
const turns = Number(arg('turns', '4')) === 3 ? 3 : 4

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 }
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const pct = (x: number) => `${(x * 100).toFixed(1)}%`
const owned = (p: CrPlayer) => [...p.deck, ...p.hand, ...p.discard, ...p.apparatus, ...p.delivered.map(d => d.id)].filter(id => !id.startsWith('cr0-'))
const SHELLS: Shell[] = ['brewer', 'shop', 'collector', 'transmuter', 'saboteur']
function shellOf(p: CrPlayer): Shell | 'mixed' {
  const n: Record<string, number> = {}
  for (const id of owned(p)) for (const s of crCard(id).shells) if (s !== 'core') n[s] = (n[s] ?? 0) + 1
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])
  if (!top.length) return 'mixed'
  return top.length > 1 && top[0][1] === top[1][1] ? 'mixed' : top[0][0] as Shell
}

const out: Record<string, unknown> = {}
const lines: string[] = [`# Crucible sim: bots ${bots.join(',')}, ${games} games a count, ${turns} turns an Age, seed ${seed0}`, '']
const card = new Map<string, { seats: number; wins: number }>()
const shell = new Map<string, { seats: number; wins: number }>()
let errors = 0

for (let n = lo; n <= hi; n++) {
  const gap12: number[] = [], spread: number[] = [], winVp: number[] = [], orders: number[] = [], spoils: number[] = []
  let close = 0, leaderWins = 0, leaderGames = 0
  const seatWins = Array(n).fill(0)
  for (let g = 0; g < games; g++) {
    const levels = Array.from({ length: n }, (_, i) => bots[(i + g) % bots.length])
    const r = playGame(levels, seed0 * 100003 + n * 7919 + g, false, turns)
    if (r.error) { errors++; continue }
    const st = r.st
    const ps = seated(st)
    const vps = ps.map(vpOf).sort((a, b) => b - a)
    const win = new Set(winners(st))
    const share = 1 / win.size
    gap12.push(vps[0] - vps[1]); spread.push(vps[0] ? (vps[0] - vps[n - 1]) / vps[0] : 0); winVp.push(vps[0])
    if (vps[0] - vps[1] <= 2) close++
    orders.push(mean(ps.map(p => p.delivered.length)))
    spoils.push(st.log.filter(e => e.t.startsWith('spoiled')).length)
    ps.forEach((p, i) => { if (win.has(p.id)) seatWins[i] += share })
    // The leader after Age I (alone at the top), and whether they won.
    const a1 = ps.map(p => ({ id: p.id, vp: p.delivered.filter(d => d.age === 1).reduce((x, d) => x + d.vp, 0) })).sort((a, b) => b.vp - a.vp)
    if (a1[0].vp > (a1[1]?.vp ?? -1)) { leaderGames++; if (win.has(a1[0].id)) leaderWins += share }
    for (const p of ps) {
      const w = win.has(p.id) ? share : 0
      for (const id of new Set(owned(p))) { const c = card.get(id) ?? { seats: 0, wins: 0 }; c.seats++; c.wins += w * n; card.set(id, c) }
      const s = shellOf(p), sh = shell.get(s) ?? { seats: 0, wins: 0 }
      sh.seats++; sh.wins += w * n; shell.set(s, sh)
    }
  }
  const lift = seatWins.map(w => (w / games) * n)
  const row = {
    players: n, medianGap12: median(gap12), medianSpread: median(spread), close: close / games,
    leaderAfterAgeIWins: leaderGames ? leaderWins / leaderGames : 0, seatLift: lift, winnerVp: mean(winVp), ordersEach: mean(orders), spoils: mean(spoils),
  }
  out[n] = row
  lines.push(`## ${n} players`,
    `- 1st minus 2nd, median: **${row.medianGap12} VP** (target ≤ 3)`,
    `- (1st − last) / 1st, median: **${pct(row.medianSpread)}** (target ≤ 25%)`,
    `- Decided by 2 VP or less: **${pct(row.close)}** (target ≥ 30%)`,
    `- Leader after Age I wins: **${pct(row.leaderAfterAgeIWins)}** (target ≤ ${pct(1 / n + 0.15)})`,
    `- Seat lift: ${lift.map(x => x.toFixed(2)).join(', ')} (target 0.90 to 1.10)`,
    `- Winner's VP ${row.winnerVp.toFixed(1)}, orders each ${row.ordersEach.toFixed(1)}, Spoils a game ${row.spoils.toFixed(1)}`, '')
}

lines.push('## Shells (the shell most of a seat\'s cards belong to; lift: 1.00 is a fair share)')
for (const s of [...SHELLS, 'mixed']) { const v = shell.get(s); if (v) lines.push(`- ${s}: ${(v.wins / v.seats).toFixed(2)} over ${v.seats} seats`) }
lines.push('', '## Cards flagged (lift when owned above 1.25 or below 0.75, at least 150 seats)')
const flagged = [...card.entries()].map(([id, v]) => ({ id, lift: v.wins / v.seats, seats: v.seats })).filter(c => c.seats >= 150 && (c.lift > 1.25 || c.lift < 0.75)).sort((a, b) => b.lift - a.lift)
for (const c of flagged) lines.push(`- ${crCard(c.id).name}: ${c.lift.toFixed(2)} (${c.seats})`)
if (!flagged.length) lines.push('- none')
lines.push('', errors ? `**${errors} games failed.**` : 'Every game finished.')
console.log(lines.join('\n'))
const json = arg('json', '')
if (json) writeFileSync(json, JSON.stringify({ rows: out, cards: Object.fromEntries(card), shells: Object.fromEntries(shell) }, null, 2))
