// Emerald Dawn (War of Light Balanced) study: its shipped Champion (src/data/ml/wolbChampion.bin) plays itself at every
// seat, and the games are counted for the tier list and the strategy report (decision 658).
//   npx tsx tools/ml/wolb-study.ts <games> <players> <out.json>
// One player count a run (run several at once, then tools/ml/wolb-study-merge.mjs). It counts:
//   cards     the tier list's rows, as tools/ml/card-tiers.ts does (offered, bought, owners' lift, mean buy turn)
//   moves     on the bot's own turn, each kind of move: decisions where it was on offer, and times it was chosen
//   prompts   each card's question: how often it came, and what was answered (an option, or how many cards, 0 = none)
//   did       the game's own count of what each player did (wlbDid), winners and the rest
//   seats     commanders called (wlbCmd), villains beaten, VP bought, Will at the end, turns, VP
//   villains  each Super-Villain: games it came up in, times beaten
import { writeFileSync } from 'fs'
import { WL_MAIN_DECK, wlInfo } from '../../src/data/dcWolCards'
import { WLB_VILLAINS } from '../../src/data/wolbVillains'
import { runGame } from '../../src/sim/dc/runGame'
import type { Bot, Move } from '../../src/utils/dc/bots/types'
import { baseId, ownedCards, scoresOf } from '../../src/utils/dc/core'
import { Net, weightsFrom } from '../../src/utils/dc/ml/net'
import { netBot } from '../../src/utils/dc/ml/netBot'
import { syncWlPool } from '../../src/utils/dc/wolPatch'
import { readFileSync } from 'fs'

const GAMES = Number(process.argv[2] ?? 20)
const PLAYERS = Number(process.argv[3] ?? 4)
const OUT = process.argv[4] ?? `A:/claude-work/wolb-study/p${PLAYERS}.json`
syncWlPool({ wol: true, wlPool: 'balanced' })
const b = readFileSync('src/data/ml/wolbChampion.bin')
const net = new Net(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
const champ = JSON.parse(readFileSync('src/data/ml/wolbChampion.json', 'utf8'))
const plain = netBot(net, { name: 'champion' })

const inc = (o: Record<string, number>, k: string, n = 1) => { o[k] = (o[k] ?? 0) + n }
/** a turn move's kind: play, cycle, end, buy:<from>, ability:<first part of its key> */
const kindOf = (m: Move): string => m.kind === 'buy' ? `buy:${m.buy.from}` : m.kind === 'ability' ? `ability:${m.key.split(/[:|]/)[0]}` : m.kind
const moves = { offered: {} as Record<string, number>, chosen: {} as Record<string, number> }
const prompts: Record<string, { n: number; answers: Record<string, number> }> = {}
const bot: Bot = {
  ...plain,
  plan(st, pid, legal, rng) {
    const m = plain.plan!(st, pid, legal, rng)
    for (const k of new Set(legal.map(kindOf))) inc(moves.offered, k)
    if (m && m !== 'wait') inc(moves.chosen, kindOf(m))
    return m
  },
  answerAt(st, pid, prompt, rng) {
    const a = plain.answerAt?.(st, pid, prompt, rng) ?? null
    const k = `${prompt.kind}:${prompt.cardId}`
    const p = (prompts[k] ??= { n: 0, answers: {} })
    p.n++
    if (a) inc(p.answers, a.option ? `option:${a.option}` : `cards:${a.cards.length}`)
    return a
  },
}

interface Acc { offered: number; bought: number; seats: number; sum: number; turnSum: number }
const acc = new Map<string, Acc>()
const at = (id: string) => { let a = acc.get(id); if (!a) { a = { offered: 0, bought: 0, seats: 0, sum: 0, turnSum: 0 }; acc.set(id, a) } return a }
const did = { win: {} as Record<string, number>, rest: {} as Record<string, number>, winSeats: 0, restSeats: 0 }
const cmds: Record<string, { seats: number; share: number; calledTurn: number }> = {}
const villains: Record<string, { games: number; beaten: number }> = {}
const seatsOut: { won: number; vp: number; beat: number; vpBought: number; will: number; turns: number; cmd: string }[] = []
const ends: Record<string, number> = {}
let games = 0, seatsAll = 0, sumAll = 0, turnsAll = 0
const t0 = Date.now()
for (let g = 0; g < GAMES; g++) {
  const r = runGame({ set: 'wol', players: PLAYERS, seed: 9300 + PLAYERS, game: g, bots: bot, roundTripEvery: 0, checkEvery: 0, keepLog: false, stats: true, keepEnd: true, moveCap: 5000, setup: { balanced: true } })
  if (r.issues.length || !r.end || r.endReason === 'stall' || r.endReason === 'error') continue
  games++
  inc(ends, r.endReason)
  const end = r.end
  const scores = scoresOf(end)
  for (const [id, n] of Object.entries(r.offered ?? {})) at(baseId(id)).offered += n
  // a villain came up if it was beaten, or is face up on the stack at the end (the rest were never really picked)
  const up = end.svFaceUp && end.superVillains[0] ? baseId(end.superVillains[0]) : null
  for (const id of WLB_VILLAINS.map(c => c.id)) {
    const beaten = r.seats.reduce((n, pid) => n + (end.players[pid].wlTrophies ?? []).filter(t => baseId(t) === id).length, 0)
    if (beaten || id === up) { const v = (villains[id] ??= { games: 0, beaten: 0 }); v.games++; v.beaten += beaten }
  }
  r.seats.forEach((pid, i) => {
    const p = end.players[pid]
    for (const [turn, id] of r.stats![i].buys) { if (id === 'vp' || id === 'sv') continue; const a = at(baseId(id)); a.bought++; a.turnSum += turn }
    const share = r.winners.includes(pid) ? 1 / r.winners.length : 0
    const idx = share * PLAYERS
    seatsAll++; sumAll += idx; turnsAll += r.stats![i].turns
    for (const id of new Set(ownedCards(p).map(baseId))) { const a = at(id); a.seats++; a.sum += idx }
    const won = share > 0
    if (won) did.winSeats++; else did.restSeats++
    for (const [k, n] of Object.entries(p.wlbDid ?? {})) inc(won ? did.win : did.rest, k, n)
    const cmd = p.wlbCmd ?? '(none)'
    const c = (cmds[cmd] ??= { seats: 0, share: 0, calledTurn: 0 })
    c.seats++; c.share += idx; c.calledTurn += r.stats![i].called
    seatsOut.push({ won: idx, vp: scores.find(s => s.pid === pid)?.vp ?? 0, beat: p.wlBeat ?? 0, vpBought: r.stats![i].buys.filter(x => x[1] === 'vp').length, will: p.wlbWill ?? 0, turns: r.stats![i].turns, cmd })
  })
  if (games % 5 === 0) console.log(PLAYERS, 'players:', games, 'games', Math.round((Date.now() - t0) / 1000), 's')
}
const mean = sumAll / seatsAll
const r4 = (n: number) => Math.round(n * 10000) / 10000
const rows = WL_MAIN_DECK.filter(c => c.type !== 'starter' && c.type !== 'weakness' && (acc.get(c.id)?.offered ?? 0) > 0).map(c => {
  const a = acc.get(c.id)
  return [c.id, wlInfo(c.id)?.colour ?? 'none', c.type, c.cost, a?.offered ?? 0, a?.bought ?? 0, a?.seats ?? 0, a && a.seats ? r4(a.sum / a.seats - mean) : 0, a && a.bought ? Math.round((a.turnSum / a.bought) * 100) / 100 : 0]
})
writeFileSync(OUT, JSON.stringify({ champion: champ.label, players: PLAYERS, games, seats: seatsAll, turns: turnsAll, rows, moves, prompts, did, cmds, villains, ends, seatsOut, mean }))
console.log('done', PLAYERS, 'players', games, 'games', Math.round((Date.now() - t0) / 1000), 's ->', OUT)
