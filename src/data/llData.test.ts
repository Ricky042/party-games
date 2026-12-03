import { describe, expect, it } from 'vitest'
import { LL_CARDS, LL_COMMANDERS, LL_FOES, LL_SECTORS, llSupported } from './llFoes'
import { WL_MAIN_DECK, wlCardOrNull, wlCommander } from './dcWolCards'

describe('Last Light data', () => {
  it('every foe is a real War of Light card, with four numbers on every Bond', () => {
    for (const f of LL_FOES) {
      expect(wlCardOrNull(f.id), f.id).toBeTruthy()
      expect(f.bonds.length).toBeGreaterThanOrEqual(3)
      for (const b of f.bonds) {
        expect(b.n).toHaveLength(4)
        for (const n of b.n) expect(n).toBeGreaterThan(0)
        if (b.k === 'light') expect(b.colour).toBeTruthy()
      }
      if (f.cap) expect(f.cap).toHaveLength(4)
    }
  })
  it('a villain has its printed Attack as its Reaction; a Super-Villain is tier 3 with a First Appearance', () => {
    for (const f of LL_FOES) {
      const c = wlCardOrNull(f.id)!
      if (f.tier < 3) { expect(c.attack, f.id).toBe(true); expect(f.reaction.length).toBeGreaterThan(0) }
      else { expect(c.superVillain).toBe(true); expect(f.fa?.length).toBeGreaterThan(0) }
    }
    for (const s of LL_SECTORS) {
      expect(LL_FOES.filter(f => f.tier === s.tier).length).toBeGreaterThanOrEqual(s.villains)
      for (const b of s.bosses) expect(LL_FOES.find(f => f.id === b)?.tier).toBe(3)
    }
  })
  it('the Line-Up cards are all ones the interpreter runs, across all six colours', () => {
    expect(LL_CARDS.length).toBeGreaterThan(80)
    for (const c of LL_CARDS) expect(llSupported(c), c.id).toBe(true)
    const colours = new Set(LL_CARDS.map(c => c.wl!.colour))
    expect([...colours].sort()).toEqual(['black', 'blue', 'red', 'violet', 'white', 'yellow'])
    // no foe in the Line-Up, no Ongoing card, no Location, no Dredge
    for (const c of LL_CARDS) {
      expect(LL_FOES.some(f => f.id === c.id)).toBe(false)
      expect(c.ongoing || c.type === 'location' || c.wl?.dredge).toBeFalsy()
    }
    expect(WL_MAIN_DECK.filter(c => !llSupported(c)).length).toBeGreaterThan(0)
  })
  it('every commander is real, and its kit is two real cards of its colour', () => {
    expect(LL_COMMANDERS).toHaveLength(6)
    for (const c of LL_COMMANDERS) {
      const cmd = wlCommander(c.id)
      expect(cmd, c.id).toBeTruthy()
      for (const k of c.kit) {
        const card = wlCardOrNull(k)
        expect(card, k).toBeTruthy()
        expect(card!.wl!.colour).toBe(cmd!.wl!.colour)
        expect(llSupported(card!)).toBe(true)
      }
    }
  })
})
