// Feature version 5 (docs/ml.md): War of Light Balanced's seat facts as globals from V4_GLOBALS on. War of Light's
// encoding is what it was (the new globals read 0); in Balanced each new fact moves the input, and a commander call is
// priced at that commander's own cost.
import { afterEach, describe, expect, it } from 'vitest'
import { WL_MAIN_DECK } from '../../../data/dcWolCards'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { RANDOM } from '../bots/random'
import { viewOf } from '../bots/view'
import { clone } from '../core'
import { syncWlPool } from '../wolPatch'
import { isConstruct, wlbCommanderIds } from '../wolb'
import { CARD_IDS, G, V4_GLOBALS, WLB_SEAT, ZONE, cardIndex, decision, moveOpt } from './encode'
import { WLB_VILLAINS } from '../../../data/wolbVillains'
import { publicOf } from './netBot'

afterEach(() => syncWlPool(null))

/** A room some turns into a random game, War of Light or Balanced. */
function room(balanced: boolean, players = 3): DcState {
  let out: DcState | null = null
  let k = 0
  runGame({ set: 'wol', players, seed: 21, game: 0, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 400, setup: { balanced },
    onState: s => { if (!out && s.phase === 'playing' && s.turn && ++k >= 30) out = clone(s) } })
  if (!out) throw new Error('no room')
  return out
}
const glob = (st: DcState, pid: string) => {
  syncWlPool(st)
  return Array.from(decision(viewOf(st, pid, 'wol'), publicOf(st, pid), { kind: 'move' }, []).glob)
}

describe('War of Light ML feature version 5', () => {
  it('leaves War of Light as it was: no Balanced facts, the new globals all 0', () => {
    for (const n of [2, 5]) {
      const st = room(false, n)
      for (const pid of st.seatOrder) {
        expect(publicOf(st, pid).wlb).toBeUndefined()
        expect(publicOf(st, pid).callCosts).toBeUndefined()
        expect(glob(st, pid).slice(V4_GLOBALS).every(x => x === 0)).toBe(true)
      }
    }
    expect(V4_GLOBALS + 5 * WLB_SEAT).toBeLessThanOrEqual(G)
  })

  it('shows each Balanced seat fact, mine and a foe\'s, in its own place', () => {
    const st = room(true)
    syncWlPool(st)
    const [me, foe] = [st.seatOrder[0], st.seatOrder[1]]
    const construct = WL_MAIN_DECK.map(c => c.id).find(id => isConstruct(id))
    const facts: [string, (s: DcState, pid: string) => void][] = [
      ['will', (s, pid) => { s.players[pid].wlbWill = 5 }],
      ['held Madness', (s, pid) => { s.players[pid].wlbMad = [`${WL_MAIN_DECK[0].id}#x1`] }],
      ['recalled', (s, pid) => { s.players[pid].wlbRecalled = 1 }],
      ['called a commander', (s, pid) => { s.players[pid].wlbCmd = wlbCommanderIds()[0] }],
      ...(construct ? [['a Construct', (s: DcState, pid: string) => { s.players[pid].locations = [...s.players[pid].locations, `${construct}#x2`] }] as [string, (s: DcState, pid: string) => void]] : []),
    ]
    expect(facts.length).toBeGreaterThanOrEqual(4)
    for (const pid of [me, foe]) {
      for (const [name, set] of facts) {
        const s = clone(st)
        const was = glob(s, me)
        set(s, pid)
        const now = glob(s, me)
        const moved = now.map((x, i) => (x !== was[i] ? i : -1)).filter(i => i >= 0)
        expect(moved.length, `${name} (${pid})`).toBeGreaterThan(0)
        // only that seat's block of the Balanced globals moves (the deck's fit and the like aside)
        const seat = pid === me ? 0 : 1
        expect(moved.filter(i => i >= V4_GLOBALS).every(i => i >= V4_GLOBALS + seat * WLB_SEAT && i < V4_GLOBALS + (seat + 1) * WLB_SEAT), `${name} (${pid})`).toBe(true)
        expect(moved.some(i => i >= V4_GLOBALS), `${name} (${pid})`).toBe(true)
      }
    }
  })

  it('prices a Balanced commander call at that commander\'s cost', () => {
    const st = room(true)
    syncWlPool(st)
    const pid = st.turn!.pid
    const pub = publicOf(st, pid)
    const v = viewOf(st, pid, 'wol')
    const ids = wlbCommanderIds()
    expect(Object.keys(pub.callCosts ?? {})).toEqual(ids)
    const costs = new Set(ids.map(id => pub.callCosts![id]))
    for (const id of ids) {
      const o = moveOpt({ kind: 'ability', pid, key: `call:${id}#${pid}` }, v, pub, null)
      expect(o.num[0], id).toBeCloseTo(pub.callCosts![id] / 10)
    }
    expect(costs.size).toBeGreaterThan(1)
  })

  it('knows Emerald Dawn\'s Super-Villains by name and shows owned ones with the locations (decision 654)', () => {
    for (const c of WLB_VILLAINS) expect(cardIndex(c.id), c.id).toBeGreaterThan(0)
    expect(CARD_IDS.slice(-WLB_VILLAINS.length)).toEqual(WLB_VILLAINS.map(c => c.id))
    const st = room(true)
    syncWlPool(st)
    const me = st.seatOrder[0]
    const sv = WLB_VILLAINS[0].id
    const zonesOf = (s: DcState) => { const d = decision(viewOf(s, me, 'wol'), publicOf(s, me), { kind: 'move' }, []); return Array.from(d.zones).filter((_, i) => d.cards[i] === cardIndex(sv)) }
    const s = clone(st)
    for (const p of s.seatOrder) s.players[p].wlTrophies = []
    expect(zonesOf(s)).not.toContain(ZONE.locations)
    s.players[me].wlTrophies = [sv]
    expect(zonesOf(s)).toContain(ZONE.locations)
  })
})
