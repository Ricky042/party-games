// Emerald Dawn decks (decision 660): what each seat's deck is made of, beyond its main colour, and how it did. The shipped
// Champion plays itself, as in wolb-study.ts; at each game's end every seat's bought cards are profiled (colour shares,
// the keywords that cross colours: Ember, Black Lanterns, Surveil, Entomb; and each colour's own), and the game's log
// counts what it did with them: Ember set off, Black Lanterns flipped, Delves and what each Delve destroyed.
//   npx tsx tools/ml/wolb-decks.ts <games> <players> <out.json>
import { readFileSync, writeFileSync } from 'fs'
import { wlInfo } from '../../src/data/dcWolCards'
import { runGame } from '../../src/sim/dc/runGame'
import type { Bot } from '../../src/utils/dc/bots/types'
import { baseId, cardOf, scoresOf } from '../../src/utils/dc/core'
import { Net, weightsFrom } from '../../src/utils/dc/ml/net'
import { netBot } from '../../src/utils/dc/ml/netBot'
import { syncWlPool } from '../../src/utils/dc/wolPatch'
import { wlbHasKw, wlbOwned } from '../../src/utils/dc/wolb'

const GAMES = Number(process.argv[2] ?? 20)
const PLAYERS = Number(process.argv[3] ?? 4)
const OUT = process.argv[4] ?? `A:/claude-work/wolb-decks/p${PLAYERS}.json`
syncWlPool({ wol: true, wlPool: 'balanced' })
const b = readFileSync('src/data/ml/wolbChampion.bin')
const net = new Net(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
const plain = netBot(net, { name: 'champion' })

/** a card is a Black Lantern: a front that flips when destroyed, or its flipped side */
const isBl = (id: string) => !!cardOf(id).blFront || baseId(id).startsWith('wlBl')
const has = (id: string, k: string) => JSON.stringify(wlInfo(baseId(id)) ?? {}).includes(`"k":"${k}"`)
const KWS = ['madness', 'undying', 'recall', 'delve', 'will', 'resurrect', 'entomb', 'ember', 'construct'] as const

// each Delve's destroyed cards, by seat, for the game being played (the bot's own answer to the DELVE prompt)
let fodder: Record<string, { n: number; cost: number; ember: number; bl: number; delves: number }> = {}
const bot: Bot = {
  ...plain,
  answerAt(st, pid, prompt, rng) {
    const a = plain.answerAt?.(st, pid, prompt, rng)
    if (a && prompt.kind === 'choose' && prompt.verb === 'DELVE') {
      const f = (fodder[pid] ??= { n: 0, cost: 0, ember: 0, bl: 0, delves: 0 })
      f.delves++
      for (const c of a.cards) { f.n++; f.cost += cardOf(c).cost; if (wlInfo(baseId(c))?.ember) f.ember++; if (isBl(c)) f.bl++ }
    }
    return a
  },
}

const seats: unknown[] = []
const t0 = Date.now()
let games = 0
for (let g = 0; g < GAMES; g++) {
  fodder = {}
  const r = runGame({ set: 'wol', players: PLAYERS, seed: 9700 + PLAYERS, game: g, bots: bot, roundTripEvery: 0, checkEvery: 0, stats: true, keepEnd: true, moveCap: 5000, setup: { balanced: true } })
  if (r.issues.length || !r.end || r.endReason === 'stall' || r.endReason === 'error') continue
  games++
  const end = r.end
  const scores = scoresOf(end)
  const did = (pid: string, f: (e: (typeof r.log)[number]) => boolean) => r.log.filter(e => e.by === pid && f(e)).length
  for (const pid of r.seats) {
    const p = end.players[pid]
    // the cards bought or gained (no starters, Weaknesses or Victory Points), in the deck or the Crypt at the end
    const cards = [...wlbOwned(end, pid), ...(p.crypt ?? [])].filter(c => { const k = cardOf(c); return k.type !== 'starter' && k.type !== 'weakness' && baseId(c) !== 'wlVp' && !baseId(c).startsWith('wlc') })
    const colours: Record<string, number> = {}
    for (const c of cards) { const col = wlInfo(baseId(c))?.colour ?? (baseId(c).startsWith('wlBl') ? 'black' : 'none'); colours[col] = (colours[col] ?? 0) + Math.max(1, cardOf(c).cost) }
    const kw: Record<string, number> = {}
    for (const c of cards) {
      for (const k of KWS) if (wlbHasKw(c, k)) kw[k] = (kw[k] ?? 0) + 1
      if (isBl(c)) kw.bl = (kw.bl ?? 0) + 1
      if (has(c, 'surveil')) kw.surveil = (kw.surveil ?? 0) + 1
    }
    const share = r.winners.includes(pid) ? 1 / r.winners.length : 0
    seats.push({
      won: share * PLAYERS, vp: scores.find(s => s.pid === pid)?.vp ?? 0, cards: cards.length, colours, kw,
      emberFires: did(pid, e => e.kind === ('keyword' as never) && e.note === 'ember'),
      blFlips: did(pid, e => e.kind === ('rebirth' as never)),
      delveCost: r.log.filter(e => e.by === pid && e.kind === ('keyword' as never) && e.note === 'delve').reduce((n, e) => n + (e.count ?? 0), 0),
      fodder: fodder[pid] ?? { n: 0, cost: 0, ember: 0, bl: 0, delves: 0 },
      did: p.wlbDid ?? {}, cmd: p.wlbCmd ?? null,
    })
  }
  if (games % 10 === 0) console.log(PLAYERS, 'players:', games, 'games', Math.round((Date.now() - t0) / 1000), 's')
}
writeFileSync(OUT, JSON.stringify({ players: PLAYERS, games, seats }))
console.log('done', PLAYERS, 'players', games, 'games', Math.round((Date.now() - t0) / 1000), 's ->', OUT)
