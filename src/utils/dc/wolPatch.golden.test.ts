// The pinned War of Light games (docs/games/dc-wol-balanced.md): original War of Light must play exactly as it did before
// War of Light Balanced's keyword rework (docs/games/dc-war-of-light-rework.md). Seeded whole games, every state after every
// move hashed, against hashes recorded on the code before the rework touched the engine. A rule meant for Balanced only that
// leaks into War of Light moves a hash.
//   WOL_GOLDEN=print npx vitest run src/utils/dc/wolPatch.golden.test.ts   prints the hashes (to record them again, only for a
//   change that is meant to change War of Light itself)
import { createHash } from 'crypto'
import { describe, expect, it } from 'vitest'
import { RANDOM } from '../../sim/dc/policies/random'
import { GREEDY } from '../../utils/dc/bots/greedy'
import { botFor } from './bots/drive'
import { runGame, type RunOptions } from '../../sim/dc/runGame'
import { normalizeDc } from './core'
import type { Bot } from './bots/types'

function hashGame(o: RunOptions): string {
  const h = createHash('sha256')
  let n = 0
  const rec = runGame({
    ...o,
    prepare: s => ({ ...s, createdAt: 0 }),
    onState: s => {
      h.update(JSON.stringify(s))
      if (++n % 5 === 0) h.update(JSON.stringify(normalizeDc(JSON.parse(JSON.stringify(s)))))
    },
  })
  h.update(JSON.stringify([rec.winners, rec.scores, rec.moves, rec.turns, rec.endReason, rec.issues.map(i => [i.kind, i.message, i.move])]))
  return `${rec.moves}:${h.digest('hex').slice(0, 24)}`
}

const GAMES: [string, () => RunOptions][] = [
  ['wol:3:random', () => ({ set: 'wol', players: 3, seed: 6101, game: 0, bots: RANDOM, roundTripEvery: 5, moveCap: 2500, setup: { balanced: false } })],
  ['wol:3:greedy', () => ({ set: 'wol', players: 3, seed: 6102, game: 0, bots: GREEDY, roundTripEvery: 5, moveCap: 2500, setup: { balanced: false } })],
  ['wol:3:expert', () => ({ set: 'wol', players: 3, seed: 6103, game: 0, bots: botFor('expert', 'wol') as Bot, roundTripEvery: 0, moveCap: 2500, setup: { balanced: false } })],
  ['wol:4:random:draft', () => ({ set: 'wol', players: 4, seed: 6104, game: 1, bots: RANDOM, roundTripEvery: 7, moveCap: 2500, setup: { balanced: false, draft: true } })],
]

/** Recorded 2026-12-08 on ecc8f6e6, before any of the rework's engine code. */
const PINNED: Record<string, string> = {
  'wol:3:random': '2500:288e15877abcce69910c7ced',
  'wol:3:greedy': '1412:5afd08b2e343747e84dc0fab',
  'wol:3:expert': '967:a0ef80742998815d961c3ea6',
  'wol:4:random:draft': '2500:995ba878a0defdef28590ba2',
}

describe('War of Light plays exactly as it did (the pinned games)', () => {
  for (const [key, o] of GAMES) {
    it(key, () => {
      const got = hashGame(o())
      if (process.env.WOL_GOLDEN === 'print') console.log(`  '${key}': '${got}',`)
      expect(got).toBe(PINNED[key])
    }, 120_000)
  }
})
