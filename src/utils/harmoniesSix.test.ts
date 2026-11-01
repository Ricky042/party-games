import { describe, it, expect } from 'vitest'
import { buildInitialHarmoniesState, buildHarmoniesPlayer, startHarmonies, habitatMatches, emptyBoard, bagSizeFor } from './harmoniesLogic'
import { spiritCount } from './harmoniesScore'
import { ANIMAL_CARDS, EXTRA_ANIMAL_CARDS, EXTRA_SPIRIT_CARDS, SPIRIT_CARDS, CARD_BY_ID, SPIRIT_BY_ID } from '../data/harmoniesCards'
import { indexAt } from '../components/harmonies/hexGrid'
import type { AnimalCard, BoardSide, Space } from '../types/harmonies'

// Five and six players (decision #127): a bigger bag, and our own extra animals and spirits in the deck.

function rng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}
function room(players: number, spirits = false) {
  const st = buildInitialHarmoniesState('ABCDEF', 'p0', 'P0')
  for (let i = 1; i < players; i++) { st.players[`p${i}`] = buildHarmoniesPlayer(`p${i}`, `P${i}`, false, i); st.seatOrder.push(`p${i}`) }
  st.spirits = spirits
  return startHarmonies(st, rng(11))
}

/** A board with the card's habitat built somewhere it fits, unturned. */
function boardWithHabitat(side: BoardSide, card: AnimalCard): Space[] | null {
  for (let q = 0; q < 7; q++) for (let r = -6; r < 7; r++) {
    const at = card.pattern.map(p => indexAt(side, q + p.dq, r + p.dr))
    if (at.some(i => i < 0)) continue
    const board = emptyBoard(side)
    at.forEach((i, k) => { board[i] = { stack: [...card.pattern[k].stack] } })
    return board
  }
  return null
}

describe('Harmonies: who goes first (#129)', () => {
  it('picks a random first player and keeps the order round the table', () => {
    const starters = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const st = buildInitialHarmoniesState('ABCDEF', 'p0', 'P0')
      for (let i = 1; i < 4; i++) { st.players[`p${i}`] = buildHarmoniesPlayer(`p${i}`, `P${i}`, false, i); st.seatOrder.push(`p${i}`) }
      const next = startHarmonies(st, rng(seed))!
      starters.add(next.turn)
      expect(next.seatOrder[0]).toBe(next.turn)
      const at = ['p0', 'p1', 'p2', 'p3'].indexOf(next.turn)
      expect(next.seatOrder).toEqual([0, 1, 2, 3].map(k => `p${(at + k) % 4}`))
      next.seatOrder.forEach((id, i) => expect(next.players[id].seatIndex).toBe(i))
    }
    expect(starters.size).toBe(4)
  })
})

describe('Harmonies at five and six players', () => {
  it('seats six', () => {
    const st = room(6)!
    expect(st.seatOrder).toHaveLength(6)
    expect(room(7)).toBeNull()
  })

  it('fills the bag with 120 up to four players, 150 at five and 180 at six (#130)', () => {
    expect(bagSizeFor(1)).toBe(120)
    expect(bagSizeFor(4)).toBe(120)
    expect(bagSizeFor(5)).toBe(150)
    expect(bagSizeFor(6)).toBe(180)
    expect(room(4)!.bag).toHaveLength(120 - 15)
    expect(room(5)!.bag).toHaveLength(150 - 15)
    expect(room(6)!.bag).toHaveLength(180 - 15)
  })

  it('uses the 32 published animals up to four, 40 at five and all 48 at six (#130)', () => {
    const five = room(5)!
    const fiveDeck = new Set([...five.row, ...five.deck])
    expect(fiveDeck.size).toBe(40)
    expect(EXTRA_ANIMAL_CARDS.filter(c => fiveDeck.has(c.id))).toHaveLength(8)
    const six = room(6)!
    expect(new Set([...six.row, ...six.deck]).size).toBe(48)
    const small = room(4)!
    const dealt = new Set([...small.row, ...small.deck])
    expect(dealt.size).toBe(32)
    expect(EXTRA_ANIMAL_CARDS.some(c => dealt.has(c.id))).toBe(false)
  })

  it('deals two spirits each to five players from 13', () => {
    const st = room(5, true)!
    const dealt = st.seatOrder.flatMap(id => st.players[id].spiritChoice ?? [])
    expect(dealt).toHaveLength(10)
    const allowed = new Set([...SPIRIT_CARDS.map(c => c.id), 'spiritBear', 'spiritHeron', 'spiritFox'])
    expect(dealt.every(id => allowed.has(id))).toBe(true)
  })

  it('deals two spirits each to six players from the 15', () => {
    const st = room(6, true)!
    const dealt = st.seatOrder.flatMap(id => st.players[id].spiritChoice ?? [])
    expect(dealt).toHaveLength(12)
    expect(new Set(dealt).size).toBe(12)
    expect(dealt.every(id => id in SPIRIT_BY_ID)).toBe(true)
    const four = room(4, true)!
    const dealtFour = four.seatOrder.flatMap(id => four.players[id].spiritChoice ?? [])
    expect(dealtFour.every(id => SPIRIT_CARDS.some(c => c.id === id))).toBe(true)
  })

  it('gives every extra card a connected habitat with one animal space, a rising ladder and a unique id', () => {
    const ids = [...ANIMAL_CARDS, ...EXTRA_ANIMAL_CARDS, ...SPIRIT_CARDS, ...EXTRA_SPIRIT_CARDS].map(c => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(EXTRA_ANIMAL_CARDS).toHaveLength(16)
    expect(EXTRA_SPIRIT_CARDS).toHaveLength(5)
    for (const c of [...EXTRA_ANIMAL_CARDS, ...EXTRA_SPIRIT_CARDS]) {
      expect(c.pattern.filter(p => p.animal), c.id).toHaveLength(1)
      const key = (p: { dq: number; dr: number }) => `${p.dq},${p.dr}`
      const seen = new Set([key(c.pattern[0])]), queue = [c.pattern[0]]
      while (queue.length) {
        const p = queue.shift()!
        for (const o of c.pattern) {
          const dq = o.dq - p.dq, dr = o.dr - p.dr
          const touches = Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr) === 2
          if (touches && !seen.has(key(o))) { seen.add(key(o)); queue.push(o) }
        }
      }
      expect(seen.size, c.id).toBe(c.pattern.length)
    }
    for (const c of EXTRA_ANIMAL_CARDS) expect([...c.scores].sort((a, b) => a - b), c.id).toEqual(c.scores)
  })

  it('keeps our animals to two or three spaces (#217)', () => {
    for (const c of EXTRA_ANIMAL_CARDS) expect(c.pattern.length, c.id).toBeLessThanOrEqual(3)
  })

  it('asks for something no other animal asks for, with our own cards (#217)', () => {
    const asks = (c: AnimalCard) => JSON.stringify([
      c.pattern.map(p => [p.dq, p.dr]),
      c.pattern.map(p => p.stack.join('+')).sort(),
      c.pattern.find(p => p.animal)!.stack,
    ])
    const all = [...ANIMAL_CARDS, ...EXTRA_ANIMAL_CARDS]
    for (const c of EXTRA_ANIMAL_CARDS) expect(all.filter(o => asks(o) === asks(c)).map(o => o.id), c.id).toEqual([c.id])
  })

  it('finds every extra habitat when it is built on a board', () => {
    for (const card of [...EXTRA_ANIMAL_CARDS, ...EXTRA_SPIRIT_CARDS.map(s => CARD_BY_ID[s.id])]) {
      for (const side of ['A', 'B'] as BoardSide[]) {
        const board = boardWithHabitat(side, card)
        expect(board, `${card.id} fits side ${side}`).not.toBeNull()
        expect(habitatMatches(side, board!, card).length, `${card.id} on side ${side}`).toBeGreaterThan(0)
      }
    }
  })

  it('scores the extra spirits from what is already counted', () => {
    const board = emptyBoard('A')
    board[0] = { stack: ['water'] }; board[1] = { stack: ['water'] }; board[4] = { stack: ['foliage'] }
    const heron = SPIRIT_BY_ID.spiritHeron
    expect(heron.bonus.reduce((t, b) => t + b.points * spiritCount(b.count, 'A', board), 0)).toBe(3 * 2 + 2 * 1)
  })
})
