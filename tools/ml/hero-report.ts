// The base Champion's games by player count and by hero, for the War of Light artifact's Champion tab: the scores at
// each table size, how often each hero wins, and how the Champion plays each hero (what it buys more of than it does on
// average). Reads the rows `node tools/ml/draft-table.mjs <seats> <workers> base --keep` leaves (every seat the
// Champion, heroes dealt evenly). Run from the repo root:
//   npx tsx tools/ml/hero-report.ts [sim-out/draft/base-rows.jsonl] [src/data/baseHeroes.json]
import { createReadStream, readFileSync, writeFileSync } from 'fs'
import { createInterface } from 'readline'
import type { Row } from '../../src/sim/dc/pool'
import { styleOf } from '../../src/sim/dc/ml/style'
import { SUPER_HEROES } from '../../src/data/dcCards'
import { cardOf } from '../../src/utils/dcLogic'

const src = process.argv[2] ?? 'sim-out/draft/base-rows.jsonl'
const out = process.argv[3] ?? 'src/data/baseHeroes.json'
const champ = JSON.parse(readFileSync('src/data/ml/baseChampion.json', 'utf8'))

const rows: Row[] = []
for await (const line of createInterface({ input: createReadStream(src), crlfDelay: Infinity })) {
  if (!line) continue
  const r = JSON.parse(line) as Row
  if (!r.issue) rows.push(r)
}

const r1 = (x: number) => Math.round(x * 10) / 10
const r3 = (x: number) => Math.round(x * 1000) / 1000
const COUNTS = [...new Set(rows.map(r => r.n))].sort((a, b) => a - b)

// the table sizes: every seat's score, the winner's, the runner-up's gap, the game's length
const counts = COUNTS.map(n => {
  const at = rows.filter(r => r.n === n)
  const seats = at.flatMap(r => r.s)
  const top = at.map(r => [...r.s].sort((a, b) => b.vp - a.vp))
  return {
    players: n, games: at.length,
    score: r1(seats.reduce((a, s) => a + s.vp, 0) / seats.length),
    winner: r1(top.reduce((a, t) => a + t[0].vp, 0) / top.length),
    margin: r1(top.reduce((a, t) => a + t[0].vp - t[1].vp, 0) / top.length),
    last: r1(top.reduce((a, t) => a + t[t.length - 1].vp, 0) / top.length),
    turns: r1(at.reduce((a, r) => a + r.turns, 0) / at.length / n),
  }
})

// the heroes: each seat named after its hero, so styleOf reads one hero's seats
const byHero: Row[] = rows.map(r => ({ ...r, s: r.s.map(s => ({ ...s, b: s.h })) }))
const all = styleOf(rows.map(r => ({ ...r, s: r.s.map(s => ({ ...s, b: 'all' })) })), 'all')
const heroes = SUPER_HEROES.map(h => {
  const st = styleOf(byHero, h.id)
  const by = COUNTS.map(n => {
    const seats = rows.filter(r => r.n === n).flatMap(r => r.s.filter(s => s.h === h.id))
    return { players: n, seats: seats.length, win: r3(seats.reduce((a, s) => a + s.w, 0) / Math.max(1, seats.length)), score: r1(seats.reduce((a, s) => a + s.vp, 0) / Math.max(1, seats.length)) }
  })
  // what it buys more and less of on this hero than on the others, by ratio, among cards bought often enough to tell
  const lift = Object.keys(all.buys).filter(id => all.buys[id] >= 0.15)
    .map(id => ({ id, name: cardOf(id).name, rate: r3(st.buys[id] ?? 0), avg: r3(all.buys[id]), lift: r3((st.buys[id] ?? 0) / all.buys[id]) }))
    .sort((a, b) => b.lift - a.lift)
  return {
    id: h.id, name: h.name, text: h.text, by,
    // its wins against an even share, over the table sizes (1 is even)
    vsEven: r3(by.reduce((a, c) => a + c.win * c.players, 0) / by.length),
    style: { power: r1(st.powerPerTurn), turns: r1(st.turns), cards: r1(st.cardsAtEnd), weakness: r3(st.weaknessShare), byCost: st.byCost.map(x => Math.round(x * 100) / 100) },
    more: lift.slice(0, 5).filter(x => x.lift > 1.15),
    less: lift.slice(-5).reverse().filter(x => x.lift < 0.87),
  }
}).sort((a, b) => b.vsEven - a.vsEven)

const average = { power: r1(all.powerPerTurn), turns: r1(all.turns), cards: r1(all.cardsAtEnd), weakness: r3(all.weaknessShare), byCost: all.byCost.map(x => Math.round(x * 100) / 100) }
writeFileSync(out, JSON.stringify({ champion: champ.label, games: rows.length, counts, average, heroes }, null, 1) + '\n')
console.log(`wrote ${out}: ${rows.length} games`)
