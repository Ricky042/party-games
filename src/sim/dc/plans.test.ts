import { describe, expect, it } from 'vitest'
import { WL_MAIN_DECK } from '../../data/dcWolCards'
import { expertModel } from '../../utils/dc/bots/tuned'
import { tagsOf } from '../../utils/dc/bots/planner'
import { biasModel, commitOf, lineageBias, planCards, planCards2, PLANS, valueSpread } from './plans'

const shipped = expertModel('wol')!

describe('plans for the league', () => {
  it('a colour plan is exactly that colour, the thin plan has every Dredge card, and each plan has cards to push', () => {
    for (const c of ['yellow', 'black', 'red', 'white', 'blue', 'violet']) {
      expect(new Set(planCards(PLANS[c]))).toEqual(new Set(WL_MAIN_DECK.filter(x => x.wl?.colour === c).map(x => x.id)))
    }
    for (const c of WL_MAIN_DECK.filter(x => (x.wl?.dredge ?? 0) > 0)) expect(planCards(PLANS.dredge)).toContain(c.id)
    for (const p of Object.values(PLANS)) if (p.id !== 'open' && p.id !== 'vp') expect(planCards(p).length).toBeGreaterThanOrEqual(8)
  })
  it('a bias of 0 changes nothing; a bias moves only the plan cards, by k spreads', () => {
    expect(biasModel(shipped, PLANS.dredge, 0)).toBe(shipped)
    const sd = valueSpread(shipped)
    const m = biasModel(shipped, PLANS.red, 2)
    const red = new Set(planCards(PLANS.red))
    for (const [id, v] of Object.entries(shipped.values)) {
      if (red.has(id)) v.forEach((x, ph) => expect(m.values[id][ph]).toBeCloseTo(x + 2 * sd[ph], 4))
      else expect(m.values[id]).toEqual(v)
    }
    expect(m.slopes.colourShare).toBeCloseTo((shipped.slopes.colourShare ?? 0) + 0.04, 4)
    expect(m.slopes.powerLeft).toBe(shipped.slopes.powerLeft)
    const vp = biasModel(shipped, PLANS.vp, 1)
    expect(vp.values.vp[0]).toBeGreaterThan(shipped.values.vp[0])
  })
  it('whole-game commitments are fixed by game and seat, at about the rate asked', () => {
    const ids = ['red', 'dredge']
    expect(commitOf(5, 9, 'p2', 0.3, ids)).toBe(commitOf(5, 9, 'p2', 0.3, ids))
    expect(commitOf(5, 9, 'p2', 0, ids)).toBeNull()
    let n = 0
    for (let g = 0; g < 2500; g++) for (const pid of ['p0', 'p1', 'p2', 'p3']) if (commitOf(3, g, pid, 0.3, ids)) n += 1
    expect(Math.abs(n / 10000 - 0.3)).toBeLessThan(0.03)
  })
  it('a lineage is pushed fully at first, then less, then not at all', () => {
    const xs = Array.from({ length: 30 }, (_, i) => lineageBias(i))
    expect(xs.slice(0, 3)).toEqual([1, 1, 1])
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeLessThanOrEqual(xs[i - 1])
    expect(xs[29]).toBe(0)
  })
  it('the madness plan also lifts mill-only and surveil-only cards, at half; the thin plan has every Tithe card', () => {
    const only = (k: string) => WL_MAIN_DECK.find(c => tagsOf(c).has(k) && !planCards(PLANS.madness).includes(c.id))!
    const mill = only('mill'), surveil = only('surveil')
    const sd = valueSpread(shipped)
    const m = biasModel(shipped, PLANS.madness, 2)
    for (const c of [mill, surveil]) {
      expect(planCards2(PLANS.madness)).toContain(c.id)
      const old = shipped.values[c.id] ?? shipped.costCurve![0].map(() => 0)
      m.values[c.id].forEach((x, ph) => { if (shipped.values[c.id]) expect(x).toBeCloseTo(old[ph] + sd[ph], 4) })
      expect(m.values[c.id]).not.toEqual(shipped.values[c.id])
    }
    expect(m.pairs!['madness<toss']).toBeCloseTo(0.04, 5)
    expect(biasModel(shipped, PLANS.madness, 0)).toBe(shipped)
    for (const c of WL_MAIN_DECK.filter(x => tagsOf(x).has('tithe'))) expect(planCards(PLANS.dredge)).toContain(c.id)
  })
})
