// The overlay (wolPatch.ts) for War of Light Balanced's keyword rework: a card's type and flags, a hero's name and colour,
// null deleting a key, an unknown wl key refused, and everything back as printed when the overlay goes.
import { afterEach, describe, expect, it } from 'vitest'
import { WL_HEROES, WL_MAIN_DECK } from '../../data/dcWolCards'
import { dcHero } from '../../data/dcCards'
import { setBalancedOverride, syncWlPool, wlbRemade } from './wolPatch'
import { WLB_RULES } from './wolbRules'
// core first: wolLevers is read through it (an import cycle when the levers load first)
import './core'
import { WL_LEVERS } from './wolLevers'
import WOLB from '../../data/wolBalanced.json'

const BAL = { wol: true, wlPool: 'balanced' }
const card = (id: string) => WL_MAIN_DECK.find(c => c.id === id)!
const plain = WL_MAIN_DECK.find(c => !c.ongoing && c.type !== 'location' && !c.attack && c.wl?.fx)!
const attacker = WL_MAIN_DECK.find(c => c.attack)!
const hero = WL_HEROES[0]

afterEach(() => { setBalancedOverride(null); syncWlPool(null) })

describe('War of Light Balanced: the overlay', () => {
  it("a card's type and flags are patched, null deletes, and all of it goes back", () => {
    const type = plain.type
    setBalancedOverride({ cards: { [plain.id]: { type: 'location', ongoing: true, name: 'Remade' }, [attacker.id]: { attack: null, wl: { fx: null } } } })
    syncWlPool(BAL)
    expect(card(plain.id).type).toBe('location')
    expect(card(plain.id).ongoing).toBe(true)
    expect('attack' in card(attacker.id)).toBe(false)
    expect(card(attacker.id).wl && 'fx' in card(attacker.id).wl!).toBe(false)
    expect(wlbRemade()).toEqual(new Set([plain.id]))
    syncWlPool(null)
    expect(card(plain.id).type).toBe(type)
    expect(card(plain.id).ongoing).toBeUndefined()
    expect(card(attacker.id).attack).toBe(true)
    expect(wlbRemade().size).toBe(0)
  })
  it("a hero's name and colour are patched on the one object dcHero reads, and restored", () => {
    const { name, wl: { colour } } = hero
    setBalancedOverride({ heroes: { [hero.id]: { name: 'Hal Jordan', colour: 'green' } } })
    syncWlPool(BAL)
    expect(dcHero(hero.id).name).toBe('Hal Jordan')
    expect(hero.wl.colour).toBe('green')
    syncWlPool(null)
    expect(dcHero(hero.id).name).toBe(name)
    expect(hero.wl.colour).toBe(colour)
  })
  it('refuses a wl key War of Light has no such thing as', () => {
    expect(() => setBalancedOverride({ cards: { [plain.id]: { wl: { dredgeTwice: 2 } } } })).not.toThrow()
    expect(() => syncWlPool(BAL)).toThrow(/has no wl key dredgeTwice/)
  })
  it("Balanced's rules are on only in a Balanced room", () => {
    syncWlPool(BAL)
    // most are Balanced's own rules; a few are War of Light's levers (vpStep, decision 659)
    const now = (k: string) => (k in WLB_RULES ? WLB_RULES[k as keyof typeof WLB_RULES] : WL_LEVERS[k as keyof typeof WL_LEVERS])
    for (const [k, v] of Object.entries(WOLB.patch.rules)) expect(now(k), k).toBe(v)
    syncWlPool({ wol: true })
    for (const v of Object.values(WLB_RULES)) expect(v).toBe(0)
    for (const v of Object.values(WL_LEVERS)) expect(v).toBe(0)
  })
})
