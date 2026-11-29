import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import shipped from '../../../data/ml/wolChampion.json'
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
