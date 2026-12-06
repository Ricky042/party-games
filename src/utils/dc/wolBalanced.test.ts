// War of Light Balanced (docs/games/dc-wol-balanced.md): the lobby switch, the overlay on War of Light's cards, and that the
// original set is never touched.
import { afterEach, describe, expect, it } from 'vitest'
import { WL_MAIN_DECK, WL_VP } from '../../data/dcWolCards'
import { buildDcPlayer, buildInitialDcState, cardOf, dcToLobby, normalizeDc, setDcBaseOptions } from '../dcLogic'
import { RANDOM } from '../../sim/dc/policies/random'
import { runGame } from '../../sim/dc/runGame'
import { WL_RULES } from './wol'
import { WL_LEVERS } from './wolLevers'
import { setBalancedOverride, setWlSimExtra, syncWlPool, activeWlPatch } from './wolPatch'
import type { DcState } from '../../types/dc'

const lobby = (n = 3): DcState => {
  const st = buildInitialDcState('TEST', 'p0', 'P0')
  for (let i = 1; i < n; i++) { st.players[`p${i}`] = buildDcPlayer(`p${i}`, `P${i}`, false, i); st.seatOrder.push(`p${i}`) }
  return st
}
const must = (s: DcState | null): DcState => { if (!s) throw new Error('refused'); return s }
const zam = () => WL_MAIN_DECK.find(c => c.id === 'wlZamaron')!

afterEach(() => { setBalancedOverride(null); setWlSimExtra(null); syncWlPool(null) })

describe('War of Light Balanced: the lobby switch', () => {
  it('turns War of Light and the draft on, and Blackest Night, Ages and Saltroad off', () => {
    const b = must(setDcBaseOptions(lobby(), { balanced: true }))
    expect(b.wol).toBe(true); expect(b.wlPool).toBe('balanced'); expect(b.draft).toBe(true)
    expect(b.bn).toBeUndefined(); expect(b.wlAges).toBeUndefined()
    const fromBn = must(setDcBaseOptions(must(setDcBaseOptions(lobby(), { bn: true })), { balanced: true }))
    expect(fromBn.bn).toBeUndefined(); expect(fromBn.wlPool).toBe('balanced')
  })
  it('is taken out by Blackest Night, Ages, Saltroad, or plain War of Light, and by its own switch', () => {
    const b = must(setDcBaseOptions(lobby(), { balanced: true }))
    for (const o of [{ bn: true }, { ages: true }, { saltroad: true }, { wol: true }] as const) {
      const s = must(setDcBaseOptions(b, o))
      expect(s.wlPool).not.toBe('balanced')
    }
    const off = must(setDcBaseOptions(b, { balanced: false }))
    expect(off.wlPool).toBeUndefined(); expect(off.wol).toBeUndefined()
    expect(must(setDcBaseOptions(b, { wol: true })).wol).toBe(true)
  })
  it('survives Play again and the Firebase round trip, and the hints stay off', () => {
    const b = must(setDcBaseOptions(lobby(), { balanced: true, hints: true }))
    expect(dcToLobby(b).wlPool).toBe('balanced')
    expect(normalizeDc(JSON.parse(JSON.stringify(b))).wlPool).toBe('balanced')
  })
})

describe('War of Light Balanced: the overlay', () => {
  it('with nothing laid over it, plays the very same game as War of Light', () => {
    const play = (balanced: boolean) => runGame({ set: 'wol', players: 3, seed: 7, game: 2, bots: RANDOM, roundTripEvery: 0, setup: { draft: false, balanced } })
    const a = play(false), b = play(true)
    expect(b.scores).toEqual(a.scores)
    expect(b.turns).toBe(a.turns)
    expect(b.heroes).toEqual(a.heroes)
  })
  it('a Balanced change shows in a Balanced room only, and goes when a War of Light room is read next', () => {
    const printed = zam().cost
    setBalancedOverride({ cards: { wlZamaron: { cost: printed + 2, text: 'changed' } }, rules: { sweep: 3, vpCost: 6 } })
    const b = must(setDcBaseOptions(lobby(), { balanced: true }))
    normalizeDc(JSON.parse(JSON.stringify(b)))
    expect(zam().cost).toBe(printed + 2); expect(cardOf('wlZamaron').text).toBe('changed')
    expect(WL_RULES.sweep).toBe(3); expect(WL_VP.cost).toBe(6)
    const w = must(setDcBaseOptions(lobby(), { wol: true }))
    normalizeDc(JSON.parse(JSON.stringify(w)))
    expect(zam().cost).toBe(printed); expect(WL_RULES.sweep).toBe(2); expect(WL_VP.cost).not.toBe(6)
    expect(activeWlPatch()).toBeNull()
  })
  it('a simulator patch lies on top of the pool, and goes alone', () => {
    const printed = zam().cost
    setBalancedOverride({ cards: { wlZamaron: { cost: printed + 1 } } })
    syncWlPool({ wol: true, wlPool: 'balanced' })
    setWlSimExtra({ cards: { wlZamaron: { copies: 0 } }, rules: { drawCap: 8 } })
    expect(zam().cost).toBe(printed + 1); expect(zam().copies).toBe(0); expect(WL_LEVERS.drawCap).toBe(8)
    setWlSimExtra(null)
    expect(zam().cost).toBe(printed + 1); expect(zam().copies).not.toBe(0); expect(WL_LEVERS.drawCap).toBe(0)
  })
  it('a cut card (copies 0) never reaches the main deck', () => {
    setBalancedOverride({ cards: { wlZamaron: { copies: 0 } } })
    const b = must(setDcBaseOptions(lobby(), { balanced: true }))
    syncWlPool(b)
    expect(zam().copies).toBe(0)
  })
})
