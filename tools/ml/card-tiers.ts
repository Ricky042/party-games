// Card tiers for a DC set: the shipped champion plays itself at every seat, and each card is measured two ways:
//   take rate  = bought / (player-turns it lay in the Line-Up within the player's Power)  — what the bot wants
//   lift       = how the seats that ended owning it did, in fair shares (1.00 is even)     — what it is worth (confounded: a winning seat buys more)
// Run: npx tsx tools/ml/card-tiers.ts <games per player count> <out.json> [wol|base]
// It writes the rows the tier list reads ({ games, seats, rows: [id, colour, type, cost, offered, bought, seats, lift, turn] }):
// src/data/wolTiers.json for War of Light, src/data/baseTiers.json for the base set (tools/wol/build.mjs shows both).
import { readFileSync, writeFileSync } from 'fs'
import { MAIN_DECK } from '../../src/data/dcCards'
import { WL_MAIN_DECK, wlInfo } from '../../src/data/dcWolCards'
import { runGame } from '../../src/sim/dc/runGame'
import { baseId, ownedCards } from '../../src/utils/dc/core'
import { Net, weightsFrom } from '../../src/utils/dc/ml/net'
import { netBot } from '../../src/utils/dc/ml/netBot'
import { HABITS, sightFor, withPassiveRules } from '../../src/utils/dc/ml/rules'

const GAMES = Number(process.argv[2] ?? 20)
const OUT = process.argv[3] ?? 'A:/claude-work/tiers/tiers.json'
const SET = (process.argv[4] ?? 'wol') as 'wol' | 'base'
const b = readFileSync(SET === 'base' ? 'src/data/ml/baseChampion.bin' : 'src/data/ml/wolChampion.bin')
const net = new Net(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
// the bots as the app plays them: War of Light's Champion keeps its passive habits; the base Champion is the bare net
const bot = SET === 'base' ? netBot(net, { name: 'champion' }) : withPassiveRules(netBot(net, { name: 'champion', see: sightFor(HABITS) }), HABITS)
const DECK = SET === 'base' ? MAIN_DECK : WL_MAIN_DECK
const PLAYERS = SET === 'base' ? [2, 3, 4, 5] : [4, 5]

interface Acc { offered: number; bought: number; seats: number; sum: number; turnSum: number }
const acc = new Map<string, Acc>()
const at = (id: string) => { let a = acc.get(id); if (!a) { a = { offered: 0, bought: 0, seats: 0, sum: 0, turnSum: 0 }; acc.set(id, a) } return a }
let games = 0, seatsAll = 0, sumAll = 0
const t0 = Date.now()
for (const players of PLAYERS) {
  for (let g = 0; g < GAMES; g++) {
    const r = runGame({ set: SET, players, seed: 9100, game: g, bots: bot, roundTripEvery: 0, checkEvery: 0, keepLog: false, stats: true, keepEnd: true, moveCap: 4000 })
    if (r.issues.length || !r.end || r.endReason === 'stall' || r.endReason === 'error') continue
    games++
    for (const [id, n] of Object.entries(r.offered ?? {})) at(baseId(id)).offered += n
    r.seats.forEach((pid, i) => {
      for (const [turn, id] of r.stats![i].buys) { const a = at(baseId(id)); a.bought++; a.turnSum += turn }
      const share = r.winners.includes(pid) ? 1 / r.winners.length : 0
      const idx = share * players
      seatsAll++; sumAll += idx
      for (const id of new Set(ownedCards(r.end!.players[pid]).map(baseId))) { const a = at(id); a.seats++; a.sum += idx }
    })
    if (games % 10 === 0) console.log(games, 'games', Math.round((Date.now() - t0) / 1000), 's')
  }
}
const mean = sumAll / seatsAll
const r4 = (n: number) => Math.round(n * 10000) / 10000
const rows = DECK.filter(c => c.type !== 'starter' && c.type !== 'weakness').map(c => {
  const a = acc.get(c.id)
  const colour = SET === 'base' ? 'none' : wlInfo(c.id)?.colour ?? 'none'
  return [c.id, colour, c.type, c.cost, a?.offered ?? 0, a?.bought ?? 0, a?.seats ?? 0, a && a.seats ? r4(a.sum / a.seats - mean) : 0, a && a.bought ? Math.round((a.turnSum / a.bought) * 100) / 100 : 0]
})
writeFileSync(OUT, JSON.stringify({ games, seats: seatsAll, players: PLAYERS, rows }))
console.log('done', games, 'games', Math.round((Date.now() - t0) / 1000), 's ->', OUT)
