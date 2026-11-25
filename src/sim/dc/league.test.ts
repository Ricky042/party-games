import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../../utils/dc/bots/rng'
import { bradleyTerry, exploiterNext, exploreTables, gateDue, leagueHtml, leagueMd, likeness, lineageAfterCross, pairWins, seatLabel, sprt, SPRT, type ExploiterState, type LineageState, type RoundRecord } from './league'
import type { Row } from './pool'

const lin = (id: string, plan = id): LineageState => ({ id, plan, born: 1, champion: 'c001', champs: [{ id: 'c000', file: 'a', round: 0, yard: { headline: 1, se: 0.04, games: 600 } }, { id: 'c001', file: 'b', round: 2, yard: { headline: 1.2, se: 0.04, games: 600, vp: { me: 31.4, field: 27.2 } } }], tenureFrom: 3, gates: 2, below: 0 })

describe('the league', () => {
  it('the gate stops early when sure, never passes a tiny win, and falls back to the old rule at the end', () => {
    expect(sprt({ headline: 1.12, se: 0.02 }, 400).verdict).toBe('pass')
    expect(sprt({ headline: 0.95, se: 0.02 }, 400).verdict).toBe('fail')
    expect(sprt({ headline: 1.03, se: 0.03 }, 400).verdict).toBe('more')
    expect(sprt({ headline: 1.2, se: 0.02 }, 100).verdict).toBe('more')
    expect(sprt({ headline: 1.015, se: 0.001 }, 800).verdict).not.toBe('pass')
    expect(sprt({ headline: 1.08, se: 0.02 }, SPRT.maxKeys).verdict).toBe('pass')
    expect(sprt({ headline: 1.03, se: 0.02 }, SPRT.maxKeys).verdict).toBe('fail')
  })
  it('the sequential gate rarely passes an equal bot and usually passes a better one', () => {
    const r = mulberry32(11)
    const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r())
    const run = (truth: number) => {
      let sum = 0, sum2 = 0, n = 0
      for (;;) {
        for (let i = 0; i < 100; i++) { const x = truth + 0.6 * gauss(); sum += x; sum2 += x * x; n += 1 }
        const m = sum / n, se = Math.sqrt(Math.max(0, sum2 / n - m * m) / n)
        const v = sprt({ headline: m, se }, n)
        if (v.verdict !== 'more') return { pass: v.verdict === 'pass', n }
      }
    }
    const same = Array.from({ length: 400 }, () => run(1)), better = Array.from({ length: 400 }, () => run(1.07))
    expect(same.filter(x => x.pass).length / 400).toBeLessThan(0.035)
    expect(better.filter(x => x.pass).length / 400).toBeGreaterThan(0.8)
    expect(same.reduce((s, x) => s + x.n, 0) / 400).toBeLessThan(900)
  })
  it('ratings find the order, put the anchor at 0, and stay finite for a bot that never wins', () => {
    const strength = [1, 2, 4, 0.5]
    const r = mulberry32(4)
    const w = strength.map(() => strength.map(() => 0))
    for (let k = 0; k < 4000; k++) {
      const i = Math.floor(r() * 4), j = Math.floor(r() * 4)
      if (i === j) continue
      if (r() < strength[i] / (strength[i] + strength[j])) w[i][j] += 1; else w[j][i] += 1
    }
    const e = bradleyTerry(w, 0)
    expect(e[0]).toBe(0)
    expect(e[2]).toBeGreaterThan(e[1]); expect(e[1]).toBeGreaterThan(e[0]); expect(e[0]).toBeGreaterThan(e[3])
    const never = bradleyTerry([[0, 5], [0, 0]], 0)
    expect(Number.isFinite(never[1])).toBe(true)
    expect(never[1]).toBeLessThan(0)
  })
  it('pairwise wins and seat labels come from the rows', () => {
    const row = { g: 0, n: 3, seed: 1, end: '', turns: 1, moves: 1, s: [{ b: 'A', w: 1 }, { b: 'B', w: 0 }, { b: 'C', w: 0 }] } as unknown as Row
    expect(pairWins([row], ['A', 'B', 'C'])).toEqual([[0, 1, 1], [0, 0, 0], [0, 0, 0]])
    expect(seatLabel(row, 'p2')).toBe('C')
  })
  it('explore tables are fixed by seed, give every lineage seats, and never seat a dormant one', () => {
    const ex = ['E1', 'E2', 'E3']
    const pool = [{ spec: 'P1', w: 1 }, { spec: 'P2', w: 2 }]
    const a = exploreTables(3, 2, 300, ex, pool)
    expect(a).toEqual(exploreTables(3, 2, 300, ex, pool))
    expect(a).toHaveLength(300)
    const seats: Record<string, number> = {}
    for (const t of a) for (const b of t) seats[b] = (seats[b] ?? 0) + 1
    const fair = a.reduce((s, t) => s + t.filter(b => b.startsWith('E')).length, 0) / 3
    for (const e of ex) expect(seats[e] / fair).toBeGreaterThan(0.6)
    for (const e of ex) expect(seats[e] / fair).toBeLessThan(1.6)
    expect(exploreTables(3, 2, 10, ['E1'], pool).flat().every(b => b === 'E1' || b.startsWith('P'))).toBe(true)
    expect(exploreTables(3, 2, 10, [], pool)).toEqual([])
  })
  it('gates are staggered; lineages go dormant only with no bias, far below, twice running', () => {
    expect([0, 1, 2, 3].filter(r => gateDue(0, r, 2))).toEqual([0, 2])
    expect([0, 1, 2, 3].filter(r => gateDue(1, r, 2))).toEqual([1, 3])
    expect(gateDue(3, 7, 1)).toBe(true)
    const l = lin('red')
    const once = lineageAfterCross(l, -50, 100, 0, 5)
    expect(once.below).toBe(1); expect(once.dormant).toBeUndefined()
    expect(lineageAfterCross(once, -50, 100, 0, 8).dormant).toBe(8)
    expect(lineageAfterCross(once, -50, 100, 0.3, 8).dormant).toBeUndefined()
    expect(lineageAfterCross(once, 60, 100, 0, 8).below).toBe(0)
  })
  it('exploiters activate, give up, and retire', () => {
    const x: ExploiterState = { id: 'x00', target: 'open/c003', plan: 'red', born: 2, file: 'f', gens: 0, fails: 0, status: 'training' }
    expect(exploiterNext(x, { headline: 1.2, se: 0.03, games: 300 }, 3).status).toBe('active')
    expect(exploiterNext(x, { headline: 1.2, se: 0.2, games: 300 }, 3).status).toBe('training')
    let y = exploiterNext(x, { headline: 0.9, se: 0.03, games: 300 }, 3)
    y = exploiterNext(y, { headline: 0.85, se: 0.03, games: 300 }, 4)
    y = exploiterNext(y, { headline: 0.8, se: 0.03, games: 300 }, 5)
    y = exploiterNext(y, { headline: 0.8, se: 0.03, games: 300 }, 6)
    expect(y.status).toBe('abandoned')
    const on = { ...x, status: 'active' as const }
    expect(exploiterNext(on, { headline: 1.0, se: 0.03, games: 300 }, 4).status).toBe('retired')
    expect(exploiterNext(on, { headline: 1.2, se: 0.03, games: 300 }, 4).status).toBe('active')
    expect(exploiterNext(on, { headline: 1.2, se: 0.03, games: 300 }, 12).status).toBe('retired')
  })
  it('likeness of value tables', () => {
    expect(likeness({ a: [1, 2, 3], b: [2, 3, 4] }, { a: [1, 2, 3], b: [2, 3, 4] })).toBeCloseTo(1)
    expect(likeness({ a: [1, 2, 3] }, { a: [3, 2, 1] })).toBeCloseTo(-1)
  })
  it('the progress page and table have every round and lineage, and no NaN', () => {
    const ls = [lin('open'), lin('red'), { ...lin('dredge'), dormant: 4 }]
    for (const n of [0, 1, 5]) {
      const rounds: RoundRecord[] = Array.from({ length: n }, (_, i) => ({
        round: i + 1, at: '', minutes: 20, explore: { games: 100, seats: {}, decisions: {}, ...(i ? { vp: { open: 30 + i, Expert: 27.5 } } : {}) }, leader: 'open',
        gates: { red: { verdict: i % 2 ? 'promoted' : 'rejected:gate', headline: 1.04, se: 0.02, keys: 400, llr: 1, bias: 1, ...(i % 2 ? { newChampion: 'c002' } : {}) } },
        ...(i % 3 === 0 ? { cross: { elo: { open: 120, red: 80, dredge: -40, Expert: 0 }, field: {}, leader: 'open', games: 200 } } : {}),
        plans: { red: { headline: 1.1, se: 0.1, games: 40 } },
      }))
      const md = leagueMd(rounds, ls, [{ id: 'x00', target: 'open/c001', plan: 'red', born: 2, file: 'f', gens: 1, fails: 0, status: 'active', best: { headline: 1.2, se: 0.04, games: 300 } }], [['open', 'red', 0.91]], { open: { pairs: { 'madness<toss': 0.031, 'toss>madness': -0.02 }, support: { 'madness<toss': 120.5 } }, red: { pairs: {} } })
      const html = leagueHtml(rounds, ls, [])
      expect(md + html).not.toMatch(/NaN/)
      for (const r of rounds) expect(md).toContain(`| ${r.round} |`)
      for (const l of ls) { expect(md).toContain(`| ${l.id} |`); expect(html).toContain(l.id) }
      expect(md).toContain('Synergy (pair weights)')
      expect(md).toContain('madness<toss +0.031 (n 121)')
      expect(html).toContain('<svg')
      expect(md).toContain('31.4 (27.2)')
      if (n > 1) expect(md).toContain('open 31.0, Expert 27.5')
    }
  })
})
