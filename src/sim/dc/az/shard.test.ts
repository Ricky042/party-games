// WLS2 (docs/az.md, S6): rows written and read back byte for byte, a shard whole or refused. The Python reader
// (ml/wolaz/shards.py) is checked against the same rows only when asked, as parity.test.ts is:
//   AZ_PARITY=1 npx vitest run src/sim/dc/az/shard.test.ts     (PowerShell: $env:AZ_PARITY='1')
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { E, G, K, MAX_OPT, MAX_TOK, S, SEATS, encBytes } from '../../../utils/dc/az/encode'
import { azNetWith } from '../../../utils/dc/az/fastNet'
import { SIDE, azBrain, randomWeights } from '../../../utils/dc/az/net'
import { madeUpEnc } from '../../../utils/dc/az/testkit'
import { mulberry32 } from '../../../utils/dc/bots/rng'
import { playGame, type Row } from './actor'
import { azManifest, writeModel } from './model'
import { decodeShard, encodeShard, readShard, writeShard } from './shard'
import { inputsHash, rowText, targetsHash } from './testrows'

const PYTHON = 'A:/claude-work/ml-venv/Scripts/python.exe'
const asked = process.env.AZ_PARITY === '1'
const dir = mkdtempSync(join(existsSync('A:/claude-work/az') ? 'A:/claude-work/az' : tmpdir(), 'shard-test-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

/** A made-up row: the longest lists there can be, and numbers a lossy packing would change (-0, the smallest float, a
 *  whole row of zeros, a row with every number set). */
function made(seed: number, nTok: number, nOpt: number): Row {
  const r = mulberry32(seed)
  const enc = madeUpEnc(seed, nTok, nOpt)
  enc.glob[0] = -0
  enc.glob[1] = 1e-45
  enc.glob[G - 1] = -3.5
  if (seed % 2) enc.seat.fill(0)
  else enc.seat.fill(0.25)
  if (nTok) { enc.tokX.fill(1, 0, E); enc.tokX[nTok * E - 1] = -0 }
  if (nOpt) { enc.optNum.fill(0, 0, K); enc.optNum[nOpt * K - 1] = 7 }
  if (nTok === MAX_TOK) enc.cut = { tokens: 3, options: 0 }
  const floats = (n: number) => Float32Array.from({ length: n }, () => r())
  return {
    enc, game: 4_000_000_000 + seed, at: 70_000, move: 69_999, turn: 201, players: 2 + (seed % 4), seat: seed % 2, ask: (seed % 2) as 0 | 1,
    capped: (seed % 3) as 0 | 1 | 2, chosen: Math.max(0, nOpt - 1), sims: 16, rootValue: r(), value: floats(SEATS), side: floats(SIDE),
    pi: floats(nOpt), prior: floats(nOpt), q: floats(nOpt), visits: Uint16Array.from({ length: nOpt }, () => Math.floor(r() * 17)),
  }
}

const played = playGame({ current: azBrain(azNetWith(randomWeights(1))) }, { seed: 31, game: 1, players: 5, p: 0.4, n: 8, depth: 1, turnCap: 60 })
const rows: Row[] = [...played.rows, made(1, MAX_TOK, 1), made(2, 1, MAX_OPT), made(3, 0, 0), made(4, 17, 5), made(5, 0, 3)]

/** In place of the engine's fingerprint, which these aren't about (it costs half a minute here). */
const HERE = { engineHash: 'this engine' } as const

describe('az WLS2 shards', () => {
  it('give back every row, byte for byte, with the manifest and the writer\'s notes', () => {
    expect(played.rows.length).toBeGreaterThan(50)
    const file = join(dir, 'a.wls2')
    const size = writeShard(file, rows, { run: 'test', seed: 31 }, HERE)
    expect(readFileSync(file).length).toBe(size)
    const read = readShard(file)
    expect(read.header.format).toBe('WLS2')
    expect(read.header.rows).toBe(rows.length)
    expect(read.header.info).toEqual({ run: 'test', seed: 31 })
    expect(read.header.manifest).toEqual(JSON.parse(JSON.stringify(azManifest(HERE))))
    expect(read.rows.map(r => encBytes(r.enc))).toEqual(rows.map(r => encBytes(r.enc)))
    expect(read.rows.map(rowText)).toEqual(rows.map(rowText))
    // and again from what was read
    expect(Buffer.from(encodeShard(read.rows, read.header.info, HERE)).equals(readFileSync(file))).toBe(true)
  })

  it('say the caps and the engine their rows were made under, and the side targets\' scales', () => {
    const under = { turnCap: 7, moveCap: 8, engineHash: 'abc' }
    expect(decodeShard(encodeShard(rows.slice(0, 2), {}, under)).header.manifest).toMatchObject({ ...under, sideScale: { vp: 30, turns: 100, beaten: 1 } })
  })

  it('are smaller than their inputs laid out in full', () => {
    const real = encodeShard(played.rows, {}, HERE)
    const dense = played.rows.reduce((a, r) => a + 4 * (G + SEATS * S + r.enc.nTok * E + r.enc.nOpt * K) + r.enc.nTok * 3, 0)
    console.log(`az shard: ${played.rows.length} rows, ${Math.round(real.length / played.rows.length)} bytes a row (dense inputs alone ${Math.round(dense / played.rows.length)})`)
    expect(real.length).toBeLessThan(dense / 3)
  })

  it('hold no rows, if there are none', () => {
    expect(decodeShard(encodeShard([], {}, HERE)).rows).toEqual([])
  })

  it('appear whole under their name, with nothing left beside them', () => {
    const d = mkdtempSync(join(dir, 'w-'))
    // what a writer killed half way left there before: written over
    writeFileSync(join(d, 'b.wls2.tmp'), 'half a shard')
    writeShard(join(d, 'b.wls2'), rows.slice(0, 3), {}, HERE)
    expect(readdirSync(d)).toEqual(['b.wls2'])
    expect(readShard(join(d, 'b.wls2')).rows).toHaveLength(3)
  })

  it('refuse anything but a whole shard', () => {
    const whole = encodeShard(rows.slice(0, 4), {}, HERE)
    for (const cut of [0, 3, 7, 40, whole.length >> 1, whole.length - 1]) expect(() => decodeShard(whole.subarray(0, cut))).toThrow('WLS2')
    const longer = new Uint8Array(whole.length + 1)
    longer.set(whole)
    expect(() => decodeShard(longer)).toThrow('WLS2')
    const other = whole.slice()
    other[3] = 49
    expect(() => decodeShard(other)).toThrow('not a shard')
    // a byte changed in the body: the stream's checksum
    const damaged = whole.slice()
    damaged[whole.length - 9] ^= 1
    expect(() => decodeShard(damaged)).toThrow('WLS2')
  })

  it('hold sampled rows too, with the log odds in place of the search\'s targets', () => {
    const none = new Float32Array(0)
    const sampled = rows.map((r, i): Row => ({ ...r, sims: 0, pi: none, prior: none, q: none, visits: new Uint16Array(0), logp: -i / 7 }))
    const bytes = encodeShard(sampled, { record: 'all' }, HERE)
    const read = decodeShard(bytes)
    expect(read.header.columns.map(c => c.name)).toContain('logp')
    expect(read.header.columns.map(c => c.name)).not.toContain('pi')
    expect(read.rows.map(rowText)).toEqual(sampled.map(rowText))
    expect(Buffer.from(encodeShard(read.rows, read.header.info, HERE)).equals(Buffer.from(bytes))).toBe(true)
    expect(() => encodeShard([sampled[0], rows[1]])).toThrow('searched and sampled')
    expect(() => encodeShard([rows[0], sampled[1]])).toThrow('searched and sampled')
    expect(() => encodeShard([{ ...sampled[0], logp: -Infinity }])).toThrow('logp')
  })

  it('refuse a row whose lists don\'t fit its encoding', () => {
    expect(() => encodeShard([{ ...rows[0], pi: new Float32Array(1) }])).toThrow('wrong length')
  })
})

describe.skipIf(!asked)('az WLS2 shards in Python', () => {
  const python = (...args: string[]) => spawnSync(PYTHON, ['-B', '-m', 'wolaz.shards', ...args], { cwd: resolve('ml'), encoding: 'utf8', maxBuffer: 64e6 })

  it('reads the same bytes, row for row, and the model takes its batches', () => {
    expect(existsSync(PYTHON)).toBe(true)
    const model = join(dir, 'model')
    writeModel(model, randomWeights(1), HERE)
    const files = [join(dir, 'p1.wls2'), join(dir, 'p2.wls2')]
    writeShard(files[0], rows.slice(0, 40), { run: 'py' }, HERE)
    writeShard(files[1], rows.slice(40), {}, HERE)
    const r = python(...files.map(f => resolve(f)), '--model', resolve(model), '--batch', '32')
    expect(r.stderr).toBe('')
    expect(r.status).toBe(0)
    const lines = r.stdout.trim().split('\n').map(l => JSON.parse(l))
    const per = [...lines[0].per, ...lines[1].per] as Record<string, number | string>[]
    expect(lines[0].info).toEqual({ run: 'py' })
    expect(per.map(x => x.inputs)).toEqual(rows.map(inputsHash))
    expect(per.map(x => x.targets)).toEqual(rows.map(targetsHash))
    const scalars = (x: Record<string, unknown>) => ['game', 'at', 'move', 'turn', 'players', 'seatAt', 'ask', 'capped', 'chosen', 'sims', 'nTok', 'nOpt', 'cutTok', 'cutOpt', 'rootValue'].map(k => x[k])
    expect(per.map(scalars)).toEqual(rows.map(r => scalars({
      ...r, seatAt: r.seat, nTok: r.enc.nTok, nOpt: r.enc.nOpt, cutTok: r.enc.cut?.tokens ?? 0, cutOpt: r.enc.cut?.options ?? 0, rootValue: Math.fround(r.rootValue),
    })))
    const done = lines[2]
    console.log(`az shard in Python: ${done.collated} rows collated and run, ${done.options} options, losses ${JSON.stringify(done.losses)}`)
    expect(done.collated).toBe(rows.length)
    expect(done.options).toBe(rows.reduce((a, r) => a + r.enc.nOpt, 0))
  }, 600_000)

  it('refuses a shard cut short', () => {
    const file = join(dir, 'short.wls2')
    writeFileSync(file, encodeShard(rows.slice(0, 3), {}, HERE).subarray(0, -50))
    const r = python(resolve(file))
    expect(r.status).not.toBe(0)
    expect(r.stderr).toContain('ValueError')
  }, 600_000)
})
