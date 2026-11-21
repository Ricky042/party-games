import { describe, it, expect } from 'vitest'
import { frontRowRects } from './Pieces'
import { AGE_SHAPES, structureLayout } from './shapes'
import { NILE_TABS, frontOrder, treeRowsLeft, frontSlotOrder, treeShift, miniDims, moveLabel, mustShowTable, planNileTable, roadT, tabToShow, warWords } from './nile/plan'
import type { Age } from '../../types/duel'

const SIZES = [
  { W: 430, H: 932, inset: { top: 59, bottom: 34 } },
  { W: 390, H: 844, inset: { top: 47, bottom: 34 } },
  { W: 375, H: 667, inset: { top: 20, bottom: 0 } },
]

describe('the Nile table plan', () => {
  for (const { W, H, inset } of SIZES) {
    const P = planNileTable(W, H, inset)
    it(`${W} x ${H}: six open cards stay at 82 px or more`, () => {
      expect(frontRowRects(6, P.row.w, P.row.h).w).toBeGreaterThanOrEqual(82)
    })
    it(`${W} x ${H}: the regions stack in order with no overlap, the tab bar clear of the home indicator`, () => {
      expect(P.bar.y).toBeGreaterThanOrEqual(inset.top)
      expect(P.theirStatus.y).toBeGreaterThanOrEqual(P.bar.y + P.bar.h)
      expect(P.map.y).toBeGreaterThanOrEqual(P.theirStatus.y + P.theirStatus.h)
      expect(P.prompt.y).toBeGreaterThanOrEqual(P.map.y + P.map.h)
      expect(P.row.y).toBeGreaterThanOrEqual(P.prompt.y + P.prompt.h)
      expect(P.row.y + P.row.h).toBeLessThanOrEqual(P.yourStatus.y)
      expect(P.yourStatus.y + P.yourStatus.h).toBeLessThanOrEqual(P.tabs!.y)
      expect(P.tabs!.y + P.tabs!.h + inset.bottom).toBe(H)
      expect(P.tabs!.h).toBeGreaterThanOrEqual(52)
    })
    it(`${W} x ${H}: the plates are 76 to 80 px`, () => {
      expect(P.theirStatus.h).toBeGreaterThanOrEqual(76)
      expect(P.theirStatus.h).toBeLessThanOrEqual(80)
      expect(P.yourStatus.h).toBe(P.theirStatus.h)
    })
    for (const age of [1, 2, 3] as Age[]) {
      it(`${W} x ${H}, Age ${age}: the tree fits its place, each strip shows an icon`, () => {
        const PA = planNileTable(W, H, inset, age)
        const m = PA.mini!
        expect(m.height).toBeLessThanOrEqual(PA.map.h)
        expect(m.width).toBeLessThanOrEqual(PA.map.w)
        expect(m.band).toBeGreaterThanOrEqual(8)
        expect(m.w).toBeGreaterThanOrEqual(16)
      })
    }
  }
  it('Age III never has more than four cards open, so its tree gets the room: tiles of 34 px or more at 375 x 667, four cards still 66 px or more', () => {
    for (const { W, H, inset } of SIZES) {
      const P3 = planNileTable(W, H, inset, 3)
      expect(P3.mini!.w, `${W}`).toBeGreaterThanOrEqual(W < 380 ? 34 : 40)
      expect(frontRowRects(4, P3.row.w, P3.row.h).w, `${W}`).toBeGreaterThanOrEqual(66)
    }
  })
  it('the revealed cards grow with fewer of them, and the tree place is exactly the tree', () => {
    for (const { W, H, inset } of SIZES) for (const age of [1, 2, 3] as Age[]) {
      const P = planNileTable(W, H, inset, age)
      expect(P.map.h, `${W} age ${age}`).toBe(P.mini!.height)
      expect(P.prompt.h).toBe(0)
      const w = (n: number) => frontRowRects(n, P.row.w, P.row.h).w
      expect(w(1)).toBeGreaterThanOrEqual(w(3))
      expect(w(2)).toBeGreaterThanOrEqual(w(3))
      expect(w(1), `${W} age ${age}`).toBeGreaterThan(124)
      expect(w(3)).toBeGreaterThanOrEqual(Math.min(124, Math.floor((P.row.w - 20) / 3)))
      expect(w(3)).toBeGreaterThanOrEqual(w(4))
    }
    const P = planNileTable(430, 932, SIZES[0].inset, 1)
    expect(frontRowRects(2, P.row.w, P.row.h).w).toBeGreaterThanOrEqual(160)
  })
  it('the front cards grow as the tree shrinks, at every size, Age and count', () => {
    for (const { W, H, inset } of SIZES) for (const age of [1, 2, 3] as Age[]) {
      const rows = AGE_SHAPES[age].reduce((m, s) => Math.max(m, s.row + 1), 0)
      const cap = age === 3 ? 4 : 6
      for (let n = 1; n <= cap; n++) {
        let prev = 0, prevH = Infinity
        for (let r = rows; r >= 1; r--) {
          const P = planNileTable(W, H, inset, age, r)
          const w = frontRowRects(n, P.row.w, P.row.h).w
          expect(w, `${W} age ${age} n=${n} rows=${r}`).toBeGreaterThanOrEqual(prev)
          expect(P.map.h).toBeLessThanOrEqual(prevH)
          expect(P.map.h).toBe(P.mini!.height)
          expect(P.row.y + P.row.h).toBeLessThanOrEqual(P.yourStatus.y)
          expect(P.row.y).toBeGreaterThanOrEqual(P.map.y + P.map.h)
          prev = w; prevH = P.map.h
        }
      }
      // the tiles keep their size while the tree shrinks, and fewer rows leave a real gain for a few cards
      const full = planNileTable(W, H, inset, age), one = planNileTable(W, H, inset, age, 1)
      expect(one.mini!.w).toBe(full.mini!.w)
      expect(one.row.h).toBeGreaterThan(full.row.h)
      expect(frontRowRects(2, one.row.w, one.row.h).w, `${W} age ${age}`).toBeGreaterThan(frontRowRects(2, full.row.w, full.row.h).w - 1)
      // never wider than the screen allows, aspect kept
      const R = frontRowRects(1, one.row.w, one.row.h)
      expect(R.w).toBeLessThanOrEqual(one.row.w)
      expect(R.h).toBe(Math.round(R.w * 1.57))
    }
  })
  it('frontSlotOrder lists open slots as the row draws them (the order a held or sliding card needs)', () => {
    // Age II slots 10-13 (the lab's war loss): slot 10 is the right end of the second row, so it draws last
    expect(frontSlotOrder(2, [10, 11, 12, 13])).toEqual([11, 12, 13, 10])
  })
  it('the rows left follow the lowest card still on the table', () => {
    expect(treeRowsLeft(1, [0, 1])).toBe(1)
    expect(treeRowsLeft(1, [0, 1, 2, 5])).toBe(3)
    expect(treeRowsLeft(1, [14])).toBe(5)
    expect(treeRowsLeft(1, [])).toBe(1)
  })
  it('the room freed by the tree goes to the cards: 430 x 932 Age I, two cards at one row', () => {
    const P = planNileTable(430, 932, SIZES[0].inset, 1, 1)
    expect(frontRowRects(2, P.row.w, P.row.h).w).toBeGreaterThanOrEqual(190)
    expect(frontRowRects(1, P.row.w, P.row.h).w).toBeGreaterThanOrEqual(220)
  })
  it('miniDims keeps a tile 1.2 times its width tall', () => {
    const m = miniDims(2, 343, 120)
    expect(m.h).toBe(Math.round(m.w * 1.2))
  })
})

describe('which tab shows', () => {
  it('has the four tabs in the mockup\'s order', () => expect(NILE_TABS).toEqual(['table', 'war', 'science', 'cities']))
  it('anything that plays forces the table', () => {
    expect(mustShowTable({})).toBe(false)
    expect(mustShowTable({ lifted: 0 })).toBe(true)
    expect(mustShowTable({ treeOut: 3 })).toBe(true)
    expect(mustShowTable({ playing: true })).toBe(true)
  })
  it('shows the chosen tab unless forced', () => {
    expect(tabToShow('war', false)).toBe('war')
    expect(tabToShow('war', true)).toBe('table')
  })
  it('says whose move it is', () => {
    expect(moveLabel(true)).toBe('Your move')
    expect(moveLabel(false)).toBe('Their move')
    expect(moveLabel(false, 'Your choice')).toBe('Your choice')
  })
})

describe('the war words and the road', () => {
  it('counts shields from a capital', () => {
    expect(warWords(0, 'Ana').lead).toBe('Even')
    expect(warWords(4, 'Ana')).toMatchObject({ lead: 'You +4', sub: '5 shields from Ana’s capital', danger: false })
    expect(warWords(-7, 'Ana')).toMatchObject({ lead: 'Ana +7', sub: '2 shields from your capital', danger: true })
    expect(warWords(-8, 'Ana').sub).toBe('1 shield from your capital')
    expect(warWords(9, 'Ana').lead).toBe('Conquered')
  })
  it('puts their capital at 0 and yours at 1', () => {
    expect(roadT(9)).toBe(0)
    expect(roadT(-9)).toBe(1)
    expect(roadT(0)).toBe(0.5)
    expect(roadT(12)).toBe(0)
  })
})

describe('the tree and the front row', () => {
  for (const age of [1, 2, 3] as Age[]) {
    it(`Age ${age}: the cards left on the table are centred sideways, whatever has been taken`, () => {
      for (const [W, H] of [[358, 400], [326, 300], [343, 360]]) {
        const m = miniDims(age, W, H)
        for (const seed of [0, 1, 2, 3, 4, 5, 6, 7]) {
          const taken = AGE_SHAPES[age].map((_, i) => (i * 7 + seed * 3) % 5 < seed % 4)
          if (taken.every(Boolean)) continue
          const L = structureLayout(age, m.w, m.h, 2, m.band)
          const sh = treeShift(age, m.w, m.h, 2, m.band, taken)
          const ls = L.slots.filter((_, i) => !taken[i]).map(a => a.left + sh)
          const lo = Math.min(...ls), hi = Math.max(...ls) + m.w
          expect(Math.abs((lo + hi) / 2 - L.width / 2), `${W} seed ${seed}`).toBeLessThanOrEqual(0.5)
        }
      }
    })
    it(`Age ${age}: a full tree needs no shift`, () => {
      const m = miniDims(age, 358, 400)
      expect(treeShift(age, m.w, m.h, 2, m.band, AGE_SHAPES[age].map(() => false))).toBe(0)
    })
  }
  for (const age of [1, 2, 3] as Age[]) {
    it(`Age ${age}: the front row is purely left to right by x, ties top row first`, () => {
      const all = AGE_SHAPES[age].map((_, index) => ({ index }))
      const sorted = frontOrder(age, [...all].reverse())
      const at = (i: number) => AGE_SHAPES[age][i]
      for (let k = 1; k < sorted.length; k++) {
        const a = at(sorted[k - 1].index), b = at(sorted[k].index)
        expect(a.x < b.x || (a.x === b.x && a.row <= b.row)).toBe(true)
      }
    })
  }
  it('the front row is left to right, not row by row', () => {
    const sh = AGE_SHAPES[1 as Age]
    const open = sh.map((_, index) => ({ index })).filter(o => o.index < 6)
    const got = frontOrder(1 as Age, [...open].reverse()).map(o => sh[o.index].x)
    expect(got).toEqual([...got].sort((a, b) => a - b))
  })
})
