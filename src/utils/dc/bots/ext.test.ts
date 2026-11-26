// Fit with what the deck holds, by stage, and each commander's lean (the user, 2026-11-26).
import { describe, expect, it } from 'vitest'
import { WL_HEROES, WL_MAIN_DECK } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { cardOf } from '../core'
import { curved, EXT_KEYS, EXT_PRIOR, extFeatures, linked, sameFamily, type BuyCtx, type BuyOption } from './expert'
import { tagsOf } from './planner'

const withTag = (k: string) => WL_MAIN_DECK.filter(c => tagsOf(c).has(k)).map(c => cardOf(c.id))
/** the fit features alone (decision 463 added more on top) */
const fitOf = (f: Record<string, number>) => Object.fromEntries(Object.entries(f).filter(([k]) => /^(fit|link|fam)@/.test(k)))
const ctx = (owned: DcCard[], phase = 1, hero = ''): BuyCtx => ({ phase, players: 4, power: 6, svLeft: 5, owned, hero, lead: 0, svLosing: false })
const opt = (c: DcCard): BuyOption => ({ id: c.id, move: { kind: 'end' } as never, price: c.cost, card: c })

describe('extFeatures', () => {
  // cards with exactly these keywords among the ones that matter here
  const only = (want: string[], not: string[]) => WL_MAIN_DECK.map(c => cardOf(c.id)).filter(c => { const t = tagsOf(c); return want.every(k => t.has(k)) && !not.some(k => t.has(k)) })
  const TOSSY = ['discard', 'mill', 'surveil'], CRYPTY = ['destroy', 'devour', 'dredge'], PAYS = ['madness', 'mill', 'undying', 'delirium', 'tithe', 'resurrect']
  const mad = only(['madness'], [...TOSSY, ...CRYPTY, 'mill', 'undying', 'delirium', 'tithe', 'resurrect'])
  const discarders = only(['discard'], [...PAYS, ...CRYPTY])
  it('a Madness card wants what discards (from hand or deck) most: a direct link, curved, keyed by stage', () => {
    expect(fitOf(extFeatures(opt(mad[0]), ctx([])))).toEqual({})
    const one = extFeatures(opt(mad[0]), ctx(discarders.slice(0, 1), 0))
    const three = extFeatures(opt(mad[0]), ctx(discarders.slice(0, 3), 2))
    expect(one['link@0']).toBeCloseTo(curved(1))
    expect(three['link@2']).toBeCloseTo(curved(3))
    expect(three['link@0']).toBeUndefined()
    expect(curved(6) - curved(5)).toBeLessThan(curved(1) - curved(0))
    // and the other way round: a discarder is linked to the Madness cards owned
    expect(extFeatures(opt(discarders[0]), ctx(mad.slice(0, 2)))['link@1']).toBeCloseTo(curved(2))
  })
  it('another Madness card is the same keyword; a card of the discard-pile family is family; a Crypt card is nothing', () => {
    expect(fitOf(extFeatures(opt(mad[0]), ctx(mad.slice(1, 3))))).toEqual({ 'fit@1': curved(2) })
    const undying = only(['undying'], [...TOSSY, ...CRYPTY, 'madness', 'tithe', 'resurrect', 'delirium'])
    expect(fitOf(extFeatures(opt(mad[0]), ctx(undying.slice(0, 1))))).toEqual({ 'fam@1': curved(1) })
    const dredgers = only(['dredge'], [...TOSSY, ...PAYS, 'destroy', 'devour'])
    expect(fitOf(extFeatures(opt(mad[0]), ctx(dredgers.slice(0, 2))))).toEqual({})
  })
  it('the rules: Tithe is fed by the Crypt, Delirium by both, Madness by the discard pile only', () => {
    expect(linked(new Set(['tithe']), new Set(['devour']))).toBe(true)
    expect(linked(new Set(['delirium']), new Set(['mill']))).toBe(true)
    expect(linked(new Set(['delirium']), new Set(['dredge']))).toBe(true)
    expect(linked(new Set(['madness']), new Set(['dredge']))).toBe(false)
    expect(sameFamily(new Set(['madness']), new Set(['mill']))).toBe(true)
    expect(sameFamily(new Set(['madness']), new Set(['tithe']))).toBe(false)
  })
  it('Dredge and Devour are worth more the more of the deck is junk; other cards are not', () => {
    const starters = Array.from({ length: 6 }, () => cardOf('punch'))
    const dredger = only(['dredge'], [])[0], devourer = only(['devour'], [])[0]
    const good = mad.filter(c => !c.blBack).slice(0, 2)
    expect(extFeatures(opt(dredger), ctx([...starters, ...good]))['junk@1']).toBeCloseTo(6 / 8)
    expect(extFeatures(opt(devourer), ctx([starters[0], ...good], 2))['junk@2']).toBeCloseTo(1 / 3)
    expect(extFeatures(opt(dredger), ctx(good))['junk@1']).toBeUndefined()
    expect(extFeatures(opt(mad[0]), ctx(starters))['junk@1']).toBeUndefined()
  })
  it('decision 463: deny counts what the leader builds with, not a card swept next; crit from two feeders; vpLead on a Victory Point only', () => {
    const o = { ...opt(mad[0]), move: { kind: 'buy', buy: { from: 'lineUp', inst: 'x#1' } } as never }
    const lead = { ...ctx([]), leader: discarders.slice(0, 2) }
    expect(extFeatures(o, lead)['deny@1']).toBeCloseTo(curved(2))
    expect(extFeatures(o, { ...lead, nextOut: ['x#1'] })['deny@1']).toBeUndefined()
    expect(extFeatures(opt(mad[0]), ctx(discarders.slice(0, 1)))['crit@1']).toBeUndefined()
    expect(extFeatures(opt(mad[0]), ctx(discarders.slice(0, 2)))['crit@1']).toBe(1)
    expect(extFeatures({ id: 'vp', move: { kind: 'end' } as never, price: 3 }, { ...ctx([]), lead: -0.4 })).toEqual({ 'vpLead@1': -0.4 })
    for (const k of ['deny@0', 'hlink@2', 'crit@1', 'pp@0', 'vpLead@2']) expect(EXT_KEYS).toContain(k)
  })
  it('there are cards for each case', () => {
    expect(mad.length).toBeGreaterThan(2); expect(discarders.length).toBeGreaterThan(2)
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
