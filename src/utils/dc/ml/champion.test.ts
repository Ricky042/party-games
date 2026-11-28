import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import shipped from '../../../data/ml/wolChampion.json'
import { FEATURE_VERSION } from './features'
import { Net, PARAMS, weightsFrom } from './net'

describe('the shipped War of Light champion', () => {
  it('fits the code that plays it', () => {
    const b = readFileSync('src/data/ml/wolChampion.bin')
    expect(shipped.featureVersion).toBe(FEATURE_VERSION)
    expect(b.byteLength).toBe(PARAMS * 4)
    const w = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
    expect(w.every(Number.isFinite)).toBe(true)
    expect(() => new Net(weightsFrom(w))).not.toThrow()
  })
})
