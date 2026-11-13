import { describe, expect, it } from 'vitest'
import { WINGSPAN_BIRDS } from '../../data/wingspanCards'
import type { WingspanPlayer } from '../../types/wingspan'
import type { GreenSet } from './cost'
import { NO_GREENS, canAfford, effectiveCost, findFoodPayment, foodCovers, legalFoodPayments, legalPayments, validatePayment } from './cost'

// food sides: rodent / fish / seed / invertebrate+seed / invertebrate
const RODENT = ['barnOwl', 'beardedReedling', 'commonBlackbird', 'commonMyna']
const FISH = ['beeHummingbird', 'eurasianHoopoe', 'eurasianKestrel']
const SEED = ['americanWhitePelican', 'eurasianMagpie']
const INV_SEED = 'americanRobin'

function player(birds: string[], food: string[], eggs = 0): WingspanPlayer {
  return {
    id: 'a', name: 'A', isHost: true, connected: true, seatIndex: 0, dayCareEggs: eggs, party: [],
    bag: [...birds.map(card => ({ card, side: 'bird' as const })), ...food.map(card => ({ card, side: 'food' as const }))],
  }
}
const g = (x: Partial<GreenSet>): GreenSet => ({ ...NO_GREENS, ...x })

describe('Wingspan cost', () => {
  it('lists a cost as icons, after "ignore 1"', () => {
    expect(effectiveCost('snowyOwl')).toEqual({ slots: ['rodent', 'rodent', 'rodent'], egg: 1 })
    expect(effectiveCost('snowyOwl', g({ ignore: ['rodent'] }))).toEqual({ slots: ['rodent', 'rodent'], egg: 1 })
    // ignore never touches a food the cost doesn't have, nor the "any" icons
    expect(effectiveCost('beeHummingbird', g({ ignore: ['rodent'] }))).toEqual({ slots: ['any', 'any'], egg: 1 })
  })

  it('pays with matching cards, or 2 of any kind for 1 missing, and never more than 2 cards an icon', () => {
    const slots = effectiveCost('snowyOwl').slots
    expect(foodCovers(RODENT.slice(0, 3), slots)).toBe(true)
    expect(foodCovers([...RODENT.slice(0, 2), ...FISH.slice(0, 2)], slots)).toBe(true)
    expect(foodCovers([RODENT[0], ...FISH, SEED[0]], slots)).toBe(true)
    expect(foodCovers([...FISH, ...SEED, RODENT[0]], slots)).toBe(true)
    expect(foodCovers([...FISH, ...SEED], slots)).toBe(false)
    expect(foodCovers(RODENT.slice(0, 2), slots)).toBe(false)
    // a pair may stand in for an icon even when one of them could pay it alone; never more than 2 cards an icon
    expect(foodCovers([...RODENT.slice(0, 3), FISH[0]], slots)).toBe(true)
    expect(foodCovers([...RODENT, ...FISH], slots)).toBe(false)
  })

  it('lets a two-food card pay as either, never both', () => {
    const slots = effectiveCost('greatTit').slots // Honey + Apricorn
    expect(foodCovers([INV_SEED], slots)).toBe(false)
    expect(foodCovers([INV_SEED, SEED[0]], slots)).toBe(true)
    expect(foodCovers([INV_SEED, FISH[0]], slots)).toBe(false)
  })

  it('uses a food as any with the matching Ability', () => {
    const slots = effectiveCost('snowyOwl').slots
    expect(foodCovers(FISH, slots)).toBe(false)
    expect(foodCovers(FISH, slots, g({ useAsAny: ['fish'] }))).toBe(true)
  })

  it('takes eggs from Day Care or any Pokémon, never more than are there', () => {
    const p = player(['snowyOwl'], RODENT.slice(0, 3), 1)
    expect(validatePayment(p, 0, { food: [1, 2, 3], eggs: [-1] })).toBeNull()
    expect(validatePayment(p, 0, { food: [1, 2, 3], eggs: [] })).toMatch(/egg/)
    expect(validatePayment(p, 0, { food: [1, 2, 3], eggs: [-1, -1] })).toMatch(/egg/)
    expect(validatePayment(p, 0, { food: [1, 2], eggs: [-1] })).toMatch(/pay/)
    expect(validatePayment(p, 1, { food: [2, 3], eggs: [] })).toMatch(/not a Pokémon/)
    expect(validatePayment(p, 0, { food: [0, 1, 2], eggs: [-1] })).toMatch(/item/)
    const q = { ...p, dayCareEggs: 0, party: [{ card: 'houseWren', eggs: 1, xp: [] }] }
    expect(validatePayment(q, 0, { food: [1, 2, 3], eggs: [0] })).toBeNull()
    expect(canAfford(q, 0)).toBe(true)
    expect(canAfford({ ...q, party: [] }, 0)).toBe(false)
  })

  it('knows a free Pokémon (no food) needs only its egg', () => {
    const p = player(['kingVulture'], [], 1)
    expect(canAfford(p, 0)).toBe(true)
    expect(legalPayments(p, 0)).toEqual([{ food: [], eggs: [-1] }])
  })

  it('agrees between canAfford, the listed payments and the direct finder, on random Bags', () => {
    let seed = 7
    const rng = () => { seed = (seed * 1103515245 + 12345) % 2 ** 31; return seed / 2 ** 31 }
    const ids = WINGSPAN_BIRDS.map(b => b.id)
    for (let n = 0; n < 300; n++) {
      const bird = ids[Math.floor(rng() * ids.length)]
      const food = Array.from({ length: Math.floor(rng() * 7) }, () => ids[Math.floor(rng() * ids.length)]).filter(f => f !== bird)
      const p = player([bird], food, 3)
      const greens = rng() < 0.3 ? g({ useAsAny: ['fish'], ignore: ['invertebrate'] }) : NO_GREENS
      const can = canAfford(p, 0, greens)
      const listed = legalFoodPayments(p, 0, greens)
      const found = findFoodPayment(p, 0, greens)
      expect(listed.length > 0, `${bird} ${food}`).toBe(can)
      expect(!!found, `${bird} ${food}`).toBe(can)
      for (const f of [...listed, ...(found ? [found] : [])]) {
        expect(validatePayment(p, 0, { food: f, eggs: Array(effectiveCost(bird).egg).fill(-1) }, greens)).toBeNull()
      }
      // the finder uses the fewest cards
      if (found && listed.length) expect(found.length).toBe(Math.min(...listed.map(l => l.length)))
    }
  })
})
