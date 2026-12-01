// The self-play runner (docs/az.md, S6): what it keeps straight from one start to the next, and the runner itself as it
// is run, bundled and forking its workers.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { afterAll, describe, expect, it } from 'vitest'
import { randomWeights } from '../../../utils/dc/az/net'
import { writeModel } from './model'
import { NUMBERS_FILE, NUMBER_BLOCK, gameNumbers, snapshotNames } from './runfiles'
import { readShard } from './shard'

const dir = mkdtempSync(join(existsSync('A:/claude-work/az') ? 'A:/claude-work/az' : tmpdir(), 'run-test-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
const fresh = () => mkdtempSync(join(dir, 'n-'))
const take = (deal: () => number, n: number) => Array.from({ length: n }, deal)

describe('az run: game numbers', () => {
  it('never deals a number twice, however the start before ended', () => {
    const out = fresh()
    const first = take(gameNumbers(out), NUMBER_BLOCK + 3)
    expect(first).toEqual(Array.from({ length: NUMBER_BLOCK + 3 }, (_, i) => i))
    // killed there, nothing said: the next start goes on past everything it may have dealt
    const second = take(gameNumbers(out), 2)
    expect(second).toEqual([2 * NUMBER_BLOCK, 2 * NUMBER_BLOCK + 1])
    expect(take(gameNumbers(out), 1)).toEqual([3 * NUMBER_BLOCK])
    // the player mix is by number, in twenties
    expect(NUMBER_BLOCK % 20).toBe(0)
  })

  it('has a number on the disk above any it has dealt', () => {
    const out = fresh()
    const deal = gameNumbers(out)
    for (let i = 0; i < 2 * NUMBER_BLOCK + 1; i++) {
      const game = deal()
      expect(JSON.parse(readFileSync(join(out, NUMBERS_FILE), 'utf8')).next).toBeGreaterThan(game)
    }
  })

  it('refuses a directory that holds games and says nothing of their numbers, or says something else', () => {
    const lines = fresh()
    writeFileSync(join(lines, 'games.jsonl'), '{"game":0}\n')
    expect(() => gameNumbers(lines)).toThrow(NUMBERS_FILE)
    const shards = fresh()
    mkdirSync(join(shards, 'shards'))
    writeFileSync(join(shards, 'shards', 'a.wls2'), '')
    expect(() => gameNumbers(shards)).toThrow(NUMBERS_FILE)
    const bad = fresh()
    for (const text of ['{"next":-1}', '{}', '{"next":1.5}', 'half']) {
      writeFileSync(join(bad, NUMBERS_FILE), text)
      expect(() => gameNumbers(bad)).toThrow()
    }
  })
})

describe('az run: snapshot names', () => {
  it('gives each folder a name of its own', () => {
    expect(snapshotNames(['x/old', 'y/old', 'z/older', 'w/old'])).toEqual(['old', 'old~2', 'older', 'old~3'])
    const awkward = snapshotNames(['x/old', 'y/old', 'z/old~2', '/'])
    expect(new Set(awkward).size).toBe(4)
    expect(awkward.every(n => n !== '')).toBe(true)
  })
})

describe('az run: the runner', () => {
  it('deals new games when it starts again in its directory, and tells apart snapshots whose folders share a name', async () => {
    const bundle = join(dir, 'actors.mjs')
    await build({ entryPoints: [resolve('src/sim/dc/az/run.ts')], bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'warning' })
    const models = [join(dir, 'a', 'old'), join(dir, 'b', 'old')]
    models.forEach((m, i) => writeModel(m, randomWeights(6 + i)))
    const out = join(dir, 'run')
    const start = () => spawnSync(process.execPath, [
      bundle, '--out', out, '--p', '0.3', '--n', '4', '--depth', '0', '--workers', '1', '--games', '6', '--turn-cap', '8',
      '--seed', '5', '--snapshots', models.join(','), '--no-opt-out',
    ], { encoding: 'utf8', timeout: 150_000 })
    for (let i = 0; i < 2; i++) {
      const r = start()
      expect(r.stderr).toBe('')
      expect(r.status).toBe(0)
    }
    const games = readFileSync(join(out, 'games.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l) as { game: number; seats: string[]; error?: string })
    expect(games.map(g => g.error).filter(Boolean)).toEqual([])
    expect(games.map(g => g.game)).toEqual([...[0, 1, 2, 3, 4, 5], ...[0, 1, 2, 3, 4, 5].map(i => NUMBER_BLOCK + i)])
    expect(new Set(games.flatMap(g => g.seats))).toEqual(new Set(['', 'old', 'old~2']))
    const used: Record<string, string> = {}
    for (const f of readdirSync(join(out, 'shards'))) Object.assign(used, readShard(join(out, 'shards', f)).header.info.snapshots)
    expect(Object.keys(used).sort()).toEqual(['old', 'old~2'])
    expect(used.old).not.toBe(used['old~2'])
  }, 300_000)
})
