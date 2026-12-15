// Emerald Dawn colour check (decision 659): is a colour the Champion ignores really weak, or only a habit it learned?
// One seat may buy Line-Up cards of one colour only (Victory Points, the kick and Super-Villains stay open); the other seats
// play freely. Its share of wins against a fair 1/players says how good that colour is to build, played by that bot.
//   npx tsx tools/ml/wolb-colour-test.ts <net|planner> <colours|not:colours|free> <games> <players> <out.json>
// colours: one or more joined by + (red+green); not:black+white buys every colour but those. OVERLAY=<wolBalanced.json>
// plays another version of the overlay (an older one from git, to test the rules as they were).
// net: the shipped Emerald Dawn Champion at every seat. planner: the hand-written planner at every seat (it learned nothing
// from self-play, so it carries no habit), the locked seat with the planner's own colour plan for that colour.
import { readFileSync, writeFileSync } from 'fs'
import { wlInfo } from '../../src/data/dcWolCards'
import { runGame } from '../../src/sim/dc/runGame'
import { PLANNER, plannerFor } from '../../src/utils/dc/bots/planner'
import type { Bot, Move } from '../../src/utils/dc/bots/types'
import { baseId, cardOf } from '../../src/utils/dc/core'
import { Net, weightsFrom } from '../../src/utils/dc/ml/net'
import { netBot } from '../../src/utils/dc/ml/netBot'
import { setBalancedOverride, syncWlPool } from '../../src/utils/dc/wolPatch'

const MODE = process.argv[2] ?? 'net'
const COLOUR = process.argv[3] ?? 'free'
const GAMES = Number(process.argv[4] ?? 100)
const PLAYERS = Number(process.argv[5] ?? 3)
const OUT = process.argv[6] ?? `A:/claude-work/wolb-colour/${MODE}-${COLOUR}-p${PLAYERS}.json`
if (process.env.OVERLAY) setBalancedOverride(JSON.parse(readFileSync(process.env.OVERLAY, 'utf8')).patch)
syncWlPool({ wol: true, wlPool: 'balanced' })
const NOT = COLOUR.startsWith('not:')
const SET = new Set(COLOUR.replace(/^not:/, '').split('+'))
const allowed = (colour: string | undefined) => !colour || (NOT ? !SET.has(colour) : SET.has(colour))

/** a buy of a Line-Up card of another colour: not allowed for the locked seat */
const offColour = (m: Move) => m.kind === 'buy' && m.buy.from === 'lineUp' && !allowed(wlInfo(baseId(m.buy.inst))?.colour)
const keep = (legal: readonly Move[]) => { const ok = legal.filter(m => !offColour(m)); return ok.length ? ok : legal }

let free: Bot, locked: Bot
if (MODE === 'net') {
  const b = readFileSync('src/data/ml/wolbChampion.bin')
  const net = new Net(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
  free = netBot(net, { name: 'champion' })
  // the net alone, kept to a colour it doesn't want, buys almost nothing and banks Victory Points: that measures its habit,
  // not the colour. So whenever it would spend or end the turn (anything but a play or an ability), the locked seat buys the
  // costliest Line-Up card of its colour it can afford (the net picks between equal costs); the net plays everything else.
  const cost = (m: Move) => m.kind === 'buy' && m.buy.from === 'lineUp' ? cardOf(baseId(m.buy.inst)).cost : -1
  locked = COLOUR === 'free' ? free : {
    ...free, name: 'locked', plan: (st, pid, legal, rng) => {
      const ok = keep(legal)
      const m = free.plan!(st, pid, ok, rng)
      if (!m || m === 'wait' || m.kind === 'play' || m.kind === 'ability') return m
      const on = ok.filter(x => cost(x) >= 0 && !offColour(x))
      if (!on.length) return m
      const top = Math.max(...on.map(cost))
      return free.plan!(st, pid, on.filter(x => cost(x) === top), rng) ?? m
    },
  }
} else {
  free = PLANNER
  const own = COLOUR === 'free' || NOT || SET.size > 1 ? PLANNER : plannerFor(COLOUR, { colour: COLOUR })
  locked = COLOUR === 'free' ? PLANNER : { ...own, name: 'locked', move: (v, legal, rng) => own.move(v, keep(legal), rng) }
}

let games = 0, share = 0, vp = 0, vpRest = 0, bought = 0, boughtOn = 0
const t0 = Date.now()
for (let g = 0; g < GAMES; g++) {
  const bots = [locked, ...Array.from({ length: PLAYERS - 1 }, () => free)]
  const r = runGame({ set: 'wol', players: PLAYERS, seed: 9500 + PLAYERS, game: g, bots, roundTripEvery: 0, checkEvery: 0, keepLog: false, stats: true, keepEnd: true, moveCap: 5000, setup: { balanced: true } })
  if (r.issues.length || !r.end || r.endReason === 'stall' || r.endReason === 'error') continue
  games++
  // runGame seats bots[(seat + game) % n]: the locked bot (index 0) sits at seat (n - g % n) % n
  const seat = (PLAYERS - (g % PLAYERS)) % PLAYERS
  const pid = r.seats[seat]
  if (r.winners.includes(pid)) share += 1 / r.winners.length
  const scores = r.scores ?? []
  const mine = scores.find(s => s.pid === pid)?.vp ?? 0
  vp += mine
  vpRest += scores.filter(s => s.pid !== pid).reduce((n, s) => n + s.vp, 0) / Math.max(1, PLAYERS - 1)
  for (const [, id] of r.stats![seat].buys) { if (id === 'vp' || id === 'sv') continue; bought++; if (allowed(wlInfo(baseId(id))?.colour)) boughtOn++ }
  if (games % 10 === 0) console.log(MODE, COLOUR, PLAYERS, 'p:', games, 'games', Math.round((Date.now() - t0) / 1000), 's')
}
const out = { mode: MODE, colour: COLOUR, players: PLAYERS, games, winRate: share / games, fair: 1 / PLAYERS, vp: vp / games, vpRest: vpRest / games, onColour: bought ? boughtOn / bought : 0, cardsBought: bought / games }
writeFileSync(OUT, JSON.stringify(out))
console.log(JSON.stringify(out))
