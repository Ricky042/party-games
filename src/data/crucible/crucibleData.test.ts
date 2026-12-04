import { describe, expect, it } from 'vitest'
import { CR_ALL, CR_DRAFT, CR_PUBLIC, crText, crVpFor } from '.'
import type { CrOp } from './types'

const walk = (fx: CrOp[], f: (o: CrOp) => void) => { for (const o of fx) { f(o); if ('if' in o) walk(o.then, f) } }

describe('Crucible card data', () => {
  it('has unique ids', () => {
    const ids = CR_ALL.map(c => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('writes text for every card', () => {
    for (const c of CR_ALL) expect(crText(c).length, c.id).toBeGreaterThan(5)
  })
  it('prices every order on the curve (a condition may add 1)', () => {
    for (const c of CR_ALL) if (c.kind === 'commission') {
      const d = c.vp - crVpFor(c.need, c.scope)
      expect(d >= 0 && d <= 1, c.id).toBe(true)
    }
  })
  it('keeps public orders public and private ones in the draft', () => {
    for (const a of [1, 2, 3] as const) {
      for (const c of CR_PUBLIC[a]) expect(c.kind === 'commission' && c.scope === 'public', c.id).toBe(true)
      for (const c of CR_DRAFT[a]) expect(c.kind !== 'commission' || c.scope === 'private', c.id).toBe(true)
      for (const c of [...CR_DRAFT[a], ...CR_PUBLIC[a]]) expect(c.age, c.id).toBe(a)
    }
  })
  it('never makes essence on a card that draws', () => {
    for (const c of CR_ALL) if (c.kind === 'recipe') {
      let draws = false, makes = false
      walk(c.fx, o => { if ('draw' in o) draws = true; if ('make' in o) makes = true })
      if (draws && makes) {
        // a draw that only comes with a condition (Kindling, Shop Tally) is allowed beside a make
        expect(c.fx.some(o => 'draw' in o), c.id).toBe(false)
      }
    }
  })
  it('never converts at better than one extra', () => {
    for (const c of CR_ALL) {
      const fx = c.kind === 'recipe' ? c.fx : c.kind === 'apparatus' ? [...(c.start ?? []), ...(c.tap?.fx ?? []), ...(c.after?.fx ?? [])] : []
      walk(fx, o => { if ('convert' in o && o.convert.ratio) expect(o.convert.ratio[1] - o.convert.ratio[0], c.id).toBeLessThanOrEqual(1) })
    }
  })
})
