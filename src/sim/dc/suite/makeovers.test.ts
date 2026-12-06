import { afterEach, describe, expect, it } from 'vitest'
import { cardOf } from '../../../utils/dc/core'
import { cardText } from '../rebalance/text'
import { applyPatch, resetPatch } from '../patch'
import { runGame } from '../runGame'
import { HEURISTIC } from '../policies/heuristic'
import { FLAGGED, MAKEOVERS, makeoversFor } from './makeovers'

afterEach(() => resetPatch())

describe('the makeover library', () => {
  it('has two or three makeovers for each of the ten flagged cards', () => {
    for (const id of FLAGGED) expect(makeoversFor(id).length, id).toBeGreaterThanOrEqual(2)
    expect(MAKEOVERS.every(m => FLAGGED.includes(m.card) && Object.keys(m.patch.cards ?? {}).join() === m.card)).toBe(true)
  })
  it('every makeover changes its card and writes readable text', () => {
    for (const m of MAKEOVERS) {
      resetPatch()
      const before = cardText(cardOf(m.card)), cost = cardOf(m.card).cost, copies = cardOf(m.card).copies
      applyPatch(m.patch)
      const c = cardOf(m.card)
      const after = cardText(c)
      expect(after.includes('‹?'), m.id).toBe(false)
      expect(after !== before || c.cost !== cost || c.copies !== copies, m.id).toBe(true)
    }
  })
  it('every makeover plays a clean game', () => {
    for (const m of MAKEOVERS) {
      resetPatch(); applyPatch(m.patch)
      const r = runGame({ set: 'wol', players: 3, seed: 5, game: 1, bots: HEURISTIC, roundTripEvery: 0 })
      expect(r.issues?.length ?? 0, m.id).toBe(0)
    }
  }, 240000)
})
