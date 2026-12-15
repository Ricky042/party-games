// Merge tools/ml/wolb-study.ts runs (one per player count) into Emerald Dawn's tier rows (src/data/wolbTiers.json, the
// format tools/ml/card-tiers.ts writes) and one study file for the report (decision 658).
//   node tools/ml/wolb-study-merge.mjs <label> [dir]   reads <dir>/<label>-p{2,3,4,5}.json, writes <dir>/<label>.json
import { existsSync, readFileSync, writeFileSync } from 'fs'

const label = process.argv[2]
const dir = process.argv[3] ?? 'A:/claude-work/wolb-study'
if (!label) { console.error('usage: node tools/ml/wolb-study-merge.mjs <label> [dir]'); process.exit(1) }
const parts = [2, 3, 4, 5].map(n => `${dir}/${label}-p${n}.json`).filter(existsSync).map(f => JSON.parse(readFileSync(f, 'utf8')))
if (!parts.length) { console.error('no runs for', label); process.exit(1) }
const add = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v; return a }

// tier rows: sum the counts; the lift is re-weighted by owner seats (each part's lift is against its own mean)
const rows = new Map()
for (const p of parts) for (const [id, colour, type, cost, offered, bought, seats, lift, turn] of p.rows) {
  const r = rows.get(id) ?? { id, colour, type, cost, offered: 0, bought: 0, seats: 0, liftSum: 0, turnSum: 0 }
  r.offered += offered; r.bought += bought; r.seats += seats; r.liftSum += lift * seats; r.turnSum += turn * bought
  rows.set(id, r)
}
const r4 = n => Math.round(n * 10000) / 10000
const tierRows = [...rows.values()].map(r => [r.id, r.colour, r.type, r.cost, r.offered, r.bought, r.seats, r.seats ? r4(r.liftSum / r.seats) : 0, r.bought ? Math.round((r.turnSum / r.bought) * 100) / 100 : 0])
const games = parts.reduce((n, p) => n + p.games, 0)
const seats = parts.reduce((n, p) => n + p.seats, 0)
const players = parts.map(p => p.players)
writeFileSync('src/data/wolbTiers.json', JSON.stringify({ games, seats, players, champion: label, rows: tierRows }))

const moves = { offered: {}, chosen: {} }
const prompts = {}
const did = { win: {}, rest: {}, winSeats: 0, restSeats: 0 }
const cmds = {}, villains = {}, ends = {}
const byPlayers = {}
for (const p of parts) {
  add(moves.offered, p.moves.offered); add(moves.chosen, p.moves.chosen)
  for (const [k, v] of Object.entries(p.prompts)) { const q = (prompts[k] ??= { n: 0, answers: {} }); q.n += v.n; add(q.answers, v.answers) }
  add(did.win, p.did.win); add(did.rest, p.did.rest); did.winSeats += p.did.winSeats; did.restSeats += p.did.restSeats
  for (const [k, v] of Object.entries(p.cmds)) add((cmds[k] ??= {}), v)
  for (const [k, v] of Object.entries(p.villains)) add((villains[k] ??= {}), v)
  add(ends, p.ends)
  const s = p.seatsOut, win = s.filter(x => x.won > 0), rest = s.filter(x => x.won === 0)
  const avg = (xs, k) => (xs.length ? Math.round((xs.reduce((a, x) => a + x[k], 0) / xs.length) * 100) / 100 : 0)
  byPlayers[p.players] = { games: p.games, turns: Math.round((p.turns / p.seats) * 10) / 10,
    win: Object.fromEntries(['vp', 'beat', 'vpBought', 'will', 'turns'].map(k => [k, avg(win, k)])),
    rest: Object.fromEntries(['vp', 'beat', 'vpBought', 'will', 'turns'].map(k => [k, avg(rest, k)])) }
}
writeFileSync(`${dir}/${label}.json`, JSON.stringify({ champion: label, games, seats, players, moves, prompts, did, cmds, villains, ends, byPlayers }, null, 1))
console.log(`merged ${label}: ${games} games at ${players.join(', ')} players -> src/data/wolbTiers.json, ${dir}/${label}.json`)
