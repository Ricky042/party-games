import { describe, expect, it } from 'vitest'
import { N, applyTool, connected, emptyGrid, generateDungeon, idx, starterDungeon, viewToWorld, worldToView } from './model'

describe('dungeon builder model', () => {
  it('turns the view and back for every cell and rotation', () => {
    for (let r = 0; r < 4; r++) for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
      const [vx, vy] = worldToView(x, y, r)
      expect(viewToWorld(vx, vy, r)).toEqual([x, y])
    }
  })

  it('digs, places, clears and fills, and reports no change as null', () => {
    let g = emptyGrid()
    const i = idx(2, 3)
    g = applyTool(g, i, 'dig', 1)!
    expect(g[i]).toEqual({ dug: true, stamp: 1 })
    expect(applyTool(g, i, 'dig', 2)).toBeNull()
    g = applyTool(g, i, 'goblin', 3)!
    expect(g[i].prop).toBe('goblin')
    expect(applyTool(g, i, 'goblin', 4)).toBeNull()
    g = applyTool(g, i, 'erase', 5)!
    expect(g[i].prop).toBeUndefined()
    g = applyTool(g, i, 'wall', 6)!
    expect(g[i].dug).toBe(false)
    // placing on rock digs it too
    expect(applyTool(g, i, 'chest', 7)![i]).toEqual({ dug: true, prop: 'chest', stamp: 7 })
  })

  it('hand-laid starter and surprise dungeons are one connected dungeon with an entrance and a hoard', () => {
    const all = [starterDungeon(), ...[1, 2, 3, 42, 99, 12345].map(generateDungeon)]
    for (const g of all) {
      expect(connected(g)).toBe(true)
      expect(g.filter(c => c.prop === 'entrance')).toHaveLength(1)
      expect(g.filter(c => c.prop === 'hoard')).toHaveLength(1)
      expect(g.every(c => c.dug || !c.prop)).toBe(true)
    }
  })
})

describe('dungeon looks', () => {
  it('mixes short and long hex colours', async () => {
    const { mix } = await import('./looks')
    expect(mix('#ffffff', '#000', 0.5)).toBe('#808080')
    expect(mix('#102030', '#102030', 0.7)).toBe('#102030')
  })
})
