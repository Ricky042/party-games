import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import { WL_HEROES } from '../../../data/dcWolCards'
import type { DcState } from '../../../types/dc'
import { botFor, setChampion } from '../bots/drive'
import { levelIn, levelsFor } from '../bots/levels'
import { RANDOM } from '../bots/random'
import { mulberry32 } from '../bots/rng'
import type { Bot } from '../bots/types'
import { viewOf } from '../bots/view'
import { clone } from '../core'
import { CARD_DIM, cardFeatures } from './features'
import { CARD_IDS, decision, cardIndex, optionOpt, optKey, pickOpt } from './encode'
import { Net, randomWeights } from './net'
import { netBot, publicOf } from './netBot'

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

const sortedCtx = (st: DcState, me: string) => {
  const d = decision(viewOf(st, me, 'wol'), publicOf(st, me), { kind: 'move' }, [])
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
  it('sees the Super-Villain passives and the turn counts: each changes what the net is told', () => {
    const st = sample.find(s => s.turn)!
    const me = st.turn!.pid
    const foe = st.seatOrder.find(x => x !== me)!
    const changes: ((s: DcState) => void)[] = [
      s => { s.wlClock = (s.wlClock ?? 0) + 3 }, s => { s.turn!.wlLocked = true }, s => { s.wlDark = ['green'] },
      s => { s.turn!.wlRedirect = foe }, s => { s.wlLastPower = { [foe]: 17 } }, s => { s.wlDamage = { [foe]: 9 } },
      s => { s.wlFed = (s.wlFed ?? 0) + 2 }, s => { s.wlHoard = [...(s.wlHoard ?? []), s.mainDeck[0]] },
      s => { s.players[me].cmdTax = (s.players[me].cmdTax ?? 0) + 2 }, s => { s.players[foe].wlBank = 4 },
      s => { s.players[foe].wlBeat = (s.players[foe].wlBeat ?? 0) + 1 }, s => { s.turn!.spent = (s.turn!.spent ?? 0) + 7 },
      s => { s.turn!.mem = { ...s.turn!.mem, discHand: 3 } }, s => { s.turn!.mem = { ...s.turn!.mem, pilePlay: 2 } },
    ]
    const before = JSON.stringify(sortedCtx(st, me))
    const unseen = changes.flatMap((change, i) => { const s = clone(st); change(s); return JSON.stringify(sortedCtx(s, me)) === before ? [i] : [] })
    expect(unseen).toEqual([])
  })
  it('sees only what the seat can see: two deals it cannot tell apart encode the same', () => {
    for (const [i, st] of sample.entries()) for (const me of st.seatOrder) {
      expect(sortedCtx(redeal(st, me, i + 1), me)).toEqual(sortedCtx(st, me))
    }
  })
})

describe('War of Light ML options', () => {
  it('never shows two ids of one option prompt as the same choice', () => {
    for (const ids of [['trophy', 'weapon'], ['1', '2', '3', '5', '8', 'all'], WL_HEROES.map(h => h.id)]) {
      expect(new Set(ids.map(id => optKey(optionOpt(id)))).size).toBe(ids.length)
    }
  })
  it('merges only lookalikes: the same card, in the same kind of place, of the same player', () => {
    /** the truth, from the room: whose the card is and what it lies in */
    const truth = (st: DcState, card: string) => {
      const base = card.split('#')[0]
      for (const pid of st.seatOrder) {
        const p = st.players[pid]
        const zones = { hand: p.hand, discard: p.discard, crypt: p.crypt ?? [], inPlay: [...p.locations, ...(st.turn?.pid === pid ? st.turn.played : [])] }
        for (const [zone, list] of Object.entries(zones)) if (list.includes(card)) return `${base} ${pid} ${zone}`
      }
      return `${base} ${st.lineUp.includes(card) ? 'lineUp' : 'elsewhere'}`
    }
    const wrong = new Set<string>()
    let merged = 0
    const spy: Bot = {
      ...RANDOM,
      answerAt(st, pid, pr) {
        if (pr.kind !== 'option') {
          const v = viewOf(st, pid, 'wol')
          const seen = new Map<string, string>()
          for (const c of pr.cards) {
            const key = optKey(pickOpt(c, v, publicOf(st, pid)))
            const was = seen.get(key)
            if (was === undefined) seen.set(key, truth(st, c))
            else { merged += 1; if (was !== truth(st, c)) wrong.add(`${pr.cardId}: ${was} | ${truth(st, c)}`) }
          }
        }
        return undefined
      },
    }
    for (let g = 0; g < 24; g++) runGame({ set: 'wol', players: 2 + (g % 4), seed: 5, game: g, bots: spy, roundTripEvery: 0, keepLog: false, moveCap: 1500 })
    expect([...wrong]).toEqual([])
    expect(merged).toBeGreaterThan(0)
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
  it('is offered as Champion only to a War of Light lobby', () => {
    expect(levelsFor(true)).toContain('champion')
    expect(levelsFor(false)).not.toContain('champion')
    expect(levelIn('champion', true)).toBe('champion')
    expect(levelIn('champion', false)).toBe('expert')
    expect(levelIn('master', false)).toBe('expert')
    expect(levelIn('hard', false)).toBe('hard')
    expect(botFor('champion', 'wol').name).toBe('master')
    setChampion(netBot(new Net(randomWeights(3)), { name: 'champion' }))
    expect(botFor('champion', 'wol').name).toBe('champion')
    expect(botFor('champion', 'base').name).toBe('master')
  })
  it('the best-move bot plays the same game twice', () => {
    const play = () => runGame({ set: 'wol', players: 3, seed: 4, game: 0, bots: netBot(new Net(randomWeights(9))), roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: 1500 })
    const a = play()
    const b = play()
    expect([b.moves, b.winners, b.scores]).toEqual([a.moves, a.winners, a.scores])
  }, 60_000)
})
