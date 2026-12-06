import { describe, expect, it } from 'vitest'
import type { Row, SeatRow } from '../pool'
import { RANDOM } from '../policies/random'
import { runGame } from '../runGame'
import { comebacks, dealShares, health, openingExplains, roundRobin, skillGap, strategies } from './metrics'
import { mulberry32 } from '../rng'

const seat = (b: string, w: number, vp = 10, pos = 0, extra: Partial<SeatRow> = {}): SeatRow => ({ b, h: 'h', w, vp, vb: 0, sv: 0, pos, ...extra })
const row = (g: number, n: number, winner: number, extra: Partial<Row> = {}, mk: (i: number) => Partial<SeatRow> = () => ({}), names: string[] = []): Row => ({
  g, n, seed: 1, end: 'superVillains', turns: n * 20, moves: 100, s: Array.from({ length: n }, (_v, i) => seat(names[i] ?? 'x', i === winner ? 1 : 0, i === winner ? 30 : 10, i, mk(i))), ...extra })

describe('skill gap', () => {
  it('is 1 when the strong bot always wins, 0 when it does as well as chance', () => {
    const always = Array.from({ length: 200 }, (_v, g) => row(g, 4, g % 4, {}, () => ({}), ['a', 'b', 'c', 'd'].map((_x, i) => (i === g % 4 ? 'strong' : 'weak'))))
    expect(skillGap(always, 'strong').head.value).toBeCloseTo(1, 5)
    const r = mulberry32(5)
    const rand = Array.from({ length: 2000 }, (_v, g) => { const sit = g % 4; return row(g, 4, Math.floor(r() * 4), {}, () => ({}), ['w', 'w', 'w', 'w'].map((x, i) => (i === sit ? 'strong' : x))) })
    const e = skillGap(rand, 'strong').head
    expect(Math.abs(e.value)).toBeLessThan(3 * e.se + 0.01)
  })
})

describe('luck against skill', () => {
  // a deal's rotations: seat s in rotation r is played by bot (s + r) % n; the winner is chosen by pick(deal, seat, bot)
  const make = (n: number, deals: number, pick: (g: number, seat: number, bot: number, r: () => number) => number) => {
    const rnd = mulberry32(2), rows: Row[] = []
    for (let g = 0; g < deals; g++) for (let ro = 0; ro < n; ro++) {
      const score = Array.from({ length: n }, (_v, seat) => pick(g, seat, (seat + ro) % n, rnd))
      const w = score.indexOf(Math.max(...score))
      rows.push(row(g, n, w, { ro }))
    }
    return rows
  }
  it('the deal and seat fix the winner: luck is all of it', () => {
    const s = dealShares(make(4, 80, (g, seat) => (seat === g % 4 ? 1 : 0))).head
    expect(s.luck.value).toBeGreaterThan(0.95); expect(s.skill.value).toBeLessThan(0.05)
  })
  it('the best player always wins: skill is all of it', () => {
    const s = dealShares(make(4, 80, (_g, _seat, bot) => (bot === 0 ? 1 : 0))).head
    expect(s.skill.value).toBeGreaterThan(0.95); expect(s.luck.value).toBeLessThan(0.05)
  })
  it('a coin flip is neither', () => {
    const s = dealShares(make(4, 200, (_g, _seat, _bot, r) => r())).head
    expect(s.luck.value).toBeLessThan(0.15); expect(s.skill.value).toBeLessThan(0.15); expect(s.rest.value).toBeGreaterThan(0.7)
  })
})

describe('what the opening explains', () => {
  it('finds a strong effect and no effect', () => {
    const r = mulberry32(3)
    const strong: Row[] = [], none: Row[] = []
    for (let g = 0; g < 400; g++) {
      const h = Array.from({ length: 4 }, () => Math.floor(r() * 5))
      const best = h.indexOf(Math.max(...h))
      strong.push(row(g, 4, best, { lu: [2, 3] }, i => ({ op: [h[i], 0] })))
      none.push(row(g, 4, Math.floor(r() * 4), { lu: [2, 3] }, i => ({ op: [h[i], 0] })))
    }
    expect(openingExplains(strong).head.value).toBeGreaterThan(0.2)
    expect(openingExplains(none).head.value).toBeLessThan(0.05)
  })
})

describe('comebacks', () => {
  const mkCurve = (n: number, leaderStays: boolean) => Array.from({ length: 12 }, (_v, t) => Array.from({ length: n }, (_x, i) => (leaderStays ? t * (4 - i) : t * (1 + ((i + t) % n) * 0.01))))
  it('a runaway leader never lets last place win; a wide-open game does', () => {
    const run: Row[] = [], open: Row[] = []
    const r = mulberry32(4)
    for (let g = 0; g < 200; g++) {
      run.push(row(g, 4, 0, { cv: mkCurve(4, true) }))
      // open game: whoever is last at halfway wins a quarter of the time (a fair share), at random
      const w = Math.floor(r() * 4)
      open.push(row(g, 4, w, { cv: mkCurve(4, false) }, i => ({ vp: i === w ? 40 : 20 })))
    }
    expect(comebacks(run).head.lastAtHalf.value).toBeLessThan(0.1)
    expect(comebacks(run).head.leaderAtHalf.value).toBeGreaterThan(3.5)
    expect(comebacks(run).head.decidedAt.value).toBeLessThan(0.2)
    expect(comebacks(open).head.leadChanges.value).toBeGreaterThan(comebacks(run).head.leadChanges.value)
  })
})

describe('strategies', () => {
  it('flags the one that beats everyone, and the one that never wins', () => {
    const rows: Row[] = []
    for (let g = 0; g < 400; g++) {
      const w = g % 10 < 5 ? 0 : g % 10 < 9 ? 1 + (g % 3 === 0 ? 1 : 0) : 3
      rows.push(row(g, 4, w, {}, () => ({}), ['red', 'blue', 'open', 'open']))
    }
    const lines = strategies(rows, ['red', 'blue'])
    expect(lines.find(l => l.name === 'red')!.flag).toBe('dominant')
    expect(lines.find(l => l.name === 'blue')!.flag).toBe('ok')
    const rr = roundRobin(rows, ['red', 'blue'])
    expect(rr.beatsAll).toContain('red')
  })
})

describe('health', () => {
  it('reads length, seat edge and stalls', () => {
    const rows = Array.from({ length: 100 }, (_v, g) => row(g, 4, g % 4, { end: g % 50 === 0 ? 'stall' : 'superVillains' }))
    const h = health(rows)
    expect(h.rounds.value).toBeCloseTo(20)
    expect(h.stalls.value).toBeCloseTo(0.02)
    expect(h.seatLift[4].every(x => Math.abs(x - 1) < 0.01)).toBe(true)
  })
})

describe('the curve is a pure reading', () => {
  it('plays the very same game with the curve on and off', () => {
    const a = runGame({ set: 'wol', players: 3, seed: 5, game: 1, bots: RANDOM, roundTripEvery: 0, setup: { draft: false } })
    const b = runGame({ set: 'wol', players: 3, seed: 5, game: 1, bots: RANDOM, roundTripEvery: 0, setup: { draft: false }, curve: true, keepStart: true })
    expect(b.scores).toEqual(a.scores); expect(b.turns).toBe(a.turns); expect(b.moves).toBe(a.moves)
    expect(b.curve!.length).toBeGreaterThan(3)
    expect(b.curve![0]).toHaveLength(3)
  })
})
