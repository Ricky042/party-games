import { describe, expect, it } from 'vitest'
import table from '../../../data/ml/wolDraft.json'
import shipped from '../../../data/ml/wolChampion.json'
import { WL_HEROES } from '../../../data/dcWolCards'
import baseTable from '../../../data/ml/baseDraft.json'
import baseShipped from '../../../data/ml/baseChampion.json'
import { SUPER_HEROES } from '../../../data/dcCards'
import { draftAdvice } from './draftAdvice'

const ids = WL_HEROES.map(h => h.id)

describe('Champion hints: the commander draft', () => {
  it('was measured with the champion the app ships (node tools/ml/draft-table.mjs after shipping one)', () => {
    expect(table.weightsSha).toBe(shipped.weightsSha)
    // fewer games than this and the figures swing by several points
    expect(table.seatsPerCell).toBeGreaterThanOrEqual(1000)
  })
  it('has a figure for every commander at 2 to 5 players, about an even share on average', () => {
    for (const n of [2, 3, 4, 5]) {
      const all = ids.map(id => draftAdvice(n, ids)!.odds[id])
      for (const p of all) { expect(p).toBeGreaterThan(0); expect(p).toBeLessThan(1) }
      expect(all.reduce((a, p) => a + p, 0) / all.length).toBeCloseTo(1 / n, 1)
    }
  })
  it('gives a figure for each commander still free, and names the best of them', () => {
    const free = ids.slice(0, 5)
    const a = draftAdvice(4, free)!
    expect(Object.keys(a.odds).sort()).toEqual([...free].sort())
    expect(a.odds[a.best]).toBe(Math.max(...Object.values(a.odds)))
    expect(a.even).toBe(0.25)
  })
  it('says nothing about a commander already taken, or a table it never measured', () => {
    expect(draftAdvice(4, ids.slice(1))!.odds[ids[0]]).toBeUndefined()
    expect(draftAdvice(8, ids)).toBeNull()
    expect(draftAdvice(4, [])).toBeNull()
  })
})

describe('Champion hints: the base set hero draft', () => {
  const base = SUPER_HEROES.map(h => h.id)
  it('was measured with the base Champion the app ships (node tools/ml/draft-table.mjs <seats> 18 base)', () => {
    expect(baseTable.weightsSha).toBe(baseShipped.weightsSha)
    expect(baseTable.seatsPerCell).toBeGreaterThanOrEqual(1000)
  })
  it('has a figure for every base hero at 2 to 5 players, about an even share on average', () => {
    for (const n of [2, 3, 4, 5]) {
      const all = base.map(id => draftAdvice(n, base, 'base')!.odds[id])
      for (const p of all) { expect(p).toBeGreaterThan(0); expect(p).toBeLessThan(1) }
      expect(all.reduce((a, p) => a + p, 0) / all.length).toBeCloseTo(1 / n, 1)
    }
  })
  it("leaves off a hero it never played, and never reads War of Light's table", () => {
    const a = draftAdvice(3, [...base.slice(0, 3), 'bnSomeone', WL_HEROES[0].id], 'base')!
    expect(Object.keys(a.odds).sort()).toEqual(base.slice(0, 3).sort())
  })
})
