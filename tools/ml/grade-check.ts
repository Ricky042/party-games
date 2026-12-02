// Move grades (docs/ml.md "Move grades"): a one-off check of the cut-offs with the shipped Champion. Seat 0's turn moves
// from a few Champion games are graded three ways: (a) the Champion's own move, (b) another legal move picked at random,
// (c) (a) again in other guessed worlds (how far the noise moves a grade). Prints the counts of each grade.
// Run: npx tsx tools/ml/grade-check.ts [games] [players] [--set base] (War of Light's Champion by default; --set base
// grades the base set's, which plays the net's own moves)
import { readFileSync } from 'fs'
import { runGame } from '../../src/sim/dc/runGame'
import type { DcState } from '../../src/types/dc'
import { promptOf, waitingOn } from '../../src/utils/dcLogic'
import { canAct, clone } from '../../src/utils/dc/core'
import { legalMoves } from '../../src/utils/dc/bots/moves'
import { mulberry32 } from '../../src/utils/dc/bots/rng'
import { GRADE_KINDS, gradeTurnMove, type GradeKind } from '../../src/utils/dc/ml/grades'
import { redactFor } from '../../src/utils/dc/ml/moment'
import { Net, weightsFrom } from '../../src/utils/dc/ml/net'
import { netBot } from '../../src/utils/dc/ml/netBot'
import { HABITS, sightFor, withPassiveRules } from '../../src/utils/dc/ml/rules'

const args = process.argv.slice(2)
const at = args.indexOf('--set')
const SET: 'wol' | 'base' = at >= 0 && args[at + 1] === 'base' ? 'base' : 'wol'
const pos = args.filter((_, i) => at < 0 || (i !== at && i !== at + 1))
const GAMES = Number(pos[0] ?? 6), PLAYERS = Number(pos[1] ?? 4)
const b = readFileSync(SET === 'base' ? 'src/data/ml/baseChampion.bin' : 'src/data/ml/wolChampion.bin')
const net = new Net(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
const bot = SET === 'base' ? netBot(net, { name: 'champion' }) : withPassiveRules(netBot(net, { name: 'champion', see: sightFor(HABITS) }), HABITS)

const spots: DcState[] = []
for (let g = 0; g < GAMES; g++) {
  let k = 0
  runGame({ set: SET, players: PLAYERS, seed: 7, game: g, bots: bot, roundTripEvery: 0, checkEvery: 0, keepLog: false, moveCap: 4000, onState: st => {
    if (st.phase !== 'playing' || !st.turn || st.turn.pid !== st.seatOrder[0] || waitingOn(st).length || promptOf(st, st.turn.pid) || !canAct(st, st.turn.pid)) return
    if (legalMoves(st, st.turn.pid).length < 3) return
    if (++k % 3 === 0) spots.push(clone(st))
  } })
}
console.log(`${spots.length} positions from ${GAMES} ${SET} games at ${PLAYERS} players`)

const tally = () => Object.fromEntries(GRADE_KINDS.map(x => [x, 0])) as Record<GradeKind, number>
const own = tally(), other = tally()
const order = (x: GradeKind) => ['brilliant', 'great', 'best', 'book', 'excellent', 'good', 'inaccuracy', 'mistake', 'miss', 'blunder'].indexOf(x)
let apart = 0, n = 0, seSum = 0
const losses: number[] = []
const t0 = Date.now()
spots.forEach((st, i) => {
  const me = st.turn!.pid
  const r = redactFor(st, me)
  const legal = legalMoves(r, me)
  const mine = bot.plan!(r, me, legal, mulberry32(i))
  if (!mine || mine === 'wait') return
  const a = gradeTurnMove(net, r, me, mine, 5)
  const rng = mulberry32(1000 + i)
  const pick = legal[Math.floor(rng() * legal.length)]
  const o = gradeTurnMove(net, r, me, pick, 5)
  const c = gradeTurnMove(net, r, me, mine, 5, { worldOffset: 100 })
  if (a) { own[a.kind]++; n++; seSum += a.se }
  if (o) { other[o.kind]++; losses.push(o.loss) }
  // two or more steps apart on the scale from Best to Blunder (Brilliant, Great, Best and Book count as one)
  const step = (x: GradeKind) => Math.max(2, order(x))
  if (a && c && Math.abs(step(a.kind) - step(c.kind)) >= 2) apart++
})
const pct = (x: number, of: number) => `${((100 * x) / Math.max(1, of)).toFixed(1)}%`
const show = (t: Record<GradeKind, number>) => { const all = Object.values(t).reduce((s, x) => s + x, 0); return GRADE_KINDS.map(x => `${x} ${t[x]} (${pct(t[x], all)})`).join(', ') }
console.log(`(a) the Champion's own move: ${show(own)}`)
console.log(`(b) a random legal move: ${show(other)}`)
console.log(`(c) noise: ${apart} of ${n} two or more grades apart (${pct(apart, n)}); mean standard error ${(seSum / Math.max(1, n)).toFixed(2)} pts`)
losses.sort((x, y) => x - y)
console.log(`(b) loss quartiles: ${[0.25, 0.5, 0.75, 0.9].map(q => losses[Math.floor(q * (losses.length - 1))]?.toFixed(2)).join(' / ')} pts; ${((Date.now() - t0) / 1000).toFixed(0)} s`)
