import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { clone } from '../core'
import { RANDOM } from '../bots/random'
import { mulberry32 } from '../bots/rng'
import { publicRoom } from './moment'
import { Net, randomWeights } from './net'
import { winShares, winSharesOf } from './odds'

/** Rooms from a few random games, at the start of a turn now and then. */
function rooms(n: number, set: 'wol' | 'base') {
  const out: DcState[] = []
  for (let g = 0; out.length < n && g < 30; g++) {
    let c = 0
    runGame({ set, players: 2 + (g % 4), seed: 83, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1200, onState: st => {
      if (st.phase !== 'playing' || !st.turn) return
      if (++c % 37 === 0 && out.length < n) out.push(clone(st))
    } })
  }
  return out
}

/** The same room with everything nobody can see dealt otherwise: hands and decks, the main deck, the face-down
 *  Super-Villains, the dice. */
function twin(st: DcState): DcState {
  const rng = mulberry32(4711)
  const mixed = <X,>(xs: readonly X[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const out = clone(st)
  for (const id of out.seatOrder) {
    const p = out.players[id]
    const pool = mixed([...p.hand, ...p.deck])
    p.hand = pool.slice(0, p.hand.length)
    p.deck = pool.slice(p.hand.length)
  }
  out.mainDeck = mixed(out.mainDeck)
  const from = out.svFaceUp ? 1 : 0
  out.superVillains = [...out.superVillains.slice(0, from), ...mixed(out.superVillains.slice(from))]
  out.seed = st.seed + 999
  return out
}

for (const set of ['wol', 'base'] as const) {
  describe(`The win-chance bar: ${set === 'wol' ? 'War of Light' : 'the base set'}`, () => {
    const net = new Net(randomWeights(set === 'wol' ? 11 : 12))
    const list = rooms(6, set)
    it('has rooms', () => expect(list.length).toBe(6))
    it('one share per seat, summing to 1', () => {
      for (const st of list) {
        const s = winSharesOf(net, st)!
        expect(s).toHaveLength(st.seatOrder.length)
        expect(s.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
        for (const x of s) expect(x).toBeGreaterThan(0)
      }
    })
    it('the same twice', () => {
      for (const st of list) expect(winSharesOf(net, st)).toEqual(winSharesOf(net, st))
    })
    it('the same in rooms that differ only in what nobody can see', () => {
      for (const st of list) expect(winSharesOf(net, twin(st))).toEqual(winSharesOf(net, st))
      // a swap of one card between the turn player's hand and deck
      const st = list.find(x => x.players[x.turn!.pid].hand.length && x.players[x.turn!.pid].deck.length)!
      const sw = clone(st)
      const p = sw.players[sw.turn!.pid]
      ;[p.hand[0], p.deck[0]] = [p.deck[0], p.hand[0]]
      expect(winSharesOf(net, sw)).toEqual(winSharesOf(net, st))
    })
    it('nothing without a turn on', () => {
      const st = clone(list[0])
      delete st.turn
      expect(winShares(net, publicRoom(st))).toBeNull()
    })
  })
}
