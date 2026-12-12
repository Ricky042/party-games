// The DC simulator's command line (#113):
//   npm run sim -- --set dc --players 3 --games 500 --seed 1 --policy greedy --json sim-out/out.json
//   npm run sim -- --set base --players 2-4 --games 1000 --report   (greedy and heuristic both; prints only what both flag)
// --policy: random | greedy | heuristic | planner | plans (every plan kind: a colour, a keyword, attack, power) | a kind by name, or a list dealt to the seats in turn (planner,greedy: seat 1 plays
//   the planner, seat 2 greedy, …), and the table's "by policy" line says who wins
// --balance (with --set wol): the balance scorecard on --games games a count (balance.ts), the expert in every seat
// --value (with --set base): the card value ledger, PE per play by phase and against a cost curve (value/; docs/sim.md)
// --full (with --set wol): the full read of the expert's games (analysis.ts: cards, timing, archetypes, keywords, deck size, Power)
// --behaviour: also print what each bot did and was offered (keywords, abilities, Defenses…) and what it never did
// --set: dc (the base set) | base | bn | bnPrinted | wol | jld | all
// --players: a count, or a range (2-5) dealt in turn; --draft on|off (the base set's hero draft);
// --check-every N: the Firebase round trip checked every N moves (1: every move; 0: never; default 10; the other
// invariants are checked after every move). Prints a table; --json writes every number and every repro.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { Score, scoreMd } from './balance'
import { Full, fullMd } from './analysis'
import { neverHappens, totalsOf, type BehaviourTotals } from './behaviour'
import { metricsOf, type Metrics } from './metrics'
import { GREEDY } from './policies/greedy'
import { HEURISTIC } from './policies/heuristic'
import { agreed, reportOf } from './report'
import { PLANNER, PLAN_KINDS } from './policies/planner'
import { botFor } from '../../utils/dc/bots/drive'
import { AGES_RULES } from '../../utils/dc/wolAges'
import type { BotSet } from '../../utils/dc/bots/types'
import { RANDOM } from './policies/random'
import { chunks, playTask } from './pool'
import { valuate } from './value/valuate'
import { valueMd } from './value/report'
import type { GameLedger } from './value/ledger'
import { runGame, type GameRecord } from './runGame'
import { PLAYERS, SET_KEYS, setKeyOf, type SetKey } from './setups'
import type { Bot } from './types'

const POLICIES: Record<string, Bot> = { random: RANDOM, greedy: GREEDY, heuristic: HEURISTIC, planner: PLANNER }

function args(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) continue
    const [k, v] = a.slice(2).split('=')
    out[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true')
  }
  return out
}

function die(msg: string): never { console.error(msg); process.exit(2) }

const a = args(process.argv.slice(2))
const setName = a.set ?? 'dc'
const sets: SetKey[] = setName === 'all' ? [...SET_KEYS] : [setKeyOf(setName) ?? die(`unknown set ${setName}: ${['dc', ...SET_KEYS, 'all'].join(' | ')}`)]
const games = Number(a.games ?? 100)
const seed = Number(a.seed ?? 1)
const bots = (a.policy ?? 'random').split(',').flatMap(n => (n === 'plans' ? PLAN_KINDS : n === 'hard' ? [botFor('hard', sets[0] as BotSet)] : [POLICIES[n] ?? PLAN_KINDS.find(b => b.name === n) ?? die(`unknown policy ${n}: ${[...Object.keys(POLICIES), 'plans', ...PLAN_KINDS.map(b => b.name)].join(' | ')}`)]))
const checkEvery = Number(a['check-every'] ?? 10)
const draft = a.draft === undefined ? undefined : a.draft === 'on' || a.draft === 'true'
function playersFor(set: SetKey): number[] {
  const [lo, hi] = PLAYERS[set]
  const spec = a.players ?? '3'
  const [x, y] = spec.split('-').map(Number)
  const range = y ? [x, y] : [x, x]
  if (!(range[0] >= lo && range[1] <= hi && range[0] <= range[1])) die(`${set} seats ${lo} to ${hi} players, not ${spec}`)
  return Array.from({ length: range[1] - range[0] + 1 }, (_, i) => range[0] + i)
}

// --leader (docs/games/wol-ages.md): War of Light against Lantern Ages, the Expert in every seat: how often the VP leader
// after round 4 wins (against 1/n), the winner's margin and the spread, turns per player, stalls, salvages and erosions.
// --players a count or range (default 2-5), --games a count per player count (default 10); --set wol or wolAges for
// one of them (default both). --takes N and --salvage N change Lantern Ages' levers for the run (AGES_RULES).
if (a.leader) {
  const pc = (x: number) => `${(100 * x).toFixed(1)}%`, fx = (x: number) => x.toFixed(1)
  if (a.takes) AGES_RULES.takes = Number(a.takes)
  if (a.salvage) AGES_RULES.salvage = Number(a.salvage)
  const counts = a.players ? playersFor('wol') : [2, 3, 4, 5]
  const per = Number(a.games ?? 10)
  const expert = botFor('expert', 'wol')
  const which: SetKey[] = a.set === 'wol' || a.set === 'wolAges' ? [a.set] : ['wol', 'wolAges']
  for (const set of which) {
    const t0 = performance.now()
    let n = 0, led = 0, ledWon = 0, even = 0, margin = 0, spread = 0, turnsEach = 0, stalls = 0, salv = 0, eroded = 0
    const byCount: Record<number, { n: number; won: number; even: number }> = {}
    for (const players of counts) for (let g = 0; g < per; g++) {
      const r = runGame({ set, players, seed, game: g, bots: [expert], roundTripEvery: 0, checkEvery: 0, snapRound: 4 })
      n += 1
      if (r.endReason === 'stall' || r.endReason === 'error') { stalls += 1; continue }
      const fin = [...r.scores].sort((x, y) => y.vp - x.vp)
      if (fin.length) { margin += fin[0].vp - (fin[1]?.vp ?? 0); spread += fin[0].vp - fin[fin.length - 1].vp }
      turnsEach += r.turns / players
      salv += r.log.filter(e => e.kind === 'destroy' && e.note === 'salvage').length
      eroded += r.log.filter(e => e.kind === 'sweep' && e.note === 'erode').length
      const snap = r.snap ? [...r.snap].sort((x, y) => y.vp - x.vp) : []
      if (snap.length && snap[0].vp > (snap[1]?.vp ?? -1)) {
        led += 1
        const won = r.winners.includes(snap[0].pid) ? 1 / r.winners.length : 0
        ledWon += won
        even += 1 / players
        const b = (byCount[players] ??= { n: 0, won: 0, even: 0 })
        b.n += 1; b.won += won; b.even += 1 / players
      }
    }
    const ok = Math.max(1, n - stalls)
    const lever = set === 'wolAges' ? ` · takes ${AGES_RULES.takes}, salvage +${AGES_RULES.salvage}` : ''
    console.log(`\n== ${set} (Expert in every seat): ${n} games in ${((performance.now() - t0) / 1000).toFixed(0)} s${lever}`)
    console.log(`round-4 leader wins ${pc(ledWon / Math.max(1, led))} of ${led} games with a clear leader (even: ${pc(even / Math.max(1, led))})`)
    console.log(`  by count: ${Object.entries(byCount).map(([k, b]) => `${k}p ${pc(b.won / Math.max(1, b.n))} vs ${pc(b.even / Math.max(1, b.n))} (${b.n})`).join(' · ')}`)
    console.log(`winner's margin ${fx(margin / ok)} VP · spread ${fx(spread / ok)} VP · turns each ${fx(turnsEach / ok)} · stalls ${stalls}`)
    console.log(`salvages ${fx(salv / ok)} a game · erosions ${fx(eroded / ok)} a game`)
  }
  process.exit(0)
}

// --balance: War of Light's scorecard on a few games in this one process (CI's smoke run; the lab plays the real numbers:
// npm run sim:lab -- score --games 3000)
if (a.balance) {
  // (Saltroad, War of Light's own engine with its own cards, takes the same scorecard)
  const set = sets[0]
  if (set !== 'wol' && set !== 'saltroad' && set !== 'forge') die('--balance is the War of Light scorecard: --set wol, saltroad or forge')
  const sc = new Score()
  const counts = a.players ? playersFor(set) : [3, 4, 5]
  for (const t of chunks({ set, seed, bots: [a.policy ?? 'expert'], detail: 2 }, counts, Number(a.games ?? 20))) for (const r of playTask(t)) sc.add(r)
  const res = sc.result()
  console.log(scoreMd(set === 'saltroad' ? 'Saltroad scorecard' : set === 'forge' ? 'Lantern Forge scorecard' : 'War of Light scorecard', res))
  if (a.json) { mkdirSync(dirname(a.json), { recursive: true }); writeFileSync(a.json, JSON.stringify(res, null, 1)) }
  process.exit(res.issues ? 1 : 0)
}

// --full: the full read (analysis.ts) of the expert's games at detail 3: the same sections as the lab's `full` stage, on --games a count
// (the lab plays the real numbers: npm run sim:lab -- full)
if (a.full) {
  if (sets[0] !== 'wol') die('--full is the War of Light full read: --set wol')
  const full = new Full()
  const counts = a.players ? playersFor('wol') : [3, 4, 5]
  for (const t of chunks({ set: 'wol', seed, bots: [a.policy ?? 'expert'], detail: 3 }, counts, Number(a.games ?? 20))) for (const r of playTask(t)) full.add(r, 'ref')
  const res = full.result()
  console.log(fullMd(res))
  if (a.json) { mkdirSync(dirname(a.json), { recursive: true }); writeFileSync(a.json, JSON.stringify(res, null, 1)) }
  process.exit(0)
}

// --value: the card value ledger (value/) on --games a count, one process (the lab plays the real numbers on many cores:
// npm run sim:lab -- value --game base)
if (a.value) {
  if (sets[0] !== 'base') die('--value is the base set for now: --set base')
  const gs: GameLedger[] = []
  const counts = a.players ? playersFor('base') : [2, 3, 4, 5]
  const bots = a.policy ?? 'expert'
  for (const t of chunks({ set: 'base', seed, bots: [bots], value: true }, counts, Number(a.games ?? 40))) for (const r of playTask(t)) if (r.lv && !r.issue) gs.push(r.lv)
  const res = valuate(gs)
  const md = valueMd(res, { bots })
  console.log(md)
  const out = a.out ?? `sim-out/value/base-seed${seed}`
  mkdirSync(dirname(out + '.md'), { recursive: true })
  writeFileSync(out + '.md', md)
  writeFileSync(a.json ?? out + '.json', JSON.stringify(res, null, 1))
  process.exit(0)
}

const pct = (x: number) => `${(100 * x).toFixed(1)}%`
const f1 = (x: number) => x.toFixed(1)
const pad = (s: string | number, n: number) => String(s).padEnd(n)
const lpad = (s: string | number, n: number) => String(s).padStart(n)

function printBehaviour(t: Record<string, BehaviourTotals>) {
  const bots = Object.keys(t).sort()
  const keys = [...new Set(bots.flatMap(b => Object.keys(t[b].rows)))].sort()
  console.log(`
behaviour: uses per game (use% of chances where known), per bot`)
  console.log('key'.padEnd(30) + bots.map(b => lpad(b.slice(0, 11), 13)).join(''))
  for (const k of keys) {
    console.log(pad(k, 30) + bots.map(b => {
      const r = t[b].rows[k]
      if (!r) return lpad('-', 13)
      const per = (r.used / t[b].games).toFixed(2)
      return lpad(r.offered ? `${per} ${Math.round(100 * r.used / r.offered)}%` : per, 13)
    }).join(''))
  }
  const nh = neverHappens(t)
  if (nh.never.length) console.log(['NEVER (offered 50+, used 0):', ...nh.never].join('\n  '))
  if (nh.rare.length) console.log(['RARE (under 2%):', ...nh.rare].join('\n  '))
}

function print(set: SetKey, m: Metrics, secs: number) {
  console.log(`\n== ${set}: ${m.games} games in ${secs.toFixed(1)} s (${(m.games / secs).toFixed(1)} games/s), ${m.finished} finished`)
  console.log(`ends: ${Object.entries(m.endReasons).map(([k, v]) => `${k} ${v}`).join(' · ')}`)
  if (Object.keys(m.issues).length) console.log(`ISSUES: ${Object.entries(m.issues).map(([k, v]) => `${k} ${v}`).join(' · ')}`)
  console.log(`turns each ${f1(m.turnsEach.avg)} (${f1(m.turnsEach.min)}–${f1(m.turnsEach.max)}) · moves ${f1(m.movesAvg)} · winner ${f1(m.winnerVpAvg)} VP · spread ${f1(m.vpSpreadAvg)}`)
  console.log(`by seat: ${m.bySeat.map((r, i) => `${i + 1}: ${pct(r.winRate)}`).join('  ')}`)
  if (Object.keys(m.byPolicy).length > 1) console.log(`by policy: ${Object.entries(m.byPolicy).sort((x, y) => y[1].winRate - x[1].winRate).map(([k, r]) => `${k} ${pct(r.winRate)} (${r.games})`).join('  ')}`)
  const heroes = Object.entries(m.byHero).sort((x, y) => y[1].winRate - x[1].winRate)
  if (heroes.length > 1) {
    console.log('hero'.padEnd(26) + lpad('games', 7) + lpad('win', 8))
    for (const [h, r] of heroes) console.log(pad(h, 26) + lpad(r.games, 7) + lpad(pct(r.winRate), 8))
  }
  const cards = Object.entries(m.cards).filter(([, c]) => c.offered >= 5).sort((x, y) => y[1].ownerWinRate - x[1].ownerWinRate)
  if (cards.length) {
    const head = 'card'.padEnd(26) + lpad('offered', 8) + lpad('bought', 8) + lpad('buy%', 8) + lpad('own win', 9) + lpad('turn', 6)
    const line = ([id, c]: [string, Metrics['cards'][string]]) => pad(id, 26) + lpad(c.offered, 8) + lpad(c.bought, 8) + lpad(pct(c.buyRate), 8) + lpad(pct(c.ownerWinRate), 9) + lpad(f1(c.avgTurnBought), 6)
    console.log(`cards by owner win rate (offered 5+), top and bottom ${Math.min(10, cards.length)}:`)
    console.log(head)
    for (const c of cards.slice(0, 10)) console.log(line(c))
    if (cards.length > 20) console.log('…')
    for (const c of cards.slice(Math.max(10, cards.length - 10))) console.log(line(c))
  }
}

if (a.report) {
  for (const set of sets) {
    const counts = playersFor(set)
    const names = (a['report-bots'] ?? 'greedy,heuristic').split(',')
    const pick = (n: string) => (n === 'hard' ? botFor('hard', set as BotSet) : POLICIES[n] ?? die('unknown report bot ' + n))
    const lists = names.map(pick).map(bot => {
      const recs: GameRecord[] = []
      for (let g = 0; g < games; g++) recs.push(runGame({ set, players: counts[g % counts.length], seed, game: g, bots: [bot], roundTripEvery: 0, setup: draft === undefined ? {} : { draft } }))
      return reportOf(recs)
    })
    const both = agreed(lists)
    console.log(`
== ${set}: ${games} games per policy (${names.join(", ")}); flagged by both: ${both.length || 'none'}`)
    for (const f of both) console.log(`  ${f.what} ${f.key}: ${(100 * f.rate).toFixed(1)}% (95% ${(100 * f.low).toFixed(1)}–${(100 * f.high).toFixed(1)}, even is ${(100 * f.even).toFixed(1)}%, n ${Math.round(f.n)})`)
  }
  process.exit(0)
}

const out: Record<string, { metrics: Metrics; seconds: number; repros: GameRecord['issues']; behaviour: Record<string, BehaviourTotals> }> = {}
for (const set of sets) {
  const counts = playersFor(set)
  const records: GameRecord[] = []
  const t0 = performance.now()
  for (let g = 0; g < games; g++) {
    records.push(runGame({ set, players: counts[g % counts.length], seed, game: g, bots, roundTripEvery: checkEvery, setup: draft === undefined ? {} : { draft } }))
  }
  const secs = (performance.now() - t0) / 1000
  const m = metricsOf(records)
  print(set, m, secs)
  const totals = totalsOf(records)
  if (a.behaviour) printBehaviour(totals)
  const repros = records.flatMap(r => r.issues)
  for (const i of repros.slice(0, 5)) console.log(`  repro: ${i.kind} · ${i.set} ${i.players}p --seed ${i.seed} game ${i.game} (deal seed ${i.dealSeed}) move ${i.move}: ${i.message}`)
  out[set] = { metrics: m, seconds: secs, repros, behaviour: totals }
}
if (a.json) {
  mkdirSync(dirname(a.json), { recursive: true })
  writeFileSync(a.json, JSON.stringify({ args: a, sets: out }, null, 2))
  console.log(`\nwrote ${a.json}`)
}
