import { describe, expect, it } from 'vitest'
import { SUPER_VILLAINS } from '../../../data/dcCards'
import { WL_SUPER_VILLAINS } from '../../../data/dcWolCards'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { promptOf, waitingOn } from '../../dcLogic'
import { canAct, cardOf, clone, knownTopOf, scoresOf } from '../core'
import { legalMoves } from '../bots/moves'
import { RANDOM } from '../bots/random'
import { mulberry32 } from '../bots/rng'
import { viewOf } from '../bots/view'
import { adviseAnswer, adviseTurn, momentKey, moveLabel, moveSpot, redactFor, ROWS, type Advice } from './advice'
import { decision } from './encode'
import { Net, randomWeights } from './net'
import { publicOf } from './netBot'
import { habitsFor, heldBack } from './rules'
import { powerMade, powerOutlook, thinkingBot } from './search'

/** Rooms from a few random games: turns with nothing pending, and rooms with a question waiting. */
function rooms(turns: number, asked: number) {
  const turn: DcState[] = [], ask: DcState[] = []
  for (let g = 0; (turn.length < turns || ask.length < asked) && g < 60; g++) {
    let k = 0, q = 0
    runGame({ set: 'wol', players: 2 + (g % 4), seed: 29, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1500, onState: st => {
      if (st.phase !== 'playing' || !st.turn) return
      if (waitingOn(st).length) { if (++q % 5 === 0 && ask.length < asked) ask.push(clone(st)) }
      else if (++k % 25 === 0 && canAct(st, st.turn.pid) && turn.length < turns) turn.push(clone(st))
    } })
  }
  return { turn, ask }
}

const { turn, ask } = rooms(40, 150)
const net = new Net(randomWeights(5))

/** The same room as far as `me` can tell: everything it can't know dealt another way. */
function twin(st: DcState, me: string): DcState {
  const rng = mulberry32(991)
  const mixed = <T,>(xs: readonly T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const out = clone(st)
  for (const id of out.seatOrder) {
    const p = out.players[id]
    if (id === me) {
      const k = knownTopOf(st, me).length
      p.deck = [...p.deck.slice(0, k), ...mixed(p.deck.slice(k))]
    } else {
      const pool = mixed([...p.hand, ...p.deck])
      p.hand = pool.slice(0, p.hand.length)
      p.deck = pool.slice(p.hand.length)
    }
  }
  out.mainDeck = mixed(out.mainDeck)
  const from = out.svFaceUp ? 1 : 0
  out.superVillains = [...out.superVillains.slice(0, from), ...mixed(out.superVillains.slice(from))]
  out.seed = st.seed + 12345
  return out
}

const seen = (st: DcState, me: string) => {
  const d = decision(viewOf(st, me, 'wol'), publicOf(st, me), { kind: 'move' }, [])
  return { glob: Array.from(d.glob), zones: Array.from(d.zones), cards: Array.from(d.cards) }
}

describe('Champion hints: what the seat can’t know', () => {
  it('has rooms to look at', () => {
    expect(turn.length).toBe(40)
    expect(ask.length).toBeGreaterThan(20)
  })
  it('redacts two rooms that differ only in hidden cards into one', () => {
    for (const st of turn) {
      const me = st.turn!.pid
      const other = twin(st, me)
      expect(other.mainDeck.join()).not.toBe(st.mainDeck.length > 6 ? st.mainDeck.join() : '')
      expect(redactFor(other, me)).toEqual(redactFor(st, me))
      expect(momentKey(other, me, [])).toBe(momentKey(st, me, []))
    }
  })
  it('keeps everything the seat can know', () => {
    for (const st of turn) {
      const me = st.turn!.pid
      const r = redactFor(st, me)
      expect(r.players[me].hand).toEqual(st.players[me].hand)
      const k = knownTopOf(st, me).length
      expect(r.players[me].deck.slice(0, k)).toEqual(st.players[me].deck.slice(0, k))
      expect(r.lineUp).toEqual(st.lineUp)
      for (const id of st.seatOrder) {
        expect(r.players[id].hand.length).toBe(st.players[id].hand.length)
        expect(r.players[id].deck.length).toBe(st.players[id].deck.length)
        expect(r.players[id].discard).toEqual(st.players[id].discard)
      }
      expect(seen(r, me)).toEqual(seen(st, me))
    }
  })
  it('hides which Super-Villains are in the game at all', () => {
    let swapped = 0
    for (const st of turn) {
      const me = st.turn!.pid
      const there = JSON.stringify(st)
      const out = WL_SUPER_VILLAINS.map(c => `${c.id}#0`).filter(c => !there.includes(`"${c}"`))
      const from = st.svFaceUp ? 1 : 0
      if (!out.length || st.superVillains.length <= from) continue
      swapped++
      const other = clone(st)
      other.superVillains[other.superVillains.length - 1] = out[0]
      expect(redactFor(other, me)).toEqual(redactFor(st, me))
      expect(redactFor(st, me).superVillains.length).toBe(st.superVillains.length)
    }
    expect(swapped).toBeGreaterThan(0)
  })
  it('advises and thinks the same in both', () => {
    const bot = thinkingBot(net, { worlds: 2 })
    for (const st of turn.slice(0, 12)) {
      const me = st.turn!.pid
      const a = redactFor(st, me), b = redactFor(twin(st, me), me)
      expect(adviseTurn(net, b, me)).toEqual(adviseTurn(net, a, me))
      expect(bot.plan!(b, me, legalMoves(b, me), mulberry32(7))).toEqual(bot.plan!(a, me, legalMoves(a, me), mulberry32(7)))
    }
  }, 60_000)
})

describe('Champion hints: a turn', () => {
  it('gives at most three legal choices, the likeliest first, and the net’s guess at the seat’s share', () => {
    let doubled = 0
    for (const st of turn) {
      const me = st.turn!.pid
      const a = adviseTurn(net, redactFor(st, me), me)!
      const legal = legalMoves(st, me)
      expect(a.rows.length).toBeGreaterThan(0)
      expect(a.rows.length).toBeLessThanOrEqual(ROWS)
      expect(a.even).toBeCloseTo(1 / st.seatOrder.length)
      expect(a.win).toBeGreaterThanOrEqual(0)
      expect(a.win).toBeLessThanOrEqual(1)
      expect(a.rows.reduce((s, r) => s + r.p, 0)).toBeLessThanOrEqual(1.0001)
      for (let i = 1; i < a.rows.length; i++) expect(a.rows[i].p).toBeLessThanOrEqual(a.rows[i - 1].p)
      for (const r of a.rows) {
        expect(r.move.kind).toBe('move')
        if (r.move.kind === 'move') expect(legal).toContainEqual(r.move.move)
        expect(r.label).not.toBe('')
        expect(r.spots.length).toBeGreaterThan(0)
        if (r.spots.length > 1) doubled++
      }
    }
    // two copies of a card are one choice, rung on both
    expect(doubled).toBeGreaterThan(0)
  })
  it('names every move and says where it is made', () => {
    for (const st of turn) {
      const me = st.turn!.pid
      for (const m of legalMoves(st, me)) {
        expect(moveLabel(st, me, m)).toMatch(/\S/)
        if (m.kind !== 'answer' && m.kind !== 'riddler') expect(moveSpot(st, m).length).toBeGreaterThan(0)
        for (const s of moveSpot(st, m)) if (s.at === 'lineUp') expect(st.lineUp[s.slot]).toBeDefined()
      }
    }
  })
  it('puts the move that was thought through first, with the odds the first look gave it', () => {
    const st = turn.find(s => (adviseTurn(net, s, s.turn!.pid)?.rows.length ?? 0) === ROWS)!
    const me = st.turn!.pid
    const first = adviseTurn(net, st, me)!
    const moveOf = (i: number) => { const m = first.rows[i].move; if (m.kind !== 'move') throw new Error('not a move'); return m.move }
    const same = adviseTurn(net, st, me, moveOf(0))!
    expect(same.thought).toBe('agrees')
    expect(same.rows).toEqual(first.rows)
    const other = adviseTurn(net, st, me, moveOf(2))!
    expect(other.thought).toBe('switched')
    expect(other.rows[0]).toEqual(first.rows[2])
    expect(other.rows.slice(1)).toEqual(first.rows.slice(0, 2))
  })
})

describe('Champion hints: a question', () => {
  it('advises only what may be answered, and what it would pick next', () => {
    let checked = 0, further = 0
    for (const st of ask) {
      for (const pid of waitingOn(st)) {
        const pr = promptOf(st, pid)!.prompt
        if (pr.cardId === '_draft') continue
        const r = redactFor(st, pid)
        const a = adviseAnswer(net, r, pid, [])
        if (!a) continue
        checked++
        expect(a.rows.length).toBeLessThanOrEqual(ROWS)
        for (const row of a.rows) {
          if (row.move.kind === 'pick') expect(pr.cards).toContain(row.move.card)
          if (row.move.kind === 'option') expect(pr.options?.map(o => o.id)).toContain(row.move.id)
          // nothing is only advised when nothing may be picked
          if (row.move.kind === 'stop') expect(pr.kind === 'defend' || pr.min === 0 || !!pr.counts?.includes(0) || !!row.spots.length).toBe(true)
          if (pr.kind === 'defend') expect(row.label.startsWith('Defend with') || row.label === 'Take it').toBe(true)
          expect(row.label).not.toBe('')
        }
        const first = a.rows[0].move
        if (first.kind !== 'pick' || pr.kind !== 'choose' || pr.max < 2) continue
        expect((a.rows[0].then?.length ?? 0) + 1).toBeLessThanOrEqual(pr.max)
        const next = adviseAnswer(net, r, pid, [first.card])
        if (!next) continue
        further++
        for (const row of next.rows) if (row.move.kind === 'pick') expect(row.move.card).not.toBe(first.card)
        expect(momentKey(st, pid, [first.card])).not.toBe(momentKey(st, pid, []))
      }
    }
    expect(checked).toBeGreaterThan(10)
    expect(further).toBeGreaterThan(0)
  })
  it('keeps the choices up once a pick is full, ringing confirm only for the one advised', () => {
    let full = 0
    for (const st of ask) {
      for (const pid of waitingOn(st)) {
        const pr = promptOf(st, pid)!.prompt
        if (pr.cardId === '_draft' || pr.kind !== 'choose' || pr.max !== 1 || pr.counts || pr.cards.length < 2) continue
        const r = redactFor(st, pid)
        const open = adviseAnswer(net, r, pid, [])!
        const top = open.rows[0].move
        if (top.kind !== 'pick') continue
        full++
        const taken = adviseAnswer(net, r, pid, [top.card])!
        expect(taken.rows.map(x => x.label)).toEqual(open.rows.map(x => x.label))
        expect(taken.rows[0].spots).toEqual([{ at: 'stop', how: 'confirm' }])
        const other = pr.cards.find(c => !open.rows[0].spots.some(s => s.at === 'pick' && s.inst === c))
        if (other) expect(adviseAnswer(net, r, pid, [other])).toEqual(open)
      }
    }
    expect(full).toBeGreaterThan(0)
  })
  it('never rings confirm on a pick of several that holds a card it would not pick', () => {
    let checked = 0
    for (const st of ask) {
      for (const pid of waitingOn(st)) {
        const pr = promptOf(st, pid)!.prompt
        if (pr.cardId === '_draft' || pr.kind !== 'choose' || pr.max < 2 || pr.cards.length < 3) continue
        const r = redactFor(st, pid)
        const picksOf = (a: Advice) => a.rows[0].spots.flatMap(s => (s.at === 'pick' ? [s.inst] : []))
        const open = adviseAnswer(net, r, pid, [])!
        for (const bad of pr.cards.filter(c => !picksOf(open).includes(c)).slice(0, 2)) {
          // a card it wouldn't pick first, then whatever it advises on top of that
          const after = adviseAnswer(net, r, pid, [bad])
          const next = after && picksOf(after).find(c => c !== bad)
          if (!next) continue
          const both = adviseAnswer(net, r, pid, [bad, next])
          if (!both || !both.rows[0].spots.some(s => s.at === 'stop' && s.how === 'confirm')) { checked++; continue }
          // confirm is rung only if the net's own line reaches both of them
          const left = [bad, next]
          const line: string[] = []
          while (left.length) {
            const i = left.findIndex(c => picksOf(adviseAnswer(net, r, pid, line)!).includes(c))
            expect(i, `${pr.cardId}: ${bad}, ${next}`).toBeGreaterThanOrEqual(0)
            line.push(...left.splice(i, 1))
          }
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(0)
  })
  it('has nothing to say with no question waiting', () => {
    const st = turn[0]
    expect(adviseAnswer(net, st, st.turn!.pid, [])).toBeNull()
  })
})

describe('Champion hints: Power and VP', () => {
  it('says the seat’s VP and the Power made so far, the same from any guess at the hidden cards', () => {
    for (const st of turn.slice(0, 12)) {
      const me = st.turn!.pid
      const a = adviseTurn(net, redactFor(st, me), me)!
      expect(a.vp).toBe(scoresOf(st).find(x => x.pid === me)!.vp)
      expect(a.made).toBe((st.turn!.spent ?? 0) + st.turn!.power)
      expect(adviseTurn(net, redactFor(twin(st, me), me), me)).toEqual(a)
    }
  })
  it('guesses the Power each move leads to: never less than what is already made, and the same each time', () => {
    for (const st of turn.slice(0, 6)) {
      const me = st.turn!.pid
      const red = redactFor(st, me)
      const moves = adviseTurn(net, red, me)!.rows.flatMap(r => (r.move.kind === 'move' ? [r.move.move] : []))
      const got = powerOutlook(net, red, me, moves, { worlds: 3, minWorlds: 3 })
      expect(got.length).toBe(moves.length)
      for (const g of got) if (g !== null) expect(g).toBeGreaterThanOrEqual(powerMade(red, me)! - 1e-9)
      expect(powerOutlook(net, red, me, moves, { worlds: 3, minWorlds: 3 })).toEqual(got)
    }
  }, 120_000)
})

describe('Champion hints: the base set (its own Champion net, no War of Light habits)', () => {
  /** Base-set turns with nothing pending, and turns where the seat holds a Weakness it could play. */
  const baseTurn: DcState[] = [], weak: DcState[] = []
  for (let g = 0; (baseTurn.length < 16 || weak.length < 3) && g < 60; g++) {
    let k = 0
    runGame({ set: 'base', players: 2 + (g % 4), seed: 31, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1500, onState: st => {
      if (st.phase !== 'playing' || !st.turn || waitingOn(st).length || promptOf(st, st.turn.pid) || !canAct(st, st.turn.pid)) return
      const me = st.turn.pid
      if (weak.length < 3 && legalMoves(st, me).some(m => m.kind === 'play' && cardOf(m.inst).type === 'weakness')) weak.push(clone(st))
      else if (++k % 25 === 0 && baseTurn.length < 16) baseTurn.push(clone(st))
    } })
  }
  const baseNet = new Net(randomWeights(6))

  it('has rooms to look at', () => {
    expect(baseTurn.length).toBe(16)
    expect(weak.length).toBeGreaterThan(0)
  })
  it('redacts two rooms that differ only in hidden cards into one', () => {
    for (const st of baseTurn) {
      const me = st.turn!.pid
      expect(redactFor(twin(st, me), me)).toEqual(redactFor(st, me))
      expect(momentKey(twin(st, me), me, [])).toBe(momentKey(st, me, []))
    }
  })
  it('hides which Super-Villains are in the stack (8 of the 12 are dealt)', () => {
    let swapped = 0
    for (const st of baseTurn) {
      const me = st.turn!.pid
      const there = JSON.stringify(st)
      const out = SUPER_VILLAINS.map(c => `${c.id}#0`).filter(c => !there.includes(`"${c}"`))
      const from = st.svFaceUp ? 1 : 0
      if (!out.length || st.superVillains.length <= from) continue
      swapped++
      const other = clone(st)
      other.superVillains[other.superVillains.length - 1] = out[0]
      expect(redactFor(other, me)).toEqual(redactFor(st, me))
      expect(redactFor(st, me).superVillains.length).toBe(st.superVillains.length)
      expect(redactFor(st, me).superVillains.slice(0, from)).toEqual(st.superVillains.slice(0, from))
    }
    expect(swapped).toBeGreaterThan(0)
  })
  it('advises at most three legal, labelled choices, the same from any guess at the hidden cards', () => {
    let kick = 0
    for (const st of baseTurn) {
      const me = st.turn!.pid
      const a = adviseTurn(baseNet, redactFor(st, me), me)!
      const legal = legalMoves(st, me)
      expect(a.rows.length).toBeGreaterThan(0)
      expect(a.rows.length).toBeLessThanOrEqual(ROWS)
      expect(a.vp).toBe(scoresOf(st).find(x => x.pid === me)!.vp)
      for (const r of a.rows) {
        if (r.move.kind === 'move') expect(legal).toContainEqual(r.move.move)
        expect(r.label).not.toBe('')
      }
      expect(adviseTurn(baseNet, redactFor(twin(st, me), me), me)).toEqual(a)
      const k = legal.find(m => m.kind === 'buy' && m.buy.from === 'kick')
      if (k) { kick++; expect(moveLabel(st, me, k)).toBe('Buy a Kick') }
    }
    expect(kick).toBeGreaterThan(0)
  })
  it('guesses the Power each move leads to: never less than what is already made, and the same each time', () => {
    for (const st of baseTurn.slice(0, 4)) {
      const me = st.turn!.pid
      const red = redactFor(st, me)
      const moves = adviseTurn(baseNet, red, me)!.rows.flatMap(r => (r.move.kind === 'move' ? [r.move.move] : []))
      const got = powerOutlook(baseNet, red, me, moves, { worlds: 3, minWorlds: 3 })
      for (const g of got) if (g !== null) expect(g).toBeGreaterThanOrEqual(powerMade(red, me)! - 1e-9)
      expect(powerOutlook(baseNet, red, me, moves, { worlds: 3, minWorlds: 3 })).toEqual(got)
    }
  }, 120_000)
  it('may advise playing a Weakness: no War of Light habit holds it back', () => {
    for (const st of weak) {
      const me = st.turn!.pid
      const red = redactFor(st, me)
      const legal = legalMoves(red, me)
      const play = legal.find(m => m.kind === 'play' && cardOf(m.inst).type === 'weakness')!
      expect(habitsFor(red)).toEqual({})
      expect(heldBack(red, me, legal, habitsFor(red))).toContainEqual(play)
      const a = adviseTurn(baseNet, red, me, play)!
      expect(a.rows[0].move).toEqual({ kind: 'move', move: play })
    }
  })
})
