import { describe, expect, it } from 'vitest'
import type { LlPlayer } from '../../types/lastLight'
import { buildLlPlayer } from './llLogic'
import { answer, canUndying, defend, playCard, playUndying, useCommander, type LlEnv } from './ops'
import { foeOp } from './foes'

const env: LlEnv = { dark: [] }
let n = 0
/** A card instance. */
const c = (id: string) => `${id}#t${n++}`
function mk(o: Partial<LlPlayer> = {}): LlPlayer {
  return { ...buildLlPlayer('p', 'P', true, 0), ...o }
}
const ids = (xs: string[]) => xs.map(x => x.split('#')[0])

describe('Last Light ops: keywords', () => {
  it('Madness goes off on a discard from the hand', () => {
    const kryb = c('wlKryb'), gas = c('wlFearGas'), punch = c('punch')
    const p = mk({ hand: [kryb, gas], deck: [punch] })
    expect(playCard(p, env, kryb)).toBe(true)
    expect(p.ask?.kind).toBe('discard')
    expect(answer(p, env, [gas])).toBe(true)
    expect(p.power).toBe(3)
    expect(p.tally.madness).toBe(1)
    expect(p.tally.mill).toBe(1)
    expect(p.hand).toEqual([punch])
  })
  it('Madness goes off from milling too', () => {
    const will = c('wlUndyingWill'), gas = c('wlFearGas'), punch = c('punch')
    const p = mk({ hand: [will], deck: [gas, punch] })
    playCard(p, env, will)
    expect(p.power).toBe(1 + 3)
    expect(p.tally.madness).toBe(1)
    expect(p.discard).toEqual([gas, punch])
    expect(p.tally.mill).toBe(2)
  })
  it('Surveil discards set off Madness, and keep the rest on top', () => {
    const imp = c('wlYellowImpulse'), gas = c('wlFearGas'), punch = c('punch')
    const p = mk({ hand: [imp], deck: [gas, punch] })
    playCard(p, env, imp)
    expect(p.ask?.kind).toBe('surveil')
    answer(p, env, [gas])
    expect(p.power).toBe(3)
    expect(p.deck).toEqual([punch])
  })
  it('Undying: one card from the pile a round; Necromancy lifts the limit', () => {
    const r1 = c('wlBlackRing'), r2 = c('wlBlackRing')
    const p = mk({ discard: [r1, r2] })
    expect(playUndying(p, env, r1)).toBe(true)
    expect(canUndying(p, env, r2)).toBe(false)
    expect(playUndying(p, env, r2)).toBe(false)
    expect(p.tally.undying).toBe(1)
    const nec = c('wlNecromancy')
    const q = mk({ hand: [nec], discard: [r1, r2] })
    playCard(q, env, nec)
    expect(playUndying(q, env, r1)).toBe(true)
    expect(playUndying(q, env, r2)).toBe(true)
    expect(q.power).toBe(1 + 2 + 2)
    expect(q.tally.undying).toBe(2)
  })
  it('Devour: met, the effect and the count; not met, just the destroy', () => {
    const rage = c('wlBloodRage'), fire = c('wlFirestorm')
    const p = mk({ hand: [rage], discard: [fire] })
    playCard(p, env, rage)
    expect(p.ask?.kind).toBe('devour')
    answer(p, env, [fire])
    expect(p.power).toBe(4)
    expect(p.tally.devour).toBe(1)
    expect(p.crypt).toEqual([fire])
    const rage2 = c('wlBloodRage'), punch = c('punch')
    const q = mk({ hand: [rage2, punch] })
    playCard(q, env, rage2)
    answer(q, env, [punch])
    expect(q.power).toBe(1)
    expect(q.tally.devour).toBe(0)
    expect(q.crypt).toEqual([punch])
    expect(q.tally.destroyed).toBe(1)
  })
  it('Resurrect brings back from your own Crypt, within the cost', () => {
    const jason = c('wlJasonTodd'), kryb = c('wlKryb'), fire = c('wlFirestorm')
    const p = mk({ hand: [jason], crypt: [kryb, fire] })
    playCard(p, env, jason)
    expect(p.ask?.cards).toEqual([kryb])
    answer(p, env, [kryb])
    expect(p.hand).toEqual([kryb])
    expect(p.tally.resurrect).toBe(1)
  })
  it('Mill counts discards from the hand and the deck; Delirium and Tithe read the pile and the Crypt', () => {
    const hope = c('wlRisingHope')
    const p = mk({ hand: [hope], deck: [c('punch'), c('punch')], mem: { discHand: 1 } })
    playCard(p, env, hope)
    expect(p.power).toBe(3)
    const hope2 = c('wlRisingHope')
    const q = mk({ hand: [hope2], deck: [c('punch'), c('punch')] })
    playCard(q, env, hope2)
    expect(q.power).toBe(0)

    const heart = c('wlHeartbreak')
    const r = mk({ hand: [heart, c('punch')], deck: [c('wlKryb')], discard: [c('wlFirestorm')] })
    playCard(r, env, heart)   // discards the Punch (the only other card), mills Kryb: starter, villain, hero
    expect(r.power).toBe(3 + 1)  // Delirium 3 — +3, and Kryb's Madness +1
    const ring = c('wlWhiteRing')
    const t = mk({ hand: [ring], crypt: [c('wlFirestorm'), c('wlBlueBeetle')] })
    playCard(t, env, ring)
    expect(t.power).toBe(1 + 3)
  })
  it("Kid Eternity plays a card from the pile, which then goes to the bottom of the deck", () => {
    const kid = c('wlKidEternity'), ring = c('wlBlackRing'), punch = c('punch')
    const p = mk({ hand: [kid], discard: [ring], deck: [punch] })
    playCard(p, env, kid)
    expect(p.ask?.kind).toBe('play')
    answer(p, env, [ring])
    expect(p.power).toBe(1 + 2)
    expect(p.deck).toEqual([punch, ring])
    expect(p.tally.played).toBe(2)
    expect(p.mem.pilePlay).toBe(1)
  })
  it('an Attack card is a STRIKE on the foe', () => {
    const wave = c('wlTerrorWave')
    const p = mk({ hand: [wave] })
    playCard(p, env, wave)
    expect(p.tally.attacks).toBe(1)
    expect(p.power).toBe(2)
  })
  it('Relic: a dark colour gives its Power but not its keywords, and does not count', () => {
    const will = c('wlUndyingWill'), gas = c('wlFearGas')
    const p = mk({ hand: [will], deck: [gas, c('punch')] })
    playCard(p, { dark: ['yellow', 'black'] }, will)
    expect(p.power).toBe(1)          // the Undying Will's +1, Fear Gas's Madness off
    expect(p.tally.madness).toBe(0)
    expect(p.tally.colours).toEqual({})
    const ring = c('wlBlackRing')
    const q = mk({ discard: [ring] })
    expect(playUndying(q, { dark: ['black'] }, ring)).toBe(false)
  })
  it('a Defense is discarded (or destroyed) and its effect runs', () => {
    const shield = c('wlFearShield'), punch = c('punch')
    const p = mk({ hand: [shield], deck: [punch] })
    expect(defend(p, env, shield)).toBe(true)
    expect(p.discard).toEqual([shield])
    expect(p.hand).toEqual([punch])
    const oath = c('wlRedOath')
    const q = mk({ hand: [oath], deck: [c('punch')] })
    defend(q, env, oath)
    expect(q.crypt).toEqual([oath])
    expect(q.hand).toHaveLength(1)
  })
})

describe('Last Light ops: the commanders', () => {
  it('Psycho-Pirate: +1 Power the first two discards from the hand', () => {
    const sc = c('wlScarecrow'), kryb = c('wlKryb')
    const p = mk({ commander: 'wlcPsychoPirate', cmdCalled: true, hand: [sc, kryb, c('punch'), c('punch')], deck: [c('punch'), c('punch'), c('punch')] })
    playCard(p, env, sc)
    answer(p, env, p.hand.filter(x => x.startsWith('punch')).slice(0, 2))
    expect(p.power).toBe(2)
    playCard(p, env, kryb)
    answer(p, env, [p.hand.find(x => x.startsWith('punch'))!])
    expect(p.power).toBe(2)
  })
  it('Hawkman: +2 Power the first time a card is played from the pile', () => {
    const r1 = c('wlBlackRing')
    const p = mk({ commander: 'wlcHawkman', cmdCalled: true, discard: [r1] })
    playUndying(p, env, r1)
    expect(p.power).toBe(2 + 2)
  })
  it('The Black Racer: a card the first time one of yours is destroyed', () => {
    const rage = c('wlBloodRage'), punch = c('punch'), top = c('punch')
    const p = mk({ commander: 'wlcBlackRacer', cmdCalled: true, hand: [rage, punch], deck: [top, c('punch')] })
    playCard(p, env, rage)
    answer(p, env, [punch])
    expect(p.hand).toEqual([top])
  })
  it("The Entity's Champion: Resurrect 3, once a round", () => {
    const kryb = c('wlKryb')
    const p = mk({ commander: 'wlcChampion', cmdCalled: true, crypt: [kryb, c('wlDexStarr')] })
    expect(useCommander(p, env)).toBe(true)
    answer(p, env, [kryb])
    expect(ids(p.hand)).toEqual(['wlKryb'])
    expect(useCommander(p, env)).toBe(false)
  })
  it('The Atom: the first card played each round mills two', () => {
    const punch = c('punch'), p2 = c('punch')
    const p = mk({ commander: 'wlcAtom', cmdCalled: true, hand: [punch, p2], deck: [c('punch'), c('punch'), c('punch')] })
    playCard(p, env, punch)
    expect(p.discard).toHaveLength(2)
    playCard(p, env, p2)
    expect(p.discard).toHaveLength(2)
  })
  it('Star Sapphire: discard a card, then draw one, once a round', () => {
    const a = c('punch'), b = c('punch'), top = c('wlKryb')
    const p = mk({ commander: 'wlcStarSapphire', cmdCalled: true, hand: [a, b], deck: [top] })
    useCommander(p, env)
    answer(p, env, [a])
    expect(p.hand).toEqual([b, top])
    expect(useCommander(p, env)).toBe(false)
  })
  it('no commander passives before it is called', () => {
    const r1 = c('wlBlackRing')
    const p = mk({ commander: 'wlcHawkman', cmdCalled: false, discard: [r1] })
    playUndying(p, env, r1)
    expect(p.power).toBe(2)
  })
})

describe('Last Light ops: the starters', () => {
  it('a Punch is +1 Power; a Vulnerability nothing', () => {
    const punch = c('punch'), vuln = c('vulnerability')
    const p = mk({ hand: [punch, vuln] })
    playCard(p, env, punch)
    playCard(p, env, vuln)
    expect(p.power).toBe(1)
    expect(p.tally.power).toBe(1)
    expect(p.tally.played).toBe(2)
  })
})

describe('Last Light ops: review fixes', () => {
  it("a then-step reads the count it follows: Jillian's discard of 2 is 3 Power; Queen Aga'po's 3 is +3 Power and 3 cards", () => {
    const jill = c('wlJillian')
    const p = mk({ hand: [jill, c('punch'), c('punch'), c('punch')], deck: [c('punch'), c('punch'), c('punch')] })
    playCard(p, env, jill)
    answer(p, env, p.hand.filter(x => x.startsWith('punch')).slice(0, 2))
    expect(p.power).toBe(3)
    const aga = c('wlAgapo')
    const q = mk({ hand: [aga, c('punch'), c('punch'), c('punch')], deck: [c('punch'), c('punch'), c('punch')] })
    playCard(q, env, aga)
    answer(q, env, q.hand.filter(x => x.startsWith('punch')))
    expect(q.power).toBe(3)
    expect(q.hand).toHaveLength(3)
  })
  it("a foe's destroy sets off nothing: The Black Racer still draws on your own first destroy that round", () => {
    const top = c('wlDexStarr'), rage = c('wlBloodRage'), punch = c('punch'), drawn = c('punch')
    const p = mk({ commander: 'wlcBlackRacer', cmdCalled: true, hand: [rage, punch], deck: [top, drawn, c('punch')] })
    foeOp(p, env, { k: 'destroyTopIfCost' })   // Zox's Reaction
    expect(p.crypt).toEqual([top])
    expect(p.hand).toEqual([rage, punch])      // no draw
    expect(p.tally.destroyed).toBe(0)
    playCard(p, env, rage)
    answer(p, env, [punch])
    expect(p.hand).toEqual([drawn])            // your own destroy still draws
  })
})
