import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { rulingsFor } from './dcRulings'
import { WL_BACKS, WL_COMMANDERS, WL_MAIN_DECK } from './dcWolCards'
import { WLB_VILLAINS } from './wolbVillains'
import { syncWlPool } from '../utils/dc/wolPatch'

// Emerald Dawn has no Threshold, Tithe, Mill, Delirium, Devour or Dredge: no ruling a Balanced card shows may name them.
beforeAll(() => { syncWlPool({ wol: true, wlPool: 'balanced' }) })
afterAll(() => { syncWlPool(null) })

describe('Emerald Dawn wording', () => {
  it('no ruling for a card in play names a cut keyword', () => {
    const cards = [...WL_MAIN_DECK.filter(c => c.copies > 0), ...WL_BACKS, ...WLB_VILLAINS, ...WL_COMMANDERS]
    const bad = cards.filter(c => /\b(Threshold|Tithe|Mill|Delirium|Devour|Dredge)\b/.test(JSON.stringify(rulingsFor(c, 'wol' as never)))).map(c => c.id)
    expect(bad).toEqual([])
  })
})
