import { describe, expect, it } from 'vitest'
import { planLift, priceShape, underHeight } from './liftLayout'
import type { CostView } from './view'

const NILE = 1.57, CAPTION = 64
// a guild: two bought resources (one wrapped), printed coins, and the total; plus the "taking it turns over" hint
const guild: CostView = { kind: 'trade', coins: 9, printed: 3, own: ['wood'], trade: [{ resource: 'clay', n: 2, each: 3 }, { resource: 'glass', n: 1, each: 2 }] }
const chain: CostView = { kind: 'chain', coins: 0, chain: 'sun' }
const short: CostView = { kind: 'short', coins: 9, have: 3, printed: 3, trade: [{ resource: 'clay', n: 2, each: 3 }] }

describe('planLift', () => {
  it('counts the price lines', () => {
    expect(priceShape(guild, false).rows).toBe(5)
    expect(priceShape(chain, false).rows).toBe(1)
  })
  it('keeps the price box, the buttons and the card inside the room at 375 x 667 (about 520 px)', () => {
    for (const cost of [guild, chain, short, { kind: 'free', coins: 0 } as CostView]) {
      for (const hint of [false, true]) {
        const room = 520
        const p = planLift(room, 311, cost, hint, CAPTION, NILE)
        const mode = p.tight ? 'tight' : p.compact ? 'compact' : 'normal'
        expect(p.underH).toBe(underHeight(priceShape(cost, hint), cost.kind === 'short', mode))
        expect(Math.round(p.cardWidth * NILE) + CAPTION + p.underH).toBeLessThanOrEqual(room)
      }
    }
  })
  it('gives a roomy phone a bigger card and never more than 236', () => {
    const p = planLift(780, 366, chain, false, CAPTION, NILE)
    expect(p.compact).toBe(false)
    expect(p.cardWidth).toBeLessThanOrEqual(236)
    expect(p.cardWidth).toBeGreaterThan(planLift(520, 311, guild, false, CAPTION, NILE).cardWidth)
  })
})
