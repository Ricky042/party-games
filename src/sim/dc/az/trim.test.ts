// War of Light "az" (docs/az.md, S3): a room with its log cut to the turn plays exactly as the whole room does. If an
// engine rule ever reads an older entry, this fails.
import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import { trimLog } from '../../../utils/dc/trimLog'
import type { DcState } from '../../../types/dc'
import { FastNet } from '../../../utils/dc/ml/fastNet'
import { weightsFrom } from '../../../utils/dc/ml/net'
import { netBot } from '../../../utils/dc/ml/netBot'
import { GREEDY } from '../policies/greedy'
import { RANDOM } from '../policies/random'
import { runGame } from '../runGame'

describe('the trimmed log', () => {
  it('keeps the entries since the turn began', () => {
    const log = [['turn', 1], ['play', 2], ['turn', 3], ['play', 4], ['buy', 5]].map(([kind, n]) => ({ kind, n }))
    const st = { log, logCount: 5 } as unknown as DcState
    expect(trimLog(st).log.map(e => e.n)).toEqual([3, 4, 5])
    expect(trimLog(st).logCount).toBe(5)
    expect(trimLog(trimLog(st)).log).toHaveLength(3)
  })

  // the champion's own games, as self-play runs them, to the end: the final round and the scoring included
  it('changes no War of Light game, at 2 to 5 players', { timeout: 300_000 }, () => {
    const b = readFileSync('src/data/ml/wolChampion.bin')
    const e0 = new FastNet(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
    const net = netBot(e0, { name: 'sample', sample: true })
    for (const players of [2, 3, 4, 5]) for (const bot of players < 4 ? [GREEDY, RANDOM] : [GREEDY, RANDOM, net]) {
      const play = (fast: boolean) => {
        let held = 0
        const r = runGame({
          set: 'wol', players, seed: 9100 + players, game: 0, bots: bot, roundTripEvery: 0, moveCap: bot === net ? 6000 : 1200,
          trimLog: fast, checkEvery: fast ? 50 : 1, onState: s => { held += s.log.length },
        })
        return { held, end: r.endReason, game: [r.winners, r.scores, r.moves, r.turns, r.endReason, r.log, r.issues.map(i => i.message), r.answerFallbacks] }
      }
      const whole = play(false), cut = play(true)
      expect(cut.game).toEqual(whole.game)
      expect(cut.held).toBeLessThan(whole.held)
      if (bot === net) expect(cut.end).not.toBe('stall')
    }
  })
})
