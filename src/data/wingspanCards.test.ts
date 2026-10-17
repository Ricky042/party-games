import { describe, expect, it } from 'vitest'
import { WINGSPAN_BIRDS, WINGSPAN_FOODS, WINGSPAN_GOALS } from './wingspanCards'

// Every icon the sheet's powers use. A new one means the engine has a power it doesn't know.
const POWER_ICONS = new Set([
  'arrow', 'all_players', 'any', 'feather', 'wingspan', ...WINGSPAN_FOODS,
  'lay_egg', 'draw_bird', 'draw_any_food', 'draw_any_card', 'tuck_bird', 'tuck_any_card', 'tuck_any_food',
  'discard_egg', 'discard_bird', 'discard_any_food', 'gain_any_food', 'hunt_75', 'hunt_100',
  ...WINGSPAN_FOODS.flatMap(f => [`draw_${f}`, `tuck_${f}`, `discard_${f}`, `gain_${f}`]),
])

describe('Wingspan Pocket card data', () => {
  it('has the box\'s 106 cards and 9 double-sided goal cards', () => {
    expect(WINGSPAN_BIRDS).toHaveLength(106)
    expect(WINGSPAN_GOALS).toHaveLength(18)
    expect(WINGSPAN_BIRDS.filter(b => b.color === 'green')).toHaveLength(16)
  })

  it('has unique ids and names', () => {
    expect(new Set(WINGSPAN_BIRDS.map(b => b.id)).size).toBe(106)
    expect(new Set(WINGSPAN_BIRDS.map(b => b.name)).size).toBe(106)
  })

  it('adds every cost up to its total, and every food side has one or two foods', () => {
    for (const b of WINGSPAN_BIRDS) {
      const sum = Object.values(b.cost).reduce((n, v) => n + (v ?? 0), 0)
      expect(sum, b.name).toBe(b.costTotal)
      expect(b.foodSide.length, b.name).toBeGreaterThanOrEqual(1)
      expect(b.foodSide.length, b.name).toBeLessThanOrEqual(2)
    }
  })

  it('splits the beaks evenly, as the beak goals expect', () => {
    expect(WINGSPAN_BIRDS.filter(b => b.beak === 'left')).toHaveLength(53)
  })

  it('uses only known icons in powers', () => {
    for (const b of WINGSPAN_BIRDS) {
      for (const [, icon] of b.power.matchAll(/\[([a-z_0-9]+)\]/g)) expect(POWER_ICONS.has(icon), `${b.name}: ${icon}`).toBe(true)
    }
  })

  it('reads a few cards as printed (rulebook pages 5 and 11)', () => {
    const bird = (name: string) => WINGSPAN_BIRDS.find(b => b.name === name)!
    expect(bird('Scissor-tailed Flycatcher')).toMatchObject({ points: 7, eggLimit: 1, wingspan: 38, cost: { egg: 1, invertebrate: 2, fruit: 1 } })
    expect(bird('Wild Turkey')).toMatchObject({ color: 'green', points: 4, wingspan: 135 })
    expect(bird('Black Kite')).toMatchObject({ color: 'green', points: 3, wingspan: 137, power: 'ignore 1 [rodent] in bird costs' })
    expect(bird('American White Pelican')).toMatchObject({ points: 5, wingspan: 274, power: 'use [fish] as [any] when playing birds' })
  })
})
