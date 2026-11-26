import { describe, expect, it } from 'vitest'
import { WL_MAIN_DECK } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { deckShares, optionValue, pairFeatures, PAIR_KEYS, type BuyCtx, type BuyOption, type ExpertModel } from './expert'
import { tagsOf } from './planner'

const has = (c: DcCard, ...ks: string[]) => ks.some(k => tagsOf(c).has(k))
const plain = WL_MAIN_DECK.filter(c => c.wl && !has(c, 'discard', 'mill', 'surveil', 'destroy', 'devour', 'dredge', 'madness', 'mill', 'delirium', 'undying', 'tithe', 'resurrect'))
const enablers = WL_MAIN_DECK.filter(c => c.wl && has(c, 'discard', 'mill', 'surveil') && !has(c, 'destroy', 'devour', 'dredge', 'madness', 'mill', 'delirium', 'undying', 'tithe', 'resurrect'))
const madness = WL_MAIN_DECK.filter(c => c.wl && has(c, 'madness') && !has(c, 'discard', 'mill', 'surveil', 'destroy', 'devour', 'dredge', 'mill', 'delirium', 'undying', 'tithe', 'resurrect'))
const ctx = (owned: DcCard[]): BuyCtx => ({ phase: 0, players: 4, power: 6, svLeft: 8, owned, hero: '', lead: 0, svLosing: false })
const opt = (c: DcCard): BuyOption => ({ id: c.id, move: { kind: 'pass' } as never, price: c.cost, card: c })

describe('enabler and payoff pair features', () => {
  it('has 24 keys, in a fixed order, with no repeats', () => {
    expect(PAIR_KEYS).toHaveLength(24)
    expect(new Set(PAIR_KEYS).size).toBe(24)
    expect(PAIR_KEYS[0]).toBe('madness<toss')
  })
  it('a payoff valued by the enablers I own', () => {
    expect(enablers.length).toBeGreaterThanOrEqual(3)
    expect(madness.length).toBeGreaterThan(0)
    const owned = [...enablers.slice(0, 3), plain[0]]
    const f = pairFeatures(opt(madness[0]), ctx(owned))
    expect(Object.keys(f)).toEqual(['madness<toss'])
    expect(f['madness<toss']).toBeCloseTo(3 / (4 + 3), 10)
  })
  it('an enabler valued by the payoffs I own', () => {
    const f = pairFeatures(opt(enablers[0]), ctx([madness[0], madness[0], plain[0]]))
    expect(Object.keys(f)).toEqual(['toss>madness'])
    expect(f['toss>madness']).toBeCloseTo(2 / 6, 10)
  })
  it('options that are not cards, and cards that are neither, have none', () => {
    const c = ctx([...enablers.slice(0, 3), madness[0]])
    for (const id of ['vp', 'sv', 'cycle', 'stop', 'call:x']) expect(pairFeatures({ id, move: { kind: 'pass' } as never, price: 0 }, c)).toEqual({})
    expect(pairFeatures(opt(plain[0]), c)).toEqual({})
    expect(pairFeatures(opt(madness[0]), ctx([]))).toEqual({})
  })
  it('the deck shares are eight numbers', () => {
    const d = deckShares(ctx([...enablers.slice(0, 2), madness[0]]))
    expect(d).toHaveLength(8)
    expect(d[0]).toBeCloseTo(2 / 6, 10)
    expect(d[2]).toBeCloseTo(1 / 6, 10)
    expect(deckShares(ctx([]))).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
  })
  it('the weights add exactly what they say to an option\'s value', () => {
    const c = ctx([...enablers.slice(0, 3), plain[0]])
    const o = opt(madness[0])
    const model: ExpertModel = { values: { [o.id]: [0.1, 0.1, 0.1] }, slopes: {} }
    const w = 0.37
    const view = null as never
    const without = optionValue(o, c, view, model)
    const withP = optionValue(o, c, view, { ...model, pairs: { 'madness<toss': w, 'toss>madness': 5 } })
    expect(withP - without).toBeCloseTo(w * (3 / 7), 12)
    expect(optionValue(o, c, view, { ...model, pairs: {} })).toBe(without)
  })
})
