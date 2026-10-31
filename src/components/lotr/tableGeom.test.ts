import { describe, it, expect } from 'vitest'
import { findDanger, frontPlan, frontPos, miniPlan, ringOf, tableGeom, tuckPath } from './TableV2'
import { LOTR_LAB_ME, LOTR_LAB_THEM, lotrSituation } from '../../screens/lotrLabScenarios'
import type { Frame } from './frame'

const SIZES: Frame[] = [
  { W: 430, H: 932, st: 59, sb: 34, c: false, big: true },
  { W: 390, H: 844, st: 47, sb: 34, c: false, big: false },
  { W: 375, H: 667, st: 20, sb: 0, c: true, big: false },
]

describe('a card sliding back behind the tree', () => {
  const covers = [{ x0: 0, x1: 14, y: 20 }, { x0: 18, x1: 32, y: 20 }]
  it('the window opens above its place and ends at the top edge of the covers, with the gap between them open', () => {
    expect(tuckPath(covers, 32, 44, 24)).toBe('polygon(0px -24px, 32px -24px, 32px 20px, 18px 20px, 18px 44px, 14px 44px, 14px 20px, 0px 20px)')
  })
})

describe('the ring round a mini', () => {
  it('is read from its computed box-shadow, as a browser writes it', () => {
    expect(ringOf('none')).toBe(0)
    expect(ringOf('rgb(243, 238, 228) 0px 0px 0px 1.5px')).toBe(1.5)
    expect(ringOf('rgb(255, 181, 71) 0px 0px 0px 2px, rgba(255, 181, 71, 0.5) 0px 0px 12px 0px')).toBe(2)
  })
})

describe('the tree and the danger strip', () => {
  for (const F of SIZES) {
    it(`${F.W} x ${F.H}: every row of the tree keeps its strip, and the stack ends where the structure does`, () => {
      const g = tableGeom(F, 6, false)
      for (const ch of [1, 2, 3] as const) {
        const m = miniPlan(F, g, ch)
        expect(m.step).toBeGreaterThanOrEqual(F.c ? 11 : 13)
        expect(m.band).toBeGreaterThan(0)
      }
    })
  }
  it('names its kind, so the same danger next move keeps the strip it has', () => {
    const st = lotrSituation('dangerQuest')
    expect(findDanger(st, LOTR_LAB_ME, LOTR_LAB_THEM)?.kind).toBe('quest')
    expect(findDanger(st, LOTR_LAB_ME, LOTR_LAB_THEM)?.who).toBe('them')
  })
})

describe('the table stands still', () => {
  for (const F of SIZES) {
    const at = `${F.W} x ${F.H}`
    it(`${at}: the sky, the road and the structure don't move with the cards or the danger strip`, () => {
      const base = tableGeom(F, 6, false)
      for (const n of [1, 2, 3, 4, 5, 6]) for (const danger of [false, true]) {
        const g = tableGeom(F, n, danger)
        expect([g.sky, g.road, g.strT, g.strB, g.capY]).toEqual([base.sky, base.road, base.strT, base.strB, base.capY])
      }
    })
    it(`${at}: four to six cards take two rows, three or fewer one, floating larger in the middle`, () => {
      const two = tableGeom(F, 4, false)
      expect(two.rows).toEqual([2, 2])
      expect(tableGeom(F, 5, false).rows).toEqual([3, 2])
      expect(tableGeom(F, 6, false).rows).toEqual([3, 3])
      for (const n of [1, 2, 3]) {
        const g = tableGeom(F, n, false)
        expect(g.rows).toEqual([n])
        expect(g.ch).toBeGreaterThan(two.ch)
        const room = g.bar - 20 - tableGeom(F, 6, false).cards
        expect(g.cards + g.ch / 2).toBeCloseTo(tableGeom(F, 6, false).cards + room / 2, -1)
      }
    })
    it(`${at}: every card stays on the screen and over the bar`, () => {
      for (const n of [1, 2, 3, 4, 5, 6]) for (const danger of [false, true]) {
        const g = tableGeom(F, n, danger)
        for (let k = 0; k < n; k++) {
          const p = frontPos(F, g, k)
          expect(p.x).toBeGreaterThanOrEqual(0)
          expect(p.x + g.cw).toBeLessThanOrEqual(F.W)
          expect(p.y + g.ch).toBeLessThanOrEqual(g.bar)
          expect(p.y).toBeGreaterThan(g.strB)
        }
      }
    })
  }
})

describe('frontPlan', () => {
  it('while the card to go still stands in the row, the row is what shows', () => {
    expect(frontPlan([1, 2, 3, 4], [1, 5, 3, 4], true)).toEqual([1, 2, 3, 4])
  })
  it('once it has gone, the row holds the place of the card to come', () => {
    expect(frontPlan([1, 3, 4], [1, 5, 3, 4], true)).toEqual([1, 5, 3, 4])
  })
  it('a take that reveals nothing just leaves what is left', () => {
    expect(frontPlan([1, 3, 4], [1, 3, 4], true)).toEqual([1, 3, 4])
  })
  it('never plans across a chapter change, where slot numbers mean other cards', () => {
    expect(frontPlan([], [0, 1, 2], false)).toEqual([])
  })
})
