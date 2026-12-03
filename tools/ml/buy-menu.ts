// What the shipped Champion buys first from a starter deck with N Power and a Line-Up of random main-deck cards (no hand,
// nothing played, no commander called). For each Power: how often each card is bought on the turns it lay in the Line-Up
// within the Power, and what else is chosen (Kick, a Victory Point, ending the turn). Run:
//   npx tsx tools/ml/buy-menu.ts <trials per Power> <out.json>
import { readFileSync, writeFileSync } from 'fs'
import { WL_MAIN_DECK } from '../../src/data/dcWolCards'
import { runGame } from '../../src/sim/dc/runGame'
import type { DcState } from '../../src/types/dc'
import { clone } from '../../src/utils/dc/core'
import { legalMoves } from '../../src/utils/dc/bots/moves'
import { mix, mulberry32 } from '../../src/utils/dc/bots/rng'
import { Net, weightsFrom } from '../../src/utils/dc/ml/net'
import { netBot } from '../../src/utils/dc/ml/netBot'
import { HABITS, sightFor, withPassiveRules } from '../../src/utils/dc/ml/rules'

const TRIALS = Number(process.argv[2] ?? 400)
const OUT = process.argv[3] ?? 'A:/claude-work/tiers/buy-menu.json'
const b = readFileSync('src/data/ml/wolChampion.bin')
const net = new Net(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
const bot = withPassiveRules(netBot(net, { name: 'champion', see: sightFor(HABITS) }), HABITS)
const POWERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12]
const pool = WL_MAIN_DECK.filter(c => c.type !== 'weakness' && c.type !== 'starter' && !(c as { superVillain?: boolean }).superVillain)
const out: Record<number, { picked: Record<string, number>; offered: Record<string, number>; other: Record<string, number>; n: number; cycleFirst?: number }> = {}

// the first room where a player can act, from a game cut short
let first: DcState | null = null
runGame({ set: 'wol', players: 4, seed: 4242, bots: bot, roundTripEvery: 0, checkEvery: 0, keepLog: false, moveCap: 4, onState: st => { if (!first && st.phase === 'playing' && st.turn) first = clone(st) } })
const base = first as DcState | null
if (!base) throw new Error('no playable room')
const pid = base.turn!.pid
for (const power of POWERS) {
  const res: { picked: Record<string, number>; offered: Record<string, number>; other: Record<string, number>; n: number; cycleFirst?: number } = { picked: {}, offered: {}, other: {}, n: 0 }
  for (let t = 0; t < TRIALS; t++) {
    const rng = mulberry32(mix(power, t, 77))
    const st = clone(base)
    const want = st.lineUp.length
    const picks = new Set<string>()
    while (picks.size < want) picks.add(pool[Math.floor(rng() * pool.length)].id)
    st.lineUp = [...picks].map((id, i) => `${id}#${900 + i}`)
    const p = st.players[pid]
    p.discard = [...p.discard, ...p.hand]
    p.hand = []
    st.turn!.power = power
    st.turn!.spent = 0
    const legal = legalMoves(st, pid)
    const move0 = bot.plan!(st, pid, legal, rng)
    // with cycling taken away: the card it would take from this Line-Up
    const move = bot.plan!(st, pid, legal.filter(m => m.kind !== 'cycle'), rng)
    res.n++
    if (move0 && move0 !== 'wait' && move0.kind === 'cycle') res.cycleFirst = (res.cycleFirst ?? 0) + 1
    for (const m of legal) if (m.kind === 'buy' && m.buy.from === 'lineUp') { const id = m.buy.inst.split('#')[0]; res.offered[id] = (res.offered[id] ?? 0) + 1 }
    if (move && move !== 'wait' && move.kind === 'buy') {
      const key = move.buy.from === 'lineUp' ? move.buy.inst.split('#')[0] : move.buy.from
      if (move.buy.from === 'lineUp') res.picked[key] = (res.picked[key] ?? 0) + 1
      else res.other[key] = (res.other[key] ?? 0) + 1
    } else { const k = !move ? 'none' : move === 'wait' ? 'wait' : move.kind; res.other[k] = (res.other[k] ?? 0) + 1 }
  }
  out[power] = res
  console.log('power', power, 'other', JSON.stringify(res.other))
}
writeFileSync(OUT, JSON.stringify({ trials: TRIALS, lineUp: base.lineUp.length, out }, null, 1))
console.log('done ->', OUT)
