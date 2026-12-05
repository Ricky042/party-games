// Saltroad's balance scorecard (docs/games/dc-saltroad.md "Balance targets"): the Expert in every seat, 2 to 5 players,
// every measure in the doc's table, written to tools/wol/saltroadBalance.json for the artifact's Saltroad tab.
//   npx tsx src/sim/dc/srBalance.ts --games 100            (a count per player count; 2-5 players)
//   --players 3-5 · --seed 1 · --rules '{"inscribe":[2,3,5]}' (SR_RULES for the run) · --cal '{"srcZahir":13}' (Calamity
//   costs; all: -n for every one) · --toll '{"all":1}' (Omen tolls) · --out path (default tools/wol/saltroadBalance.json; --out none writes nothing) · --quiet
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { SR_CALAMITIES, SR_MAIN_DECK, SR_MASTERS } from '../../data/dcSaltroadCards'
import { botFor } from '../../utils/dc/bots/drive'
import { baseId, cardOf, P, scoresOf, vpIn } from '../../utils/dc/core'
import { caravanOf, housesOf, isBoon, SR_RULES, SR_TRACE } from '../../utils/dc/saltroad'
import type { DcState } from '../../types/dc'
import { runGame } from './runGame'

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

/** One seat's game. */
interface Seat {
  pid: string; pos: number; master: string; win: number; legend: number
  calamity: number; inscribed: number; printed: number
  vowTurn: number; caravanEnd: number; onlineTurn: number
  water: number; waterLate: number; caravanWaterLate: number
  peakWater: number; turns: number; draws: number[]; buys: string[]; omens: number
}
interface Game { n: number; end: string; rounds: number; beaten: number; seats: Seat[]; leaderWon: number; led: boolean }

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN }
const quant = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN }
const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / Math.max(1, xs.length)

export function playSr(players: number, seed: number, game: number): Game {
  const expert = botFor('expert', 'saltroad')
  // per seat: the water made on each of its turns, how much of it came from Caravan lines, triggers fired, draws
  type Row = { water: number; caravan: number; trig: number; draws: number }
  const turnsOf: Record<string, Row[]> = {}
  // a turn's row, by the game's turn count: the engine's Water tap and the log reach it in either order
  const rows = new Map<string, Row>()
  const rowFor = (pid: string, tc: number): Row => {
    const k = `${pid}:${tc}`
    let row = rows.get(k)
    if (!row) { row = { water: 0, caravan: 0, trig: 0, draws: 0 }; rows.set(k, row); (turnsOf[pid] ??= []).push(row) }
    return row
  }
  const vowAt: Record<string, number> = {}
  const snaps: { pid: string; vp: number }[][] = []
  let cur: Row | undefined, curPid = '', lastLogN = 0
  const onState = (st: DcState) => {
    // the Water the real move made (the tap also hears the bots' searches, on copies: those are never read)
    for (const [pid, tc, src, n, kind] of tapped.get(st) ?? []) {
      const row = rowFor(pid, tc)
      row.water += n
      if (kind === 'unearth' || (kind === 'power' && !!src && caravanOf(st, pid).includes(src))) row.caravan += n
    }
    tapped.delete(st)
    const newLog = st.log.filter(e => e.n > lastLogN)
    if (newLog.length) lastLogN = newLog[newLog.length - 1].n
    for (const e of newLog) {
      if (e.kind === 'turn') {
        snaps.push(scoresOf(st).map(s => ({ pid: s.pid, vp: s.vp })))
        curPid = e.by; cur = rowFor(e.by, st.turnCount ?? 0)
      } else if (e.kind === 'draw' && e.by === curPid && cur) cur.draws += e.count ?? 1
      // a Caravan line going off (a Boon's line is not the Caravan)
      else if (e.kind === 'ongoing' && e.by === curPid && cur && !(e.card && isBoon(e.card))) cur.trig += 1
    }
    for (const pid of st.seatOrder) if (st.players[pid]?.srVowKept && vowAt[pid] === undefined) vowAt[pid] = (turnsOf[pid]?.length ?? 0)
  }
  // the engine's own tap on every Water made on a turn: a Caravan card's line or an Unearth is the Caravan's; a Cache of
  // the turn's Water is taken off the turn's total (it is counted again when it is Unearthed)
  const tapped = new WeakMap<DcState, [string, number, string, number, string][]>()
  SR_TRACE.water = (st, pid, src, n, kind) => {
    let buf = tapped.get(st)
    if (!buf) tapped.set(st, buf = [])
    buf.push([pid, st.turnCount ?? 0, src, n, kind])
  }
  const r = runGame({ set: 'saltroad', players, seed, game, bots: [expert], roundTripEvery: 0, checkEvery: 0, keepEnd: true, onState })
  SR_TRACE.water = undefined
  const end = r.end!
  const buysOf: Record<string, string[]> = {}
  const omensOf: Record<string, number> = {}
  for (const e of r.log) {
    if (e.kind === 'buy' && e.card && e.from !== 'kick') (buysOf[e.by] ??= []).push(baseId(e.card))
    if (e.kind === 'keyword' && (e.note === 'omen' || e.note === 'lowSun')) omensOf[e.by] = (omensOf[e.by] ?? 0) + (e.count ?? 1)
  }
  const first = r.firstSeat ?? 0
  const fin = r.scores
  const seats: Seat[] = r.seats.map((pid, i) => {
    const p = P(end, pid)
    const trophies = (p.wlTrophies ?? [])
    const weapons = [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(p.crypt ?? [])].filter(c => cardOf(c).superVillain)
    const calamity = vpIn(end, trophies) + vpIn(end, weapons)
    const legend = fin.find(s => s.pid === pid)?.vp ?? 0
    const inscribed = p.srInscribed ?? 0
    // printed Legend: the owned cards worth Legend that aren't Calamities (Thirst and the passives' Legend stay out)
    const printed = vpIn(end, [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(p.crypt ?? [])].filter(c => !cardOf(c).superVillain && (cardOf(c).vp ?? 0) > 0))
    const ts = turnsOf[pid] ?? []
    const late = ts.slice(Math.floor(ts.length * 2 / 3))
    return {
      pid, pos: (i - first + r.players) % r.players, master: p.hero, win: r.winners.includes(pid) ? 1 / r.winners.length : 0,
      legend, calamity, inscribed, printed,
      vowTurn: vowAt[pid] ?? -1, caravanEnd: caravanOf(end, pid).length,
      onlineTurn: ts.findIndex(x => x.trig >= 3) + 1 || -1,
      water: ts.reduce((n, x) => n + x.water, 0), waterLate: late.reduce((n, x) => n + x.water, 0), caravanWaterLate: late.reduce((n, x) => n + x.caravan, 0),
      peakWater: Math.max(0, ...ts.map(x => x.water)), turns: ts.length, draws: ts.map(x => x.draws), buys: buysOf[pid] ?? [], omens: omensOf[pid] ?? 0,
    }
  })
  // the leader when 30% of the game's turns were played
  const at = snaps[Math.floor(snaps.length * 0.3)] ?? []
  const sorted = [...at].sort((a, b) => b.vp - a.vp)
  const led = sorted.length > 1 && sorted[0].vp > sorted[1].vp
  const leaderWon = led ? (r.winners.includes(sorted[0].pid) ? 1 / r.winners.length : 0) : 0
  const beaten = r.seats.reduce((n, pid) => n + (P(end, pid).wlBeat ?? 0), 0)
  return { n: players, end: r.endReason, rounds: r.turns / players, beaten, seats, leaderWon, led }
}

/** The house a deck is built in: the House with most of its buys (a pair card counts for both), and its share. */
function mainHouse(buys: string[]): { house: string; share: number; pair: string } {
  const c: Record<string, number> = {}
  for (const id of buys) for (const h of housesOf(id)) c[h] = (c[h] ?? 0) + 1
  const top = Object.entries(c).sort((a, b) => b[1] - a[1])
  if (!top.length) return { house: 'none', share: 0, pair: 'none' }
  const n = Math.max(1, buys.length)
  return { house: top[0][0], share: top[0][1] / n, pair: top[1] ? [top[0][0], top[1][0]].sort().join('+') : top[0][0] }
}

export function summarise(games: Game[]) {
  const ok = games.filter(g => g.end !== 'stall' && g.end !== 'error')
  const seats = ok.flatMap(g => g.seats.map(s => ({ ...s, n: g.n })))
  const winners = seats.filter(s => s.win > 0)
  const margin = ok.map(g => { const v = g.seats.map(s => s.legend).sort((a, b) => b - a); return v[0] - (v[1] ?? 0) })
  const spread = ok.map(g => { const v = g.seats.map(s => s.legend); return Math.max(...v) - Math.min(...v) })
  const lift = (key: (s: typeof seats[number]) => string) => {
    // lift, and its one-sigma noise (the sample's standard error)
    const m: Record<string, [number, number, number]> = {}
    for (const s of seats) { const x = (m[key(s)] ??= [0, 0, 0]); const v = s.win * s.n; x[0] += v; x[1] += 1; x[2] += v * v }
    return Object.fromEntries(Object.entries(m).sort().map(([k, [w, c, q]]) => [k, { lift: +(w / c).toFixed(2), sd: +Math.sqrt(Math.max(0, q / c - (w / c) ** 2) / c).toFixed(2), seats: c }]))
  }
  const led = ok.filter(g => g.led)
  const vows = seats.map(s => s.vowTurn)
  const houses: Record<string, number> = {}, pairs: Record<string, number> = {}
  const shares: number[] = []
  for (const w of winners) { const m = mainHouse(w.buys); houses[m.house] = (houses[m.house] ?? 0) + w.win; pairs[m.pair] = (pairs[m.pair] ?? 0) + w.win; shares.push(m.share) }
  const wsum = Math.max(1e-9, winners.reduce((n, w) => n + w.win, 0))
  const wl = winners.reduce((n, w) => n + w.win * w.legend, 0)
  const byMaster = lift(s => s.master)
  return {
    games: games.length, stalls: games.length - ok.length,
    ends: Object.fromEntries(Object.entries(games.reduce((m, g) => ({ ...m, [g.end]: (m[g.end] ?? 0) + 1 }), {} as Record<string, number>))),
    rounds: Object.fromEntries([...new Set(ok.map(g => g.n))].sort().map(n => [n, +mean(ok.filter(g => g.n === n).map(g => g.rounds)).toFixed(1)])),
    calamitiesBeaten: +mean(ok.map(g => g.beaten)).toFixed(2),
    winnerLegend: +(wl / wsum).toFixed(1),
    margin: +mean(margin).toFixed(1), spread: +mean(spread).toFixed(1),
    leaderAt30: { wins: +(mean(led.map(g => g.leaderWon))).toFixed(3), even: +mean(led.map(g => 1 / g.n)).toFixed(3), games: led.length },
    seatLift: lift(s => `seat ${s.pos}`),
    masterLift: Object.fromEntries(Object.entries(byMaster).map(([k, v]) => [SR_MASTERS.find(m => m.id === k)?.name ?? k, v])),
    vow: { medianTurn: median(vows.filter(v => v > 0)), neverKept: +(vows.filter(v => v < 0).length / Math.max(1, vows.length)).toFixed(3),
      byMaster: Object.fromEntries(SR_MASTERS.map(m => { const v = seats.filter(s => s.master === m.id).map(s => s.vowTurn); return [m.name, { median: median(v.filter(x => x > 0)), never: +(v.filter(x => x < 0).length / Math.max(1, v.length)).toFixed(2) }] })) },
    caravanEnd: { median: median(seats.map(s => s.caravanEnd)) },
    engineOnline: { medianTurn: median(seats.map(s => s.onlineTurn).filter(x => x > 0)), never: +(seats.filter(s => s.onlineTurn < 0).length / Math.max(1, seats.length)).toFixed(3) },
    caravanShareLate: +(seats.reduce((n, s) => n + s.caravanWaterLate, 0) / Math.max(1, seats.reduce((n, s) => n + s.waterLate, 0))).toFixed(3),
    omensPerTurn: +(seats.reduce((n, s) => n + s.omens, 0) / Math.max(1, seats.reduce((n, s) => n + s.turns, 0))).toFixed(2),
    waterPerTurn: +(seats.reduce((n, s) => n + s.water, 0) / Math.max(1, seats.reduce((n, s) => n + s.turns, 0))).toFixed(1),
    winnerMainShare: +mean(shares).toFixed(3),
    winnerHouse: Object.fromEntries(Object.entries(houses).sort().map(([k, v]) => [k, +(v / wsum).toFixed(3)])),
    winnerPair: Object.fromEntries(Object.entries(pairs).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / wsum).toFixed(3)])),
    water25: +(seats.filter(s => s.peakWater >= 25).length / Math.max(1, seats.length)).toFixed(3),
    drawsP99: quant(seats.flatMap(s => s.draws), 0.99),
    legendMix: { calamity: +(winners.reduce((n, w) => n + w.win * w.calamity, 0) / Math.max(1, wl)).toFixed(3), inscribed: +(winners.reduce((n, w) => n + w.win * w.inscribed, 0) / Math.max(1, wl)).toFixed(3), printed: +(winners.reduce((n, w) => n + w.win * w.printed, 0) / Math.max(1, wl)).toFixed(3) },
  }
}

/** The doc's target table against a run: one row a measure, `ok` when it is inside the band. */
export function targetsOf(s: ReturnType<typeof summarise>): { measure: string; target: string; now: string; ok: boolean }[] {
  const rows: { measure: string; target: string; now: string; ok: boolean }[] = []
  const add = (measure: string, target: string, now: string, ok: boolean) => rows.push({ measure, target, now, ok })
  const r = Object.values(s.rounds)
  add('Rounds a game, by player count', '13 to 20', Object.entries(s.rounds).map(([k, v]) => `${k}p ${v}`).join(', '), r.every(v => v >= 13 && v <= 20))
  add('Winner\'s margin', '7 Legend or less', String(s.margin), s.margin <= 7)
  add('Spread, first to last', '12 Legend or less', String(s.spread), s.spread <= 12)
  add('Leader at 30% of the game wins', 'even + 10 points at most', `${(100 * s.leaderAt30.wins).toFixed(0)}% (even ${(100 * s.leaderAt30.even).toFixed(0)}%)`, s.leaderAt30.wins <= s.leaderAt30.even + 0.1)
  const seat = Object.values(s.seatLift).map(x => x.lift)
  add('Seat lift', '0.9 to 1.1', `${Math.min(...seat)} to ${Math.max(...seat)}`, seat.every(v => v >= 0.9 && v <= 1.1))
  const ml = Object.values(s.masterLift).map(x => x.lift)
  add('Master lift', '0.85 to 1.15 each', `${Math.min(...ml)} to ${Math.max(...ml)}`, ml.every(v => v >= 0.85 && v <= 1.15))
  add('Vow kept, median turn', '5 to 8; never kept under 10%', `turn ${s.vow.medianTurn}; never ${(100 * s.vow.neverKept).toFixed(0)}%`, s.vow.medianTurn >= 5 && s.vow.medianTurn <= 8 && s.vow.neverKept < 0.1)
  add('Caravan size at game end, median', '4 to 5', String(s.caravanEnd.median), s.caravanEnd.median >= 4 && s.caravanEnd.median <= 5)
  add('Engine online (3+ Caravan triggers), median turn', '5 to 7', `turn ${s.engineOnline.medianTurn}; never ${(100 * s.engineOnline.never).toFixed(0)}%`, s.engineOnline.medianTurn >= 5 && s.engineOnline.medianTurn <= 7)
  add('Caravan share of Water, last third', '35% or more', `${(100 * s.caravanShareLate).toFixed(0)}%`, s.caravanShareLate >= 0.35)
  add('Winner\'s main House, share of buys', '55% or more', `${(100 * s.winnerMainShare).toFixed(0)}%`, s.winnerMainShare >= 0.55)
  const hw = Object.values(s.winnerHouse)
  add('Each House the winner\'s main', '15 to 35% of games', Object.entries(s.winnerHouse).map(([k, v]) => `${k} ${(100 * v).toFixed(0)}%`).join(', '), hw.length === 4 && hw.every(v => v >= 0.15 && v <= 0.35))
  add('Turns of 25+ Water', '3 to 8% of seat-games', `${(100 * s.water25).toFixed(1)}%`, s.water25 >= 0.03 && s.water25 <= 0.08)
  add('Cards drawn by effects a turn, 99th percentile', '12 or fewer', String(s.drawsP99), s.drawsP99 <= 12)
  const m = s.legendMix
  add('Legend mix: Calamities / Inscriptions / printed', '35-50% / 25-40% / under 25%', `${(100 * m.calamity).toFixed(0)}% / ${(100 * m.inscribed).toFixed(0)}% / ${(100 * m.printed).toFixed(0)}%`, m.calamity >= 0.35 && m.calamity <= 0.5 && m.inscribed >= 0.25 && m.inscribed <= 0.4 && m.printed < 0.25)
  add('Stalls', '0', String(s.stalls), s.stalls === 0)
  return rows
}

/** The run's levers: SR_RULES fields; Calamity costs (by id, or `all: -n` for every one); tolls (by id, or `all`). */
export function applyLevers(rules?: Record<string, unknown>, cal?: Record<string, number>, toll?: Record<string, number>) {
  if (rules) Object.assign(SR_RULES, rules)
  // printed Legend by cost: the lowest cost worth 1 and the lowest worth 2
  const pr = rules?.printed as [number, number] | undefined
  if (pr) for (const c of SR_MAIN_DECK) c.vp = c.cost >= pr[1] ? 2 : c.cost >= pr[0] ? 1 : 0
  for (const c of SR_CALAMITIES) {
    if (cal?.[c.id] !== undefined) c.cost = cal[c.id]
    else if (cal?.all !== undefined) c.cost += cal.all
    if (c.wl && toll?.[c.id] !== undefined) c.wl.toll = toll[c.id]
    else if (c.wl && toll?.all !== undefined) c.wl.toll = toll.all
  }
}

const isMain = process.argv[1]?.replace(/\\/g, '/').endsWith('sim/dc/srBalance.ts')
if (isMain) {
  const a = args(process.argv.slice(2))
  applyLevers(a.rules ? JSON.parse(a.rules) : undefined, a.cal ? JSON.parse(a.cal) : undefined, a.toll ? JSON.parse(a.toll) : undefined)
  const [lo, hi] = (a.players ?? '2-5').split('-').map(Number)
  const per = Number(a.games ?? 20), seed = Number(a.seed ?? 1)
  const t0 = performance.now()
  const games: Game[] = []
  // --merge a.json,b.json: the raw games of earlier runs (--raw), added up (one process a player count, run side by side)
  if (a.merge) for (const f of a.merge.split(',')) games.push(...(JSON.parse(readFileSync(f, 'utf8')) as Game[]))
  else for (let n = lo; n <= (hi || lo); n++) for (let g = 0; g < per; g++) games.push(playSr(n, seed, g))
  if (a.raw) { mkdirSync(dirname(a.raw), { recursive: true }); writeFileSync(a.raw, JSON.stringify(games)) }
  const sum = summarise(games)
  const res = { when: new Date().toLocaleDateString('sv'), seconds: Math.round((performance.now() - t0) / 1000), bot: 'expert', targets: targetsOf(sum), rules: { ...SR_RULES }, calamities: Object.fromEntries(SR_CALAMITIES.map(c => [c.id, { cost: c.cost, toll: c.wl?.toll ?? 0 }])), ...sum }
  if (a.quiet) console.log(JSON.stringify(res))
  else console.log(['| Measure | Target | Now | |', '| --- | --- | --- | --- |', ...res.targets.map(t => `| ${t.measure} | ${t.target} | ${t.now} | ${t.ok ? 'ok' : 'MISS'} |`)].join('\n'))
  const out = a.out ?? 'tools/wol/saltroadBalance.json'
  if (out !== 'none') { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, JSON.stringify(res, null, 1) + '\n') }
}
