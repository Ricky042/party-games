// War of Light "az" (docs/az.md, S7): the trainer (ml/wolaz) against the actor's own shards. It needs the training
// environment (A:\claude-work\ml-venv, torch), so it runs only when asked, as parity.test.ts does:
//   AZ_PARITY=1 npx vitest run src/sim/dc/az/train.test.ts     (PowerShell: $env:AZ_PARITY='1')
// Here toy shards are played and written (searched ones for AZ, sampled ones for PPO); ml/wolaz/checks.py does the
// checking (the window's batches against collate's, losses that fall, a kill and a resume giving identical weights, the
// actor's log odds against PyTorch's, what is refused); and the models it exports must load here and play.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_OPT, MAX_TOK, SEATS } from '../../../utils/dc/az/encode'
import { azNetWith } from '../../../utils/dc/az/fastNet'
import { SIDE, azBrain, flatOf, randomWeights, type Weights } from '../../../utils/dc/az/net'
import { madeUpEnc, stressWeights } from '../../../utils/dc/az/testkit'
import { playGame, type Row } from './actor'
import { readModel, writeModel } from './model'
import { writeShard } from './shard'

const PYTHON = 'A:/claude-work/ml-venv/Scripts/python.exe'
const asked = process.env.AZ_PARITY === '1'

/** `shards` shards of `each` games played by `w`: searched rows, or with 'all' every sampled decision. */
function shards(dir: string, w: Weights, record: 'searched' | 'all', count: number, each: number, first = 0) {
  mkdirSync(dir, { recursive: true })
  const brain = azBrain(azNetWith(w))
  const info = { weights: createHash('sha256').update(new Uint8Array(flatOf(w).buffer)).digest('hex') }
  let rows = 0
  for (let s = 0; s < count; s++) {
    const held: Row[] = []
    for (let g = 0; g < each; g++) {
      const game = first + s * each + g
      const out = playGame({ current: brain }, { seed: 5, game, p: record === 'all' ? 0 : 0.6, n: 4, depth: 0, turnCap: 30, record })
      expect(out.error).toBeUndefined()
      for (const r of out.rows) held.push(r)
    }
    rows += held.length
    writeShard(join(dir, `s${String(s).padStart(3, '0')}.wls2`), held, { ...info, ...(record === 'all' ? { record } : {}) })
  }
  return rows
}

/** Rows no game makes: the longest lists, empty ones, no options. */
function edges(dir: string) {
  mkdirSync(dir, { recursive: true })
  const sizes = [[MAX_TOK, 1], [1, MAX_OPT], [0, 0], [17, 5], [0, 3], [5, 0], [MAX_TOK, MAX_OPT], [1, 2]]
  const made = sizes.map(([nTok, nOpt], i): Row => {
    const enc = madeUpEnc(i + 1, nTok, nOpt)
    enc.glob[0] = -0
    const floats = (n: number) => Float32Array.from({ length: n }, (_, k) => Math.fround(1 / (k + i + 2)))
    return {
      enc, game: i, at: i, move: i, turn: i, players: 2 + (i % 4), seat: i % 2, ask: 0, capped: 0, chosen: 0, sims: 1,
      rootValue: 0.5, value: floats(SEATS), side: floats(SIDE), pi: floats(nOpt), prior: floats(nOpt), q: floats(nOpt),
      visits: new Uint16Array(nOpt),
    }
  })
  writeShard(join(dir, 'a.wls2'), made.slice(0, 3), {})
  writeShard(join(dir, 'b.wls2'), made.slice(3), {})
}

describe.skipIf(!asked)('az trainer', () => {
  it('passes its checks on toy shards, and the models it exports load here and play', () => {
    expect(existsSync(PYTHON)).toBe(true)
    const dir = mkdtempSync(join(existsSync('A:/claude-work/az') ? 'A:/claude-work/az' : tmpdir(), 'train-test-'))
    try {
      const az = randomWeights(1), ppo = stressWeights(3), old = stressWeights(4)
      writeModel(join(dir, 'az_model'), az)
      writeModel(join(dir, 'ppo_model'), ppo)
      const made = {
        // played by a net with opinions, learnt by a blank one: its search's targets say something there is to learn
        az: shards(join(dir, 'az'), stressWeights(2), 'searched', 14, 2),
        ppo: shards(join(dir, 'ppo'), ppo, 'all', 10, 1),
        old: shards(join(dir, 'old'), old, 'all', 2, 1, 100),
      }
      edges(join(dir, 'edge'))
      console.log(`az trainer: toy rows ${JSON.stringify(made)}`)
      const r = spawnSync(PYTHON, ['-B', '-m', 'wolaz.checks', resolve(dir)], { cwd: resolve('ml'), encoding: 'utf8', maxBuffer: 64e6 })
      if (r.status !== 0) console.log(`${r.stdout}${r.stderr}`)
      expect(r.status).toBe(0)
      const out = JSON.parse(r.stdout.trim().split('\n').pop()!) as { az_export: string; ppo_export: string }
      console.log(`az trainer checks: ${JSON.stringify(out, null, 1)}`)
      for (const [from, was] of [[out.az_export, az], [out.ppo_export, ppo]] as const) {
        const read = readModel(from)
        expect(read.changed).toEqual([])
        expect(flatOf(read.weights).some((x, i) => x !== flatOf(was)[i])).toBe(true)
        const brain = azBrain(azNetWith(read.weights))
        const searched = playGame({ current: brain }, { seed: 6, game: 1, p: 0.3, n: 4, depth: 1, turnCap: 25 })
        const sampled = playGame({ current: brain }, { seed: 6, game: 2, p: 0, turnCap: 25, record: 'all' })
        expect([searched.error, sampled.error]).toEqual([undefined, undefined])
        expect(searched.rows.length).toBeGreaterThan(0)
        expect(sampled.rows.length).toBeGreaterThan(0)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 900_000)
})
