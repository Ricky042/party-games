import { describe, expect, it } from 'vitest'
import { drawField, missingModel } from './field'

describe('War of Light field test: who sits beside the candidate', () => {
  const field = ['net:a,as=champ', 'net:b,as=c000', 'x:m=c.json,as=vp6']

  it('is the same for the same seed, count and chunk, and changes with each', () => {
    const all = (seed: number, n: number) => Array.from({ length: 30 }, (_, c) => drawField(field, seed, n, c))
    expect(all(9, 4)).toEqual(all(9, 4))
    expect(all(9, 4)).not.toEqual(all(10, 4))
    expect(all(9, 4).map(x => x[0])).not.toEqual(all(9, 5).map(x => x[0]))
  })

  it('fills players − 1 seats from the field, a bot as often as the draw says', () => {
    const drawn = Array.from({ length: 200 }, (_, c) => drawField(field, 1, 5, c))
    expect(drawn.every(d => d.length === 4 && d.every(s => field.includes(s)))).toBe(true)
    expect(new Set(drawn.flat()).size).toBe(field.length)
    expect(drawn.some(d => new Set(d).size < d.length)).toBe(true)
    expect(() => drawField([], 1, 2, 0)).toThrow()
  })

  it('names a model file that is not there', () => {
    const there = (p: string) => p === 'here.json'
    expect(missingModel('x:m=gone.json,as=vp6', there)).toBe('gone.json')
    expect(missingModel('x:as=vp6,m=here.json', there)).toBeNull()
    for (const spec of ['x:m=shipped,as=e', 'x:m=none', 'x:as=e', 'net:gone.bin', 'master']) expect(missingModel(spec, there)).toBeNull()
  })
})
