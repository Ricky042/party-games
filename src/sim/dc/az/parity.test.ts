// Net v5 in TypeScript and in PyTorch is one net (docs/az.md, S5). The model files round-trip here every run; the
// comparison with Python needs the training environment (A:\claude-work\ml-venv, torch) and runs only when asked:
//   AZ_PARITY=1 npx vitest run src/sim/dc/az/parity.test.ts     (PowerShell: $env:AZ_PARITY='1')
// It writes a model with something in every weight, seeded decisions of 2 to 5 players and made-up ones with the longest
// token and option lists, each with what net.ts says of it, into A:\claude-work\az\parity, then runs
// ml/wolaz/parity.py on them (CPU, and the GPU where there is one; within 1e-4).
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CARD_DIM, CARD_HASH, CARD_TABLE, NCARDS } from '../../../utils/dc/az/cards'
import { MAX_OPT, MAX_TOK, encode, type Enc } from '../../../utils/dc/az/encode'
import { AzNet, flatOf, netManifest } from '../../../utils/dc/az/net'
import { madeUpEnc, pointsOf, stressWeights } from '../../../utils/dc/az/testkit'
import { azManifest, readModel, warmStart, writeModel } from './model'

const PYTHON = 'A:/claude-work/ml-venv/Scripts/python.exe'
const asked = process.env.AZ_PARITY === '1'

/** Run `go` on a model directory of its own, gone afterwards. */
function inDir(go: (dir: string) => void) {
  const dir = mkdtempSync(join(existsSync('A:/claude-work/az') ? 'A:/claude-work/az' : tmpdir(), 'model-test-'))
  try { go(dir) } finally { rmSync(dir, { recursive: true, force: true }) }
}
const manifestOf = (dir: string) => JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<string, unknown>
const sha = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')
const tableBytes = () => Buffer.from(CARD_TABLE.buffer, CARD_TABLE.byteOffset, CARD_TABLE.byteLength)

/** The model in `dir` made to look as one saved when there was a card fewer. */
function aCardFewer(dir: string) {
  writeFileSync(join(dir, 'cards.bin'), tableBytes().subarray(0, (NCARDS - 1) * CARD_DIM * 4))
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ ...manifestOf(dir), cards: NCARDS - 1, cardHash: '00000000', cardsSha256: sha(join(dir, 'cards.bin')) }))
}

/** For the tests that aren't about the engine: a name in place of its fingerprint (which costs half a minute here). */
const HERE = { engineHash: 'this engine' } as const

describe('az net v5: the model files', () => {
  it('writes a model and reads the same numbers back, and refuses another layout\'s', () => {
    const dir = mkdtempSync(join(existsSync('A:/claude-work/az') ? 'A:/claude-work/az' : tmpdir(), 'model-test-'))
    try {
      const w = stressWeights(4)
      writeModel(dir, w, HERE)
      const read = readModel(dir)
      expect(read.changed).toEqual([])
      expect(Buffer.from(flatOf(read.weights).buffer).equals(Buffer.from(flatOf(w).buffer))).toBe(true)
      expect(readFileSync(join(dir, 'cards.bin')).byteLength).toBe(netManifest().cards * netManifest().cardDim * 4)
      const patch = (change: object) => writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ ...netManifest(), ...change }))
      patch({ rulesHash: '00000000', cardHash: '00000000' })
      expect(readModel(dir).changed).toEqual(['cards', 'rules'])
      // the side scale counts always; the caps and the engine only against what the caller will run with
      patch({ sideScale: { vp: 30, turns: 20, beaten: 1 } })
      expect(readModel(dir).changed).toEqual(['scale'])
      const under = { turnCap: 50, moveCap: 900, engineHash: 'an older engine' }
      writeModel(dir, w, under)
      expect(readModel(dir).changed).toEqual([])
      expect(readModel(dir, 'weights.bin', under).changed).toEqual([])
      expect(readModel(dir, 'weights.bin', { turnCap: 51 }).changed).toEqual(['caps'])
      expect(warmStart(dir, 'weights.bin', HERE).changed).toEqual(['engine', 'caps'])
      expect(readModel(dir, 'weights.bin', azManifest(HERE)).changed).toEqual([])
      patch({ E: 14 })
      expect(() => readModel(dir)).toThrow('this code is net 5')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

/** A decision as parity.py reads it, with what the reference says of it. */
function row(net: AzNet, d: Enc, players: number) {
  const ctx = net.context(d)
  return {
    players, glob: Array.from(d.glob), seat: Array.from(d.seat),
    tokCard: Array.from(d.tokCard), tokZone: Array.from(d.tokZone), tokX: Array.from(d.tokX),
    optKind: Array.from(d.optKind), optCard: Array.from(d.optCard), optTok: Array.from(d.optTok), optNum: Array.from(d.optNum),
    logits: Array.from(net.logits(d, ctx)), value: Array.from(net.value(ctx, players)), side: Array.from(net.sideRaw(ctx)),
  }
}

describe('az net v5: a model and changed cards', () => {
  it('reads a model saved before a card was added, and says the cards changed', () => inDir(dir => {
    const w = stressWeights(4)
    writeModel(dir, w, HERE)
    aCardFewer(dir)
    const read = readModel(dir)
    expect(read.changed).toEqual(['cards'])
    expect(Buffer.from(flatOf(read.weights).buffer).equals(Buffer.from(flatOf(w).buffer))).toBe(true)
  }))

  it('says in the manifest which cards.bin it goes with', () => inDir(dir => {
    writeModel(dir, stressWeights(4), HERE)
    expect(manifestOf(dir).cardsSha256).toBe(sha(join(dir, 'cards.bin')))
  }))

  it('a warm start writes the cards and the manifest again from the code, and leaves the weights', () => inDir(dir => {
    writeModel(dir, stressWeights(4), HERE)
    const weights = sha(join(dir, 'weights.bin'))
    aCardFewer(dir)
    expect(warmStart(dir, 'weights.bin', HERE).changed).toEqual(['cards'])
    expect(readFileSync(join(dir, 'cards.bin')).equals(tableBytes())).toBe(true)
    expect(manifestOf(dir)).toEqual({ ...JSON.parse(JSON.stringify(azManifest(HERE))), cardsSha256: sha(join(dir, 'cards.bin')) })
    expect(manifestOf(dir).cardHash).toBe(CARD_HASH)
    expect(sha(join(dir, 'weights.bin'))).toBe(weights)
    expect(readModel(dir).changed).toEqual([])
  }))
})

describe.skipIf(!asked)('az net v5: TypeScript and PyTorch', () => {
  const load = (dir: string) => spawnSync(PYTHON, ['-B', '-c', 'import sys; from pathlib import Path; from wolaz.model import AzNet; AzNet.load(Path(sys.argv[1]))', resolve(dir)], { cwd: resolve('ml'), encoding: 'utf8' })

  it('has Python refuse a cards.bin that is not the manifest\'s, until a warm start rewrites both', () => inDir(dir => {
    writeModel(dir, stressWeights(4), HERE)
    expect(load(dir).status).toBe(0)
    // another table of the same size: one number changed
    const b = Buffer.from(readFileSync(join(dir, 'cards.bin')))
    b[CARD_DIM * 4 + 1] ^= 1
    writeFileSync(join(dir, 'cards.bin'), b)
    const other = load(dir)
    expect(other.status).not.toBe(0)
    expect(other.stderr).toContain('cards.bin')
    // a manifest that doesn't say which table it goes with
    const bare = manifestOf(dir)
    delete bare.cardsSha256
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(bare))
    expect(load(dir).status).not.toBe(0)
    warmStart(dir, 'weights.bin', HERE)
    const after = load(dir)
    expect(after.stderr).toBe('')
    expect(after.status).toBe(0)
  }), 600_000)

  it('say the same within 1e-4, and share the weights file', () => {
    expect(existsSync(PYTHON)).toBe(true)
    const dir = 'A:/claude-work/az/parity'
    mkdirSync(dir, { recursive: true })
    const w = stressWeights(8)
    writeModel(dir, w, HERE)
    const net = new AzNet(w)
    const real = [2, 3, 4, 5].flatMap(n => pointsOf(n, 1).filter((_, i) => i % 6 === 0)
      .map(pt => ({ d: encode(pt.st, pt.pid, pt.ask, pt.choices).enc, players: n })))
    const made = [
      madeUpEnc(1), madeUpEnc(2), madeUpEnc(3, MAX_TOK, 1), madeUpEnc(4, 1, MAX_OPT), madeUpEnc(5, 0, 0), madeUpEnc(6, 0, 7),
      madeUpEnc(7, 1023, 33), madeUpEnc(8, 17, 511),
    ].map((d, i) => ({ d, players: 2 + (i % 4) }))
    // the made-up ones last: parity.py always runs the last few one at a time
    writeFileSync(join(dir, 'decisions.jsonl'), [...real, ...made].map(x => JSON.stringify(row(net, x.d, x.players))).join('\n') + '\n')
    const r = spawnSync(PYTHON, ['-B', '-m', 'wolaz.parity', resolve(dir)], { cwd: resolve('ml'), encoding: 'utf8' })
    console.log(`${r.stdout}${r.stderr}`)
    expect(r.status).toBe(0)
    expect(readFileSync(join(dir, 'weights_back.bin')).equals(readFileSync(join(dir, 'weights.bin')))).toBe(true)
  }, 600_000)
})
