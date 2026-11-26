// Fit with what the deck holds, by stage, and each commander's lean (the user, 2026-11-26).
import { describe, expect, it } from 'vitest'
import { WL_HEROES, WL_MAIN_DECK } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { cardOf } from '../core'
import { curved, EXT_KEYS, EXT_PRIOR, extFeatures, type BuyCtx, type BuyOption } from './expert'
import { tagsOf } from './planner'

const withTag = (k: string) => WL_MAIN_DECK.filter(c => tagsOf(c).has(k)).map(c => cardOf(c.id))
const plain = WL_MAIN_DECK.map(c => cardOf(c.id)).find(c => tagsOf(c).size === 0)!
const ctx = (owned: DcCard[], phase = 1, hero = ''): BuyCtx => ({ phase, players: 4, power: 6, svLeft: 5, owned, hero, lead: 0, svLosing: false })
const opt = (c: DcCard): BuyOption => ({ id: c.id, move: { kind: 'end' } as never, price: c.cost, card: c })

describe('extFeatures', () => {
  const mills = withTag('mill')
  it('a card that shares a keyword with the deck fits more the more of it there is, curved, keyed by stage', () => {
    const c = mills[0]
    expect(extFeatures(opt(c), ctx([]))).toEqual({})
    const one = extFeatures(opt(c), ctx(mills.slice(1, 2), 0))
    const three = extFeatures(opt(c), ctx(mills.slice(1, 4), 2))
    expect(one['fit@0']).toBeCloseTo(curved(1))
    expect(three['fit@2']).toBeCloseTo(curved(3))
    expect(three['fit@0']).toBeUndefined()
    expect(curved(6) - curved(5)).toBeLessThan(curved(1) - curved(0))
  })
  it('a payoff links to the enablers owned', () => {
    const pay = withTag('madness')[0], en = withTag('discard').filter(c => !tagsOf(c).has('madness')).slice(0, 2)
    expect(extFeatures(opt(pay), ctx(en))['link@1']).toBeCloseTo(curved(2))
    expect(extFeatures(opt(plain), ctx(en))['link@1']).toBeUndefined()
  })
  it('the commander leans on its keywords and its colour only', () => {
    const pp = WL_HEROES.find(h => h.id === 'wlhPsychoPirate')!
    const mad = withTag('madness')[0]
    const f = extFeatures(opt(mad), ctx([], 1, pp.id))
    expect(f[`tag:${pp.id}`]).toBe(1)
    expect(Object.keys(extFeatures(opt(mad), ctx([], 1, 'wlhHawkman'))).some(k => k === `tag:${pp.id}`)).toBe(false)
    const own = WL_MAIN_DECK.map(c => cardOf(c.id)).find(c => c.wl?.colour === pp.wl.colour)!
    expect(extFeatures(opt(own), ctx([], 1, pp.id))[`col:${pp.id}`]).toBe(1)
  })
  it('every key the features give is a fitted key, and each commander starts with a small lean', () => {
    for (const k of Object.keys(EXT_PRIOR)) expect(EXT_KEYS).toContain(k)
    for (const h of WL_HEROES) expect(EXT_PRIOR[`tag:${h.id}`]).toBeGreaterThan(0)
  })
})
