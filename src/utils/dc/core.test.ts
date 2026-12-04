import { describe, expect, it } from 'vitest'
import { baseId, buildDcBot, buildInitialDcState, clone, startDc } from './core'
import { dcHero } from '../../data/dcCards'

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

describe('bots', () => {
  it('a bot is called by its hero once it has one', () => {
    const st = buildInitialDcState('ABCD', 'h', 'Host')
    st.players.b1 = buildDcBot('b1', 'Alfred', 'medium', 1)
    st.seatOrder = ['h', 'b1']
    const s = startDc(st, 7)!
    expect(s.players.b1.hero).toBeTruthy()
    expect(s.players.b1.name).toBe(dcHero(s.players.b1.hero).name)
    expect(s.players.h.name).toBe('Host')
  })
})
