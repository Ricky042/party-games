// War of Light Balanced (docs/games/dc-wol-balanced.md): the lobby switch, the overlay on War of Light's cards, and that the
// original set is never touched.
import { afterEach, describe, expect, it } from 'vitest'
import { WL_COMMANDERS, WL_MAIN_DECK, WL_VP } from '../../data/dcWolCards'
import WOLB from '../../data/wolBalanced.json'
import { GREEDY } from './bots/greedy'
import { botFor } from './bots/drive'
import type { Bot } from './bots/types'
import { buildDcPlayer, buildInitialDcState, cardOf, dcToLobby, normalizeDc, setDcBaseOptions, startDc } from '../dcLogic'
import { askingCardOf, happenedTo } from '../../components/dc/view'
import { RANDOM } from '../../sim/dc/policies/random'
import { runGame } from '../../sim/dc/runGame'
import { WL_RULES } from './wol'
import { WL_LEVERS } from './wolLevers'
import { setBalancedOverride, setWlSimExtra, syncWlPool, activeWlPatch, type WlPatch } from './wolPatch'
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
  it('turns War of Light on with no draft, and Blackest Night, Ages and Saltroad off', () => {
    const b = must(setDcBaseOptions(lobby(), { balanced: true }))
    expect(b.wol).toBe(true); expect(b.wlPool).toBe('balanced'); expect(b.draft).toBeUndefined()
    expect(must(setDcBaseOptions(b, { draft: true })).draft).toBeUndefined()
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
    setBalancedOverride({})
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

describe('War of Light Balanced: whole games with the rework on', () => {
  // a handful of War of Light's cards given the rework's keywords (the cards themselves come later), the file's rules on
  const ids = WL_MAIN_DECK.filter(c => !c.ongoing && c.type !== 'location' && c.wl?.fx).map(c => c.id)
  const rework: WlPatch = {
    rules: WOLB.patch.rules,
    cards: {
      [ids[0]]: { wl: { recall: 2 } },
      [ids[1]]: { wl: { delve: { steps: [{ min: 3, ops: [{ k: 'power', n: 2 }] }, { min: 6, ops: [{ k: 'power', n: 3 }, { k: 'draw', n: 1 }] }] } } },
      [ids[2]]: { wl: { will: { n: 3, ops: [{ k: 'power', n: 4 }] } } },
      [ids[3]]: { wl: { ember: [{ k: 'draw', n: 1 }] } },
      [ids[4]]: { wl: { fx: [{ k: 'entomb', n: 3 }] } },
      [ids[5]]: { wl: { fx: [{ k: 'will', n: 1 }, { k: 'power', n: 1 }] } },
      [ids[6]]: { ongoing: true, wl: { fx: [{ k: 'power', n: 1 }] } },
      [ids[7]]: { ongoing: true, wl: { fx: [{ k: 'power', n: 1 }] } },
      // every commander locked behind a keyword (an open one called on turn one would clear the whole starting deck)
      ...Object.fromEntries(WL_COMMANDERS.map((c, i) => [c.id, { wl: { unlock: { kw: (['madness', 'undying', 'construct', 'will'] as const)[i % 4], n: 2 } } }])),
    },
  }
  const bots: [string, Bot][] = [['random', RANDOM], ['greedy', GREEDY], ['expert', botFor('expert', 'wol') as Bot]]
  for (const players of [2, 3, 4]) for (const [name, bot] of bots) {
    it(`${players} players, ${name}: the game ends without a stall or a refused answer`, () => {
      setBalancedOverride(rework)
      const rec = runGame({ set: 'wol', players, seed: 900 + players, game: 0, bots: bot, roundTripEvery: 3, moveCap: 6000, setup: { balanced: true } })
      expect(['superVillains', 'mainDeck']).toContain(rec.endReason)
      expect(rec.answerFallbacks).toEqual([])
      expect(rec.issues.map(i => `${i.kind}: ${i.message}`)).toEqual([])
      expect(rec.log.some(e => e.kind === 'keyword')).toBe(true)
    }, 60000)
  }
})

describe('War of Light Balanced: fixes from the first play', () => {
  it('drafts and deals nobody a hero', () => {
    const st = must(startDc(must(setDcBaseOptions(lobby(), { balanced: true }))))
    expect(st.turn).toBeTruthy()
    for (const id of st.seatOrder) expect(st.players[id].hero).toBe('')
  })
  it('does not report your own Recall discards as done to you', () => {
    const st = must(startDc(must(setDcBaseOptions(lobby(), { balanced: true }))))
    const mine = st.players.p0.deck[0]
    st.log = [{ n: 1, kind: 'turn', by: 'p0' }, { n: 2, kind: 'cleanup', by: 'p0' }, { n: 3, kind: 'discard', by: 'p0', card: mine, from: 'deck', source: mine }] as DcState['log']
    expect(happenedTo(st, 'p0', 0, new Set(), true)).toEqual([])
    expect(happenedTo(st, 'p0', 0, new Set(), false)).toEqual([])
  })
  it('never shows the Trident for an end-of-turn question that is not its own', () => {
    expect(askingCardOf({ kind: 'choose', cardId: '_turn', by: 'p0', cards: ['wlZamaron#1'], min: 0, max: 1, text: '' })).toBe('wlZamaron#1')
  })
})
