import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import shipped from '../../../data/ml/wolChampion.json'
import shippedWolb from '../../../data/ml/wolbChampion.json'
import { runGame } from '../../../sim/dc/runGame'
import { levelIn, levelsFor } from '../bots/levels'
import { netBot } from './netBot'
import { FEATURE_VERSION } from './features'
import { G, K, V3_GLOBALS, V3_NUMS } from './encode'
import { H, HO, Net, PARAMS, weightsFrom } from './net'

describe('the shipped War of Light champion', () => {
  it('fits the code that plays it', () => {
    const b = readFileSync('src/data/ml/wolChampion.bin')
    expect(shipped.featureVersion).toBe(FEATURE_VERSION)
    expect(b.byteLength).toBe(PARAMS * 4)
    const w = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
    expect(w.every(Number.isFinite)).toBe(true)
    expect(() => new Net(weightsFrom(w))).not.toThrow()
  })
  // a version 3 net brought to version 4 (ml/wolml/surgery.py) must pay the new inputs no attention
  it.runIf('surgery' in shipped)('has no weight on the inputs it was never trained on', () => {
    const w = weightsFrom(new Float32Array(new Uint8Array(readFileSync('src/data/ml/wolChampion.bin')).buffer))
    for (let r = 0; r < H; r++) expect(w.Wg.subarray(r * G + V3_GLOBALS, (r + 1) * G).every(x => x === 0)).toBe(true)
    for (let r = 0; r < HO; r++) expect(w.Bn.subarray(r * K + V3_NUMS, (r + 1) * K).every(x => x === 0)).toBe(true)
  })
})

// Emerald Dawn's (War of Light Balanced) own Champion, run ppo7b (decision 655)
describe('the shipped Emerald Dawn champion', () => {
  const load = () => {
    const b = readFileSync('src/data/ml/wolbChampion.bin')
    return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
  }
  it('fits the code that plays it', () => {
    expect(shippedWolb.featureVersion).toBe(FEATURE_VERSION)
    const w = load()
    expect(w.length).toBe(PARAMS)
    expect(w.every(Number.isFinite)).toBe(true)
  })
  it('is offered in an Emerald Dawn lobby, with Easy and Medium only beside it', () => {
    expect(levelsFor('wol', false, true)).toEqual(['easy', 'medium', 'champion'])
    expect(levelIn('master', 'wol', false, true)).toBe('medium')
  })
  it('plays whole Emerald Dawn games at 2 to 5 players, with nothing refused or stalled', () => {
    const bot = netBot(new Net(weightsFrom(load())), { name: 'champion' })
    for (let g = 0; g < 4; g++) {
      const r = runGame({ set: 'wol', players: 2 + g, seed: 31, game: g, bots: bot, roundTripEvery: 7, keepLog: false, answerFirst: 0, moveCap: 6000, setup: { balanced: true } })
      expect(r.issues.map(i => `${i.kind}: ${i.message.slice(0, 200)}`)).toEqual([])
    }
  }, 120_000)
})
