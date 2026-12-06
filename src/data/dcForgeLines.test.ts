// Lantern Forge's Battery lines (docs/games/dc-war-of-light-forge.md "Effect budget"): the data rules.
import { describe, expect, it } from 'vitest'
import { FORGE_IDS, FORGE_LINES, forgeLineText } from './dcForgeLines'
import { WL_MAIN_DECK } from './dcWolCards'
import type { WlOp } from './dcWolCards'

const byId = new Map(WL_MAIN_DECK.map(c => [c.id, c]))
const ops = (list: WlOp[]): WlOp[] => list.flatMap(o => [o, ...('then' in o && Array.isArray(o.then) ? ops(o.then) : [])])

describe('Lantern Forge: the Battery lines', () => {
  it('54 designs, 9 a colour, every one a War of Light main-deck card that is not an Attack, a Defense or a Black Lantern front', () => {
    expect(FORGE_IDS).toHaveLength(54)
    const per: Record<string, number> = {}
    for (const id of FORGE_IDS) {
      const c = byId.get(id)
      expect(c, id).toBeDefined()
      expect(c!.attack ?? false, id).toBe(false)
      expect(c!.defense ?? false, id).toBe(false)
      expect(c!.blBack, id).toBeUndefined()
      per[c!.wl!.colour] = (per[c!.wl!.colour] ?? 0) + 1
    }
    expect(Object.values(per)).toEqual([9, 9, 9, 9, 9, 9])
  })

  it('keeps the budget: at most 2 Power a time, limits of 3 at most, a draw of 1 at most, 8 drawing lines at most, no VP', () => {
    let drawing = 0
    for (const [id, line] of Object.entries(FORGE_LINES)) {
      let draws = false
      for (const tr of line.on) {
        expect(tr.limit ?? 1, id).toBeLessThanOrEqual(3)
        if (tr.when === 'met') expect(tr.kw, id).toBeDefined()
        const power = ops(tr.ops).filter(o => o.k === 'power').reduce((n, o) => n + ((o as { n?: number }).n ?? 0), 0)
        expect(power, id).toBeLessThanOrEqual(2)
        for (const o of ops(tr.ops)) {
          expect(['gain', 'steal', 'attack', 'eachFoe'].includes(o.k), `${id} ${o.k}`).toBe(false)
          if (o.k === 'draw') { expect(o.n, id).toBe(1); draws = true }
        }
      }
      if (draws) drawing += 1
    }
    expect(drawing).toBeLessThanOrEqual(8)
  })

  it('every colour’s Battery (five Central Batteries and the White Power Battery) holds one more card, and nothing else does', () => {
    for (const [id, line] of Object.entries(FORGE_LINES)) expect(line.slots ?? 0, id).toBe(/^wl(Yellow|Black|Red|White|Blue|Violet)Battery$/.test(id) ? 1 : 0)
  })

  it('every line has text written from its data, with nothing unknown in it', () => {
    for (const id of FORGE_IDS) {
      const t = forgeLineText(id)
      expect(t.length, id).toBeGreaterThan(10)
      expect(t, id).not.toMatch(/‹\?/)
    }
    expect(forgeLineText('wlLyssa')).toBe('Whenever a Madness goes off, +1 Power (up to 3 times a turn).')
    expect(forgeLineText('wlYellowBattery')).toBe('Your Battery holds one more card. When you play a Yellow card, +1 Power.')
    expect(forgeLineText('wlRagePlasma')).toBe('At the start of your turn, Devour 2 — +1 Power.')
    expect(forgeLineText('wlBlackRing')).toBe('When you play a card from your discard pile, +1 Power.')
  })
})
