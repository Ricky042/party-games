// War of Light "az" (docs/az.md, S3): the proof that a speed change changed no game. Seeded whole games of every DC set
// at 2 to 5 players (every state after every move, what Firebase would be sent and would read back, every Undo on
// offer), pure-net games and searched decisions on a seeded random net, hashed into golden.json.
//   AZ_GOLDEN=record npx vitest run src/sim/dc/az/golden.test.ts    (on the code as it was)
//   AZ_GOLDEN=1      npx vitest run src/sim/dc/az/golden.test.ts    (on the changed code)
// Skipped otherwise: any rules or card change moves the hashes, as it should, so CI must not hold them.
import { createHash } from 'crypto'
import { readFileSync, writeFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../../types/dc'
import { canAct } from '../../../utils/dcLogic'
import { dcPatch, normalizeDc, undoable, undoTo } from '../../../utils/dc/core'
import { netBrain } from '../../../utils/dc/az/brain'
import { gumbelSearch, searchBot } from '../../../utils/dc/az/search'
import { legalMoves } from '../../../utils/dc/bots/moves'
import { mulberry32 } from '../../../utils/dc/bots/rng'
import type { Bot } from '../../../utils/dc/bots/types'
import { FastNet } from '../../../utils/dc/ml/fastNet'
import { randomWeights } from '../../../utils/dc/ml/net'
import { netBot } from '../../../utils/dc/ml/netBot'
import { GREEDY } from '../policies/greedy'
import { RANDOM } from '../policies/random'
import { runGame, type RunOptions } from '../runGame'
import { SET_KEYS } from '../setups'

const MODE = process.env.AZ_GOLDEN
const FILE = 'src/sim/dc/az/golden.json'

/** One game's hash: each state in turn, the Firebase patch that makes it, what a phone reads back, the Undo it offers,
 *  then how the game ended. */
function hashGame(o: RunOptions): string {
  const h = createHash('sha256')
  let prev: DcState | null = null
  let n = 0
  const rec = runGame({
    ...o,
    // the lobby's clock reading is the one thing in a room that isn't seeded
    prepare: s => ({ ...s, createdAt: 0 }),
    onState: s => {
      h.update(JSON.stringify(s))
      if (prev) {
        h.update(JSON.stringify(dcPatch(prev, s)))
        const pid = prev.turn?.pid
        if (pid && canAct(prev, pid) && undoable(prev, s, pid)) h.update(JSON.stringify(undoTo(prev, s, pid)))
      }
      if (++n % 7 === 0) h.update(JSON.stringify(normalizeDc(JSON.parse(JSON.stringify(s)))))
      prev = s
    },
  })
  h.update(JSON.stringify([rec.winners, rec.scores, rec.moves, rec.turns, rec.endReason, rec.log, rec.issues.map(i => [i.kind, i.message, i.move]), rec.answerFallbacks]))
  return `${rec.moves}:${h.digest('hex').slice(0, 24)}`
}

function hashes(): Record<string, string> {
  const out: Record<string, string> = {}
  const net = new FastNet(randomWeights(77))
  const brain = netBrain(net, 'random')
  const sample = netBot(net, { name: 'sample', sample: true })
  for (const set of SET_KEYS) for (const players of [2, 3, 4, 5]) {
    for (const [name, bot] of [['greedy', GREEDY], ['random', RANDOM]] as [string, Bot][]) {
      out[`${set}:${players}:${name}`] = hashGame({ set, players, seed: 8800 + players, game: 0, bots: bot, roundTripEvery: 5, moveCap: 2500 })
    }
  }
  for (const players of [2, 3, 4, 5]) for (const game of [0, 1]) {
    out[`wol:${players}:net${game}`] = hashGame({ set: 'wol', players, seed: 8900 + players, game, bots: sample, roundTripEvery: 5, moveCap: 1500 })
  }
  // searched games (every searched decision's target and q-hat too)
  for (const players of [4, 5]) {
    const h = createHash('sha256')
    const search = searchBot(brain, { n: 8, depth: 2, gumbel: true, onSearch: (_p, r) => h.update(JSON.stringify([r.index, r.searched, Array.from(r.pi), Array.from(r.q), Array.from(r.visits), r.refused, r.inner])) })
    const game = hashGame({ set: 'wol', players, seed: 8950, game: 0, bots: [sample, search], botAt: [1, 0, 0, 0, 0].slice(0, players), roundTripEvery: 0, moveCap: 900 })
    out[`wol:${players}:search`] = `${game}:${h.digest('hex').slice(0, 24)}`
  }
  // one decision searched to the turn's end
  const states: DcState[] = []
  runGame({ set: 'wol', players: 4, seed: 8960, game: 0, bots: sample, roundTripEvery: 0, moveCap: 600, prepare: s => ({ ...s, createdAt: 0 }), onState: s => states.push(s) })
  const deep = createHash('sha256')
  for (let i = 40; i < states.length; i += 60) {
    const st = states[i]
    if (!st.turn || !canAct(st, st.turn.pid)) continue
    const r = gumbelSearch(brain, { st, pid: st.turn.pid, ask: { kind: 'move' }, choices: legalMoves(st, st.turn.pid) }, { n: 8, skipPrior: 2, gumbel: true }, mulberry32(i))
    deep.update(JSON.stringify([r.index, Array.from(r.pi), Array.from(r.q), r.inner]))
  }
  out['wol:4:deep'] = deep.digest('hex').slice(0, 24)
  return out
}

describe.skipIf(!MODE)('az golden games', () => {
  it('plays every seeded game as recorded', { timeout: 600_000 }, () => {
    const now = hashes()
    if (MODE === 'record') writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n')
    expect(now).toEqual(JSON.parse(readFileSync(FILE, 'utf8')))
  })
})
