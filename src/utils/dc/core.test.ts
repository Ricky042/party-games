import { describe, expect, it } from 'vitest'
import { baseId, clone } from './core'

const viaJson = (v: unknown) => JSON.parse(JSON.stringify(v))

describe('clone', () => {
  it('copies like JSON does', () => {
    const cases: unknown[] = [
      { a: 1, b: 'x', c: [1, 2, { d: null }], e: { f: { g: [] } }, 2: 'num key', 1: 'first' },
      { gone: undefined, fn: () => 1, nan: NaN, inf: -Infinity, neg: -0, t: true },
      [undefined, () => 1, NaN, 3, [undefined]],
      { at: new Date(0) },
      'str', 4, null, false,
    ]
    for (const c of cases) expect(JSON.stringify(clone(c))).toBe(JSON.stringify(viaJson(c)))
  })

  it('shares nothing with the original', () => {
    const src = { list: [{ n: 1 }], deep: { x: [1] } }
    const out = clone(src)
    out.list[0].n = 2
    out.deep.x.push(2)
    expect(src).toEqual({ list: [{ n: 1 }], deep: { x: [1] } })
  })
})

describe('baseId', () => {
  it('strips the instance suffix', () => {
    expect(baseId('greenLantern#3')).toBe('greenLantern')
    expect(baseId('kick')).toBe('kick')
    expect(baseId('a#b#c')).toBe('a')
  })
})
