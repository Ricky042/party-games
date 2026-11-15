import { describe, expect, it } from 'vitest'
import { FISH_CARDS } from './fishing'
import { TEND_ITEMS, TEND_ITEM_BY_ID, TEND_ROWS } from './items'
import { NEIGHBOR_CARDS } from './neighbors'
import { OBJECTIVE_CARDS } from './objectives'
import { TASK_CARDS_A } from './tasksA'
import { TASK_CARDS_B } from './tasksB'
import type { TendGain } from '../../types/tendData'

const TASKS = [...TASK_CARDS_A, ...TASK_CARDS_B]

function gainItems(g: TendGain | undefined): string[] {
  if (!g) return []
  return [...(g.items ?? []), ...(g.anyOf ?? []).flat()]
}

describe('Tend printed content matches the box (rulebook page 3)', () => {
  it('has 9 starter, and 20 task cards in each season', () => {
    const count = (deck: string) => TASKS.filter(c => c.deck === deck).reduce((n, c) => n + c.copies, 0)
    expect(count('starter')).toBe(9)
    expect(count('s1')).toBe(20)
    expect(count('s2')).toBe(20)
    expect(count('s3')).toBe(20)
  })

  it('has 9 objectives per season', () => {
    for (const s of [1, 2, 3]) expect(OBJECTIVE_CARDS.filter(o => o.season === s)).toHaveLength(9)
  })

  it('has 36 neighbor cards, 24 worth 1 and 12 worth 2', () => {
    const sum = (b: number) => NEIGHBOR_CARDS.filter(n => n.bonus === b).reduce((t, n) => t + n.copies, 0)
    expect(sum(1) + sum(2)).toBe(36)
    expect(sum(1)).toBe(24)
    expect(sum(2)).toBe(12)
  })

  it('has the five 5x5 fishing grids', () => {
    expect(FISH_CARDS.map(f => f.id).sort()).toEqual(['geode', 'grotto', 'lake', 'pond', 'river'])
    for (const f of FISH_CARDS) {
      expect(f.grid).toHaveLength(5)
      for (const row of f.grid) expect(row).toHaveLength(5)
    }
  })
})

describe('ids are unique and consistent', () => {
  it('has unique card ids', () => {
    for (const list of [TASKS.map(c => c.id), OBJECTIVE_CARDS.map(c => c.id), NEIGHBOR_CARDS.map(c => c.id), TEND_ITEMS.map(i => i.id)]) {
      expect(new Set(list).size).toBe(list.length)
    }
  })

  it('every item id used on a card or grid exists on the commissary', () => {
    const used = new Set<string>()
    for (const c of TASKS) {
      gainItems(c.bottom).forEach(i => used.add(i))
      for (const t of c.top) if (typeof t !== 'string') gainItems(t.gain).forEach(i => used.add(i))
    }
    for (const n of NEIGHBOR_CARDS) n.items.forEach(i => used.add(i))
    for (const f of FISH_CARDS) for (const row of f.grid) for (const cell of row) if (cell) used.add(cell)
    const missing = [...used].filter(id => !TEND_ITEM_BY_ID[id])
    expect(missing).toEqual([])
  })

  it('every commissary row lists items that exist and agree with the row', () => {
    for (const row of TEND_ROWS) {
      for (const id of row.itemIds) {
        const item = TEND_ITEM_BY_ID[id]
        expect(item, id).toBeDefined()
        expect(item.family).toBe(row.family)
        expect(item.coins).toBe(row.coins)
      }
    }
  })
})

describe('commissary shapes', () => {
  it('every shape is a connected set of boxes', () => {
    for (const item of TEND_ITEMS) {
      if (!item.shape) continue
      const cells: string[] = []
      item.shape.forEach((row, r) => row.forEach((v, c) => { if (v) cells.push(`${r},${c}`) }))
      expect(cells.length, item.id).toBeGreaterThan(0)
      const seen = new Set([cells[0]])
      const stack = [cells[0]]
      while (stack.length) {
        const [r, c] = stack.pop()!.split(',').map(Number)
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = `${r + dr},${c + dc}`
          if (cells.includes(k) && !seen.has(k)) { seen.add(k); stack.push(k) }
        }
      }
      expect(seen.size, item.id).toBe(cells.length)
    }
  })
})

describe('task card gains are structured', () => {
  it('has no gain left as free text that code must read', () => {
    const gains = (g: TendGain | undefined): TendGain[] => (g ? [g, ...(g.options ?? []).flatMap(gains)] : [])
    for (const c of TASKS) {
      const all = [...gains(c.bottom), ...c.top.flatMap((t) => (typeof t === 'string' ? [] : gains(t.gain)))]
      for (const g of all) expect(g.other, c.id).toBeUndefined()
    }
  })
})
