// The az search (docs/az.md, step S2). Fast by default (under 10 s); AZ_SLOW=1 adds whole searched games at 5p.
import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../../types/dc'
import { runGame } from '../../../sim/dc/runGame'
import { canAct, waitingOn } from '../../dcLogic'
import { knownTopOf, promptOf, rulesOf } from '../core'
import { applyMove, legalMoves } from '../bots/moves'
import { mulberry32 } from '../bots/rng'
import { FastNet } from '../ml/fastNet'
import { randomWeights, weightsFrom } from '../ml/net'
import { netBot } from '../ml/netBot'
import { netBrain } from './brain'
import { gumbelSearch, searchBot } from './search'
import { answerChoices, askNow, azWalker, greedyChooser, type Point } from './walker'
import { worldFor } from './worlds'

const b = readFileSync('src/data/ml/wolChampion.bin')
const e0 = new FastNet(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
const brain = netBrain(e0)
const SLOW = !!process.env.AZ_SLOW

/** The rooms of one E0 game at 4 players. */
function roomsOf(game: number, players = 4): DcState[] {
  const out: DcState[] = []
  runGame({ set: 'wol', players, seed: 4242, game, bots: netBot(e0), roundTripEvery: 0, keepLog: false, moveCap: 6000, onState: s => out.push(s) })
  return out
}
const rooms = roomsOf(0)

/** A turn move with at least `k` options the net isn't sure of, from the middle of the game. */
function pointAt(min: number): Point {
  for (let i = Math.floor(rooms.length / 2); i < rooms.length; i++) {
    const st = rooms[i]
    if (!st.turn || !canAct(st, st.turn.pid)) continue
    const pt: Point = { st, pid: st.turn.pid, ask: { kind: 'move' }, choices: legalMoves(st, st.turn.pid) }
    if (brain.read(st, pt.pid, pt.ask, pt.choices).keep.length >= min) return pt
  }
  throw new Error('no point')
}

const shuffled = <T,>(xs: readonly T[], seed: number) => {
  const r = mulberry32(seed), a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** The same room with everything `pid` can't know dealt otherwise: each foe's hand and deck, its own deck under the
 *  top it saw, the main deck, the Super-Villains under the face-up one, the engine's dice. */
function rehide(st: DcState, pid: string, seed: number): DcState {
  const players = { ...st.players }
  for (const id of st.seatOrder) {
    const p = players[id]
    if (id === pid) { const k = knownTopOf(st, pid).length; players[id] = { ...p, deck: [...p.deck.slice(0, k), ...shuffled(p.deck.slice(k), seed)] }; continue }
    const pool = shuffled([...p.hand, ...p.deck], seed + 1)
    players[id] = { ...p, hand: pool.slice(0, p.hand.length), deck: pool.slice(p.hand.length) }
  }
  const from = st.svFaceUp ? 1 : 0
  return { ...st, seed: seed * 7 + 3, players, mainDeck: shuffled(st.mainDeck, seed + 2), superVillains: [...st.superVillains.slice(0, from), ...shuffled(st.superVillains.slice(from), seed + 3)] }
}

describe('az search', () => {
  it('the walker with the greedy chooser plays raw E0 move for move', () => {
    const go = (bot: ReturnType<typeof netBot>) => runGame({ set: 'wol', players: 4, seed: 4242, game: 1, bots: bot, roundTripEvery: 0, moveCap: 6000 })
    const a = go(netBot(e0)), w = go(azWalker('aa', greedyChooser(brain)))
    expect(w.moves).toBe(a.moves)
    expect(w.winners).toEqual(a.winners)
    expect(w.log.map(e => `${e.kind}:${e.by}:${e.card ?? ''}`)).toEqual(a.log.map(e => `${e.kind}:${e.by}:${e.card ?? ''}`))
  })

  it("doesn't depend on what the seat can't know", () => {
    const pt = pointAt(4)
    const run = (st: DcState) => gumbelSearch(brain, { ...pt, st }, { n: 8, depth: 4, skipPrior: 2, gumbel: true }, mulberry32(9))
    const a = run(pt.st)
    expect(a.searched).toBe(true)
    for (const seed of [1, 2]) {
      const hidden = rehide(pt.st, pt.pid, seed)
      expect(JSON.stringify([hidden.players, hidden.mainDeck])).not.toBe(JSON.stringify([pt.st.players, pt.st.mainDeck]))
      const r = run(hidden)
      expect(r.index).toBe(a.index)
      expect(Array.from(r.pi)).toEqual(Array.from(a.pi))
      expect(Array.from(r.q)).toEqual(Array.from(a.q))
    }
  })

  it("doesn't see the other targets' Defenses when several are attacked at once", () => {
    // a room waiting on two or more seats' Defenses: the first of them searches its answer
    let st: DcState | null = null
    for (let g = 0; g < 12 && !st; g++) {
      st = (g === 0 ? rooms : roomsOf(g, 5)).find(r => Object.values(r.pending?.prompts ?? r.bg?.pending?.prompts ?? {}).filter(p => p.kind === 'defend').length >= 2
        && waitingOn(r).length >= 2) ?? null
    }
    expect(st).not.toBeNull()
    const [pid, ...foes] = waitingOn(st!)
    const pt: Point = { st: st!, pid, ask: askNow(st!, pid), choices: answerChoices(promptOf(st!, pid)!.prompt, []) }
    for (let d = 0; d < 8; d++) {
      const w = worldFor(pt.st, pid, d)
      for (const id of foes) expect(promptOf(w, id)!.prompt.cards).toEqual(rulesOf(w).defenses(w, id))
      expect(promptOf(w, pid)!.prompt).toEqual(promptOf(pt.st, pid)!.prompt)
    }
    // the same room with the hidden cards dealt otherwise, each foe asked about what it now holds
    const run = (r: DcState) => gumbelSearch(brain, { ...pt, st: r }, { n: 8, depth: 6, skipPrior: 2, gumbel: true }, mulberry32(9))
    const a = run(pt.st)
    for (const seed of [1, 2, 3]) {
      const hidden = rehide(pt.st, pid, seed)
      for (const id of foes) { const p = promptOf(hidden, id)!; p.pending.prompts = { ...p.pending.prompts, [id]: { ...p.prompt, cards: rulesOf(hidden).defenses(hidden, id) } } }
      const r = run(hidden)
      expect(Array.from(r.q)).toEqual(Array.from(a.q))
      expect(Array.from(r.pi)).toEqual(Array.from(a.pi))
    }
  })

  it("names the world's cards in another seat's other prompts and answers", () => {
    const st = pointAt(4).st
    const [pid, foe, other] = st.seatOrder
    const held = st.players[foe].hand.slice(0, 2)
    // asked by another seat (an answer `pid` asked for, it was shown, and keeps: worlds.test.ts)
    const asked: DcState = {
      ...st,
      pending: {
        id: 1, cont: { card: 'x', step: 'y', by: other },
        prompts: { [foe]: { kind: 'choose', cardId: 'punch', by: other, text: 'Discard a card', cards: held, min: 1, max: 1 } },
        answers: { [foe]: { cards: [held[0]] }, [other]: { cards: [st.players[other].hand[0]] } },
      },
    }
    const w = worldFor(asked, pid, 0)
    expect(w.pending!.prompts[foe].cards).toEqual(w.players[foe].hand.slice(0, 2))
    expect(w.pending!.answers[foe]).toBeUndefined()
    expect(w.pending!.answers[other].cards).toEqual(w.players[other].hand.slice(0, 1))
    // the real room is untouched
    expect(asked.pending!.prompts[foe].cards).toEqual(held)
    expect(asked.pending!.answers[foe].cards).toEqual([held[0]])
  })

  it('is the same for the same seed, and its target is a distribution', () => {
    const pt = pointAt(4)
    const a = gumbelSearch(brain, pt, { n: 16, depth: 0, skipPrior: 2, gumbel: true }, mulberry32(3))
    const b2 = gumbelSearch(brain, pt, { n: 16, depth: 0, skipPrior: 2, gumbel: true }, mulberry32(3))
    expect(b2.index).toBe(a.index)
    expect(Array.from(b2.pi)).toEqual(Array.from(a.pi))
    const sum = a.pi.reduce((s, x) => s + x, 0)
    expect(Math.abs(sum - 1)).toBeLessThan(1e-9)
    expect(a.pi.every(x => x >= 0 && Number.isFinite(x))).toBe(true)
    expect(a.sims).toBeGreaterThan(0)
    expect(a.sims).toBeLessThanOrEqual(16)
    // one option, or a sure net: not searched, the net's own odds
    const one = gumbelSearch(brain, { ...pt, choices: [pt.choices[0]] })
    expect(one.searched).toBe(false)
    expect(one.index).toBe(0)
  })

  it('finds the move that wins, even on a random net', () => {
    const rnd = netBrain(new FastNet(randomWeights(77)), 'random')
    // the game's last turn: ending it wins for the seat (the real share, 1), whatever else the net would like
    let pt: Point | null = null
    for (let g = 0; g < 6 && !pt; g++) {
      const rs = g === 0 ? rooms : roomsOf(g)
      for (let i = rs.length - 1; i >= 0 && !pt; i--) {
        const st = rs[i]
        if (!st.turn || !canAct(st, st.turn.pid)) continue
        const legal = legalMoves(st, st.turn.pid)
        const end = applyMove(st, { kind: 'end', pid: st.turn.pid })
        if (legal.length >= 3 && end?.phase === 'ended' && end.winners?.length === 1 && end.winners[0] === st.turn.pid) pt = { st, pid: st.turn.pid, ask: { kind: 'move' }, choices: legal }
      }
    }
    expect(pt).not.toBeNull()
    const r = gumbelSearch(rnd, pt!, { n: 32, depth: 0, m: 99, skipPrior: 2 })
    expect(pt!.choices[r.index]).toEqual({ kind: 'end', pid: pt!.pid })
  })

  it('plays whole games with no refused move or answer', () => {
    for (const players of SLOW ? [4, 5] : [4]) {
      const rec = runGame({
        set: 'wol', players, seed: 4242, game: 2, roundTripEvery: SLOW ? 1 : 0, moveCap: 6000,
        bots: [netBot(e0), searchBot(brain, { n: 4, depth: SLOW ? 2 : 0 })], botAt: [1, 0, 0, 0, 0].slice(0, players),
      })
      expect(rec.issues).toEqual([])
      expect(rec.answerFallbacks.filter(p => p === rec.seats[0])).toEqual([])
      expect(rec.endReason).not.toBe('stall')
    }
  })
})
