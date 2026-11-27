import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { RANDOM } from '../bots/random'
import { mulberry32 } from '../bots/rng'
import { viewOf } from '../bots/view'
import { clone } from '../core'
import { CARD_DIM, cardFeatures } from './features'
import { CARD_IDS, decision, cardIndex } from './encode'
import { Net, randomWeights } from './net'
import { netBot } from './netBot'

/** Rooms from a few random games, every so often. */
function rooms(n: number): DcState[] {
  const out: DcState[] = []
  for (let g = 0; out.length < n; g++) {
    let k = 0
    runGame({ set: 'wol', players: 2 + (g % 4), seed: 11, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1500, onState: st => { if (++k % 40 === 0 && st.phase === 'playing' && out.length < n) out.push(clone(st)) } })
  }
  return out
}

/** Another deal the seat `me` can't tell from this one: the unknown part of my deck reshuffled, and each foe's hand
 *  and deck pooled and dealt again at the same sizes. */
function redeal(st: DcState, me: string, seed: number): DcState {
  const s = clone(st)
  const rng = mulberry32(seed)
  const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  for (const pid of s.seatOrder) {
    const p = s.players[pid]
    if (pid === me) {
      const keep = viewOf(st, me, 'wol').deckTop.length
      p.deck = [...p.deck.slice(0, keep), ...shuffle(p.deck.slice(keep))]
    } else {
      const pool = shuffle([...p.hand, ...p.deck])
      p.hand = pool.slice(0, p.hand.length)
      p.deck = pool.slice(p.hand.length)
      delete p.topKnown
    }
  }
  return s
}

const pub = (st: DcState) => ({ players: st.seatOrder.length, turnCount: st.turnCount ?? 0 })
const sortedCtx = (st: DcState, me: string) => {
  const d = decision(viewOf(st, me, 'wol'), pub(st), { kind: 'move' }, [])
  return { glob: Array.from(d.glob), zones: Array.from(d.zones), cards: Array.from(d.cards) }
}

describe('War of Light ML features', () => {
  it('every card has finite features of the right size', () => {
    for (const id of CARD_IDS.slice(1)) {
      const f = cardFeatures(id)
      expect(f.length).toBe(CARD_DIM)
      expect(f.every(Number.isFinite)).toBe(true)
    }
  })
  it('cards with different effects mostly look different', () => {
    const keys = new Set(CARD_IDS.slice(1).map(id => Array.from(cardFeatures(id)).join(',')))
    expect(keys.size).toBeGreaterThan(CARD_IDS.length * 0.9)
  })
})

describe('War of Light ML encoder', () => {
  const sample = rooms(30)
  it('knows every card a game holds', () => {
    for (const st of sample) for (const pid of st.seatOrder) {
      const p = st.players[pid]
      for (const c of [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(p.crypt ?? []), ...st.lineUp.filter(Boolean)]) expect(() => cardIndex(c)).not.toThrow()
    }
  })
  it('sees only what the seat can see: two deals it cannot tell apart encode the same', () => {
    for (const [i, st] of sample.entries()) for (const me of st.seatOrder) {
      expect(sortedCtx(redeal(st, me, i + 1), me)).toEqual(sortedCtx(st, me))
    }
  })
})

describe('War of Light ML net bot', () => {
  it('plays whole games with a fresh net, 2 to 5 players, with nothing refused', () => {
    const bot = netBot(new Net(randomWeights(5)), { sample: true })
    for (let g = 0; g < 4; g++) {
      const r = runGame({ set: 'wol', players: 2 + g, seed: 21, game: g, bots: bot, roundTripEvery: 7, keepLog: false, answerFirst: 0, moveCap: 2500 })
      expect(r.issues.filter(i => i.kind !== 'moveCap' as string).map(i => `${i.kind}: ${i.message.slice(0, 200)}`)).toEqual([])
    }
  }, 120_000)
  it('the best-move bot plays the same game twice', () => {
    const play = () => runGame({ set: 'wol', players: 3, seed: 4, game: 0, bots: netBot(new Net(randomWeights(9))), roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: 1500 })
    const a = play()
    const b = play()
    expect([b.moves, b.winners, b.scores]).toEqual([a.moves, a.winners, a.scores])
  }, 60_000)
})
