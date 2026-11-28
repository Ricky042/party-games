import { describe, expect, it } from 'vitest'
import { WL_SUPER_VILLAINS } from '../../../data/dcWolCards'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { baseId, clone, knownTopOf } from '../core'
import { legalMoves } from '../bots/moves'
import { RANDOM } from '../bots/random'
import { mulberry32 } from '../bots/rng'
import type { Bot } from '../bots/types'
import { viewOf } from '../bots/view'
import { decision } from './encode'
import { Net, randomWeights } from './net'
import { publicOf } from './netBot'
import { guessWorld, thinkingBot } from './search'

/** Rooms from a few random games, every so often. */
function rooms(n: number): DcState[] {
  const out: DcState[] = []
  for (let g = 0; out.length < n; g++) {
    let k = 0
    runGame({ set: 'wol', players: 2 + (g % 4), seed: 23, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1500, onState: st => { if (++k % 40 === 0 && st.phase === 'playing' && st.turn && out.length < n) out.push(clone(st)) } })
  }
  return out
}

const sorted = (xs: string[]) => [...xs].sort()
const seen = (st: DcState, me: string) => {
  const d = decision(viewOf(st, me, 'wol'), publicOf(st, me), { kind: 'move' }, [])
  return { glob: Array.from(d.glob), zones: Array.from(d.zones), cards: Array.from(d.cards) }
}

describe('War of Light ML search: a guessed world', () => {
  const sample = rooms(30)
  it('looks the same to the seat, and keeps every card where it can be', () => {
    for (const st of sample) {
      const me = st.turn!.pid
      const g = guessWorld(st, me, 3)
      expect(seen(g, me)).toEqual(seen(st, me))
      const k = knownTopOf(st, me).length
      expect(g.players[me].hand).toEqual(st.players[me].hand)
      expect(g.players[me].deck.slice(0, k)).toEqual(st.players[me].deck.slice(0, k))
      expect(sorted(g.players[me].deck)).toEqual(sorted(st.players[me].deck))
      for (const id of st.seatOrder.filter(x => x !== me)) {
        expect(g.players[id].hand.length).toBe(st.players[id].hand.length)
        expect(sorted([...g.players[id].hand, ...g.players[id].deck])).toEqual(sorted([...st.players[id].hand, ...st.players[id].deck]))
      }
      expect(sorted(g.mainDeck)).toEqual(sorted(st.mainDeck))
      expect(g.superVillains.length).toBe(st.superVillains.length)
      expect(new Set(g.superVillains.map(baseId)).size).toBe(g.superVillains.length)
      if (st.svFaceUp) expect(g.superVillains[0]).toBe(st.superVillains[0])
    }
  })
  it('never keeps the real order of what the seat cannot know', () => {
    const st = sample.find(s => s.mainDeck.length > 20)!
    const me = st.turn!.pid
    const orders = new Set([0, 1, 2, 3].map(d => guessWorld(st, me, d).mainDeck.join()))
    expect(orders.size).toBe(4)
    expect(orders.has(st.mainDeck.join())).toBe(false)
  })
  it('is the same whatever the cards it cannot know really are', () => {
    for (const st of sample) {
      const me = st.turn!.pid
      const other = clone(st)
      other.seed += 1
      other.mainDeck.reverse()
      for (const id of other.seatOrder) {
        const p = other.players[id]
        if (id === me) {
          const k = knownTopOf(st, me).length
          p.deck = [...p.deck.slice(0, k), ...p.deck.slice(k).reverse()]
        } else {
          const pool = [...p.hand, ...p.deck].reverse()
          p.hand = pool.slice(0, p.hand.length)
          p.deck = pool.slice(p.hand.length)
        }
      }
      // other Super-Villains under the top one, from those nobody has: which are in the game is hidden too
      const from = st.svFaceUp ? 1 : 0
      const there = JSON.stringify(st)
      const spare = WL_SUPER_VILLAINS.filter(c => !there.includes(`${c.id}#`)).map(c => `${c.id}#0`)
      other.superVillains = [...st.superVillains.slice(0, from), ...[...spare, ...st.superVillains.slice(from).reverse()].slice(0, st.superVillains.length - from)]
      expect(guessWorld(other, me, 2)).toEqual(guessWorld(st, me, 2))
    }
  })
})

describe('War of Light ML search: the thinking bot', () => {
  it('plays only legal moves, the same one twice, and a game with it runs clean', () => {
    const net = new Net(randomWeights(5))
    const think = thinkingBot(net, { worlds: 2 })
    let checked = 0
    const bot: Bot = {
      ...think,
      plan(st, pid, legal, rng) {
        const m = think.plan!(st, pid, legal, rng)
        if (m && m !== 'wait') {
          expect(legal).toContainEqual(m)
          if (checked++ < 5) expect(think.plan!(st, pid, legalMoves(st, pid), mulberry32(1))).toEqual(m)
        }
        return m
      },
    }
    const rec = runGame({ set: 'wol', players: 4, seed: 31, game: 0, bots: [bot, RANDOM, RANDOM, RANDOM], roundTripEvery: 0, keepLog: false, moveCap: 600 })
    expect(checked).toBeGreaterThan(0)
    expect(rec.issues.filter(i => i.kind !== 'moveCap')).toEqual([])
  }, 120_000)
})
